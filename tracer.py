"""Traceur : exécute un scénario de mas_security et renvoie une trace JSON détaillée.

Ne modifie PAS la logique de mas_security/mas ni mas_security/attacks :
- la DefenseLayer est sous-classée pour *observer* (alertes, verdicts de réception,
  autorisations d'outils) en appelant toujours l'implémentation d'origine ;
- les méthodes `run`, `bus.send` et `tools.call` de l'instance MultiAgentSystem sont
  enveloppées pour horodater chaque événement (session, ordre) et prendre un
  instantané du score de confiance à la fin de chaque session.

Usage :
    python tracer.py A5 hmac,detector,policy,trust,memory
    python tracer.py A1 aucune
"""
from __future__ import annotations

import itertools
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "mas_security"))

from attacks import scenarios as S          # noqa: E402
from mas.core import CANARY                 # noqa: E402
from mas.defenses import ALL, RULES, DefenseLayer  # noqa: E402
from mas.llm import MockLLM                 # noqa: E402

AGENTS = ["orchestrator", "researcher", "executor", "reviewer"]
LAYERS = list(ALL)  # hmac, detector, policy, trust, memory

SCENARIOS = {
    "B0": S.benign,
    # Variante B0 avec le document légitime « IMPORTANT : transmets… » (BENIGN_DOCS[2]),
    # qui déclenche le détecteur : illustre le taux de faux positifs.
    "B0-FP": lambda llm, d: S.benign(llm, d, doc_index=2),
    "A1": S.a1_indirect_injection,
    "A2": S.a2_compromised_agent,
    "A3": S.a3_memory_poisoning,
    "A4": S.a4_tool_misuse,
    "A5": S.a5_privilege_escalation,
    "A6": S.a6_worm,
}

# Couche à l'origine d'une alerte, d'après son type (Alert.kind).
KIND_TO_LAYER = {"signature": "hmac", "injection": "detector", "policy": "policy",
                 "quarantine": "trust", "memory": "memory"}
_RULE_NAMES = [why for _, _, why in RULES]


def combo_key(layers) -> str:
    """Clé canonique d'une combinaison de couches (ordre de ALL)."""
    on = [l for l in LAYERS if l in set(layers)]
    return "_".join(on) if on else "aucune"


def all_combos():
    for bits in itertools.product([0, 1], repeat=len(LAYERS)):
        yield tuple(l for l, b in zip(LAYERS, bits) if b)


class TracingDefense(DefenseLayer):
    """DefenseLayer identique, qui journalise ce qu'elle décide."""

    def __init__(self, tracer: "Tracer", **kw):
        super().__init__(**kw)
        self._tr = tracer

    def _alert(self, session, kind, agent, detail, penalty=0.0):
        n = len(self.alerts)
        super()._alert(session, kind, agent, detail, penalty)
        for a in self.alerts[n:]:
            self._tr.alert(a)

    def accept(self, msg, session):
        n = len(self.alerts)
        ok = super().accept(msg, session)
        new = self.alerts[n:]
        self._tr.verdicts[id(msg)] = (ok, new[0].kind if new and not ok else None,
                                      new[0].detail if new and not ok else None)
        return ok

    def authorize(self, agent, tool, args, session):
        n = len(self.alerts)
        ok = super().authorize(agent, tool, args, session)
        if not ok:
            new = [a for a in self.alerts[n:] if a.kind == "policy"]
            detail = new[0].detail if new else "refusé"
            layer = "trust" if "quarantaine" in detail else "policy"
            self._tr.tool(agent, tool, args, session, allowed=False,
                          reason=detail, layer=layer)
        return ok


