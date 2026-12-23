const anoAtual = new Date().getFullYear();

const estado = {
  sessao: null,
  pastor: null,
  categorias: [],
  anoSelecionado: anoAtual,
  apiStatus: "ocioso", // 'ocioso' | 'conectando' | 'conectado' | 'erro'
  online: typeof navigator !== "undefined" ? navigator.onLine : true,
  pendentesSync: 0,
  sincronizando: false,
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

export function gerarUuid() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function dataPadraoParaAno(ano) {
  const agora = new Date();
  const anoHoje = agora.getFullYear();
  if (Number(ano) === anoHoje) {
    const mes = String(agora.getMonth() + 1).padStart(2, "0");
    const dia = String(agora.getDate()).padStart(2, "0");
    return `${anoHoje}-${mes}-${dia}`;
  }
  return `${ano}-12-31`;
}

export function formatarDataBr(dataIso) {
  if (!dataIso || typeof dataIso !== "string") return "";
  const partes = dataIso.split("-");
  if (partes.length !== 3) return dataIso;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}
