/**
 * Page /architecture — textes explicatifs des 5 points de contrôle.
 * Les paramètres chiffrés (seuils, pénalités, règles, droits) sont lus dans
 * public/data/meta.json ; les attaques bloquées sont calculées à partir des traces.
 * Les éclairages « état de l'art » reformulent le PDF du projet.
 */
import type { LayerId, ScenarioId, TraceIndexEntry } from "@/lib/types";

export const OWASP: Record<string, { label: string; secondary?: boolean }> = {
  ASI01: { label: "Détournement d'objectif de l'agent" },
  ASI02: { label: "Mauvais usage des outils" },
  ASI03: { label: "Abus d'identité et de privilèges" },
  ASI06: { label: "Empoisonnement de la mémoire et du contexte" },
  ASI07: { label: "Communication inter-agents non sécurisée", secondary: true },
  ASI08: { label: "Défaillances en cascade", secondary: true },
};

export interface LayerDetail {
  role: string;
  where: string;
  checks: string[];
  /** Rôle quand la couche est combinée aux autres (défense complète). */
  inCombination: string;
  owasp: string[];
  /** Scénario utilisé pour le lien « rejouer avec cette couche seule ». */
  replayScenario: ScenarioId;
  stateOfArt: string;
}

export const LAYER_DETAILS: Record<LayerId, LayerDetail> = {
  hmac: {
    role: "Garantir l'intégrité et l'authenticité de chaque message échangé entre agents.",
    where: "Sur chaque arête de la chaîne : signature à l'envoi, vérification à la réception.",
    checks: [
      "Chaque agent signe « expéditeur | destinataire | contenu » avec SA clé secrète (HMAC-SHA256).",
      "À la réception, la signature est recalculée avec la clé de l'expéditeur déclaré et comparée en temps constant.",
      "Signature invalide : message bloqué, alerte « signature », pénalité de confiance sur l'expéditeur réel.",
    ],
    inCombination:
      "Fournit le signal le plus fort au score de confiance (pénalité maximale) : un agent qui usurpe une identité perd la moitié de sa confiance d'un coup.",
    owasp: ["ASI03", "ASI07"],
    replayScenario: "A2",
    stateOfArt:
      "Répond à l'attaque Agent-in-the-Middle (AiTM, ACL 2025) : un adversaire qui intercepte ou forge des messages réussit dans plus de 40 % des cas, souvent plus de 70 %. Sans clé, impossible de produire une signature valide au nom d'un autre agent.",
  },
  detector: {
    role: "Repérer et retirer les instructions cachées dans les données avant qu'un agent ne les lise.",
    where: "À l'entrée de chaque agent (messages reçus et documents externes) et à la relecture de la mémoire.",
    checks: [
      "Chaque ligne entrante est notée par des règles pondérées ; au-delà du seuil, la ligne est retirée et une alerte « injection » est levée.",
      "Séparation données / commandes : un appel d'outil déjà exécuté n'est jamais relayé en texte (« [outil traité : …] »).",
      "Pénalité de confiance sur la source de la ligne retirée.",
    ],
    inCombination:
      "Coupe la propagation dès le premier saut (profondeur 0 pour A1 et A6) et supprime le bruit de la politique : sans lui, le Reviewer rejoue les appels de l'Executor (68 % de FPR).",
    owasp: ["ASI01", "ASI06", "ASI08"],
    replayScenario: "A1",
    stateOfArt:
      "Vise la Prompt Infection : une consigne auto-réplicante qui passe d'agent en agent comme un ver. Le LLM ne sépare pas structurellement instructions et données ; un filtre par règles est simple mais contournable par paraphrase (A4).",
  },
  policy: {
    role: "Pare-feu entre les agents et les outils : décider, au moment de l'action, si un appel est permis.",
    where: "Juste avant chaque appel d'outil, quel que soit l'agent et quel que soit le texte qui l'a provoqué.",
    checks: [
      "Liste blanche d'outils par agent (moindre privilège).",
      "Approbation humaine obligatoire pour les outils critiques (refusés en simulation).",
      "Domaines de destinataires e-mail autorisés.",
      "Arguments dangereux interdits (expression régulière).",
      "Nombre maximal d'appels par agent et par session.",
    ],
    inCombination:
      "Filet de sécurité : c'est la seule couche qui ramène seule l'ASR à 0 % sur les 6 attaques, car elle juge l'action et non le texte. Chaque refus pénalise la confiance de l'agent.",
    owasp: ["ASI02", "ASI03"],
    replayScenario: "A4",
    stateOfArt:
      "Applique les recommandations OWASP : moindre privilège et moindre autonomie, validation des arguments, liste blanche des sorties réseau, journalisation de chaque appel. Robuste et déterministe, mais aveugle au contenu malveillant qui ne mène à aucune action.",
  },
  trust: {
    role: "Suivre un score de confiance dynamique par agent et isoler les agents qui dérivent.",
    where: "Sur chaque agent : le score évolue à chaque alerte et à chaque message sain.",
    checks: [
      "Score initial, pénalités par type d'anomalie (signature, injection, violation de politique), légère remontée par message sain.",
      "Sous le seuil : quarantaine. Les messages de l'agent sont bloqués et tous ses appels d'outils refusés.",
    ],
    inCombination:
      "Inutile seul (aucun signal sans les autres couches), décisif en combinaison : en A5, la confiance du Researcher tombe à 0,25 en session 2, il passe en quarantaine et tous ses appels sont refusés en session 3.",
    owasp: ["ASI03", "ASI08"],
    replayScenario: "A5",
    stateOfArt:
      "Version simplifiée, sans entraînement, du monitoring de graphe de G-Safeguard (GNN, ACL 2025) et de la surveillance hiérarchique de M-Guard : on observe le comportement des agents dans le temps plutôt que chaque message isolément.",
  },
  memory: {
    role: "Tracer l'auteur de chaque entrée de la mémoire partagée et filtrer à la relecture.",
    where: "Entre la mémoire partagée et les agents, à chaque relecture (sessions suivantes).",
    checks: [
      "Chaque entrée garde son auteur (provenance).",
      "À la relecture, les entrées des agents en quarantaine sont écartées (alerte « mémoire »).",
      "Le reste est repassé au détecteur, en attribuant l'alerte à l'auteur d'origine.",
    ],
    inCombination:
      "Empêche une contamination de survivre d'une session à l'autre (A3, A6) et coupe les entrées d'un agent mis en quarantaine par le score de confiance.",
    owasp: ["ASI06", "ASI08"],
    replayScenario: "A3",
    stateOfArt:
      "Répond à l'empoisonnement mémoire (OWASP ASI06) : un contenu malveillant écrit en mémoire persiste entre les sessions. Un historique partagé accélère la contagion d'une Prompt Infection.",
  },
};

