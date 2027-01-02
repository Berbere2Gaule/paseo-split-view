# Vue scindée — Guide utilisateur

> [English version](guide.md) · [Retour au README](../README.md)

L'essentiel pour prendre en main **Vue scindée** dans Paseo en quelques gestes.

## 1. Démarrer en 30 secondes

1. **Ouvrir Vue scindée** : cliquez sur **Vue scindée** en haut de la barre latérale (ou `Ctrl+Maj+S` / `Cmd+Maj+S`), ou appuyez sur l'icône **Vue scindée** dans l'en-tête d'un espace de travail puis **Ouvrir avec une autre…**. Depuis une conversation, vous pouvez aussi taper `/split` dans le champ de saisie.
2. **Choisir deux conversations** : sélectionnez la première conversation, puis la seconde — sur n'importe quel espace de travail ou hôte connecté. Utilisez la recherche, les onglets d'hôtes, **Filtres** (statut, période, projet, fournisseur, étiquettes) ou **Tri et affichage** pour affiner la liste. La recherche trouve aussi les étiquettes des espaces de travail.
   - Pour en créer une, appuyez sur **+**. Dans un projet git, choisissez entre **Répertoire du projet** (par défaut) et **Nouveau worktree**, créé à partir de la branche par défaut. Pour choisir la branche, passez par **Créer un nouvel espace de travail dans Paseo…**.
3. **Ajuster la disposition** :
   - Glissez le séparateur pour redimensionner ; double-cliquez ou appuyez deux fois (`Ctrl+Maj+0` / `Cmd+Maj+0`) pour revenir à **50/50**.
   - Utilisez la pastille centrée sur le séparateur pour **inverser les panneaux** (`Ctrl+Maj+X` / `Cmd+Maj+X`) ou basculer **côte à côte ↔ empilé** (`Ctrl+Maj+L` / `Cmd+Maj+L`).
   - Le séparateur suit la souris ou le doigt, et cliquer dans un panneau le rend actif.
   - Appuyez sur le titre d'une conversation pour la changer, ou sur **×** pour la retirer. Un bandeau **Annuler** apparaît brièvement en haut en cas de fausse manœuvre.

## 2. Usages courants

