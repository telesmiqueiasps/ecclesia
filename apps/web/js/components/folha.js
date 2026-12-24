import { criarElemento, criarIcone } from "./ui.js";

const SELETOR_FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let contadorFolhas = 0;

/**
 * Abre folha inferior (mobile < 768px) ou diálogo centralizado (desktop >= 768px) com:
 * - Fechamento pelo botão Voltar do Android e gesto do iOS (History API)
 * - Ajuste automático ao teclado virtual (visualViewport) mantendo rodapé/Salvar visível
 * - Foco preso na folha enquanto aberta e devolvido ao elemento anterior ao fechar
 */
export function abrirFolha({
  id,
  titulo,
  subtitulo = null,
  corpo,
  rodape = null,
  elementoFocoInicial = null,
  aoFechar = null,
}) {
  const anterior = id ? document.getElementById(id) : null;
  if (anterior) anterior.remove();

  const folhaId = id || `folha-${++contadorFolhas}`;
  const estadoHistoryId = `${folhaId}-${Date.now()}`;
  const focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  let fechada = false;

  const overlay = criarElemento("div", {
    id: folhaId,
    className: "modal-overlay",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": `${folhaId}-titulo`,
  });

  const botaoFechar = criarElemento(
    "button",
    {
      type: "button",
      className: "btn-icone",
      "aria-label": "Fechar",
      onClick: () => fechar(false),
    },
    [criarIcone("close")]
  );

  const cabecalhoTextos = [criarElemento("h2", { id: `${folhaId}-titulo`, textContent: titulo })];
  if (subtitulo) {
    cabecalhoTextos.push(criarElemento("p", { className: "pagina-meta", textContent: subtitulo }));
  }

  const areaScroll = criarElemento("div", { className: "modal-corpo-scroll" }, [corpo]);

  const filhosPainel = [
    criarElemento("div", { className: "sheet-alca", "aria-hidden": "true" }),
    criarElemento("div", { className: "modal-cabecalho" }, [
      criarElemento("div", { className: "modal-cabecalho-textos" }, cabecalhoTextos),
      botaoFechar,
    ]),
    areaScroll,
  ];

  if (rodape) {
    filhosPainel.push(criarElemento("div", { className: "modal-rodape" }, [rodape]));
  }

  const painel = criarElemento("div", { className: "modal-painel", tabindex: "-1" }, filhosPainel);
  overlay.appendChild(painel);

  function atualizarViewportTeclado() {
    if (!window.visualViewport) return;
    const vv = window.visualViewport;
    overlay.style.height = `${vv.height}px`;
    overlay.style.top = `${vv.offsetTop}px`;
    overlay.style.bottom = "auto";
  }

  function aoTeclar(evento) {
    if (evento.key === "Escape") {
      evento.preventDefault();
      fechar(false);
      return;
    }

    if (evento.key !== "Tab") return;
    const focaveis = Array.from(painel.querySelectorAll(SELETOR_FOCAVEIS)).filter(
      (el) => el.offsetParent !== null
    );
    if (focaveis.length === 0) {
      evento.preventDefault();
      painel.focus();
      return;
    }

    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];

    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  function aoPopState() {
    if (!fechada) {
      fechar(true);
    }
  }

  function fechar(viaPopState = false) {
    if (fechada) return;
    fechada = true;

    document.removeEventListener("keydown", aoTeclar);
    window.removeEventListener("popstate", aoPopState);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener("resize", atualizarViewportTeclado);
      window.visualViewport.removeEventListener("scroll", atualizarViewportTeclado);
    }

    overlay.remove();

    if (!viaPopState && window.history.state?.folhaAberta === estadoHistoryId) {
      window.history.back();
    }

    if (aoFechar) aoFechar();

    if (focoAnterior && document.contains(focoAnterior)) {
      window.requestAnimationFrame(() => {
        focoAnterior.focus({ preventScroll: true });
      });
    }
  }

  overlay.addEventListener("click", (evento) => {
    if (evento.target === overlay) fechar(false);
  });

  // Empilha estado no histórico para o botão Voltar (Android) / gesto (iOS) fechar apenas a folha
  try {
    window.history.pushState({ ...(window.history.state || {}), folhaAberta: estadoHistoryId }, "");
  } catch {
    // noop
  }

  document.addEventListener("keydown", aoTeclar);
  window.addEventListener("popstate", aoPopState);
  if (window.visualViewport) {
    atualizarViewportTeclado();
    window.visualViewport.addEventListener("resize", atualizarViewportTeclado);
    window.visualViewport.addEventListener("scroll", atualizarViewportTeclado);
  }

  document.body.appendChild(overlay);

  window.requestAnimationFrame(() => {
    if (elementoFocoInicial && document.contains(elementoFocoInicial)) {
      elementoFocoInicial.focus();
    } else {
      const primeiro = painel.querySelector(SELETOR_FOCAVEIS);
      if (primeiro instanceof HTMLElement) {
        primeiro.focus();
      } else {
        painel.focus();
      }
    }
  });

  return { fechar: () => fechar(false), fecharSemVoltar: () => fechar(true), overlay, painel };
}
