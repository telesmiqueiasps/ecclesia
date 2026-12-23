# Relatório Pastoral — Plano, Diretrizes e Estética

> Documento de instruções para a IA da IDE. Leia tudo antes de escrever código.
> Execute **uma fase por vez** (seção 12) e pare ao fim de cada uma para validação.
> "Relatório Pastoral" é um nome provisório.

## 1. Visão do produto

Sistema web para o pastor da Igreja Presbiteriana do Brasil (IPB) alimentar, ao longo do ano, os dados do **Relatório do Ministro Presbiteriano** e, ao final, emitir o PDF completo no formato oficial (CSM/IPB 2022 v2.0).

**Princípios**
1. **Registrar em menos de 10 segundos.** É a ação mais frequente, normalmente feita no celular.
2. **Totais nunca são digitados.** São a soma dos lançamentos.
3. **O relatório é escrito aos poucos.** Anotações feitas durante o ano apoiam as respostas finais.
4. **Funciona sem internet.** Visitas a zonas rurais não podem depender de sinal.
5. **Cada pastor vê somente os próprios dados.**

**Plataforma:** um único front responsivo (desktop e mobile), instalável como PWA. Não há app nativo.

## 2. Stack e hospedagem

| Camada | Tecnologia | Hospedagem |
|---|---|---|
| Front | HTML, CSS e JavaScript (ES Modules), sem framework | Netlify |
| API | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2 async, asyncpg, Alembic | Render (Docker) |
| Banco e autenticação | PostgreSQL e Supabase Auth | Supabase |
| PDF | Jinja2 + WeasyPrint | dentro da API |

## 3. Estrutura do monorepo

```
relatorio-pastoral/
├── apps/
│   ├── api/
│   │   ├── app/
│   │   │   ├── main.py
│   │   │   ├── core/          # config, auth, db, errors
│   │   │   ├── models/
│   │   │   ├── schemas/
│   │   │   ├── routers/
│   │   │   ├── services/      # totais, relatorio, pdf
│   │   │   └── templates/relatorio/   # html + css do PDF
│   │   ├── alembic/
│   │   ├── tests/
│   │   ├── requirements.txt
│   │   └── Dockerfile
│   └── web/
│       ├── index.html
│       ├── manifest.webmanifest
│       ├── sw.js
│       ├── assets/            # ícones, logo, fontes
│       ├── css/               # tokens.css, base.css, components.css, pages/
│       └── js/                # api.js, auth.js, router.js, store.js, offline.js, pages/, components/
├── netlify.toml               # publish = "apps/web"
├── render.yaml                # rootDir: apps/api
├── .env.example
└── README.md
```

## 4. Mapa de telas

**Navegação:** no desktop, barra lateral. No celular, barra inferior com `Início · Atividades · [+] · Relatório · Mais`.
Há um **seletor de ano** fixo no topo.

| Tela | Conteúdo |
|---|---|
| Login | E-mail e senha, recuperação de senha |
| Início | Totais do ano, progresso do relatório, últimos lançamentos, atalhos |
| **[+] Registro rápido** | Categoria → quantidade (padrão 1) → data (padrão hoje) → observação opcional → Salvar |
| Atos Pastorais | Cartões com total e botão +1, histórico com filtro por mês |
| Doutrinação | Idem |
| Visitas | Idem |
| Liderança (A) | 5 campos da seção + anotações |
| Nutrição (B) | 5 campos + anotações |
| Assistência (C) | 5 campos + anotações |
| Proteção (D) | 5 campos + anotações |
| Ministério e Concílios | Art. 37 CI/IPB e atuação conciliar |
| Outras Atividades / Informações | Seções IV e V |
| Identificação e Campo | Seções I e II |
| Emitir Relatório | Pendências, pré-visualização, finalizar, baixar PDF |

## 5. Campos do relatório (especificação completa)

### 5.1 Cabeçalho
Sínodo, sigla do Sínodo, Presbitério, sigla do Presbitério, Ano.

