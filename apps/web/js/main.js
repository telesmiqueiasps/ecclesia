import { inicializarAutenticacao, sair } from "./auth.js";
import { abrirFolha } from "./components/folha.js";
import { abrirModalRegistroRapido } from "./components/registro-rapido.js";
import { criarElemento, criarIcone, mostrarToast } from "./components/ui.js";
import {
  contarPendencias,
  iniciarMonitoramentoOffline,
  limparDadosLocais,
  sincronizarFila,
} from "./offline.js";
import { renderizarConfiguracoes } from "./pages/configuracoes.js";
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
  { rota: "/configuracoes", rotulo: "Configurações", icone: "settings" },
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

const ROTAS_REGISTROS = new Set(["/registros", "/atividades", "/atos", "/doutrinacao", "/visitas"]);
const ROTAS_MAIS = new Set(["/identificacao", "/configuracoes"]);

const CHAVE_DICA_IOS = "simpresb_dica_ios_dispensada";
let promptInstalacaoAndroid = null;

function estaInstaladoPwa() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function deveMostrarDicaIos() {
  if (estaInstaladoPwa()) return false;
  const ua = window.navigator.userAgent || "";
  const ehIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
  if (!ehIos) return false;
  try {
    return window.localStorage.getItem(CHAVE_DICA_IOS) !== "1";
  } catch {
    return false;
  }
}

