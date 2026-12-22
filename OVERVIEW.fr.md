# Vue scindée

Une vue scindée légère et 100 % client pour suivre et piloter deux conversations Paseo en même temps — même d'espaces de travail ou d'appareils différents (ordinateur local, VPS distant et autres daemons Paseo), sur ordinateur, tablette et mobile.

Aucun gestionnaire de grilles complexe, aucun sous-processus serveur, aucune configuration : simplement deux conversations natives côte à côte ou empilées, accessibles en un clic depuis la barre latérale.

## Fonctionnement

Le plugin ajoute un écran dédié **Vue scindée** en haut de la barre latérale ainsi qu'un menu dans l'en-tête de chaque espace de travail :

- **Multi-espace et multi-appareil** : associez librement n'importe quelles conversations parmi tous les hôtes connectés, avec gestion claire des appareils hors ligne ou conversations archivées.
- **Comparer avec… et placements précis** : utilisez **Comparer avec…** depuis le menu d'en-tête ou le Command Center pour ancrer la conversation courante et choisir immédiatement la seconde — annuler restaure votre paire précédente intacte. Vous pouvez aussi envoyer directement une conversation à gauche, à droite, en haut ou en bas depuis le menu d'en-tête (toutes les actions restent configurables dans **Paramètres → Raccourcis**).
- **Conversations liées (parent ↔ sous-agents)** : dès qu'une conversation possède un agent parent, des sous-agents ou des processus en arrière-plan, un discret badge apparaît dans son en-tête. Appuyez dessus pour voir l'état des sous-agents et ouvrir n'importe quel sous-agent ou le parent directement dans l'autre moitié de la vue en un appui.
- **Disposition côte à côte ou empilée** : glissez la séparation pour ajuster les tailles (mémorisées séparément en côte à côte et en empilé), double-cliquez ou appuyez deux fois (`Ctrl+Maj+0` / `Cmd+Maj+0`) pour revenir à 50/50, ou basculez entre **côte à côte** et **empilé verticalement** (`Ctrl+Maj+L` / `Cmd+Maj+L`). Sur téléphone, choisissez librement entre deux onglets en haut ou l'affichage empilé.
- **Mode suivi par conversation** : le bouton œil de l'en-tête (`Ctrl+Maj+1` / `Ctrl+Maj+2`) masque le champ de saisie tout en gardant les demandes de permission et questions interactives — idéal pour suivre un agent sans acquitter ses alertes par erreur. Les panneaux masqués (en mode agrandi ou sur l'onglet mobile inactif) conservent aussi leurs alertes et leurs brouillons.
- **Transfert de la dernière réponse** : lorsque deux conversations sont ouvertes, le menu **⋯** de l'en-tête affiche un aperçu modifiable de la dernière réponse pour l'insérer dans le brouillon de l'autre panneau, l'envoyer en file d'attente (y compris entre appareils, sans interrompre un tour en cours) ou la copier.
- **Sélecteur lisible avec filtres, création et paires récentes** : affiche les icônes de projet, l'appareil, l'état et l'horodatage, en mettant automatiquement le titre de l'agent en premier pour les sous-agents et les espaces partagés. Rouvrez vos paires récentes en un appui lorsque la vue est vide, recherchez instantanément, ouvrez **Filtres et affichage** (avec *Effacer les filtres* et *Réinitialiser l'affichage* séparés) ou appuyez sur **+** pour créer une nouvelle conversation par dossier/projet (avec choix du fournisseur et du modèle, ou accès direct à l'écran natif de Paseo pour parcourir l'hôte).
- **Commandes claires** : chaque en-tête n'agit que sur sa conversation — appuyez sur le titre pour changer de conversation, puis conversations liées (si présentes), mode suivi, agrandir (`Ctrl+Maj+M`, avec un point d'alerte sur Restaurer si l'autre panneau requiert votre attention), menu **⋯** (transférer la dernière réponse, ouvrir dans Paseo, ou échanger en mode agrandi / onglets — remplacé directement par **↗** lorsqu'un seul panneau est ouvert) et **×** pour retirer. Les commandes de la vue entière sont réunies dans une pastille centrée sur la séparation dans les deux orientations : échanger les deux côtés (`Ctrl+Maj+X` / `Cmd+Maj+X`) et changer la disposition.
- **Un volet dans l'espace sur ordinateur** : sur ordinateur et grands écrans web, **Afficher une autre conversation dans cet espace…** ouvre une conversation de n'importe quel espace ou appareil dans un volet Paseo redimensionnable, à côté de vos fichiers et terminaux, avec mode suivi mémorisé.

## Prérequis et configuration

- Nécessite **Paseo 0.21.5 ou plus récent** sur le daemon et sur les applications clientes (testé avec Paseo 0.22+).
- Compatible ordinateur (Windows, macOS, Linux), web, iOS et Android.
- Disponible en anglais et en français (suit la langue configurée dans Paseo).
- Les raccourcis clavier sont personnalisables dans **Paramètres → Raccourcis**.

## Données, confidentialité et limites

- Plugin uniquement côté client : aucun sous-processus serveur, aucune exécution shell, aucun appel réseau externe.
- Enregistre uniquement les identifiants des deux dernières conversations, les paires récentes, leurs hôtes, les ratios, l'orientation, les modes de suivi et les préférences d'affichage du sélecteur dans les réglages locaux de l'appareil (`scope: "device"`).
- La liste interne des tâches au-dessus du champ de saisie n'est pas exposée aux plugins par `AgentChat` ; utilisez **Ouvrir dans Paseo** pour accéder aux contrôles complets de l'espace (tâches, scripts et terminaux).
