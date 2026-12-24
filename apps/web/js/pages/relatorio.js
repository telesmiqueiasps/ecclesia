import { obterRelatorio } from "../api.js";
import { criarElemento, criarIcone } from "../components/ui.js";
import {
  ABERTURA_PARTE_III,
  SECOES_AVALIACAO,
  calcularProgressoRelatorio,
} from "../dados-relatorio.js";
import { lerCache, salvarCache } from "../offline.js";
import { obterEstado } from "../store.js";

function statusDot(texto, estado = "neutro") {
  const classeDot = estado === "neutro" ? "status-dot" : `status-dot ${estado}`;
  return criarElemento("span", { className: "status-dot-label" }, [
    criarElemento("span", { className: classeDot, "aria-hidden": "true" }),
    texto,
  ]);
}

function criarTracinhosCinco(respondidas) {
  const barras = [];
  for (let i = 0; i < 5; i += 1) {
    barras.push(
      criarElemento("span", {
        className: i < respondidas ? "tracinho preenchido" : "tracinho",
        "aria-hidden": "true",
      })
    );
  }
  return criarElemento("div", { className: "tracinhos-5", "aria-hidden": "true" }, barras);
}

function proximaSecaoIncompleta(relatorio) {
  if (!relatorio) return "#/identificacao";

  const ident = relatorio.identificacao || {};
  const campo = relatorio.campo || {};
  const identOk = Boolean(ident.nome && ident.presbiterio);
  const campoOk = (campo.igrejas?.length || 0) > 0 || (campo.congregacoes?.length || 0) > 0;
  if (!identOk || !campoOk) return "#/identificacao";

  for (const letra of ["A", "B", "C", "D"]) {
    const resp = relatorio.avaliacoes?.[letra]?.respondidas ?? 0;
    if (resp < 5) return `#/secao/${letra}`;
  }

  const fechamentoOk = Boolean(relatorio.local?.trim() && relatorio.data_assinatura);
  if (!fechamentoOk) return "#/outras";

  return "#/emitir";
}

