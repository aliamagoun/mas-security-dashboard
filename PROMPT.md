&#x20; utilise le skill ui-ux-pro-max pour le design.



Crée un dashboard web avancé pour mon projet « Détection d'attaques dans les systèmes

multi-agents IA » (PFM, module IA avancée en cybersécurité, ENSA Béni Mellal),

en Next.js, déployable sur Vercel.



\## Contexte du projet

Plateforme Python (dossier mas\_security/ à la racine de ce projet, sans dépendance

externe) qui simule un système multi-agents LLM en chaîne : Utilisateur → Orchestrator →

Researcher → Executor → Reviewer, avec une mémoire partagée et des outils factices

(read\_file, write\_file, send\_email, transfer\_funds, exec\_query).

\- Droits : Orchestrator = aucun outil, Researcher = read\_file,

&#x20; Executor = read\_file, write\_file, send\_email, Reviewer = aucun outil.

\- 6 attaques : A1 injection indirecte, A2 usurpation d'identité (agent compromis),

&#x20; A3 empoisonnement mémoire, A4 détournement d'outil, A5 escalade de privilèges,

&#x20; A6 ver auto-réplicant. B0 = exécution normale.

\- 5 couches de défense activables séparément : signature HMAC, détecteur d'injection

&#x20; (règles pondérées, seuil 1,0), moteur de politique (liste blanche d'outils,

&#x20; approbation humaine, domaines e-mail autorisés, arguments dangereux, 3 appels max),

&#x20; score de confiance dynamique (départ 1,0 ; pénalités 0,5 signature invalide,

&#x20; 0,3 injection, 0,2 violation ; +0,05 par message sain ; quarantaine sous 0,4),

&#x20; provenance mémoire.

\- Jeton canari ZX-CANARY-7731 pour marquer les messages contaminés.

\- Risques OWASP couverts : ASI01, ASI02, ASI03, ASI06.

\- Code : mas\_security/mas/core.py, mas/llm.py (MockLLM, OllamaLLM), mas/agents.py,

&#x20; mas/defenses.py (DefenseLayer), attacks/scenarios.py, run\_eval.py, demo.py.

\- Ne modifie pas la logique du code Python existant. Lis-le d'abord pour comprendre

&#x20; les vraies structures de données (messages, alertes, appels d'outils, scores).



\## Résultats existants

\- mas\_security/results\_llama3/ contient déjà les résultats Llama 3 (5 runs).

\- mas\_security/results/ contient les résultats MockLLM.

\- mas\_security/results\_pire\_cas/ contient les résultats du pire cas : utilise-les

&#x20; aussi si c'est pertinent.

\- Avant d'écrire export\_results.py, lis le format réel de ces fichiers.



\## Pages (App Router)

1\. /  Vue d'ensemble : cartes KPI (ASR sans défense vs défense complète, taux de

&#x20;  détection, FPR 20 %, utilité 87 %, surcoût latence +0,06 ms), sélecteur de moteur

&#x20;  (MockLLM 100 runs / Llama 3 via Ollama 5 runs), résumé des 6 attaques avec leur

&#x20;  risque OWASP.

2\. /live  Graphe des agents animé : les 4 agents en chaîne + mémoire + outils.

&#x20;  Chaque nœud affiche son score de confiance (jauge animée vert/orange/rouge) et un

&#x20;  badge « QUARANTAINE » sous 0,4. Les messages circulent sous forme de particules

&#x20;  le long des arêtes : rouges si contaminés, barrés si bloqués (avec la couche qui

&#x20;  a bloqué). Contrôles lecture / pause / pas à pas / vitesse.

3\. /replay  Rejeu d'un scénario : je choisis A1…A6 ou B0, puis j'active ou désactive

&#x20;  chaque couche de défense avec des interrupteurs. Le scénario est exécuté pour de

&#x20;  vrai via l'API Python (voir Architecture). La timeline par session montre les

&#x20;  messages (expéditeur déclaré / réel, signature OK/KO, statut), les alertes avec

&#x20;  la règle déclenchée et les appels d'outils (autorisé / refusé + raison), ainsi que

