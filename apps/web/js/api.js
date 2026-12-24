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

export async function exportarMeusDadosBlob() {
  const token = await obterTokenAcesso();
  if (!token) {
    throw new ApiError("Sessão não encontrada. Faça login novamente.", 401, "nao_autorizado");
  }
  const resposta = await fetch(montarUrl("/api/v1/me/exportar"), {
    method: "GET",
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  if (!resposta.ok) {
    throw new ApiError("Não foi possível exportar seus dados.", resposta.status, "erro_exportacao");
  }
  return await resposta.blob();
}

export function excluirMinhaConta() {
  return requisicaoApi("/api/v1/me", { metodo: "DELETE" });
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

export function obterPendencias(ano) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}/pendencias`);
}

export function finalizarRelatorio(ano) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}/finalizar`, {
    metodo: "POST",
  });
}

export function reabrirRelatorio(ano) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}/reabrir`, {
    metodo: "POST",
  });
}

export function listarEmissoes(ano) {
  return requisicaoApi(`/api/v1/relatorios/${encodeURIComponent(ano)}/emissoes`);
}

export async function obterPdfRelatorioBlob(ano, { versao = null, inline = false } = {}) {
  const token = await obterTokenAcesso();
  if (!token) {
    throw new ApiError("Sessão não encontrada. Faça login novamente.", 401, "nao_autorizado");
  }

  const params = new URLSearchParams();
  if (versao) params.set("versao", String(versao));
  if (inline) params.set("inline", "true");
  const qs = params.toString();

  atualizarEstado({ apiStatus: "conectando" });
  try {
    const resposta = await fetch(
      montarUrl(`/api/v1/relatorios/${encodeURIComponent(ano)}/pdf${qs ? `?${qs}` : ""}`),
      {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/pdf" },
      }
    );

    if (!resposta.ok) {
      let mensagem = "Não foi possível gerar o PDF.";
      try {
        const erroJson = await resposta.json();
        if (erroJson?.erro) mensagem = erroJson.erro;
      } catch {
        // mantém mensagem padrão
      }
      atualizarEstado({ apiStatus: resposta.status >= 500 ? "erro" : "conectado" });
      throw new ApiError(mensagem, resposta.status, "erro_pdf");
    }

    atualizarEstado({ apiStatus: "conectado" });
    return await resposta.blob();
  } catch (erro) {
    if (erro instanceof ApiError) throw erro;
    atualizarEstado({ apiStatus: "erro" });
    throw new ApiError("Não foi possível conectar ao servidor para gerar o PDF.", 0, "sem_conexao");
  }
}
