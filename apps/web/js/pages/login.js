import { autenticacaoConfigurada, entrarComEmailSenha } from "../auth.js";
import { criarElemento } from "../components/ui.js";
import { navegarPara } from "../router.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function criarFundoAnimadoSvg() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "login-fundo-svg");
  svg.setAttribute("viewBox", "0 0 1440 900");
  svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  svg.setAttribute("aria-hidden", "true");

  const curvas = [
    ["login-onda login-onda-1", "M-120 680 C 260 560, 560 760, 960 640 C 1220 560, 1380 620, 1560 590"],
    ["login-onda login-onda-2", "M-120 740 C 300 620, 620 820, 1020 700 C 1260 630, 1400 680, 1560 650"],
    ["login-onda login-onda-3", "M-120 800 C 340 690, 680 860, 1080 760 C 1300 700, 1420 740, 1560 720"],
    ["login-onda login-onda-2", "M-120 180 C 280 260, 640 110, 1060 200 C 1280 245, 1420 190, 1560 220"],
  ];

  for (const [classe, d] of curvas) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("class", classe);
    path.setAttribute("d", d);
    svg.appendChild(path);
  }
  return svg;
}

export function renderizarLogin(container) {
  let mensagemErro = "";
  let carregando = false;

  function desenhar() {
    container.replaceChildren();

    const configurada = autenticacaoConfigurada();

    const cabecalho = criarElemento("div", { className: "login-cabecalho" }, [
      criarElemento("img", {
        src: "/assets/logo-assinatura.svg",
        alt: "SIMPresb — Sistema de Informações do Ministro Presbiteriano",
        className: "login-logo",
      }),
      criarElemento("h1", { className: "sr-only", textContent: "SIMPresb" }),
      criarElemento("p", {
        className: "login-subtitulo",
        textContent: "Entre com seu e-mail e senha para acessar seu relatório anual.",
      }),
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

    const formulario = criarElemento("form", { className: "login-form", novalidate: true }, [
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
      ]),
    ]);

    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      mensagemErro = "";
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

    const cartao = criarElemento("main", { id: "conteudo-principal", className: "login-cartao" }, [
      cabecalho,
      ...alertas,
      formulario,
    ]);

    const rodape = criarElemento("p", {
      className: "login-rodape",
      textContent: "Desenvolvido por Teles · 2026",
    });

    const pagina = criarElemento("div", { className: "pagina-login" }, [
      criarFundoAnimadoSvg(),
      cartao,
      rodape,
    ]);
    container.appendChild(pagina);
  }

  desenhar();
}
