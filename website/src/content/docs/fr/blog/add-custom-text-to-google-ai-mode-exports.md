---
title: Ajouter du texte personnalisé aux exports Google AI Mode
description: Ajoutez automatiquement des prompts, notes ou en-têtes Markdown avant ou après vos exports Google AI Mode vers Gemini, ChatGPT, Markdown, Copier ou PDF.
---

Utilisez **Texte personnalisé** dans AI Mode Exporter pour insérer automatiquement du texte réutilisable — comme des instructions de suivi, un en-tête frontmatter Markdown ou une mention d’avertissement — avant ou après chaque conversation Google AI Mode exportée ou poursuivie. Vous choisissez quelles actions d’exportation incluent votre texte et pouvez l’ignorer ponctuellement lorsque vous souhaitez obtenir une transcription brute.

## Où ouvrir les Paramètres

Vous pouvez accéder exactement au même écran **Paramètres** depuis deux endroits :

### Depuis la boîte de dialogue de la conversation

Sur une page Google AI Mode, cliquez sur **Continuer avec…** au-dessus du champ de saisie (ou sur **Continuer cette conversation…** dans la fenêtre contextuelle de la barre d’outils), puis cliquez sur **Paramètres** en haut à droite. Vos questions et réponses sélectionnées restent intactes : cliquez sur **Retour** (ou appuyez sur **Échap**) pour revenir à la sélection, ou sur **Fermer** pour quitter.

![Le bouton Paramètres mis en évidence en haut à droite de la boîte de dialogue Continuer la conversation](/images/custom-text-dialog-entry.webp)

### Depuis la fenêtre contextuelle de la barre d’outils Chrome

Sur n’importe quelle page web, cliquez sur l’icône épinglée d’**AI Mode Exporter** dans la barre d’outils, puis cliquez sur **Paramètres** en haut à droite. Tout brouillon saisi dans **Demander à AI Mode** reste intact lorsque vous cliquez sur **Retour** ou appuyez sur **Échap**. Si vous n’avez pas encore épinglé l’icône, découvrez [comment ouvrir Google AI Mode depuis la barre d’outils Chrome](/fr/blog/open-google-ai-mode-from-chrome-toolbar/).

![Le bouton Paramètres mis en évidence en haut à droite de la fenêtre contextuelle de la barre d’outils Chrome](/images/custom-text-popup-entry.webp)

Cliquer sur **Paramètres** ouvre les mêmes réglages de texte personnalisé directement dans la fenêtre contextuelle, où vous pouvez faire défiler pour accéder aux quatre cases à cocher **Actions d’exportation** et à **Rétablir les valeurs par défaut**.

![Le panneau Paramètres ouvert dans la fenêtre contextuelle de la barre d’outils Chrome affichant Texte personnalisé et Actions d’exportation](/images/custom-text-popup-settings.webp)

:::note[Enregistrement automatique et stockage local]
Les modifications sont enregistrées automatiquement dans le stockage local de l’extension de votre navigateur et restent synchronisées entre la fenêtre contextuelle de la barre d’outils et les boîtes de dialogue ouvertes. Votre texte personnalisé n’est jamais envoyé vers un serveur externe.
:::

## Ce que vous pouvez configurer

Dans **Paramètres**, vous définissez le texte à ajouter, son emplacement et les actions d’exportation concernées.

![Panneau Paramètres d’AI Mode Exporter affichant les champs Avant la conversation et Après la conversation ainsi que les cases à cocher Actions d’exportation](/images/custom-text-settings.webp)

- **Avant la conversation :** Activez l’interrupteur pour afficher une zone de saisie multiligne redimensionnable (désactivée par défaut). Le texte saisi ici est inséré avant la conversation exportée, séparé par une ligne vide. La syntaxe Markdown et l’indentation sont préservées, et les entrées ne contenant que des espaces sont ignorées. Désactiver l’interrupteur masque et désactive le texte sans effacer ce que vous avez écrit.
- **Après la conversation :** Activez l’interrupteur pour afficher une zone de saisie multiligne redimensionnable (désactivée par défaut). Le texte saisi ici est ajouté après le dernier échange sélectionné, séparé par une ligne vide. La désactivation de l’interrupteur conserve également votre texte enregistré pour plus tard.
- **Actions d’exportation :** Choisissez les actions qui incluent les deux blocs de texte activés :
  - **Continuer dans Gemini ou ChatGPT**
  - **Téléchargement Markdown**
  - **Copier dans le presse-papiers**
  - **PDF**

  Les quatre actions sont cochées par défaut et partagées entre **Avant la conversation** et **Après la conversation**. Si vous les décochez toutes alors qu’au moins un interrupteur de texte est activé, un rappel s’affiche (*« Sélectionnez au moins une action pour inclure le texte personnalisé. »*).
