import {
  autenticacaoConfigurada,
  definirNovaSenha,
  entrarComEmailSenha,
  solicitarRecuperacaoSenha,
} from "../auth.js";
import { criarElemento, criarIcone } from "../components/ui.js";
import { navegarPara } from "../router.js";
import { obterEstado } from "../store.js";

export function renderizarLogin(container) {
  const estado = obterEstado();
  let modo = estado.modoRecuperacaoSenha ? "nova-senha" : "entrar"; // 'entrar' | 'recuperar' | 'nova-senha'
  let mensagemErro = "";
  let mensagemSucesso = "";
  let carregando = false;

  function desenhar() {
    container.replaceChildren();

    const configurada = autenticacaoConfigurada();
    const tituloTexto =
      modo === "recuperar"
        ? "Recuperar senha"
        : modo === "nova-senha"
          ? "Definir nova senha"
          : "Relatório Pastoral";

    const subtituloTexto =
      modo === "recuperar"
        ? "Informe seu e-mail cadastrado para receber o link de redefinição."
        : modo === "nova-senha"
          ? "Escolha uma nova senha para continuar acessando seu relatório."
          : "Acesso exclusivo para ministros convidados. Entre com seu e-mail e senha.";

    const cabecalho = criarElemento("div", { className: "login-cabecalho" }, [
      criarElemento("div", { className: "login-emblema", "aria-hidden": "true" }, [criarIcone("book")]),
      criarElemento("h1", { textContent: tituloTexto }),
      criarElemento("p", { className: "login-subtitulo", textContent: subtituloTexto }),
    ]);

    const alertas = [];
    if (!configurada) {
      alertas.push(
        criarElemento("div", {
          className: "alerta alerta-info",
          role: "status",
          textContent:
            "Configuração pendente: defina SUPABASE_URL e SUPABASE_ANON_KEY em apps/web/js/config.js (ou nas variáveis do Netlify).",
        })
      );
    }
    if (mensagemErro) {
      alertas.push(
        criarElemento("div", {
          className: "alerta alerta-erro",
          role: "alert",
          textContent: mensagemErro,
        })
      );
    }
    if (mensagemSucesso) {
      alertas.push(
        criarElemento("div", {
          className: "alerta alerta-sucesso",
          role: "status",
          textContent: mensagemSucesso,
        })
      );
    }

    const formulario = criarElemento("form", { className: "login-form", novalidate: true });

    if (modo === "nova-senha") {
      const inputNovaSenha = criarElemento("input", {
        id: "login-nova-senha",
        type: "password",
        autocomplete: "new-password",
        required: true,
        minlength: "8",
      });
      const inputConfirmar = criarElemento("input", {
        id: "login-confirmar-senha",
        type: "password",
        autocomplete: "new-password",
        required: true,
        minlength: "8",
      });

      formulario.append(
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "login-nova-senha", textContent: "Nova senha" }),
          inputNovaSenha,
        ]),
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "login-confirmar-senha", textContent: "Confirmar nova senha" }),
          inputConfirmar,
        ]),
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
        const senha = inputNovaSenha.value;
        const confirmacao = inputConfirmar.value;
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
        placeholder: "pastor@exemplo.org.br",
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
          mensagemSucesso = "Se o e-mail estiver cadastrado, enviaremos instruções de recuperação.";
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
        placeholder: "pastor@exemplo.org.br",
      });
      const inputSenha = criarElemento("input", {
        id: "login-senha",
        type: "password",
        autocomplete: "current-password",
        required: true,
      });

      formulario.append(
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "login-email", textContent: "E-mail" }),
          inputEmail,
        ]),
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "login-senha", textContent: "Senha" }),
          inputSenha,
        ]),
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
        const senha = inputSenha.value;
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

    const cartao = criarElemento("main", { id: "conteudo-principal", className: "login-cartao" }, [
      cabecalho,
      ...alertas,
      formulario,
    ]);

    const rodape = criarElemento("p", {
      className: "login-rodape",
      textContent:
        "Cada ministro acessa somente os próprios dados. Novos cadastros são liberados por convite.",
    });

    const pagina = criarElemento("div", { className: "pagina-login" }, [cartao, rodape]);
    container.appendChild(pagina);
  }

  desenhar();
}
