export function obterRotaAtual() {
  const hash = window.location.hash || "#/inicio";
  // Fragmento de retorno do Supabase Auth (#access_token=...&type=recovery)
  if (hash.startsWith("#access_token=") || hash.startsWith("#error=") || hash.includes("type=recovery")) {
    return "/login";
  }
  const caminho = hash.replace(/^#/, "");
  return caminho.startsWith("/") ? caminho : `/${caminho}`;
}

export function navegarPara(rota) {
  const destino = rota.startsWith("/") ? `#${rota}` : `#/${rota}`;
  if (window.location.hash !== destino) {
    window.location.hash = destino;
  }
}

export function iniciarRoteador(aoMudarRota) {
  window.addEventListener("hashchange", () => aoMudarRota(obterRotaAtual()));
  aoMudarRota(obterRotaAtual());
}
