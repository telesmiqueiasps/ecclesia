import { inicializarAutenticacao, sair } from "./auth.js";
import { abrirModalRegistroRapido } from "./components/registro-rapido.js";
import { criarElemento, criarIcone, mostrarToast } from "./components/ui.js";
import { renderizarEmitir } from "./pages/emitir.js";
import { renderizarInicio } from "./pages/inicio.js";
import { renderizarIdentificacao } from "./pages/identificacao.js";
import { renderizarLogin } from "./pages/login.js";
import { renderizarMinisterio } from "./pages/ministerio.js";
import { renderizarOutras } from "./pages/outras.js";
import { renderizarQuantitativos } from "./pages/quantitativos.js";
import { renderizarRelatorioHub } from "./pages/relatorio.js";
import { renderizarSecaoAvaliacao } from "./pages/secao.js";
import { iniciarRoteador, navegarPara, obterRotaAtual } from "./router.js";
import { assinarEstado, atualizarEstado, obterAnosDisponiveis, obterEstado } from "./store.js";

const ITENS_SIDEBAR = [
  { rota: "/inicio", rotulo: "Início", icone: "home" },
  { rota: "/atos", rotulo: "Atos Pastorais", icone: "activity" },
  { rota: "/doutrinacao", rotulo: "Doutrinação", icone: "book" },
  { rota: "/visitas", rotulo: "Visitas", icone: "users" },
  { rota: "/relatorio", rotulo: "Relatório", icone: "file" },
  { rota: "/identificacao", rotulo: "Identificação", icone: "user" },
];

const ROTAS_ATIVIDADES = new Set(["/atividades", "/atos", "/doutrinacao", "/visitas"]);
const ROTAS_RELATORIO = new Set(["/relatorio", "/ministerio", "/outras", "/emitir", "/secao/A", "/secao/B", "/secao/C", "/secao/D"]);

function grupoDaRota(rota) {
  if (rota === "/atos" || rota === "/atividades") return "atos";
  if (rota === "/doutrinacao") return "doutrinacao";
  if (rota === "/visitas") return "visitas";
  return null;
}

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

  const conteudo = criarElemento("main", {
    id: "conteudo-principal",
    className: "conteudo-principal",
  });

  const recarregarPaginaAtual = () => renderizarConteudo(conteudo, obterRotaAtual());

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
        recarregarPaginaAtual();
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

  const botaoRegistrarTopo = criarElemento(
    "button",
    {
      type: "button",
      className: "btn btn-primario btn-registrar-topo",
      onClick: () =>
        abrirModalRegistroRapido({
          grupoPadrao: grupoDaRota(obterRotaAtual()),
          aoSalvar: recarregarPaginaAtual,
        }),
    },
    [criarIcone("plus"), "Registrar"]
  );

  const topo = criarElemento("header", { className: "topo" }, [
    criarElemento("div", { className: "topo-esquerda" }, [
      criarElemento("span", { className: "topo-titulo", textContent: "Relatório Pastoral" }),
    ]),
    criarElemento("div", { className: "topo-direita" }, [
      botaoRegistrarTopo,
      criarIndicadorStatus(estado.apiStatus),
      criarElemento("div", { className: "seletor-ano" }, [
        criarElemento("label", { for: "seletor-ano-topo", className: "sr-only", textContent: "Ano" }),
        selectAno,
      ]),
    ]),
  ]);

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
          href: "#/atos",
          className: "barra-inferior-item",
          "aria-current": ROTAS_ATIVIDADES.has(rota) ? "page" : undefined,
        },
        [criarIcone("activity"), criarElemento("span", { textContent: "Atividades" })]
      ),
      criarElemento(
        "button",
        {
          type: "button",
          className: "barra-inferior-acao",
          "aria-label": "Registro rápido",
          onClick: () =>
            abrirModalRegistroRapido({
              grupoPadrao: grupoDaRota(obterRotaAtual()),
              aoSalvar: recarregarPaginaAtual,
            }),
        },
        [criarIcone("plus")]
      ),
      criarElemento(
        "a",
        {
          href: "#/relatorio",
          className: "barra-inferior-item",
          "aria-current": ROTAS_RELATORIO.has(rota) ? "page" : undefined,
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
  } else if (rota === "/atos" || rota === "/atividades") {
    renderizarQuantitativos(container, "atos");
  } else if (rota === "/doutrinacao") {
    renderizarQuantitativos(container, "doutrinacao");
  } else if (rota === "/visitas") {
    renderizarQuantitativos(container, "visitas");
  } else if (rota === "/relatorio") {
    renderizarRelatorioHub(container);
  } else if (rota === "/identificacao") {
    renderizarIdentificacao(container);
  } else if (rota === "/ministerio") {
    renderizarMinisterio(container);
  } else if (rota === "/outras") {
    renderizarOutras(container);
  } else if (rota === "/emitir") {
    renderizarEmitir(container);
  } else if (rota.startsWith("/secao/")) {
    const letra = rota.replace("/secao/", "").toUpperCase();
    renderizarSecaoAvaliacao(container, letra);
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
