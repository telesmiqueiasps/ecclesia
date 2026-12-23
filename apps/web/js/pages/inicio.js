import {
  atualizarPerfilPastor,
  listarLancamentos,
  obterPerfilPastor,
  obterRelatorio,
  obterTotaisAno,
} from "../api.js";
import { abrirModalRegistroRapido } from "../components/registro-rapido.js";
import { criarElemento, criarIcone, mostrarToast } from "../components/ui.js";
import { calcularProgressoRelatorio } from "../dados-relatorio.js";
import { atualizarEstado, formatarDataBr, obterEstado } from "../store.js";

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

  function desenhar() {
    container.replaceChildren();
    const { pastor, anoSelecionado } = obterEstado();

    const saudacao = pastor?.nome
      ? `Bem-vindo, ${pastor.nome}`
      : "Bem-vindo ao Relatório Pastoral";

    const cartaoBoasVindas = criarElemento("section", { className: "cartao cartao-faixa" }, [
      criarElemento("div", { className: "cartao-cabecalho" }, [
        criarElemento("div", {}, [
          criarElemento("h1", { textContent: saudacao }),
          criarElemento("p", {
            className: "epigrafe",
            textContent:
              "“Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência.” — Jeremias 3.15",
          }),
        ]),
        criarElemento(
          "button",
          {
            type: "button",
            className: "btn btn-primario",
            onClick: () => abrirModalRegistroRapido({ aoSalvar: carregarTudo }),
          },
          [criarIcone("plus"), "Registro rápido"]
        ),
      ]),
    ]);

    container.appendChild(cartaoBoasVindas);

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

    const gradeTotais = criarElemento("div", { className: "grade-cards" }, [
      criarElemento("section", { className: "cartao" }, [
        criarElemento("h2", { textContent: "Atos Pastorais" }),
        criarElemento("p", {
          className: "resumo-numero",
          textContent: carregando && !totais ? "—" : String(porGrupo.atos ?? 0),
        }),
        criarElemento("a", { href: "#/atos", textContent: `Abrir Atos de ${anoSelecionado}` }),
      ]),
      criarElemento("section", { className: "cartao" }, [
        criarElemento("h2", { textContent: "Doutrinação" }),
        criarElemento("p", {
          className: "resumo-numero",
          textContent: carregando && !totais ? "—" : String(porGrupo.doutrinacao ?? 0),
        }),
        criarElemento("a", { href: "#/doutrinacao", textContent: `Abrir Doutrinação de ${anoSelecionado}` }),
      ]),
      criarElemento("section", { className: "cartao" }, [
        criarElemento("h2", { textContent: "Visitas" }),
        criarElemento("p", {
          className: "resumo-numero",
          textContent: carregando && !totais ? "—" : String(porGrupo.visitas ?? 0),
        }),
        criarElemento("a", { href: "#/visitas", textContent: `Abrir Visitas de ${anoSelecionado}` }),
      ]),
    ]);

    container.appendChild(gradeTotais);

    // Progresso do relatório do ano
    const progresso = calcularProgressoRelatorio(relatorio);
    container.appendChild(
      criarElemento("section", { className: "cartao" }, [
        criarElemento("div", { className: "cartao-cabecalho" }, [
          criarElemento("h2", { textContent: `Progresso do relatório (${anoSelecionado})` }),
          criarElemento("span", {
            className: "badge-progresso",
            textContent: `${progresso.preenchidos} de ${progresso.total} (${progresso.percentual}%)`,
          }),
        ]),
        criarElemento("div", { className: "progresso-barra" }, [
          criarElemento("div", {
            className: "progresso-preenchimento",
            style: `width: ${progresso.percentual}%`,
          }),
        ]),
        criarElemento("div", { className: "acoes-linha" }, [
          criarElemento("a", { href: "#/relatorio", className: "btn btn-secundario", textContent: "Continuar relatório" }),
          criarElemento("a", { href: "#/identificacao", className: "btn btn-texto", textContent: "Identificação e Campo" }),
        ]),
      ])
    );

    // Últimos lançamentos
    const blocoRecentes = criarElemento("section", { className: "cartao" }, [
      criarElemento("div", { className: "cartao-cabecalho" }, [
        criarElemento("h2", { textContent: `Últimos lançamentos (${anoSelecionado})` }),
        criarElemento("a", { href: "#/atos", textContent: "Ver todos" }),
      ]),
    ]);

    if (recentes.length === 0) {
      blocoRecentes.appendChild(
        criarElemento("div", {
          className: "estado-vazio",
          textContent: `Nenhum lançamento registrado em ${anoSelecionado} ainda.`,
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

    // Cartão compacto de perfil do ministro
    const inputNome = criarElemento("input", {
      id: "perfil-nome",
      type: "text",
      value: pastor?.nome || "",
      placeholder: "Rev. Nome Completo",
      autocomplete: "name",
    });

    const formPerfil = criarElemento("form", { className: "login-form" }, [
      criarElemento("div", { className: "campo" }, [
        criarElemento("label", { for: "perfil-nome", textContent: "Nome do ministro" }),
        inputNome,
      ]),
      criarElemento("p", {
        className: "texto-suave",
        textContent: pastor?.email ? `E-mail autenticado: ${pastor.email}` : "Carregando conta...",
      }),
      criarElemento("div", { className: "acoes-linha" }, [
        criarElemento("button", {
          type: "submit",
          className: "btn btn-secundario",
          disabled: salvandoPerfil || !pastor,
          textContent: salvandoPerfil ? "Salvando..." : "Salvar nome",
        }),
      ]),
    ]);

    formPerfil.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const nome = inputNome.value.trim();
      if (!nome) {
        mostrarToast("Informe o nome do ministro.");
        return;
      }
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

  carregarTudo();
}
