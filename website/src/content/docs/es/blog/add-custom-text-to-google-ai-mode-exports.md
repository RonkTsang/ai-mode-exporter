---
title: Cómo añadir texto personalizado a las exportaciones del Modo IA de Google
description: Añade automáticamente prompts, notas o encabezados Markdown antes o después de exportar desde el Modo IA a Gemini, ChatGPT, Markdown, Copiar o PDF.
---

Usa **Texto personalizado** en AI Mode Exporter para añadir automáticamente texto reutilizable —como instrucciones de seguimiento, metadatos frontmatter de Markdown o avisos para informes— antes o después de cada conversación del Modo IA de Google que exportes o continúes. Puedes elegir qué acciones de exportación incluyen tu texto y omitirlo en una sola sesión cuando quieras una transcripción limpia.

## Dónde abrir los Ajustes

Puedes abrir exactamente la misma vista de **Ajustes** desde dos sitios:

### Desde el cuadro de diálogo de la conversación

En una página del Modo IA de Google, haz clic en **Continuar en…** encima del cuadro de entrada (o en **Continuar este chat…** en la ventana emergente de la barra de herramientas) y después en **Ajustes** en la esquina superior derecha. Tus preguntas y respuestas seleccionadas se conservan: haz clic en **Atrás** (o pulsa **Esc**) para volver a la selección, o en **Cerrar** para salir.

![El botón Ajustes resaltado en la esquina superior derecha del cuadro de diálogo Continuar la conversación](/images/custom-text-dialog-entry.webp)

### Desde la ventana emergente de la barra de herramientas de Chrome

En cualquier página web, haz clic en el icono fijado de **AI Mode Exporter** en la barra de herramientas y luego en **Ajustes** en la esquina superior derecha. Cualquier borrador que hayas escrito en **Preguntar a AI Mode** se mantiene intacto al hacer clic en **Atrás** o pulsar **Esc**. Si todavía no has fijado el icono, consulta [cómo abrir el Modo IA de Google desde la barra de herramientas de Chrome](/es/blog/open-google-ai-mode-from-chrome-toolbar/).

![El botón Ajustes resaltado en la esquina superior derecha de la ventana emergente de la barra de herramientas de Chrome](/images/custom-text-popup-entry.webp)

Al hacer clic en **Ajustes**, se abren los mismos controles de texto personalizado directamente dentro de la ventana emergente, donde puedes desplazarte para acceder a las cuatro casillas de **Acciones de exportación** y a **Restaurar valores predeterminados**.

![El panel de Ajustes abierto dentro de la ventana emergente de la barra de herramientas de Chrome mostrando Texto personalizado y Acciones de exportación](/images/custom-text-popup-settings.webp)

:::note[Guardado automático y almacenamiento local]
Los cambios se guardan automáticamente en el almacenamiento local de extensiones de tu navegador y permanecen sincronizados entre la ventana emergente de la barra de herramientas y los cuadros de diálogo abiertos. Tu texto personalizado nunca se envía a ningún servidor externo.
:::

## Qué puedes configurar

Dentro de **Ajustes**, puedes controlar qué texto se añade, dónde aparece y qué acciones de exportación lo reciben.

![Panel de Ajustes de AI Mode Exporter con los campos Antes de la conversación y Después de la conversación y las casillas de Acciones de exportación](/images/custom-text-settings.webp)

- **Antes de la conversación:** Activa el interruptor para mostrar un cuadro de texto multilínea redimensionable (desactivado por defecto). El texto que escribas aquí se inserta antes de la conversación exportada, separado por una línea en blanco. Se conservan la sintaxis Markdown y la sangría, y se ignoran las entradas que solo contengan espacios en blanco. Si desactivas el interruptor, el texto se oculta y deshabilita sin borrar lo que hayas escrito.
- **Después de la conversación:** Activa el interruptor para mostrar un cuadro de texto multilínea redimensionable (desactivado por defecto). El texto que escribas aquí se añade después del último turno seleccionado, separado por una línea en blanco. Al desactivar el interruptor también se conserva tu texto guardado para más adelante.
- **Acciones de exportación:** Elige qué acciones incluyen ambos bloques de texto activados:
  - **Continuar en Gemini o ChatGPT**
  - **Descarga Markdown**
  - **Copiar al portapapeles**
  - **PDF**

  Las cuatro acciones vienen marcadas por defecto y son compartidas por **Antes de la conversación** y **Después de la conversación**. Si desmarcas las cuatro mientras al menos un interruptor de texto está activado, aparecerá un aviso (*«Selecciona al menos una acción para incluir texto personalizado.»*).
