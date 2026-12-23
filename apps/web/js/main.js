import { inicializarAutenticacao, sair } from "./auth.js";
import { abrirModalRegistroRapido } from "./components/registro-rapido.js";
import { criarElemento, criarIcone, mostrarToast } from "./components/ui.js";
import {
  contarPendencias,
  iniciarMonitoramentoOffline,
  limparDadosLocais,
  sincronizarFila,
} from "./offline.js";
import { renderizarEmitir } from "./pages/emitir.js";
import { renderizarIdentificacao } from "./pages/identificacao.js";
import { renderizarInicio } from "./pages/inicio.js";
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

const ROTAS_RELATORIO = new Set([
  "/relatorio",
  "/ministerio",
  "/outras",
  "/emitir",
  "/secao/A",
  "/secao/B",
  "/secao/C",
  "/secao/D",
]);

const ROTAS_MAIS = new Set(["/identificacao"]);

function tituloDaRota(rota) {
  const mapa = {
    "/inicio": "Início",
    "/atos": "Atos Pastorais",
    "/atividades": "Atos Pastorais",
    "/doutrinacao": "Doutrinação",
    "/visitas": "Visitas",
    "/relatorio": "Relatório",
    "/identificacao": "Identificação",
    "/ministerio": "Ministério e Concílios",
    "/outras": "Outras Atividades",
    "/emitir": "Emitir Relatório",
    "/secao/A": "Seção A · Liderança",
    "/secao/B": "Seção B · Nutrição",
    "/secao/C": "Seção C · Assistência",
    "/secao/D": "Seção D · Proteção",
  };
  return mapa[rota] || "LAVRAMIN";
}

function grupoDaRota(rota) {
  if (rota === "/atos" || rota === "/atividades") return "atos";
  if (rota === "/doutrinacao") return "doutrinacao";
  if (rota === "/visitas") return "visitas";
  return null;
}

function criarIndicadorStatus(estado) {
  const { apiStatus, online, pendentesSync, sincronizando } = estado;

  if (sincronizando) {
    return criarElemento("span", {
      className: "status-banner conectando",
      "data-status-api": "sincronizando",
      textContent: "Sincronizando...",
    });
  }

  if (!online) {
    const sufixo = pendentesSync > 0 ? ` · ${pendentesSync} pendente${pendentesSync > 1 ? "s" : ""}` : "";
    return criarElemento("span", {
      className: "status-banner erro",
      "data-status-api": "offline",
      textContent: `Offline${sufixo}`,
    });
  }

  if (pendentesSync > 0) {
    return criarElemento("button", {
      type: "button",
      className: "status-banner conectando",
      "data-status-api": "pendentes",
      style: "border: 0; cursor: pointer;",
      textContent: `${pendentesSync} pendente${pendentesSync > 1 ? "s" : ""} de envio`,
      onClick: async () => {
        const res = await sincronizarFila({ silencioso: true });
        if (res.enviados > 0) {
          mostrarToast(`${res.enviados} registro(s) sincronizado(s).`);
          const mainEl = document.getElementById("conteudo-principal");
          if (mainEl) renderizarConteudo(mainEl, obterRotaAtual());
        }
      },
    });
  }

  if (apiStatus === "conectando") {
    return criarElemento("span", {
      className: "status-banner conectando",
      "data-status-api": "conectando",
      textContent: "Conectando...",
    });
  }

  if (apiStatus === "erro") {
    return criarElemento("span", {
      className: "status-banner erro",
      "data-status-api": "erro",
      textContent: "Sem conexão",
    });
  }

  return criarElemento("span", { "data-status-api": "ok", hidden: true });
}

async function acionarLogoutSeguro() {
  const pendentes = await contarPendencias();
  if (pendentes > 0) {
    const ok = window.confirm(
      `Há ${pendentes} registro(s) pendente(s) de envio neste aparelho. Se sair agora, eles serão perdidos. Deseja sair mesmo assim?`
    );
    if (!ok) return;
  }
  await limparDadosLocais();
  await sair();
  mostrarToast("Sessão encerrada.");
  navegarPara("/login");
}

function abrirMenuMaisMobile() {
  const anterior = document.getElementById("sheet-menu-mais");
  if (anterior) anterior.remove();

  const overlay = criarElemento("div", {
    id: "sheet-menu-mais",
    className: "modal-overlay",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Mais opções",
  });

  const fechar = () => overlay.remove();
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) fechar();
  });

  const painel = criarElemento("div", { className: "modal-painel" }, [
    criarElemento("div", { className: "sheet-alca", "aria-hidden": "true" }),
    criarElemento("div", { className: "modal-cabecalho" }, [
      criarElemento("h2", { textContent: "Mais opções" }),
      criarElemento(
        "button",
        { type: "button", className: "btn-icone", "aria-label": "Fechar", onClick: fechar },
        [criarIcone("close")]
      ),
    ]),
    criarElemento("nav", { className: "sheet-menu" }, [
      criarElemento(
        "a",
        { href: "#/identificacao", className: "sheet-menu-item", onClick: fechar },
        [criarIcone("user"), "Identificação e Campo"]
      ),
      criarElemento(
        "a",
        { href: "#/emitir", className: "sheet-menu-item", onClick: fechar },
        [criarIcone("file"), "Emitir Relatório (PDF)"]
      ),
      criarElemento(
        "button",
        {
          type: "button",
          className: "sheet-menu-item perigo",
          onClick: async () => {
            fechar();
            await acionarLogoutSeguro();
          },
        },
        [criarIcone("logout"), "Sair da conta"]
      ),
    ]),
  ]);

  overlay.appendChild(painel);
  document.body.appendChild(overlay);
}

