# DESIGN.md — Relatório Pastoral

Este documento define o sistema de design, a direção estética, os padrões de componentes, a iconografia SVG e a arquitetura responsiva (mobile-first) do **Relatório Pastoral**.

---

## 1. Diagnóstico & Direção Estética

### O que estamos removendo (Padrões "com cara de IA")
- **Faixas coloridas no topo dos cards** (`border-top` verde-limão/verde-escuro): criam ruído visual e aspecto de template genérico.
- **Excesso de sombras difusas** em cards sobre fundo claro: substituídas por superfícies planas com bordas sutis de `1px`.
- **Verde-limão saturado misturado ao verde institucional**: quebra a sobriedade do sistema.
- **Sidebar verde-escura muito pesada**: compete com o conteúdo principal.
- **Redundância de controles**: botões duplicados (`+ Registrar` no topo e `+ Registro rápido` no corpo) e abas no topo de *Atos Pastorais* que repetem a navegação lateral.
- **Badge "Conectado" permanente no header**: informação técnica que só deve aparecer se houver erro ou estado offline.
- **Tipografia serifada em números de métricas**: dificulta a leitura rápida de dados quantitativos.

### Nova Direção: Editorial Institucional & Minimalismo Funcional
- **Personalidade:** Calmo, digno, preciso e silencioso. Inspirado em publicações editoriais clássicas combinadas com a clareza funcional de softwares modernos.
- **Hierarquia por espaço e tipografia:** Menos cores, menos bordas grossas, mais respiro (`whitespace`) e contraste bem calibrado.
- **Foco na tarefa:** Registrar um ato pastoral ou preencher uma seção do relatório deve exigir o mínimo de cliques e esforço visual, especialmente no celular.

---

## 2. Sistema de Cores (Tokens)

A paleta abandona o verde-limão e o branco frio, adotando **neutros quentes (papel)** e um **verde floresta dessaturado** usado apenas com intenção (ações primárias e estado ativo).

```css
:root {
  /* Superfícies (Neutros Quentes) */
  --bg-canvas: #F9F8F6;        /* Fundo geral da aplicação */
  --bg-surface: #FFFFFF;       /* Cards, modais, inputs */
  --bg-subtle: #F2F0EC;        /* Hover leve, áreas secundárias, sidebar */
  --bg-muted: #E7E5E0;         /* Divisores fortes, trilho de barra de progresso */

  /* Bordas */
  --border-subtle: #E6E4DF;    /* Borda padrão de cards e containers */
  --border-default: #D6D3CD;   /* Borda de inputs e botões secundários */
  --border-focus: #164232;     /* Anel de foco acessível */

  /* Tipografia */
  --text-primary: #18181B;     /* Títulos, números, texto principal */
  --text-secondary: #52525B;   /* Subtítulos, descrições, labels */
  --text-muted: #71717A;       /* Metadados, datas, placeholders */
  --text-on-brand: #FFFFFF;    /* Texto sobre botão primário */

  /* Marca (Verde Institucional Sóbrio) */
  --brand-primary: #164232;    /* Botão principal, item ativo, barra de progresso */
  --brand-hover: #103225;      /* Hover do botão principal */
  --brand-soft: #EBF2EE;       /* Fundo sutil de badge ativa ou seleção */
  --brand-text: #164232;       /* Texto de destaque/links */

  /* Semânticas (Discretas) */
  --status-success: #1F6F4A;
  --status-warning: #A16207;
  --status-danger: #B91C1C;
  --status-danger-soft: #FEF2F2;
}
```

### Regras de Uso de Cor
- **90% Neutros** (`--bg-canvas`, `--bg-surface`, `--text-primary`, `--text-secondary`).
- **8% Superfícies de apoio** (`--bg-subtle`, `--border-subtle`).
- **2% Cor de marca** (`--brand-primary`) — reservada estritamente para o CTA principal da tela, indicador de rota ativa e preenchimento de progresso.

---

## 3. Tipografia

A combinação de **Serif editorial** (para humanidade e tradição) com **Sans-serif geométrica/neogrotesca** (para dados e interface) elimina o aspecto genérico.

- **Fonte Editorial (Títulos H1 e Citações Bíblicas):** `Newsreader` ou `Source Serif 4`, serif.
- **Fonte de Interface (UI, Labels, Botões, Listas, KPIs):** `Inter`, system-ui, sans-serif.

| Elemento | Fonte | Tamanho (Desktop / Mobile) | Peso | Line-height | Observação |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Título de Página (H1)** | Serif | `28px` / `24px` | 500 | `1.2` | `letter-spacing: -0.02em` |
| **Título de Seção (H2)** | Sans | `16px` / `15px` | 600 | `1.35` | Sem serifa para limpar a leitura |
| **Versículo / Citação** | Serif | `15px` / `14px` | 400 Italic | `1.5` | Cor `--text-secondary` |
| **Número KPI** | Sans | `32px` / `28px` | 600 | `1.1` | `font-variant-numeric: tabular-nums` |
| **Corpo / Descrição** | Sans | `14px` / `14px` | 400 | `1.5` | Cor `--text-secondary` |
| **Label / Metadado** | Sans | `12px` / `12px` | 500 | `1.4` | Cor `--text-muted` |

