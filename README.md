# Relatório Pastoral

Sistema web para o pastor da Igreja Presbiteriana do Brasil (IPB) registrar ao longo do ano os dados do **Relatório do Ministro Presbiteriano** e emitir o PDF no formato oficial (CSM/IPB 2022 v2.0).

## Estrutura do monorepo

- `apps/api`: API em Python 3.12, FastAPI, SQLAlchemy 2 async, Alembic e WeasyPrint (deploy no Render via Docker).
- `apps/web`: Front-end responsivo em HTML, CSS e JavaScript (ES Modules), sem framework (deploy no Netlify).
- `scripts/build-web-config.mjs`: Gera `apps/web/js/config.js` a partir das variáveis de ambiente configuradas no Netlify.

## Desenvolvimento local

### 1. API (`apps/api`)

```powershell
cd apps/api
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
```

Copie `.env.example` na raiz para `apps/api/.env` e preencha `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWKS_URL` e `CORS_ORIGINS`.

Aplicar migrations no banco:

```powershell
alembic upgrade head
```

Subir a API:

```powershell
uvicorn app.main:app --reload --port 8000
```

Rodar testes:

```powershell
pytest
```

### 2. Web (`apps/web`)

Edite `apps/web/js/config.js` (veja `apps/web/js/config.example.js`) com `API_URL`, `SUPABASE_URL` e `SUPABASE_ANON_KEY`, e sirva a pasta estaticamente:

```powershell
python -m http.server 8080 -d apps/web
```

Acesse `http://localhost:8080`.

## Deploy (Fase 1)

1. **Supabase**:
   - Crie o projeto e habilite autenticação por e-mail/senha (desative cadastro público; use convites pelo painel).
   - Rode `alembic upgrade head` apontando `DATABASE_URL` para o **Session Pooler** (porta `5432`, driver `postgresql+asyncpg://`).
   - A migration inicial já ativa **RLS** em todas as tabelas sem políticas públicas, bloqueando acesso direto pela chave `anon`.
2. **Render (`render.yaml`)**:
   - Conecte o repositório e configure `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_JWKS_URL`, `CORS_ORIGINS` (domínio do Netlify) e `TZ=America/Sao_Paulo`.
   - Verifique `GET /api/v1/health`.
3. **Netlify (`netlify.toml`)**:
   - Conecte o repositório e defina as variáveis de ambiente `API_URL`, `SUPABASE_URL` e `SUPABASE_ANON_KEY`.
   - No Supabase Auth, adicione a URL do Netlify em **Site URL** e **Redirect URLs**.
