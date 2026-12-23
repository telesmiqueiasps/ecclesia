import { atualizarRelatorio, obterRelatorio } from "../api.js";
import { criarElemento, criarIcone, mostrarToast } from "../components/ui.js";
import { CAMPOS_SIM_NAO_IDENTIFICACAO } from "../dados-relatorio.js";
import { obterEstado } from "../store.js";

const ESTADOS_CIVIS = ["Casado", "Solteiro", "Viúvo", "Divorciado"];
const DEDICACOES = ["Integral", "Parcial"];
const FERIAS_OPCOES = ["Regular", "Parcial", "Não teve"];

function criarEditorLista({ rotulo, itensIniciais, placeholder, aoAlterar }) {
  let itens = [...(itensIniciais || [])];
  if (itens.length === 0) itens = [""];

  const wrapper = criarElemento("div", { className: "campo" });

  function desenhar() {
    wrapper.replaceChildren();
    wrapper.appendChild(criarElemento("label", { textContent: rotulo }));

    const listaEl = criarElemento("div", { className: "lista-dinamica" });

    itens.forEach((valor, indice) => {
      const input = criarElemento("input", {
        type: "text",
        value: valor,
        placeholder,
        "aria-label": `${rotulo} ${indice + 1}`,
      });
      input.addEventListener("input", () => {
        itens[indice] = input.value;
        aoAlterar(itens);
      });

      const btnRemover = criarElemento(
        "button",
        {
          type: "button",
          className: "btn-icone perigo",
          "aria-label": `Remover ${rotulo} ${indice + 1}`,
          onClick: () => {
            itens.splice(indice, 1);
            if (itens.length === 0) itens = [""];
            aoAlterar(itens);
            desenhar();
          },
        },
        [criarIcone("trash")]
      );

      listaEl.appendChild(criarElemento("div", { className: "lista-dinamica-linha" }, [input, btnRemover]));
    });

    const btnAdd = criarElemento(
      "button",
      {
        type: "button",
        className: "btn btn-secundario",
        onClick: () => {
          itens.push("");
          desenhar();
        },
      },
      [criarIcone("plus"), `Adicionar em ${rotulo}`]
    );

    wrapper.append(listaEl, criarElemento("div", { className: "acoes-linha" }, [btnAdd]));
  }

  desenhar();
  return wrapper;
}

