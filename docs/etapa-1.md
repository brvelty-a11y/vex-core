# VEX — Fundação da aplicação

## Escopo entregue

Login por e-mail e senha, encerramento de sessão, pedido de recuperação, página pública de nova senha, ambiente Master e ambiente Workspace. O Master lista, busca, filtra, cria, altera e suspende Workspaces e vincula contas existentes por e-mail. Sem cadastro público, convites, seleção de vários Workspaces ou módulos operacionais.

## Banco e migration

Migration aplicada: `drizzle/migrations/0000_vex_foundation.sql`.

| Tabela | Finalidade | Acesso |
| --- | --- | --- |
| `profiles` | Nome do usuário, datas e vínculo com a conta | Cada usuário lê e altera somente o próprio perfil |
| `workspaces` | Nome, identificador único, status e datas | Master lê/cria/altera; membro lê apenas o próprio Workspace ativo |
| `workspace_members` | Vínculo usuário/Workspace e papel owner, manager ou employee | Master administra; membro lê somente o próprio vínculo em Workspace ativo |
| `workspace_settings` | Configuração inicial única de cada Workspace | Master lê/altera; membro lê somente o Workspace ativo |
| `user_roles` | Identificação separada e protegida do Master | Usuário lê somente o próprio papel; sem escrita para usuários autenticados |

A quinta tabela é necessária para manter o Master fora do perfil e dos papéis de Workspace. Todas as tabelas têm RLS e permissões explícitas; nenhum acesso anônimo é concedido. Nenhuma política usa autorização enviada pelo navegador. `is_master()` e `active_workspace_ids()` consultam dados protegidos, com `SECURITY DEFINER`, caminho fixo e execução apenas para usuários autenticados/serviço. O segundo evita recursão entre Workspaces e vínculos. A função `link_workspace_member` verifica Master antes de procurar uma conta existente e gravar o vínculo; não expõe a lista de contas.

Perfis são criados por um gatilho de conta nova. Configurações são criadas no mesmo cadastro do Workspace. Esse gatilho não cria vínculo para o Master. Datas de atualização são mantidas por gatilhos. Identificadores, status, papéis e vínculos duplicados são validados pelo banco. As operações administrativas da aplicação também verificam Master no servidor e usam a identidade autenticada, sujeita à RLS.

## Provisionar o primeiro Master

O primeiro Master é provisionado pela própria tela de login, em **Esqueceu a senha?**, para o e-mail configurado em `VEX_INITIAL_MASTER_EMAIL`. Veja `docs/primeiro-acesso.md`. O procedimento manual anterior foi substituído.

## Criar o primeiro usuário de Workspace

1. No Lovable Cloud → **Usuários**, crie a conta do usuário com e-mail real; confirme a conta pelo procedimento disponível no painel. Não é necessário dar papel Master.
2. Entre no VEX como Master e selecione **Novo Workspace**. Informe nome e identificador e salve.
3. Abra **Administrar** no Workspace, informe o e-mail da conta existente em **Vincular usuário**, selecione Proprietário, Gestor ou Colaborador e confirme.
4. O usuário entra pelo login e acessa o próprio Workspace. Não há envio de convite nesta etapa.
5. Para interromper o acesso, altere o status para **Suspenso**. As leituras operacionais ficam bloqueadas no banco, inclusive para sessões já existentes. Uma página já aberta pode manter texto previamente carregado até atualizar, mas não recebe novas leituras autorizadas.

Os três papéis têm a mesma leitura inicial do próprio ambiente; não existem operações operacionais nesta etapa. Nenhum papel de Workspace administra a plataforma. Havendo vários vínculos, a fundação usa o primeiro vínculo ativo por data; seleção de Workspace fica fora do escopo.

## Testes

- `src/features/auth/access.test.ts`: destinos Master, membro, sem vínculo e suspenso.
- `src/test/app-routing.test.tsx`: a página inicial possui rota válida.
- `tests/vex_security.py`: teste integrado com contas e Workspaces aleatórios e temporários. Exercita login, criação e vínculo pela interface, consulta os mesmos dados via API sujeita à RLS, tenta autoelevação e acesso cruzado, suspende e verifica o bloqueio, remove os dados em `finally`. Precisa de credenciais de servidor no ambiente; não grava senhas ou tokens no projeto.
- Verificação visual de login em 1440×1000 e 390×844, erro de senha, formulário de recuperação e redirecionamento sem sessão em `/master` e `/workspace`.

Resultados: cinco testes automatizados de rotas/destinos aprovados e todos os dez critérios do documento original aprovados por testes integrados: acesso sem sessão, bloqueio de Master para usuário comum, bloqueio de autoelevação, criação de Workspace, vínculo, acesso do membro, bloqueio sem vínculo, isolamento de dois Workspaces, suspensão e ausência de vínculo automático do Master. Leituras e tentativas de escrita foram verificadas diretamente pela API sujeita à RLS, além dos fluxos reais de login, criação, vínculo, suspensão e saída na interface. Os dados temporários foram removidos; o banco continua sem contas ou Workspaces permanentes. A aplicação compilou sem erros e não apresentou erros de execução nos fluxos testados.

O verificador do banco confirmou RLS em todas as cinco tabelas. Reportou três avisos por execução autenticada de funções `SECURITY DEFINER`: `is_master`, `active_workspace_ids` e `link_workspace_member`. São permissões intencionais: as duas primeiras retornam apenas a autorização/Workspaces do próprio usuário; a terceira verifica Master no banco antes da operação. Acesso anônimo às três foi revogado. Tentativas de vínculo por usuário comum foram rejeitadas no teste integrado. Não há exceções de teste nas políticas.

Cadastro público foi desativado também na autenticação; usuários são provisionados pelo responsável no Lovable Cloud. Recuperação de senha está implementada: sua página é pública e não oferece alteração sem uma sessão de recuperação válida. Esses estados foram verificados na interface, mas o recebimento de um e-mail real e a definição de senha a partir dele dependem de uma caixa de entrada controlada pelo responsável e não são presumidos aprovados.

## Limitações da etapa

Sem módulos de funcionários, funções profissionais, jornadas, escalas, cobertura, sugestões, publicação, planos, pagamentos, notificações, PWA, CRM, financeiro ou relatórios avançados. Sem dados de demonstração permanentes. A próxima etapa não foi iniciada.