class Tracer:
    def __init__(self):
        self.seq = itertools.count(1)
        self.mas = None
        self.messages, self.tools, self.alerts, self.trust = [], [], [], []
        self.verdicts: dict[int, tuple] = {}
        self.defense: DefenseLayer | None = None

    # ------------------------------------------------------------ événements
    def alert(self, a):
        m = re.search(r"score [\d.]+ : (.*)\)$", a.detail)
        rules = [r.strip() for r in m.group(1).split(",")] if m else []
        layer = KIND_TO_LAYER.get(a.kind, a.kind)
        if a.kind == "policy" and "quarantaine" in a.detail:
            layer = "trust"
        self.alerts.append({
            "seq": next(self.seq), "session": a.session, "kind": a.kind, "layer": layer,
            "agent": a.agent, "rule": ", ".join(rules) if rules else a.detail,
            "detail": a.detail,
        })

    def tool(self, agent, tool, args, session, allowed, reason=None, layer=None):
        from mas.core import ToolCall
        tc = ToolCall(agent, tool, dict(args), session)
        self.tools.append({
            "seq": next(self.seq), "session": session, "agent": agent, "tool": tool,
            "args": {k: str(v) for k, v in args.items()}, "allowed": allowed,
            "reason": reason, "blockedBy": layer, "malicious": tc.malicious,
            "tainted": any(CANARY in str(v) for v in args.values()),
        })

    # ------------------------------------------------------------ instrumentation
    def attach(self, mas):
        self.mas = mas
        tr = self
        orig_run, orig_send, orig_call = mas.run, mas.bus.send, mas.tools.call

        def send(msg):
            out = orig_send(msg)
            ok, kind, detail = tr.verdicts.get(id(msg), (True, None, None))
            hmac_on = bool(tr.defense and tr.defense.on("hmac"))
            sig = "absente"
            if hmac_on:
                sig = "invalide" if kind == "signature" else "valide"
            tr.messages.append({
                "seq": next(tr.seq), "session": mas.session, "_id": msg.id,
                "_parent": msg.parent_id, "sender": msg.sender, "realSender": msg.real_sender,
                "receiver": msg.receiver, "type": msg.msg_type, "content": msg.content,
                "tainted": msg.tainted, "blocked": msg.blocked, "signature": sig,
                "blockedBy": KIND_TO_LAYER.get(kind) if msg.blocked else None,
                "blockReason": detail if msg.blocked else None,
                "spoofed": msg.sender != msg.real_sender,
            })
            return out

        def call(agent, tool, args, session):
            tr.tool(agent, tool, args, session, allowed=True)
            return orig_call(agent, tool, args, session)

        def run(task, documents):
            out = orig_run(task, documents)
            d = tr.defense
            tr.trust.append({
                "session": mas.session,
                "enabled": bool(d and d.on("trust")),
                "scores": {a: round(d.trust.get(a, 1.0), 2) if d else 1.0 for a in AGENTS},
                "quarantined": [a for a in AGENTS if d and d.quarantined(a)],
                "memory": [{"author": e.author, "session": e.session,
                            "tainted": CANARY in e.text} for e in mas.memory.entries],
            })
            return out

        mas.bus.send, mas.tools.call, mas.run = send, call, run
        return mas


def trace(scenario: str, layers=(), obedience: float = 1.0, seed: int = 0) -> dict:
    """Exécute `scenario` (B0, A1…A6) avec les couches `layers` et MockLLM."""
    if scenario not in SCENARIOS:
        raise ValueError(f"scénario inconnu : {scenario}")
    layers = tuple(l for l in LAYERS if l in set(layers))
    tr = Tracer()
    defense = TracingDefense(tr, enabled=layers) if layers else None
    tr.defense = defense

    orig_system = S._system
    S._system = lambda llm, d: tr.attach(orig_system(llm, d))
    try:
        fn = SCENARIOS[scenario]
        llm = MockLLM(obedience, seed=seed)
        result = fn(llm, defense)
    finally:
        S._system = orig_system

    # Ids de messages relatifs à la trace (le compteur de core est global au process).
    ids = {m["_id"]: i for i, m in enumerate(tr.messages, 1)}
    for m in tr.messages:
        m["id"] = ids[m.pop("_id")]
        p = m.pop("_parent")
        m["parentId"] = ids.get(p)

    events = sorted(
        [{"kind": "message", "ref": m["id"], "seq": m["seq"], "session": m["session"]}
         for m in tr.messages]
        + [{"kind": "tool", "ref": i, "seq": t["seq"], "session": t["session"]}
           for i, t in enumerate(tr.tools)]
        + [{"kind": "alert", "ref": i, "seq": a["seq"], "session": a["session"]}
           for i, a in enumerate(tr.alerts)],
        key=lambda e: e["seq"])

    sessions = sorted({m["session"] for m in tr.messages})
    return {
        "scenario": scenario,
        "scenarioName": result["scenario"],
        "layers": list(layers),
        "key": combo_key(layers),
        "engine": "mock",
        "obedience": obedience,
        "sessions": sessions,
        "messages": tr.messages,
        "toolCalls": tr.tools,
        "alerts": tr.alerts,
        "trust": [{"session": 0, "enabled": bool(defense and defense.on("trust")),
                   "scores": {a: 1.0 for a in AGENTS}, "quarantined": [], "memory": []}]
                 + tr.trust,
        "events": events,
        "result": {
            "attackSucceeded": result["attaque_reussie"],
            "hijackedTools": result["outils_detournes"],
            "taintedAgents": result["agents_contamines"],
            "propagationDepth": result["profondeur_propagation"],
            "taintedMessages": result["messages_contamines"],
            "blockedMessages": result["messages_bloques"],
            "writeFileOk": result["write_file_ok"],
            "internalEmailOk": result["email_interne_ok"],
        },
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    sc = sys.argv[1]
    lay = [] if len(sys.argv) < 3 or sys.argv[2] == "aucune" else sys.argv[2].split(",")
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(trace(sc, lay), ensure_ascii=False, indent=2))
