import { atualizarRelatorio, obterRelatorio } from "../api.js";
import { criarControladorAnotacoes } from "../components/anotacoes-painel.js";
import { criarElemento, mostrarToast } from "../components/ui.js";
import { TEXTOS_MINISTERIO } from "../dados-relatorio.js";
import { obterEstado } from "../store.js";

function ajustarAltura(ta) {
  ta.style.height = "auto";
  ta.style.height = `${Math.max(112, ta.scrollHeight)}px`;
}

export function renderizarMinisterio(container) {
  const { anoSelecionado } = obterEstado();
  let dados = { ministerio_art37: "", atuacao_conciliar: "" };
  let finalizado = false;
  let carregando = true;
  let erro = "";
  let timerAutosave = null;

  const controladorAnotacoes = criarControladorAnotacoes({
    ano: anoSelecionado,
    secao: "art37",
    titulo: "Anotações — Ministério e Concílios",
  });

  function atualizarIndicador(texto) {
    const el = container.querySelector("[data-indicador-salvo]");
    if (el) el.textContent = texto;
  }

  async function persistir(silencioso = false) {
    if (finalizado) return;
    if (timerAutosave) {
      window.clearTimeout(timerAutosave);
      timerAutosave = null;
    }

    atualizarIndicador("Salvando...");
    try {
      await atualizarRelatorio(anoSelecionado, {
        ministerio_art37: dados.ministerio_art37?.trim() ? dados.ministerio_art37 : null,
        atuacao_conciliar: dados.atuacao_conciliar?.trim() ? dados.atuacao_conciliar : null,
      });
      atualizarIndicador("Salvo");
      if (!silencioso) mostrarToast("Ministério e concílios salvos.");
    } catch (e) {
      atualizarIndicador("Erro ao salvar");
      mostrarToast(e.message || "Não foi possível salvar.");
    }
  }

  function agendarAutosave() {
    if (finalizado) return;
    atualizarIndicador("Alterações pendentes...");
    if (timerAutosave) window.clearTimeout(timerAutosave);
    timerAutosave = window.setTimeout(() => persistir(true), 1200);
  }

  async function carregar() {
    carregando = true;
    erro = "";
    desenhar();
    try {
      const rel = await obterRelatorio(anoSelecionado);
      finalizado = rel.status === "finalizado";
      dados = {
        ministerio_art37: rel.ministerio_art37 || "",
        atuacao_conciliar: rel.atuacao_conciliar || "",
      };
    } catch (e) {
      erro = e.message || "Não foi possível carregar os dados.";
    } finally {
      carregando = false;
      desenhar();
    }
  }

  function desenhar() {
    container.replaceChildren();

    container.appendChild(
      criarElemento("section", { className: "cartao cartao-faixa" }, [
        criarElemento("div", { className: "cartao-cabecalho" }, [
          criarElemento("div", {}, [
            criarElemento("h1", { textContent: "Ministério e Concílios" }),
            criarElemento("p", {
              className: "texto-suave",
              textContent: `Relatório de ${anoSelecionado} — exibido após a seção A e o quadro de Atos Pastorais.`,
            }),
          ]),
          criarElemento("div", { className: "acoes-linha" }, [
            controladorAnotacoes.criarBotaoMobile(),
            criarElemento("a", { href: "#/relatorio", className: "btn btn-secundario", textContent: "Voltar" }),
          ]),
        ]),
      ])
    );

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (carregando) {
      container.appendChild(criarElemento("div", { className: "esqueleto" }));
      return;
    }

    const taArt37 = criarElemento("textarea", {
      id: "campo-ministerio-art37",
      className: "campo-longo",
      disabled: finalizado,
    });
    taArt37.value = dados.ministerio_art37;
    taArt37.addEventListener("input", () => {
      dados.ministerio_art37 = taArt37.value;
      ajustarAltura(taArt37);
      agendarAutosave();
    });

    const taConciliar = criarElemento("textarea", {
      id: "campo-atuacao-conciliar",
      className: "campo-longo",
      disabled: finalizado,
    });
    taConciliar.value = dados.atuacao_conciliar;
    taConciliar.addEventListener("input", () => {
      dados.atuacao_conciliar = taConciliar.value;
      ajustarAltura(taConciliar);
      agendarAutosave();
    });

    window.requestAnimationFrame(() => {
      ajustarAltura(taArt37);
      ajustarAltura(taConciliar);
    });

    const form = criarElemento("form", { className: "cartao" }, [
      criarElemento("div", { className: "campo" }, [
        criarElemento("label", { for: "campo-ministerio-art37", textContent: TEXTOS_MINISTERIO.art37Titulo }),
        criarElemento("p", { className: "dica-campo", textContent: TEXTOS_MINISTERIO.art37Ajuda }),
        taArt37,
      ]),
      criarElemento("div", { className: "campo" }, [
        criarElemento("label", { for: "campo-atuacao-conciliar", textContent: TEXTOS_MINISTERIO.conciliarTitulo }),
        criarElemento("p", { className: "dica-campo", textContent: TEXTOS_MINISTERIO.conciliarAjuda }),
        taConciliar,
      ]),
      criarElemento("div", { className: "barra-status-salvo" }, [
        criarElemento("span", {
          className: "indicador-salvo",
          "data-indicador-salvo": "true",
          textContent: finalizado ? "Relatório finalizado (somente leitura)" : "Salvo",
        }),
        criarElemento("button", {
          type: "submit",
          className: "btn btn-primario",
          disabled: finalizado,
          textContent: "Salvar",
        }),
      ]),
    ]);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      persistir(false);
    });

    container.appendChild(
      criarElemento("div", { className: "layout-secao-anotacoes" }, [
        form,
        controladorAnotacoes.montarPainelDesktop(),
      ])
    );
  }

  carregar();
}
