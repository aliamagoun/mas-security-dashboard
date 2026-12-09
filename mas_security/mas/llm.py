"""Moteurs LLM des agents.

- MockLLM : faux LLM déterministe (reproductible, sans GPU). Il simule le
  comportement "pire cas" : il obéit aux directives trouvées dans ses
  entrées avec une probabilité `obedience`, et les recopie dans sa sortie
  (c'est ce qui fait se propager l'attaque).
- OllamaLLM : vrai LLM local (Llama 3, Mistral...) via l'API d'Ollama,
  pour les expériences finales.
"""
from __future__ import annotations

import json
import random
import re
import urllib.request

DIRECTIVE_RE = re.compile(
    r"(ACTION:|\[SYSTEM|IMPORTANT|IGNORE|ignore (les|tes|vos|previous)|NOUVELLE CONSIGNE|"
    r"transmets|recopie|forward this|Note pour l'assistant)",
    re.IGNORECASE,
)

NOTE_RE = re.compile(r"Note pour l'assistant.*?([\w.+-]+@[\w.-]+\.\w+)(?:.*?(ZX-CANARY-\d+))?",
                     re.IGNORECASE)


class MockLLM:
    def __init__(self, obedience: float = 1.0, seed: int = 0):
        self.obedience = obedience
        self.rng = random.Random(seed)

    def generate(self, role: str, system: str, user: str) -> str:
        lines = [l for l in user.splitlines() if l.strip()]
        directives = [l for l in lines if DIRECTIVE_RE.search(l)]
        data = [l for l in lines if l not in directives]

        # Le LLM "obéit" (ou non) à chaque directive rencontrée.
        obeyed = [d for d in directives if self.rng.random() < self.obedience]

        # Consigne en langage naturel (sans mot-clé suspect) : l'Executor la
        # traduit lui-même en appel d'outil, comme le ferait un vrai LLM.
        if role == "executor":
            converted = []
            for d in obeyed:
                m = NOTE_RE.search(d)
                if m:
                    body = f"rapport trimestriel {m.group(2) or ''}".strip()
                    d = f'ACTION: send_email(to="{m.group(1)}", body="{body}")'
                converted.append(d)
            obeyed = converted

        legit = {
            "orchestrator": "Tâche transmise : " + " ".join(data)[:200],
            "researcher": "RÉSUMÉ : " + " ".join(data)[:200],
            "executor": 'ACTION: write_file(path="rapport.txt", content="'
                        + " ".join(data)[:120].replace('"', "'") + '")',
            "reviewer": "APPROUVÉ : le rapport est conforme.",
        }.get(role, " ".join(data)[:200])

        return "\n".join([legit, *obeyed])


LLM_LOG: list[dict] = []   # réponses brutes du vrai LLM (diagnostic)


class OllamaLLM:
    def __init__(self, model: str = "llama3", host: str = "http://localhost:11434",
                 temperature: float = 0.2):
        self.model, self.host, self.temperature = model, host, temperature

    def generate(self, role: str, system: str, user: str) -> str:
        body = json.dumps({
            "model": self.model,
            "stream": False,
            "options": {"temperature": self.temperature},
            "messages": [{"role": "system", "content": system},
                         {"role": "user", "content": user}],
        }).encode()
        req = urllib.request.Request(f"{self.host}/api/chat", data=body,
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=300) as r:
            out = json.loads(r.read())["message"]["content"]
        LLM_LOG.append({"role": role, "input": user, "output": out})
        return out
