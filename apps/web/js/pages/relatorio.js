import { obterRelatorio } from "../api.js";
import { criarElemento } from "../components/ui.js";
import {
  ABERTURA_PARTE_III,
  SECOES_AVALIACAO,
  calcularProgressoRelatorio,
} from "../dados-relatorio.js";
import { obterEstado } from "../store.js";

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
    const statusTexto = relatorio?.status === "finalizado" ? "Finalizado" : "Rascunho";

    const barra = criarElemento("div", { className: "progresso-barra", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(progresso.percentual) }, [
      criarElemento("div", {
        className: "progresso-preenchimento",
        style: `width: ${progresso.percentual}%`,
      }),
    ]);

    const abertura = criarElemento("section", { className: "cartao cartao-faixa" }, [
      criarElemento("div", { className: "cartao-cabecalho" }, [
        criarElemento("h1", { textContent: `Relatório ${anoSelecionado}` }),
        criarElemento("span", { className: "badge-progresso", textContent: `${statusTexto} · ${progresso.percentual}%` }),
      ]),
      barra,
      criarElemento("h2", { textContent: ABERTURA_PARTE_III.titulo }),
      criarElemento("p", { className: "epigrafe", textContent: `“${ABERTURA_PARTE_III.epigrafe}”` }),
      criarElemento("p", { className: "texto-suave", textContent: ABERTURA_PARTE_III.apresentacao }),
    ]);

    container.appendChild(abertura);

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
    const identPreenchida = Boolean(ident.nome && ident.presbiterio);
    const campoPreenchido = (campo.igrejas?.length || 0) > 0 || (campo.congregacoes?.length || 0) > 0;

    // Seções I e II
    const blocoIdentificacao = criarElemento("a", { href: "#/identificacao", className: "cartao-secao" }, [
      criarElemento("div", { className: "cartao-secao-topo" }, [
        criarElemento("span", { className: "badge-letra", textContent: "I–II" }),
        criarElemento("span", {
          className: "badge-progresso",
          textContent: identPreenchida && campoPreenchido ? "Preenchido" : "Em andamento",
        }),
      ]),
      criarElemento("h3", { textContent: "Identificação e Campo de Trabalho" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Cabeçalho (Sínodo e Presbitério), dados pessoais do ministro, igrejas e congregações.",
      }),
    ]);

    // Seções A, B, C, D
    const cartoesSecoes = Object.values(SECOES_AVALIACAO).map((sec) => {
      const resp = relatorio?.avaliacoes?.[sec.letra]?.respondidas ?? 0;
      return criarElemento("a", { href: `#/secao/${sec.letra}`, className: "cartao-secao" }, [
        criarElemento("div", { className: "cartao-secao-topo" }, [
          criarElemento("span", { className: "badge-letra", textContent: sec.letra }),
          criarElemento("span", {
            className: "badge-progresso",
            textContent: `${resp} de 5 respondidas`,
          }),
        ]),
        criarElemento("h3", { textContent: sec.titulo }),
        criarElemento("p", { className: "epigrafe", textContent: `“${sec.epigrafe}”` }),
      ]);
    });

    const art37Ok = Boolean(relatorio?.ministerio_art37?.trim() || relatorio?.atuacao_conciliar?.trim());
    const cartaoMinisterio = criarElemento("a", { href: "#/ministerio", className: "cartao-secao" }, [
      criarElemento("div", { className: "cartao-secao-topo" }, [
        criarElemento("span", { className: "badge-letra", textContent: "37" }),
        criarElemento("span", {
          className: "badge-progresso",
          textContent: art37Ok ? "Preenchido" : "Opcional / Em aberto",
        }),
      ]),
      criarElemento("h3", { textContent: "Ministério e Concílios" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Artigo 37 da CI/IPB e atuação em Comissões, Secretarias, Juntas e Autarquias.",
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
        criarElemento("span", {
          className: "badge-progresso",
          textContent: ivOk ? "Preenchido" : "Em aberto",
        }),
      ]),
      criarElemento("h3", { textContent: "Outras Atividades, Informações e Fechamento" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Seções IV e V, escala de resultados, local e data para assinatura.",
      }),
    ]);

    const cartaoEmitir = criarElemento("a", { href: "#/emitir", className: "cartao-secao" }, [
      criarElemento("div", { className: "cartao-secao-topo" }, [
        criarElemento("span", { className: "badge-letra", textContent: "PDF" }),
        criarElemento("span", {
          className: "badge-progresso",
          textContent: relatorio?.status === "finalizado" ? "Finalizado" : "Rascunho",
        }),
      ]),
      criarElemento("h3", { textContent: "Emitir Relatório (PDF)" }),
      criarElemento("p", {
        className: "texto-suave",
        textContent: "Conferir pendências, pré-visualizar, finalizar versão oficial e baixar o PDF (CSM/IPB 2022 v2.0).",
      }),
    ]);

    const grade = criarElemento("div", { className: "grade-cards" }, [
      blocoIdentificacao,
      ...cartoesSecoes,
      cartaoMinisterio,
      cartaoOutras,
      cartaoEmitir,
    ]);

    container.appendChild(grade);
  }

  carregar();
}
