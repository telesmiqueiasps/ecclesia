import { atualizarAnotacao, criarAnotacao, excluirAnotacao, listarAnotacoes } from "../api.js";
import { enfileirarOperacao, lerCache, salvarCache, sincronizarFila } from "../offline.js";
import { dataPadraoParaAno, formatarDataBr, gerarUuid } from "../store.js";
import { criarElemento, criarIcone, mostrarToast } from "./ui.js";

export function criarControladorAnotacoes({ ano, secao, titulo = "Anotações do ano" }) {
  let lista = [];
  let carregando = true;
  let editandoId = null;
  const containers = new Set();

  const chaveCache = `anotacoes:${ano}:${secao}`;

  async function carregar() {
    carregando = true;
    redesenharTodos();
    try {
      if (navigator.onLine) {
        lista = await listarAnotacoes({ ano, secao });
        await salvarCache(chaveCache, lista);
      } else {
        lista = (await lerCache(chaveCache)) || [];
      }
    } catch (erro) {
      const emCache = await lerCache(chaveCache);
      if (emCache) {
        lista = emCache;
      } else {
        mostrarToast(erro.message || "Não foi possível carregar as anotações.");
      }
    } finally {
      carregando = false;
      redesenharTodos();
    }
  }

  function desenharEm(container) {
    container.replaceChildren();

    const textarea = criarElemento("textarea", {
      className: "campo-longo",
      rows: "3",
      placeholder: "Registre uma lembrança ou fato relevante ao longo do ano...",
      "aria-label": "Nova anotação",
    });

    const btnAdicionar = criarElemento("button", {
      type: "submit",
      className: "btn btn-primario",
      textContent: "Adicionar anotação",
    });

    const formNova = criarElemento("form", { className: "login-form" }, [textarea, btnAdicionar]);
    formNova.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const texto = textarea.value.trim();
      if (!texto) return;

      btnAdicionar.disabled = true;
      btnAdicionar.textContent = "Salvando...";
      const payload = { ano, secao, texto, data: dataPadraoParaAno(ano) };
      try {
        if (navigator.onLine) {
          await criarAnotacao(payload);
          textarea.value = "";
          await carregar();
          mostrarToast("Anotação salva.");
        } else {
          const tempId = gerarUuid();
          await enfileirarOperacao({
            chave: `anotacao:${tempId}`,
            tipo: "anotacao_criar",
            payload,
          });
          lista = [{ id: tempId, ...payload, pendente: true }, ...lista];
          await salvarCache(chaveCache, lista);
          textarea.value = "";
          redesenharTodos();
          mostrarToast("Anotação salva offline.");
          sincronizarFila({ silencioso: true });
        }
      } catch (erro) {
        mostrarToast(erro.message || "Não foi possível salvar a anotação.");
        btnAdicionar.disabled = false;
        btnAdicionar.textContent = "Adicionar anotação";
      }
    });

    container.append(
      criarElemento("div", { className: "cartao-cabecalho" }, [
        criarElemento("h2", { textContent: titulo }),
        criarElemento("span", { className: "badge-progresso", textContent: String(lista.length) }),
      ]),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Anotações rápidas feitas durante o ano para apoiar suas respostas finais.",
      }),
      formNova
    );

    if (carregando && lista.length === 0) {
      container.appendChild(criarElemento("p", { className: "texto-suave", textContent: "Carregando..." }));
      return;
    }

    if (lista.length === 0) {
      container.appendChild(
        criarElemento("div", {
          className: "estado-vazio",
          textContent: "Nenhuma anotação nesta seção ainda.",
        })
      );
      return;
    }

    const ul = criarElemento(
      "ul",
      { className: "lista-anotacoes" },
      lista.map((anot) => {
        if (editandoId === anot.id) {
          const inputEdit = criarElemento("textarea", {
            className: "campo-longo",
            rows: "3",
          });
          inputEdit.value = anot.texto;

          const formEdit = criarElemento("form", { className: "item-anotacao" }, [
            inputEdit,
            criarElemento("div", { className: "acoes-linha" }, [
              criarElemento("button", {
                type: "submit",
                className: "btn btn-primario",
                textContent: "Salvar",
              }),
              criarElemento("button", {
                type: "button",
                className: "btn btn-secundario",
                textContent: "Cancelar",
                onClick: () => {
                  editandoId = null;
                  redesenharTodos();
                },
              }),
            ]),
          ]);

          formEdit.addEventListener("submit", async (e) => {
            e.preventDefault();
            const novoTexto = inputEdit.value.trim();
            if (!novoTexto) return;
            try {
              await atualizarAnotacao(anot.id, { texto: novoTexto });
              editandoId = null;
              await carregar();
              mostrarToast("Anotação atualizada.");
            } catch (erro) {
              mostrarToast(erro.message || "Não foi possível atualizar.");
            }
          });
          return criarElemento("li", {}, [formEdit]);
        }

        return criarElemento("li", { className: "item-anotacao" }, [
          criarElemento("p", { className: "item-anotacao-texto", textContent: anot.texto }),
          criarElemento("div", { className: "item-anotacao-rodape" }, [
            criarElemento("span", { textContent: formatarDataBr(anot.data) }),
            criarElemento("div", { className: "item-historico-acoes" }, [
              criarElemento(
                "button",
                {
                  type: "button",
                  className: "btn-icone",
                  "aria-label": "Editar anotação",
                  onClick: () => {
                    editandoId = anot.id;
                    redesenharTodos();
                  },
                },
                [criarIcone("edit")]
              ),
              criarElemento(
                "button",
                {
                  type: "button",
                  className: "btn-icone perigo",
                  "aria-label": "Excluir anotação",
                  onClick: async () => {
                    if (!window.confirm("Excluir esta anotação?")) return;
                    try {
                      await excluirAnotacao(anot.id);
                      await carregar();
                      mostrarToast("Anotação excluída.");
                    } catch (erro) {
                      mostrarToast(erro.message || "Não foi possível excluir.");
                    }
                  },
                },
                [criarIcone("trash")]
              ),
            ]),
          ]),
        ]);
      })
    );

    container.appendChild(ul);
  }

  function redesenharTodos() {
    for (const c of containers) {
      if (document.body.contains(c)) {
        desenharEm(c);
      } else {
        containers.delete(c);
      }
    }
    const badgeMobile = document.querySelector("[data-badge-anotacoes-mobile]");
    if (badgeMobile) {
      badgeMobile.textContent = `Anotações (${lista.length})`;
    }
  }

  function montarPainelDesktop() {
    const painel = criarElemento("aside", {
      className: "cartao painel-anotacoes-desktop",
      "aria-label": titulo,
    });
    containers.add(painel);
    desenharEm(painel);
    return painel;
  }

  function abrirGavetaMobile() {
    const existente = document.getElementById("gaveta-anotacoes-mobile");
    if (existente) existente.remove();

    const corpo = criarElemento("div", { className: "login-form" });
    containers.add(corpo);
    desenharEm(corpo);

    const overlay = criarElemento("div", {
      id: "gaveta-anotacoes-mobile",
      className: "modal-overlay",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": titulo,
    });

    const fechar = () => {
      containers.delete(corpo);
      overlay.remove();
    };

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) fechar();
    });

    const painel = criarElemento("div", { className: "modal-painel" }, [
      criarElemento("div", { className: "sheet-alca", "aria-hidden": "true" }),
      criarElemento("div", { className: "modal-cabecalho" }, [
        criarElemento("h2", { textContent: titulo }),
        criarElemento(
          "button",
          {
            type: "button",
            className: "btn-icone",
            "aria-label": "Fechar anotações",
            onClick: fechar,
          },
          [criarIcone("close")]
        ),
      ]),
      corpo,
    ]);

    overlay.appendChild(painel);
    document.body.appendChild(overlay);
  }

  function criarBotaoMobile() {
    return criarElemento("button", {
      type: "button",
      className: "btn btn-secundario btn-abrir-anotacoes-mobile",
      "data-badge-anotacoes-mobile": "true",
      textContent: `Anotações (${lista.length})`,
      onClick: abrirGavetaMobile,
    });
  }

  carregar();

  return {
    montarPainelDesktop,
    criarBotaoMobile,
  };
}