- **Restaurar valores predeterminados:** Situado en el pie del panel. Haz clic en **Restaurar valores predeterminados** y confirma con **Borrar y restablecer** (o haz clic en **Cancelar** para conservar tus cambios). Esto vacía ambos campos de texto, los desactiva y vuelve a habilitar las cuatro acciones de exportación.

## Omitir el texto personalizado en una sola exportación

No hace falta editar tus ajustes para hacer una exportación limpia puntual. Cuando haya al menos un interruptor de texto activado con contenido y al menos una acción de exportación marcada, el cuadro **Continuar la conversación** mostrará la casilla **Omitir el texto personalizado en esta exportación** en el pie.

![La casilla Omitir el texto personalizado en esta exportación resaltada en el pie del cuadro de diálogo Continuar la conversación](/images/custom-text-skip.webp)

Márcala para exportar la conversación sin texto adicional solo en esa sesión del cuadro de diálogo. Tus ajustes guardados permanecerán intactos y la casilla se restablecerá automáticamente la próxima vez que abras el cuadro.

## Casos de uso prácticos

### 1. Prompts de transición reutilizables para Gemini y ChatGPT

Marca solo **Continuar en Gemini o ChatGPT** (y desmarca las acciones de Markdown, Copiar y PDF) para que tus notas guardadas queden libres de instrucciones de chat.

- **Antes de la conversación:** *«La siguiente conversación se exportó desde el Modo IA de Google. Revisa la transcripción a continuación y continúa ayudándome desde donde se quedó.»*
- **Después de la conversación:** *«Resume las ventajas e inconvenientes clave y enumera los 3 próximos pasos.»*

Descubre más sobre cómo continuar chats en [continuar en Gemini](/es/blog/continue-google-ai-mode-in-gemini/) y [continuar en ChatGPT](/es/blog/continue-google-ai-mode-in-chatgpt/).

### 2. Metadatos frontmatter de Markdown y plantillas de notas (Obsidian, Notion, Logseq)

Marca **Descarga Markdown** y **Copiar al portapapeles** para integrar automáticamente las conversaciones exportadas en tu flujo de notas.

- **Antes de la conversación:**

  ```markdown
  ---
  source: Google AI Mode
  tags:
    - ai-mode
    - research
  ---
  ```

- **Después de la conversación:**

  ```markdown
  ## Mis notas

  - Idea clave:
  - Punto por verificar:
  ```

Consulta [cómo guardar respuestas del Modo IA de Google como Markdown](/es/blog/save-google-ai-mode-as-markdown/) para ver los detalles de los archivos `.md` descargados y las copias al portapapeles.

### 3. Encabezados de contexto y avisos para informes en PDF

Marca **PDF** (y opcionalmente **Descarga Markdown**) cuando vayas a compartir transcripciones con tu equipo o archivarlas como referencia.

- **Antes de la conversación:** `> Exportado desde el Modo IA de Google para revisión interna.`
- **Después de la conversación:** `> Nota: Verifica las citas y los datos con las fuentes originales antes de publicar.`

Consulta [cómo guardar respuestas del Modo IA de Google como PDF](/es/blog/save-google-ai-mode-as-pdf/) para revisar la vista previa local y el cuadro de impresión de Chrome.

:::tip[El formato Markdown se conserva]
Los encabezados, listas, citas y énfasis de tu texto personalizado se mantienen en las descargas Markdown y al copiar al portapapeles, y se muestran con limpieza en la vista previa local del PDF.
:::

## Solución de problemas

- **Falta el texto personalizado en una exportación:** Comprueba que **Antes de la conversación** o **Después de la conversación** estén activados con texto no vacío, que la acción que usaste esté marcada en **Acciones de exportación** y que **Omitir el texto personalizado en esta exportación** no esté marcada.
- **No aparece «Omitir el texto personalizado en esta exportación»:** La casilla solo se muestra cuando hay al menos una posición de texto activada con contenido y al menos una acción de exportación seleccionada.
- **No se cargan o no se guardan los cambios:** Haz clic en **Reintentar** en el aviso integrado. Si el problema persiste justo después de actualizar la extensión, recarga la pestaña del Modo IA de Google e inténtalo de nuevo.

Si sigues teniendo problemas, consulta la [guía de instalación y solución de problemas](/es/guide/install-and-troubleshoot/) o [contacta con el desarrollador](/es/support/).
