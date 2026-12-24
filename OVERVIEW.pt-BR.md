# Tela dividida

Uma tela dividida leve e 100% cliente para acompanhar e conversar em dois chats do Paseo ao mesmo tempo — inclusive entre workspaces e dispositivos conectados diferentes (computador local, VPS remoto e outros daemons do Paseo), no computador, tablet e celular.

Sem gerenciadores de painéis complexos, sem processo de servidor e sem configuração: apenas duas conversas nativas lado a lado ou empilhadas, prontas para usar direto da barra lateral.

## Como funciona

O plugin adiciona uma tela dedicada **Tela dividida** no topo da barra lateral e um menu no cabeçalho de cada workspace:

- **Multi-workspace e multidispositivo**: combine quaisquer duas conversas ativas entre todos os hosts conectados, com estados claros quando um dispositivo estiver offline ou uma conversa não estiver mais disponível.
- **Comparar com… e posicionamento direto**: use **Comparar…** no menu do cabeçalho ou no Command Center para fixar a conversa atual e escolher imediatamente a segunda — cancelar restaura o par anterior intacto. Você também pode enviar uma conversa direto para a esquerda, direita, cima ou baixo pelo menu do cabeçalho (todas as ações podem receber atalhos em **Configurações → Atalhos**).
- **Conversas vinculadas (principal ↔ subagentes)**: sempre que uma conversa tiver um agente principal, subagentes ou processos em segundo plano ativos, um selo compacto aparece no cabeçalho. Toque nele para ver o status em tempo real e abrir qualquer subagente ou conversa principal na outra metade com um toque.
- **Layout lado a lado ou empilhado**: arraste o divisor para redimensionar (as proporções são salvas separadamente para o modo horizontal e vertical, com largura mínima adaptada para tablets em retrato), dê um duplo clique ou toque duplo (`Ctrl+Shift+0` / `Cmd+Shift+0`) para voltar a 50/50, ou alterne entre **lado a lado** e **empilhado** (`Ctrl+Shift+L` / `Cmd+Shift+L`). No celular, alterne livremente entre duas abas superiores e o modo empilhado.
- **Foco ativo e desfazer rápido**: uma linha discreta destaca o cabeçalho da conversa ativa (`Ctrl+Shift+O` / `Cmd+Shift+O` para ir ao outro painel, `Ctrl+Shift+M` / `Cmd+Shift+M` para maximizar ou restaurar o painel ativo). Ao fechar, substituir ou reabrir um par, aparece por 6 segundos uma pílula discreta de **Desfazer** (também configurável como atalho) para reverter alterações acidentais em um toque.
- **Modo acompanhar por conversa**: o botão de olho no cabeçalho (`Ctrl+Shift+1` / `Ctrl+Shift+2`) oculta o campo de entrada mantendo pedidos de permissão e perguntas interativos — ideal para acompanhar um agente rodando sem dispensar alertas sem querer. Painéis ocultos (quando maximizados ou na aba inativa do celular) também preservam alertas não lidos e rascunhos.
- **Segunda opinião, encaminhar última resposta e enviar para ambas**: pelo menu **⋯** de uma conversa, escolha **Segunda opinião…** para iniciar um novo agente no mesmo workspace (com o provedor e modelo que preferir) já preenchido com a última resposta e abri-lo ao lado do original. Você também pode visualizar e editar a última resposta com prefixos rápidos (*Criticar*, *Resumir*, *Continuar*), inserir no rascunho do outro painel, enviar na fila entre hosts sem interromper o turno em andamento ou copiar, ou usar **Enviar mensagem para ambas…** (`Ctrl+Shift+Y` / `Cmd+Shift+Y`) para enfileirar o mesmo prompt em paralelo nas duas conversas abertas.
- **Integração natural com Sidebar+**: quando o plugin **Sidebar+** está ativo, clique com o botão direito ou pressione e segure qualquer sessão no Sidebar+ para comparar ou enviar a um lado da tela dividida; os cabeçalhos e o seletor adotam automaticamente seus ícones e cores de dispositivo do Sidebar+, e o Sidebar+ destaca as sessões abertas na tela dividida.
- **Pares fixados e recentes**: fixe até 3 pares recorrentes pelo menu **⋯** ou em qualquer linha de par, e reabra seus pares fixados ou recentes a qualquer momento pela tela vazia, pelo botão de marcador no seletor ou pelo menu **⋯**, sem fechar as conversas abertas.
- **Seletor legível com filtros, projetos fixados e criação rápida**: lista sessões com ícones de projeto, dispositivo, status e horários, destacando o título do agente para subagentes e workspaces compartilhados. Busque instantaneamente, fixe projetos favoritos no topo, recolha ou expanda grupos um a um ou todos de uma vez, remova filtros e ordenações ativos pelos chips, abra **Filtros e exibição** (com *Limpar filtros* e *Redefinir exibição* separados) para filtrar por dispositivo, projeto, provedor, status, workspaces fixados ou período e ordenar separadamente grupos e conversas por atividade, urgência ou título, ou toque em **+** para iniciar uma nova conversa por pasta ou projeto (modal compacto com provedor e seletor de modelo recolhível, ou atalho para a tela nativa do Paseo com um banner para trazer a nova sessão direto para a tela dividida).
- **Controles bem definidos**: cada cabeçalho age apenas na própria conversa — toque no título para trocar, depois em conversas vinculadas (quando houver), modo acompanhar, maximizar (`Ctrl+Shift+M`, com ponto de alerta em Restaurar se o outro painel precisar de atenção), menu **⋯** (organizado em *Esta conversa* e *Este par*, com atalhos nativos no computador — reduzido diretamente para **↗** quando houver apenas uma ação) e **×** para remover. Os controles da divisão como um todo ficam em uma pílula unificada centralizada no divisor nas duas orientações: trocar os lados (`Ctrl+Shift+X` / `Cmd+Shift+X`) e alternar o layout.
- **Painel extra no workspace no computador**: no computador e em telas web largas, **Mostrar outra conversa neste workspace…** abre uma conversa de qualquer workspace ou dispositivo em um painel redimensionável ao lado dos seus arquivos e terminais, com modo acompanhar salvo.

## Requisitos e configuração

- Requer **Paseo 0.21.5 ou mais recente** no daemon e nos aplicativos cliente (testado com Paseo 0.22+).
- Compatível com computador (Windows, macOS, Linux), web, iOS e Android.
- Disponível em inglês, francês, espanhol, português brasileiro, chinês simplificado, japonês, coreano e russo (acompanha o idioma configurado no Paseo).
- Os atalhos de teclado podem ser personalizados em **Configurações → Atalhos**.

## Dados, privacidade e limites

- Plugin 100% cliente, sem subprocesso de daemon, execução de shell ou requisições de rede externas.
- Armazena apenas os IDs das últimas conversas abertas, pares fixados e recentes, IDs de host, proporções, orientação, modos acompanhar e preferências do seletor (incluindo projetos fixados e grupos recolhidos) nas configurações locais do dispositivo (`scope: "device"`).
- A lista interna de tarefas acima do campo de entrada não é exposta a plugins pelo `AgentChat`; use **Abrir no Paseo** quando precisar dos controles completos do workspace (tarefas, scripts e terminais).
