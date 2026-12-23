import {
  atualizarRelatorio,
  criarAnotacao,
  excluirLancamento,
  salvarAvaliacao,
  salvarLancamento,
} from "./api.js";
import { atualizarEstado } from "./store.js";

const DB_NOME = "lavramin_offline_v1";
const DB_VERSAO = 1;
const STORE_FILA = "fila";
const STORE_CACHE = "cache";
const STORE_RASCUNHOS = "rascunhos";

let dbPromise = null;
let sincronizando = false;

function abrirDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NOME, DB_VERSAO);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FILA)) {
        const s = db.createObjectStore(STORE_FILA, { keyPath: "chave" });
        s.createIndex("criado_em", "criado_em");
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: "chave" });
      }
      if (!db.objectStoreNames.contains(STORE_RASCUNHOS)) {
        db.createObjectStore(STORE_RASCUNHOS, { keyPath: "chave" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function executarTx(storeNome, modo, fn) {
  return abrirDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeNome, modo);
        const store = tx.objectStore(storeNome);
        const resultado = fn(store);
        tx.oncomplete = () => resolve(resultado?._valor ?? resultado?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );
}

// ---------- Cache de leitura ----------

export async function salvarCache(chave, dados) {
  try {
    await executarTx(STORE_CACHE, "readwrite", (store) => {
      store.put({ chave, dados, atualizado_em: Date.now() });
    });
  } catch {
    // Falha silenciosa se IndexedDB indisponível (ex.: modo privado restrito)
  }
}

export async function lerCache(chave) {
  try {
    const reg = await executarTx(STORE_CACHE, "readonly", (store) => store.get(chave));
    return reg ? reg.dados : null;
  } catch {
    return null;
  }
}

// ---------- Rascunhos locais de textos longos (com detecção de conflito) ----------

export async function salvarRascunhoLocal(chave, dados, servidorAtualizadoEm = null) {
  try {
    await executarTx(STORE_RASCUNHOS, "readwrite", (store) => {
      store.put({
        chave,
        dados,
        servidor_atualizado_em: servidorAtualizadoEm,
        atualizado_local_em: Date.now(),
      });
    });
  } catch {
    // noop
  }
}

export async function lerRascunhoLocal(chave) {
  try {
    return await executarTx(STORE_RASCUNHOS, "readonly", (store) => store.get(chave));
  } catch {
    return null;
  }
}

export async function removerRascunhoLocal(chave) {
  try {
    await executarTx(STORE_RASCUNHOS, "readwrite", (store) => store.delete(chave));
  } catch {
    // noop
  }
}

// ---------- Fila de sincronização ----------

export async function listarFila() {
  try {
    const itens = await executarTx(STORE_FILA, "readonly", (store) => store.getAll());
    return (itens || []).sort((a, b) => a.criado_em - b.criado_em);
  } catch {
    return [];
  }
}

export async function contarPendencias() {
  const itens = await listarFila();
  return itens.length;
}

async function atualizarContadorNoEstado() {
  const pendentes = await contarPendencias();
  atualizarEstado({ pendentesSync: pendentes, online: navigator.onLine });
  return pendentes;
}

export async function enfileirarOperacao({ chave, tipo, payload }) {
  const registro = {
    chave,
    tipo,
    payload,
    criado_em: Date.now(),
  };
  await executarTx(STORE_FILA, "readwrite", (store) => {
    store.put(registro);
  });
  await atualizarContadorNoEstado();
  return registro;
}

export async function removerDaFila(chave) {
  await executarTx(STORE_FILA, "readwrite", (store) => {
    store.delete(chave);
  });
  await atualizarContadorNoEstado();
}

export async function enfileirarExclusaoLancamento(id) {
  const chaveSalvar = `lancamento:${id}`;
  const fila = await listarFila();
  const aindaNaoEnviado = fila.find((item) => item.chave === chaveSalvar && item.tipo === "lancamento_salvar");

  // Se o lançamento nunca saiu do aparelho, basta removê-lo da fila
  if (aindaNaoEnviado) {
    await removerDaFila(chaveSalvar);
    return { removidoLocalmente: true };
  }

  await enfileirarOperacao({
    chave: `lancamento_del:${id}`,
    tipo: "lancamento_excluir",
    payload: { id },
  });
  return { removidoLocalmente: false };
}

export async function sincronizarFila({ silencioso = true } = {}) {
  if (sincronizando || !navigator.onLine) {
    await atualizarContadorNoEstado();
    return { enviados: 0, pendentes: await contarPendencias() };
  }

  const fila = await listarFila();
  if (fila.length === 0) {
    await atualizarContadorNoEstado();
    return { enviados: 0, pendentes: 0 };
  }

  sincronizando = true;
  atualizarEstado({ sincronizando: true });
  let enviados = 0;

  try {
    for (const item of fila) {
      try {
        if (item.tipo === "lancamento_salvar") {
          await salvarLancamento(item.payload.id, item.payload.dados);
        } else if (item.tipo === "lancamento_excluir") {
          await excluirLancamento(item.payload.id);
        } else if (item.tipo === "anotacao_criar") {
          await criarAnotacao(item.payload);
        } else if (item.tipo === "avaliacao_salvar") {
          await salvarAvaliacao(item.payload.ano, item.payload.secao, item.payload.dados);
          await removerRascunhoLocal(`secao:${item.payload.ano}:${item.payload.secao}`);
        } else if (item.tipo === "relatorio_salvar") {
          await atualizarRelatorio(item.payload.ano, item.payload.dados);
        }
        await removerDaFila(item.chave);
        enviados += 1;
      } catch (erro) {
        // Erros 4xx definitivos (ex.: 404 na exclusão ou 409 finalizado) removem da fila para não travar
        if (erro && erro.status >= 400 && erro.status < 500 && erro.status !== 401 && erro.status !== 429) {
          await removerDaFila(item.chave);
          continue;
        }
        // Sem conexão, 401 ou 5xx: para o loop e tenta novamente depois
        if (!silencioso) throw erro;
        break;
      }
    }
  } finally {
    sincronizando = false;
    const pendentes = await atualizarContadorNoEstado();
    atualizarEstado({ sincronizando: false, pendentesSync: pendentes });
  }

  return { enviados, pendentes: await contarPendencias() };
}

/**
 * Aplica lançamentos pendentes na fila sobre os dados em cache/servidor,
 * garantindo que totais e histórico reflitam imediatamente o que foi lançado offline.
 */
export async function mesclarPendenciasEmLancamentos(listaServidor, { ano, grupo = null, mes = null, categoria_codigo = null }, categorias = []) {
  const fila = await listarFila();
  const porId = new Map();
  for (const item of listaServidor || []) {
    porId.set(item.id, item);
  }

  const catPorCodigo = new Map((categorias || []).map((c) => [c.codigo, c]));

  for (const op of fila) {
    if (op.tipo === "lancamento_excluir") {
      porId.delete(op.payload.id);
    } else if (op.tipo === "lancamento_salvar") {
      const { id, dados } = op.payload;
      const anoItem = Number(String(dados.data || "").slice(0, 4));
      if (ano && anoItem !== Number(ano)) continue;

      const cat = catPorCodigo.get(dados.categoria_codigo);
      const grupoItem = cat?.grupo || op.payload.grupo || "";
      if (grupo && grupoItem !== grupo) continue;
      if (categoria_codigo && dados.categoria_codigo !== categoria_codigo) continue;

      if (mes) {
        const mesItem = Number(String(dados.data || "").slice(5, 7));
        if (mesItem !== Number(mes)) continue;
      }

      porId.set(id, {
        id,
        ano: anoItem,
        categoria_codigo: dados.categoria_codigo,
        categoria_rotulo: cat?.rotulo || op.payload.categoria_rotulo || dados.categoria_codigo,
        grupo: grupoItem,
        data: dados.data,
        quantidade: dados.quantidade,
        observacao: dados.observacao || null,
        pendente: true,
      });
    }
  }

  return Array.from(porId.values()).sort((a, b) => String(b.data).localeCompare(String(a.data)));
}

export async function mesclarPendenciasEmTotais(totaisBase, ano, categorias = []) {
  const fila = await listarFila();
  if (fila.length === 0) return totaisBase;

  const baseCategorias = totaisBase?.categorias?.length
    ? totaisBase.categorias.map((c) => ({ ...c }))
    : (categorias || []).map((c) => ({ ...c, total: 0 }));

  const porCodigo = new Map(baseCategorias.map((c) => [c.codigo, c]));
  const totaisPorGrupo = {
    atos: totaisBase?.totais_por_grupo?.atos || 0,
    doutrinacao: totaisBase?.totais_por_grupo?.doutrinacao || 0,
    visitas: totaisBase?.totais_por_grupo?.visitas || 0,
  };
  let totalGeral = totaisBase?.total_geral || 0;

  for (const op of fila) {
    if (op.tipo === "lancamento_salvar") {
      const { dados, quantidadeAnterior = 0 } = op.payload;
      const anoItem = Number(String(dados.data || "").slice(0, 4));
      if (anoItem !== Number(ano)) continue;

      const cat = porCodigo.get(dados.categoria_codigo);
      if (!cat) continue;
      const delta = Number(dados.quantidade) - Number(quantidadeAnterior || 0);
      cat.total = Math.max(0, cat.total + delta);
      totaisPorGrupo[cat.grupo] = Math.max(0, (totaisPorGrupo[cat.grupo] || 0) + delta);
      totalGeral = Math.max(0, totalGeral + delta);
    } else if (op.tipo === "lancamento_excluir" && op.payload.categoria_codigo) {
      const { categoria_codigo, quantidade = 0, ano: anoItem } = op.payload;
      if (anoItem && Number(anoItem) !== Number(ano)) continue;
      const cat = porCodigo.get(categoria_codigo);
      if (!cat) continue;
      cat.total = Math.max(0, cat.total - Number(quantidade));
      totaisPorGrupo[cat.grupo] = Math.max(0, (totaisPorGrupo[cat.grupo] || 0) - Number(quantidade));
      totalGeral = Math.max(0, totalGeral - Number(quantidade));
    }
  }

  return {
    ano: Number(ano),
    total_geral: totalGeral,
    totais_por_grupo: totaisPorGrupo,
    categorias: baseCategorias,
  };
}

export async function limparDadosLocais() {
  try {
    const db = await abrirDb();
    await Promise.all(
      [STORE_FILA, STORE_CACHE, STORE_RASCUNHOS].map(
        (nome) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(nome, "readwrite");
            tx.objectStore(nome).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
          })
      )
    );
  } catch {
    // noop
  }
  atualizarEstado({ pendentesSync: 0, sincronizando: false });
}

export function iniciarMonitoramentoOffline(aoSincronizar) {
  atualizarContadorNoEstado();

  const dispararSync = async () => {
    atualizarEstado({ online: navigator.onLine });
    if (!navigator.onLine) return;
    const res = await sincronizarFila({ silencioso: true });
    if (res.enviados > 0 && aoSincronizar) {
      aoSincronizar(res);
    }
  };

  window.addEventListener("online", dispararSync);
  window.addEventListener("offline", () => {
    atualizarEstado({ online: false });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      dispararSync();
    }
  });

  // Tenta sincronizar pendências logo ao abrir o app
  dispararSync();
}
