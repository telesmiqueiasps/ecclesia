import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const apiUrl = process.env.API_URL || "";
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";

if (apiUrl || supabaseUrl || supabaseAnonKey) {
  const configContent = `// Arquivo gerado automaticamente no build do Netlify.
export const CONFIG = Object.freeze({
  API_URL: ${JSON.stringify(apiUrl)},
  SUPABASE_URL: ${JSON.stringify(supabaseUrl)},
  SUPABASE_ANON_KEY: ${JSON.stringify(supabaseAnonKey)},
});
`;
  const destino = resolve("apps/web/js/config.js");
  writeFileSync(destino, configContent, "utf8");
  console.log(`Configuração gerada em ${destino}`);
} else {
  console.log("Variáveis de ambiente do front não definidas; mantendo apps/web/js/config.js existente.");
}

// Atualiza automaticamente a versão do cache do Service Worker a cada deploy no Netlify
const deployId = (process.env.DEPLOY_ID || process.env.COMMIT_REF || "").slice(0, 12);
if (deployId) {
  const swPath = resolve("apps/web/sw.js");
  const swConteudo = readFileSync(swPath, "utf8");
  const swAtualizado = swConteudo.replace(
    /const CACHE_NOME = "[^"]+";/,
    `const CACHE_NOME = "simpresb-shell-${deployId}";`
  );
  if (swAtualizado !== swConteudo) {
    writeFileSync(swPath, swAtualizado, "utf8");
    console.log(`Service Worker versionado: simpresb-shell-${deployId}`);
  }
}
