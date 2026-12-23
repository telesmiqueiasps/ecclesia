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