---

## 4. Espaçamento, Bordas e Elevação

- **Escala de espaçamento:** Múltiplos de `4px` (`4, 8, 12, 16, 20, 24, 32, 48`).
- **Raios de borda (Border Radius):**
  - Cards principais: `12px`
  - Botões e Inputs: `8px`
  - Badges / Status: `6px` (evitar `9999px` em excesso)
- **Elevação (Sombras):**
  - Cards padrão: **sem sombra** (`box-shadow: none`), apenas `1px solid var(--border-subtle)`.
  - Cards clicáveis (hover): `border-color: var(--border-default)` e transição suave de `150ms`.
  - Dropdowns, Modais e Bottom Sheets: `0 8px 24px -4px rgba(24, 24, 27, 0.08)`.

---

## 5. Iconografia 100% SVG

Todos os ícones devem ser **SVG inline** (ou componentes SVG derivados de **Lucide Icons**), proibindo emojis, fontes de ícones ou PNGs.

### Especificação Técnica dos SVGs
- `viewBox="0 0 24 24"`
- `fill="none"`
- `stroke="currentColor"`
- `stroke-width="1.5"` (mais refinado e profissional que o padrão `2px`)
- `stroke-linecap="round"`
- `stroke-linejoin="round"`
- **Tamanhos padrão:**
  - Navegação / Botões: `18px` (`w-[18px] h-[18px]`)
  - Bottom Bar Mobile: `20px` (`w-5 h-5`)
  - Ações compactas (editar/excluir): `16px` (`w-4 h-4`)

### Mapa de Ícones do Sistema
- **Início:** `Home` (casa minimalista)
- **Atos Pastorais:** `BookOpenCheck` ou `ClipboardCheck`
- **Doutrinação:** `BookOpen`
- **Visitas:** `Users`
- **Relatório:** `FileText`
- **Identificação:** `User`
- **Registrar / Adicionar:** `Plus`
- **Editar:** `Pencil`
- **Excluir:** `Trash2`
- **Sair:** `LogOut`
- **Filtro / Mês:** `Calendar` ou `ChevronDown`

---

## 6. Arquitetura de Layout & Redesenho por Tela

### 6.1. Estrutura Global (Desktop `>= 1024px`)
- **Sidebar Clara (`240px` fixa):** Fundo `--bg-subtle` (`#F2F0EC`) com borda direita `1px solid var(--border-subtle)`.
  - Item ativo: fundo `--bg-surface` (`#FFFFFF`), texto `--brand-primary`, borda `1px solid var(--border-subtle)` e ícone em `--brand-primary`.
  - Remove o bloco verde-escuro pesado, deixando o sistema mais leve e moderno.
- **Topbar Minimalista (`56px`):**
  - Esquerda: Breadcrumb discreto ou título da seção atual.
  - Direita: Seletor de Ano (`2026 ▾`) e **um único** botão primário `+ Registrar`.
  - O indicador `Conectado` é removido (só exibir um banner discreto caso o usuário fique offline).
- **Container de Conteúdo:** `max-width: 1040px`, centralizado, `padding: 32px 24px`.

### 6.2. Tela de Login
- Fundo `--bg-canvas` liso (sem gradiente verde).
- Card central (`max-width: 400px`), fundo `--bg-surface`, `1px solid var(--border-subtle)`, `padding: 32px`, **sem** a linha verde grossa no topo.
- Pequeno emblema SVG minimalista acima do título `Relatório Pastoral` em fonte Serif.
- Inputs com altura `44px`, borda `--border-default`, foco limpo com `outline` de `2px` em `--brand-primary`.
- Rodapé discreto fora do card em `12px` (`--text-muted`).

### 6.3. Início (Dashboard)
- **Cabeçalho de Boas-vindas (sem card ao redor):** Título em Serif (`Bom dia, Rev. Altino`) + versículo em itálico logo abaixo. Sem botão duplicado (o `+ Registrar` já está no topo).
- **Linha de KPIs (3 colunas):** Cards planos com label em `13px`, número grande em Sans `tabular-nums` (`32px`) e seta discreta `→` no canto superior direito (o card inteiro é clicável, eliminando links sublinhados repetitivos como *"Abrir Atos de 2026"*).
- **Progresso do Relatório:** Card horizontal limpo com barra de `6px` de altura em `--brand-primary` sobre `--bg-muted`, porcentagem alinhada à direita e botão secundário `Continuar relatório`.
- **Últimos Lançamentos:** Lista contínua dentro de um único card com divisores `1px solid var(--border-subtle)` entre itens (em vez de cards dentro de cards).

