# Templates customizados de WhatsApp

**Status:** Locked
**Date:** 2026-07-12

## Contexto

O TripKit já possui uma primeira geração de modelos de mensagem para
WhatsApp: modelos globais somente leitura, renderização de variáveis, seletor
no drawer de lead e abertura via `wa.me`. A estrutura de banco reservou
`agency_id`, `draft/published` e `is_system`, mas a aplicação consulta apenas
modelos nativos publicados.

O fluxo atual também apresenta lacunas de produto e design:

- somente `nome` é fornecido pelo drawer de lead; destino, valor e vencimento
  permanecem como placeholders;
- não existe CRUD de templates da agência;
- o lead drawer oferece duas ações concorrentes para WhatsApp;
- o compositor não permite ajustar o texto antes de abrir o WhatsApp;
- labels uppercase repetidas, hairline no rodapé de ação e CTA amarelo em
  ações reativas conflitam com `docs/design.md`.

## Objetivo

Permitir que cada agência mantenha uma biblioteca compartilhada de templates
de WhatsApp e use esses templates nos fluxos de lead e cobrança. O operador
deve conseguir escolher um texto compatível com o contexto, revisar a
mensagem renderizada, adaptá-la e abrir o WhatsApp sem placeholders não
resolvidos.

## Decisões de produto

- Templates customizados pertencem à agência, não ao usuário.
- Salvar torna o template imediatamente disponível; não há fluxo editorial
  de rascunho e aprovação.
- Templates são separados por contexto operacional: `lead` e `cobranca`.
- Variáveis são contextuais e seguras.
- Lead suporta `{{nome}}` e `{{viagem}}`.
- Cobrança suporta `{{nome}}`, `{{viagem}}`, `{{valor}}` e
  `{{vencimento}}`.
- O operador pode editar a mensagem renderizada antes de abrir o WhatsApp.
- A edição feita durante a composição não altera o template persistido.
- Modelos nativos permanecem globais e somente leitura.
- A agência personaliza um modelo nativo por meio de duplicação; a cópia não
  mantém herança com o original.
- A biblioteca é administrada em `Configurações > Mensagens`.
- Templates podem ser ativados e desativados sem serem excluídos.

## Abordagens consideradas

### Biblioteca contextual por agência e compositor único

Uma biblioteca compartilhada atende leads e cobranças. O contexto determina
quais templates e variáveis são válidos. Um compositor único concentra
seleção, prévia, edição e abertura do WhatsApp.

Esta é a abordagem escolhida. Ela aproveita o domínio e a tabela existentes,
evita duplicar experiência e mantém as diferenças de cada fluxo no contexto
tipado.

### Bibliotecas separadas por fluxo

Leads e cobranças teriam CRUD e componentes próprios. Isso simplificaria cada
tela inicialmente, mas duplicaria persistência, regras de renderização e
experiência.

### Editor genérico multicanal

A estrutura seria expandida agora para WhatsApp, SMS, push e e-mail. Embora os
enums existentes permitam essa direção, ela introduziria complexidade sem uma
necessidade validada e reduziria o foco operacional desta entrega.

## Modelo de template

Cada template customizado contém:

- nome;
- categoria operacional;
- contexto (`lead` ou `cobranca`);
- corpo da mensagem;
- variáveis permitidas naquele contexto;
- ordem de exibição;
- disponibilidade ativa ou inativa;
- agência proprietária.

Variáveis desconhecidas ou incompatíveis com o contexto não são aceitas. O
compositor nunca habilita a abertura do WhatsApp enquanto houver variável
sem valor.

## Experiência de gestão

### Configurações > Mensagens

As mensagens públicas do formulário permanecem separadas da nova seção
`Templates do WhatsApp`.

- O `PageHeader` mantém uma única ação primária: `Criar template`.
- Templates da agência aparecem primeiro em uma lista editorial com
  hairlines, sem grade de cards.
- Cada linha apresenta nome, contexto, categoria e estado.
- As ações secundárias são editar, duplicar, ativar/desativar e excluir.
- Modelos nativos aparecem em uma seção própria, identificados como TripKit.
- O modelo nativo oferece a ação `Duplicar e personalizar`.
- Quando não houver templates da agência, o estado vazio concentra o CTA e o
  `PageHeader` omite a ação duplicada.

O editor abre em `ResponsiveSurface`: Drawer inferior no mobile e superfície
desktop adequada. Ele contém nome, contexto, categoria, corpo e controles de
inserção para as variáveis permitidas. A prévia usa valores exemplificativos e
é atualizada durante a edição.

## Experiência de composição

### Lead

Os controles atuais `Abrir conversa no WhatsApp` e `Modelos` são substituídos
por uma única ação escura, `Conversar no WhatsApp`.

1. A ação abre o compositor responsivo.
2. O compositor mostra templates compatíveis com lead.
3. A seleção preenche a mensagem com nome e viagem resolvidos.
4. O operador revisa e pode editar o texto.
5. `Abrir no WhatsApp` abre o `wa.me` com o texto final.

