# Journal: templates customizados de WhatsApp

## 2026-07-12

- O design aprovado escolheu biblioteca por agência, criação com
  disponibilidade imediata, variáveis contextuais e compositor editável.
- O status de banco `published` será apresentado como ativo; `draft`, como
  inativo. Não haverá linguagem de publicação ou aprovação na UI.
- A área atual `Mensagens ao viajante` pertence ao branding do formulário
  público e não será reutilizada para templates operacionais.
- O `ReceivableView` atual não possui telefone. A integração de cobrança deve
  ampliar a query e o view model antes de montar o contexto.
- A documentação local do Next.js reforça autenticação e autorização dentro de
  cada server action, independentemente da proteção da página.

## 2026-07-12 — Tarefa 4 (biblioteca em Settings > Mensagens)

- A página `settings/messages/page.tsx` é Server Component: chama
  `listManageableTemplatesAction()` e passa dados ou `loadError` para o
  cliente `MessageTemplateLibrary`.
- O `MessageTemplateLibrary` renderiza `PageHeader` editorial, seções
  hairline (não cardwall), templates da agência antes dos nativos, badge
  TripKit nos nativos e ações contextualizadas (editar, duplicar,
  ativar/desativar, excluir para agência; "Duplicar e personalizar" para
  nativos).
- `hidePrimaryAction` esconde o CTA do header quando não há templates da
  agência; o `EmptyState` concentra o CTA nesse caso.
- O editor (`MessageTemplateEditor`) usa `ResponsiveSurface`, é
  carregado via `next/dynamic` na primeira abertura e permanece montado
  para a animação de fechamento. O formulário interno é keyed por
  `mode-templateId` para resetar estado sem `useEffect` (evita
  cascading-render lint error).
- Variáveis contextuais são inseridas no cursor do textarea nativo.
  Prévia usa valores exemplificativos (Mariana, Patagônia 2026,
  R$ 2.500,00, 31/07/2026) via `render` com `missingVarMode:
  "placeholder"`.
- Touch targets: botões de ação nas linhas usam `min-h-9`; o select de
  contexto e o textarea usam `min-h-11`.
- Feedback centralizado (`showQuickSuccess`/`showError`) — nunca `toast`
  direto. Erros do banco chegam sanitizados via `ActionResult`.
- Navegação: "Mensagens" adicionada ao dropdown da conta no sidebar e
  no header móvel (a bottom-nav já tem 5 itens — limite da IA móvel).
- 30 testes novos (editor behaviour + a11y + library + página); 2373
  testes totais passam; lint 0 erros; typecheck OK; build OK.

## 2026-07-12 — Tarefa 5 (compositor compartilhado)

- Adicionadas duas operações puras em `compose.ts`:
  `renderTemplateForContext` (modo estrito, nunca placeholders) e
  `composeEditedWhatsApp` (valida texto editado + telefone, retorna URL
  ou erro `empty_message`/`too_long`/`invalid_phone`).
- `WhatsAppComposer` recebe um `MessageComposeContext` discriminado,
  busca templates via `listTemplatesForContextAction` na primeira
  abertura (com guard `inflightRef` para evitar loops), auto-seleciona
  o primeiro template, preenche o textarea com texto renderizado em
  modo estrito, permite edição livre, e abre `wa.me` com o texto
  editado.
- "Começar sem template" limpa o textarea e deseleciona o template.
- CTA bloqueado quando texto vazio, > 4096 chars, ou telefone inválido.
- Telemetria disparada apenas quando um template está selecionado
  (templateId + channel, sem PII).
- Sem uppercase tracking repetido (labels usam `text-sm font-medium
  text-muted-foreground`), footer sem hairline editorial.
- `WhatsAppComposerTrigger` encapsula open state + botão dark
  ("Conversar no WhatsApp"), delega ao compositor via
  `ResponsiveSurface`.
- Picker antigo (`template-picker.tsx`,
  `lead-template-picker-button.tsx`) permanece até a Tarefa 6 migrar
  os consumidores.
- 24 testes de compositor (behaviour + a11y) + 8 testes de compose (5
  legados + 3 novos para cada função); 2405 testes totais passam; lint
  0 erros; typecheck OK; build OK.

## 2026-07-12 — Tarefa 6 (compositor no lead drawer)