function criarDicaInstalarIos() {
  if (!deveMostrarDicaIos()) return null;

  const aviso = criarElemento("div", { className: "dica-instalar-ios", role: "note" }, [
    criarElemento("span", {}, [
      "Instale o app: toque em ",
      criarElemento("strong", { textContent: "Compartilhar → Adicionar à Tela de Início" }),
      ".",
    ]),
    criarElemento(
      "button",
      {
        type: "button",
        className: "btn-icone",
        "aria-label": "Dispensar dica de instalação",
        onClick: () => {
          try {
            window.localStorage.setItem(CHAVE_DICA_IOS, "1");
          } catch {
            // noop
          }
          aviso.remove();
        },
      },
      [criarIcone("close", "icone-sm")]
    ),
  ]);
  return aviso;
}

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
  return mapa[rota] || "SIMPresb";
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
    const sufixo = pendentesSync > 0 ? ` · ${pendentesSync} para enviar` : "";
    return criarElemento("span", {
      className: "status-banner erro",
      "data-status-api": "offline",
      textContent: `Sem conexão${sufixo}`,
    });
  }

  if (pendentesSync > 0) {
    return criarElemento("button", {
      type: "button",
      className: "status-banner conectando",
      "data-status-api": "pendentes",
      style: "border: 0; cursor: pointer;",
      textContent: `${pendentesSync} para enviar`,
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
  let folha = null;
  const fechar = () => {
    if (folha) folha.fechar();
  };

  const abrirRotaDaFolha = (evento, destino) => {
    evento.preventDefault();
    if (folha) folha.fecharSemVoltar();
    // Substitui o estado empilhado pela folha pela rota de destino sem disparar history.back()
    window.history.replaceState(null, "", `#${destino}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };

  const itensMenu = [
    criarElemento(
      "a",
      {
        href: "#/identificacao",
        className: "sheet-menu-item",
        onClick: (e) => abrirRotaDaFolha(e, "/identificacao"),
      },
      [criarIcone("user"), "Identificação"]
    ),
    criarElemento(
      "a",
      {
        href: "#/configuracoes",
        className: "sheet-menu-item",
        onClick: (e) => abrirRotaDaFolha(e, "/configuracoes"),
      },
      [criarIcone("settings"), "Configurações"]
    ),
  ];

  // Android / Chrome: botão "Instalar app" quando beforeinstallprompt estiver disponível
  if (promptInstalacaoAndroid && !estaInstaladoPwa()) {
    itensMenu.push(
      criarElemento(
        "button",
        {
          type: "button",
          className: "sheet-menu-item",
          onClick: async () => {
            fechar();
            const evento = promptInstalacaoAndroid;
            promptInstalacaoAndroid = null;
            if (!evento) return;
            evento.prompt();
            await evento.userChoice;
          },
        },
        [criarIcone("download"), "Instalar app"]
      )
    );
  }

  itensMenu.push(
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
      [criarIcone("logout"), "Sair"]
    )
  );

  folha = abrirFolha({
    id: "sheet-menu-mais",
    titulo: "Mais opções",
    corpo: criarElemento("nav", { className: "sheet-menu" }, itensMenu),
  });
}

function renderizarShellAutenticado(raiz, rota) {
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", "#164232");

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
          src: "/assets/marca/logo-horizontal.svg",
          alt: "SIMPresb",
          className: "sidebar-logo",
        }),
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
    [criarIcone("plus"), criarElemento("span", { textContent: "Registrar" })]
  );

  const topo = criarElemento("header", { className: "topo" }, [
    criarElemento("div", { className: "topo-interno" }, [
      criarElemento("div", { className: "topo-esquerda" }, [
        criarElemento("img", {
          src: "/assets/marca/logo-horizontal-negativo.svg",
          alt: "SIMPresb",
          className: "topo-marca-mobile",
        }),
        criarIndicadorStatus(estado),
      ]),
      criarElemento("div", { className: "topo-direita" }, [
        criarElemento("div", { className: "seletor-ano" }, [
          criarElemento("label", { for: "seletor-ano-topo", className: "sr-only", textContent: "Ano" }),
          selectAno,
        ]),
        botaoRegistrarTopo,
      ]),
    ]),
  ]);

  // Barra inferior fixa (< 768px): Início · Registros · [+] · Relatório · Mais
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
          "aria-current": ROTAS_REGISTROS.has(rota) ? "page" : undefined,
        },
        [criarIcone("activity"), criarElemento("span", { textContent: "Registros" })]
      ),
      criarElemento(
        "button",
        {
          type: "button",
          className: "barra-inferior-acao",
          "aria-label": "Registrar lançamento",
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
          "aria-current": ROTAS_MAIS.has(rota) ? "page" : undefined,
          onClick: abrirMenuMaisMobile,
        },
        [criarIcone("more"), criarElemento("span", { textContent: "Mais" })]
      ),
    ]
  );

  const dicaIos = criarDicaInstalarIos();
  const shellCorpo = criarElemento("div", { className: "shell-corpo" }, [
    topo,
    dicaIos ? criarElemento("div", { style: "padding: 12px 16px 0 16px; max-width: var(--largura-conteudo-max); width: 100%; margin: 0 auto;" }, [dicaIos]) : null,
    conteudo,
  ]);
  const shell = criarElemento("div", { className: "shell" }, [sidebar, shellCorpo, barraInferior]);

  raiz.appendChild(shell);
  renderizarConteudo(conteudo, rota);
}

function renderizarConteudo(container, rota) {
  if (rota === "/inicio" || rota === "/") {
    renderizarInicio(container);
  } else if (rota === "/atos" || rota === "/atividades" || rota === "/registros") {
    renderizarQuantitativos(container, "atos");
  } else if (rota === "/doutrinacao") {
    renderizarQuantitativos(container, "doutrinacao");
  } else if (rota === "/visitas") {
    renderizarQuantitativos(container, "visitas");
  } else if (rota === "/relatorio") {
    renderizarRelatorioHub(container);
  } else if (rota === "/identificacao") {
    renderizarIdentificacao(container);
  } else if (rota === "/configuracoes") {
    renderizarConfiguracoes(container);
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
    const jaControlado = Boolean(navigator.serviceWorker.controller);
    let recarregandoSw = false;

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!jaControlado || recarregandoSw) return;
      recarregandoSw = true;
      window.location.reload();
    });

    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((reg) => {
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible" && navigator.onLine) {
            reg.update().catch(() => {});
          }
        });
      })
      .catch(() => {});
  }

  window.addEventListener("beforeinstallprompt", (evento) => {
    evento.preventDefault();
    promptInstalacaoAndroid = evento;
  });

  window.addEventListener("appinstalled", () => {
    promptInstalacaoAndroid = null;
    mostrarToast("SIMPresb instalado.");
  });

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
