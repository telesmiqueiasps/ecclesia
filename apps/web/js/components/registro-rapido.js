import { listarCategorias } from "../api.js";
import {
  enfileirarExclusaoLancamento,
  enfileirarOperacao,
  lerCache,
  salvarCache,
  sincronizarFila,
} from "../offline.js";
import { atualizarEstado, dataPadraoParaAno, gerarUuid, obterEstado } from "../store.js";
import { criarElemento, criarIcone, mostrarToast } from "./ui.js";

const ROTULO_GRUPO = {
  atos: "Atos Pastorais",
  doutrinacao: "Doutrinação",
  visitas: "Visitas",
};

export async function garantirCategoriasCarregadas() {
  const { categorias } = obterEstado();
  if (categorias && categorias.length > 0) {
    return categorias;
  }
  const emCache = await lerCache("categorias");
  if (navigator.onLine) {
    try {
      const lista = await listarCategorias();
      atualizarEstado({ categorias: lista });
      await salvarCache("categorias", lista);
      return lista;
    } catch (erro) {
      if (emCache && emCache.length > 0) {
        atualizarEstado({ categorias: emCache });
        return emCache;
      }
      throw erro;
    }
  }
  if (emCache && emCache.length > 0) {
    atualizarEstado({ categorias: emCache });
    return emCache;
  }
  throw new Error("Sem conexão e sem categorias em cache local.");
}

