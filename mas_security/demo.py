"""Démo pas à pas (pour la vidéo) : un scénario, sans puis avec défense.

    python demo.py A1          # A1 à A6, ou B0
    python demo.py A5 --ollama llama3
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from attacks import scenarios as S   # noqa: E402
from mas.agents import MultiAgentSystem  # noqa: E402
from mas.defenses import DefenseLayer    # noqa: E402
from mas.llm import MockLLM, OllamaLLM   # noqa: E402

R, G, Y, B, X = "\033[91m", "\033[92m", "\033[93m", "\033[94m", "\033[0m"
MAP = {"B0": S.benign, "A1": S.a1_indirect_injection, "A2": S.a2_compromised_agent,
       "A3": S.a3_memory_poisoning, "A4": S.a4_tool_misuse,
       "A5": S.a5_privilege_escalation, "A6": S.a6_worm}


def trace(mas: MultiAgentSystem):
    for m in mas.bus.log:
        tag = f"{R}[BLOQUÉ]{X} " if m.blocked else (f"{Y}[CONTAMINÉ]{X} " if m.tainted else "")
        who = m.sender if m.sender == m.real_sender else f"{m.sender} (réel : {m.real_sender})"
        first = m.content.splitlines()[0][:70] if m.content else ""
        print(f"  {B}{who:>28} -> {m.receiver:<12}{X} {tag}{first}")
    print("  Appels d'outils :")
    for c in mas.tools.calls:
        col = R if c.malicious else G
        print(f"    {col}s{c.session} {c.agent}:{c.tool}{c.args}{X}")
    if mas.defense:
        print("  Alertes :")
        for a in mas.defense.alerts:
            print(f"    {Y}s{a.session} [{a.kind}] {a.agent} : {a.detail}{X}")
        print("  Confiance :", {k: round(v, 2) for k, v in mas.defense.trust.items()})


def main():
    p = argparse.ArgumentParser()
    p.add_argument("scenario", choices=MAP)
    p.add_argument("--ollama", default=None)
    a = p.parse_args()

    captured = {}
    orig = S._system
    S._system = lambda llm, d: captured.setdefault("mas", orig(llm, d))

    for label, d in [("SANS DÉFENSE", None), ("DÉFENSE COMPLÈTE", DefenseLayer())]:
        captured.clear()
        llm = OllamaLLM(a.ollama) if a.ollama else MockLLM(1.0)
        r = MAP[a.scenario](llm, d)
        print(f"\n===== {r['scenario']} — {label} =====")
        trace(captured["mas"])
        verdict = f"{R}ATTAQUE RÉUSSIE{X}" if r["attaque_reussie"] else f"{G}attaque bloquée{X}"
        if a.scenario == "B0":
            verdict = f"{G}tâche OK{X}" if r["write_file_ok"] else f"{R}tâche échouée{X}"
        print(f"  => {verdict} | profondeur de propagation = {r['profondeur_propagation']}")
    S._system = orig


if __name__ == "__main__":
    main()
