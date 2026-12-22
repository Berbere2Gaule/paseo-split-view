export type Lang = "en" | "fr";

// French typography: a no-break space before : ? ! and inside numbers with units.
const nb = "\u00a0";

type Six = [string, string, string, string, string, string];

export interface Strings {
  splitView: string;
  /** Paseo keeps this sidebar label in English. */
  workspaces: string;
  /** Sidebar titles (workspace titles). */
  ws: Six;
  /** Compact sidebar times, as Paseo shows them. */
  times: Six;
  /** Picker times ("2m ago"), from the plugin's own strings. */
  ago: Six;
  /** Agent titles, shown as the picker preview line. */
  agentTitles: Six;
  watchMode: string;
  composerPlaceholder: string;
  menu: { compare: string; left: string; right: string; top: string; bottom: string; pane: string };
  picker: { title: string; compareSub: string; search: string; markLeft: string };
  oauth: {
    earlierPrompt: string;
    earlierAnswer: string;
    prompt: string;
    tool: string;
    answer: string;
    bullets: [string, string, string];
    worked: string;
  };
  p99: {
    earlierPrompt: string;
    earlierTool: string;
    earlierAnswer: string;
    prompt: string;
    tool: string;
    rootCause: string;
    answer: string;
    cols: [string, string, string, string];
    healthy: string;
    fix: string;
    worked: string;
  };
  captions: [string, string, string, string, string];
  outroTitle: string;
  outroSub: string;
}