- **Rétablir les valeurs par défaut :** Situé en pied de page. Cliquez sur **Rétablir les valeurs par défaut** et confirmez avec **Effacer et réinitialiser** (ou cliquez sur **Annuler** pour conserver vos modifications). Cela vide les deux champs de texte, les désactive et réactive les quatre actions d’exportation.

## Ignorer le texte personnalisé pour un export ponctuel

Inutile de modifier vos réglages pour effectuer un seul export sans ajout. Lorsqu’au moins un interrupteur de texte est activé avec du texte non vide et qu’au moins une action d’exportation est cochée, la boîte de dialogue **Continuer la conversation** affiche la case **Ignorer le texte personnalisé pour cet export** en pied de page.

![La case à cocher Ignorer le texte personnalisé pour cet export mise en évidence dans le pied de page de la boîte de dialogue Continuer la conversation](/images/custom-text-skip.webp)

Cochez-la pour exporter la conversation brute uniquement pour cette session. Vos paramètres enregistrés restent intacts et la case est automatiquement réinitialisée à la prochaine ouverture de la boîte de dialogue.

## Cas d’usage pratiques

### 1. Prompts de reprise réutilisables pour Gemini et ChatGPT

Cochez uniquement **Continuer dans Gemini ou ChatGPT** (et décochez les actions Markdown, Copier et PDF) afin que vos notes enregistrées restent exemptes d’instructions de chat.

- **Avant la conversation :** *« La conversation suivante a été exportée depuis Google AI Mode. Merci de consulter la transcription ci-dessous et de poursuivre votre aide là où elle s’est arrêtée. »*
- **Après la conversation :** *« Résume les principaux compromis et dresse la liste des 3 prochaines étapes. »*

Pour en savoir plus sur la reprise de conversations, consultez [poursuivre dans Gemini](/fr/blog/continue-google-ai-mode-in-gemini/) et [poursuivre dans ChatGPT](/fr/blog/continue-google-ai-mode-in-chatgpt/).

### 2. En-tête frontmatter Markdown et modèles de notes (Obsidian, Notion, Logseq)

Cochez **Téléchargement Markdown** et **Copier dans le presse-papiers** pour formater automatiquement les conversations exportées selon votre système de prise de notes.

- **Avant la conversation :**

  ```markdown
  ---
  source: Google AI Mode
  tags:
    - ai-mode
    - research
  ---
  ```

- **Après la conversation :**

  ```markdown
  ## Mes notes

  - Point clé à retenir :
  - Élément à vérifier :
  ```

Consultez [comment enregistrer une conversation Google AI Mode en Markdown](/fr/blog/save-google-ai-mode-as-markdown/) pour plus de détails sur les fichiers `.md` téléchargés et la copie dans le presse-papiers.

### 3. En-têtes de contexte et avertissements pour les rapports PDF

Cochez **PDF** (et éventuellement **Téléchargement Markdown**) lorsque vous partagez des transcriptions avec vos collègues ou les archivez pour référence.

- **Avant la conversation :** `> Exporté depuis Google AI Mode pour relecture interne.`
- **Après la conversation :** `> Remarque : vérifiez les citations et les chiffres auprès des sources primaires avant toute publication.`

Consultez [comment enregistrer une conversation Google AI Mode en PDF](/fr/blog/save-google-ai-mode-as-pdf/) pour découvrir l’aperçu local et la boîte d’impression de Chrome.

:::tip[La mise en forme Markdown est conservée]
Les titres, listes, citations et mises en emphase de votre texte personnalisé sont préservés dans les téléchargements Markdown et le presse-papiers, et s’affichent proprement dans l’aperçu PDF local.
:::

## Dépannage

- **Le texte personnalisé n’apparaît pas dans un export :** Vérifiez que **Avant la conversation** ou **Après la conversation** est activé avec un texte non vide, que l’action utilisée est cochée sous **Actions d’exportation**, et que **Ignorer le texte personnalisé pour cet export** n’est pas cochée.
- **« Ignorer le texte personnalisé pour cet export » ne s’affiche pas :** La case n’apparaît que lorsqu’au moins une position de texte est activée avec un contenu non vide et qu’au moins une action d’exportation est sélectionnée.
- **Impossible de charger ou d’enregistrer les modifications :** Cliquez sur **Réessayer** dans l’alerte intégrée. Si le problème persiste juste après une mise à jour de l’extension, actualisez l’onglet Google AI Mode et réessayez.

Si vous rencontrez toujours des difficultés, consultez le [guide d’installation et de dépannage](/fr/guide/install-and-troubleshoot/) ou [contactez le développeur](/fr/support/).
