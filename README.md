# SIMPresb — Sistema de Informações do Ministro Presbiteriano

Sistema web instalável (PWA) para o ministro da Igreja Presbiteriana do Brasil (IPB) registrar ao longo do ano os dados do **Relatório do Ministro Presbiteriano** — mesmo sem conexão à internet — e emitir o PDF completo no formato oficial (**CSM/IPB 2022 v2.0**).

## Stack e arquitetura

| Camada | Tecnologia | Hospedagem |
|---|---|---|
| Front-end (PWA) | HTML, CSS e JavaScript (ES Modules), sem framework | Netlify |
| API | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 async, asyncpg, Alembic | Render (Docker) |
| Banco e Auth | PostgreSQL (RLS ativado) e Supabase Auth (JWT via JWKS) | Supabase |
| PDF | Jinja2 + WeasyPrint (A4) | dentro da API |

### Estrutura do monorepo
- `apps/api`: API FastAPI em camadas (`routers → services → models`), migrations Alembic, template oficial A4 (`app/templates/relatorio/`) e testes `pytest`.
- `apps/web`: Front-end responsivo (Android, iOS e desktop), Service Worker (`sw.js`) com cache do app shell, fila offline em IndexedDB (`js/offline.js`) e identidade visual `SIMPresb`.
- `scripts/build-web-config.mjs`: Gera `apps/web/js/config.js` a partir das variáveis de ambiente do Netlify.

---

## Desenvolvimento local

### 1. API (`apps/api`)

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
```

Copie `.env.example` para `apps/api/.env` e preencha `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWKS_URL` e `CORS_ORIGINS`.

Aplicar migrations:
```powershell
alembic upgrade head
```

Subir a API:
```powershell
uvicorn app.main:app --reload --port 8000
```

Rodar a suíte de testes:
```powershell
pytest -v
```

### 2. Front-end (`apps/web`)

Preencha `apps/web/js/config.js` (referência em `apps/web/js/config.example.js`) e sirva a pasta:

```powershell
python -m http.server 8080 -d apps/web
```

---

## Deploy em produção

### 1. Supabase (Banco e Autenticação)
1. **Migrations:** execute `alembic upgrade head` apontando `DATABASE_URL` para o **Pooler** do Supabase com driver `postgresql+asyncpg://`.
   - `0001_estrutura_inicial`: cria todas as tabelas e ativa **RLS** em todas elas (sem políticas públicas, bloqueando acesso direto via chave `anon`).
   - `0002_seed_categorias`: popula as 18 categorias oficiais (Atos Pastorais, Doutrinação e Visitas).
2. **Acesso restrito:** em **Authentication → Sign In / Providers**, mantenha **Email** ativo e desmarque **Allow new users to sign up**. Cadastre novos ministros em **Authentication → Users → Add user → Create new user** (com **Auto Confirm User** marcado).
3. **URLs de retorno:** em **Authentication → URL Configuration**, configure **Site URL** (`https://SEU-SITE.netlify.app`) e **Redirect URLs** (`https://SEU-SITE.netlify.app/**`).
4. **SMTP (opcional):** em **Project Settings → Authentication → SMTP Settings**, configure Custom SMTP (ex.: Gmail com Senha de App ou Brevo) para liberar envios de recuperação de senha sem o limite de 2 e-mails/hora do plano gratuito.

### 2. Render (`render.yaml`)
Configure em **Environment → Environment Variables**:
- `DATABASE_URL`: `postgresql+asyncpg://...`
- `SUPABASE_URL`: `https://SEU_PROJETO.supabase.co`
- `SUPABASE_JWKS_URL`: `https://SEU_PROJETO.supabase.co/auth/v1/.well-known/jwks.json`
- `SUPABASE_SERVICE_ROLE_KEY`: *(opcional, recomendada para que **Excluir minha conta** remova também o usuário do Supabase Auth; **nunca** expor no front)*
- `CORS_ORIGINS`: `https://SEU-SITE.netlify.app` *(sem barra no final)*
- `TZ`: `America/Sao_Paulo`

### 3. Netlify (`netlify.toml`)
Configure em **Site configuration → Environment variables**:
- `API_URL`: `https://SEU-SERVICO.onrender.com`
- `SUPABASE_URL`: `https://SEU_PROJETO.supabase.co`
- `SUPABASE_ANON_KEY`: chave pública `anon` do Supabase.

---

## Operação, backup e LGPD

- **Manter o Supabase ativo no plano gratuito:** configure um agendamento gratuito no [cron-job.org](https://cron-job.org) (ex.: toda segunda e quinta às 09h) chamando `GET https://SEU-SERVICO.onrender.com/api/v1/health/db` (executa apenas `SELECT 1`, sem expor dados).
- **Backup pessoal e LGPD:** na tela **Identificação → Dados e Privacidade (LGPD)**, cada ministro pode baixar um arquivo JSON completo (`simpresb-backup-YYYY-MM-DD.json`) com todos os seus relatórios, lançamentos, anotações e emissões, ou excluir permanentemente sua conta e todos os dados associados.
- **Privacidade:** toda consulta da API filtra estritamente por `pastor_id` extraído do JWT validado via JWKS; aconselhamentos e visitas registram somente quantidades.
