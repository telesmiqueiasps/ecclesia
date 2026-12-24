# SIMPresb — Melhorias de interface

## Regras para a IA da IDE
- Altere somente o front (HTML, CSS e JS de interface). Não mude API, banco, campos nem regras de negócio.
- Mantenha a logo atual, as cores e os arquivos de marca já usados no projeto.
- Ícones somente em SVG, no padrão atual. Sem emojis e sem degradês.
- Priorize o celular (Android e iOS), a partir de 360px.
- Execute uma etapa por vez, liste os arquivos que vai alterar e pare para eu validar.

## Etapa 1 — Estrutura e mobile
- Remover o título repetido no cabeçalho superior; fica só o título da página. No desktop, o cabeçalho mantém ano e "Registrar", alinhados à largura do conteúdo.
- Abaixo de 768px: trocar a lateral por barra inferior fixa: **Início · Registros · [+] · Relatório · Mais**.
  - "Registros" reúne Atos, Doutrinação e Visitas em um controle segmentado.
  - "Mais" contém Identificação e Sair.
  - No celular, o "+" central é o único botão de registrar.
- `viewport-fit=cover` e `env(safe-area-inset-*)` na barra e nas folhas.
- Usar `100dvh` no lugar de `100vh`.
- Campos com fonte de 16px; alvos de toque de no mínimo 44px; sem rolagem horizontal.
- O conteúdo nunca fica escondido atrás da barra inferior.

## Etapa 2 — Login
- Usar a logo **sem** a assinatura embutida. Escrever "Sistema de Informações do Ministro Presbiteriano" como texto, com no mínimo 13px.
- Remover as ondas de fundo.
- A partir de 1024px: duas colunas. Esquerda em verde-escuro, com a logo negativa grande e o versículo "Dar-vos-ei pastores segundo o meu coração, que vos apascentem com conhecimento e com inteligência. Jeremias 3.15". Direita com o formulário.
- No celular: sem cartão, logo vertical no alto, campos sobre o fundo liso, botão na largura toda.
- Adicionar mostrar/ocultar senha e "Esqueci minha senha" (Supabase Auth, com tela para definir a nova senha).
- `autocomplete="email"` e `"current-password"`; botão com estado "Entrando..." e erro claro abaixo do formulário.
- Manter o rodapé "Desenvolvido por Teles · 2026".

## Etapa 3 — Atos, Doutrinação e Visitas
- Substituir a grade de cartões por uma lista em um único bloco, com divisórias.
- Cada linha: nome à esquerda, número e botão quadrado "+" verde (44px) à direita, com `aria-label`.
- "+" registra 1 na data de hoje e mostra "Desfazer" por 5 segundos, sem permitir duplo envio.
- Tocar no nome filtra o histórico daquela categoria, com opção de limpar o filtro.
- O aviso de categoria independente vira uma linha pequena apenas em "Profissões de Fé & Batismos".
- Manter "Outros" com o campo de descrição.
- Histórico agrupado por mês. No celular, tocar no item abre a folha com Editar e Excluir (excluir pede confirmação).

## Etapa 4 — Relatório
- No topo: barra de progresso, percentual e botão primário **"Continuar de onde parei"** (abre a primeira seção incompleta).
- Substituir os cartões por uma lista de seções: I–II, A, B, C, D, Art. 37, IV–V.
- Nas seções A–D, mostrar cinco tracinhos (preenchidos conforme as respostas) e o texto "2 de 5", com a epígrafe em linha pequena.
- "Emitir relatório (PDF)" vira um botão abaixo da lista, não um item.
- Textos de estado com contraste AA.

## Etapa 5 — Folhas e comportamento no aparelho
- No celular, registro e edição abrem em folha inferior; no desktop, em diálogo.
- O botão voltar do Android e o gesto do iOS fecham a folha sem sair da tela (History API).
- Com o teclado aberto, o botão Salvar continua visível.
- Foco preso na folha enquanto aberta e devolvido ao fechar.
- Aviso "Sem conexão" ou "N para enviar" apenas quando for o caso.
- Android: botão "Instalar app" em "Mais" (`beforeinstallprompt`).
- iOS: dica dispensável "Compartilhar → Adicionar à Tela de Início", só quando não estiver instalado.
- Atualizar a versão do cache do service worker.

## Pronto quando
- [ ] Telas revisadas em 360, 390, 768 e 1440px
- [ ] Testado em um Android e um iPhone reais, no navegador e instalado
- [ ] Sem zoom ao focar campos e sem rolagem horizontal
- [ ] Registro concluído em menos de 10 segundos
- [ ] Totais e histórico continuam corretos