### 5.2 I. Identificação do Ministro
- Nome, aniversário, e-mail
- Estado civil: Casado, Solteiro, Viúvo, Divorciado
- Cônjuge, filhos (lista), número de dependentes
- Endereço, bairro, cidade, UF, CEP
- Dedicação ao ministério: Integral, Parcial
- Férias: Regular, Parcial, Não teve
- Sim/Não: Aposentadoria Oficial; Aposentadoria Privada; Plano de Saúde; Contribui para o INSS sobre o valor das Côngruas; Contribui para a Previdência Privada; Côngruas igual ou maior ao Piso do Presbitério

### 5.3 II. Campo de Trabalho
Igreja(s) e Congregação(ões), ambas como listas.

### 5.4 III. Avaliação e Planejamento Pastoral

Cada seção tem 5 itens: P1 texto, P2 texto, P3 escala (`aquem`, `razoaveis`, `muito_bons`), P4 texto, P5 texto.
Em todas, o P3 tem o enunciado "Os resultados obtidos foram:".

**Texto de abertura da parte III**
Título: "Instrumento de Desenvolvimento Continuado do Pastor e seu Ministério"
Epígrafe: "Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência. Jeremias 3.15"
Apresentação: "Nas seções abaixo, o ministro presbiteriano será encorajado a pensar sua vida e ministério, avaliando o ano findo e planejando o futuro, ao mesmo tempo em que informa alguns dados quantitativos essenciais."

#### A. Liderança Pastoral — "Guia-me pelas veredas da justiça"
Tutorial: Avalie e planeje sua liderança junto à Igreja, Sociedades Internas, Ministérios, Junta Diaconal, Conselho e Concílios da IPB, de maneira a expressar o bom governo de Cristo sobre a sua Igreja.
1. Que desafios e carências da liderança da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?
2. Como você procurou atuar na liderança pastoral frente a esses desafios?
4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense em atualizar uma filosofia ministerial da igreja, treinar e envolver lideranças, aprimorar processos etc. Seja específico.).
5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma liderança mais efetiva? (Pense em aprimorar dons e habilidades ou superar deficiências na sua liderança. Seja específico.).

**Após a seção A, nesta ordem:**
- Quadro **Atos Pastorais** (5.5)
- **Ministério designado nos termos do Artigo 37 da CI/IPB**: descrição das atividades (texto)
- **Atuação conciliar**: "Enumerar Cargos em Comissões Executivas dos Concílios, Secretarias de Causas, Juntas, Comissões e Autarquias, no ano findo."

#### B. Nutrição Espiritual — "Ele me faz repousar em pastos verdejantes."
Tutorial: Avalie e planeje sua atuação no ensino cristocêntrico da Palavra de Deus, junto à Igreja e a outros grupos, visando promover a santidade, unidade, serviço e evangelização.
1. Que desafios e carências no aprendizado bíblico-cristocêntrico da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?
2. Como você procurou atuar como pastor-mestre, frente a esses desafios?
4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense, por exemplo, num plano de leitura bíblica anual, em uma temática de ensino para a Igreja no Púlpito, EBD e Sociedades Internas, divulgação de literatura reformada na Igreja, como promover santidade, evangelismo, discipulado etc.).
5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal, para um ensino bíblico-reformado ainda mais consistente e influente? (Pense em sua devocional, estudo, uso do tempo, finanças, sexualidade, relacionamentos, temperamento, família, saúde, leituras, congressos, cursos etc.).

**Após a seção B:** quadro **Doutrinação** (5.5).

