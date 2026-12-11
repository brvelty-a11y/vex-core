# VEX — Primeiro acesso e provisionamento do Master

## Como funciona

1. O responsável configura o segredo `VEX_INITIAL_MASTER_EMAIL` com o seu e-mail.
2. Na tela normal de login, clica em **Esqueceu a senha?** e informa esse e-mail.
3. O backend verifica que a plataforma está `not_initialized` e que o e-mail é o autorizado. Se a conta não existir, cria-a pela API administrativa de autenticação, somente no servidor, já confirmada e sem senha conhecida.
4. O backend envia o e-mail padrão de definição de senha, com link de uso único e validade limitada, apontando para `/reset-password`.
5. O responsável abre o link, define a senha e, nesse momento, o backend concede a autorização Master e encerra a inicialização.
6. O responsável volta ao login e entra; é direcionado ao ambiente Master.

A resposta da tela é sempre a mesma ("Se este e-mail tiver acesso ao VEX…"), para qualquer e-mail e qualquer estado. Ela não revela se o e-mail é autorizado, se a conta existe ou se já há Master.

Depois de inicializada, **Esqueceu a senha?** funciona apenas como recuperação de senha de contas existentes. Nenhuma conta é criada e nenhuma autorização é concedida por esse caminho.

## Configurar `VEX_INITIAL_MASTER_EMAIL`

No Lovable: **Project Settings → Secrets → adicionar `VEX_INITIAL_MASTER_EMAIL`** com o e-mail do responsável. O valor fica somente no backend; não existe variável pública equivalente e o navegador nunca o recebe. Enquanto o segredo não estiver configurado, ninguém é autorizado. Depois da inicialização o segredo deixa de ter efeito e pode ser removido.

## Onde fica a autorização

- `public.user_roles` (papel `master`): sem escrita para usuários autenticados; cada usuário lê apenas o próprio papel.
- `public.platform_state` (linha única): `status` (`not_initialized` | `initialized`), `init_requested_at`, `master_user_id`, `initialized_at`. Sem leitura nem escrita para visitantes ou usuários; o backend só lê. Toda alteração passa por duas funções do banco executáveis apenas pelo backend.

## Garantia de um único primeiro Master

`complete_initial_master` decide e grava em uma única transação:

- bloqueia a linha de `platform_state` (`FOR UPDATE`); tentativas simultâneas ficam em fila e a segunda já encontra `initialized`;
- exige `not_initialized`, nenhum Master existente e um pedido de primeiro acesso registrado;
- exige que a conta seja a do e-mail autorizado, confirmada, e que tenha se autenticado depois do pedido do link;
- grava o papel e muda o estado para `initialized` juntos.

Além disso, o servidor só chama essa função para o usuário autenticado da requisição (identidade vinda do token validado, nunca de parâmetros do navegador) e apenas quando a sessão foi aberta pelo link enviado por e-mail, não por senha digitada.

Não há função, rota ou tela que volte o estado para `not_initialized`. Reabrir ou substituir o Master exige intervenção direta do responsável no banco, como procedimento separado.

## Proteção contra abuso

A entrada é validada, a resposta é uniforme e as requisições entre origens são recusadas. O envio de e-mails é limitado pelo próprio serviço de autenticação (intervalo mínimo por endereço e teto por hora). Não há limitador adicional por IP nesta etapa, pois o backend ainda não oferece um mecanismo padrão para isso.

## E-mail

O link é enviado pelo serviço de autenticação do Lovable Cloud, com o remetente padrão. Não é necessário configurar SMTP. Um domínio próprio de envio (remetente e modelo com a marca VEX) é opcional e pode ser configurado depois em **More → Emails**.

## Testes

`tests/vex_first_access.ts` — contra o backend real, com contas temporárias aleatórias, verificando banco e API e não a interface. Só executa em plataforma sem contas e sem Master; ao final imprime a instrução que o responsável pelo banco precisa executar para desfazer a inicialização de teste.

Execução: `VEX_ALLOW_BOOTSTRAP_TEST=1 bun tests/vex_first_access.ts`

| # | Critério | Resultado |
| --- | --- | --- |
| 1 | Sem Master + e-mail autorizado inicia o provisionamento; conta criada pelo backend; pedir o link não concede nada | Aprovado |
| 2 | Sem Master + outro e-mail: não abre o fluxo, não cria conta, outra conta autenticada não vira Master | Aprovado |
| 3 | Responsável usa o link (uso único), define a senha e recebe Master; sessão por senha digitada não conclui | Aprovado |
| 4 | Pedidos repetidos e paralelos mantêm uma única conta | Aprovado |
| 5 | Duas conclusões simultâneas: exatamente uma tem sucesso, um único Master no banco | Aprovado |
| 6 | Após a inicialização: outro e-mail não adquire Master, mesmo se o segredo for alterado; nenhuma conta é criada | Aprovado |
| 7 | Recuperação de senha de usuário existente continua funcionando e não concede Master | Aprovado |
| 8 | Usuário comum não grava papel, não chama as funções de provisionamento, não lê nem altera o estado | Aprovado |
| 9 | Pacote do navegador sem chave administrativa, sem nome do segredo e sem as funções de provisionamento | Aprovado |
| 10 | Suspender ou excluir um Workspace não altera o Master nem o estado | Aprovado |

Também: testes unitários das regras (`src/features/auth/bootstrap-rules.test.ts`) e verificação na interface da resposta neutra de **Esqueceu a senha?** e de que `/reset-password` não oferece troca de senha sem link válido.

Não verificado: recebimento do e-mail em uma caixa real e o percurso completo pelo link dentro do navegador. O teste integrado segue um link real de uso único gerado pelo backend, sem envio de e-mail.