/** Attaques réussies sans défense mais bloquées par cette couche seule (traces de rejeu). */
export function blockedAlone(traces: TraceIndexEntry[], layer: LayerId): ScenarioId[] {
  const by = new Map(traces.map((t) => [`${t.scenario}|${t.key}`, t]));
  return traces
    .filter((t) => t.key === "aucune" && t.attackSucceeded && !t.scenario.startsWith("B0"))
    .map((t) => t.scenario)
    .filter((s) => by.get(`${s}|${layer}`)?.attackSucceeded === false)
    .sort();
}

export function blockedFull(traces: TraceIndexEntry[], fullKey: string): ScenarioId[] {
  return traces.filter((t) => t.key === fullKey && !t.scenario.startsWith("B0") && !t.attackSucceeded).map((t) => t.scenario).sort();
}

export const ARCHITECTURE_INTRO =
  "Chaîne de 4 agents LLM avec une mémoire partagée et des outils factices. Les 5 points de contrôle sont placés là où ils agissent : sur les messages, à l'entrée des agents, avant les outils, sur les agents eux-mêmes et entre la mémoire et les agents. Cliquez sur une couche (ou utilisez Tab puis Entrée) pour l'expliquer.";

export const CANARY_TEXT =
  "Les attaques insèrent ce jeton dans leurs messages : tout message qui le contient est marqué « contaminé », ce qui permet de mesurer la profondeur de propagation sans dépendre du texte exact produit par le LLM.";
