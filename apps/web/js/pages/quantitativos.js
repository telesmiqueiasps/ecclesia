import { listarLancamentos, obterTotaisAno } from "../api.js";
import { abrirModalRegistroRapido, garantirCategoriasCarregadas } from "../components/registro-rapido.js";
import { criarElemento, criarIcone, mostrarToast } from "../components/ui.js";
import {
  enfileirarExclusaoLancamento,
  enfileirarOperacao,
  lerCache,
  mesclarPendenciasEmLancamentos,
  mesclarPendenciasEmTotais,
  salvarCache,
  sincronizarFila,
} from "../offline.js";
import { dataPadraoParaAno, formatarDataBr, gerarUuid, obterEstado } from "../store.js";

const CONFIG_GRUPOS = {
  atos: {
    titulo: "Atos Pastorais",
    aviso: null,
  },
  doutrinacao: {
    titulo: "Doutrinação",
    aviso: null,
  },
  visitas: {
    titulo: "Visitas",
    aviso: "Registre somente quantidades. Não registre nomes nem detalhes confidenciais.",
  },
};

const DICA_POR_CATEGORIA = {
  profissao_fe_batismo: "Categoria independente — não lance o mesmo ato duas vezes.",
  outros: "Use o registro detalhado para informar a descrição.",
};

