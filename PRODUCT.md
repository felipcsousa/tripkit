# Product

## Register

product

## Users

Donos e operadores de agências de viagem brasileiras de pequeno e médio
porte que organizam grupos (roteiros com data, vagas limitadas, pacote
preço-fechado). Contexto de uso: mesa de trabalho, começo do expediente,
voltam várias vezes ao dia para checar leads, fechar pagamentos e
publicar status. Não é power-user técnico; é operador que valoriza ver o
estado real do negócio num relance e executar a próxima ação concreta.

## Product Purpose

Centralizar o ciclo de vida de uma viagem em grupo: captar interesse
público via formulário, qualificar leads no pipeline, fechar vendas,
cobrar parcelas. O produto existe para tirar o operador de um patchwork
de WhatsApp + planilha + memória e dar uma única tela que mostra "o que
está acontecendo" e "o que precisa de ação". Sucesso = o operador
consegue, em menos de 10 segundos, identificar a viagem que precisa de
atenção e agir (responder lead, cobrar parcela, ajustar preço).

## Brand Personality

**Editorial, warm, direct.**

Tom de concierge de hotel boutique: trata o operador como profissional
ocupado, não como usuário de app. Copy em PT-BR coloquial mas
profissional ("Captar 5 interessados esta semana" em vez de "User
engagement required"). Preferência por voz ativa, números concretos
(reais, datas, contagens) e instruções curtas. Sem emojis em chrome de
produto. Sem exclamação em texto de sistema.

A estética editorial (Fraunces para manchetes, Manrope para corpo,
Geist Mono para números, hairline sections em vez de card-grid) comunica
que o produto é diferente de SaaS genérico — uma escolha de marca, não
um template.

## Anti-references

- **Not shadcn/default SaaS**: rejeitar o look "cards包裹 + side-stripe
  borders + uppercase tracked eyebrows + identical card grids" que virou
  AI grammar 2024–2026. TripKit não é mais um shadcn clone. A chrome
  editorial e os hairline sections são a diferença.
- **Not corporate navy-and-gold**: rejeitar formalismo de banco
  tradicional. Agência de viagem é hospitality, não financeiro.
- **Not playful consumer**: rejeitar cores candy, ilustrações
  decorativas, gamificação. Operador é profissional, não criança.

## Design Principles

1. **Show, don't tell.** O número grande é a verdade; o context line
   em Fraunces italic diz por que importa. Operador lê o valor, depois
   entende. Nunca o contrário.
2. **One editorial weight per screen.** Cada tela tem UMA verdade em
   peso editorial (hero metric no Dashboard, ocupação no Trip Detail,
   "a receber" no Recebíveis). O resto recede. Sem KPI grid de 4
   cartões competindo.
3. **Concrete voice, real-voice empty states.** Copy diz o que o
   operador pode fazer ("Convide via formulário público") em vez de
   "nothing to show". Zero nunca é placeholder "—"; zero é uma história.
4. **Type as architecture.** Fraunces = manchete, Manrope = corpo,
   Geist Mono = número. Três papéis, três faces. A separação tipográfica
   é o que organiza a hierarquia sem precisar de boxes.
5. **Hairline, not cardwall.** Sessões dividem a página por linhas
   finas, não por retângulos包裹. Card é exceção (ex.: "Status da
   viagem" rail), não regra.

## Accessibility & Inclusion

- **WCAG AA** como floor mínimo. Body text ≥4.5:1, large text ≥3:1.
- **prefers-reduced-motion** respeitado em todas animações (motion
  badge do trip status faz fallback estático, transições de páginas
  viram instant).
- **Colorblind-safe**: status colors separados por hue E label text.
  Terracota (problema) tem hue distinto do destructive red (destructive
  action); labels ("Atenção", "Perdido") sempre acompanham a cor.
  Status pill (Captando = yellow) tem texto dark sobre fundo claro pra
  contraste AA mesmo sob deuteranopia.
- **Keyboard navigation**: todas as ações acessíveis via Tab; focus
  visível em todos os controles interativos.