export function renderizarIdentificacao(container) {
  let relatorio = null;
  let carregando = true;
  let salvando = false;
  let erro = "";

  // Estado editável em memória
  let ident = {};
  let campo = { igrejas: [], congregacoes: [] };

  async function carregar() {
    const { anoSelecionado } = obterEstado();
    carregando = true;
    erro = "";
    desenhar();
    try {
      relatorio = await obterRelatorio(anoSelecionado);
      ident = { ...(relatorio.identificacao || {}) };
      campo = {
        igrejas: [...(relatorio.campo?.igrejas || [])],
        congregacoes: [...(relatorio.campo?.congregacoes || [])],
      };
    } catch (e) {
      erro = e.message || "Não foi possível carregar os dados.";
    } finally {
      carregando = false;
      desenhar();
    }
  }

  function campoTexto(chave, rotulo, opcoes = {}) {
    const { tipo = "text", placeholder = "", maxLength = null } = opcoes;
    const id = `ident-${chave}`;
    const input = criarElemento("input", {
      id,
      type: tipo,
      value: ident[chave] ?? "",
      placeholder,
      maxlength: maxLength ? String(maxLength) : undefined,
    });
    input.addEventListener("input", () => {
      ident[chave] = input.value.trim() === "" ? null : input.value;
    });
    return criarElemento("div", { className: "campo" }, [
      criarElemento("label", { for: id, textContent: rotulo }),
      input,
    ]);
  }

  function campoSelect(chave, rotulo, opcoesLista) {
    const id = `ident-${chave}`;
    const select = criarElemento(
      "select",
      {
        id,
        onChange: () => {
          ident[chave] = select.value || null;
        },
      },
      [
        criarElemento("option", { value: "", selected: !ident[chave], textContent: "Selecione..." }),
        ...opcoesLista.map((op) =>
          criarElemento("option", {
            value: op,
            selected: ident[chave] === op,
            textContent: op,
          })
        ),
      ]
    );
    return criarElemento("div", { className: "campo" }, [
      criarElemento("label", { for: id, textContent: rotulo }),
      select,
    ]);
  }

  function linhaSimNao(chave, rotulo) {
    const grupo = criarElemento("div", { className: "segmentado segmentado-2", role: "group", "aria-label": rotulo });

    function desenharBotoes() {
      grupo.replaceChildren(
        criarElemento("button", {
          type: "button",
          className: "segmentado-btn",
          "aria-pressed": ident[chave] === true ? "true" : "false",
          textContent: "Sim",
          onClick: () => {
            ident[chave] = true;
            desenharBotoes();
          },
        }),
        criarElemento("button", {
          type: "button",
          className: "segmentado-btn",
          "aria-pressed": ident[chave] === false ? "true" : "false",
          textContent: "Não",
          onClick: () => {
            ident[chave] = false;
            desenharBotoes();
          },
        })
      );
    }

    desenharBotoes();
    return criarElemento("div", { className: "linha-sim-nao" }, [
      criarElemento("span", { textContent: rotulo }),
      grupo,
    ]);
  }

  function desenhar() {
    container.replaceChildren();
    const { anoSelecionado } = obterEstado();

    container.appendChild(
      criarElemento("section", { className: "cartao cartao-faixa" }, [
        criarElemento("div", { className: "cartao-cabecalho" }, [
          criarElemento("div", {}, [
            criarElemento("h1", { textContent: "Identificação e Campo de Trabalho" }),
            criarElemento("p", {
              className: "texto-suave",
              textContent: `Dados do relatório de ${anoSelecionado} (herdados automaticamente ao iniciar o próximo ano).`,
            }),
          ]),
          criarElemento("a", { href: "#/relatorio", className: "btn btn-secundario", textContent: "Voltar ao Relatório" }),
        ]),
      ])
    );

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (carregando && !relatorio) {
      container.appendChild(criarElemento("div", { className: "esqueleto" }));
      return;
    }

    const inputDep = criarElemento("input", {
      id: "ident-numero_dependentes",
      type: "number",
      min: "0",
      max: "50",
      value: ident.numero_dependentes ?? "",
    });
    inputDep.addEventListener("input", () => {
      const n = Number.parseInt(inputDep.value, 10);
      ident.numero_dependentes = Number.isNaN(n) ? null : n;
    });

    const btnSalvar = criarElemento("button", {
      type: "submit",
      className: "btn btn-primario",
      disabled: salvando || relatorio?.status === "finalizado",
      textContent: salvando ? "Salvando..." : "Salvar identificação e campo",
    });

    const form = criarElemento("form", { className: "login-form" }, [
      // Cabeçalho (5.1)
      criarElemento("section", { className: "cartao" }, [
        criarElemento("div", { className: "faixa-secao", textContent: "Cabeçalho do Relatório" }),
        criarElemento("div", { className: "grade-form grade-form-2" }, [
          campoTexto("sinodo", "Sínodo", { placeholder: "Ex.: Sínodo de São Paulo" }),
          campoTexto("sinodo_sigla", "Sigla do Sínodo", { placeholder: "Ex.: SSP", maxLength: 20 }),
          campoTexto("presbiterio", "Presbitério", { placeholder: "Ex.: Presbitério de Campinas" }),
          campoTexto("presbiterio_sigla", "Sigla do Presbitério", { placeholder: "Ex.: PCAM", maxLength: 20 }),
        ]),
      ]),

      // I. Identificação do Ministro (5.2)
      criarElemento("section", { className: "cartao" }, [
        criarElemento("div", { className: "faixa-secao", textContent: "I. Identificação do Ministro" }),
        criarElemento("div", { className: "grade-form grade-form-2" }, [
          campoTexto("nome", "Nome", { placeholder: "Rev. Nome Completo" }),
          campoTexto("aniversario", "Aniversário", { tipo: "date" }),
          campoTexto("email", "E-mail", { tipo: "email" }),
          campoSelect("estado_civil", "Estado civil", ESTADOS_CIVIS),
          campoTexto("conjuge", "Cônjuge"),
          criarElemento("div", { className: "campo" }, [
            criarElemento("label", { for: "ident-numero_dependentes", textContent: "Número de dependentes" }),
            inputDep,
          ]),
        ]),
        criarEditorLista({
          rotulo: "Filhos",
          itensIniciais: ident.filhos,
          placeholder: "Nome do filho(a)",
          aoAlterar: (lista) => {
            ident.filhos = lista;
          },
        }),
        criarElemento("div", { className: "grade-form grade-form-2" }, [
          campoTexto("endereco", "Endereço"),
          campoTexto("bairro", "Bairro"),
          campoTexto("cidade", "Cidade"),
          campoTexto("uf", "UF", { placeholder: "SP", maxLength: 2 }),
          campoTexto("cep", "CEP", { placeholder: "00000-000" }),
          campoSelect("dedicacao", "Dedicação ao ministério", DEDICACOES),
          campoSelect("ferias", "Férias", FERIAS_OPCOES),
        ]),
        criarElemento(
          "div",
          {},
          CAMPOS_SIM_NAO_IDENTIFICACAO.map((c) => linhaSimNao(c.chave, c.rotulo))
        ),
      ]),

      // II. Campo de Trabalho (5.3)
      criarElemento("section", { className: "cartao" }, [
        criarElemento("div", { className: "faixa-secao", textContent: "II. Campo de Trabalho" }),
        criarEditorLista({
          rotulo: "Igreja(s)",
          itensIniciais: campo.igrejas,
          placeholder: "Nome da igreja",
          aoAlterar: (lista) => {
            campo.igrejas = lista;
          },
        }),
        criarEditorLista({
          rotulo: "Congregação(ões)",
          itensIniciais: campo.congregacoes,
          placeholder: "Nome da congregação ou campo",
          aoAlterar: (lista) => {
            campo.congregacoes = lista;
          },
        }),
      ]),

      criarElemento("div", { className: "acoes-linha" }, [btnSalvar]),
    ]);

    form.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      salvando = true;
      desenhar();
      try {
        relatorio = await atualizarRelatorio(anoSelecionado, {
          identificacao: {
            ...ident,
            filhos: (ident.filhos || []).map((f) => f.trim()).filter(Boolean),
          },
          campo: {
            igrejas: (campo.igrejas || []).map((i) => i.trim()).filter(Boolean),
            congregacoes: (campo.congregacoes || []).map((c) => c.trim()).filter(Boolean),
          },
        });
        ident = { ...(relatorio.identificacao || {}) };
        campo = {
          igrejas: [...(relatorio.campo?.igrejas || [])],
          congregacoes: [...(relatorio.campo?.congregacoes || [])],
        };
        mostrarToast("Identificação e campo salvos.");
      } catch (e) {
        mostrarToast(e.message || "Não foi possível salvar.");
      } finally {
        salvando = false;
        desenhar();
      }
    });

    container.appendChild(form);
  }

  carregar();
}
