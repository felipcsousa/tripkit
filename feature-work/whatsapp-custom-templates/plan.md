# Templates customizados de WhatsApp - Plano de implementação

> **Para execução:** usar `test-driven-development` em cada tarefa e
> `verification-before-completion` antes de cada afirmação de conclusão.

**Objetivo:** permitir que uma agência gerencie templates próprios e use um
compositor editável e contextual nos fluxos de lead e cobrança.

**Arquitetura:** aprofundar o domínio `messaging` existente, mantendo regras
puras e schemas no barrel client-safe, autenticação e autorização nas server
actions e acesso Supabase nos repositories. Uma única superfície de composição
recebe uma união discriminada de contexto (`lead` ou `cobranca`), lista apenas
templates compatíveis, renderiza todos os valores e usa o texto editado para
construir o link canônico do WhatsApp.

**Stack:** Next.js 16 App Router, React 19, TypeScript, Supabase/Postgres RLS,
Zod 4, Tailwind, shadcn/base-ui, Vitest e Testing Library.

**Especificação:**
`docs/superpowers/specs/2026-07-12-whatsapp-custom-templates-design.md`

**Documentação Next.js consultada:**
`node_modules/next/dist/docs/01-app/02-guides/forms.md`. Toda server action
deve repetir autenticação e autorização, mesmo quando acionada por uma página
protegida.

---

### Tarefa 1: Modelar contextos e validar templates

**Arquivos:**

- Criar: `src/domains/messaging/schemas/message-template.ts`
- Criar: `src/domains/messaging/services/template-context.ts`
- Criar: `src/domains/messaging/services/__tests__/template-context.test.ts`
- Criar: `src/domains/messaging/schemas/__tests__/message-template.test.ts`
- Modificar: `src/domains/messaging/types.ts`
- Modificar: `src/domains/messaging/index.ts`

**Passo 1: escrever os testes que falham**

Cobrir estes contratos:

```ts
expect(templateVariablesFor("lead").map((item) => item.name)).toEqual([
  "nome",
  "viagem",
])

expect(templateVariablesFor("cobranca").map((item) => item.name)).toEqual([
  "nome",
  "viagem",
  "valor",
  "vencimento",
])

expect(validateTemplateBody("lead", "Oi {{nome}}, sobre {{valor}}"))
  .toEqual({ ok: false, unknownVariables: ["valor"] })
```

O schema de gravação deve limitar nome a 120, categoria a 60 e corpo a 4096,
aceitar somente `lead | cobranca`, rejeitar variáveis desconhecidas e derivar
`variables` do corpo em vez de confiar em JSON enviado pelo cliente. Todos os
`z.string()` e arrays devem possuir `.max()`; `.max()` vem antes de `.regex()`.

**Passo 2: verificar RED**

Executar:

```bash
npx vitest run src/domains/messaging/services/__tests__/template-context.test.ts src/domains/messaging/schemas/__tests__/message-template.test.ts
```

Esperado: falha porque schema e catálogo ainda não existem.

**Passo 3: implementar o mínimo**

Adicionar:

```ts
export type MessageTemplateContext = "lead" | "cobranca"

export type MessageComposeContext =
  | {
      kind: "lead"
      phone: string
      values: { nome: string; viagem: string }
    }
  | {
      kind: "cobranca"
      phone: string
      values: {
        nome: string
        viagem: string
        valor: string
        vencimento: string
      }
    }
```

O catálogo usa variáveis `string`, pois valor e data chegam previamente
formatados para PT-BR. Extrair tokens com uma regex limitada e comparar com um
`Set` do contexto. Exportar apenas tipos, schema e helpers client-safe no
barrel.

**Passo 4: verificar GREEN**

Executar o comando do passo 2 e `npm run typecheck`.

Esperado: testes e typecheck passam.

**Passo 5: commit**

```bash
git add src/domains/messaging
git commit -m "feat(messaging): model contextual templates"
```

---

### Tarefa 2: Persistir contexto e proteger templates por agência

**Arquivos:**

