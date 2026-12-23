import { atualizarPerfilPastor, obterPerfilPastor } from "../api.js";
import { criarElemento, mostrarToast } from "../components/ui.js";
import { atualizarEstado, obterEstado } from "../store.js";

export function renderizarInicio(container) {
  let erroCarregamento = "";
  let salvandoPerfil = false;

  async function carregarPerfil() {
    const { pastor } = obterEstado();
    if (pastor) {
      desenhar();
      return;
    }

    erroCarregamento = "";
    desenhar();
    try {
      const perfil = await obterPerfilPastor();
      atualizarEstado({ pastor: perfil });
    } catch (erro) {
      erroCarregamento = erro.message;
    }
    desenhar();
  }

  function desenhar() {
    container.replaceChildren();
    const { pastor, anoSelecionado } = obterEstado();

    const saudacao = pastor?.nome
      ? `Bem-vindo, ${pastor.nome}`
      : "Bem-vindo ao Relatório Pastoral";

    const cartaoBoasVindas = criarElemento("section", { className: "cartao cartao-faixa" }, [
      criarElemento("h1", { textContent: saudacao }),
      criarElemento("p", {
        className: "epigrafe",
        textContent:
          "“Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência.” — Jeremias 3.15",
      }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: `Ano selecionado: ${anoSelecionado}. A fundação do sistema está ativa e pronta para receber os módulos de lançamentos e relatório nas próximas fases.`,
      }),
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

    const grade = criarElemento("div", { className: "grade-cards" });

    // Cartão de perfil (/api/v1/me) para validar autenticação ponta a ponta na Fase 1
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
        textContent: pastor?.email ? `E-mail autenticado: ${pastor.email}` : "Carregando dados da conta...",
      }),
      criarElemento("button", {
        type: "submit",
        className: "btn btn-primario",
        disabled: salvandoPerfil || !pastor,
        textContent: salvandoPerfil ? "Salvando..." : "Salvar nome",
      }),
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

    grade.append(
      criarElemento("section", { className: "cartao" }, [
        criarElemento("h2", { textContent: "Sua conta" }),
        formPerfil,
      ]),
      criarElemento("section", { className: "cartao" }, [
        criarElemento("h2", { textContent: "Lançamentos do ano" }),
        criarElemento("p", {
          className: "texto-suave",
          textContent:
            "Atos Pastorais, Doutrinação e Visitas estarão disponíveis na Fase 2, com registro rápido em menos de 10 segundos.",
        }),
      ]),
      criarElemento("section", { className: "cartao" }, [
        criarElemento("h2", { textContent: "Relatório e PDF" }),
        criarElemento("p", {
          className: "texto-suave",
          textContent:
            "As seções I a V, anotações anuais e a emissão do PDF oficial (CSM/IPB 2022 v2.0) serão entregues nas Fases 3 e 4.",
        }),
      ])
    );

    container.appendChild(grade);
  }

  carregarPerfil();
}
