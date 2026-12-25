# Tela dividida

Uma tela dividida leve e 100% cliente para acompanhar e conversar em dois chats do Paseo ao mesmo tempo — inclusive entre workspaces e hosts conectados diferentes (computador local, VPS remoto e outros daemons do Paseo), no computador, tablet e celular.

Sem gerenciadores de painéis complexos, sem processo de servidor e sem configuração: apenas duas conversas nativas lado a lado ou empilhadas, prontas para usar direto da barra lateral.

## Como funciona

O plugin adiciona uma tela dedicada **Tela dividida** no topo da barra lateral e um botão rápido no cabeçalho de cada workspace:

- **Multi-workspace e multi-host**: combine quaisquer duas conversas ativas entre todos os hosts conectados, com estados claros quando um host estiver offline ou uma conversa não estiver mais disponível.
- **Abrir com outra… e posicionamento direto**: use **Abrir com outra…** no botão do cabeçalho (toque direto no celular, menu compacto no computador) ou no Command Center para fixar a conversa atual e escolher imediatamente a segunda — cancelar restaura o par anterior intacto. As ações de envio direto para a esquerda, direita, cima ou baixo também podem receber atalhos em **Configurações → Atalhos**.
- **Conversas vinculadas (principal ↔ subagentes)**: sempre que uma conversa tiver um agente principal, subagentes ou processos em segundo plano ativos, um selo compacto aparece no cabeçalho. Toque nele para ver o status em tempo real e abrir qualquer subagente ou conversa principal no outro painel com um toque.
- **Layout lado a lado ou empilhado**: arraste o divisor para redimensionar (as proporções são salvas separadamente para o modo horizontal e vertical, com largura mínima adaptada para tablets em retrato), dê um duplo clique ou toque duplo (`Ctrl+Shift+0` / `Cmd+Shift+0`) para voltar a 50/50, ou alterne entre **lado a lado** e **empilhado** (`Ctrl+Shift+L` / `Cmd+Shift+L`). No celular, alterne livremente entre duas abas superiores e o modo empilhado.
- **Foco ativo e desfazer rápido**: uma linha discreta destaca o cabeçalho da conversa ativa (`Ctrl+Shift+O` / `Cmd+Shift+O` para ir ao outro painel, `Ctrl+Shift+M` / `Cmd+Shift+M` para maximizar ou restaurar o painel ativo). Ao fechar, substituir ou reabrir um par, aparece uma barra superior **Desfazer** (também configurável como atalho) para reverter alterações acidentais sem cobrir o campo de entrada.
- **Somente leitura por conversa**: o botão de olho no cabeçalho (`Ctrl+Shift+1` / `Ctrl+Shift+2`) oculta o campo de entrada mantendo pedidos de permissão e perguntas interativos — ideal para acompanhar um agente rodando sem dispensar alertas sem querer. Painéis ocultos (quando maximizados ou na aba inativa do celular) também preservam alertas não lidos e rascunhos.
- **Segunda opinião, enviar resposta e enviar para ambas**: pelo menu **⋯** de uma conversa, escolha **Pedir uma segunda opinião…** para iniciar um novo agente no mesmo workspace (com o provedor e modelo que preferir, indicando qual conversa será substituída) já preenchido com a última resposta. Você também pode visualizar e editar a última resposta com prefixos rápidos (*Criticar*, *Resumir*, *Continuar*), preencher o campo do outro painel, enviar entre hosts sem interromper o turno em andamento ou copiar, ou usar **Enviar mensagem para ambas…** (`Ctrl+Shift+Y` / `Cmd+Shift+Y`) para enviar o mesmo prompt em paralelo às duas conversas abertas.
- **Integração natural com Sidebar+**: quando o plugin **Sidebar+** está ativo, clique com o botão direito ou pressione e segure qualquer workspace no Sidebar+ para abrir com outro ou enviar a um painel da tela dividida; os cabeçalhos e o seletor adotam automaticamente seus ícones e cores de host do Sidebar+, e o Sidebar+ destaca os workspaces abertos na tela dividida.
- **Pares fixados e recentes**: fixe até 3 pares recorrentes pelo menu **⋯** ou em qualquer linha de par, e reabra seus pares salvos a qualquer momento pela tela vazia (limitados a 3 em linha com atalho *Ver todos*), pelo botão de marcador no seletor ou pelo menu **⋯**, sem fechar as conversas abertas.
- **Seletor limpo com Filtros e Ordem e exibição separados**: lista conversas com ícones de projeto, host, pontos de status alinhados ao tema (*Precisa de resposta*, *Com falha*, *Para revisar*, *Em execução*) e horários, destacando o título do agente para subagentes e workspaces compartilhados. Busque instantaneamente, troque de host pelas abas, fixe projetos favoritos no topo, recolha ou expanda grupos um a um ou todos de uma vez (grupos recolhidos exibem o ponto de status mais urgente), remova filtros ativos em um toque, abra **Filtros** (status, período, lista recolhível de projetos, vários provedores, workspaces fixados) ou **Ordem e exibição** (ordenar por atividade, urgência ou nome; agrupar por projeto ou host; subagentes, subtítulos e horários), ou toque em **+** para iniciar uma nova conversa por pasta ou projeto (ou abrir a tela nativa do Paseo com um banner para trazer a nova conversa direto para a tela dividida).
- **Controles bem definidos**: cada cabeçalho age apenas na própria conversa — toque no título para trocar, depois em conversas vinculadas (quando houver), somente leitura, maximizar (`Ctrl+Shift+M`, com ponto de alerta em Restaurar se o outro painel precisar de você), menu **⋯** (organizado em *Esta conversa* e *Este par*, com atalhos nativos no computador — reduzido diretamente para **↗** quando houver apenas uma ação) e **×** para remover. Os controles da divisão como um todo ficam em uma pílula unificada centralizada no divisor nas duas orientações: trocar painéis (`Ctrl+Shift+X` / `Cmd+Shift+X`) e alternar o layout.
- **Painel extra no workspace no computador**: no computador e em telas web largas, **Adicionar uma conversa neste workspace…** abre uma conversa de qualquer workspace ou host em um painel redimensionável ao lado dos seus arquivos e terminais, com modo somente leitura salvo.

## Requisitos e configuração

- Requer **Paseo 0.22.2 ou mais recente** no daemon e nos aplicativos cliente.
- Compatível com computador (Windows, macOS, Linux), web, iOS e Android.
- Disponível em inglês, francês, espanhol, português brasileiro, chinês simplificado, japonês, coreano e russo (acompanha o idioma configurado no Paseo).
- Os atalhos de teclado podem ser personalizados em **Configurações → Atalhos**.

## Dados, privacidade e limites

- Plugin 100% cliente, sem subprocesso de daemon, execução de shell ou requisições de rede externas.
- Armazena apenas os IDs das últimas conversas abertas, pares fixados e recentes, IDs de host, proporções, orientação, modos somente leitura e preferências do seletor (incluindo projetos fixados e grupos recolhidos) nas configurações locais do dispositivo (`scope: "device"`).
- A lista interna de tarefas acima do campo de entrada não é exposta a plugins pelo `AgentChat`; use **Abrir no workspace** quando precisar dos controles completos do workspace (tarefas, scripts e terminais).
