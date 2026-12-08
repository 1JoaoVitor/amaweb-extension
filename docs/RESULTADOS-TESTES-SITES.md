# Resultados dos Testes em Múltiplos Sites — Extensão AMAWeb

> Registro das rodadas de avaliação. Contagens no formato `A AA AAA` (níveis WCAG),
> modo de contagem **por regras**. Comparação extensão × portal (modalidade HTML) e,
> adicionalmente, modalidade URL do portal.

## Contexto da rodada

- **Data/hora:** 11/11/2026, 20h16 - 21h50 (America/Sao_Paulo)
- **Navegador:** Chrome 157.0.8103.79 (64 bits)
- **Sistema operacional:** Windows 11
- **Versão da extensão:** 2.0 (build local; a ser publicada)
- **Endpoint:** `https://ases.unifesp.br/server/amp/eval/html` (homologação)
- **Acesso:** sites 1 a 10 avaliados **sem login/conta**; o site 11 (SEI) foi avaliado
  **com login** (conta institucional UNIFESP), em rodada posterior, justamente para
  demonstrar a avaliação de página autenticada.

## Amostra (URLs)

| # | Site | URL |
|---|---|---|
| 1 | Portal UNIFESP | https://portal.unifesp.br/ |
| 2 | Wikipédia (página principal) | https://pt.wikipedia.org/wiki/Wikip%C3%A9dia:P%C3%A1gina_principal |
| 3 | Twitter/X (tela de entrada) | https://x.com/ |
| 4 | Globo | https://www.globo.com/ |
| 5 | AMAWeb | https://amaweb.unifesp.br/ |
| 6 | Amazon Brasil | https://www.amazon.com.br/ |
| 7 | gov.br (portal) | https://www.gov.br/pt-br |
| 8 | Consórcio 123 (login) | https://www.consorcio123sistema.com.br/sbe-web/login/login.html |
| 9 | GitHub (home) | https://github.com/?locale=pt-br |
| 10 | FalaBR / Ouvidoria (etapa 1) | https://falabr.cgu.gov.br/v2/manifestacoes/registrar |
| 11 | SEI UNIFESP (página autenticada) | https://sei.unifesp.br/ (área logada: Controle de Acessos Externos) |

---

## Site 1 — Portal UNIFESP