function renderizarShellAutenticado(raiz, rota) {
  const estado = obterEstado();
  raiz.replaceChildren();

  const conteudo = criarElemento("main", {
    id: "conteudo-principal",
    className: "conteudo-principal",
  });

  const recarregarPaginaAtual = () => renderizarConteudo(conteudo, obterRotaAtual());

  const navLinks = ITENS_SIDEBAR.map((item) => {
    const ativo =
      rota === item.rota ||
      (item.rota === "/relatorio" && ROTAS_RELATORIO.has(rota)) ||
      (item.rota === "/atos" && rota === "/atividades");
    return criarElemento(
      "a",
      {
        href: `#${item.rota}`,
        className: "nav-item",
        "aria-current": ativo ? "page" : undefined,
        title: item.rotulo,
      },
      [criarIcone(item.icone), criarElemento("span", { textContent: item.rotulo })]
    );
  });

  const botaoSair = criarElemento(
    "button",
    {
      type: "button",
      className: "nav-item",
      title: "Sair",
      onClick: acionarLogoutSeguro,
    },
    [criarIcone("logout"), criarElemento("span", { textContent: "Sair" })]
  );

  const sidebar = criarElemento("aside", { className: "sidebar", "aria-label": "Navegação principal" }, [
    criarElemento("div", {}, [
      criarElemento("div", { className: "sidebar-marca" }, [
        criarElemento("img", {
          src: "/assets/logo.png",
          alt: "",
          className: "sidebar-logo",
          "aria-hidden": "true",
        }),
        criarElemento("span", { className: "sidebar-marca-titulo", textContent: "LAVRAMIN" }),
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
      className: "btn-registrar-topo",
      "aria-label": "Registrar lançamento",
      onClick: () =>
        abrirModalRegistroRapido({
          grupoPadrao: grupoDaRota(obterRotaAtual()),
          aoSalvar: recarregarPaginaAtual,
        }),
    },
    [criarIcone("plus"), criarElemento("span", { className: "btn-registrar-topo-texto", textContent: "Registrar" })]
  );

  const topo = criarElemento("header", { className: "topo" }, [
    criarElemento("div", { className: "topo-esquerda" }, [
      criarElemento("span", { className: "topo-titulo", textContent: tituloDaRota(rota) }),
    ]),
    criarElemento("div", { className: "topo-direita" }, [
      criarIndicadorStatus(estado),
      criarElemento("div", { className: "seletor-ano" }, [
        criarElemento("label", { for: "seletor-ano-topo", className: "sr-only", textContent: "Ano" }),
        selectAno,
      ]),
      botaoRegistrarTopo,
    ]),
  ]);

  // Bottom Navigation Bar (Início, Atos, Doutrinação, Visitas, Relatório, Mais)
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
          "aria-current": rota === "/atos" || rota === "/atividades" ? "page" : undefined,
        },
        [criarIcone("activity"), criarElemento("span", { textContent: "Atos" })]
      ),
      criarElemento(
        "a",
        {
          href: "#/doutrinacao",
          className: "barra-inferior-item",
          "aria-current": rota === "/doutrinacao" ? "page" : undefined,
        },
        [criarIcone("book"), criarElemento("span", { textContent: "Doutrinação" })]
      ),
      criarElemento(
        "a",
        {
          href: "#/visitas",
          className: "barra-inferior-item",
          "aria-current": rota === "/visitas" ? "page" : undefined,
        },
        [criarIcone("users"), criarElemento("span", { textContent: "Visitas" })]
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
          "aria-current": ROTAS_MAIS.has(rota) ? "page" : undefined,
          onClick: abrirMenuMaisMobile,
        },
        [criarIcone("more"), criarElemento("span", { textContent: "Mais" })]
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

function atualizarStatusNoTopo(estado) {
  const indicador = document.querySelector("[data-status-api]");
  if (!indicador) return;
  const novo = criarIndicadorStatus(estado);
  indicador.replaceWith(novo);
}

async function iniciar() {
  const raiz = document.getElementById("app");
  if (!raiz) return;

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  assinarEstado((estado) => {
    atualizarStatusNoTopo(estado);
  });

  iniciarMonitoramentoOffline((res) => {
    mostrarToast(`${res.enviados} registro(s) sincronizado(s).`);
    const mainEl = document.getElementById("conteudo-principal");
    if (mainEl && obterEstado().sessao) {
      renderizarConteudo(mainEl, obterRotaAtual());
    }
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