const NOMES_MESES = [
  "",
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function agruparPorMes(itens) {
  const mapa = new Map();
  for (const item of itens) {
    const partes = String(item.data || "").split("-");
    const ano = partes[0] || "";
    const mesNum = Number.parseInt(partes[1], 10) || 0;
    const chave = `${ano}-${String(mesNum).padStart(2, "0")}`;
    const rotulo = mesNum >= 1 && mesNum <= 12 ? `${NOMES_MESES[mesNum]} de ${ano}` : "Sem data";
    if (!mapa.has(chave)) {
      mapa.set(chave, { chave, rotulo, total: 0, itens: [] });
    }
    const grupo = mapa.get(chave);
    grupo.itens.push(item);
    grupo.total += Number(item.quantidade || 0);
  }
  return Array.from(mapa.values()).sort((a, b) => b.chave.localeCompare(a.chave));
}

export function renderizarQuantitativos(container, grupo) {
  const meta = CONFIG_GRUPOS[grupo] || CONFIG_GRUPOS.atos;
  let categoriaFiltro = "";
  let totais = null;
  let historico = [];
  let carregando = true;
  let erro = "";
  const emEnvio = new Set();

  async function carregarDados() {
    const { anoSelecionado } = obterEstado();
    carregando = true;
    erro = "";
    desenhar();

    const chaveTotais = `totais:${anoSelecionado}`;
    const chaveHist = `lancamentos:${anoSelecionado}:${grupo}:${categoriaFiltro || "all"}`;
    let categorias = [];
    try {
      categorias = await garantirCategoriasCarregadas();
    } catch {
      categorias = (await lerCache("categorias")) || [];
    }

    let baseTotais = null;
    let baseHist = null;

    if (navigator.onLine) {
      try {
        const [resTotais, resHistorico] = await Promise.all([
          obterTotaisAno(anoSelecionado),
          listarLancamentos({
            ano: anoSelecionado,
            grupo,
            categoria_codigo: categoriaFiltro || undefined,
          }),
        ]);
        baseTotais = resTotais;
        baseHist = resHistorico;
        await Promise.all([salvarCache(chaveTotais, resTotais), salvarCache(chaveHist, resHistorico)]);
      } catch (e) {
        baseTotais = await lerCache(chaveTotais);
        baseHist = await lerCache(chaveHist);
        if (!baseTotais && !baseHist) {
          erro = e.message || "Não foi possível carregar os dados.";
        }
      }
    } else {
      baseTotais = await lerCache(chaveTotais);
      baseHist = await lerCache(chaveHist);
    }

    totais = await mesclarPendenciasEmTotais(baseTotais, anoSelecionado, categorias);
    historico = await mesclarPendenciasEmLancamentos(
      baseHist || [],
      {
        ano: anoSelecionado,
        grupo,
        categoria_codigo: categoriaFiltro || null,
      },
      categorias
    );

    carregando = false;
    desenhar();
  }

  async function registrarMaisUm(cat) {
    if (emEnvio.has(cat.codigo)) return;
    const { anoSelecionado } = obterEstado();
    emEnvio.add(cat.codigo);
    desenhar();

    const novoId = gerarUuid();
    try {
      await enfileirarOperacao({
        chave: `lancamento:${novoId}`,
        tipo: "lancamento_salvar",
        payload: {
          id: novoId,
          dados: {
            categoria_codigo: cat.codigo,
            data: dataPadraoParaAno(anoSelecionado),
            quantidade: 1,
            observacao: null,
          },
          grupo: cat.grupo,
          categoria_rotulo: cat.rotulo,
          quantidadeAnterior: 0,
        },
      });

      const resSync = await sincronizarFila({ silencioso: true });
      const ficouOffline = resSync.pendentes > 0;

      emEnvio.delete(cat.codigo);
      await carregarDados();

      mostrarToast(
        ficouOffline ? `+1 em ${cat.rotulo} (salvo offline)` : `+1 em ${cat.rotulo}`,
        {
          duracaoMs: 5000,
          acaoRotulo: "Desfazer",
          aoAcionar: async () => {
            try {
              await enfileirarExclusaoLancamento(novoId);
              await sincronizarFila({ silencioso: true });
              await carregarDados();
              mostrarToast("Lançamento desfeito.");
            } catch (e) {
              mostrarToast(e.message || "Não foi possível desfazer.");
            }
          },
        }
      );
    } catch (e) {
      emEnvio.delete(cat.codigo);
      desenhar();
      mostrarToast(e.message || "Não foi possível registrar.");
    }
  }

  async function confirmarEExcluir(item) {
    if (!window.confirm(`Excluir este lançamento (${item.quantidade} × ${item.categoria_rotulo})?`)) {
      return;
    }
    try {
      await enfileirarExclusaoLancamento(item.id);
      await sincronizarFila({ silencioso: true });
      await carregarDados();
      mostrarToast("Lançamento excluído.");
    } catch (e) {
      mostrarToast(e.message || "Não foi possível excluir.");
    }
  }

  function abrirFolhaItemMobile(item) {
    const anterior = document.getElementById("sheet-acao-lancamento");
    if (anterior) anterior.remove();

    const overlay = criarElemento("div", {
      id: "sheet-acao-lancamento",
      className: "modal-overlay",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": item.categoria_rotulo,
    });

    const fechar = () => overlay.remove();
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) fechar();
    });

    const painel = criarElemento("div", { className: "modal-painel" }, [
      criarElemento("div", { className: "sheet-alca", "aria-hidden": "true" }),
      criarElemento("div", { className: "modal-cabecalho" }, [
        criarElemento("div", {}, [
          criarElemento("h2", { textContent: item.categoria_rotulo }),
          criarElemento("p", {
            className: "pagina-meta",
            textContent: `${formatarDataBr(item.data)} · +${item.quantidade}`,
          }),
        ]),
        criarElemento(
          "button",
          { type: "button", className: "btn-icone", "aria-label": "Fechar", onClick: fechar },
          [criarIcone("close")]
        ),
      ]),
      item.observacao
        ? criarElemento("p", { className: "texto-suave", textContent: item.observacao })
        : null,
      criarElemento("div", { className: "sheet-menu" }, [
        criarElemento(
          "button",
          {
            type: "button",
            className: "sheet-menu-item",
            onClick: () => {
              fechar();
              abrirModalRegistroRapido({ lancamentoEdicao: item, aoSalvar: carregarDados });
            },
          },
          [criarIcone("edit"), "Editar lançamento"]
        ),
        criarElemento(
          "button",
          {
            type: "button",
            className: "sheet-menu-item perigo",
            onClick: async () => {
              fechar();
              await confirmarEExcluir(item);
            },
          },
          [criarIcone("trash"), "Excluir lançamento"]
        ),
      ]),
    ]);

    overlay.appendChild(painel);
    document.body.appendChild(overlay);
  }

  function desenhar() {
    container.replaceChildren();
    const { anoSelecionado } = obterEstado();
    const totalGrupo = totais?.totais_por_grupo?.[grupo] ?? 0;

    // Controle segmentado mobile (< 768px): Atos · Doutrinação · Visitas
    const segmentadoRegistros = criarElemento(
      "nav",
      { className: "controle-segmentado-registros", "aria-label": "Tipo de registro" },
      [
        criarElemento("a", {
          href: "#/atos",
          className: "controle-segmentado-item",
          "aria-current": grupo === "atos" ? "page" : undefined,
          textContent: "Atos",
        }),
        criarElemento("a", {
          href: "#/doutrinacao",
          className: "controle-segmentado-item",
          "aria-current": grupo === "doutrinacao" ? "page" : undefined,
          textContent: "Doutrinação",
        }),
        criarElemento("a", {
          href: "#/visitas",
          className: "controle-segmentado-item",
          "aria-current": grupo === "visitas" ? "page" : undefined,
          textContent: "Visitas",
        }),
      ]
    );

    const filhosCabecalho = [
      criarElemento("div", { className: "pagina-cabecalho-topo" }, [
        criarElemento("h1", { textContent: meta.titulo }),
        criarElemento("span", {
          className: "pagina-meta",
          textContent: `${totalGrupo} ${totalGrupo === 1 ? "registro" : "registros"} em ${anoSelecionado}`,
        }),
      ]),
    ];

    if (meta.aviso) {
      filhosCabecalho.push(
        criarElemento("p", { className: "nota-info" }, [
          criarIcone("info", "icone-sm"),
          criarElemento("span", { textContent: meta.aviso }),
        ])
      );
    }

    container.append(
      segmentadoRegistros,
      criarElemento("header", { className: "pagina-cabecalho" }, filhosCabecalho)
    );

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (carregando && !totais) {
      container.appendChild(criarElemento("div", { className: "esqueleto" }));
      return;
    }

    const categoriasGrupo = (totais?.categorias || []).filter((c) => c.grupo === grupo);

    // Lista em um único bloco com divisórias
    const blocoLista = criarElemento(
      "section",
      { className: "lista-categorias-bloco", "aria-label": `Categorias de ${meta.titulo}` },
      categoriasGrupo.map((cat) => {
        const selecionada = categoriaFiltro === cat.codigo;
        const enviando = emEnvio.has(cat.codigo);
        const dica = DICA_POR_CATEGORIA[cat.codigo] || null;

        return criarElemento(
          "div",
          { className: `linha-categoria${selecionada ? " selecionado" : ""}` },
          [
            criarElemento(
              "button",
              {
                type: "button",
                className: "linha-categoria-nome-btn",
                "aria-pressed": selecionada ? "true" : "false",
                onClick: () => {
                  categoriaFiltro = selecionada ? "" : cat.codigo;
                  carregarDados();
                },
              },
              [
                criarElemento("span", { className: "linha-categoria-rotulo", textContent: cat.rotulo }),
                dica ? criarElemento("span", { className: "linha-categoria-dica", textContent: dica }) : null,
              ]
            ),
            criarElemento("div", { className: "linha-categoria-direita" }, [
              criarElemento("span", {
                className: "linha-categoria-numero",
                textContent: String(cat.total),
              }),
              criarElemento(
                "button",
                {
                  type: "button",
                  className: "btn-mais-quadrado",
                  disabled: enviando,
                  "aria-label": `Adicionar 1 em ${cat.rotulo}`,
                  onClick: () => registrarMaisUm(cat),
                },
                [criarIcone("plus")]
              ),
            ]),
          ]
        );
      })
    );

    container.appendChild(blocoLista);

    // Histórico agrupado por mês
    const somaFiltrada = historico.reduce((acc, item) => acc + item.quantidade, 0);
    const rotuloFiltro = categoriaFiltro
      ? categoriasGrupo.find((c) => c.codigo === categoriaFiltro)?.rotulo || categoriaFiltro
      : null;

    const cabecalhoHistorico = criarElemento("div", { className: "historico-cabecalho" }, [
      criarElemento("div", {}, [
        criarElemento("h2", { textContent: rotuloFiltro ? `Histórico · ${rotuloFiltro}` : "Histórico" }),
        criarElemento("p", {
          className: "pagina-meta",
          textContent: `${historico.length} ${historico.length === 1 ? "lançamento" : "lançamentos"} · total: ${somaFiltrada}`,
        }),
      ]),
      categoriaFiltro
        ? criarElemento("button", {
            type: "button",
            className: "btn btn-secundario",
            textContent: "Limpar filtro",
            onClick: () => {
              categoriaFiltro = "";
              carregarDados();
            },
          })
        : null,
    ]);

    const blocoHistorico = criarElemento("section", { className: "cartao" }, [cabecalhoHistorico]);

    if (historico.length === 0) {
      blocoHistorico.appendChild(
        criarElemento("div", {
          className: "estado-vazio",
          textContent: "Nenhum lançamento encontrado. Toque em + para registrar.",
        })
      );
    } else {
      const gruposMes = agruparPorMes(historico);

      for (const gm of gruposMes) {
        const lista = criarElemento(
          "ul",
          { className: "lista-historico" },
          gm.itens.map((item) => {
            const trigger = criarElemento(
              "button",
              {
                type: "button",
                className: "item-historico-trigger",
                onClick: () => {
                  if (window.innerWidth < 768) {
                    abrirFolhaItemMobile(item);
                  }
                },
              },
              [
                criarElemento("div", { className: "item-historico-info" }, [
                  criarElemento("span", {
                    className: "item-historico-titulo",
                    textContent: item.categoria_rotulo,
                  }),
                  criarElemento("span", {
                    className: "item-historico-meta",
                    textContent: formatarDataBr(item.data),
                  }),
                  item.observacao
                    ? criarElemento("span", {
                        className: "item-historico-obs",
                        textContent: item.observacao,
                      })
                    : null,
                ]),
                criarElemento("span", {
                  className: "badge-qtd",
                  title: "Quantidade",
                  textContent: `+${item.quantidade}`,
                }),
              ]
            );

            const acoesDesktop = criarElemento("div", { className: "item-historico-acoes-desktop" }, [
              criarElemento(
                "button",
                {
                  type: "button",
                  className: "btn-icone",
                  "aria-label": `Editar lançamento de ${item.categoria_rotulo}`,
                  title: "Editar",
                  onClick: () =>
                    abrirModalRegistroRapido({
                      lancamentoEdicao: item,
                      aoSalvar: carregarDados,
                    }),
                },
                [criarIcone("edit", "icone-sm")]
              ),
              criarElemento(
                "button",
                {
                  type: "button",
                  className: "btn-icone perigo",
                  "aria-label": `Excluir lançamento de ${item.categoria_rotulo}`,
                  title: "Excluir",
                  onClick: () => confirmarEExcluir(item),
                },
                [criarIcone("trash", "icone-sm")]
              ),
            ]);

            return criarElemento("li", { className: "item-historico" }, [trigger, acoesDesktop]);
          })
        );

        blocoHistorico.appendChild(
          criarElemento("div", { className: "grupo-mes" }, [
            criarElemento("div", { className: "grupo-mes-cabecalho" }, [
              criarElemento("span", { className: "grupo-mes-titulo", textContent: gm.rotulo }),
              criarElemento("span", { className: "grupo-mes-total", textContent: `Total: ${gm.total}` }),
            ]),
            lista,
          ])
        );
      }
    }

    container.appendChild(blocoHistorico);
  }

  carregarDados();
}