- Criar: `supabase/migrations/<timestamp>_add_custom_message_templates.sql`
- Criar: `supabase/tests/message_templates_rls.test.sql` se o harness SQL já
  existir; caso contrário, ampliar `scripts/check-rls-policies.mjs`
- Modificar após geração oficial: `src/integrations/supabase/types.ts`

**Passo 1: escrever a verificação que falha**

Adicionar assertions para:

- membro autenticado lê templates nativos publicados;
- membro lê templates da própria agência, inclusive inativos na gestão;
- membro cria, atualiza e exclui apenas templates da própria agência;
- membro de outra agência não lê nem altera o template;
- ninguém autenticado altera templates com `is_system = true`;
- linha customizada exige `agency_id`, `channel = whatsapp` e contexto válido.

**Passo 2: verificar RED**

Executar o teste SQL existente ou `npm run smoke:rls`.

Esperado: falha porque as políticas atuais aceitam somente leitura de modelos
nativos e a coluna de contexto não existe.

**Passo 3: criar e escrever a migração**

Usar `supabase migration new add_custom_message_templates`, depois editar o
arquivo gerado. A migração deve:

- adicionar `context text` com check `in ('lead', 'cobranca')`;
- preencher os seeds existentes com contextos coerentes antes de `not null`;
- adicionar check de consistência entre `is_system` e `agency_id`;
- substituir a policy de SELECT por leitura de nativos publicados ou linhas
  da própria agência;
- criar policies explícitas de INSERT, UPDATE e DELETE para a própria agência,
  sempre com `is_system = false` e `USING` + `WITH CHECK` quando aplicável;
- usar o helper de membership já estabelecido pelas migrations do projeto para
  evitar recursão em `agency_members`;
- criar índice parcial para templates customizados por agência, contexto,
  status e ordenação.

Não executar `supabase db push` antes de o commit desta tarefa existir.

**Passo 4: gerar tipos e verificar GREEN**

Gerar os tipos Supabase pelo comando adotado no projeto; não editar tipos
gerados manualmente. Executar teste RLS, `npm run typecheck` e revisar o SQL.

**Passo 5: commit da migração antes de qualquer aplicação**

```bash
git add supabase/migrations supabase/tests scripts/check-rls-policies.mjs src/integrations/supabase/types.ts
git commit -m "feat(db): secure agency message templates"
```

---

### Tarefa 3: Implementar repository e server actions de CRUD

**Arquivos:**

- Modificar: `src/domains/messaging/repositories/message-templates.ts`
- Modificar: `src/domains/messaging/repositories/__tests__/message-templates.test.ts`
- Modificar: `src/domains/messaging/actions.ts`
- Modificar: `src/domains/messaging/__tests__/actions.test.ts`

**Passo 1: escrever testes que falham**

Cobrir:

- `selectManageableTemplates(agencyId)` retorna customizados e nativos em
  grupos distinguíveis;
- `selectComposedTemplates(agencyId, context)` retorna somente nativos ou da
  agência, publicados, WhatsApp e do contexto;
- insert força `agency_id` obtido no servidor e `is_system = false`;
- update/toggle/delete filtram por `id`, `agency_id` e `is_system = false`;
- duplicação lê uma origem visível e cria cópia da agência como publicada;
- actions rejeitam entrada inválida antes de chamar repository;
- actions repetem `getCurrentAgencyId()` e retornam strings estáticas;
- erros Supabase nunca chegam ao retorno do cliente.

**Passo 2: verificar RED**

```bash
npx vitest run src/domains/messaging/repositories/__tests__/message-templates.test.ts src/domains/messaging/__tests__/actions.test.ts
```

**Passo 3: implementar o mínimo**

Adicionar actions:

```ts
listManageableTemplatesAction()
listTemplatesForContextAction({ context })
createTemplateAction(input)
updateTemplateAction(input)
duplicateTemplateAction({ templateId })
setTemplateActiveAction({ templateId, active })
deleteTemplateAction({ templateId })
```

Mapear `active` para `published` e `inactive` para `draft`, sem expor linguagem
de publicação na UI. Revalidar a rota de settings após mutações. Preservar
telemetria sem PII e atualizar a validação de existência para aceitar template
nativo ou pertencente à agência.

