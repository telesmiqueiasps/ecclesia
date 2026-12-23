import {
  excluirLancamento,
  listarLancamentos,
  obterTotaisAno,
  salvarLancamento,
} from "../api.js";
import { abrirModalRegistroRapido } from "../components/registro-rapido.js";
import { criarElemento, criarIcone, mostrarToast } from "../components/ui.js";
import { dataPadraoParaAno, formatarDataBr, gerarUuid, obterEstado } from "../store.js";

const CONFIG_GRUPOS = {
  atos: {
    titulo: "Atos Pastorais",
    rota: "/atos",
    aviso:
      "Profissões de Fé & Batismos é uma categoria independente. Não lance o mesmo ato duas vezes em categorias diferentes.",
  },
  doutrinacao: {
    titulo: "Doutrinação",
    rota: "/doutrinacao",
    aviso:
      "Em Outros, informe a quantidade e uma breve descrição na observação. Para acumulado anterior, use “saldo inicial”.",
  },
  visitas: {
    titulo: "Visitas",
    rota: "/visitas",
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
      totais = resTotais;
      historico = resHistorico;
    } catch (e) {
      erro = e.message || "Não foi possível carregar os dados.";
    } finally {
      carregando = false;
      desenhar();
    }
  }

  async function registrarMaisUm(cat) {
    const { anoSelecionado } = obterEstado();
    salvandoMaisUm = cat.codigo;
    desenhar();

    const novoId = gerarUuid();
    try {
      const salvo = await salvarLancamento(novoId, {
        categoria_codigo: cat.codigo,
        data: dataPadraoParaAno(anoSelecionado),
        quantidade: 1,
        observacao: null,
      });

      salvandoMaisUm = null;
      await carregarDados();

      mostrarToast(`+1 em ${salvo.categoria_rotulo}`, {
        duracaoMs: 5000,
        acaoRotulo: "Desfazer",
        aoAcionar: async () => {
          try {
            await excluirLancamento(salvo.id);
            await carregarDados();
            mostrarToast("Lançamento desfeito.");
          } catch (e) {
            mostrarToast(e.message || "Não foi possível desfazer.");
          }
        },
      });
    } catch (e) {
      salvandoMaisUm = null;
      desenhar();
      mostrarToast(e.message || "Não foi possível registrar.");
    }
  }

  function desenhar() {
    container.replaceChildren();
    const { anoSelecionado } = obterEstado();

    const abas = criarElemento(
      "nav",
      { className: "abas-grupos", "aria-label": "Grupos de atividades" },
      Object.entries(CONFIG_GRUPOS).map(([chave, info]) =>
        criarElemento("a", {
          href: `#${info.rota}`,
          className: "aba-grupo",
          "aria-current": chave === grupo ? "page" : undefined,
          textContent: info.titulo,
        })
      )
    );

    const totalGrupo = totais?.totais_por_grupo?.[grupo] ?? 0;

    const cabecalho = criarElemento("section", { className: "cartao cartao-faixa" }, [
      criarElemento("div", { className: "cartao-cabecalho" }, [
        criarElemento("div", {}, [
          criarElemento("h1", { textContent: meta.titulo }),
          criarElemento("p", {
            className: "texto-suave",
            textContent: `Total em ${anoSelecionado}: ${totalGrupo}`,
          }),
        ]),
        criarElemento(
          "button",
          {
            type: "button",
            className: "btn btn-primario",
            onClick: () =>
              abrirModalRegistroRapido({
                grupoPadrao: grupo,
                categoriaPadrao: categoriaFiltro || null,
                aoSalvar: carregarDados,
              }),
          },
          [criarIcone("plus"), "Registrar"]
        ),
      ]),
      criarElemento("p", { className: "alerta alerta-info", textContent: meta.aviso }),
    ]);

    container.append(abas, cabecalho);

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (carregando && !totais) {
      const gradeEsqueleto = criarElemento("div", { className: "grade-cards" }, [
        criarElemento("div", { className: "esqueleto" }),
        criarElemento("div", { className: "esqueleto" }),
        criarElemento("div", { className: "esqueleto" }),
      ]);
      container.appendChild(gradeEsqueleto);
      return;
    }

    const categoriasGrupo = (totais?.categorias || []).filter((c) => c.grupo === grupo);

    const grade = criarElemento(
      "div",
      { className: "grade-cards" },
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
            criarElemento("div", { className: "cartao-contagem-rodape" }, [
              criarElemento("span", {
                className: "link-historico",
                textContent: selecionada ? "Filtrando histórico" : "Toque para filtrar",
              }),
              criarElemento("button", {
                type: "button",
                className: "btn-mais-um",
                disabled: emEnvio,
                "aria-label": `Adicionar 1 em ${cat.rotulo}`,
                textContent: emEnvio ? "..." : "+1",
                onClick: () => registrarMaisUm(cat),
              }),
            ]),
          ]
        );
      })
    );

    container.appendChild(grade);

    // Seção de histórico com filtro por mês e categoria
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
          criarElemento("h2", { textContent: "Histórico de lançamentos" }),
          criarElemento("p", {
            className: "texto-suave",
            textContent: `${historico.length} registro(s) · soma exibida: ${somaFiltrada}`,
          }),
        ]),
        filtros,
      ]),
    ]);

    if (historico.length === 0) {
      blocoHistorico.appendChild(
        criarElemento("div", {
          className: "estado-vazio",
          textContent: "Nenhum lançamento encontrado para este filtro. Use +1 ou o botão Registrar.",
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
                [criarIcone("edit")]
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
                      await excluirLancamento(item.id);
                      await carregarDados();
                      mostrarToast("Lançamento excluído.");
                    } catch (e) {
                      mostrarToast(e.message || "Não foi possível excluir.");
                    }
                  },
                },
                [criarIcone("trash")]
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
