import {
  finalizarRelatorio,
  listarEmissoes,
  obterPdfRelatorioBlob,
  obterPendencias,
  reabrirRelatorio,
} from "../api.js";
import { criarElemento, mostrarToast } from "../components/ui.js";
import { obterEstado } from "../store.js";

function formatarDataHoraBr(iso) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function renderizarEmitir(container) {
  const { anoSelecionado } = obterEstado();
  let pendencias = null;
  let emissoes = [];
  let carregando = true;
  let processando = false;
  let erro = "";

  async function carregar() {
    carregando = true;
    erro = "";
    desenhar();
    try {
      const [resPend, resEmis] = await Promise.all([
        obterPendencias(anoSelecionado),
        listarEmissoes(anoSelecionado),
      ]);
      pendencias = resPend;
      emissoes = resEmis;
    } catch (e) {
      erro = e.message || "Não foi possível carregar os dados de emissão.";
    } finally {
      carregando = false;
      desenhar();
    }
  }

  async function abrirOuBaixarPdf({ versao = null, previsualizar = false } = {}) {
    processando = true;
    desenhar();
    try {
      const blob = await obterPdfRelatorioBlob(anoSelecionado, { versao, inline: previsualizar });
      const url = URL.createObjectURL(blob);

      if (previsualizar) {
        const aba = window.open(url, "_blank", "noopener,noreferrer");
        if (!aba) {
          mostrarToast("Permita pop-ups para pré-visualizar o PDF ou use Baixar PDF.");
        }
      } else {
        const link = document.createElement("a");
        link.href = url;
        const sufixo = versao ? `-v${versao}` : pendencias?.status === "finalizado" ? "" : "-rascunho";
        link.download = `relatorio-pastoral-${anoSelecionado}${sufixo}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
      }

      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      mostrarToast(e.message || "Não foi possível gerar o PDF.");
    } finally {
      processando = false;
      desenhar();
    }
  }

  async function acionarFinalizar() {
    const aviso =
      pendencias && pendencias.total_pendencias > 0
        ? `Ainda existem ${pendencias.total_pendencias} pendência(s). Deseja finalizar o relatório de ${anoSelecionado} mesmo assim?`
        : `Finalizar o relatório de ${anoSelecionado} e gerar a versão oficial (sem marca d'água)?`;

    if (!window.confirm(aviso)) return;

    processando = true;
    desenhar();
    try {
      const res = await finalizarRelatorio(anoSelecionado);
      mostrarToast(`Relatório finalizado (versão ${res.emissao.versao}).`);
      await carregar();
    } catch (e) {
      mostrarToast(e.message || "Não foi possível finalizar.");
      processando = false;
      desenhar();
    }
  }

  async function acionarReabrir() {
    if (!window.confirm(`Reabrir o relatório de ${anoSelecionado} para edição?`)) return;

    processando = true;
    desenhar();
    try {
      await reabrirRelatorio(anoSelecionado);
      mostrarToast("Relatório reaberto para edição.");
      await carregar();
    } catch (e) {
      mostrarToast(e.message || "Não foi possível reabrir.");
      processando = false;
      desenhar();
    }
  }

  function desenhar() {
    container.replaceChildren();

    const finalizado = pendencias?.status === "finalizado";
    const statusLabel = finalizado ? "Finalizado" : "Rascunho";

    container.appendChild(
      criarElemento("header", { className: "pagina-cabecalho" }, [
        criarElemento("div", { className: "pagina-cabecalho-topo" }, [
          criarElemento("h1", { textContent: `Emitir Relatório ${anoSelecionado}` }),
          criarElemento("span", { className: "status-dot-label" }, [
            criarElemento("span", {
              className: finalizado ? "status-dot concluido" : "status-dot ativo",
              "aria-hidden": "true",
            }),
            statusLabel,
          ]),
        ]),
        criarElemento("p", {
          className: "texto-suave",
          textContent: finalizado
            ? "O relatório está finalizado. O PDF oficial é gerado a partir do último snapshot salvo."
            : "Enquanto estiver em rascunho, o PDF inclui a marca d'água “RASCUNHO”.",
        }),
      ])
    );

    container.appendChild(
      criarElemento("section", { className: "cartao" }, [
        criarElemento("div", { className: "acoes-linha" }, [
          criarElemento("button", {
            type: "button",
            className: "btn btn-primario",
            disabled: carregando || processando,
            textContent: processando ? "Gerando PDF..." : "Baixar PDF",
            onClick: () => abrirOuBaixarPdf({ previsualizar: false }),
          }),
          criarElemento("button", {
            type: "button",
            className: "btn btn-secundario",
            disabled: carregando || processando,
            textContent: "Pré-visualizar PDF",
            onClick: () => abrirOuBaixarPdf({ previsualizar: true }),
          }),
          finalizado
            ? criarElemento("button", {
                type: "button",
                className: "btn btn-secundario",
                disabled: carregando || processando,
                textContent: "Reabrir para edição",
                onClick: acionarReabrir,
              })
            : criarElemento("button", {
                type: "button",
                className: "btn btn-secundario",
                disabled: carregando || processando,
                textContent: "Finalizar relatório",
                onClick: acionarFinalizar,
              }),
          criarElemento("a", { href: "#/relatorio", className: "btn btn-texto", textContent: "Voltar" }),
        ]),
      ])
    );

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (carregando && !pendencias) {
      container.appendChild(criarElemento("div", { className: "esqueleto" }));
      return;
    }

    // Bloco de pendências
    const blocoPendencias = criarElemento("section", { className: "cartao" }, [
      criarElemento("div", { className: "cartao-cabecalho" }, [
        criarElemento("h2", { textContent: "Pendências antes de emitir" }),
        criarElemento("span", {
          className: "badge-progresso",
          textContent:
            pendencias.total_pendencias === 0
              ? "Tudo preenchido"
              : `${pendencias.total_pendencias} pendência(s)`,
        }),
      ]),
    ]);

    if (pendencias.total_pendencias === 0) {
      blocoPendencias.appendChild(
        criarElemento("div", {
          className: "alerta alerta-sucesso",
          textContent: "Todos os itens principais do relatório estão preenchidos.",
        })
      );
    } else {
      blocoPendencias.appendChild(
        criarElemento(
          "ul",
          { className: "lista-historico" },
          pendencias.itens.map((item) =>
            criarElemento("li", { className: "item-historico" }, [
              criarElemento("div", { className: "item-historico-info" }, [
                criarElemento("span", { className: "item-historico-titulo", textContent: item.secao }),
                criarElemento("span", { className: "item-historico-meta", textContent: item.mensagem }),
              ]),
              criarElemento("a", {
                href: `#${item.rota}`,
                className: "btn btn-secundario",
                textContent: "Preencher",
              }),
            ])
          )
        )
      );
    }

    container.appendChild(blocoPendencias);

    // Histórico de emissões (snapshots finalizados)
    const blocoEmissoes = criarElemento("section", { className: "cartao" }, [
      criarElemento("h2", { textContent: "Emissões finalizadas" }),
    ]);

    if (emissoes.length === 0) {
      blocoEmissoes.appendChild(
        criarElemento("div", {
          className: "estado-vazio",
          textContent: "Nenhuma emissão finalizada para este ano ainda.",
        })
      );
    } else {
      blocoEmissoes.appendChild(
        criarElemento(
          "ul",
          { className: "lista-historico" },
          emissoes.map((em) =>
            criarElemento("li", { className: "item-historico" }, [
              criarElemento("div", { className: "item-historico-info" }, [
                criarElemento("span", {
                  className: "item-historico-titulo",
                  textContent: `Versão ${em.versao}`,
                }),
                criarElemento("span", {
                  className: "item-historico-meta",
                  textContent: `Emitido em ${formatarDataHoraBr(em.emitido_em)}`,
                }),
              ]),
              criarElemento("button", {
                type: "button",
                className: "btn btn-secundario",
                disabled: processando,
                textContent: "Baixar PDF",
                onClick: () => abrirOuBaixarPdf({ versao: em.versao, previsualizar: false }),
              }),
            ])
          )
        )
      );
    }

    container.appendChild(blocoEmissoes);
  }

  carregar();
}
