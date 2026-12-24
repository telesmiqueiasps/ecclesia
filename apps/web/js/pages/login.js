import {
  autenticacaoConfigurada,
  definirNovaSenha,
  entrarComEmailSenha,
  solicitarRecuperacaoSenha,
} from "../auth.js";
import { criarElemento, criarIcone } from "../components/ui.js";
import { navegarPara } from "../router.js";
import { obterEstado } from "../store.js";

const NOME_SISTEMA = "Sistema de Informações do Ministro Presbiteriano";
const VERSICULO =
  "“Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência.” — Jeremias 3.15";

function criarCampoSenha({ id, rotulo, autocomplete, minlength = null, valorInicial = "" }) {
  let visivel = false;

  const input = criarElemento("input", {
    id,
    type: "password",
    autocomplete,
    required: true,
    minlength: minlength ? String(minlength) : undefined,
    value: valorInicial,
  });

  const botaoToggle = criarElemento(
    "button",
    {
      type: "button",
      className: "btn-toggle-senha",
      "aria-label": "Mostrar senha",
      "aria-pressed": "false",
      onClick: () => {
        visivel = !visivel;
        input.type = visivel ? "text" : "password";
        botaoToggle.setAttribute("aria-label", visivel ? "Ocultar senha" : "Mostrar senha");
        botaoToggle.setAttribute("aria-pressed", visivel ? "true" : "false");
        botaoToggle.replaceChildren(criarIcone(visivel ? "eyeOff" : "eye"));
      },
    },
    [criarIcone("eye")]
  );

  const grupo = criarElemento("div", { className: "campo" }, [
    criarElemento("label", { for: id, textContent: rotulo }),
    criarElemento("div", { className: "campo-senha-wrap" }, [input, botaoToggle]),
  ]);

  return { grupo, input };
}