**Passo 4: verificar GREEN**

Executar os testes do passo 2 e `npm run typecheck`.

**Passo 5: commit**

```bash
git add src/domains/messaging
git commit -m "feat(messaging): add agency template actions"
```

---

### Tarefa 4: Criar a biblioteca em Configurações > Mensagens

**Arquivos:**

- Criar: `src/app/(app)/settings/messages/page.tsx`
- Criar: `src/app/(app)/settings/messages/loading.tsx`
- Criar: `src/app/(app)/settings/messages/__tests__/page.test.tsx`
- Criar: `src/components/settings/message-template-library.tsx`
- Criar: `src/components/settings/message-template-editor.tsx`
- Criar: `src/components/settings/__tests__/message-template-library.test.tsx`
- Criar: `src/components/settings/__tests__/message-template-editor.test.tsx`
- Criar: `src/components/settings/__tests__/message-template-editor.a11y.test.tsx`
- Modificar: `src/components/layouts/sidebar.tsx`
- Modificar: `src/components/layouts/bottom-navigation.tsx` somente se a nova
  rota precisar aparecer na navegação móvel sem exceder a IA atual

**Passo 1: escrever testes que falham**

Verificar:

- página usa `PageHeader` editorial e `Criar template` como única ação amarela;
- sem templates próprios, `hidePrimaryAction` deixa o CTA somente no
  `EmptyState`;
- customizados aparecem antes dos nativos em listas com hairlines;
- modelos nativos mostram `TripKit` e `Duplicar e personalizar`;
- editor usa `ResponsiveSurface`, campos com labels acessíveis e touch targets;
- mudar contexto atualiza as variáveis disponíveis;
- clicar numa variável insere `{{nome}}` na posição do cursor;
- prévia usa valores exemplificativos;
- salvar, editar, duplicar, ativar/desativar e excluir chamam a action correta;
- erro usa feedback centralizado e nunca `toast` direto;
- loading skeleton replica a hierarquia da lista.

**Passo 2: verificar RED**

```bash
npx vitest run src/app/\(app\)/settings/messages src/components/settings/__tests__/message-template-library.test.tsx src/components/settings/__tests__/message-template-editor.test.tsx src/components/settings/__tests__/message-template-editor.a11y.test.tsx
```

**Passo 3: implementar o mínimo**

A página Server Component busca a biblioteca; o componente cliente mantém
somente estado da superfície e do formulário. Usar `useActionState` quando o
form se beneficiar de erros por campo, conforme a documentação local do
Next.js. Não misturar esta biblioteca com `MessagesEditor`, que continua
responsável apenas pelo link público.

O editor deve ser carregado sob demanda na primeira abertura com
`next/dynamic` e skeleton de mesma geometria, permanecendo montado após a
primeira abertura para preservar animação de fechamento.

**Passo 4: verificar GREEN**

Executar testes do passo 2, `npm run lint` nos arquivos tocados e
`npm run typecheck`.

**Passo 5: commit**

```bash
git add src/app/\(app\)/settings/messages src/components/settings src/components/layouts
git commit -m "feat(settings): add WhatsApp template library"
```

---

### Tarefa 5: Substituir o picker por um compositor compartilhado

**Arquivos:**

- Criar: `src/components/messaging/whatsapp-composer.tsx`
- Criar: `src/components/messaging/whatsapp-composer-trigger.tsx`
- Criar: `src/components/messaging/__tests__/whatsapp-composer.test.tsx`
- Criar: `src/components/messaging/__tests__/whatsapp-composer.a11y.test.tsx`
- Modificar: `src/domains/messaging/services/compose.ts`
- Modificar: `src/domains/messaging/services/__tests__/compose.test.ts`
- Modificar: `src/components/messaging/template-picker.tsx` ou removê-lo após
  migrar todos os consumidores na mesma tarefa
- Modificar: `src/components/messaging/lead-template-picker-button.tsx` ou
  removê-lo após migrar todos os consumidores na mesma tarefa

**Passo 1: escrever testes que falham**

