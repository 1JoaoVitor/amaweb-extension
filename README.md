# Avaliador AMAWeb — Extensão de Navegador

Extensão para navegadores baseados em Chromium (Manifest V3) que integra o motor de avaliação de acessibilidade **AMAWeb** (UNIFESP / IFRS) — alinhado às diretrizes **WCAG 2.2** e à norma **ABNT NBR 17225** — diretamente à página avaliada, associando diagnósticos normativos a marcações visuais no DOM sem deslocar o layout.

---

## Como Instalar e Usar

Como a extensão ainda não está publicada na Chrome Web Store, a instalação é feita manualmente pelo **Modo do Desenvolvedor**:

1. **Baixar o repositório:**
   - Clique em **Code → Download ZIP** aqui no GitHub e extraia o arquivo em uma pasta no seu computador *(ou clone o repositório com `git clone`)*.
2. **Abrir a página de extensões:**
   - No Google Chrome (ou Edge/Brave), acesse `chrome://extensions/` na barra de endereços.
3. **Ativar o Modo do Desenvolvedor:**
   - No canto superior direito, ative a chave **Modo do desenvolvedor** (*Developer mode*).
4. **Carregar a extensão:**
   - Clique em **Carregar sem compactação** (*Load unpacked*) e selecione a pasta **`extension/`** dentro do repositório (a pasta que contém o arquivo `manifest.json`).
5. **Fixar e usar:**
   - Fixe o ícone da extensão na barra do navegador, abra a página desejada, clique no ícone para abrir o painel lateral, aceite o termo de consentimento de envio do HTML e clique em **Avaliar Página**.

---

## Principais Funcionalidades

- **Avaliação no navegador (DOM renderizado):** captura o HTML renderizado da aba ativa e o envia ao motor do AMAWeb, permitindo avaliar também SPAs e páginas autenticadas (atrás de login).
- **Painel lateral completo:** exibe nota de conformidade, totais por categoria (Aceitáveis, Revisar manualmente e Erros) e por nível WCAG (`A`, `AA`, `AAA`).
- **Referências normativas (WCAG + ABNT NBR 17225):** cada ocorrência apresenta descrição, elementos afetados e abas **Conforme WCAG** e **Conforme ABNT** (requisitos e recomendações).
- **Marcações visuais sem deslocar o layout:** insere selos sobre os elementos da página fora do fluxo do documento, com destaque individual sob demanda e filtragem por categoria, nível e visibilidade.
- **Inspeção da ordem de foco:** enumera os elementos focáveis visíveis da página e permite clicar nos marcadores ou navegar com `Tab` acompanhando o foco real no painel.
- **Exportação de relatório:** exporta os resultados da avaliação em formato `.json`.

---

## Arquitetura (Manifest V3)

- **Painel Lateral (`extension/sidepanel/`):** interface do usuário, resumo, filtros, detalhes normativos, controle de ordem de foco e exportação JSON.
- **Service Worker (`extension/background/`):** gerencia a abertura do painel, roteamento de mensagens e comunicação (`POST` JSON) com a API do AMAWeb.
- **Content Scripts (`extension/content/`):**
  - `dom-capture.js`: clona o DOM renderizado e remove apenas as marcações da própria extensão (`amaweb-*`), preservando o conteúdo da página.
  - `overlay-manager.js`: desenha marcações em **duas camadas** fora do fluxo (`absolute` e `fixed`/`sticky`) com `transform: translate3d`, agrupa marcadores próximos (`< 60 px` por eixo na mesma camada) e executa a **busca resiliente em cascata** (4 estágios: seletor validado por tag e texto → `id` → `href`/`src` ou texto exato → desempate pelo caminho de tags folha → raiz).
  - `focus-order-manager.js`: identifica elementos focáveis visíveis, ordena por `tabIndex`/DOM e sincroniza o foco real com o painel.
- **Núcleo (`extension/core/`):** normaliza e traduz os resultados (`amaweb-adapter.js`), associa referências da ABNT NBR 17225 (`abnt.json`), mantém cache por aba (`cache-store.js`) e gera relatórios (`export-report.js`).

---

## Privacidade e Permissões

- **Permissões mínimas:** declara apenas `activeTab`, `scripting`, `sidePanel` e `storage`, com `host_permissions` restritas aos domínios do AMAWeb (`https://ases.unifesp.br/*` e `https://amaweb.unifesp.br/*`).
- **Consentimento explícito:** antes de transmitir o HTML capturado ao serviço AMAWeb, a interface solicita consentimento do usuário. Como a captura inclui o conteúdo renderizado na aba (inclusive em páginas autenticadas), recomenda-se atenção ao avaliar páginas com dados sensíveis.

---

## Limitações Conhecidas

- **Shadow DOM e iframes cross-origin:** elementos encapsulados em *Shadow Roots* fechados ou em `iframes` de outra origem não são inspecionados.
- **CSS externo:** como o envio ao motor é feito por fragmento HTML capturado da aba, verificações que dependem de folhas de estilo externas podem diferir da modalidade por URL do portal AMAWeb.
- **Páginas internas do navegador:** endereços como `chrome://` e lojas de extensões bloqueiam a execução de *content scripts*.

---

## Testes Unitários

Para executar a suíte de testes unitários do núcleo (`tests/core.test.mjs`) com Node.js (v22+):

```bash
npm test
```

---

## Estrutura e Documentação Técnica

- `extension/` — código-fonte da extensão (Manifest V3).
- `tests/` — testes unitários dos módulos de núcleo.
- `docs/Trabalho_de_Conclusão_de_Curso___João_Vitor_Evangelista_de_Souza/` — texto completo do trabalho em LaTeX.
- `docs/RESULTADOS-TESTES-SITES.md` — registro das rodadas de avaliação e comparação entre extensão e portal.
- `docs/Testes Extensão/` — HTMLs capturados, relatórios JSON exportados (com dados do SEI anonimizados) e scripts de medição.
- `docs/referencia-amaweb/` e `docs/test-pages/` — arquivos de referência do catálogo de regras e páginas locais de teste.
