import { inicializarAutenticacao, sair } from "./auth.js";
import { criarElemento, criarIcone, mostrarToast } from "./components/ui.js";
import { renderizarInicio } from "./pages/inicio.js";
import { renderizarLogin } from "./pages/login.js";
import { iniciarRoteador, navegarPara, obterRotaAtual } from "./router.js";
import { assinarEstado, atualizarEstado, obterAnosDisponiveis, obterEstado } from "./store.js";

const ITENS_SIDEBAR = [
  { rota: "/inicio", rotulo: "Início", icone: "home" },
  { rota: "/atividades", rotulo: "Atividades", icone: "activity" },
  { rota: "/relatorio", rotulo: "Relatório", icone: "file" },
  { rota: "/identificacao", rotulo: "Identificação", icone: "user" },
];

function criarIndicadorStatus(apiStatus) {
  let texto = "Conectado";
  let classe = "status-pill";

  if (apiStatus === "conectando") {
    texto = "Conectando...";
    classe = "status-pill conectando";
  } else if (apiStatus === "erro") {
    texto = "Sem conexão com a API";
    classe = "status-pill erro";
  } else if (apiStatus === "ocioso") {
    texto = "Pronto";
  }

  return criarElemento("span", { className: classe, "data-status-api": apiStatus, textContent: texto });
}

function renderizarEmConstrucao(container, titulo) {
  container.replaceChildren(
    criarElemento("section", { className: "cartao cartao-faixa" }, [
      criarElemento("h1", { textContent: titulo }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Esta tela será implementada nas próximas fases do plano.",
      }),
    ])
  );
}

function renderizarShellAutenticado(raiz, rota) {
  const estado = obterEstado();
  raiz.replaceChildren();

  const navLinks = ITENS_SIDEBAR.map((item) =>
    criarElemento(
      "a",
      {
        href: `#${item.rota}`,
        className: "nav-item",
        "aria-current": rota === item.rota ? "page" : undefined,
        title: item.rotulo,
      },
      [criarIcone(item.icone), criarElemento("span", { className: "nav-rotulo", textContent: item.rotulo })]
    )
  );

  const botaoSair = criarElemento(
    "button",
    {
      type: "button",
      className: "nav-item",
      title: "Sair",
      onClick: async () => {
        await sair();
        mostrarToast("Sessão encerrada.");
        navegarPara("/login");
      },
    },
    [criarIcone("logout"), criarElemento("span", { className: "nav-rotulo", textContent: "Sair" })]
  );

  const sidebar = criarElemento("aside", { className: "sidebar", "aria-label": "Navegação principal" }, [
    criarElemento("div", {}, [
      criarElemento("div", { className: "sidebar-marca" }, [
        criarIcone("book"),
        criarElemento("span", { className: "sidebar-marca-titulo", textContent: "Relatório Pastoral" }),
      ]),
      criarElemento("nav", { className: "sidebar-nav" }, navLinks),
    ]),
    botaoSair,
  ]);

  const selectAno = criarElemento(
    "select",
    {
      id: "seletor-ano-topo",
      "aria-label": "Ano do relatório",
      onChange: (evento) => {
        atualizarEstado({ anoSelecionado: Number(evento.target.value) });
        renderizarConteudo(conteudo, obterRotaAtual());
      },
    },
    obterAnosDisponiveis().map((ano) =>
      criarElemento("option", {
        value: String(ano),
        selected: ano === estado.anoSelecionado,
        textContent: String(ano),
      })
    )
  );

  const topo = criarElemento("header", { className: "topo" }, [
    criarElemento("div", { className: "topo-esquerda" }, [
      criarElemento("span", { className: "topo-titulo", textContent: "Relatório Pastoral" }),
    ]),
    criarElemento("div", { className: "topo-direita" }, [
      criarIndicadorStatus(estado.apiStatus),
      criarElemento("div", { className: "seletor-ano" }, [
        criarElemento("label", { for: "seletor-ano-topo", className: "sr-only", textContent: "Ano" }),
        selectAno,
      ]),
    ]),
  ]);

  const conteudo = criarElemento("main", {
    id: "conteudo-principal",
    className: "conteudo-principal",
  });

  const barraInferior = criarElemento(
    "nav",
    { className: "barra-inferior", "aria-label": "Navegação móvel" },
    [
      criarElemento(
        "a",
        {
          href: "#/inicio",
          className: "barra-inferior-item",
          "aria-current": rota === "/inicio" ? "page" : undefined,
        },
        [criarIcone("home"), criarElemento("span", { textContent: "Início" })]
      ),
      criarElemento(
        "a",
        {
          href: "#/atividades",
          className: "barra-inferior-item",
          "aria-current": rota === "/atividades" ? "page" : undefined,
        },
        [criarIcone("activity"), criarElemento("span", { textContent: "Atividades" })]
      ),
      criarElemento(
        "button",
        {
          type: "button",
          className: "barra-inferior-acao",
          "aria-label": "Registro rápido",
          onClick: () => mostrarToast("Registro rápido disponível na Fase 2."),
        },
        [criarIcone("plus")]
      ),
      criarElemento(
        "a",
        {
          href: "#/relatorio",
          className: "barra-inferior-item",
          "aria-current": rota === "/relatorio" ? "page" : undefined,
        },
        [criarIcone("file"), criarElemento("span", { textContent: "Relatório" })]
      ),
      criarElemento(
        "button",
        {
          type: "button",
          className: "barra-inferior-item",
          onClick: async () => {
            await sair();
            mostrarToast("Sessão encerrada.");
            navegarPara("/login");
          },
        },
        [criarIcone("more"), criarElemento("span", { textContent: "Sair" })]
      ),
    ]
  );

  const shellCorpo = criarElemento("div", { className: "shell-corpo" }, [topo, conteudo]);
  const shell = criarElemento("div", { className: "shell" }, [sidebar, shellCorpo, barraInferior]);

  raiz.appendChild(shell);
  renderizarConteudo(conteudo, rota);
}

function renderizarConteudo(container, rota) {
  if (rota === "/inicio" || rota === "/") {
    renderizarInicio(container);
  } else if (rota === "/atividades") {
    renderizarEmConstrucao(container, "Atividades");
  } else if (rota === "/relatorio") {
    renderizarEmConstrucao(container, "Relatório");
  } else if (rota === "/identificacao") {
    renderizarEmConstrucao(container, "Identificação e Campo");
  } else {
    renderizarInicio(container);
  }
}

function atualizarStatusNoTopo(apiStatus) {
  const indicador = document.querySelector("[data-status-api]");
  if (!indicador) return;
  const novo = criarIndicadorStatus(apiStatus);
  indicador.replaceWith(novo);
}

async function iniciar() {
  const raiz = document.getElementById("app");
  if (!raiz) return;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  assinarEstado((estado) => {
    atualizarStatusNoTopo(estado.apiStatus);
  });

  const renderizarRota = (rota) => {
    const { sessao, modoRecuperacaoSenha } = obterEstado();
    if (!sessao || modoRecuperacaoSenha) {
      if (rota !== "/login") {
        navegarPara("/login");
        return;
      }
      renderizarLogin(raiz);
      return;
    }

    if (rota === "/login" || rota === "/") {
      navegarPara("/inicio");
      return;
    }

    renderizarShellAutenticado(raiz, rota);
  };

  await inicializarAutenticacao(() => {
    renderizarRota(obterRotaAtual());
  });

  iniciarRoteador(renderizarRota);
}

iniciar();
