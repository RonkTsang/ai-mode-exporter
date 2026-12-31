---
title: Como adicionar texto personalizado às exportações do Modo IA do Google
description: Adicione automaticamente prompts, notas ou cabeçalhos Markdown antes ou depois das exportações do Modo IA no Gemini, ChatGPT, Markdown, Copiar ou PDF.
---

Use **Texto personalizado** no AI Mode Exporter para inserir automaticamente textos reutilizáveis — como instruções de acompanhamento, frontmatter em Markdown ou avisos para relatórios — antes ou depois de cada conversa do Modo IA do Google que você exportar ou continuar. Você escolhe quais ações de exportação incluem o texto e pode ignorá-lo em uma sessão específica sempre que quiser uma transcrição limpa.

## Onde abrir as Configurações

Você pode abrir exatamente a mesma tela de **Configurações** por dois caminhos:

### Pela caixa de diálogo da conversa

Em uma página do Modo IA do Google, clique em **Continuar em…** acima da caixa de entrada (ou em **Continuar este chat…** no pop-up da barra de ferramentas) e clique em **Configurações** no canto superior direito. As perguntas e respostas selecionadas continuam intactas — clique em **Voltar** (ou pressione **Esc**) para retornar à seleção, ou em **Fechar** para sair.

![O botão Configurações destacado no canto superior direito da caixa de diálogo Continuar a conversa](/images/custom-text-dialog-entry.webp)

### Pelo pop-up da barra de ferramentas do Chrome

Em qualquer página da web, clique no ícone fixado do **AI Mode Exporter** na barra de ferramentas e depois em **Configurações** no canto superior direito. Qualquer rascunho digitado em **Perguntar ao AI Mode** permanece intacto ao clicar em **Voltar** ou pressionar **Esc**. Se você ainda não fixou o ícone, veja [como abrir o Modo IA do Google pela barra de ferramentas do Chrome](/pt-br/blog/open-google-ai-mode-from-chrome-toolbar/).

![O botão Configurações destacado no canto superior direito do pop-up da barra de ferramentas do Chrome](/images/custom-text-popup-entry.webp)

Ao clicar em **Configurações**, os mesmos controles de texto personalizado são abertos diretamente dentro do pop-up, onde você pode rolar para acessar todas as quatro caixas de seleção de **Ações de exportação** e **Restaurar padrões**.

![O painel Configurações aberto dentro do pop-up da barra de ferramentas do Chrome mostrando Texto personalizado e Ações de exportação](/images/custom-text-popup-settings.webp)

:::note[Salvo automaticamente e armazenado localmente]
As alterações são salvas automaticamente no armazenamento local da extensão no navegador e permanecem sincronizadas entre o pop-up da barra de ferramentas e as caixas de diálogo abertas. Seu texto personalizado nunca é enviado para nenhum servidor externo.
:::

## O que você pode configurar

Em **Configurações**, você define qual texto será adicionado, onde ele aparece e quais ações de exportação vão recebê-lo.

![Painel Configurações do AI Mode Exporter exibindo os campos Antes da conversa e Depois da conversa e as caixas de seleção de Ações de exportação](/images/custom-text-settings.webp)

- **Antes da conversa:** Ative a opção para exibir uma caixa de texto de várias linhas redimensionável (desativada por padrão). O texto inserido aqui é adicionado antes da conversa exportada, separado por uma linha em branco. A sintaxe Markdown e o recuo são preservados, e entradas com apenas espaços em branco são ignoradas. Desativar a chave oculta e desabilita o texto sem apagar o que você escreveu.
- **Depois da conversa:** Ative a opção para exibir uma caixa de texto de várias linhas redimensionável (desativada por padrão). O texto inserido aqui é anexado após o último turno selecionado, separado por uma linha em branco. Desativar a chave também preserva seu texto salvo para usar depois.
- **Ações de exportação:** Escolha quais ações incluem ambos os blocos de texto ativados:
  - **Continuar no Gemini ou ChatGPT**
  - **Download Markdown**
  - **Copiar para a área de transferência**
  - **PDF**

  Todas as quatro ações vêm marcadas por padrão e são compartilhadas por **Antes da conversa** e **Depois da conversa**. Se você desmarcar todas as quatro enquanto pelo menos uma chave de texto estiver ativada, um aviso aparecerá (*“Selecione pelo menos uma ação para incluir texto personalizado.”*).
