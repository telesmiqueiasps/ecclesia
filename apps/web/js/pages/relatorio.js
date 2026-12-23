import { obterRelatorio } from "../api.js";
import { criarElemento } from "../components/ui.js";
import {
  ABERTURA_PARTE_III,
  SECOES_AVALIACAO,
  calcularProgressoRelatorio,
} from "../dados-relatorio.js";
import { obterEstado } from "../store.js";

function statusDot(texto, estado = "neutro") {
  const classeDot = estado === "neutro" ? "status-dot" : `status-dot ${estado}`;
  return criarElemento("span", { className: "status-dot-label" }, [
    criarElemento("span", { className: classeDot, "aria-hidden": "true" }),
    texto,
  ]);
}

export function renderizarRelatorioHub(container) {
  let relatorio = null;
  let carregando = true;
  let erro = "";

  async function carregar() {
    const { anoSelecionado } = obterEstado();
    carregando = true;
    erro = "";
    desenhar();
    try {
      relatorio = await obterRelatorio(anoSelecionado);
    } catch (e) {
      erro = e.message || "Não foi possível carregar o relatório.";
    } finally {
      carregando = false;
      desenhar();
    }
  }

  function desenhar() {
    container.replaceChildren();
    const { anoSelecionado } = obterEstado();

    const progresso = calcularProgressoRelatorio(relatorio);
    const finalizado = relatorio?.status === "finalizado";

    // Cabeçalho de progresso limpo (sem faixa verde-limão)
    container.appendChild(
      criarElemento("header", { className: "pagina-cabecalho" }, [
        criarElemento("div", { className: "pagina-cabecalho-topo" }, [
          criarElemento("h1", { textContent: `Relatório ${anoSelecionado}` }),
          statusDot(
            `${finalizado ? "Finalizado" : "Rascunho"} · ${progresso.percentual}%`,
            finalizado ? "concluido" : "ativo"
          ),
        ]),
        criarElemento("p", { className: "texto-suave", textContent: ABERTURA_PARTE_III.titulo }),
        criarElemento("p", { className: "epigrafe", textContent: `“${ABERTURA_PARTE_III.epigrafe}”` }),
      ])
    );

    container.appendChild(
      criarElemento("div", {
        className: "progresso-barra",
        role: "progressbar",
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": String(progresso.percentual),
      }, [
        criarElemento("div", {
          className: "progresso-preenchimento",
          style: `width: ${progresso.percentual}%`,
        }),
      ])
    );

    if (erro) {
      container.appendChild(
        criarElemento("div", { className: "alerta alerta-erro", role: "alert", textContent: erro })
      );
    }

    if (carregando && !relatorio) {
      container.appendChild(
        criarElemento("div", { className: "grade-cards" }, [
          criarElemento("div", { className: "esqueleto" }),
          criarElemento("div", { className: "esqueleto" }),
          criarElemento("div", { className: "esqueleto" }),
        ])
      );
      return;
    }

    const ident = relatorio?.identificacao || {};
    const campo = relatorio?.campo || {};
    const identOk = Boolean(ident.nome && ident.presbiterio);
    const campoOk = (campo.igrejas?.length || 0) > 0 || (campo.congregacoes?.length || 0) > 0;

    const blocoIdentificacao = criarElemento("a", { href: "#/identificacao", className: "cartao-secao" }, [
      criarElemento("div", { className: "cartao-secao-topo" }, [
        criarElemento("span", { className: "badge-letra", textContent: "I–II" }),
        statusDot(identOk && campoOk ? "Concluído" : "Em andamento", identOk && campoOk ? "concluido" : "aviso"),
      ]),
      criarElemento("h3", { textContent: "Identificação e Campo" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Sínodo, Presbitério, dados do ministro, igrejas e congregações.",
      }),
    ]);

    const cartoesSecoes = Object.values(SECOES_AVALIACAO).map((sec) => {
      const resp = relatorio?.avaliacoes?.[sec.letra]?.respondidas ?? 0;
      const estado = resp === 5 ? "concluido" : resp > 0 ? "ativo" : "neutro";
      return criarElemento("a", { href: `#/secao/${sec.letra}`, className: "cartao-secao" }, [
        criarElemento("div", { className: "cartao-secao-topo" }, [
          criarElemento("span", { className: "badge-letra", textContent: sec.letra }),
          statusDot(`${resp} de 5`, estado),
        ]),
        criarElemento("h3", { textContent: sec.titulo }),
        criarElemento("p", { className: "epigrafe", textContent: `“${sec.epigrafe}”` }),
      ]);
    });

    const art37Ok = Boolean(relatorio?.ministerio_art37?.trim() || relatorio?.atuacao_conciliar?.trim());
    const cartaoMinisterio = criarElemento("a", { href: "#/ministerio", className: "cartao-secao" }, [
      criarElemento("div", { className: "cartao-secao-topo" }, [
        criarElemento("span", { className: "badge-letra", textContent: "Art. 37" }),
        statusDot(art37Ok ? "Preenchido" : "Em aberto", art37Ok ? "concluido" : "neutro"),
      ]),
      criarElemento("h3", { textContent: "Ministério e Concílios" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Artigo 37 da CI/IPB e atuação em Comissões, Secretarias e Juntas.",
      }),
    ]);

    const ivOk = Boolean(
      relatorio?.outras_atividades?.trim() ||
        relatorio?.outras_atividades_resultado ||
        relatorio?.outras_informacoes?.trim() ||
        (relatorio?.local?.trim() && relatorio?.data_assinatura)
    );
    const cartaoOutras = criarElemento("a", { href: "#/outras", className: "cartao-secao" }, [
      criarElemento("div", { className: "cartao-secao-topo" }, [
        criarElemento("span", { className: "badge-letra", textContent: "IV–V" }),
        statusDot(ivOk ? "Preenchido" : "Em aberto", ivOk ? "concluido" : "neutro"),
      ]),
      criarElemento("h3", { textContent: "Outras Atividades e Fechamento" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Seções IV e V, escala de resultados, local e data para assinatura.",
      }),
    ]);

    const cartaoEmitir = criarElemento("a", { href: "#/emitir", className: "cartao-secao" }, [
      criarElemento("div", { className: "cartao-secao-topo" }, [
        criarElemento("span", { className: "badge-letra", textContent: "PDF" }),
        statusDot(finalizado ? "Finalizado" : "Rascunho", finalizado ? "concluido" : "ativo"),
      ]),
      criarElemento("h3", { textContent: "Emitir Relatório (PDF)" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Conferir pendências, pré-visualizar, finalizar e baixar o PDF oficial.",
      }),
    ]);

    container.appendChild(
      criarElemento("div", { className: "grade-cards" }, [
        blocoIdentificacao,
        ...cartoesSecoes,
        cartaoMinisterio,
        cartaoOutras,
        cartaoEmitir,
      ])
    );
  }

  carregar();
}