export async function abrirModalRegistroRapido(opcoes = {}) {
  const {
    grupoPadrao = null,
    categoriaPadrao = null,
    lancamentoEdicao = null,
    aoSalvar = null,
  } = opcoes;

  let categorias = [];
  try {
    categorias = await garantirCategoriasCarregadas();
  } catch (erro) {
    mostrarToast(erro.message || "Não foi possível carregar as categorias.");
    return;
  }

  const anterior = document.getElementById("modal-registro-rapido");
  if (anterior) anterior.remove();

  const { anoSelecionado } = obterEstado();
  const editando = Boolean(lancamentoEdicao);
  const idAlvo = editando ? lancamentoEdicao.id : gerarUuid();

  let categoriaInicial =
    lancamentoEdicao?.categoria_codigo ||
    categoriaPadrao ||
    (grupoPadrao ? categorias.find((c) => c.grupo === grupoPadrao)?.codigo : null) ||
    categorias[0]?.codigo ||
    "";

  const overlay = criarElemento("div", {
    id: "modal-registro-rapido",
    className: "modal-overlay",
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": "titulo-modal-registro",
  });

  function fechar() {
    document.removeEventListener("keydown", aoPressionarEsc);
    overlay.remove();
  }

  function aoPressionarEsc(evento) {
    if (evento.key === "Escape") fechar();
  }
  document.addEventListener("keydown", aoPressionarEsc);

  overlay.addEventListener("click", (evento) => {
    if (evento.target === overlay) fechar();
  });

  const selectCategoria = criarElemento("select", { id: "reg-categoria", required: true });
  for (const grupo of ["atos", "doutrinacao", "visitas"]) {
    const itensGrupo = categorias.filter((c) => c.grupo === grupo);
    if (!itensGrupo.length) continue;
    const optgroup = criarElemento("optgroup", { label: ROTULO_GRUPO[grupo] || grupo });
    for (const cat of itensGrupo) {
      optgroup.appendChild(
        criarElemento("option", {
          value: cat.codigo,
          selected: cat.codigo === categoriaInicial,
          textContent: cat.rotulo,
        })
      );
    }
    selectCategoria.appendChild(optgroup);
  }

  const inputQtd = criarElemento("input", {
    id: "reg-quantidade",
    type: "number",
    min: "1",
    max: "100000",
    step: "1",
    required: true,
    value: String(lancamentoEdicao?.quantidade || 1),
  });

  const btnMenos = criarElemento(
    "button",
    {
      type: "button",
      className: "btn btn-secundario",
      "aria-label": "Diminuir quantidade",
      onClick: () => {
        const atual = Math.max(1, Number.parseInt(inputQtd.value, 10) || 1);
        inputQtd.value = String(Math.max(1, atual - 1));
      },
    },
    [criarIcone("minus")]
  );

  const btnMais = criarElemento(
    "button",
    {
      type: "button",
      className: "btn btn-secundario",
      "aria-label": "Aumentar quantidade",
      onClick: () => {
        const atual = Math.max(1, Number.parseInt(inputQtd.value, 10) || 1);
        inputQtd.value = String(atual + 1);
      },
    },
    [criarIcone("plus")]
  );

  const inputData = criarElemento("input", {
    id: "reg-data",
    type: "date",
    required: true,
    value: lancamentoEdicao?.data || dataPadraoParaAno(anoSelecionado),
  });

  const inputObs = criarElemento("input", {
    id: "reg-observacao",
    type: "text",
    maxlength: "1000",
    value: lancamentoEdicao?.observacao || "",
    placeholder: "Opcional (ex.: saldo inicial ou breve descrição)",
  });

  const avisoCategoria = criarElemento("p", { className: "dica-campo" });
  function atualizarAvisoCategoria() {
    const cod = selectCategoria.value;
    if (cod === "profissao_fe_batismo") {
      avisoCategoria.textContent =
        "Categoria independente: não lance o mesmo ato novamente em Profissões de Fé ou Batismos Infantis.";
    } else if (cod === "outros") {
      avisoCategoria.textContent = "Informe na observação uma breve descrição da atividade.";
    } else {
      avisoCategoria.textContent = "Para acumulado anterior ao uso do sistema, escreva “saldo inicial”.";
    }
  }
  selectCategoria.addEventListener("change", atualizarAvisoCategoria);
  atualizarAvisoCategoria();

  const areaErro = criarElemento("div", { className: "alerta alerta-erro", role: "alert", hidden: true });
  const btnSalvar = criarElemento("button", {
    type: "submit",
    className: "btn btn-primario",
    textContent: editando ? "Salvar alterações" : "Salvar lançamento",
  });

  const form = criarElemento("form", { className: "login-form" }, [
    areaErro,
    criarElemento("div", { className: "campo" }, [
      criarElemento("label", { for: "reg-categoria", textContent: "Categoria" }),
      selectCategoria,
      avisoCategoria,
    ]),
    criarElemento("div", { className: "campo" }, [
      criarElemento("label", { for: "reg-quantidade", textContent: "Quantidade" }),
      criarElemento("div", { className: "stepper-qtd" }, [btnMenos, inputQtd, btnMais]),
    ]),
    criarElemento("div", { className: "campo" }, [
      criarElemento("label", { for: "reg-data", textContent: "Data" }),
      inputData,
    ]),
    criarElemento("div", { className: "campo" }, [
      criarElemento("label", { for: "reg-observacao", textContent: "Observação (opcional)" }),
      inputObs,
      criarElemento("p", {
        className: "dica-privacidade",
        textContent: "Não registre nomes nem detalhes confidenciais.",
      }),
    ]),
    criarElemento("div", { className: "acoes-linha" }, [
      btnSalvar,
      criarElemento("button", {
        type: "button",
        className: "btn btn-secundario",
        textContent: "Cancelar",
        onClick: fechar,
      }),
    ]),
  ]);

  form.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    areaErro.hidden = true;

    const quantidade = Number.parseInt(inputQtd.value, 10);
    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      areaErro.textContent = "Informe uma quantidade maior que zero.";
      areaErro.hidden = false;
      return;
    }

    if (!inputData.value) {
      areaErro.textContent = "Informe a data do lançamento.";
      areaErro.hidden = false;
      return;
    }

    btnSalvar.disabled = true;
    btnSalvar.textContent = "Salvando...";

    try {
      const catObj = categorias.find((c) => c.codigo === selectCategoria.value);
      const dadosPayload = {
        categoria_codigo: selectCategoria.value,
        data: inputData.value,
        quantidade,
        observacao: inputObs.value.trim() || null,
      };

      // Vai primeiro para a fila no IndexedDB (garante zero perda offline) e depois sincroniza
      await enfileirarOperacao({
        chave: `lancamento:${idAlvo}`,
        tipo: "lancamento_salvar",
        payload: {
          id: idAlvo,
          dados: dadosPayload,
          grupo: catObj?.grupo || "",
          categoria_rotulo: catObj?.rotulo || selectCategoria.value,
          quantidadeAnterior: editando ? lancamentoEdicao.quantidade : 0,
        },
      });

      const resSync = await sincronizarFila({ silencioso: true });
      const ficouOffline = resSync.pendentes > 0;

      fechar();
      if (aoSalvar) await aoSalvar();

      const rotuloCat = catObj?.rotulo || selectCategoria.value;
      if (editando) {
        mostrarToast(ficouOffline ? "Alteração salva offline." : "Lançamento atualizado.");
      } else {
        const msg = ficouOffline
          ? `Salvo offline: ${quantidade} × ${rotuloCat}`
          : `Registrado: ${quantidade} × ${rotuloCat}`;
        mostrarToast(msg, {
          duracaoMs: 5000,
          acaoRotulo: "Desfazer",
          aoAcionar: async () => {
            try {
              await enfileirarExclusaoLancamento(idAlvo);
              await sincronizarFila({ silencioso: true });
              if (aoSalvar) await aoSalvar();
              mostrarToast("Lançamento desfeito.");
            } catch (erroDesfazer) {
              mostrarToast(erroDesfazer.message || "Não foi possível desfazer.");
            }
          },
        });
      }
    } catch (erro) {
      areaErro.textContent = erro.message || "Não foi possível salvar o lançamento.";
      areaErro.hidden = false;
      btnSalvar.disabled = false;
      btnSalvar.textContent = editando ? "Salvar alterações" : "Salvar lançamento";
    }
  });

  const painel = criarElemento("div", { className: "modal-painel" }, [
    criarElemento("div", { className: "sheet-alca", "aria-hidden": "true" }),
    criarElemento("div", { className: "modal-cabecalho" }, [
      criarElemento("h2", {
        id: "titulo-modal-registro",
        textContent: editando ? "Editar lançamento" : "Registro rápido",
      }),
      criarElemento(
        "button",
        {
          type: "button",
          className: "btn-icone",
          "aria-label": "Fechar",
          onClick: fechar,
        },
        [criarIcone("close")]
      ),
    ]),
    form,
  ]);

  overlay.appendChild(painel);
  document.body.appendChild(overlay);
  selectCategoria.focus();
}