- **Restaurar padrões:** Fica no rodapé. Clique em **Restaurar padrões** e confirme com **Limpar e redefinir** (ou clique em **Cancelar** para manter suas alterações). Isso limpa os dois campos de texto, desativa ambas as chaves e marca novamente todas as quatro ações de exportação.

## Ignorar texto personalizado em uma exportação única

Você não precisa editar suas configurações só para fazer uma exportação limpa pontual. Quando pelo menos uma chave de texto estiver ativada com conteúdo válido e pelo menos uma ação de exportação estiver marcada, a caixa de diálogo **Continuar a conversa** exibe a opção **Ignorar texto personalizado nesta exportação** no rodapé.

![A caixa de seleção Ignorar texto personalizado nesta exportação destacada no rodapé da caixa de diálogo Continuar a conversa](/images/custom-text-skip.webp)

Marque-a para exportar a conversa pura apenas durante aquela sessão da janela. Suas configurações salvas permanecem intactas e a caixa é redefinida automaticamente na próxima vez que você abrir o diálogo.

## Casos de uso práticos

### 1. Prompts reutilizáveis para continuar no Gemini e no ChatGPT

Marque apenas **Continuar no Gemini ou ChatGPT** (e desmarque Markdown, Copiar e PDF) para manter suas notas salvas livres de instruções de chat.

- **Antes da conversa:** *“A conversa a seguir foi exportada do Modo IA do Google. Revise a transcrição abaixo e continue ajudando a partir de onde parou.”*
- **Depois da conversa:** *“Resuma os principais pontos de decisão e liste os próximos 3 passos.”*

Saiba mais sobre como transferir conversas em [continuar no Gemini](/pt-br/blog/continue-google-ai-mode-in-gemini/) e [continuar no ChatGPT](/pt-br/blog/continue-google-ai-mode-in-chatgpt/).

### 2. Frontmatter em Markdown e modelos de notas (Obsidian, Notion, Logseq)

Marque **Download Markdown** e **Copiar para a área de transferência** para padronizar automaticamente as conversas exportadas no seu fluxo de anotações.

- **Antes da conversa:**

  ```markdown
  ---
  source: Google AI Mode
  tags:
    - ai-mode
    - research
  ---
  ```

- **Depois da conversa:**

  ```markdown
  ## Minhas notas

  - Principal aprendizado:
  - Ponto para verificar:
  ```

Confira [como salvar respostas do Modo IA do Google em Markdown](/pt-br/blog/save-google-ai-mode-as-markdown/) para ver detalhes sobre os arquivos `.md` baixados e cópias para a área de transferência.

### 3. Cabeçalhos de contexto e avisos para relatórios em PDF

Marque **PDF** (e opcionalmente **Download Markdown**) ao compartilhar transcrições com colegas ou arquivá-las para consulta.

- **Antes da conversa:** `> Exportado do Modo IA do Google para revisão interna.`
- **Depois da conversa:** `> Nota: Verifique citações e números nas fontes originais antes de publicar.`

Veja [como salvar respostas do Modo IA do Google em PDF](/pt-br/blog/save-google-ai-mode-as-pdf/) para conhecer a prévia local e a janela de impressão do Chrome.

:::tip[A formatação Markdown é preservada]
Títulos, listas, citações e destaques no seu texto personalizado são mantidos nos downloads em Markdown e nas cópias para a área de transferência, além de serem renderizados com clareza na prévia local do PDF.
:::

## Solução de problemas

- **O texto personalizado não aparece na exportação:** Confira se **Antes da conversa** ou **Depois da conversa** está ativado com texto não vazio, se a ação usada está marcada em **Ações de exportação** e se **Ignorar texto personalizado nesta exportação** não está marcada.
- **“Ignorar texto personalizado nesta exportação” não aparece:** A caixa de seleção só aparece quando pelo menos uma posição de texto está ativada com conteúdo não vazio e pelo menos uma ação de exportação está selecionada.
- **Falha ao carregar ou salvar alterações:** Clique em **Tentar novamente** no alerta exibido. Se o problema continuar logo após atualizar a extensão, recarregue a guia do Modo IA do Google e tente outra vez.

Se ainda enfrentar problemas, consulte o [guia de instalação e solução de problemas](/pt-br/guide/install-and-troubleshoot/) ou [entre em contato com o desenvolvedor](/pt-br/support/).
