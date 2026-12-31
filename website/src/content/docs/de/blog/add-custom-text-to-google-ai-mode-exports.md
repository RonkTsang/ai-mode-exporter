---
title: Eigenen Text zu Google-AI-Mode-Exporten hinzufügen
description: Füge vor oder nach Google-AI-Mode-Exporten automatisch Prompts, Notizen oder Markdown-Header für Gemini, ChatGPT, Markdown, Kopieren oder PDF hinzu.
---

Mit **Eigener Text** in AI Mode Exporter fügst du automatisch wiederverwendbare Textbausteine – etwa Folgeanweisungen, Markdown-Frontmatter oder Hinweise für Berichte – vor oder nach jeder exportierten oder fortgesetzten Google-AI-Mode-Unterhaltung ein. Du legst selbst fest, welche Exportaktionen deinen Text übernehmen, und kannst ihn bei Bedarf für eine einzelne Sitzung auslassen, um ein reines Transkript zu erhalten.

## Wo du die Einstellungen öffnest

Du gelangst auf zwei Wegen in genau dieselbe Ansicht **Einstellungen**:

### Über den Gesprächsdialog

Klicke auf einer Google-AI-Mode-Seite oberhalb des Eingabefelds auf **Weiter mit…** (oder im Symbolleisten-Popup auf **Chat fortsetzen…**) und anschließend oben rechts im Dialog auf **Einstellungen**. Deine ausgewählten Fragen und Antworten bleiben erhalten – klicke auf **Zurück** (oder drücke **Esc**), um zur Auswahl zurückzukehren, oder auf **Schließen**, um den Dialog zu beenden.

![Die Schaltfläche „Einstellungen“ oben rechts im Dialog „Gespräch fortsetzen“ hervorgehoben](/images/custom-text-dialog-entry.webp)

### Über das Chrome-Symbolleisten-Popup

Klicke auf einer beliebigen Webseite in der Symbolleiste auf das angeheftete Symbol von **AI Mode Exporter** und dann oben rechts auf **Einstellungen**. Jeder Entwurf im Feld **AI Mode fragen** bleibt erhalten, wenn du auf **Zurück** klickst oder **Esc** drückst. Falls du das Symbol noch nicht angeheftet hast, erfährst du hier, [wie du Google AI Mode über die Chrome-Symbolleiste öffnest](/de/blog/open-google-ai-mode-from-chrome-toolbar/).

![Die Schaltfläche „Einstellungen“ oben rechts im Chrome-Symbolleisten-Popup hervorgehoben](/images/custom-text-popup-entry.webp)

Ein Klick auf **Einstellungen** öffnet genau dieselben Steuerelemente für eigenen Text direkt im Popup, wo du nach unten scrollen kannst, um alle vier Kontrollkästchen unter **Exportaktionen** sowie **Standardwerte wiederherstellen** zu erreichen.

![Das im Chrome-Symbolleisten-Popup geöffnete Einstellungsfeld mit den Bereichen „Eigener Text“ und „Exportaktionen“](/images/custom-text-popup-settings.webp)

:::note[Automatisch gespeichert und lokal abgelegt]
Änderungen werden automatisch im lokalen Erweiterungsspeicher deines Browsers gesichert und bleiben zwischen dem Symbolleisten-Popup und geöffneten Gesprächsdialogen synchron. Dein eigener Text wird niemals an einen externen Server gesendet.
:::

## Was du konfigurieren kannst

In **Einstellungen** steuerst du, welcher Text eingefügt wird, an welcher Stelle er erscheint und welche Exportaktionen ihn verwenden.

![Einstellungsbereich von AI Mode Exporter mit den Feldern „Vor dem Gespräch“ und „Nach dem Gespräch“ sowie den Kontrollkästchen unter „Exportaktionen“](/images/custom-text-settings.webp)

- **Vor dem Gespräch:** Aktiviere den Schalter, um ein mehrzeiliges, in der Größe anpassbares Eingabefeld anzuzeigen (standardmäßig deaktiviert). Der hier eingegebene Text wird – durch eine Leerzeile getrennt – vor der exportierten Unterhaltung eingefügt. Markdown-Syntax und Einrückungen bleiben erhalten; reine Leerzeichen werden ignoriert. Wenn du den Schalter ausschaltest, wird der Text ausgeblendet und deaktiviert, ohne dass deine Eingabe verloren geht.
- **Nach dem Gespräch:** Aktiviere den Schalter, um ein mehrzeiliges, in der Größe anpassbares Eingabefeld anzuzeigen (standardmäßig deaktiviert). Der hier eingegebene Text wird – durch eine Leerzeile getrennt – nach der letzten ausgewählten Gesprächsrunde angehängt. Auch hier bleibt dein gespeicherter Text beim Ausschalten für später erhalten.
- **Exportaktionen:** Wähle aus, bei welchen Aktionen beide aktivierten Textblöcke eingefügt werden:
  - **In Gemini oder ChatGPT fortsetzen**
  - **Markdown-Download**
  - **In die Zwischenablage kopieren**
  - **PDF**

  Standardmäßig sind alle vier Aktionen aktiviert und gelten gemeinsam für **Vor dem Gespräch** und **Nach dem Gespräch**. Wenn du alle vier abwählst, während mindestens ein Textschalter aktiv ist, erscheint ein Hinweis (*„Mindestens eine Aktion für eigenen Text auswählen.“*).
