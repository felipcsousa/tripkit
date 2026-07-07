export interface BlogSection {
  type: "p" | "h2" | "h3" | "ul" | "quote";
  text?: string;
  items?: string[];
}

export interface BlogPost {
  title: string;
  slug: string;
  description: string;
  category: string;
  readTime: string;
  publishedAt: string;
  targetKeyword: string;
  sections: BlogSection[];
}

export const BLOG_POSTS: BlogPost[] = [
  {
    title: "5 Ferramentas Essenciais para Organizar Viagens em Grupo sem Planilhas",
    slug: "ferramentas-organizar-viagens-em-grupo",
    description: "Descubra as melhores ferramentas para organizar viagens em grupo, otimizar processos e esquecer as planilhas de uma vez por todas.",
    category: "Operações",
    readTime: "6 min de leitura",
    publishedAt: "2026-06-30",
    targetKeyword: "organizar viagens em grupo",
    sections: [
      {
        type: "p",
        text: "Organizar viagens em grupo é um dos maiores desafios operacionais enfrentados por agências e organizadores de excursões. A quantidade de detalhes é colossal: dados dos passageiros, preferências de hospedagem, status de pagamento, prazos de reserva e comunicação de última hora. Tradicionalmente, a solução imediata é recorrer a planilhas eletrônicas. Mas com o crescimento do volume de clientes, as planilhas se tornam confusas, propensas a erros manuais e difíceis de atualizar de forma colaborativa.",
      },
      {
        type: "p",
        text: "Para ajudar você a sair do caos operacional e profissionalizar a sua agência, selecionamos 5 ferramentas essenciais para organizar viagens em grupo com eficiência, integridade de dados e alta conversão de clientes.",
      },
      {
        type: "h2",
        text: "1. TripKit: Captação e Controle de Recebíveis Sem Fricção",
      },
      {
        type: "p",
        text: "O TripKit é uma plataforma específica para a operação de viagens em grupo que substitui as planilhas por completo. Ele permite criar um formulário público com a identidade visual da sua agência para captar os dados dos viajantes. À medida que os viajantes preenchem o formulário, eles entram automaticamente em um pipeline de interessados, onde a agência consegue gerenciar o status de cada um e rastrear recebíveis de parcelamentos com relatórios automáticos.",
      },
      {
        type: "h2",
        text: "2. WhatsApp com Integração Direct Link (wa.me)",
      },
      {
        type: "p",
        text: "A comunicação rápida é a chave para converter interessados em viajantes ativos. Em vez de enviar e-mails formais que demoram para ser respondidos, utilizar links diretos do WhatsApp permite abrir conversas instantâneas em apenas um clique. Ter os botões integrados ao cadastro do cliente economiza tempo precioso de busca e melhora a taxa de fechamento da agência.",
      },
      {
        type: "h2",
        text: "3. Notion ou Trello para Itinerários e Cronogramas",
      },
      {
        type: "p",
        text: "Para o planejamento interno do roteiro e compartilhamento com guias de turismo, ferramentas visuais como Notion e Trello oferecem flexibilidade para organizar cartões com atividades, horários de saída, pontos de encontro e contatos dos prestadores de serviço locais. Essas ferramentas garantem que toda a equipe operacional esteja alinhada.",
      },
      {
        type: "h2",
        text: "4. Google Drive para Armazenamento e Documentos",
      },
      {
        type: "p",
        text: "Contratos assinados, apólices de seguro-viagem, termos de responsabilidade e fotos de documentos precisam de um lar organizado e seguro. Centralizar esses arquivos em pastas compartilhadas no Google Drive evita a perda de informações críticas durante a viagem e facilita o acesso rápido pelos guias através do celular.",
      },
      {
        type: "h2",
        text: "5. Splitwise para Controle de Custos Rápidos e Rateio",
      },
      {
        type: "p",
        text: "Se você realiza despesas operacionais conjuntas durante o evento (como refeições da equipe, combustível ou taxas locais), o Splitwise é um aliado poderoso para registrar quem pagou o quê e calcular o rateio exato no final do passeio, evitando mal-entendidos e simplificando o acerto de contas financeiro.",
      },
      {
        type: "quote",
        text: "Conclusão: O uso de sistemas dedicados ao turismo reduz erros operacionais em até 80%, garantindo que a experiência do viajante comece com profissionalismo desde a ficha de inscrição.",
      },
    ],
  },
  {
    title: "Como Escolher o Melhor Software de Gestão para Agência de Viagens",
    slug: "melhor-software-gestao-agencia-de-viagens",
    description: "Guia completo para escolher o melhor software de gestão para sua agência de viagens, automatizar tarefas e aumentar as vendas.",
    category: "Gestão",
    readTime: "7 min de leitura",
    publishedAt: "2026-06-29",
    targetKeyword: "software de gestão para agências de viagens",
    sections: [
      {
        type: "p",
        text: "O mercado de turismo está cada vez mais competitivo e dinâmico. O gerenciamento de reservas, o atendimento ao cliente e a conciliação financeira exigem tempo e organização. Por esse motivo, escolher o melhor software de gestão para agências de viagens é um passo indispensável para garantir a escalabilidade e a eficiência do seu negócio.",
      },
      {
        type: "p",
        text: "No entanto, diante de tantas opções de ERPs no mercado, muitos proprietários de agências acabam contratando sistemas complexos que não se adaptam à rotina diária ou que focam apenas no back-office, deixando a desejar na captação de clientes. Veja a seguir o que avaliar antes de tomar sua decisão.",
      },
      {
        type: "h2",
        text: "1. Foco em Vendas e Onboarding do Passageiro",
      },
      {
        type: "p",
        text: "Muitos sistemas tradicionais focam excessivamente na parte contábil e de faturamento. Contudo, o gargalo da maioria das agências é a captação de dados do viajante e a conversão. Escolha um software que simplifique a entrada do cliente, oferecendo formulários públicos intuitivos que integram o viajante diretamente ao seu funil operacional.",
      },
      {
        type: "h2",
        text: "2. Facilidade de Uso e Interface Intuitiva",
      },
      {
        type: "p",
        text: "Se a ferramenta exigir dezenas de horas de treinamento para que sua equipe aprenda a utilizá-la, ela provavelmente será abandonada. Uma interface moderna e limpa, inspirada nas melhores práticas de design, reduz o tempo de adaptação e garante que todos usem o sistema corretamente no dia a dia.",
      },
      {
        type: "h2",
        text: "3. Controle Financeiro Especializado",
      },
      {
        type: "p",
        text: "A venda de pacotes de viagem e excursões envolve regras complexas de faturamento: parcelamentos no PIX, múltiplos cartões, cobranças recorrentes e taxas de intermediação. O software ideal deve gerenciar essas parcelas, mostrar quais pagamentos estão vencidos e atualizar o status automaticamente para evitar cobranças manuais constrangedoras.",
      },
      {
        type: "h2",
        text: "4. Mobilidade e Acesso em Nuvem",
      },
      {
        type: "p",
        text: "O turismo acontece no mundo real, não apenas atrás de uma escrivaninha de escritório. Ter um software de gestão totalmente baseado em nuvem, com ótima performance em dispositivos móveis, permite que o guia acesse a lista de passageiros e confirme pagamentos diretamente do ônibus ou aeroporto.",
      },
      {
        type: "quote",
        text: "Dica: Dê preferência a plataformas que ofereçam demonstrações gratuitas ou períodos de teste sem necessidade de cartão de crédito. Isso garante que a ferramenta de fato atende à realidade do seu dia a dia.",
      },
    ],
  },
  {
    title: "Formulários para Agência de Turismo: Como Capturar Leads Qualificados",
    slug: "formularios-agencia-de-turismo-captura-leads",
    description: "Aprenda a criar formulários eficientes para agências de turismo e capte leads qualificados para suas viagens e roteiros.",
    category: "Vendas",
    readTime: "5 min de leitura",
    publishedAt: "2026-06-28",
    targetKeyword: "captação de clientes agência de turismo",
    sections: [
      {
        type: "p",
        text: "Captar clientes é o motor de qualquer negócio de turismo. Porém, enviar mensagens soltas no WhatsApp solicitando dados de reserva gera ruídos de comunicação, perdas de dados importantes e desconfiança nos clientes. A solução profissional é utilizar formulários online organizados.",
      },
      {
        type: "p",
        text: "Criar a ficha de inscrição perfeita não consiste apenas em fazer perguntas. O formulário é o primeiro ponto de contato oficial entre o viajante e a agência. Ele deve ser otimizado para coletar os dados necessários de forma simples, sem causar desistência.",
      },
      {
        type: "h2",
        text: "Boas Práticas de Criação de Formulários de Captação",
      },
      {
        type: "ul",
        items: [
          "Evite excesso de campos: Pergunte apenas o estritamente necessário no início da conversa. Dados como RG, CPF e restrições alimentares podem ser coletados após o fechamento da viagem.",
          "Design Mobile-First: Mais de 80% das inscrições em viagens de grupo ocorrem por celulares. O formulário precisa carregar de forma extremamente veloz e possuir campos fáceis de tocar.",
          "Presença da sua Marca: Um formulário hospedado em plataformas genéricas passa menos credibilidade do que um formulário customizado com a logo, a paleta de cores e o domínio da sua agência.",
          "Feedback de Confirmação: Após o envio, o cliente deve receber uma mensagem de sucesso clara, explicando quais serão os próximos passos (por exemplo: 'Entraremos em contato via WhatsApp nas próximas 2 horas para enviar os dados de pagamento').",
        ],
      },
      {
        type: "p",
        text: "Com o TripKit, agências constroem esses formulários em minutos com interface drag-and-drop. Os dados dos passageiros fluem direto para a plataforma, gerando leads qualificados no pipeline da agência sem retrabalho de copiar e colar.",
      },
    ],
  },
  {
    title: "Controle Financeiro para Agências de Viagens: Guia para Evitar Inadimplência",
    slug: "controle-financeiro-agencias-de-viagens",
    description: "Evite a inadimplência com um controle financeiro robusto e eficiente na sua agência de viagens. Confira nossas dicas práticas.",
    category: "Finanças",
    readTime: "6 min de leitura",
    publishedAt: "2026-06-27",
    targetKeyword: "controle financeiro agência de viagens",
    sections: [
      {
        type: "p",
        text: "Uma operação de viagens em grupo saudável exige acompanhamento rigoroso do fluxo de caixa. Como a maior parte das vendas é realizada de forma parcelada (seja em boletos, PIX recorrentes ou cartões de crédito), qualquer atraso por parte do cliente pode comprometer o pagamento de fornecedores como hotéis e transportadoras.",
      },
      {
        type: "p",
        text: "Manter o controle financeiro de uma agência de viagens de forma manual, usando anotações ou planilhas desintegradas, expõe a empresa a esquecimentos de cobranças e prejuízos reais. Abaixo, listamos táticas práticas para blindar a sua operação financeira.",
      },
      {
        type: "h2",
        text: "1. Regra Clara de Prazos de Vencimento",
      },
      {
        type: "p",
        text: "Toda viagem deve ter uma data limite clara de quitação. Por exemplo, a última parcela de uma viagem rodoviária deve vencer, no máximo, 7 dias antes do embarque. Viagens aéreas exigem prazos ainda maiores. Deixar parcelas vencerem após a data da viagem é um risco inaceitável.",
      },
      {
        type: "h2",
        text: "2. Conciliação Diária de Recebimentos",
      },
      {
        type: "p",
        text: "Estabeleça uma rotina diária para verificar os PIX e depósitos recebidos. Associar cada pagamento à parcela correspondente de cada viajante impede que cobranças indevidas sejam enviadas a quem já pagou, mantendo o bom relacionamento com o cliente.",
      },
      {
        type: "h2",
        text: "3. Centralize o Status de Cobrança por Cliente",
      },
      {
        type: "p",
        text: "Ao invés de verificar extratos bancários toda vez que for falar com um cliente, mantenha um painel financeiro centralizado que mostre o valor total contratado, o total já pago, o valor a receber e o status de cada parcela individual.",
      },
      {
        type: "quote",
        text: "O TripKit simplifica esse processo exibindo painéis financeiros claros para cada grupo de viagem. Com relatórios intuitivos de inadimplência e visualização rápida de parcelas vencidas, a agência consegue monitorar o faturamento com poucos cliques.",
      },
    ],
  },
  {
    title: "Planilha para Agência de Turismo vs. Plataforma de Gestão: Qual Escolher?",
    slug: "planilha-agencia-turismo-vs-plataforma",
    description: "Entenda as vantagens e desvantagens de usar planilhas em comparação com uma plataforma dedicada de gestão de turismo.",
    category: "Gestão",
    readTime: "5 min de leitura",
    publishedAt: "2026-06-26",
    targetKeyword: "planilhas para agências de turismo",
    sections: [
      {
        type: "p",
        text: "No início de uma agência de turismo, é natural utilizar planilhas gratuitas para gerenciar contatos e pagamentos. Contudo, conforme o negócio atrai mais viajantes, o uso de planilhas para agências de turismo começa a revelar limitações críticas que afetam diretamente o faturamento e a imagem da empresa.",
      },
      {
        type: "p",
        text: "Se você está em dúvida sobre continuar utilizando o Excel/Google Sheets ou migrar para uma plataforma de gestão dedicada, este comparativo ajudará a clarear sua visão operacional.",
      },
      {
        type: "h2",
        text: "As Fragilidades das Planilhas de Turismo",
      },
      {
        type: "ul",
        items: [
          "Falta de Automação: Em uma planilha, você precisa copiar e digitar manualmente cada dado de cadastro de clientes recebido via chat.",
          "Risco de Perda de Dados: Um clique incorreto pode deletar fórmulas de cálculo de receita ou excluir informações de contato de viajantes cadastrados.",
          "Dificuldade de Acesso Mobile: Abrir planilhas grandes no celular durante uma viagem ou embarque é uma experiência lenta e frustrante para os guias.",
          "Falta de Histórico do Cliente: Descobrir em quantas viagens o passageiro João já participou ou seu histórico de pagamentos passados exige buscas cansativas em múltiplas abas.",
        ],
      },
      {
        type: "h2",
        text: "A Alternativa: Plataforma de Gestão TripKit",
      },
      {
        type: "p",
        text: "Uma plataforma dedicada elimina o trabalho operacional repetitivo. No TripKit, as inscrições feitas pelos viajantes preenchem o painel de leads e de reservas automaticamente. A conciliação de pagamentos é visual e o histórico dos viajantes fica guardado em perfis 360 graus permanentes, gerando economia de tempo operacional de até 15 horas semanais.",
      },
    ],
  },
  {
    title: "Como Criar Roteiros de Viagens Personalizados que Vendem Mais",
    slug: "como-criar-roteiros-de-viagens-personalizados",
    description: "Dicas e estratégias para criar roteiros e orçamentos de viagens altamente atrativos e personalizados que convertem curiosos em clientes.",
    category: "Vendas",
    readTime: "6 min de leitura",
    publishedAt: "2026-06-25",
    targetKeyword: "fazer orçamentos de viagens",
    sections: [
      {
        type: "p",
        text: "No mercado de turismo, a forma como você apresenta um roteiro é tão importante quanto o destino em si. Agências que focam apenas em listar hotéis e horários de voo perdem espaço para aquelas que criam roteiros de viagens personalizados e propostas visuais que despertam o desejo de viajar.",
      },
      {
        type: "p",
        text: "Montar orçamentos de viagens de forma eficiente e atrativa exige equilibrar informações operacionais com técnicas de persuasão e clareza visual. Confira nosso passo a passo para construir propostas de alto impacto.",
      },
      {
        type: "h2",
        text: "1. Conheça as Dores e Sonhos do Viajante",
      },
      {
        type: "p",
        text: "Antes de propor um roteiro, entenda as preferências do cliente: ele busca descanso ou aventura? Viaja com crianças? Tem restrições alimentares? Personalizar a proposta incluindo detalhes que resolvem essas dores específicas faz o cliente sentir que a viagem foi desenhada sob medida para ele.",
      },
      {
        type: "h2",
        text: "2. Divida a Viagem em Momentos Marcantes",
      },
      {
        type: "p",
        text: "Em vez de uma lista árida de itinerários por hora, organize a proposta destacando as experiências principais de cada dia. Use termos evocativos: em vez de '14:00 - Passeio de barco', prefira 'Passeio de barco exclusivo ao pôr do sol nas águas cristalinas'. Isso ajuda o cliente a se imaginar no local.",
      },
      {
        type: "h2",
        text: "3. Facilite o Fechamento da Reserva",
      },
      {
        type: "p",
        text: "O maior erro ao enviar um roteiro é não incluir um passo claro de ação. No final da proposta, coloque um link direto para o formulário de cadastro e reserva. Diminuir a distância entre ler o roteiro e garantir a vaga é essencial para aumentar as suas conversões.",
      },
      {
        type: "quote",
        text: "Dica de Ouro: Use formulários de captação de dados integrados para evitar que o cliente precise enviar fotos de documentos pelo chat. Coletar os dados cadastrais de forma estruturada no formulário oficial demonstra seriedade e acelera a emissão dos vouchers.",
      },
    ],
  },
  {
    title: "Gestão Operacional de Turismo: Como Escalar sua Agência de Viagens",
    slug: "gestao-operacional-turismo-escala",
    description: "Descubra como otimizar a gestão operacional de turismo da sua agência e prepare o seu negócio para crescer com segurança.",
    category: "Gestão",
    readTime: "7 min de leitura",
    publishedAt: "2026-06-24",
    targetKeyword: "gestão operacional turismo",
    sections: [
      {
        type: "p",
        text: "Muitas agências de turismo enfrentam o paradoxo do crescimento: quanto mais clientes vendem, mais desorganizada fica a operação e pior se torna o atendimento. Isso ocorre porque o crescimento não foi acompanhado de uma estruturação da gestão operacional de turismo.",
      },
      {
        type: "p",
        text: "Escalar uma agência de viagens sem perder a qualidade dos serviços exige padronizar processos, otimizar tarefas e centralizar os dados operacionais em sistemas integrados. Acompanhe os principais pilares de uma operação eficiente.",
      },
      {
        type: "h2",
        text: "Pilares para Escalar a Operação da sua Agência",
      },
      {
        type: "ul",
        items: [
          "Padronização da Ficha de Inscrição: Garanta que todas as vendas passem pelo mesmo fluxo de captura de dados. Ter um repositório central evita que informações de passageiros fiquem dispersas em blocos de anotações ou no WhatsApp da equipe.",
          "Controle Automático de Ocupação: Para viagens em grupo com vagas limitadas, ter o controle de vagas atualizado em tempo real impede o overbooking e ajuda a equipe de vendas a focar nas vagas restantes.",
          "Organização de Quartos (Rooming List): A distribuição de viajantes em quartos duplos, triplos ou de casal costuma ser uma tarefa demorada. Automatizar o agrupamento de viajantes a partir de suas respostas na ficha de inscrição economiza horas de trabalho antes do check-in no hotel.",
          "Histórico Centralizado de Clientes: Saber as preferências de viagens anteriores e os dados pessoais de passageiros recorrentes evita o incômodo de solicitar os mesmos documentos a cada nova reserva.",
        ],
      },
      {
        type: "p",
        text: "Ao adotar uma gestão integrada com o TripKit, a operação da agência roda de forma suave, permitindo que os donos foquem no fechamento de novas parcerias e na expansão do catálogo de destinos.",
      },
    ],
  },
  {
    title: "Automação para Agências de Turismo: Economize Horas de Trabalho Manual",
    slug: "automacao-agencias-de-turismo-produtividade",
    description: "Reduza o trabalho manual e aumente a eficiência da sua agência de viagens com ferramentas inteligentes de automação.",
    category: "Operações",
    readTime: "5 min de leitura",
    publishedAt: "2026-06-23",
    targetKeyword: "automação para agências de turismo",
    sections: [
      {
        type: "p",
        text: "No dia a dia de uma agência de turismo, o tempo é o recurso mais valioso. No entanto, muitos profissionais passam horas realizando tarefas puramente burocráticas: cobrando clientes inadimplentes, enviando links de pagamento manuais, digitando fichas cadastrais no Excel e atualizando status de listas de passageiros.",
      },
      {
        type: "p",
        text: "A implementação de soluções de automação para agências de turismo não serve apenas para poupar tempo. Ela elimina o erro humano e melhora a experiência final do cliente, gerando respostas mais rápidas e profissionais.",
      },
      {
        type: "h2",
        text: "Onde Implementar Automações na sua Agência",
      },
      {
        type: "p",
        text: "Existem três áreas críticas com alto retorno sobre o tempo investido através de automações operacionais:",
      },
      {
        type: "p",
        text: "1. Captação de Dados: Em vez de digitar os nomes dos clientes em planilhas após receber fotos de identidades, disponibilize um link de inscrição onde o próprio viajante preenche seus dados cadastrais. A plataforma processa e salva os dados no perfil correto instantaneamente.",
      },
      {
        type: "p",
        text: "2. Atualização de Ocupação de Grupos: Configure sua plataforma para que cada inscrição confirmada diminua automaticamente o número de vagas disponíveis do grupo, evitando reservas duplicadas ou vendas acima do limite físico do transporte.",
      },
      {
        type: "p",
        text: "3. Conciliação e Status Financeiro: Utilize ferramentas que exibam relatórios claros de faturamento e identifiquem pagamentos pendentes e vencidos sem necessidade de verificar extratos bancários repetidas vezes.",
      },
      {
        type: "quote",
        text: "Adotando o TripKit como centro da sua operação de turismo, a sua agência automatiza o fluxo de captação de clientes até a gestão financeira, poupando até 10 horas semanais por agente de viagens.",
      },
    ],
  },
  {
    title: "Ficha de Inscrição para Viagens em Grupo: O que Não Pode Faltar",
    slug: "ficha-inscricao-viagens-em-grupo-itens-essenciais",
    description: "Saiba quais dados coletar na ficha de inscrição de viajantes in grupo para garantir uma operação tranquila e segura.",
    category: "Operações",
    readTime: "6 min de leitura",
    publishedAt: "2026-06-22",
    targetKeyword: "inscrição de viajantes em grupo",
    sections: [
      {
        type: "p",
        text: "A realização de viagens em grupo e excursões rodoviárias ou aéreas exige responsabilidade jurídica e operacional. O preenchimento correto da ficha de inscrição de viajantes em grupo é a garantia de que a agência terá todas as informações necessárias para emitir passagens, contratar seguros e resolver emergências.",
      },
      {
        type: "p",
        text: "Entretanto, muitos organizadores usam fichas incompletas ou excessivamente longas que desestimulam o preenchimento. Descubra os campos indispensáveis que devem constar no seu formulário de inscrição.",
      },
      {
        type: "h2",
        text: "Dados Cadastrais Obrigatórios",
      },
      {
        type: "p",
        text: "Para a segurança física e jurídica dos viajantes e da equipe de guias, as seguintes informações pessoais devem ser obrigatoriamente coletadas na ficha de inscrição:",
      },
      {
        type: "ul",
        items: [
          "Nome Completo (sem abreviações): Necessário para emissão de passagens e contratação de seguros de viagem de acordo com os documentos oficiais do passageiro.",
          "Documento de Identidade (RG ou CPF) e Órgão Emissor: Obrigatório para a elaboração do manifesto de passageiros exigido pelos órgãos reguladores de transporte (como ANTT).",
          "Data de Nascimento: Essencial para verificação de gratuidades de crianças, tarifas especiais para idosos e correta identificação em apólices de seguro.",
          "Telefone de Contato (WhatsApp): Para envio de avisos de embarque, informativos de roteiro e comunicação rápida durante o passeio.",
        ],
      },
      {
        type: "h2",
        text: "Dados de Saúde e Contatos de Emergência",
      },
      {
        type: "p",
        text: "Não negligencie a segurança. Coletar o nome e telefone de um contato de emergência que não esteja participando da viagem, além de informações sobre restrições de saúde, alergias graves e necessidades especiais de locomoção, evita surpresas e agiliza o atendimento de socorro caso seja necessário.",
      },
      {
        type: "p",
        text: "Com o TripKit, você cria fichas de inscrição completas e profissionais que respeitam o design da sua marca, permitindo coletar todos os dados dos viajantes com facilidade, responsabilidade e total segurança da informação.",
      },
    ],
  },
  {
    title: "7 Vantagens de Ter um Formulário com a Sua Marca na Captação de Clientes",
    slug: "formulario-com-sua-marca-captacao-de-clientes",
    description: "Entenda como um formulário público com a marca da sua agência aumenta a credibilidade e otimiza a conversão de novos clientes.",
    category: "Vendas",
    readTime: "5 min de leitura",
    publishedAt: "2026-06-21",
    targetKeyword: "captação de clientes agência de turismo",
    sections: [
      {
        type: "p",
        text: "No ambiente digital atual, a confiança é o fator decisivo para que um viajante compre um pacote turístico. Quando o interessado clica em um link para preencher seus dados pessoais e de pagamento, deparar-se com formulários genéricos (como Google Forms) pode gerar desconfiança e abandono da compra.",
      },
      {
        type: "p",
        text: "Utilizar um formulário público personalizado com a marca da sua agência de viagens resolve esse problema. Conheça as 7 principais vantagens de profissionalizar a sua captação de clientes com ferramentas customizadas.",
      },
      {
        type: "h2",
        text: "Vantagens Operacionais e de Vendas",
      },
      {
        type: "ul",
        items: [
          "Aumento da Confiança: Apresentar o logotipo e as cores institucionais da agência durante o preenchimento da ficha de inscrição reduz a desconfiança do cliente no envio de dados sensíveis.",
          "Consistência de Branding: Toda a jornada do cliente, do primeiro contato ao formulário, reforça a presença e a identidade visual da sua marca no mercado de turismo.",
          "Maior Conversão de Reservas: Interfaces limpas e profissionais reduzem a desistência de viajantes, resultando em mais vagas preenchidas nos grupos.",
          "Integração de Leads em Tempo Real: Dados coletados em formulários proprietários são inseridos diretamente no seu pipeline operacional de vendas, eliminando redigitação manual.",
          "Facilidade de Compartilhamento: Links elegantes e curtos facilitam o envio rápido pelo WhatsApp e a divulgação em redes sociais da agência.",
          "Configuração de Mensagem de Sucesso: Personalizar a tela de encerramento ajuda a guiar o cliente sobre as próximas etapas de pagamento e confirmação de reserva.",
          "Controle de Encerramento Automático: Desativar o formulário ao atingir a capacidade máxima do grupo de viagem impede reservas acima do limite da condução.",
        ],
      },
      {
        type: "p",
        text: "No TripKit, você ativa formulários públicos customizados em minutos. Garanta a credibilidade necessária para reter clientes e organize as informações da sua agência de turismo de forma integrada, livre de erros operacionais e planilhas.",
      },
    ],
  },
];