### 6.4. Atos Pastorais (e Doutrinação / Visitas)
- **Remover as pills duplicadas** no topo (`Atos Pastorais`, `Doutrinação`, `Visitas`), pois já existem na navegação principal.
- **Cabeçalho da página:** Título + contador total discreto (`1 registro em 2026`) + nota informativa em texto sutil com ícone SVG `Info` (sem caixa cinza pesada).
- **Grid de Categorias (3 colunas no desktop):**
  - Nome da categoria no topo, contador grande à esquerda.
  - Botão `+1` em formato compacto (`min-width: 44px`, `height: 36px`), estilo secundário (`--bg-subtle` com borda) que fica `--brand-primary` no hover/active, evitando 6 botões verde-escuro gritando na mesma tela.
  - Clicar no card filtra o histórico abaixo (estado selecionado com borda `--brand-primary` e fundo `--brand-soft`).
- **Histórico de Lançamentos:** Lista limpa com data formatada em `tabular-nums`, observação em `--text-secondary` e ações (`Editar`, `Excluir`) com ícones SVG discretos.

### 6.5. Relatório 2026
- **Cabeçalho de Progresso:** Sem borda verde-limão. Título `Relatório 2026`, subtítulo institucional, versículo e barra de progresso fina (`6px`).
- **Grid de Seções (I-II, A, B, C, D, 37, IV-V):**
  - Identificador da seção (`I–II`, `A`, `B`...) como tipografia limpa em `--text-muted` ou pequena caixa quadrada neutra (`--bg-subtle`), corrigindo a quebra de linha observada em `IV-V`.
  - Status com **ponto indicador (dot 6px)** + texto discreto (ex: `● Em andamento`, `○ 0 de 5`, `● Concluído`) em vez de pílulas verdes pesadas.

---

## 7. Responsividade & Experiência Mobile (Prioridade)

O uso pastoral frequentemente acontece no celular (logo após uma visita, culto ou ato pastoral). A interface mobile deve parecer um aplicativo nativo minimalista.

### Breakpoints
- **Mobile:** `< 640px` (1 coluna, Bottom Bar)
- **Tablet:** `640px – 1023px` (2 colunas, Drawer lateral ou Bottom Bar)
- **Desktop:** `>= 1024px` (Sidebar fixa + grid de 3 colunas)

### Padrões Mobile Obrigatórios
1. **Bottom Navigation Bar (Fixa no rodapé):**
   - Altura: `64px + env(safe-area-inset-bottom)`.
   - Fundo `--bg-surface` com `border-top: 1px solid var(--border-subtle)`.
   - **5 itens máximos:** `Início`, `Atos`, `Visitas`, `Relatório` e `Mais` (que abre um Bottom Sheet com `Doutrinação`, `Identificação` e `Sair`).
   - Ícone SVG `20px` + label `11px`.
2. **Header Mobile (`56px`, sticky):**
   - Esquerda: Título da tela atual (`18px`, Serif).
   - Direita: Seletor de ano compacto (`2026 ▾`) + botão circular/quadrado `+` (`36x36px`) em `--brand-primary`.
3. **Alvos de Toque (Touch Targets):**
   - Todos os botões interativos, itens de lista clicáveis e o botão `+1` devem ter área clicável mínima de **`44x44px`**.
4. **Cards de Atos Pastorais no Mobile:**
   - Em telas `< 640px`, o grid de 3 colunas vira uma **lista vertical compacta** (1 linha por categoria):
     - Esquerda: Nome da categoria + contador abaixo.
     - Direita: Botão `+1` de `44x44px`.
   - Isso permite ver todas as 6 categorias quase sem rolar a tela.
5. **Bottom Sheets em vez de Modais:**
   - Formulários de *Registro Rápido*, filtros de mês e confirmações de exclusão devem abrir como **Bottom Sheet** (gaveta subindo da base da tela com alça superior `36x4px`), facilitando o uso com uma mão só.
6. **Prevenção de Overflow:**
   - Nunca permitir scroll horizontal na página.
   - Títulos longos (ex: *"Bênçãos Nupciais (com ou sem efeito civil)"*) devem quebrar linha naturalmente sem empurrar o botão `+1`.

---

## 8. Checklist de Implementação

- [ ] Substituir todas as sombras pesadas de cards por `1px solid var(--border-subtle)`.
- [ ] Remover todas as bordas superiores coloridas (`border-top` verde/limão).
- [ ] Carregar fontes `Newsreader` (ou `Source Serif 4`) e `Inter` e aplicar `tabular-nums` em todos os contadores e datas.
- [ ] Padronizar todos os ícones em SVG inline (`stroke-width="1.5"`).
- [ ] Migrar a sidebar desktop para neutra clara (`--bg-subtle`) e implementar a Bottom Bar no mobile.
- [ ] Remover botões duplicados (`+ Registro rápido`) e abas redundantes em *Atos Pastorais*.
- [ ] Testar todas as telas em viewport `375x812` (iPhone) e `390x844` garantindo alvos de toque `>= 44px`.