- **Standardwerte wiederherstellen:** Befindet sich in der Fußzeile. Klicke auf **Standardwerte wiederherstellen** und bestätige mit **Löschen und zurücksetzen** (oder klicke auf **Abbrechen**, um deine Änderungen zu behalten). Dadurch werden beide Textfelder geleert, beide Schalter deaktiviert und alle vier Exportaktionen wieder aktiviert.

## Eigenen Text für einen einzelnen Export überspringen

Für einen einzelnen Export ohne Zusatztext musst du deine Einstellungen nicht ändern. Sobald mindestens ein Textschalter mit nicht leerem Text aktiviert und mindestens eine Exportaktion ausgewählt ist, zeigt der Dialog **Gespräch fortsetzen** in der Fußzeile das Kontrollkästchen **Eigenen Text für diesen Export überspringen**.

![Das Kontrollkästchen „Eigenen Text für diesen Export überspringen“ in der Fußzeile des Dialogs „Gespräch fortsetzen“ hervorgehoben](/images/custom-text-skip.webp)

Setze das Häkchen, um ausschließlich für diese eine Dialogsitzung die unveränderte Unterhaltung zu exportieren. Deine gespeicherten Einstellungen bleiben unberührt, und beim nächsten Öffnen des Dialogs ist das Kontrollkästchen automatisch wieder deaktiviert.

## Praktische Anwendungsfälle

### 1. Wiederverwendbare Übergabe-Prompts für Gemini und ChatGPT

Aktiviere ausschließlich **In Gemini oder ChatGPT fortsetzen** (und deaktiviere Markdown, Kopieren und PDF), damit deine gespeicherten Notizen frei von Chat-Anweisungen bleiben.

- **Vor dem Gespräch:** *„Die folgende Unterhaltung wurde aus Google AI Mode exportiert. Bitte lies den Verlauf unten und hilf mir ab dem letzten Stand weiter.“*
- **Nach dem Gespräch:** *„Fasse die wichtigsten Abwägungen zusammen und nenne die nächsten 3 Schritte.“*

Mehr zum Übergeben von Chats erfährst du in den Anleitungen zum [Fortsetzen in Gemini](/de/blog/continue-google-ai-mode-in-gemini/) und [Fortsetzen in ChatGPT](/de/blog/continue-google-ai-mode-in-chatgpt/).

### 2. Markdown-Frontmatter und Notizvorlagen (Obsidian, Notion, Logseq)

Aktiviere **Markdown-Download** und **In die Zwischenablage kopieren**, um exportierte Unterhaltungen automatisch passend für dein Notizsystem zu formatieren.

- **Vor dem Gespräch:**

  ```markdown
  ---
  source: Google AI Mode
  tags:
    - ai-mode
    - research
  ---
  ```

- **Nach dem Gespräch:**

  ```markdown
  ## Meine Notizen

  - Wichtigste Erkenntnis:
  - Noch zu prüfen:
  ```

Details zu heruntergeladenen `.md`-Dateien und Zwischenablage-Exporten findest du in der Anleitung [Google-AI-Mode-Antworten als Markdown speichern](/de/blog/save-google-ai-mode-as-markdown/).

### 3. Kontext-Header und Hinweise für PDF-Berichte

Aktiviere **PDF** (und optional **Markdown-Download**), wenn du exportierte Verläufe im Team teilst oder als Referenz archivierst.

- **Vor dem Gespräch:** `> Aus Google AI Mode für die interne Prüfung exportiert.`
- **Nach dem Gespräch:** `> Hinweis: Quellenangaben und Zahlen vor der Veröffentlichung anhand von Primärquellen prüfen.`

In der Anleitung [Google-AI-Mode-Antworten als PDF speichern](/de/blog/save-google-ai-mode-as-pdf/) erfährst du mehr über die lokale Vorschau und den Chrome-Druckdialog.

:::tip[Markdown-Formatierung wird übernommen]
Überschriften, Listen, Zitatblöcke und Hervorhebungen in deinem eigenen Text bleiben beim Markdown-Download und beim Kopieren in die Zwischenablage erhalten und werden in der lokalen PDF-Vorschau sauber dargestellt.
:::

## Fehlerbehebung

- **Eigener Text fehlt in einem Export:** Prüfe, ob **Vor dem Gespräch** oder **Nach dem Gespräch** aktiviert ist und Text enthält, ob die genutzte Aktion unter **Exportaktionen** angehakt ist und ob **Eigenen Text für diesen Export überspringen** nicht aktiviert ist.
- **„Eigenen Text für diesen Export überspringen“ wird nicht angezeigt:** Das Kontrollkästchen erscheint nur, wenn mindestens eine Textposition mit nicht leerem Text aktiviert und mindestens eine Exportaktion ausgewählt ist.
- **Änderungen lassen sich nicht laden oder speichern:** Klicke in der Meldung auf **Erneut versuchen**. Besteht das Problem direkt nach einem Erweiterungsupdate weiter, lade den Google-AI-Mode-Tab neu und versuche es erneut.

Falls weiterhin Schwierigkeiten auftreten, wirf einen Blick in die [Installations- und Fehlerbehebungshilfe](/de/guide/install-and-troubleshoot/) oder [kontaktiere den Entwickler](/de/support/).