- `LeadDrawerHero` substitui o link wa.me direto + botão "Modelos" por
  um único CTA escuro `WhatsAppComposerTrigger` ("Conversar no
  WhatsApp"). Aceita novo prop `tripName` para montar o contexto de
  lead tipado (`{ context: "lead", phone, values: { nome, viagem } }`).
- Quando `phone` ou `tripName` estão ausentes, o CTA fica desabilitado
  com explicação acessível via `aria-describedby` apontando para o
  motivo. Nenhum placeholder é fabricado.
- `SubmissionsDrawer` passa `submission.trip_groups?.name` como
  `tripName` para o hero.
- Fixture `submissions-drawer-fixtures` atualizada para refletir o
  shape real do `selectSubmissionForDrawer` (required `trip_groups`
  com `{ name, agency_id }`, `SubmissionRow` completo).
- Comentário do teste responsivo atualizado: o
  `LeadTemplatePickerButton → TemplatePicker` virou
  `WhatsAppComposerTrigger → WhatsAppComposer` (ambos montam a mesma
  `ResponsiveSurface` interna, fechada por padrão).
- Picker antigo removido: `template-picker.tsx`,
  `lead-template-picker-button.tsx` e seus testes — o consumidor
  (`LeadDrawerHero`) foi migrado nesta tarefa.
- 15 testes do hero (incluindo 5 novos para a única ação escura,
  variante, gate de telefone/viagem e anti-placeholder); 330 testes
  de trips passam; 2396 totais passam; lint 0 erros; typecheck OK;
  build OK.

## 2026-07-13 — Tarefa 7 (compositor de cobrança)

- `ReceivableTraveler` ganhou campo `phone?: string | null` e as três
  queries Supabase (`selectInstallmentsForAgency`,
  `selectPaidInstallmentsForAgencyInMonth`,
  `selectUnpaidInstallmentsForTraveler`) agora projetam
  `travelers(id, full_name, phone)`.
- `WhatsAppComposer` recebeu um prop opcional `trigger?: (open: () =>
  void) => ReactNode` — quando fornecido, renderiza o trigger antes da
  superfície sem mudar o modo controlado existente.
- `CollectOnWhatsappTrigger` segue o padrão `MarkAsPaidTrigger`: botão
  ghost compacto (`MessageCircle`, `aria-label="Cobrar no WhatsApp"`,
  tooltip, 44px mobile / `size-9` desktop), constroi
  `MessageComposeContext<"cobranca">` com `formatBRLFromCents` e
  `formatDate`.
- `receivable-row.tsx` mostra o trigger ao lado de "Registrar
  pagamento" quando `canCollect` (pendente/vencido + telefone
  presente); paga/cancelada ou sem telefone omite. Status permanece em
  célula separada (6 cells na tabela, sem mudar o grid).
- 5 testes do trigger + 6 testes de visibilidade no row + 3 testes de
  projeção de telefone no repository; 2410 totais passam; lint 0 erros;
  typecheck OK; build OK.

## 2026-07-13 — Tarefa 8 (documentação, regressões, dogfood)

- Criado `src/domains/messaging/CONTEXT.md` com 5 termos do glossário:
  Template de mensagem, Template nativo, Template da agência, Contexto
  de composição, Mensagem composta. Sem detalhes de implementação.
- `CONTEXT-MAP.md` já aponta para messaging — nenhuma correção de link
  necessária.
- Verificação automatizada completa: lint (0 erros), typecheck (limpo),
  test (2410/2410), build (compilado em 2.6s, 30/30 páginas). Todos
  PASS.
- Dogfood executado com `agent-browser` em desktop (1280×800) e mobile
  (390×844 touch). 9 fluxos exercidos, 6 pass / 3 fail.
- **Bloqueador de banco encontrado (BUG-001):** a tabela
  `message_templates` não existe no Supabase remoto — criação,
  duplicação e listagem de templates no compositor retornam erro. Não é
  bug de código; a migration precisa ser aplicada. UI de erro/retry
  funciona corretamente.
- Confirmações visuais: trigger "Cobrar no WhatsApp" visível ao lado de
  "Registrar pagamento" em 4 parcelas vencidas; status em célula
  separada; touch targets 44px no mobile; sem amarelo reativo; CTA
  escuro no drawer de lead.
- Relatório completo em
  `feature-work/whatsapp-custom-templates/dogfood-2026-07-13.md`.
