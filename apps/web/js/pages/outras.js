import { atualizarRelatorio, obterRelatorio } from "../api.js";
import { criarControladorAnotacoes } from "../components/anotacoes-painel.js";
import { criarElemento, mostrarToast } from "../components/ui.js";
import { ENUNCIADO_P3, OPCOES_ESCALA_RESULTADO, TEXTOS_IV_V } from "../dados-relatorio.js";
import { obterEstado } from "../store.js";

function ajustarAltura(ta) {
  ta.style.height = "auto";
  ta.style.height = `${Math.max(112, ta.scrollHeight)}px`;
}

export function renderizarOutras(container) {
  const { anoSelecionado } = obterEstado();
  let dados = {
    outras_atividades: "",
    outras_atividades_resultado: null,
    outras_informacoes: "",
    local: "",
    data_assinatura: "",
  };
  let finalizado = false;
  let carregando = true;
  let erro = "";
  let timerAutosave = null;

  const controladorAnotacoes = criarControladorAnotacoes({
    ano: anoSelecionado,
    secao: "IV",
    titulo: "Anotações — Seções IV e V",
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
        outras_atividades: dados.outras_atividades?.trim() ? dados.outras_atividades : null,
        outras_atividades_resultado: dados.outras_atividades_resultado || null,
        outras_informacoes: dados.outras_informacoes?.trim() ? dados.outras_informacoes : null,
        local: dados.local?.trim() ? dados.local.trim() : null,
        data_assinatura: dados.data_assinatura || null,
      });
      atualizarIndicador("Salvo");
      if (!silencioso) mostrarToast("Seções IV, V e fechamento salvos.");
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
        outras_atividades: rel.outras_atividades || "",
        outras_atividades_resultado: rel.outras_atividades_resultado || null,
        outras_informacoes: rel.outras_informacoes || "",
        local: rel.local || "",
        data_assinatura: rel.data_assinatura || "",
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
            criarElemento("h1", { textContent: "Outras Atividades, Informações e Fechamento" }),
            criarElemento("p", {
              className: "texto-suave",
              textContent: `Seções IV, V e dados de assinatura do relatório de ${anoSelecionado}.`,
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

    const taIV = criarElemento("textarea", {
      id: "campo-outras-atividades",
      className: "campo-longo",
      disabled: finalizado,
    });
    taIV.value = dados.outras_atividades;
    taIV.addEventListener("input", () => {
      dados.outras_atividades = taIV.value;
      ajustarAltura(taIV);
      agendarAutosave();
    });

    const grupoEscala = criarElemento("div", {
      className: "segmentado",
      role: "group",
      "aria-label": ENUNCIADO_P3,
    });

    function desenharEscala() {
      grupoEscala.replaceChildren(
        ...OPCOES_ESCALA_RESULTADO.map((op) =>
          criarElemento("button", {
            type: "button",
            className: "segmentado-btn",
            disabled: finalizado,
            "aria-pressed": dados.outras_atividades_resultado === op.valor ? "true" : "false",
            textContent: op.rotulo,
            onClick: () => {
              dados.outras_atividades_resultado = op.valor;
              desenharEscala();
              persistir(true);
            },
          })
        )
      );
    }
    desenharEscala();

    const taV = criarElemento("textarea", {
      id: "campo-outras-informacoes",
      className: "campo-longo",
      disabled: finalizado,
    });
    taV.value = dados.outras_informacoes;
    taV.addEventListener("input", () => {
      dados.outras_informacoes = taV.value;
      ajustarAltura(taV);
      agendarAutosave();
    });

    const inputLocal = criarElemento("input", {
      id: "campo-local",
      type: "text",
      value: dados.local,
      disabled: finalizado,
      placeholder: "Ex.: Campinas - SP",
    });
    inputLocal.addEventListener("input", () => {
      dados.local = inputLocal.value;
      agendarAutosave();
    });

    const inputData = criarElemento("input", {
      id: "campo-data-assinatura",
      type: "date",
      value: dados.data_assinatura,
      disabled: finalizado,
    });
    inputData.addEventListener("input", () => {
      dados.data_assinatura = inputData.value;
      agendarAutosave();
    });

    window.requestAnimationFrame(() => {
      ajustarAltura(taIV);
      ajustarAltura(taV);
    });

    const form = criarElemento("form", { className: "cartao" }, [
      criarElemento("div", { className: "campo" }, [
        criarElemento("label", { for: "campo-outras-atividades", textContent: TEXTOS_IV_V.ivTitulo }),
        criarElemento("p", { className: "dica-campo", textContent: TEXTOS_IV_V.ivAjuda }),
        taIV,
      ]),
      criarElemento("div", { className: "campo" }, [
        criarElemento("label", { textContent: ENUNCIADO_P3 }),
        grupoEscala,
      ]),
      criarElemento("div", { className: "campo" }, [
        criarElemento("label", { for: "campo-outras-informacoes", textContent: TEXTOS_IV_V.vTitulo }),
        criarElemento("p", { className: "dica-campo", textContent: TEXTOS_IV_V.vAjuda }),
        taV,
      ]),
      criarElemento("div", { className: "faixa-secao", textContent: "Fechamento" }),
      criarElemento("div", { className: "grade-form grade-form-2" }, [
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "campo-local", textContent: "Local" }),
          inputLocal,
        ]),
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "campo-data-assinatura", textContent: "Data" }),
          inputData,
        ]),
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
