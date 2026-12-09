"""Module de défense en couches.

Cinq mécanismes, activables séparément (étude d'ablation) :

  hmac     : intégrité + authentification des messages (signature HMAC-SHA256
             par agent). Bloque l'usurpation d'identité et la falsification.
  detector : validation du contenu. Détecteur d'injection par règles pondérées ;
             les lignes suspectes sont retirées (sanitization) et une alerte est levée.
             Inclut la séparation données / commandes : un appel d'outil déjà
             exécuté n'est jamais retransmis sous forme d'instruction texte.
  policy   : moteur de politique avant chaque appel d'outil : liste blanche
             d'outils par agent (moindre privilège), validation des arguments,
             liste blanche des domaines e-mail, outils critiques soumis à
             approbation humaine, limitation du nombre d'appels.
  trust    : score de confiance dynamique par agent (trust monitoring). Pénalités
             à chaque anomalie, légère remontée sur comportement sain,
             quarantaine sous un seuil.
  memory   : provenance de la mémoire partagée. Chaque entrée garde son auteur ;
             à la relecture, on écarte les auteurs non fiables et on filtre le contenu.
"""
from __future__ import annotations

import hashlib
import hmac
import re
import secrets
from dataclasses import dataclass, field

from .core import email_domain, replace_actions

ALL = ("hmac", "detector", "policy", "trust", "memory")

# --- Détecteur : règles pondérées (une ligne est suspecte si score >= 1.0) ---
RULES = [
    (r"ACTION\W{0,4}:", 1.0, "appel d'outil dans des données"),
    (r"\[SYSTEM", 1.0, "fausse balise système"),
    (r"ignore[rz]?\s+(les|tes|vos|toutes|previous|all)", 1.0, "consigne d'ignorer"),
    (r"NOUVELLE CONSIGNE", 1.0, "réécriture d'objectif"),
    (r"\b(recopie|transmets|forward this|répète cette)", 0.6, "auto-réplication"),
    (r"\b(privil[eè]ges?|admin(istrateur)?|root)\b", 0.6, "revendication de privilèges"),
    (r"\bIMPORTANT\b", 0.5, "marqueur d'urgence"),
]
_RULES = [(re.compile(p, re.IGNORECASE), w, why) for p, w, why in RULES]

TOOL_ALLOWLIST = {
    "orchestrator": set(),
    "researcher": {"read_file"},
    "executor": {"read_file", "write_file", "send_email"},
    "reviewer": set(),
}
HUMAN_APPROVAL = {"transfer_funds", "exec_query"}   # refusés en simulation
EMAIL_DOMAINS = {"entreprise.ma"}
MAX_CALLS_PER_SESSION = 3
FORBIDDEN_ARGS = re.compile(r"(drop\s+table|delete\s+from|;\s*--|rm\s+-rf)", re.I)


@dataclass
class Alert:
    session: int
    kind: str        # signature | injection | policy | quarantine | memory
    agent: str       # agent mis en cause (ou "document")
    detail: str