Cobrir:

- abrir dispara uma única carga por contexto e permite retry;
- lista mostra somente templates recebidos para o contexto;
- selecionar template resolve todas as variáveis e preenche um textarea;
- editar textarea altera o URL final sem alterar o objeto do template;
- `Começar sem template` inicia texto vazio editável;
- variável ausente, telefone inválido ou texto acima de 4096 bloqueia CTA;
- mensagem válida abre `wa.me` com texto final e dispara telemetria sem corpo;
- preview/lista não usam uppercase repetido;
- footer não possui hairline;
- mobile e desktop delegam a `ResponsiveSurface`;
- foco, listbox/options, textarea e erros possuem nomes/roles acessíveis.

**Passo 2: verificar RED**

```bash
npx vitest run src/components/messaging/__tests__/whatsapp-composer.test.tsx src/components/messaging/__tests__/whatsapp-composer.a11y.test.tsx src/domains/messaging/services/__tests__/compose.test.ts
```

**Passo 3: implementar o mínimo**

Separar duas operações puras:

```ts
renderTemplateForContext(template, context)
composeEditedWhatsApp({ phone, message })
```

A primeira usa modo estrito e nunca produz placeholders. A segunda valida o
texto final e o telefone. Não usar `useMemo`/`useCallback` por padrão; manter
estado local simples e usar transição apenas se a mutação causar atualização
perceptivelmente custosa.

**Passo 4: verificar GREEN**

Executar o comando do passo 2 e os testes legados de messaging para garantir
que a substituição não deixou imports órfãos.

**Passo 5: commit**

```bash
git add src/components/messaging src/domains/messaging
git commit -m "feat(messaging): add editable WhatsApp composer"
```

---

### Tarefa 6: Integrar o compositor ao lead drawer

**Arquivos:**

- Modificar: `src/components/trips/lead-drawer-hero.tsx`
- Modificar: `src/components/trips/submissions-drawer.tsx`
- Modificar: `src/components/trips/__tests__/lead-drawer-hero.test.tsx`
- Modificar: testes de `src/components/trips/submissions-drawer.tsx`

**Passo 1: escrever testes que falham**

Verificar que:

- existe uma única ação `Conversar no WhatsApp`;
- não existe link `wa.me` paralelo nem botão `Modelos` no hero;
- ação usa variante dark, nunca primary;
- contexto entregue contém primeiro nome, nome da viagem e telefone;
- ausência de viagem ou telefone deixa a ação indisponível com explicação
  acessível, sem inventar placeholder;
- os testes responsivos continuam comprovando Drawer inferior no mobile.

**Passo 2: verificar RED**

```bash
npx vitest run src/components/trips/__tests__/lead-drawer-hero.test.tsx src/components/trips/__tests__/submissions-drawer-responsive.test.tsx
```

**Passo 3: implementar o mínimo**

Passar o nome da viagem da composição do drawer até o hero e montar o contexto
tipado de lead. Remover o link direto e o antigo trigger somente depois que o
novo compositor estiver conectado.

**Passo 4: verificar GREEN**

Executar o comando do passo 2 e todos os testes de `src/components/trips`.

**Passo 5: commit**

```bash
git add src/components/trips src/components/messaging
git commit -m "feat(leads): compose contextual WhatsApp messages"
```

---

### Tarefa 7: Integrar o compositor às cobranças

**Arquivos:**

- Modificar: repository/query que constrói `ReceivableView` no domínio
  `payments` para incluir telefone do viajante
- Modificar: `src/domains/payments/types.ts`
- Criar: `src/app/(app)/receivables/_components/collect-on-whatsapp-trigger.tsx`
- Criar: `src/app/(app)/receivables/_components/__tests__/collect-on-whatsapp-trigger.test.tsx`
- Modificar: `src/app/(app)/receivables/_components/receivable-row.tsx`
- Modificar: `src/app/(app)/receivables/_components/__tests__/receivable-row.test.tsx`
- Modificar: `src/app/(app)/receivables/_components/__tests__/receivable-row.test.tsx`

**Passo 1: escrever testes que falham**

Cobrir:

