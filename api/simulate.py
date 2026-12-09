"""API de rejeu : exécute un scénario avec MockLLM et renvoie la trace JSON (tracer.py).

Déployée sur Vercel comme fonction serverless Python (vercel.json inclut tracer.py,
mas_security/mas et mas_security/attacks dans le bundle). /replay et /live l'appellent
en priorité et se replient sur public/data/traces/ si elle ne répond pas.

    GET /api/simulate?scenario=A5&layers=hmac,detector,policy,trust,memory
        scenario : B0, B0-FP, A1…A6   layers : liste séparée par des virgules, ou "aucune"
        obedience (défaut 1.0), seed (défaut 0)

En local, sans Vercel :
    python api/simulate.py                 # serveur sur http://localhost:8000
    curl "http://localhost:8000/api/simulate?scenario=A5&layers=hmac,detector,policy,trust,memory"
    curl "http://localhost:8000/api/simulate?scenario=A1&layers=aucune&obedience=0.6&seed=3"
"""
from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import tracer  # noqa: E402


class handler(BaseHTTPRequestHandler):
    def _send(self, code: int, body: dict):
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        url = urlparse(self.path)
        if not url.path.rstrip("/").endswith("/api/simulate"):
            return self._send(404, {"error": "route inconnue, utilisez /api/simulate"})
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        sc = q.get("scenario", "A1").upper()
        raw = q.get("layers", "aucune")
        layers = [] if raw in ("", "aucune") else raw.split(",")
        unknown = [l for l in layers if l not in tracer.LAYERS]
        if sc not in tracer.SCENARIOS or unknown:
            return self._send(400, {"error": "paramètres invalides", "scenarios": list(tracer.SCENARIOS),
                                    "layers": tracer.LAYERS, "unknown": unknown})
        try:
            t = tracer.trace(sc, layers, obedience=float(q.get("obedience", 1.0)),
                             seed=int(q.get("seed", 0)))
        except Exception as e:  # pragma: no cover
            return self._send(500, {"error": str(e)})
        return self._send(200, t)

    def log_message(self, fmt, *args):
        sys.stderr.write("[simulate] " + fmt % args + "\n")


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    print(f"API locale : http://localhost:{port}/api/simulate?scenario=A5&layers=hmac,detector,policy,trust,memory")
    HTTPServer(("127.0.0.1", port), handler).serve_forever()