#### C. Assistência Pastoral — "Porque tu estás comigo"
Tutorial: Avalie e planeje seu cuidado com o rebanho, em termos de visitas (enfermos, idosos, desviados), aconselhamento bíblico, intercessão etc.
1. Que desafios e carências na assistência da Igreja (ou de sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?
2. Como você procurou atuar pessoalmente frente a esses desafios, bem como envolver todo o Conselho no cuidado pastoral? (Presbíteros são pastores: 1 Pe 5.1-4)
4. Que iniciativas você pode planejar para o próximo ano, visando intensificar o cuidado pastoral da Igreja? (Pense em planejar a visitação de toda a igreja com o apoio do Conselho e Junta Diaconal, em estimular o aconselhamento bíblico com você e irmãos capacitados, estimular a oração na igreja etc. Seja específico.).
5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma assistência pastoral mais efetiva?

**Após a seção C:** quadro **Visitas** (5.5).

#### D. Proteção Pastoral — "Preparas-me uma mesa na presença dos meus adversários"
Tutorial: Avalie e planeje ações frente aos riscos para a unidade e a pureza da Igreja, aos falsos ensinos, a apostasia espiritual etc.
1. Que desafios e riscos para a Igreja (ou para sociedades internas/ministérios sob sua responsabilidade) você identificou nesse ano findo?
2. Como você procurou atuar na proteção do rebanho, frente a essas ameaças?
4. Que iniciativas você pode planejar para o próximo ano, visando este amadurecimento específico da Igreja? (Pense em promover a participação consciente na Ceia do Senhor, a valorização da disciplina eclesiástica, pregações, seminários, literatura apologética. Seja específico.).
5. Que iniciativas você pode planejar para o próximo ano, visando sua preparação pessoal para uma vigilância mais efetiva? (Pense em cursos, congressos, vídeos, em reforçar os fundamentos bíblicos e constitucionais da disciplina junto ao Conselho etc. Seja específico.).

### 5.5 Quantitativos (categorias iniciais)

| Grupo | Código | Rótulo |
|---|---|---|
| atos | `santa_ceia` | Santas Ceias |
| atos | `batismo_infantil` | Batismos Infantis |
| atos | `bencao_nupcial` | Bênçãos Nupciais (com ou sem efeito civil) |
| atos | `profissao_fe` | Profissões de Fé |
| atos | `funeral` | Funerais |
| atos | `profissao_fe_batismo` | Profissões de Fé & Batismos |
| doutrinacao | `pregacao` | Pregações |
| doutrinacao | `evangelizacao` | Evangelização |
| doutrinacao | `discipulado` | Discipulado |
| doutrinacao | `artigo` | Artigos |
| doutrinacao | `producao_online` | Produção Online |
| doutrinacao | `outros` | Outros (quantidade + descrição) |
| visitas | `lares` | Lares |
| visitas | `aconselhamento` | Aconselhamentos e Orientações |
| visitas | `reuniao_oracao` | Reuniões de Oração |
| visitas | `capelania` | Capelania (hospitais, escolas, etc.) |
| visitas | `ponto_pregacao` | Pontos de Pregação, Congregações ou Campos Missionários |
| visitas | `departamento` | Departamentos da Igreja |

`profissao_fe_batismo` é uma categoria **independente**. Não calcule a partir das outras. A tela deve orientar o pastor a não lançar o mesmo ato duas vezes.

### 5.6 IV, V e fechamento
- **IV. Outras atividades:** "Mencionar realizações não previstas nos campos precedentes (atividades paraeclesiásticas, cursos, congressos, leituras mais marcantes etc.), bem como atividades seculares (ex.: advocacia, jornalismo, ensino etc.)." Seguido da escala de resultados.
- **V. Outras informações:** "Mencionar qualquer informação relevante, que não tenha sido contemplada nos campos anteriores."
- **Fechamento:** local, data, espaço para assinatura do ministro, rodapé "CSM/IPB - 2022.v2.0".

## 6. Modelo de dados

```
pastores        id (= auth.users.id), nome, email, data_nascimento, criado_em

relatorios      id, pastor_id, ano,
                status ('rascunho' | 'finalizado'),
                identificacao jsonb, campo jsonb,
                ministerio_art37, atuacao_conciliar,
                outras_atividades, outras_atividades_resultado,
                outras_informacoes, local, data_assinatura,
                atualizado_em
                UNIQUE (pastor_id, ano)

categorias      codigo (PK), grupo, rotulo, ordem, ativa

lancamentos     id uuid (gerado no cliente), pastor_id, relatorio_id,
                categoria_codigo, data, quantidade int > 0,
                observacao, criado_em, atualizado_em, excluido_em

avaliacoes      id, relatorio_id, secao ('A'|'B'|'C'|'D'),
                p1, p2, p3_resultado, p4, p5, atualizado_em
                UNIQUE (relatorio_id, secao)

anotacoes       id, pastor_id, relatorio_id, secao, texto, data, criado_em

emissoes        id, relatorio_id, versao, snapshot jsonb, emitido_em
```

**Regras**
- A identificação é guardada **por ano**, porque endereço, estado civil e cargos mudam. Um novo ano copia a identificação e o campo do anterior.
- O ano de um lançamento vem da sua data. O ano anterior continua editável até ser finalizado, pois o relatório costuma ser assinado em janeiro.
- **Saldo inicial:** quem começar a usar no meio do ano pode lançar uma quantidade acumulada, com a observação "saldo inicial".
- Finalizar grava um `snapshot` em `emissoes`. Reabrir é permitido e gera nova versão.
- A exclusão de lançamento é lógica (`excluido_em`).

## 7. API (`/api/v1`)

```
GET    /health
GET    /me                         PATCH /me
GET    /relatorios                 POST  /relatorios
GET    /relatorios/{ano}           PATCH /relatorios/{ano}
PUT    /relatorios/{ano}/avaliacoes/{secao}
GET    /relatorios/{ano}/totais
GET    /relatorios/{ano}/pendencias
POST   /relatorios/{ano}/finalizar
POST   /relatorios/{ano}/reabrir
GET    /relatorios/{ano}/pdf
GET    /categorias
GET    /lancamentos?ano=&grupo=&mes=
PUT    /lancamentos/{id}           # criação/edição idempotente
DELETE /lancamentos/{id}
GET/POST/PATCH/DELETE /anotacoes
```

## 8. Segurança e privacidade

- Os dados envolvem religião e informações pessoais, tratados como **sensíveis pela LGPD**.
- O front usa o Supabase **apenas para autenticação**. Todo acesso a dados passa pela API.
- A API valida o JWT do Supabase (assinatura via JWKS, expiração e audiência) e obtém o `pastor_id` **somente do token**.
- A conexão direta da API ao banco pode ignorar o RLS. Por isso, **toda consulta filtra por `pastor_id`**, com testes provando que um pastor não acessa dados de outro.
- Habilitar RLS em todas as tabelas, sem políticas públicas, para bloquear o acesso pela chave `anon`.
- Aconselhamentos e visitas registram **somente quantidades**. O campo observação deve avisar: "Não registre nomes nem detalhes confidenciais".
- Cadastro apenas por convite. CORS restrito ao domínio do Netlify.
- Segredos só em variáveis de ambiente. Nunca registrar em log o conteúdo dos textos.
- Oferecer exportação (JSON) e exclusão da conta.

## 9. Offline e PWA

- O service worker guarda o "app shell".
- Lançamentos e anotações vão primeiro para uma fila no IndexedDB e depois para a API.
- O `id` UUID gerado no cliente e o `PUT` idempotente evitam duplicação em reenvios.
- Sincronizar ao abrir o app, ao voltar a conexão e ao salvar. Não depender de Background Sync, que o iOS não suporta.
- Mostrar o estado: "Salvo" ou "3 pendentes de envio".
- Textos longos: salvamento automático local a cada poucos segundos, com aviso em caso de conflito entre aparelhos.
- Ao sair da conta, limpar os dados locais (avisando se houver pendências).

## 10. Geração do PDF

- Jinja2 + WeasyPrint, formato **A4**, a partir do snapshot (ou dos dados atuais, com marca d'água "RASCUNHO").
- Reproduzir a ordem e o visual do formulário oficial: banner no topo, tabelas com bordas finas, faixas verdes de seção, caixas ☒/☐, três opções de resultado com ícones.
- Textos longos **expandem a caixa e quebram de página**. Nunca cortar texto nem reduzir a fonte.
- Evitar título órfão no fim da página (`break-after: avoid`).
- Banner e logotipo oficiais ficam em `assets/`, fornecidos pelo usuário. **Não desenhar nem gerar logotipo.**
- O Dockerfile instala as bibliotecas de sistema do WeasyPrint (Pango e dependências) e as fontes.

## 11. Estética

**Direção:** sóbria, pastoral e serena. Inspirada no formulário oficial, com bastante respiro. Deve parecer um bom caderno de campo, não um painel corporativo.

### Tokens (`css/tokens.css`)
```css
:root {
  --verde-900: #00331F;   /* topo, barra lateral */
  --verde-700: #004D2F;   /* botão principal, títulos */
  --verde-400: #92D050;   /* faixas e progresso; nunca como texto sobre branco */
  --verde-100: #E3F0DC;   /* cabeçalho de seção */
  --cinza-300: #C2C2C2;
  --fundo: #F7F8F5;
  --superficie: #FFFFFF;
  --texto: #1C241F;
  --texto-suave: #5B665F;
  --erro: #B3261E;
  --raio: 12px;
  --sombra: 0 1px 3px rgb(0 0 0 / .08);
}
```

- **Fontes:** `Source Serif 4` para títulos e epígrafes; `Inter` para interface. Base 16px.
- **Espaçamento:** múltiplos de 4px.
- **Alvos de toque:** mínimo de 48px.
- **Ícones:** Lucide, traço fino. Sem emojis na interface.

### Componentes
- **Cartão de contagem:** rótulo, número grande em serifa, botão `+1` e toque para ver o histórico.
- **Botão flutuante/central [+]:** sempre acessível.
- **Aviso com "Desfazer"** após cada lançamento (5 segundos).
- **Cartão de seção:** ícone, letra, título, epígrafe e indicador "3 de 5 respondidas".
- **Campo longo:** cresce sozinho, mostra "salvo" e tem painel lateral (desktop) ou gaveta (celular) com as anotações do ano.
- **Escala de resultado:** três botões segmentados.
- **Estados vazios** com instrução curta. Esqueletos de carregamento.

### Responsividade
- Até 767px: uma coluna e barra inferior.
- 768–1199px: barra lateral recolhida e duas colunas.
- A partir de 1200px: barra lateral aberta, três colunas, conteúdo com no máximo 1200px.

### Acessibilidade
Contraste AA, foco visível, rótulos em todos os campos, navegação por teclado, respeito a `prefers-reduced-motion`.

## 12. Fases de execução

| Fase | Entrega | Pronto quando |
|---|---|---|
| 1. Fundação | Monorepo, FastAPI, Alembic, Supabase, login, deploys | Login funciona em produção e `/health` responde |
| 2. Lançamentos | Categorias, registro rápido, 3 telas de quantitativos, totais | Totais conferem com o histórico no celular e no desktop |
| 3. Relatório | Identificação, campo, seções A–D, IV, V, anotações | Todos os campos da seção 5 salvam e recarregam |
| 4. PDF | Template, pendências, finalizar, emissões | PDF comparado página a página com o formulário oficial |
| 5. Offline | PWA, fila, sincronização | Lançar em modo avião e sincronizar sem duplicar |
| 6. Acabamento | Acessibilidade, exportação, exclusão, backup, README | Checklist das seções 8 e 11 cumprido |

## 13. Diretrizes para a IA da IDE

1. Antes de cada fase, apresente um plano curto e a lista de arquivos.
2. Código em camadas: router → service → model. Regras de negócio ficam nos services.
3. Nomes de domínio em português; comentários só onde houver decisão não óbvia.
4. Toda mudança de banco via migration do Alembic.
5. Testes (pytest) para totais, isolamento entre pastores, finalização e geração do PDF.
6. No front, escapar todo texto do usuário (nada de `innerHTML` com conteúdo digitado).
7. Nunca inventar campos, perguntas ou categorias. A seção 5 é a fonte da verdade.
8. Nunca commitar `.env`. Manter `.env.example` atualizado.
9. Usar apenas dados fictícios em testes e exemplos.

## 14. Configuração

```
# API (Render)
DATABASE_URL=postgresql+asyncpg://...   # session pooler do Supabase, porta 5432
SUPABASE_URL=
SUPABASE_JWKS_URL=
SUPABASE_SERVICE_ROLE_KEY=              # só se a API fizer convites; nunca no front
CORS_ORIGINS=https://SEU-SITE.netlify.app
TZ=America/Sao_Paulo

# Web (js/config.js)
API_URL=
SUPABASE_URL=
SUPABASE_ANON_KEY=
```

**Atenção aos planos gratuitos** (confira os limites atuais):
- O Render suspende o serviço após um período sem uso, e a primeira chamada fica lenta. A interface deve mostrar "Conectando..." sem bloquear o registro offline.
- O Supabase pode pausar projetos inativos e tem backup limitado. Agende exportação periódica.

## 15. Fora do escopo da primeira versão
Painel do Presbitério ou Sínodo, consolidação entre pastores, assinatura digital, notificações, importação de relatórios antigos.