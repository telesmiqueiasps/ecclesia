// Fonte única de verdade no front-end para os enunciados oficiais da Seção 5 do PLANO.md.

export const ABERTURA_PARTE_III = Object.freeze({
  titulo: "Instrumento de Desenvolvimento Continuado do Pastor e seu Ministério",
  epigrafe:
    "Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência. Jeremias 3.15",
  apresentacao:
    "Nas seções abaixo, o ministro presbiteriano será encorajado a pensar sua vida e ministério, avaliando o ano findo e planejando o futuro, ao mesmo tempo em que informa alguns dados quantitativos essenciais.",
});

export const OPCOES_ESCALA_RESULTADO = Object.freeze([
  { valor: "aquem", rotulo: "Aquém do esperado" },
  { valor: "razoaveis", rotulo: "Razoáveis" },
  { valor: "muito_bons", rotulo: "Muito bons" },
]);

export const ENUNCIADO_P3 = "Os resultados obtidos foram:";

export const CAMPOS_SIM_NAO_IDENTIFICACAO = Object.freeze([
  { chave: "aposentadoria_oficial", rotulo: "Aposentadoria Oficial" },
  { chave: "aposentadoria_privada", rotulo: "Aposentadoria Privada" },
  { chave: "plano_saude", rotulo: "Plano de Saúde" },
  {
    chave: "contribui_inss_congruas",
    rotulo: "Contribui para o INSS sobre o valor das Côngruas",
  },
  {
    chave: "contribui_previdencia_privada",
    rotulo: "Contribui para a Previdência Privada",
  },
  {
    chave: "congruas_piso_presbiterio",
    rotulo: "Côngruas igual ou maior ao Piso do Presbitério",
  },
]);

export const SECOES_AVALIACAO = Object.freeze({
  A: {
    letra: "A",
    titulo: "Liderança Pastoral",
    epigrafe: "Guia-me pelas veredas da justiça",
    tutorial:
      "Avalie e planeje sua liderança junto à Igreja, Sociedades Internas, Ministérios, Junta Diaconal, Conselho e Concílios da IPB, de maneira a expressar o bom governo de Cristo sobre a sua Igreja.",
    perguntas: {
      p1: "1. Que desafios e carências da liderança da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
      p2: "2. Como você procurou atuar na liderança pastoral frente a esses desafios?",
      p4: "4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense em atualizar uma filosofia ministerial da igreja, treinar e envolver lideranças, aprimorar processos etc. Seja específico.).",
      p5: "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma liderança mais efetiva? (Pense em aprimorar dons e habilidades ou superar deficiências na sua liderança. Seja específico.).",
    },
  },
  B: {
    letra: "B",
    titulo: "Nutrição Espiritual",
    epigrafe: "Ele me faz repousar em pastos verdejantes.",
    tutorial:
      "Avalie e planeje sua atuação no ensino cristocêntrico da Palavra de Deus, junto à Igreja e a outros grupos, visando promover a santidade, unidade, serviço e evangelização.",
    perguntas: {
      p1: "1. Que desafios e carências no aprendizado bíblico-cristocêntrico da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
      p2: "2. Como você procurou atuar como pastor-mestre, frente a esses desafios?",
      p4: "4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense, por exemplo, num plano de leitura bíblica anual, em uma temática de ensino para a Igreja no Púlpito, EBD e Sociedades Internas, divulgação de literatura reformada na Igreja, como promover santidade, evangelismo, discipulado etc.).",
      p5: "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal, para um ensino bíblico-reformado ainda mais consistente e influente? (Pense em sua devocional, estudo, uso do tempo, finanças, sexualidade, relacionamentos, temperamento, família, saúde, leituras, congressos, cursos etc.).",
    },
  },
  C: {
    letra: "C",
    titulo: "Assistência Pastoral",
    epigrafe: "Porque tu estás comigo",
    tutorial:
      "Avalie e planeje seu cuidado com o rebanho, em termos de visitas (enfermos, idosos, desviados), aconselhamento bíblico, intercessão etc.",
    perguntas: {
      p1: "1. Que desafios e carências na assistência da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
      p2: "2. Como você procurou atuar pessoalmente frente a esses desafios, bem como envolver todo o Conselho no cuidado pastoral? (Presbíteros são pastores: 1 Pe 5.1-4)",
      p4: "4. Que iniciativas você pode planejar para o próximo ano, visando intensificar o cuidado pastoral da Igreja? (Pense em planejar a visitação de toda a igreja com o apoio do Conselho e Junta Diaconal, em estimular o aconselhamento bíblico com você e irmãos capacitados, estimular a oração na igreja etc. Seja específico.).",
      p5: "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma assistência pastoral mais efetiva?",
    },
  },
  D: {
    letra: "D",
    titulo: "Proteção Pastoral",
    epigrafe: "Preparas-me uma mesa na presença dos meus adversários",
    tutorial:
      "Avalie e planeje ações frente aos riscos para a unidade e a pureza da Igreja, aos falsos ensinos, a apostasia espiritual etc.",
    perguntas: {
      p1: "1. Que desafios e riscos para a Igreja (ou para sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?",
      p2: "2. Como você procurou atuar na proteção do rebanho, frente a essas ameaças?",
      p4: "4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense em promover a participação consciente na Ceia do Senhor, a valorização da disciplina eclesiástica, pregações, seminários, literatura apologética. Seja específico.).",
      p5: "5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma vigilância mais efetiva? (Pense em cursos, congressos, vídeos, em reforçar os fundamentos bíblicos e constitucionais da disciplina junto ao Conselho etc. Seja específico.).",
    },
  },
});

export const TEXTOS_MINISTERIO = Object.freeze({
  art37Titulo: "Ministério designado nos termos do Artigo 37 da CI/IPB",
  art37Ajuda: "Descrição das atividades.",
  conciliarTitulo: "Atuação conciliar",
  conciliarAjuda:
    "Enumerar Cargos em Comissões Executivas dos Concílios, Secretarias de Causas, Juntas, Comissões e Autarquias, no ano findo.",
});

export const TEXTOS_IV_V = Object.freeze({
  ivTitulo: "IV. Outras atividades",
  ivAjuda:
    "Mencionar realizações não previstas nos campos precedentes (atividades paraeclesiásticas, cursos, congressos, leituras mais marcantes etc.), bem como atividades seculares (ex.: advocacia, jornalismo, ensino etc.).",
  vTitulo: "V. Outras informações",
  vAjuda:
    "Mencionar qualquer informação relevante, que não tenha sido contemplada nos campos anteriores.",
});

export function calcularProgressoRelatorio(relatorio) {
  if (!relatorio) return { preenchidos: 0, total: 24, percentual: 0 };

  let preenchidos = 0;
  // 20 itens nas seções A-D (5 por seção)
  for (const letra of ["A", "B", "C", "D"]) {
    preenchidos += relatorio.avaliacoes?.[letra]?.respondidas || 0;
  }

  // +4 blocos principais: Identificação, Campo, IV (Outras atividades), Fechamento (local/data)
  const ident = relatorio.identificacao || {};
  if (ident.nome && ident.presbiterio) preenchidos += 1;

  const campo = relatorio.campo || {};
  if ((campo.igrejas?.length || 0) > 0 || (campo.congregacoes?.length || 0) > 0) preenchidos += 1;

  if (relatorio.outras_atividades?.trim() || relatorio.outras_atividades_resultado) preenchidos += 1;
  if (relatorio.local?.trim() && relatorio.data_assinatura) preenchidos += 1;

  const total = 24;
  return {
    preenchidos,
    total,
    percentual: Math.round((preenchidos / total) * 100),
  };
}