A opção secundária `Começar sem template` permite uma conversa livre sem
restabelecer um caminho de WhatsApp paralelo no drawer.

### Cobrança

A mesma superfície é aberta pela ação contextual da parcela. O contexto
fornece nome, viagem, valor e vencimento. Somente templates compatíveis com
cobrança são exibidos.

## Aderência ao design system

- Existe um único CTA de WhatsApp por contexto.
- WhatsApp é uma ação reativa e usa CTA escuro, não Passport Yellow.
- Passport Yellow fica reservado à criação do template em configurações.
- Rodapés de ação usam espaçamento, não hairline.
- Labels uppercase não se repetem em categoria e prévia.
- A biblioteca usa seções e listas com hairlines, não cardwall.
- Fraunces aparece somente quando houver peso editorial real.
- Telefone, valor e vencimento usam Geist Mono.
- Controles móveis possuem área interativa mínima de 44 por 44 pixels.
- Superfícies móveis usam Drawer inferior por meio de `ResponsiveSurface`.
- Estados vazio, carregando e erro usam linguagem direta em PT-BR.

## Arquitetura

A funcionalidade permanece em `src/domains/messaging`.

- O barrel client-safe expõe tipos, schemas, renderização e catálogo de
  variáveis.
- Server actions são expostas por `@/domains/messaging/actions`.
- Consultas e mutações Supabase ficam em `repositories/`.
- Um catálogo central relaciona cada contexto às variáveis permitidas.
- O compositor recebe um contexto discriminado e tipado, não um
  `Record<string, unknown>` arbitrário.

A tabela `message_templates` existente é aprofundada:

- `agency_id` identifica templates customizados;
- `is_system = true` identifica modelos nativos;
- esta entrega opera somente no canal WhatsApp;
- `published` representa disponibilidade no compositor;
- a interface traduz essa disponibilidade em ativo/inativo, sem expor um
  fluxo de publicação;
- RLS restringe leitura e escrita customizada aos membros da agência;
- modelos nativos publicados continuam legíveis e imutáveis;
- operações em templates de outra agência ou em modelos nativos são
  bloqueadas.

## Operações do domínio

- Listar templates da agência e modelos nativos para gestão.
- Criar template da agência.
- Editar template da agência.
- Duplicar modelo nativo ou customizado.
- Ativar e desativar template da agência.
- Excluir template da agência.
- Listar templates ativos e compatíveis com o contexto do compositor.

Entradas são validadas com Zod, incluindo limites antes de expressões
regulares. Server actions retornam erros estáticos e localizados; detalhes
técnicos ficam somente no servidor.

## Fluxo de dados

1. O ponto de entrada constrói um contexto tipado com dados confiáveis.
2. O domínio lista somente templates ativos e compatíveis.
3. O template selecionado é validado contra o catálogo do contexto.
4. O motor existente resolve todas as variáveis.
5. Dado ausente bloqueia a composição e apresenta orientação clara.
6. O texto renderizado inicializa o campo editável.
7. O texto final editado alimenta o construtor canônico do link WhatsApp.

## Erros e estados

- Carregamento usa skeleton compatível com a geometria da superfície.
- Falha de listagem apresenta mensagem sanitizada e ação de tentar novamente.
- Biblioteca vazia diferencia ausência de templates da ausência de resultados.
- Telefone inválido bloqueia o CTA e informa o problema sem expor detalhes
  técnicos.
- Mensagem acima do limite do WhatsApp bloqueia o CTA e mostra a contagem.
- Variável sem valor bloqueia o CTA e identifica o dado operacional ausente.
- Falhas de telemetria não interrompem a abertura do WhatsApp.

## Observabilidade

O evento de composição registra apenas:

- identificador do template;
- contexto;
- origem nativa ou da agência;
- identificador da agência;
- canal.

Telefone, nome e corpo da mensagem não são registrados.

## Estratégia de testes

- Serviços puros para catálogo, compatibilidade e renderização contextual.
- Schemas para limites e rejeição de variáveis desconhecidas.
- Repositórios e RLS para isolamento entre agências e imutabilidade dos
  modelos nativos.
- Server actions para CRUD, duplicação, ativação e erros sanitizados.
- Componentes para gestão, estados vazio/carregando/erro e interações.
- Compositor de lead e cobrança com dados contextuais reais.
- Edição do texto sem mutação do template persistido.
- Bloqueio de placeholders residuais, telefone inválido e texto longo.
- Acessibilidade por teclado, nomes acessíveis e foco.
- Comportamento responsivo de Drawer e superfície desktop.
- Verificação visual dos dois fluxos contra `docs/design.md`.

## Fora de escopo

- Templates pessoais por operador.
- Aprovação ou publicação por responsável.
- Herança e sincronização de cópias com modelos nativos.
- SMS, push e e-mail.
- Envio automático ou integração com a WhatsApp Business API.
- Histórico do corpo enviado ou armazenamento de conteúdo com PII.
