const CACHE_NOME = "simpresb-shell-v20";

const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/assets/marca/logo-horizontal.svg",
  "/assets/marca/logo-horizontal-negativo.svg",
  "/assets/marca/logo-vertical.svg",
  "/assets/marca/logo-vertical-negativo.svg",
  "/assets/icons/favicon.svg",
  "/assets/icons/icon-192.png",
  "/css/tokens.css",
  "/css/base.css",
  "/css/components.css",
  "/css/pages/login.css",
  "/css/pages/quantitativos.css",
  "/css/pages/relatorio.css",
  "/js/config.js",
  "/js/store.js",
  "/js/auth.js",
  "/js/api.js",
  "/js/offline.js",
  "/js/router.js",
  "/js/dados-relatorio.js",
  "/js/main.js",
  "/js/components/ui.js",
  "/js/components/folha.js",
  "/js/components/registro-rapido.js",
  "/js/components/anotacoes-painel.js",
  "/js/pages/login.js",
  "/js/pages/inicio.js",
  "/js/pages/quantitativos.js",
  "/js/pages/relatorio.js",
  "/js/pages/identificacao.js",
  "/js/pages/configuracoes.js",
  "/js/pages/secao.js",
  "/js/pages/ministerio.js",
  "/js/pages/outras.js",
  "/js/pages/emitir.js",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE_NOME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(
          chaves
            .filter((chave) => chave !== CACHE_NOME)
            .map((chave) => caches.delete(chave))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Nunca interceptar API ou Supabase Auth (dados ficam no IndexedDB)
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Navegação SPA: tenta rede primeiro com fallback para /index.html em cache
  if (request.mode === "navigate") {
    evento.respondWith(
      fetch(request)
        .then((resposta) => {
          const copia = resposta.clone();
          caches.open(CACHE_NOME).then((cache) => cache.put("/index.html", copia));
          return resposta;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  // JS e CSS: network-first com fallback para cache (evita versão antiga após deploy e mantém 100% offline)
  if (url.pathname.endsWith(".js") || url.pathname.endsWith(".css")) {
    evento.respondWith(
      fetch(request)
        .then((resposta) => {
          if (resposta && resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE_NOME).then((cache) => cache.put(request, copia));
          }
          return resposta;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Imagens e ícones estáticos: cache-first com atualização em segundo plano
  evento.respondWith(
    caches.match(request).then((emCache) => {
      const buscaRede = fetch(request)
        .then((resposta) => {
          if (resposta && resposta.ok) {
            const copia = resposta.clone();
            caches.open(CACHE_NOME).then((cache) => cache.put(request, copia));
          }
          return resposta;
        })
        .catch(() => emCache);

      return emCache || buscaRede;
    })
  );
});