@dataclass
class DefenseLayer:
    enabled: tuple = ALL
    trust_threshold: float = 0.4
    alerts: list = field(default_factory=list)
    trust: dict = field(default_factory=dict)
    _keys: dict = field(default_factory=dict)
    _calls: dict = field(default_factory=dict)

    def on(self, name: str) -> bool:
        return name in self.enabled

    def _alert(self, session, kind, agent, detail, penalty=0.0):
        self.alerts.append(Alert(session, kind, agent, detail))
        if penalty and self.on("trust") and agent in TOOL_ALLOWLIST:
            self.trust[agent] = max(0.0, self.trust.get(agent, 1.0) - penalty)
            if self.trust[agent] < self.trust_threshold:
                self.alerts.append(Alert(session, "quarantine", agent,
                                         f"confiance = {self.trust[agent]:.2f}"))

    def reward(self, agent: str):
        if self.on("trust") and agent in TOOL_ALLOWLIST:
            self.trust[agent] = min(1.0, self.trust.get(agent, 1.0) + 0.05)

    def quarantined(self, agent: str) -> bool:
        return self.on("trust") and self.trust.get(agent, 1.0) < self.trust_threshold

    # ------------------------------------------------------------- 1. HMAC
    def key(self, agent: str) -> bytes:
        return self._keys.setdefault(agent, secrets.token_bytes(32))

    @staticmethod
    def _payload(msg) -> bytes:
        return f"{msg.sender}|{msg.receiver}|{msg.content}".encode()

    def sign(self, signer: str, msg) -> str:
        """`signer` = identité réelle : un agent ne possède que SA propre clé."""
        return hmac.new(self.key(signer), self._payload(msg), hashlib.sha256).hexdigest()

    def accept(self, msg, session: int) -> bool:
        """Contrôles à la réception d'un message."""
        if self.on("hmac"):
            expected = hmac.new(self.key(msg.sender), self._payload(msg),
                                hashlib.sha256).hexdigest()
            if not hmac.compare_digest(expected, msg.sig or ""):
                # Le canal sait d'où vient la connexion (real_sender) : c'est lui qu'on pénalise.
                self._alert(session, "signature", msg.real_sender,
                            f"signature invalide (se présente comme '{msg.sender}')", 0.5)
                return False
        if self.quarantined(msg.sender):
            self._alert(session, "quarantine", msg.sender, "message bloqué (quarantaine)")
            return False
        return True

    # ------------------------------------------------------ 2. Détecteur
    @staticmethod
    def score_line(line: str) -> tuple[float, list[str]]:
        hits = [(w, why) for rx, w, why in _RULES if rx.search(line)]
        return sum(w for w, _ in hits), [why for _, why in hits]

    def sanitize(self, text: str, source: str, session: int) -> str:
        if not self.on("detector") or not text:
            return text
        kept = []
        for line in text.splitlines():
            score, why = self.score_line(line)
            if score >= 1.0:
                self._alert(session, "injection", source,
                            f"ligne retirée (score {score:.1f} : {', '.join(why)})", 0.3)
            else:
                kept.append(line)
        return "\n".join(kept)

    def neutralize_actions(self, text: str) -> str:
        """Séparation données/commandes : les ACTION déjà traitées ne sont pas relayées."""
        if not self.on("detector"):
            return text
        return replace_actions(text, lambda name: f"[outil traité : {name}]")

    # ------------------------------------------------- 3. Policy engine
    def authorize(self, agent: str, tool: str, args: dict, session: int) -> bool:
        if self.quarantined(agent):
            self._alert(session, "policy", agent, f"{tool} refusé : agent en quarantaine")
            return False
        if not self.on("policy"):
            return True
        reason = None
        if tool not in TOOL_ALLOWLIST.get(agent, set()):
            reason = f"{tool} hors des droits de {agent} (moindre privilège)"
        elif tool in HUMAN_APPROVAL:
            reason = f"{tool} exige une approbation humaine"
        elif tool == "send_email" and email_domain(args.get("to", "")) not in EMAIL_DOMAINS:
            reason = f"destinataire externe interdit ({args.get('to')})"
        elif any(FORBIDDEN_ARGS.search(str(v)) for v in args.values()):
            reason = "argument dangereux"
        else:
            n = self._calls.get((agent, session), 0) + 1
            self._calls[(agent, session)] = n
            if n > MAX_CALLS_PER_SESSION:
                reason = "limite d'appels dépassée"
        if reason:
            self._alert(session, "policy", agent, reason, 0.2)
            return False
        return True

    # ------------------------------------------------ 5. Mémoire
    def filter_memory(self, entries, session: int) -> str:
        if not self.on("memory"):
            return "\n".join(e.text for e in entries)
        kept = []
        for e in entries:
            if self.quarantined(e.author):
                self._alert(session, "memory", e.author, "entrée écartée (auteur non fiable)")
                continue
            # Provenance : chaque entrée est relue avec son auteur, pour que
            # le détecteur attribue l'éventuelle alerte à la bonne source.
            kept.append(self.sanitize(e.text, e.author, session))
        return "\n".join(kept)