| Categoria | Extensão (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|
| Aceitáveis | 15 / 8 / 0 | 16 / 6 / 0 |
| Revisar manualmente | 4 / 1 / 3 | 4 / 0 / 2 |
| Erros | 10 / 1 / 1 | 6 / 1 / 1 |
| **Nota** | **7,3** | **8,2** |

> Correção (conferida nos JSONs): a extensão tem **Revisar manualmente 4/1/3 = 8**
> (total 43 resultados), não 4/1/2. O portal na modalidade HTML tem 4/1/2 = 7 (total 42).
> A diferença é exatamente 1 prática ``revisar manualmente'' de nível AAA a mais na
> extensão, com nota idêntica (7,3). Os números por nível acima são da extensão e da
> modalidade URL; para a modalidade HTML, ver a nota abaixo.

- **Extensão × Portal (HTML):** mesma nota (7,3). A verificação automática dos JSONs
  (`comparar.mjs`) acusou **43 resultados na extensão contra 42 no portal** --- um
  ``Revisar manualmente'' de nível AAA a mais na extensão ---, sem alteração da nota. É
  diferença de contagem/apresentação de uma prática, não do diagnóstico do motor. (Na
  leitura visual dos contadores os valores pareciam idênticos.)
- **Página grande:** avaliou normalmente (OK).
- **URL × HTML:** a modalidade URL teve nota maior (8,2 vs 7,3) e menos erros de nível A
  (6 vs 10), consistente com a resolução de CSS externo (mais testes de contraste) na
  avaliação por URL.

---

## Site 2 — Wikipédia (página principal)

| Categoria | Extensão (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|
| Aceitáveis | 11 / 10 / 0 | 10 / 10 / 0 |
| Revisar manualmente | 5 / 1 / 3 | 5 / 1 / 2 |
| Erros | 10 / 1 / 0 | 11 / 1 / 0 |
| **Nota** | **7,2** | **6,9** |

- **Extensão × Portal (HTML):** idênticos.
- **URL × HTML:** a modalidade URL teve nota ligeiramente menor (6,9 vs 7,2), com +1 erro
  de nível A e -1 revisão AAA, novamente coerente com a diferença de resolução de CSS
  entre as modalidades.

---

---

## Site 3 — Twitter/X (tela de entrada)

| Categoria | Extensão (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|
| Aceitáveis | 18 / 3 / 0 | 18 / 3 / 0 |
| Revisar manualmente | 3 / 1 / 2 | 3 / 1 / 2 |
| Erros | 4 / 1 / 0 | 4 / 1 / 0 |
| **Nota** | **8,7** | **8,7** |

- **Extensão × Portal (HTML):** idênticos.
- **URL × HTML:** idênticos também (nota 8,7 nas duas modalidades e mesmos contadores).

---

## Site 4 — AMAWeb

| Categoria | Extensão (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|
| Aceitáveis | 18 / 8 / 0 | 18 / 7 / 0 |
| Revisar manualmente | 4 / 0 / 2 | 4 / 0 / 2 |
| Erros | 0 / 0 / 0 | 0 / 0 / 0 |
| **Nota** | **10** | **10** |

- **Extensão × Portal (HTML):** idênticos.
- **URL × HTML:** nota 10 em ambas; diferença de apenas 1 aceitável de nível AA
  (extensão/HTML 8, URL 7). Página sem erros — referência "acessível" da amostra.

---

## Site 5 — Globo

| Categoria | Extensão (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|
| Aceitáveis | 14 / 5 / 0 | 12 / 5 / 0 |
| Revisar manualmente | 3 / 1 / 3 | 3 / 1 / 3 |
| Erros | 9 / 3 / 1 | 9 / 3 / 1 |
| **Nota** | **6,8** | **6,6** |

- **Extensão × Portal (HTML):** idênticos.
- **URL × HTML:** notas próximas (6,8 vs 6,6); a extensão/HTML registrou 2 aceitáveis de
  nível A a mais. Os erros foram idênticos nas duas modalidades.

---

## Site 6 — Consórcio 123 (login)

| Categoria | Extensão (A / AA / AAA) | Portal URL |
|---|---|---|
| Aceitáveis | 5 / 3 / 0 | — |
| Revisar manualmente | 1 / 0 / 1 | — |
| Erros | 8 / 0 / 0 | — |
| **Nota** | **5,4** | **erro no portal** |

- **Extensão × Portal (HTML):** idênticos.
- **URL × HTML:** a modalidade **URL do portal falhou** ("erro desconhecido no portal"),
  enquanto a extensão avaliou a página normalmente (nota 5,4). Este é um caso em que a
  extensão conseguiu avaliar uma página que a avaliação por URL não processou --- evidência
  direta da vantagem de avaliar o DOM renderizado capturado no navegador.

---

## Site 7 — Amazon Brasil

| Categoria | Extensão (A / AA / AAA) | Portal HTML (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|---|
| Aceitáveis | 17 / 8 / 0 | 16 / 8 / 0 | 17 / 8 / 0 |
| Revisar manualmente | 5 / 1 / 3 | 5 / 1 / 3 | 5 / 1 / 3 |
| Erros | 7 / 2 / 1 | 8 / 2 / 1 | 7 / 2 / 1 |
| **Nota** | **7,6** | **7,3** | **7,7** |

- **Extensão × Portal (HTML):** pequena diferença (7,6 vs 7,3; 1 aceitável e 1 erro de
  nível A). **Não é divergência da ferramenta:** foi necessário recarregar a página (F5)
  antes da captura da extensão, e a Amazon altera o conteúdo a cada carregamento (anúncios,
  recomendações). Ou seja, o HTML avaliado pela extensão e o submetido ao portal
  correspondiam a estados diferentes da mesma página. Registra-se como efeito de conteúdo
  dinâmico, não de adaptação.

---

## Site 8 — gov.br (portal)

| Categoria | Extensão (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|
| Aceitáveis | 15 / 10 / 2 | 14 / 10 / 2 |
| Revisar manualmente | 3 / 1 / 2 | 3 / 1 / 2 |
| Erros | 4 / 0 / 0 | 4 / 0 / 0 |
| **Nota** | **8,9** | **8,8** |

- **Extensão × Portal (HTML):** idênticos.
- **URL × HTML:** notas muito próximas (8,9 vs 8,8), diferença de 1 aceitável de nível A.

---

## Site 9 — GitHub (home) — NÃO AVALIADO

- Todas as tentativas de avaliação ficaram em carregamento indefinido; a tentativa de
  avaliar a partir do HTML salvo localmente também não concluiu. O site não produziu
  resultado nem pela extensão nem pelo portal nesta rodada.
- Registra-se como **caso não avaliado**. A causa não foi determinada (possíveis fatores:
  tamanho/complexidade da página, tempo de resposta do serviço ou do \textit{fetch}).
  Para a análise, este site é excluído do denominador de equivalência e tratado como
  ocorrência a investigar.

---

## Site 10 — FalaBR / Ouvidoria (etapa 1 — Relato)

| Categoria | Extensão (A / AA / AAA) | Portal URL (A / AA / AAA) |
|---|---|---|
| Aceitáveis | 10 / 10 / 0 | 14 / 10 / 0 |
| Revisar manualmente | 2 / 0 / 2 | 2 / 0 / 2 |
| Erros | 10 / 0 / 0 | 7 / 0 / 0 |
| **Nota** | **7,1** | **8,1** |

- **Extensão × Portal (HTML):** idênticos.
- **URL × HTML:** a modalidade URL teve nota maior (8,1 vs 7,1), com mais aceitáveis de
  nível A (14 vs 10) e menos erros (7 vs 10), consistente com a resolução de CSS externo na
  avaliação por URL --- diferença de modalidade, não da ferramenta.

---

## Site 11 — SEI UNIFESP (página autenticada, rodada posterior)

Avaliado **com login** (conta institucional UNIFESP), na tela "Controle de Acessos
Externos" (área logada). Objetivo: demonstrar a avaliação de uma página que só existe
após autenticação.

| Categoria | Extensão (A / AA / AAA) | Portal URL |
|---|---|---|
| Aceitáveis | 7 / 3 / 0 | — |
| Revisar manualmente | 2 / 1 / 1 | — |
| Erros | 4 / 0 / 0 | — |
| **Nota** | **7,8** | **só a home (sem login)** |

- **Extensão × Portal (HTML):** idênticos (nota 7,8; 18 resultados; mesmo perfil por
  categoria e nível, confirmado pelo `comparar.mjs`).
- **URL × HTML:** a modalidade URL do portal **não alcança a página autenticada**: ao
  submeter a URL, o portal avalia apenas a tela inicial/login do SEI, não o conteúdo
  pós-login. A extensão, por capturar o DOM já renderizado na aba logada, avaliou a página
  real. É o caso mais forte da vantagem da abordagem para páginas protegidas.
- **Privacidade:** o HTML e os JSONs exportados continham dados pessoais (nome, e-mail,
  números de processo, identificadores de sessão). Os arquivos versionados no repositório
  foram **anonimizados** (dados substituídos por marcadores). A captura de tela **não** é
  usada no trabalho; o SEI é citado apenas textualmente.

---

## Síntese da equivalência extensão × portal (HTML)

> Verificação automática pelo script `Testes Extensão/comparar.mjs`, que compara os JSONs
> exportados por campos comuns (nota normalizada, número de resultados e perfil por
> categoria/nível). Execução: `node comparar.mjs` dentro da pasta `Testes Extensão`.

| # | Site | Extensão × HTML | Observação |
|---|---|---|---|
| 1 | Portal UNIFESP | Nota igual; 43 vs 42 resultados | +1 ``Revisar'' AAA na extensão; nota inalterada (apresentação) |
| 2 | Wikipédia | Equivalente | — |
| 3 | Twitter/X | Equivalente | URL também idêntica |
| 4 | AMAWeb | Equivalente | referência acessível (nota 10) |
| 5 | Globo | Equivalente | — |
| 6 | Consórcio 123 | Equivalente | URL do portal falhou; extensão avaliou |
| 7 | Amazon | Nota 7,6 vs 7,3 | conteúdo dinâmico entre capturas (F5); não é adaptação |
| 8 | gov.br | Equivalente | — |
| 9 | GitHub | Não avaliado | carregamento indefinido |
| 10 | FalaBR | Equivalente | — |
| 11 | SEI UNIFESP | Equivalente | página autenticada; URL do portal só pega a home |

Dos 11 sites da amostra, 10 foram efetivamente avaliados (o GitHub não produziu resultado
por nenhuma via). A extensão produziu resultado **totalmente equivalente** ao portal
(modalidade HTML) em **8** deles (Wikipédia, Twitter/X, AMAWeb, Globo, Consórcio 123,
gov.br, FalaBR e SEI). Nos 2 restantes, a verificação por script explicou a causa: no
Portal UNIFESP, uma única prática a mais na contagem da extensão, **sem alteração da nota**
(diferença de apresentação); na Amazon, conteúdo dinâmico que mudou entre as duas capturas
(mesmo com novas tentativas de recarregar, anúncios e popups impediram capturar o mesmo
HTML nas duas vias). Em nenhum caso houve alteração do diagnóstico do motor.

Dois sites evidenciam a vantagem da abordagem em páginas que a modalidade URL não alcança:
o **Consórcio 123** (a avaliação por URL do portal falhou) e o **SEI** (página
autenticada; a URL do portal só avalia a tela inicial, enquanto a extensão avaliou o
conteúdo pós-login a partir do DOM renderizado).

> Nota de formatação: o export da extensão usa ponto decimal (`8.7`) e o do portal usa
> vírgula (`8,7`); são a mesma nota. Padronizar o separador na exportação da extensão fica
> como melhoria menor.

---

## Observações transversais (bugs/achados durante a coleta)

- **Links WCAG/ABNT no painel de detalhes (corrigido):** os links diretos para a técnica
  WCAG e para a norma ABNT apontavam para URLs inválidas/genéricas. Foram removidos; a
  referência da técnica e os IDs/títulos ABNT seguem exibidos como texto.

- **Falso "Oculto" em elementos visíveis (a investigar após a coleta):** em alguns cards
  (ex.: "Tabelas de dados sem o elemento caption", na Wikipédia), a navegação entre
  ocorrências marca itens como "(Oculto)" mesmo estando visíveis na página. Causa provável:
  critérios agressivos em `obterCaixaVisivel` (`overlay-manager.js`) --- limiar de dimensão
  mínima (`width/height <= 2`) e deslocamento negativo (`isOffDocument`) ---, possivelmente
  agravado por o mecanismo de busca casar com um nó aninhado de dimensão pequena. O caso do
  "skip link" ("pular para o conteúdo"), por outro lado, é corretamente marcado como oculto,
  pois esse padrão fica fora da tela até receber foco.
  Decisão metodológica: **não alterar a lógica de visibilidade durante a coleta**, para não
  invalidar a comparação entre os sites já avaliados; investigar e corrigir após concluir os
  10 sites, revalidando os casos de elementos genuinamente ocultos (Desafio B).

<!-- Próximos sites: adicionar na mesma estrutura conforme forem avaliados. -->