- **Suivre un agent sans risque (Lecture seule)** : appuyez sur l'icône **œil** (`Ctrl+Maj+1` / `Ctrl+Maj+2`) pour masquer le champ de saisie tout en gardant interactives les demandes de permission et les questions.
- **Demander un 2e avis (ou forker tout l'historique)** : ouvrez le menu **⋯** d'une conversation → **Demander un 2e avis…**. Choisissez entre **Dernière réponse** et **Toute la conversation** (joint l'historique complet au nouvel agent), choisissez le fournisseur et le modèle, puis appuyez sur `Ctrl+Entrée` / `Cmd+Entrée` pour créer et ouvrir dans l'autre panneau.
- **Changer de fournisseur sans quitter Vue scindée** : ouvrez le menu **⋯** d'une conversation → **Changer de fournisseur…** pour déplacer une conversation en attente vers un autre fournisseur ou modèle (Paseo transmet un résumé au prochain message).
- **Transférer une réponse ou écrire aux deux** :
  - Depuis **⋯** → **Envoyer la réponse…** pour prévisualiser, appliquer un préfixe rapide (*Critiquer*, *Résumer*, *Continuer*), pré-remplir la saisie de l'autre panneau, envoyer directement (même entre hôtes) ou copier.
  - Depuis **⋯** → **Envoyer un message aux deux…** (`Ctrl+Maj+Y` / `Cmd+Maj+Y`) pour envoyer le même message aux deux conversations en parallèle.
- **Suivre un sous-agent à côté du parent** : lorsqu'une conversation a un agent parent, des sous-agents Paseo, des sous-agents internes du fournisseur ou des processus en arrière-plan, appuyez sur le badge discret dans son en-tête pour ouvrir une conversation liée dans l'autre panneau ou consulter le dernier retour d'un sous-agent du fournisseur.
- **Garder vos paires habituelles sous la main** : épinglez jusqu'à **3 paires** depuis le menu **⋯** ou une ligne de paire. Rouvrez vos paires épinglées ou récentes depuis l'écran vide, le bouton signet du sélecteur ou **⋯ → Paires enregistrées…**.
- **Ajouter une conversation dans un espace de travail (ordinateur)** : depuis le bouton d'en-tête d'un espace de travail → **Ajouter une conversation dans cet espace de travail…** pour ouvrir une seconde conversation dans un panneau redimensionnable à côté de vos fichiers et terminaux.

## 3. Raccourcis clavier

Les raccourcis ci-dessous s'appliquent lorsque **Vue scindée** est ouverte (sauf *Ouvrir* et *Ouvrir avec une autre…*, disponibles partout) et sont personnalisables dans **Paramètres → Raccourcis**.

| Action | Windows / Linux | macOS |
| --- | --- | --- |
| Ouvrir Vue scindée | `Ctrl+Maj+S` | `Cmd+Maj+S` |
| Inverser les panneaux | `Ctrl+Maj+X` | `Cmd+Maj+X` |
| Basculer côte à côte / empilé | `Ctrl+Maj+L` | `Cmd+Maj+L` |
| Revenir à 50/50 | `Ctrl+Maj+0` | `Cmd+Maj+0` |
| Basculer vers l'autre panneau | `Ctrl+Maj+O` | `Cmd+Maj+O` |
| Agrandir / restaurer le panneau actif | `Ctrl+Maj+M` | `Cmd+Maj+M` |
| Lecture seule (gauche / haut) | `Ctrl+Maj+1` | `Cmd+Maj+1` |
| Lecture seule (droite / bas) | `Ctrl+Maj+2` | `Cmd+Maj+2` |
| Envoyer un message aux deux | `Ctrl+Maj+Y` | `Cmd+Maj+Y` |

*Autres actions assignables (sans raccourci par défaut)* : envoi direct (*gauche*, *droite*, *haut*, *bas*), changer la conversation gauche/droite et *Annuler*.

## 4. Avec Sidebar+

Lorsque [Sidebar+](https://github.com/Berbere2Gaule/paseo-sidebar-plus) est installé avec Vue scindée :

- **Envoi direct et 2e avis depuis la barre latérale** : clic droit ou appui long sur n'importe quel espace de travail dans Sidebar+ pour l'ouvrir avec un autre, demander un 2e avis dans Vue scindée, ou l'envoyer directement à gauche, à droite, en haut ou en bas.
- **Icônes et couleurs d'hôtes partagées** : les en-têtes et le sélecteur de Vue scindée reprennent automatiquement vos icônes et couleurs d'hôtes définies dans Sidebar+.
- **Repères dans la barre latérale** : lorsque Vue scindée est affichée, Sidebar+ signale discrètement les espaces de travail ouverts dans les deux panneaux.

## 5. Avec Easy Browser

Avec [Easy Browser](https://github.com/Berbere2Gaule/paseo-easy-browser) **0.3.0 ou plus récent** actif sur le même hôte, vous pouvez garder un site local à côté d'une conversation :

1. Ouvrez une conversation d'un côté.
2. De l'autre côté, choisissez **Serveurs locaux** en haut du sélecteur, puis votre site.

- **Espace de travail** : la liste est celle de l'espace de travail de la conversation d'en face. Si vous changez ensuite cette conversation, le site reste celui de son espace. Pour passer au nouveau, appuyez sur le titre du site, puis de nouveau sur **Serveurs locaux**.
- **Fermer** : appuyez sur **×** pour retrouver ce qui était là, ou sur le titre pour choisir une conversation. Un seul site peut être ouvert à la fois, et il n'est jamais gardé dans vos paires.
- **Téléphone** : le site et la conversation sont dans les deux onglets du haut, pas empilés.
- **Absent du sélecteur ?** Vérifiez qu'une conversation est ouverte en face et qu'Easy Browser tourne sur son hôte.

## 6. Mobile, tablette et limites

- **Téléphone** : basculez librement entre **deux onglets en haut** et l'affichage **empilé** ; le bouton d'en-tête d'un espace de travail lance directement **Ouvrir avec une autre…** en un geste.
- **Tablette en portrait** : le premier lancement s'ouvre par défaut en mode empilé pour plus de confort de lecture, et le mode côte à côte réduit la largeur minimale pour garder le redimensionnement fluide.
- **Toucher dans un navigateur** : si vous utilisez Paseo dans un navigateur sur un écran tactile, toucher un site local ne marque pas son panneau comme actif. Le site répond normalement.
- **Confidentialité et stockage** : 100 % client (aucun sous-processus serveur, aucune exécution shell, aucun appel réseau externe). Seuls la disposition, les paires enregistrées et les préférences du sélecteur sont mémorisés localement sur l'appareil (`scope: "device"`).
- **Tâches et terminaux de l'espace** : la liste interne des tâches au-dessus du champ de saisie n'est pas exposée aux plugins par `AgentChat` ; utilisez **⋯ → Ouvrir dans son espace de travail** pour accéder aux contrôles complets.