export function renderizarRelatorioHub(container) {
  let relatorio = null;
  let carregando = true;
  let erro = "";

  async function carregar() {
    const { anoSelecionado } = obterEstado();
    const chaveCache = `relatorio:${anoSelecionado}`;
    carregando = true;
    erro = "";
    desenhar();

    if (navigator.onLine) {
      try {
        relatorio = await obterRelatorio(anoSelecionado);
        await salvarCache(chaveCache, relatorio);
      } catch (e) {
        relatorio = await lerCache(chaveCache);
        if (!relatorio) erro = e.message || "Não foi possível carregar o relatório.";
      }
    } else {
      relatorio = await lerCache(chaveCache);
    }

    carregando = false;
    desenhar();
  }

  function desenhar() {
    container.replaceChildren();
    const { anoSelecionado } = obterEstado();

    const progresso = calcularProgressoRelatorio(relatorio);
    const finalizado = relatorio?.status === "finalizado";
    const destinoContinuar = proximaSecaoIncompleta(relatorio);

    container.appendChild(
      criarElemento("header", { className: "pagina-cabecalho" }, [
        criarElemento("h1", { textContent: `Relatório ${anoSelecionado}` }),
        criarElemento("p", { className: "texto-suave", textContent: ABERTURA_PARTE_III.titulo }),
      ])
    );

    // Topo: barra de progresso, percentual e botão primário "Continuar de onde parei"
    container.appendChild(
      criarElemento("section", { className: "cartao relatorio-topo-card" }, [
        criarElemento("div", { className: "relatorio-topo-linha" }, [
          statusDot(
            finalizado ? "Finalizado" : "Rascunho em andamento",
            finalizado ? "concluido" : "ativo"
          ),
          criarElemento("span", {
            className: "relatorio-percentual",
            textContent: `${progresso.percentual}% (${progresso.preenchidos} de ${progresso.total})`,
          }),
        ]),
        criarElemento(
          "div",
          {
            className: "progresso-barra",
            role: "progressbar",
            "aria-valuemin": "0",
            "aria-valuemax": "100",
            "aria-valuenow": String(progresso.percentual),
          },
          [
            criarElemento("div", {
              className: "progresso-preenchimento",
              style: `width: ${progresso.percentual}%`,
            }),
          ]
        ),
        criarElemento("div", { className: "acoes-linha" }, [
          criarElemento("a", {
            href: destinoContinuar,
            className: "btn btn-primario",
            textContent: "Continuar de onde parei",
          }),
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

    const ident = relatorio?.identificacao || {};
    const campo = relatorio?.campo || {};
    const identOk = Boolean(ident.nome && ident.presbiterio);
    const campoOk = (campo.igrejas?.length || 0) > 0 || (campo.congregacoes?.length || 0) > 0;

    const linhas = [];

    // I-II: Identificação e Campo
    linhas.push(
      criarElemento("a", { href: "#/identificacao", className: "linha-secao" }, [
        criarElemento("div", { className: "linha-secao-esquerda" }, [
          criarElemento("span", { className: "badge-letra", textContent: "I–II" }),
          criarElemento("div", { className: "linha-secao-textos" }, [
            criarElemento("span", { className: "linha-secao-titulo", textContent: "Identificação e Campo" }),
            criarElemento("span", {
              className: "linha-secao-sub",
              textContent: "Cabeçalho, dados do ministro, igrejas e congregações",
            }),
          ]),
        ]),
        criarElemento("div", { className: "linha-secao-direita" }, [
          statusDot(
            identOk && campoOk ? "Concluído" : "Em andamento",
            identOk && campoOk ? "concluido" : "aviso"
          ),
        ]),
      ])
    );

    // A, B, C, D com 5 tracinhos + "X de 5" + epígrafe em linha pequena
    for (const sec of Object.values(SECOES_AVALIACAO)) {
      const resp = relatorio?.avaliacoes?.[sec.letra]?.respondidas ?? 0;
      linhas.push(
        criarElemento("a", { href: `#/secao/${sec.letra}`, className: "linha-secao" }, [
          criarElemento("div", { className: "linha-secao-esquerda" }, [
            criarElemento("span", { className: "badge-letra", textContent: sec.letra }),
            criarElemento("div", { className: "linha-secao-textos" }, [
              criarElemento("span", { className: "linha-secao-titulo", textContent: sec.titulo }),
              criarElemento("span", {
                className: "linha-secao-epigrafe",
                textContent: `“${sec.epigrafe}”`,
              }),
            ]),
          ]),
          criarElemento("div", { className: "linha-secao-direita" }, [
            criarTracinhosCinco(resp),
            criarElemento("span", {
              className: "status-dot-label",
              textContent: `${resp} de 5`,
            }),
          ]),
        ])
      );
    }

    // Art. 37
    const art37Ok = Boolean(relatorio?.ministerio_art37?.trim() || relatorio?.atuacao_conciliar?.trim());
    linhas.push(
      criarElemento("a", { href: "#/ministerio", className: "linha-secao" }, [
        criarElemento("div", { className: "linha-secao-esquerda" }, [
          criarElemento("span", { className: "badge-letra", textContent: "Art. 37" }),
          criarElemento("div", { className: "linha-secao-textos" }, [
            criarElemento("span", { className: "linha-secao-titulo", textContent: "Ministério e Concílios" }),
            criarElemento("span", {
              className: "linha-secao-sub",
              textContent: "Artigo 37 da CI/IPB e atuação conciliar",
            }),
          ]),
        ]),
        criarElemento("div", { className: "linha-secao-direita" }, [
          statusDot(art37Ok ? "Preenchido" : "Em aberto", art37Ok ? "concluido" : "neutro"),
        ]),
      ])
    );

    // IV-V
    const ivOk = Boolean(
      relatorio?.outras_atividades?.trim() ||
        relatorio?.outras_atividades_resultado ||
        relatorio?.outras_informacoes?.trim() ||
        (relatorio?.local?.trim() && relatorio?.data_assinatura)
    );
    linhas.push(
      criarElemento("a", { href: "#/outras", className: "linha-secao" }, [
        criarElemento("div", { className: "linha-secao-esquerda" }, [
          criarElemento("span", { className: "badge-letra", textContent: "IV–V" }),
          criarElemento("div", { className: "linha-secao-textos" }, [
            criarElemento("span", {
              className: "linha-secao-titulo",
              textContent: "Outras Atividades e Fechamento",
            }),
            criarElemento("span", {
              className: "linha-secao-sub",
              textContent: "Seções IV e V, local e data para assinatura",
            }),
          ]),
        ]),
        criarElemento("div", { className: "linha-secao-direita" }, [
          statusDot(ivOk ? "Preenchido" : "Em aberto", ivOk ? "concluido" : "neutro"),
        ]),
      ])
    );

    container.appendChild(
      criarElemento("nav", { className: "lista-secoes-bloco", "aria-label": "Seções do relatório" }, linhas)
    );

    // "Emitir relatório (PDF)" como botão abaixo da lista (não um item da lista)
    container.appendChild(
      criarElemento("div", { className: "relatorio-acoes-rodape" }, [
        criarElemento(
          "a",
          { href: "#/emitir", className: "btn btn-secundario" },
          [criarIcone("file"), "Emitir relatório (PDF)"]
        ),
      ])
    );
  }

  carregar();
}