export const STRINGS: Record<Lang, Strings> = {
  en: {
    splitView: "Split view",
    workspaces: "Workspaces",
    ws: [
      "Fix OAuth token refresh race",
      "Migrate checkout form to Zod v4",
      "Add keyboard navigation to table",
      "Investigate p99 latency spike",
      "Tune PostgreSQL connection pool",
      "Rate limiter sliding window tests",
    ],
    times: ["2m", "1h", "4h", "now", "3h", "1d"],
    ago: ["2m ago", "1h ago", "4h ago", "just now", "3h ago", "1d ago"],
    agentTitles: [
      "Deduplicate the in-flight token refresh",
      "Convert the checkout schema",
      "Arrow keys and focus ring",
      "Read the nginx upstream logs",
      "Raise the pool size to 50",
      "Cover burst and refill cases",
    ],
    watchMode: "Watch",
    composerPlaceholder: "Message the agent, mention @files, or use /commands and /skills",
    menu: {
      compare: "Compare…",
      left: "Send left",
      right: "Send right",
      top: "Send top",
      bottom: "Send bottom",
      pane: "Show another conversation in this workspace…",
    },
    picker: {
      title: "Choose a conversation",
      compareSub: "Compare with “Fix OAuth token refresh race”",
      search: "Search workspace, project, device, or message",
      markLeft: "on the left",
    },
    oauth: {
      earlierPrompt: "Users report random logouts after leaving a tab open for 30 minutes. Can you inspect auth/session.ts?",
      earlierAnswer:
        "Checked `auth/session.ts` and the API client interceptor: tokens expire after 30 min, and every failed 401 calls `postRefresh()` independently without coordination.",
      prompt:
        "Parallel API calls after idle trigger duplicate refresh requests and log the user out. Can you deduplicate the in-flight refresh and add a regression test?",
      tool: "Edited 2 files and ran 3 commands",
      answer:
        "Found the race in `ensureFreshToken()`: concurrent 401 retries each rotated the single-use refresh token, so the second request revoked the session.",
      bullets: [
        "Shared the active refresh promise across concurrent callers.",
        "Added a 10-way parallel 401 test asserting exactly 1 refresh call.",
        "All 42 unit tests pass (`vitest run`).",
      ],
      worked: "Worked for 2m 26s",
    },
    p99: {
      earlierPrompt: "We just rolled out v2.14.0 to prod-vps. Watch the latency metrics and alert if anything regresses.",
      earlierTool: "Ran 2 commands",
      earlierAnswer:
        "CPU and memory are flat at 22%, error rate is 0.0%, but `audit_logs` read IOPS climbed sharply two minutes after the rollout.",
      prompt: "Check the nginx upstream logs on prod-vps: p99 jumped from 85\u00a0ms to 640\u00a0ms right after the deploy.",
      tool: "Ran 4 commands and used 1 other tool",
      rootCause: "Root cause",
      answer:
        "The new `/api/v2/events` query runs a sequential scan on `audit_logs` (4.2M rows): the composite index only covers `(org_id, created_at)`, without `kind`.",
      cols: ["Endpoint", "Before", "After", "Cause"],
      healthy: "Healthy",
      fix: "Fix",
      worked: "Worked for 4m 8s",
    },
    captions: [
      "Compare any conversation in Split view",
      "Pick a second one — or start a new one — from any device",
      "Swap sides, follow subagents, or forward replies",
      "Watch mode: hide the composer without missing alerts",
      "Side by side or stacked, on desktop, tablet and phone",
    ],
    outroTitle: "Split view for Paseo",
    outroSub: "Two conversations, one screen",
  },
  fr: {
    splitView: "Vue scindée",
    workspaces: "Workspaces",
    ws: [
      "Corriger le refresh du jeton OAuth",
      "Migrer le paiement vers Zod v4",
      "Navigation clavier dans le tableau",
      "Analyser le pic de latence p99",
      "Régler le pool PostgreSQL",
      "Tests du limiteur à fenêtre glissante",
    ],
    times: ["2m", "1h", "4h", "now", "3h", "1d"],
    ago: [`il y a 2${nb}min`, `il y a 1${nb}h`, `il y a 4${nb}h`, "à l'instant", `il y a 3${nb}h`, `il y a 1${nb}j`],
    agentTitles: [
      "Dédupliquer le refresh du jeton en cours",
      "Convertir le schéma du paiement",
      "Flèches et anneau de focus",
      "Lire les logs upstream de nginx",
      "Passer le pool à 50 connexions",
      "Couvrir les cas de rafale",
    ],
    watchMode: "Suivi",
    composerPlaceholder: "Écrivez à l'agent, mentionnez des @fichiers ou utilisez les /commandes et /skills",
    menu: {
      compare: "Comparer…",
      left: "À gauche",
      right: "À droite",
      top: "En haut",
      bottom: "En bas",
      pane: "Afficher une autre conversation dans cet espace…",
    },
    picker: {
      title: "Choisir une conversation",
      compareSub: `Comparer avec «${nb}Corriger le refresh du jeton OAuth${nb}»`,
      search: "Rechercher un espace, projet, appareil ou message",
      markLeft: "à gauche",
    },
    oauth: {
      earlierPrompt: `Des utilisateurs sont déconnectés après 30${nb}min d'inactivité. Tu peux vérifier auth/session.ts${nb}?`,
      earlierAnswer: `Vérifié dans \`auth/session.ts\` et l'intercepteur API${nb}: les jetons expirent au bout de 30${nb}min et chaque 401 rappelle \`postRefresh()\` sans verrou.`,
      prompt: `Après une période d'inactivité, des appels API parallèles déclenchent plusieurs rafraîchissements du jeton et déconnectent l'utilisateur. Tu peux dédupliquer le rafraîchissement en cours et ajouter un test${nb}?`,
      tool: "2 fichiers modifiés et 3 commandes exécutées",
      answer: `La course est dans \`ensureFreshToken()\`${nb}: chaque nouvelle tentative après un 401 faisait tourner le jeton à usage unique, et la seconde requête révoquait la session.`,
      bullets: [
        "La promesse de rafraîchissement en cours est partagée entre les appelants.",
        "Ajout d'un test de 10 appels 401 parallèles qui vérifie un seul rafraîchissement.",
        "Les 42 tests unitaires passent (`vitest run`).",
      ],
      worked: "A travaillé pendant 2m 26s",
    },
    p99: {
      earlierPrompt: `On vient de déployer v2.14.0 sur prod-vps. Surveille la latence et préviens-moi si quelque chose régresse.`,
      earlierTool: "2 commandes exécutées",
      earlierAnswer: `CPU et mémoire stables à 22${nb}%, taux d'erreur à 0,0${nb}%, mais les lectures disque sur \`audit_logs\` ont grimpé deux minutes après la mise en ligne.`,
      prompt: `Regarde les logs upstream de nginx sur prod-vps${nb}: le p99 est passé de 85${nb}ms à 640${nb}ms juste après le déploiement.`,
      tool: "4 commandes exécutées et 1 autre outil utilisé",
      rootCause: "Cause",
      answer: `La nouvelle requête \`/api/v2/events\` fait un parcours séquentiel de \`audit_logs\` (4,2${nb}millions de lignes)${nb}: l'index composite ne couvre que \`(org_id, created_at)\`, sans \`kind\`.`,
      cols: ["Route", "Avant", "Après", "Cause"],
      healthy: "Normal",
      fix: "Correctif",
      worked: "A travaillé pendant 4m 8s",
    },
    captions: [
      "Compare n'importe quelle conversation dans la vue scindée",
      "Choisis la seconde — ou crée-en une — sur n'importe quel appareil",
      "Échange les côtés, suis les sous-agents ou transfère une réponse",
      `Mode suivi${nb}: masque la saisie sans manquer aucune alerte`,
      "Côte à côte ou empilées, sur ordinateur, tablette et téléphone",
    ],
    outroTitle: "Vue scindée pour Paseo",
    outroSub: "Deux conversations, un seul écran",
  },
};
