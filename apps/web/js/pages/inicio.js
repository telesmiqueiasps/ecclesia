import {
  atualizarPerfilPastor,
  listarLancamentos,
  obterPerfilPastor,
  obterRelatorio,
  obterTotaisAno,
} from "../api.js";
import { criarElemento, criarIcone, mostrarToast } from "../components/ui.js";
import { calcularProgressoRelatorio } from "../dados-relatorio.js";
import { atualizarEstado, formatarDataBr, obterEstado } from "../store.js";

function saudacaoHorario() {
  const hora = new Date().getHours();
  if (hora < 12) return "Bom dia";
  if (hora < 18) return "Boa tarde";
  return "Boa noite";
}

export function renderizarInicio(container) {
  let erroCarregamento = "";
  let salvandoPerfil = false;
  let totais = null;
  let recentes = [];
  let relatorio = null;
  let carregando = true;

  async function carregarTudo() {
    const { pastor, anoSelecionado } = obterEstado();
    carregando = true;
    erroCarregamento = "";
    desenhar();

    try {
      const promessas = [
        obterTotaisAno(anoSelecionado),
        listarLancamentos({ ano: anoSelecionado, limite: 6 }),
        obterRelatorio(anoSelecionado),
      ];
      if (!pastor) {
        promessas.push(obterPerfilPastor());
      }

      const resultados = await Promise.all(promessas);
      totais = resultados[0];
      recentes = resultados[1];
      relatorio = resultados[2];
      if (!pastor && resultados[3]) {
        atualizarEstado({ pastor: resultados[3] });
      }
    } catch (erro) {
      erroCarregamento = erro.message;
    } finally {
      carregando = false;
      desenhar();
    }
  }

  function criarKpiCard(rotulo, valor, rota) {
    return criarElemento("a", { href: `#${rota}`, className: "kpi-card" }, [
      criarElemento("div", { className: "kpi-card-topo" }, [
        criarElemento("span", { className: "kpi-label", textContent: rotulo }),
        criarIcone("arrowRight", "icone-sm kpi-seta"),
      ]),
      criarElemento("span", {
        className: "kpi-numero",
        textContent: carregando && !totais ? "—" : String(valor),
      }),
    ]);
  }

  function desenhar() {
    container.replaceChildren();
    const { pastor, anoSelecionado } = obterEstado();

    const saudacao = pastor?.nome
      ? `${saudacaoHorario()}, ${pastor.nome}`
      : `${saudacaoHorario()}`;

    // Cabeçalho editorial sem card e sem botão duplicado
    container.appendChild(
      criarElemento("header", { className: "pagina-cabecalho" }, [
        criarElemento("h1", { textContent: saudacao }),
        criarElemento("p", {
          className: "epigrafe",
          textContent:
            "“Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência.” — Jeremias 3.15",
        }),
      ])
    );

    if (erroCarregamento) {
      container.appendChild(
        criarElemento("div", {
          className: "alerta alerta-erro",
          role: "alert",
          textContent: erroCarregamento,
        })
      );
    }

    const porGrupo = totais?.totais_por_grupo || { atos: 0, doutrinacao: 0, visitas: 0 };

    // Linha de KPIs (3 colunas clicáveis)
    container.appendChild(
      criarElemento("div", { className: "grade-cards" }, [
        criarKpiCard("Atos Pastorais", porGrupo.atos ?? 0, "/atos"),
        criarKpiCard("Doutrinação", porGrupo.doutrinacao ?? 0, "/doutrinacao"),
        criarKpiCard("Visitas", porGrupo.visitas ?? 0, "/visitas"),
      ])
    );

    // Progresso do relatório do ano
    const progresso = calcularProgressoRelatorio(relatorio);
    container.appendChild(
      criarElemento("section", { className: "cartao" }, [
        criarElemento("div", { className: "cartao-cabecalho" }, [
          criarElemento("div", {}, [
            criarElemento("h2", { textContent: `Relatório ${anoSelecionado}` }),
            criarElemento("p", {
              className: "pagina-meta",
              textContent: `${progresso.preenchidos} de ${progresso.total} itens preenchidos`,
            }),
          ]),
          criarElemento("div", { className: "acoes-linha" }, [
            criarElemento("span", {
              className: "pagina-meta",
              textContent: `${progresso.percentual}%`,
            }),
            criarElemento("a", {
              href: "#/relatorio",
              className: "btn btn-secundario",
              textContent: "Continuar relatório",
            }),
          ]),
        ]),
        criarElemento("div", { className: "progresso-barra" }, [
          criarElemento("div", {
            className: "progresso-preenchimento",
            style: `width: ${progresso.percentual}%`,
          }),
        ]),
      ])
    );

    // Últimos lançamentos em lista contínua com divisores 1px
    const blocoRecentes = criarElemento("section", { className: "cartao" }, [
      criarElemento("div", { className: "cartao-cabecalho" }, [
        criarElemento("h2", { textContent: `Últimos lançamentos (${anoSelecionado})` }),
        criarElemento("a", { href: "#/atos", className: "texto-muted", textContent: "Ver histórico" }),
      ]),
    ]);

    if (recentes.length === 0) {
      blocoRecentes.appendChild(
        criarElemento("div", {
          className: "estado-vazio",
          textContent: `Nenhum lançamento registrado em ${anoSelecionado}. Use o botão + Registrar no topo.`,
        })
      );
    } else {
      blocoRecentes.appendChild(
        criarElemento(
          "ul",
          { className: "lista-historico" },
          recentes.map((item) =>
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
              criarElemento("span", {
                className: "badge-qtd",
                textContent: `+${item.quantidade}`,
              }),
            ])
          )
        )
      );
    }

    container.appendChild(blocoRecentes);

    // Cartão discreto de perfil apenas se o nome ainda não estiver preenchido
    if (pastor && !pastor.nome) {
      const inputNome = criarElemento("input", {
        id: "perfil-nome",
        type: "text",
        value: "",
        placeholder: "Rev. Nome Completo",
        autocomplete: "name",
      });

      const formPerfil = criarElemento("form", { className: "login-form" }, [
        criarElemento("div", { className: "campo" }, [
          criarElemento("label", { for: "perfil-nome", textContent: "Complete seu nome de exibição" }),
          inputNome,
        ]),
        criarElemento("div", { className: "acoes-linha" }, [
          criarElemento("button", {
            type: "submit",
            className: "btn btn-secundario",
            disabled: salvandoPerfil,
            textContent: salvandoPerfil ? "Salvando..." : "Salvar nome",
          }),
        ]),
      ]);

      formPerfil.addEventListener("submit", async (evento) => {
        evento.preventDefault();
        const nome = inputNome.value.trim();
        if (!nome) return;
        salvandoPerfil = true;
        desenhar();
        try {
          const atualizado = await atualizarPerfilPastor({ nome });
          atualizarEstado({ pastor: atualizado });
          mostrarToast("Perfil atualizado.");
        } catch (erro) {
          mostrarToast(erro.message);
        } finally {
          salvandoPerfil = false;
          desenhar();
        }
      });

      container.appendChild(
        criarElemento("section", { className: "cartao" }, [
          criarElemento("h2", { textContent: "Sua conta" }),
          formPerfil,
        ])
      );
    }
  }

  carregarTudo();
}
