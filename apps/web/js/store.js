const anoAtual = new Date().getFullYear();

const estado = {
  sessao: null,
  pastor: null,
  anoSelecionado: anoAtual,
  apiStatus: "ocioso", // 'ocioso' | 'conectando' | 'conectado' | 'erro'
  modoRecuperacaoSenha: false,
};

const ouvintes = new Set();

export function obterEstado() {
  return { ...estado };
}

export function atualizarEstado(parcial) {
  Object.assign(estado, parcial);
  for (const ouvinte of ouvintes) {
    ouvinte(obterEstado());
  }
}

export function assinarEstado(ouvinte) {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

export function obterAnosDisponiveis() {
  return [anoAtual, anoAtual - 1, anoAtual - 2];
}
