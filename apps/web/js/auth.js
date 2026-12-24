import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { CONFIG } from "./config.js";
import { atualizarEstado } from "./store.js";

let clienteSupabase = null;

export function autenticacaoConfigurada() {
  return Boolean(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);
}

function obterCliente() {
  if (!autenticacaoConfigurada()) {
    throw new Error("Configure SUPABASE_URL e SUPABASE_ANON_KEY em apps/web/js/config.js.");
  }
  if (!clienteSupabase) {
    clienteSupabase = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return clienteSupabase;
}

export async function inicializarAutenticacao(aoMudarSessao) {
  if (!autenticacaoConfigurada()) {
    atualizarEstado({ sessao: null });
    return null;
  }

  const hashInicial = window.location.hash || "";
  const queryInicial = window.location.search || "";
  const veioDeRecuperacao =
    hashInicial.includes("type=recovery") || queryInicial.includes("type=recovery");

  const supabase = obterCliente();

  // Registra o listener ANTES de getSession() para não perder o evento PASSWORD_RECOVERY
  supabase.auth.onAuthStateChange((evento, sessao) => {
    const emRecuperacao = evento === "PASSWORD_RECOVERY";
    const atualizacao = {
      sessao: sessao || null,
    };
    if (emRecuperacao) {
      atualizacao.modoRecuperacaoSenha = true;
    } else if (evento === "SIGNED_OUT") {
      atualizacao.modoRecuperacaoSenha = false;
      atualizacao.pastor = null;
    }
    atualizarEstado(atualizacao);
    if (aoMudarSessao) {
      aoMudarSessao(evento, sessao || null);
    }
  });

  const { data } = await supabase.auth.getSession();
  atualizarEstado({
    sessao: data.session || null,
    ...(veioDeRecuperacao ? { modoRecuperacaoSenha: true } : {}),
  });

  return data.session || null;
}

export async function entrarComEmailSenha(email, senha) {
  const supabase = obterCliente();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) {
    const codigo = error.code || "";
    const msg = (error.message || "").toLowerCase();
    if (codigo === "email_not_confirmed" || msg.includes("email not confirmed")) {
      throw new Error("E-mail ainda não confirmado. Ative a confirmação do usuário no Supabase.");
    }
    if (codigo === "email_provider_disabled" || msg.includes("provider is not enabled")) {
      throw new Error("Login por e-mail está desativado nas configurações do Supabase.");
    }
    throw new Error("E-mail ou senha inválidos.");
  }
  atualizarEstado({ sessao: data.session, modoRecuperacaoSenha: false });
  return data.session;
}

export async function solicitarRecuperacaoSenha(email) {
  const supabase = obterCliente();
  // Sem #/login no redirectTo para evitar hash duplo (#/login#access_token=...)
  const redirectTo = `${window.location.origin}/`;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) {
    if (error.status === 429 || error.code === "over_email_send_rate_limit") {
      throw new Error("Limite temporário de envio de e-mails atingido. Aguarde alguns minutos e tente novamente.");
    }
    throw new Error("Não foi possível enviar o e-mail de recuperação. Tente novamente.");
  }
}

export async function definirNovaSenha(novaSenha) {
  const supabase = obterCliente();
  const { error } = await supabase.auth.updateUser({ password: novaSenha });
  if (error) {
    throw new Error("Não foi possível atualizar a senha. Verifique os requisitos mínimos.");
  }
  atualizarEstado({ modoRecuperacaoSenha: false });
}

export async function sair() {
  if (!autenticacaoConfigurada()) return;
  const supabase = obterCliente();
  await supabase.auth.signOut();
  atualizarEstado({ sessao: null, pastor: null, modoRecuperacaoSenha: false });
}

export async function obterTokenAcesso() {
  if (!autenticacaoConfigurada()) return null;
  const supabase = obterCliente();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
}