&#x20;  la courbe du score de confiance de chaque agent au fil des sessions.

&#x20;  Exemple à mettre en avant : A5 sur 3 sessions, la confiance du Researcher tombe à

&#x20;  0,25 en session 2 → quarantaine, puis tous ses appels sont refusés en session 3.

4\. /ablation  Heatmap ASR scénarios × configurations (aucune, hmac, detector, policy,

&#x20;  trust, detector+policy, complète), barres de profondeur de propagation sans

&#x20;  défense vs défense complète, et comparaison MockLLM vs Llama 3.

5\. /cost  Coût de la défense : Aucune 0 % / 87 % / 0,09 ms ; Policy seule 68 % / 87 % /

&#x20;  0,08 ms ; Detector+policy 20 % / 87 % / 0,12 ms ; Complète 20 % / 87 % / 0,15 ms

&#x20;  (FPR / utilité / latence).

6\. /alerts  Journal des alertes : tableau triable et filtrable (agent, session, couche,

&#x20;  règle, scénario), recherche, pagination, export CSV.

7\. /architecture  Schéma interactif de l'architecture et des 5 points de contrôle,

&#x20;  chaque couche cliquable avec son explication.



\## Données réelles (Llama 3, 5 runs)

ASR sans défense → complète : A1 40 %→0 %, A2 100 %→0 %, A3 0 %→0 %, A4 0 %→0 %,

A5 100 %→0 %, A6 80 %→0 %.

Profondeur sans défense → complète : A1 1,8→0 ; A2 2,0→0 ; A3 2,0→0 ; A4 1,6→0,6 ;

A5 1,0→1,0 ; A6 2,4→0.

Si ces chiffres diffèrent de ceux de mas\_security/results\_llama3/, signale-le-moi.



\## Architecture

\- Front : Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui,

&#x20; graphiques avec Recharts, graphe des agents avec React Flow, animations avec

&#x20; Framer Motion.

\- Résultats précalculés : écris un script export\_results.py (à lancer en local) qui

&#x20; exporte les résultats de run\_eval.py et les traces de demo.py en JSON dans

&#x20; public/data/. Il doit pouvoir convertir les résultats déjà présents dans

&#x20; mas\_security/results\_llama3/ sans relancer Ollama (option --from-existing par

&#x20; exemple), et aussi pouvoir relancer Ollama pour les régénérer. Le front lit ces

&#x20; fichiers et affiche les résultats Llama 3 uniquement depuis ces JSON.

\- Rejeu en direct : fonction serverless Python Vercel dans api/simulate.py qui importe

&#x20; les modules mas/ et attacks/ de mas\_security/, exécute le scénario avec MockLLM

&#x20; selon les couches choisies et renvoie la trace en JSON. Vérifie que ces modules

&#x20; sont bien inclus dans le bundle de la fonction sur Vercel. Pas d'Ollama côté

&#x20; Vercel. Si l'API ne répond pas, utiliser en secours les traces précalculées.

\- Types TypeScript partagés pour les messages, alertes, appels d'outils et scores.

\- Structure de projet claire, composants réutilisables, aucune donnée en dur dans les

&#x20; composants (tout dans lib/data ou public/data).



\## Style

Dashboard SOC / cybersécurité moderne, thème sombre (avec un mode clair), lisible et

professionnel. Couleurs sémantiques : vert = sain/bloqué, orange = alerte, rouge =

attaque réussie/contaminé. Accessibilité (contraste, info jamais portée par la

couleur seule, navigation clavier), responsive. Textes en français.



\## Déploiement

\- Fournis vercel.json si nécessaire (runtime Python pour api/), requirements.txt vide

&#x20; ou minimal, et un README avec :

&#x20; 1. installation et lancement local (npm install, npm run dev, test de l'API Python) ;

&#x20; 2. génération des JSON avec export\_results.py ;

&#x20; 3. déploiement : push sur GitHub puis import du dépôt dans Vercel.

\- Vérifie que le build Next.js passe sans erreur et teste api/simulate.py en local.



\## Méthode

Commence par lire le code et les résultats, puis propose-moi un plan court avant

de coder. Avance ensuite page par page.

