# Vue scindée

Une vue scindée légère et 100 % client pour suivre et piloter deux conversations Paseo en même temps — même d'espaces de travail ou d'appareils différents (ordinateur local, VPS distant et autres daemons Paseo), sur ordinateur, tablette et mobile.

Aucun gestionnaire de grilles complexe, aucun sous-processus serveur, aucune configuration : simplement deux conversations natives côte à côte ou empilées, accessibles en un clic depuis la barre latérale.

## Fonctionnement

Le plugin ajoute un écran dédié **Vue scindée** en haut de la barre latérale ainsi qu'un menu dans l'en-tête de chaque espace de travail :

- **Multi-espace et multi-appareil** : associe librement n'importe quelles conversations parmi tous les hôtes connectés, avec gestion claire des appareils hors ligne ou conversations archivées.
- **Disposition côte à côte ou empilée** : glisse la séparation pour ajuster les tailles, double-clique / double-tape (`Ctrl+Maj+0` / `Cmd+Maj+0`) pour revenir à 50/50, ou bascule entre **côte à côte** et **empilé haut/bas** (`Ctrl+Maj+L` / `Cmd+Maj+L`). Sur téléphone, choisis librement entre deux onglets en haut ou l'affichage empilé haut/bas.
- **Modes de saisie par panneau** : fais défiler chaque panneau entre **Complet**, **Simple** (champ texte seul) et **Lecture seule** (sans champ de saisie) pour gagner de la hauteur pendant qu'un agent travaille.
- **Sélecteur aligné sur la barre latérale avec filtres** : affiche le titre de l'espace de travail, le projet, l'appareil, l'état, l'activité récente et un aperçu du message. Recherche instantanément ou ouvre **Filtres et affichage** pour filtrer par appareil, projet ou statut, grouper par projet ou appareil, trier par activité ou titre, et afficher ou masquer sous-agents, aperçus et horodatages.
- **Commandes symétriques** : change de conversation, ouvre son espace de travail, agrandis ou retire depuis chaque en-tête. Un bouton d'échange centré (`Ctrl+Maj+X` / `Cmd+Maj+X`) inverse les deux conversations ainsi que leurs modes de saisie.
- **Volet scindé natif sur ordinateur** : sur ordinateur et web, **Ouvrir une conversation à côté…** (`Ctrl+Maj+O` / `Cmd+Maj+O`) ouvre un volet Paseo redimensionnable dans l'espace courant (avec le même choix Complet / Simple / Lecture seule). Sur téléphone et tablette tactile, l'action ouvre directement la Vue scindée avec la conversation en cours d'un côté et le sélecteur de l'autre.

## Prérequis et configuration

- Nécessite **Paseo 0.21.5 ou plus récent** sur le daemon et sur les applications clientes.
- Compatible ordinateur (Windows, macOS, Linux), web, iOS et Android.
- Disponible en anglais et en français (suit la langue configurée dans Paseo).
- Les raccourcis clavier sont personnalisables dans **Paramètres → Raccourcis**.

## Données, confidentialité et limites

- Plugin uniquement côté client : aucun sous-processus serveur, aucune exécution shell, aucun appel réseau externe.
- Enregistre uniquement les identifiants des deux dernières conversations, leurs hôtes, le ratio, l'orientation, les modes de saisie et les préférences d'affichage du sélecteur dans les réglages locaux de l'appareil (`scope: "device"`).
- La rangée Tâches / Sous-agents au-dessus du compositeur n'est pas affichée dans les conversations embarquées via `AgentChat`.
