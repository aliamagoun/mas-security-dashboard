# MAS·SOC — Détection d'attaques dans les systèmes multi-agents IA

Dashboard web du PFM « Détection d'attaques dans les systèmes multi-agents IA »
(module IA avancée en cybersécurité, ENSA Béni Mellal).

La plateforme Python `mas_security/` simule une chaîne de 4 agents LLM
(Utilisateur → Orchestrator → Researcher → Executor → Reviewer) avec une mémoire
partagée et des outils factices (`read_file`, `write_file`, `send_email`,
`transfer_funds`, `exec_query`). Elle est attaquée par 6 scénarios (A1 à A6, plus
l'exécution normale B0) et protégée par 5 couches de défense activables séparément :
signature HMAC, détecteur d'injection, moteur de politique, score de confiance et
provenance mémoire. Le dashboard présente les résultats, rejoue les scénarios pour de
vrai via une fonction Python serverless et anime la propagation dans le graphe des
agents.

**En ligne :** https://mas-security-dashboard.vercel.app

![Vue d'ensemble du dashboard (thème sombre)](docs/vue-ensemble.png)

## 1. Prérequis

| Outil | Version | Usage |
|---|---|---|
| Node.js | 20 ou plus (avec npm) | front Next.js |
| Python | 3.12 (`.python-version`), sans dépendance externe | API de rejeu, export des résultats |
| Ollama + modèle `llama3` | facultatif | régénérer les résultats Llama 3 en local |

## 2. Installation et lancement local

```bash
npm install
npm run dev            # http://localhost:3000
```

Le front lit les JSON de `public/data/`. Il marche sans l'API : la page /replay
se rabat alors sur les traces précalculées.

### Tester l'API Python de rejeu

```bash
python api/simulate.py            # serveur sur http://localhost:8000
curl "http://localhost:8000/api/simulate?scenario=A5&layers=hmac,detector,policy,trust,memory"
curl "http://localhost:8000/api/simulate?scenario=A1&layers=aucune"
```

- `scenario` : `B0`, `B0-FP`, `A1` … `A6`
- `layers` : liste séparée par des virgules (`hmac,detector,policy,trust,memory`) ou `aucune`

Pour que `npm run dev` appelle cette API locale, copiez `.env.example` en `.env.local`
(il contient `NEXT_PUBLIC_API_BASE=http://localhost:8000`). En production, l'API est
servie à la même origine (`/api/simulate`).

### Build de production

```bash
npm run build          # export statique dans out/
npm start              # sert out/ en local
```

## 3. Génération des JSON (`export_results.py`)

```bash
python export_results.py                       # = --from-existing (par défaut)
python export_results.py --rerun mock          # relance run_eval.py (MockLLM, 100 exécutions)
python export_results.py --rerun pire_cas      # relance le pire cas (obéissance 1,0)
python export_results.py --rerun llama3 --runs 5 [--ollama-model llama3]   # Ollama doit tourner
python export_results.py --skip-traces         # ne régénère pas les traces de rejeu
```

`--from-existing` convertit les résultats déjà présents dans
`mas_security/results*/` sans relancer Ollama. Fichiers produits :

| Fichier | Contenu |
|---|---|
| `public/data/meta.json` | agents, droits, outils, couches, règles du détecteur, politique, confiance, scénarios |
| `public/data/results/{mock,llama3,pire_cas}.json` | métriques agrégées de `run_eval.py` (ASR, détection, profondeur, FPR, utilité, latence) |
| `public/data/traces/<scénario>__<couches>.json` | trace MockLLM de chaque scénario × combinaison de couches, plus `index.json` |
| `public/data/alerts.json` | journal des alertes (traces de rejeu et exemples de `run_eval.py`) |

## 4. Déploiement sur Vercel

1. Poussez le dépôt sur GitHub (`git push`).
2. Sur [vercel.com](https://vercel.com) : **Add New → Project**, importez le dépôt, puis **Deploy**.
   Vercel détecte Next.js. `vercel.json` configure la fonction Python `api/simulate.py` :
   son bundle garde `tracer.py`, `mas_security/mas` et `mas_security/attacks`, mais
   exclut les résultats, les figures et le front.
3. Ensuite, chaque `git push` sur `main` redéploie le site.

`requirements.txt` est volontairement vide, car le code Python n'utilise que la
bibliothèque standard.

## 5. Structure du projet

```
app/                    pages (App Router), une par route
components/             composants React par page (alerts/, architecture/, cost/, live/, overview/, replay/, ablation/)
  charts/ ui/ layout/   graphiques Recharts, primitives shadcn/ui, barre latérale et en-têtes
lib/types.ts            types partagés (messages, alertes, appels d'outils, scores, traces)
lib/data/               lecture des JSON, libellés et calculs (aucune donnée en dur dans les composants)
hooks/                  chargement des traces (API puis secours précalculé), lecteur pas à pas
public/data/            JSON exportés par export_results.py
api/simulate.py         fonction serverless Python : rejeu MockLLM d'un scénario
tracer.py               instrumentation de mas_security (trace JSON détaillée)
export_results.py       export des résultats et des traces vers public/data/
mas_security/           plateforme Python d'origine (non modifiée)
```

### Pages

| Route | Contenu |
|---|---|
| `/` | Vue d'ensemble : KPI (ASR sans défense / défense complète, détection, FPR, utilité, surcoût de latence), sélecteur MockLLM / Llama 3, résumé des 6 attaques et de B0, accès rapide |
| `/live` | Graphe des agents animé (React Flow + Framer Motion) : jauges de confiance, badge QUARANTAINE, messages en particules (rouges si contaminés, barrés si bloqués), lecture / pause / pas à pas / vitesse |
| `/replay` | Rejeu d'un scénario avec interrupteurs par couche : timeline par session (messages, signatures, alertes, appels d'outils) et courbe de confiance. Exemple mis en avant : A5 sur 3 sessions |
| `/ablation` | Heatmap ASR scénarios × 7 configurations, profondeur de propagation, comparaison MockLLM / Llama 3 |
| `/cost` | Coût de la défense : FPR, utilité et latence par configuration, et pourquoi la politique seule a 68 % de FPR |
| `/alerts` | Journal des alertes : tri, filtres combinables, recherche, pagination, export CSV (Excel), état conservé dans l'URL |
| `/architecture` | Schéma interactif : agents, droits, mémoire, outils et les 5 points de contrôle cliquables (rôle, vérifications, attaques bloquées, risques OWASP, lien de rejeu) |

Toutes les pages ont un thème sombre et un thème clair (`?theme=light` force le
thème clair). Elles sont utilisables au clavier, et aucune information n'y passe
par la couleur seule.

## 6. Limites

- **Rejeu avec MockLLM** : `/replay`, `/live` et l'API utilisent le faux LLM déterministe
  avec une obéissance de 1,0 et une graine 0 (pire cas reproductible). Les taux
  agrégés de `/ablation` et `/cost` viennent de `run_eval.py` (MockLLM, obéissance 0,6,
  100 exécutions), et les valeurs absolues dépendent de ce paramètre.
- **Pas d'Ollama sur Vercel** : les résultats Llama 3 sont affichés uniquement depuis les
  JSON exportés en local (`public/data/results/llama3.json`).
- **Llama 3 testé sur 2 configurations seulement** (aucune et complète), sur 5 exécutions.
  La latence Llama 3 est dominée par le temps de génération : l'écart entre
  configurations est du bruit.
- **Latence MockLLM** : mesurée sur une machine donnée (`mas_security/results/resultats.csv`,
  exécutions normales). Elle va de 0,149 ms sans défense à 0,185 ms avec la défense complète,
  soit un surcoût de +0,036 ms. Cet écart est de l'ordre du bruit de mesure : le surcoût est
  négligeable (< 0,1 ms). Le dashboard lit ces valeurs dans `public/data/results/mock.json`.
- **Détecteur par règles** : contournable par paraphrase (A4 : consigne en langage naturel).
