import { CONFIG } from "./config.js";
import { obterTokenAcesso } from "./auth.js";
import { atualizarEstado } from "./store.js";

export class ApiError extends Error {
  constructor(mensagem, status, codigo = "erro_api") {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
  }
}

function montarUrl(caminho) {
  const base = (CONFIG.API_URL || "").replace(/\/+$/, "");
  const rota = caminho.startsWith("/") ? caminho : `/${caminho}`;
  return `${base}${rota}`;
}

export async function requisicaoApi(caminho, opcoes = {}) {
  const { metodo = "GET", corpo = null, autenticado = true } = opcoes;
  const headers = { Accept: "application/json" };

  if (corpo !== null) {
    headers["Content-Type"] = "application/json";
  }

  if (autenticado) {
    const token = await obterTokenAcesso();
    if (!token) {
      throw new ApiError("Sessão não encontrada. Faça login novamente.", 401, "nao_autorizado");
    }
    headers.Authorization = `Bearer ${token}`;
  }

  atualizarEstado({ apiStatus: "conectando" });

  try {
    const resposta = await fetch(montarUrl(caminho), {
      method: metodo,
      headers,
      body: corpo !== null ? JSON.stringify(corpo) : undefined,
    });

    const tipo = resposta.headers.get("content-type") || "";
    const dados = tipo.includes("application/json") ? await resposta.json() : null;

    if (!resposta.ok) {
      atualizarEstado({ apiStatus: resposta.status >= 500 ? "erro" : "conectado" });
      throw new ApiError(
        dados?.erro || "Não foi possível concluir a solicitação.",
        resposta.status,
        dados?.codigo || "erro_api"
      );
    }

    atualizarEstado({ apiStatus: "conectado" });
    return dados;
  } catch (erro) {
    if (erro instanceof ApiError) {
      throw erro;
    }
    atualizarEstado({ apiStatus: "erro" });
    throw new ApiError("Não foi possível conectar ao servidor.", 0, "sem_conexao");
  }
}

export function verificarSaudeApi() {
  return requisicaoApi("/api/v1/health", { autenticado: false });
}

export function obterPerfilPastor() {
  return requisicaoApi("/api/v1/me");
}

export function atualizarPerfilPastor(dados) {
  return requisicaoApi("/api/v1/me", { metodo: "PATCH", corpo: dados });
}

export function listarCategorias() {
  return requisicaoApi("/api/v1/categorias");
}

export function obterTotaisAno(ano) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}/totais`);
}

export function listarLancamentos(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.ano) params.set("ano", String(filtros.ano));
  if (filtros.grupo) params.set("grupo", filtros.grupo);
  if (filtros.mes) params.set("mes", String(filtros.mes));
  if (filtros.categoria_codigo) params.set("categoria_codigo", filtros.categoria_codigo);
  if (filtros.limite) params.set("limite", String(filtros.limite));
  const qs = params.toString();
  return requisicaoApi(`/api/v1/lancamentos${qs ? `?${qs}` : ""}`);
}

export function salvarLancamento(id, dados) {
  return requisicaoApi(`/api/v1/lancamentos/${encodeURIComponent(id)}`, {
    metodo: "PUT",
    corpo: dados,
  });
}

export function excluirLancamento(id) {
  return requisicaoApi(`/api/v1/lancamentos/${encodeURIComponent(id)}`, {
    metodo: "DELETE",
  });
}

export function obterRelatorio(ano) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}`);
}

export function atualizarRelatorio(ano, dados) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}`, {
    metodo: "PATCH",
    corpo: dados,
  });
}

export function salvarAvaliacao(ano, secao, dados) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}/avaliacoes/${encodeURIComponent(secao)}`, {
    metodo: "PUT",
    corpo: dados,
  });
}

export function listarAnotacoes(filtros = {}) {
  const params = new URLSearchParams();
  if (filtros.ano) params.set("ano", String(filtros.ano));
  if (filtros.secao) params.set("secao", filtros.secao);
  const qs = params.toString();
  return requisicaoApi(`/api/v1/anotacoes${qs ? `?${qs}` : ""}`);
}

export function criarAnotacao(dados) {
  return requisicaoApi("/api/v1/anotacoes", { metodo: "POST", corpo: dados });
}

export function atualizarAnotacao(id, dados) {
  return requisicaoApi(`/api/v1/anotacoes/${encodeURIComponent(id)}`, {
    metodo: "PATCH",
    corpo: dados,
  });
}

export function excluirAnotacao(id) {
  return requisicaoApi(`/api/v1/anotacoes/${encodeURIComponent(id)}`, {
    metodo: "DELETE",
  });
}