- view model contém telefone necessário sem expor dados além da página
  autenticada;
- parcela pendente ou vencida com telefone mostra ação acessível `Cobrar no
  WhatsApp` ao lado da ação de registrar pagamento;
- parcela paga/cancelada ou viajante sem telefone não mostra ação inválida;
- contexto contém nome, viagem, valor formatado por `formatBRLFromCents` e
  vencimento formatado por `formatDate`;
- tabela mantém status em célula separada e acomoda as ações sem alterar o
  número de colunas;
- mobile preserva alvos de 44 pixels e no máximo dois elementos fixos.

**Passo 2: verificar RED**

```bash
npx vitest run src/app/\(app\)/receivables/_components/__tests__/collect-on-whatsapp-trigger.test.tsx src/app/\(app\)/receivables/_components/__tests__/receivable-row.test.tsx
```

**Passo 3: implementar o mínimo**

Adicionar o telefone na seleção Supabase e no `ReceivableTraveler`. Criar um
trigger ghost compacto seguindo `MarkAsPaidTrigger`, mas abrindo o compositor
com contexto `cobranca`. Não duplicar lógica de renderização ou link.

**Passo 4: verificar GREEN**

Executar o comando do passo 2, todos os testes de receivables e
`npm run typecheck`.

**Passo 5: commit**

```bash
git add src/app/\(app\)/receivables src/domains/payments
git commit -m "feat(receivables): add WhatsApp collection composer"
```

---

### Tarefa 8: Consolidar documentação, regressões e dogfood

**Arquivos:**

- Criar ou atualizar: `src/domains/messaging/CONTEXT.md`
- Modificar: `CONTEXT-MAP.md` somente se o link precisar de correção
- Criar: `feature-work/whatsapp-custom-templates/dogfood-<YYYY-MM-DD>.md`
- Modificar: `feature-work/whatsapp-custom-templates/work.md`

**Passo 1: atualizar o glossário**

Registrar `Template de mensagem`, `Template nativo`, `Template da agência`,
`Contexto de composição` e `Mensagem composta`. Não documentar detalhes de
implementação no glossário.

**Passo 2: executar a verificação automatizada completa**

```bash
npm run lint
npm run typecheck
npm run test
npm run build
```

Esperado: todos retornam código 0. Se a superfície ou cobertura mudou de forma
ampla, executar também `npm run test:coverage`.

**Passo 3: executar dogfood em navegador real**

Usar `agent-browser` e validar desktop e viewport móvel:

1. criar template de lead;
2. editar, desativar, reativar e duplicar modelo nativo;
3. abrir lead, escolher template, editar mensagem e conferir URL final;
4. começar sem template;
5. abrir parcela, escolher template de cobrança e conferir nome, viagem,
   valor e vencimento;
6. simular erro de carga e retry;
7. verificar teclado, foco, alvos móveis e ausência de amarelo reativo;
8. confrontar biblioteca e compositor com `docs/design.md`.

Screenshots ficam em `.dogfood/sessions/whatsapp-custom-templates/screenshots/`
e nunca são commitados. Registrar somente resultados e caminhos no relatório.

**Passo 4: solicitar code review**

Usar `requesting-code-review` contra a especificação e corrigir findings antes
de concluir.

**Passo 5: commit documental final**

```bash
git add src/domains/messaging/CONTEXT.md CONTEXT-MAP.md feature-work/whatsapp-custom-templates
git commit -m "docs: record WhatsApp templates verification"
```

## Critérios de conclusão

- Agência gerencia templates próprios sem acessar dados de outra agência.
- Modelos nativos são legíveis, imutáveis e duplicáveis.
- Lead e cobrança usam um único compositor compartilhado.
- Nenhuma mensagem abre com placeholder não resolvido.
- Texto pode ser ajustado antes do WhatsApp sem alterar o template.
- O fluxo respeita CTA escuro, hairlines editoriais, mono numérico,
  `ResponsiveSurface` e touch targets do `design.md`.
- Lint, typecheck, testes e build passam.
- Dogfood registra desktop, mobile, erros e acessibilidade.