export function renderizarLogin(container) {
  const estado = obterEstado();
  let modo = estado.modoRecuperacaoSenha ? "nova-senha" : "entrar"; // 'entrar' | 'recuperar' | 'nova-senha'
  let mensagemErro = "";
  let mensagemSucesso = "";
  let carregando = false;
  let emailDigitado = "";

  function desenhar() {
    container.replaceChildren();
    const configurada = autenticacaoConfigurada();

    // Coluna esquerda (desktop >= 1024px): verde-escuro + logo negativa grande + versículo
    const painelMarca = criarElemento("aside", { className: "login-painel-marca", "aria-label": "SIMPresb" }, [
      criarElemento("img", {
        src: "/assets/marca/logo-vertical-negativo.svg",
        alt: "SIMPresb",
        className: "login-logo-negativa",
      }),
      criarElemento("p", { className: "login-marca-descricao", textContent: NOME_SISTEMA }),
      criarElemento("blockquote", { className: "login-versiculo", textContent: VERSICULO }),
    ]);

    // Cabeçalho da coluna do formulário
    const tituloModo =
      modo === "recuperar"
        ? "Recuperar senha"
        : modo === "nova-senha"
          ? "Definir nova senha"
          : "Entrar";

    const subtituloModo =
      modo === "recuperar"
        ? "Informe seu e-mail cadastrado para receber o link de redefinição."
        : modo === "nova-senha"
          ? "Escolha uma nova senha para continuar acessando sua conta."
          : "Acesse seu acompanhamento anual com seu e-mail e senha.";

    const cabecalho = criarElemento("div", { className: "login-cabecalho" }, [
      criarElemento("img", {
        src: "/assets/marca/logo-vertical.svg",
        alt: "SIMPresb",
        className: "login-logo-mobile",
      }),
      criarElemento("p", {
        className: "login-nome-sistema login-nome-sistema-mobile",
        textContent: NOME_SISTEMA,
      }),
      criarElemento("h1", { className: "login-titulo-modo", textContent: tituloModo }),
      criarElemento("p", { className: "login-subtitulo", textContent: subtituloModo }),
    ]);

    const formulario = criarElemento("form", { className: "login-form", novalidate: true });

    if (modo === "nova-senha") {
      const campoNova = criarCampoSenha({
        id: "login-nova-senha",
        rotulo: "Nova senha",
        autocomplete: "new-password",
        minlength: 8,
      });
      const campoConfirmar = criarCampoSenha({
        id: "login-confirmar-senha",
        rotulo: "Confirmar nova senha",
        autocomplete: "new-password",
        minlength: 8,
      });

      formulario.append(
        campoNova.grupo,
        campoConfirmar.grupo,
        criarElemento("div", { className: "login-acoes" }, [
          criarElemento("button", {
            type: "submit",
            className: "btn btn-primario",
            disabled: carregando || !configurada,
            textContent: carregando ? "Salvando..." : "Salvar nova senha",
          }),
        ])
      );

      formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        mensagemErro = "";
        mensagemSucesso = "";
        const senha = campoNova.input.value;
        const confirmacao = campoConfirmar.input.value;
        if (senha.length < 8) {
          mensagemErro = "A senha deve ter pelo menos 8 caracteres.";
          desenhar();
          return;
        }
        if (senha !== confirmacao) {
          mensagemErro = "As senhas não conferem.";
          desenhar();
          return;
        }

        carregando = true;
        desenhar();
        try {
          await definirNovaSenha(senha);
          mensagemSucesso = "Senha atualizada com sucesso.";
          navegarPara("/inicio");
        } catch (erro) {
          mensagemErro = erro.message;
        } finally {
          carregando = false;
          desenhar();
        }
      });
    } else if (modo === "recuperar") {
      const inputEmail = criarElemento("input", {
        id: "recuperar-email",
        type: "email",
        autocomplete: "email",
        required: true,
        value: emailDigitado,
        placeholder: "pastor@exemplo.org.br",
      });
      inputEmail.addEventListener("input", () => {
        emailDigitado = inputEmail.value;
      });

      formulario.append(
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "recuperar-email", textContent: "E-mail" }),
          inputEmail,
        ]),
        criarElemento("div", { className: "login-acoes" }, [
          criarElemento("button", {
            type: "submit",
            className: "btn btn-primario",
            disabled: carregando || !configurada,
            textContent: carregando ? "Enviando..." : "Enviar link de recuperação",
          }),
          criarElemento("button", {
            type: "button",
            className: "btn btn-texto",
            textContent: "Voltar para o login",
            onClick: () => {
              modo = "entrar";
              mensagemErro = "";
              mensagemSucesso = "";
              desenhar();
            },
          }),
        ])
      );

      formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        mensagemErro = "";
        mensagemSucesso = "";
        const email = inputEmail.value.trim();
        if (!email) {
          mensagemErro = "Informe seu e-mail.";
          desenhar();
          return;
        }
        carregando = true;
        desenhar();
        try {
          await solicitarRecuperacaoSenha(email);
          mensagemSucesso = "Se o e-mail estiver cadastrado, enviaremos o link para redefinir sua senha.";
        } catch (erro) {
          mensagemErro = erro.message;
        } finally {
          carregando = false;
          desenhar();
        }
      });
    } else {
      const inputEmail = criarElemento("input", {
        id: "login-email",
        type: "email",
        autocomplete: "email",
        required: true,
        value: emailDigitado,
        placeholder: "pastor@exemplo.org.br",
      });
      inputEmail.addEventListener("input", () => {
        emailDigitado = inputEmail.value;
      });

      const campoSenha = criarCampoSenha({
        id: "login-senha",
        rotulo: "Senha",
        autocomplete: "current-password",
      });

      formulario.append(
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "login-email", textContent: "E-mail" }),
          inputEmail,
        ]),
        campoSenha.grupo,
        criarElemento("div", { className: "login-acoes" }, [
          criarElemento("button", {
            type: "submit",
            className: "btn btn-primario",
            disabled: carregando || !configurada,
            textContent: carregando ? "Entrando..." : "Entrar",
          }),
          criarElemento("button", {
            type: "button",
            className: "btn btn-texto",
            textContent: "Esqueci minha senha",
            onClick: () => {
              modo = "recuperar";
              mensagemErro = "";
              mensagemSucesso = "";
              desenhar();
            },
          }),
        ])
      );

      formulario.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        mensagemErro = "";
        mensagemSucesso = "";
        const email = inputEmail.value.trim();
        const senha = campoSenha.input.value;
        if (!email || !senha) {
          mensagemErro = "Preencha o e-mail e a senha.";
          desenhar();
          return;
        }
        carregando = true;
        desenhar();
        try {
          await entrarComEmailSenha(email, senha);
          navegarPara("/inicio");
        } catch (erro) {
          mensagemErro = erro.message;
        } finally {
          carregando = false;
          desenhar();
        }
      });
    }

    // Avisos e erros claros abaixo do formulário
    const mensagensAbaixo = [];
    if (!configurada) {
      mensagensAbaixo.push(
        criarElemento("div", {
          className: "alerta alerta-info",
          role: "status",
          textContent:
            "Configuração pendente: defina SUPABASE_URL e SUPABASE_ANON_KEY nas variáveis do ambiente.",
        })
      );
    }
    if (mensagemErro) {
      mensagensAbaixo.push(
        criarElemento("div", {
          className: "alerta alerta-erro",
          role: "alert",
          textContent: mensagemErro,
        })
      );
    }
    if (mensagemSucesso) {
      mensagensAbaixo.push(
        criarElemento("div", {
          className: "alerta alerta-sucesso",
          role: "status",
          textContent: mensagemSucesso,
        })
      );
    }

    const conteudo = criarElemento("main", { id: "conteudo-principal", className: "login-conteudo" }, [
      cabecalho,
      formulario,
      ...mensagensAbaixo,
    ]);

    const rodape = criarElemento("footer", {
      className: "login-rodape",
      textContent: "Desenvolvido por Teles · 2026",
    });

    const colunaForm = criarElemento("div", { className: "login-coluna-form" }, [conteudo, rodape]);
    const pagina = criarElemento("div", { className: "pagina-login" }, [painelMarca, colunaForm]);
    container.appendChild(pagina);
  }

  desenhar();
}
