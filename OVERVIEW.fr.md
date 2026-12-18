# Vue scindée

Affiche deux conversations Paseo côte à côte, même lorsqu'elles appartiennent à des espaces de travail ou à des appareils différents (ordinateur local, VPS distant et autres daemons Paseo).

## Fonctionnement

Le plugin ajoute un écran dédié **Vue scindée** en haut de la barre latérale ainsi qu'un menu dans l'en-tête de chaque espace de travail :

- **Multi-espace et multi-appareil** : associe librement n'importe quelles conversations parmi tous les hôtes connectés.
- **Sélecteur aligné sur la barre latérale avec filtres** : affiche le titre de l'espace de travail, le projet, l'appareil, l'état, l'activité récente et un aperçu du message. Recherche instantanément ou ouvre **Filtres et affichage** pour filtrer par appareil, projet ou statut, grouper par projet ou appareil, trier par activité ou titre, et afficher ou masquer sous-agents, aperçus et horodatages.
- **Séparation redimensionnable** : glisse la séparation centrale pour ajuster les largeurs, ou double-clique / double-tape dessus (`Ctrl+Maj+0` / `Cmd+Maj+0`) pour revenir à 50/50.
- **Commandes symétriques** : chaque panneau permet de changer de conversation, d'ouvrir son espace de travail, d'agrandir ou de retirer. Un bouton d'échange centré (`Ctrl+Maj+X` / `Cmd+Maj+X`) inverse les deux côtés.
- **Adapté mobile et tablette** : côte à côte sur ordinateur et tablette en paysage ; deux onglets en haut sur téléphone.
- **Volet scindé natif sur ordinateur** : sur ordinateur et web, **Ouvrir une conversation à côté…** (`Ctrl+Maj+O` / `Cmd+Maj+O`) ouvre un volet Paseo redimensionnable dans l'espace courant. Sur téléphone et tablette tactile, l'action ouvre directement la Vue scindée avec la conversation en cours à gauche et le sélecteur à droite.

## Prérequis et configuration

- Nécessite **Paseo 0.21.5 ou plus récent** sur le daemon et sur les applications clientes.
- Compatible ordinateur (Windows, macOS, Linux), web, iOS et Android.
- Disponible en anglais et en français (suit la langue configurée dans Paseo).
- Les raccourcis clavier sont personnalisables dans **Paramètres → Raccourcis**.

## Données, confidentialité et limites

- Plugin uniquement côté client : aucun sous-processus serveur, aucune exécution shell, aucun appel réseau externe.
- Enregistre uniquement les identifiants des deux dernières conversations, leurs hôtes, le ratio de largeur et les préférences d'affichage du sélecteur dans les réglages locaux de l'appareil (`scope: "device"`).
- La rangée Tâches / Sous-agents au-dessus du compositeur n'est pas affichée dans les conversations embarquées via `AgentChat`.
