import { obterRelatorio, salvarAvaliacao } from "../api.js";
import { criarControladorAnotacoes } from "../components/anotacoes-painel.js";
import { criarElemento, criarIcone, mostrarToast } from "../components/ui.js";
import { ENUNCIADO_P3, OPCOES_ESCALA_RESULTADO, SECOES_AVALIACAO } from "../dados-relatorio.js";
import {
  enfileirarOperacao,
  lerCache,
  lerRascunhoLocal,
  removerRascunhoLocal,
  salvarCache,
  salvarRascunhoLocal,
  sincronizarFila,
} from "../offline.js";
import { obterEstado } from "../store.js";

function ajustarAltura(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = `${Math.max(112, textarea.scrollHeight)}px`;
}

export function renderizarSecaoAvaliacao(container, letra) {
  const secaoInfo = SECOES_AVALIACAO[letra] || SECOES_AVALIACAO.A;
  const { anoSelecionado } = obterEstado();

  const chaveRascunho = `secao:${anoSelecionado}:${secaoInfo.letra}`;
  const chaveRelatorioCache = `relatorio:${anoSelecionado}`;
  let dados = { p1: "", p2: "", p3_resultado: null, p4: "", p5: "" };
  let servidorAtualizadoEm = null;
  let conflitoDetectado = null;
  let finalizado = false;
  let carregando = true;
  let erro = "";
  let timerAutosave = null;

  const controladorAnotacoes = criarControladorAnotacoes({
    ano: anoSelecionado,
    secao: secaoInfo.letra,
    titulo: `Anotações — Seção ${secaoInfo.letra}`,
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

    const payload = {
      p1: dados.p1?.trim() ? dados.p1 : null,
      p2: dados.p2?.trim() ? dados.p2 : null,
      p3_resultado: dados.p3_resultado || null,
      p4: dados.p4?.trim() ? dados.p4 : null,
      p5: dados.p5?.trim() ? dados.p5 : null,
    };

    await salvarRascunhoLocal(chaveRascunho, dados, servidorAtualizadoEm);
    atualizarIndicador("Salvando...");

    if (!navigator.onLine) {
      await enfileirarOperacao({
        chave: chaveRascunho,
        tipo: "avaliacao_salvar",
        payload: { ano: anoSelecionado, secao: secaoInfo.letra, dados: payload },
      });
      atualizarIndicador("Salvo localmente (aguardando conexão)");
      if (!silencioso) mostrarToast(`Seção ${secaoInfo.letra} salva offline.`);
      return;
    }

    try {
      const resp = await salvarAvaliacao(anoSelecionado, secaoInfo.letra, payload);
      servidorAtualizadoEm = resp.atualizado_em || servidorAtualizadoEm;
      await removerRascunhoLocal(chaveRascunho);
      conflitoDetectado = null;
      atualizarIndicador("Salvo");
      if (!silencioso) mostrarToast(`Seção ${secaoInfo.letra} salva.`);
    } catch (e) {
      if (e.status === 0) {
        await enfileirarOperacao({
          chave: chaveRascunho,
          tipo: "avaliacao_salvar",
          payload: { ano: anoSelecionado, secao: secaoInfo.letra, dados: payload },
        });
        atualizarIndicador("Salvo localmente (aguardando conexão)");
        sincronizarFila({ silencioso: true });
      } else {
        atualizarIndicador("Erro ao salvar");
        mostrarToast(e.message || "Não foi possível salvar.");
      }
    }
  }

  function agendarAutosave() {
    if (finalizado) return;
    salvarRascunhoLocal(chaveRascunho, dados, servidorAtualizadoEm);
    atualizarIndicador("Salvo localmente...");
    if (timerAutosave) window.clearTimeout(timerAutosave);
    timerAutosave = window.setTimeout(() => persistir(true), 1200);
  }

  async function carregar() {
    carregando = true;
    erro = "";
    conflitoDetectado = null;
    desenhar();

    let rel = null;
    if (navigator.onLine) {
      try {
        rel = await obterRelatorio(anoSelecionado);
        await salvarCache(chaveRelatorioCache, rel);
      } catch (e) {
        rel = await lerCache(chaveRelatorioCache);
        if (!rel) erro = e.message || "Não foi possível carregar a seção.";
      }
    } else {
      rel = await lerCache(chaveRelatorioCache);
    }

    const rascunhoLocal = await lerRascunhoLocal(chaveRascunho);
    finalizado = rel?.status === "finalizado";
    const av = rel?.avaliacoes?.[secaoInfo.letra] || {};
    servidorAtualizadoEm = av.atualizado_em || null;

    const dadosServidor = {
      p1: av.p1 || "",
      p2: av.p2 || "",
      p3_resultado: av.p3_resultado || null,
      p4: av.p4 || "",
      p5: av.p5 || "",
    };

    if (rascunhoLocal && rascunhoLocal.dados) {
      const mudouNoServidor =
        servidorAtualizadoEm &&
        rascunhoLocal.servidor_atualizado_em &&
        servidorAtualizadoEm !== rascunhoLocal.servidor_atualizado_em;

      if (mudouNoServidor) {
        conflitoDetectado = { local: rascunhoLocal.dados, servidor: dadosServidor };
      }
      dados = { ...rascunhoLocal.dados };
    } else {
      dados = dadosServidor;
    }

    carregando = false;
    desenhar();
  }

  function criarCampoLongo(chave, enunciado) {
    const id = `secao-${secaoInfo.letra}-${chave}`;
    const ta = criarElemento("textarea", {
      id,
      className: "campo-longo",
      disabled: finalizado,
    });
    ta.value = dados[chave] || "";
    ta.addEventListener("input", () => {
      dados[chave] = ta.value;
      ajustarAltura(ta);
      agendarAutosave();
    });

    window.requestAnimationFrame(() => ajustarAltura(ta));

    return criarElemento("div", { className: "campo" }, [
      criarElemento("label", { for: id, textContent: enunciado }),
      ta,
    ]);
  }

  function criarEscalaP3() {
    const grupo = criarElemento("div", {
      className: "segmentado",
      role: "group",
      "aria-label": ENUNCIADO_P3,
    });

    function desenharOpcoes() {
      grupo.replaceChildren(
        ...OPCOES_ESCALA_RESULTADO.map((op) =>
          criarElemento("button", {
            type: "button",
            className: "segmentado-btn",
            disabled: finalizado,
            "aria-pressed": dados.p3_resultado === op.valor ? "true" : "false",
            textContent: op.rotulo,
            onClick: () => {
              dados.p3_resultado = op.valor;
              desenharOpcoes();
              persistir(true);
            },
          })
        )
      );
    }

    desenharOpcoes();
    return criarElemento("div", { className: "campo" }, [
      criarElemento("label", { textContent: `3. ${ENUNCIADO_P3}` }),
      grupo,
    ]);
  }

  function desenhar() {
    container.replaceChildren();

    const abas = criarElemento(
      "nav",
      { className: "abas-secoes", "aria-label": "Seções do relatório" },
      [
        criarElemento("a", { href: "#/relatorio", className: "aba-secao", textContent: "Resumo" }),
        ...Object.values(SECOES_AVALIACAO).map((s) =>
          criarElemento("a", {
            href: `#/secao/${s.letra}`,
            className: "aba-secao",
            "aria-current": s.letra === secaoInfo.letra ? "page" : undefined,
            textContent: `${s.letra}. ${s.titulo}`,
          })
        ),
      ]
    );

    const cabecalho = criarElemento("header", { className: "pagina-cabecalho" }, [
      criarElemento("div", { className: "pagina-cabecalho-topo" }, [
        criarElemento("h1", { textContent: `${secaoInfo.letra}. ${secaoInfo.titulo}` }),
        controladorAnotacoes.criarBotaoMobile(),
      ]),
      criarElemento("p", { className: "epigrafe", textContent: `“${secaoInfo.epigrafe}”` }),
      criarElemento("p", { className: "nota-info" }, [
        criarIcone("info", "icone-sm"),
        criarElemento("span", { textContent: secaoInfo.tutorial }),
      ]),
    ]);

    container.append(abas, cabecalho);

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (conflitoDetectado) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-info", role: "alert" }, [
          criarElemento("p", {
            textContent:
              "Este texto foi alterado em outro aparelho enquanto você tinha um rascunho local.",
          }),
          criarElemento("div", { className: "acoes-linha", style: "margin-top: 8px;" }, [
            criarElemento("button", {
              type: "button",
              className: "btn btn-primario",
              textContent: "Manter versão deste aparelho",
              onClick: () => {
                conflitoDetectado = null;
                persistir(false);
                desenhar();
              },
            }),
            criarElemento("button", {
              type: "button",
              className: "btn btn-secundario",
              textContent: "Carregar versão do servidor",
              onClick: async () => {
                dados = { ...conflitoDetectado.servidor };
                conflitoDetectado = null;
                await removerRascunhoLocal(chaveRascunho);
                desenhar();
              },
            }),
          ]),
        ])
      );
    }

    if (carregando) {
      container.appendChild(criarElemento("div", { className: "esqueleto" }));
      return;
    }

    const form = criarElemento("form", { className: "cartao" }, [
      criarCampoLongo("p1", secaoInfo.perguntas.p1),
      criarCampoLongo("p2", secaoInfo.perguntas.p2),
      criarEscalaP3(),
      criarCampoLongo("p4", secaoInfo.perguntas.p4),
      criarCampoLongo("p5", secaoInfo.perguntas.p5),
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
          textContent: "Salvar seção",
        }),
      ]),
    ]);

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      persistir(false);
    });

    const layout = criarElemento("div", { className: "layout-secao-anotacoes" }, [
      form,
      controladorAnotacoes.montarPainelDesktop(),
    ]);

    container.appendChild(layout);
  }

  carregar();
}
