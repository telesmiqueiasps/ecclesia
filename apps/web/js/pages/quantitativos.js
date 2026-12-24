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
    aviso:
      "Profissões de Fé & Batismos é uma categoria independente. Não lance o mesmo ato duas vezes em categorias diferentes.",
  },
  doutrinacao: {
    titulo: "Doutrinação",
    aviso:
      "Em Outros, informe a quantidade e uma breve descrição na observação. Para acumulado anterior, use “saldo inicial”.",
  },
  visitas: {
    titulo: "Visitas",
    aviso:
      "Registre somente quantidades. Não registre nomes nem detalhes confidenciais nas observações.",
  },
};

const MESES = [
  { valor: "", rotulo: "Todos os meses" },
  { valor: "1", rotulo: "Janeiro" },
  { valor: "2", rotulo: "Fevereiro" },
  { valor: "3", rotulo: "Março" },
  { valor: "4", rotulo: "Abril" },
  { valor: "5", rotulo: "Maio" },
  { valor: "6", rotulo: "Junho" },
  { valor: "7", rotulo: "Julho" },
  { valor: "8", rotulo: "Agosto" },
  { valor: "9", rotulo: "Setembro" },
  { valor: "10", rotulo: "Outubro" },
  { valor: "11", rotulo: "Novembro" },
  { valor: "12", rotulo: "Dezembro" },
];

export function renderizarQuantitativos(container, grupo) {
  const meta = CONFIG_GRUPOS[grupo] || CONFIG_GRUPOS.atos;
  let mesSelecionado = "";
  let categoriaFiltro = "";
  let totais = null;
  let historico = [];
  let carregando = true;
  let erro = "";
  let salvandoMaisUm = null;

  async function carregarDados() {
    const { anoSelecionado } = obterEstado();
    carregando = true;
    erro = "";
    desenhar();

    const chaveTotais = `totais:${anoSelecionado}`;
    const chaveHist = `lancamentos:${anoSelecionado}:${grupo}:${mesSelecionado || "all"}:${categoriaFiltro || "all"}`;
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
            mes: mesSelecionado ? Number(mesSelecionado) : undefined,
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
        mes: mesSelecionado ? Number(mesSelecionado) : null,
        categoria_codigo: categoriaFiltro || null,
      },
      categorias
    );

    carregando = false;
    desenhar();
  }

  async function registrarMaisUm(cat) {
    const { anoSelecionado } = obterEstado();
    salvandoMaisUm = cat.codigo;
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

      salvandoMaisUm = null;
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
      salvandoMaisUm = null;
      desenhar();
      mostrarToast(e.message || "Não foi possível registrar.");
    }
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

    // Cabeçalho editorial limpo (único título da página)
    container.append(
      segmentadoRegistros,
      criarElemento("header", { className: "pagina-cabecalho" }, [
        criarElemento("div", { className: "pagina-cabecalho-topo" }, [
          criarElemento("h1", { textContent: meta.titulo }),
          criarElemento("span", {
            className: "pagina-meta",
            textContent: `${totalGrupo} ${totalGrupo === 1 ? "registro" : "registros"} em ${anoSelecionado}`,
          }),
        ]),
        criarElemento("p", { className: "nota-info" }, [
          criarIcone("info", "icone-sm"),
          criarElemento("span", { textContent: meta.aviso }),
        ]),
      ])
    );

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (carregando && !totais) {
      container.appendChild(
        criarElemento("div", { className: "grade-cards" }, [
          criarElemento("div", { className: "esqueleto" }),
          criarElemento("div", { className: "esqueleto" }),
          criarElemento("div", { className: "esqueleto" }),
        ])
      );
      return;
    }

    const categoriasGrupo = (totais?.categorias || []).filter((c) => c.grupo === grupo);

    // Lista compacta no mobile (< 640px) e grid 2/3 colunas em telas maiores
    const grade = criarElemento(
      "div",
      { className: "grade-contadores" },
      categoriasGrupo.map((cat) => {
        const selecionada = categoriaFiltro === cat.codigo;
        const emEnvio = salvandoMaisUm === cat.codigo;

        return criarElemento(
          "article",
          { className: `cartao-contagem${selecionada ? " selecionado" : ""}` },
          [
            criarElemento(
              "button",
              {
                type: "button",
                className: "cartao-contagem-corpo",
                "aria-pressed": selecionada ? "true" : "false",
                onClick: () => {
                  categoriaFiltro = selecionada ? "" : cat.codigo;
                  carregarDados();
                },
              },
              [
                criarElemento("span", { className: "cartao-contagem-rotulo", textContent: cat.rotulo }),
                criarElemento("span", { className: "cartao-contagem-numero", textContent: String(cat.total) }),
              ]
            ),
            criarElemento("button", {
              type: "button",
              className: "btn-mais-um",
              disabled: emEnvio,
              "aria-label": `Adicionar 1 em ${cat.rotulo}`,
              textContent: emEnvio ? "..." : "+1",
              onClick: () => registrarMaisUm(cat),
            }),
          ]
        );
      })
    );

    container.appendChild(grade);

    // Histórico com filtro por mês e categoria
    const selectMes = criarElemento(
      "select",
      {
        id: `filtro-mes-${grupo}`,
        "aria-label": "Filtrar histórico por mês",
        onChange: (evento) => {
          mesSelecionado = evento.target.value;
          carregarDados();
        },
      },
      MESES.map((m) =>
        criarElemento("option", {
          value: m.valor,
          selected: m.valor === mesSelecionado,
          textContent: m.rotulo,
        })
      )
    );

    const filtros = criarElemento("div", { className: "historico-filtros" }, [selectMes]);

    if (categoriaFiltro) {
      const rotuloCat = categoriasGrupo.find((c) => c.codigo === categoriaFiltro)?.rotulo || categoriaFiltro;
      filtros.appendChild(
        criarElemento("button", {
          type: "button",
          className: "btn btn-secundario",
          textContent: `Limpar: ${rotuloCat}`,
          onClick: () => {
            categoriaFiltro = "";
            carregarDados();
          },
        })
      );
    }

    const somaFiltrada = historico.reduce((acc, item) => acc + item.quantidade, 0);

    const blocoHistorico = criarElemento("section", { className: "cartao" }, [
      criarElemento("div", { className: "historico-cabecalho" }, [
        criarElemento("div", {}, [
          criarElemento("h2", { textContent: "Histórico" }),
          criarElemento("p", {
            className: "pagina-meta",
            textContent: `${historico.length} ${historico.length === 1 ? "lançamento" : "lançamentos"} · soma: ${somaFiltrada}`,
          }),
        ]),
        filtros,
      ]),
    ]);

    if (historico.length === 0) {
      blocoHistorico.appendChild(
        criarElemento("div", {
          className: "estado-vazio",
          textContent: "Nenhum lançamento para este filtro. Use +1 ou o botão + no topo.",
        })
      );
    } else {
      const lista = criarElemento(
        "ul",
        { className: "lista-historico" },
        historico.map((item) =>
          criarElemento("li", { className: "item-historico" }, [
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
            criarElemento("div", { className: "item-historico-acoes" }, [
              criarElemento("span", {
                className: "badge-qtd",
                title: "Quantidade",
                textContent: `+${item.quantidade}`,
              }),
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
                  onClick: async () => {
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
                  },
                },
                [criarIcone("trash", "icone-sm")]
              ),
            ]),
          ])
        )
      );
      blocoHistorico.appendChild(lista);
    }

    container.appendChild(blocoHistorico);
  }

  carregarDados();
}
