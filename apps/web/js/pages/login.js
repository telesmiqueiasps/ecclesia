import {
  autenticacaoConfigurada,
  definirNovaSenha,
  entrarComEmailSenha,
  solicitarRecuperacaoSenha,
} from "../auth.js";
import { criarElemento, criarIcone } from "../components/ui.js";
import { navegarPara } from "../router.js";
import { obterEstado } from "../store.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const NOME_SISTEMA = "Sistema de Informações do Ministro Presbiteriano";
const VERSICULO_TEXTO =
  "“Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência.”";
const VERSICULO_REF = "Jeremias 3.15";

function atualizarThemeColor(cor) {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", cor);
}

/** Símbolo atual em versão negativa com chama central #A8D89A para o fundo #0E2A20 no mobile. */
function criarSimboloNegativoMobile() {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 64 64");
  svg.setAttribute("class", "login-simbolo-mobile");
  svg.setAttribute("aria-hidden", "true");

  const formas = [
    [
      "path",
      {
        transform: "translate(32 44) scale(1.05 1.05)",
        fill: "#A8D89A",
        d: "M0 0C-9 -3 -11 -13 -6 -21C-3 -26 1 -29 0 -38C9 -31 13 -21 10 -12C8 -5 5 -2 0 0Z",
      },
    ],
    [
      "path",
      {
        transform: "translate(19 50) scale(-0.72 0.72)",
        fill: "#FFFFFF",
        d: "M0 0C-9 -3 -11 -13 -6 -21C-3 -26 1 -29 0 -38C9 -31 13 -21 10 -12C8 -5 5 -2 0 0Z",
      },
    ],
    [
      "path",
      {
        transform: "translate(45 50) scale(0.72 0.72)",
        fill: "#FFFFFF",
        d: "M0 0C-9 -3 -11 -13 -6 -21C-3 -26 1 -29 0 -38C9 -31 13 -21 10 -12C8 -5 5 -2 0 0Z",
      },
    ],
    [
      "path",
      {
        d: "M32 46V60M32 58C29 53 25 51 19 50M32 58C35 53 39 51 45 50",
        fill: "none",
        stroke: "#FFFFFF",
        "stroke-width": "4.5",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      },
    ],
  ];

  for (const [tag, attrs] of formas) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    svg.appendChild(el);
  }
  return svg;
}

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

  atualizarThemeColor("#0E2A20");

  // Detecta teclado virtual aberto no mobile para compactar o topo e manter o botão acessível
  let paginaRef = null;
  const alturaInicial = window.innerHeight;
  function verificarTeclado() {
    if (!paginaRef || !document.contains(paginaRef)) {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", verificarTeclado);
      }
      return;
    }
    const alturaAtual = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const tecladoAtivo = window.innerWidth < 768 && (alturaAtual <= 600 || alturaInicial - alturaAtual > 150);
    paginaRef.classList.toggle("teclado-aberto", tecladoAtivo);
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", verificarTeclado);
  }

  function criarBlocosMensagens(configurada) {
    const lista = [];
    if (!configurada) {
      lista.push(
        criarElemento("div", {
          className: "alerta alerta-info",
          role: "status",
          textContent:
            "Configuração pendente: defina SUPABASE_URL e SUPABASE_ANON_KEY nas variáveis do ambiente.",
        })
      );
    }
    if (mensagemErro) {
      lista.push(
        criarElemento("div", {
          className: "alerta alerta-erro",
          role: "alert",
          textContent: mensagemErro,
        })
      );
    }
    if (mensagemSucesso) {
      lista.push(
        criarElemento("div", {
          className: "alerta alerta-sucesso",
          role: "status",
          textContent: mensagemSucesso,
        })
      );
    }
    return lista;
  }

  function desenhar() {
    container.replaceChildren();
    const configurada = autenticacaoConfigurada();
    const mensagens = criarBlocosMensagens(configurada);

    // Topo mobile (< 768px): símbolo negativo 64px, SIMPresb 34px e subtítulo em 2 linhas
    const heroMobile = criarElemento("div", { className: "login-hero-mobile" }, [
      criarSimboloNegativoMobile(),
      criarElemento("p", { className: "login-marca-mobile-nome" }, [
        criarElemento("strong", { textContent: "SIM" }),
        "Presb",
      ]),
      criarElemento("p", { className: "login-marca-mobile-sub" }, [
        "Sistema de Informações do",
        document.createElement("br"),
        "Ministro Presbiteriano",
      ]),
    ]);

    // Coluna esquerda (desktop >= 1024px)
    const painelMarca = criarElemento("aside", { className: "login-painel-marca", "aria-label": "SIMPresb" }, [
      criarElemento("img", {
        src: "/assets/marca/logo-vertical-negativo.svg",
        alt: "SIMPresb",
        className: "login-logo-negativa",
      }),
      criarElemento("p", { className: "login-marca-descricao" }, [
        "Sistema de Informações do",
        document.createElement("br"),
        "Ministro Presbiteriano",
      ]),
      criarElemento("blockquote", { className: "login-versiculo" }, [
        VERSICULO_TEXTO,
        criarElemento("cite", { className: "login-versiculo-ref", textContent: VERSICULO_REF }),
      ]),
    ]);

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
          : "Acesse seu relatório anual.";

    const cabecalho = criarElemento("div", { className: "login-cabecalho" }, [
      criarElemento("img", {
        src: "/assets/marca/logo-vertical.svg",
        alt: "SIMPresb",
        className: "login-logo-tablet",
      }),
      criarElemento("p", {
        className: "login-nome-sistema login-nome-sistema-tablet",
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
        minlength: 6,
      });
      const campoConfirmar = criarCampoSenha({
        id: "login-confirmar-senha",
        rotulo: "Confirmar nova senha",
        autocomplete: "new-password",
        minlength: 6,
      });

      formulario.append(
        campoNova.grupo,
        campoConfirmar.grupo,
        ...mensagens,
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
        if (senha.length < 6) {
          mensagemErro = "A senha deve ter pelo menos 6 caracteres.";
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
        ...mensagens,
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

      // Ordem: E-mail, Senha (mostrar/ocultar), "Esqueci minha senha" à direita, erro acima do botão, botão Entrar
      formulario.append(
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "login-email", textContent: "E-mail" }),
          inputEmail,
        ]),
        campoSenha.grupo,
        criarElemento("div", { className: "login-link-linha" }, [
          criarElemento("button", {
            type: "button",
            className: "login-link-esqueci",
            textContent: "Esqueci minha senha",
            onClick: () => {
              modo = "recuperar";
              mensagemErro = "";
              mensagemSucesso = "";
              desenhar();
            },
          }),
        ]),
        ...mensagens,
        criarElemento("div", { className: "login-acoes" }, [
          criarElemento("button", {
            type: "submit",
            className: "btn btn-primario",
            disabled: carregando || !configurada,
            textContent: carregando ? "Entrando..." : "Entrar",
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

    const conteudo = criarElemento("main", { id: "conteudo-principal", className: "login-conteudo" }, [
      cabecalho,
      formulario,
    ]);

    const rodape = criarElemento("footer", {
      className: "login-rodape",
      textContent: "Desenvolvido por Teles · 2026",
    });

    const colunaForm = criarElemento("div", { className: "login-coluna-form" }, [conteudo, rodape]);
    const pagina = criarElemento(
      "div",
      { className: "pagina-login", "data-modo": modo },
      [heroMobile, painelMarca, colunaForm]
    );
    paginaRef = pagina;
    container.appendChild(pagina);
    verificarTeclado();
  }

  desenhar();
}
