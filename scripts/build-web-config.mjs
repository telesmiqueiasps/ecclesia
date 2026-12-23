import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const apiUrl = process.env.API_URL || "";
const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";

if (!apiUrl && !supabaseUrl && !supabaseAnonKey) {
  console.log("Variáveis de ambiente do front não definidas; mantendo apps/web/js/config.js existente.");
  process.exit(0);
}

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
