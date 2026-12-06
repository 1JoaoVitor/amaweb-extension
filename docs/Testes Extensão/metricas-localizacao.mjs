#!/usr/bin/env node
/**
 * metricas-localizacao.mjs
 * ------------------------------------------------------------------
 * Mede a TAXA DE LOCALIZAÇÃO da extensão AMAWeb de forma offline,
 * usando jsdom sobre o HTML salvo de cada site avaliado.
 *
 * Para cada elemento reportado pelo motor (pointer + htmlCode), o
 * script reproduz fielmente a cascata de `encontrarElementoRobusto`
 * de extension/content/overlay-manager.js e registra:
 *   - se o elemento foi localizado no DOM;
 *   - em qual estágio da cascata foi localizado;
 *   - o motivo quando não foi localizado.
 *
 * Também executa uma ABLAÇÃO da busca resiliente, medindo a taxa de
 * localização considerando apenas subconjuntos progressivos da
 * cascata:
 *   S1  seletor exato (querySelector do pointer, com validação)
 *   S2  S1 + getElementById
 *   S3  S2 + casamento por rota (href/src) e por texto exato
 *   S4  S3 + desempate por similaridade de caminho de tags (completo)
 *
 * Uso:
 *   node metricas-localizacao.mjs            # todos os sites
 *   node metricas-localizacao.mjs Globo      # um site
 *   node metricas-localizacao.mjs --json     # saída JSON agregada
 *
 * Observação: jsdom não calcula layout; critérios de visibilidade
 * (tamanho/posição na tela) NÃO são avaliados aqui. Esta métrica
 * mede exclusivamente a capacidade de REENCONTRAR o nó no DOM a
 * partir dos dados do relatório. A análise de visibilidade/layout é
 * feita no script Playwright (metricas-visibilidade.mjs).
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const __dirname = dirname(fileURLToPath(import.meta.url));

/* ------------------------------------------------------------------ *
 * Descoberta de sites e seus arquivos
 * ------------------------------------------------------------------ */

function descobrirSites() {
  const entradas = readdirSync(__dirname, { withFileTypes: true });
  const sites = [];
  for (const ent of entradas) {
    if (!ent.isDirectory()) continue;
    const dir = join(__dirname, ent.name);
    const arquivos = readdirSync(dir);
    const htmlPagina = arquivos.find(f =>
      f.toLowerCase().endsWith('.html'));
    // JSON da extensão (tolera o typo "avaliaco" do Consorcio123)
    const jsonExt = arquivos.find(f =>
      /^avalia[cç][aã]?o?-.*-extensao\.json$/i.test(f) ||
      /^avaliaco-.*-extensao\.json$/i.test(f));
    if (htmlPagina && jsonExt) {
      sites.push({
        nome: ent.name,
        html: join(dir, htmlPagina),
        json: join(dir, jsonExt),
      });
    }
  }
  return sites.sort((a, b) => a.nome.localeCompare(b.nome));
}

/* ------------------------------------------------------------------ *
 * Extração dos elementos reportados pelo motor
 * ------------------------------------------------------------------ */

function extrairElementos(jsonPath) {
  const bruto = readFileSync(jsonPath, 'utf8').replace(/^\uFEFF/, '');
  const dados = JSON.parse(bruto);
  const elementos = [];
  for (const chave of Object.keys(dados)) {
    const teste = dados[chave];
    if (!teste || typeof teste !== 'object') continue;
    const lista = teste?.Elementos?.elementosHtml;
    if (!Array.isArray(lista)) continue;
    for (const el of lista) {
      if (!el) continue;
      const pointer = (el.pointer || '').trim();
      const htmlCode = (el.htmlCode || '').trim();
      if (!pointer && !htmlCode) continue;
      elementos.push({
        teste: chave,
        tipo: teste['Tipo de erro'] || '',
        pointer,
        htmlCode,
      });
    }
  }
  return elementos;
}

/* ------------------------------------------------------------------ *
 * Reprodução fiel de encontrarElementoRobusto (overlay-manager.js)
 * ------------------------------------------------------------------ *
 * Retorna { elemento, estagio } onde estagio ∈
 *   'seletor'      -> querySelector exato validado
 *   'id'           -> getElementById
 *   'rota'         -> casamento por href/src
 *   'texto'        -> casamento por texto exato
 *   'similaridade' -> desempate por caminho de tags
 *   null (não localizado): elemento = null
 * O parâmetro `nivel` limita a cascata para a ablação:
 *   1 = só seletor | 2 = +id | 3 = +rota/texto | 4 = +similaridade
 */

function extrairRota(urlStr, win) {
  if (!urlStr) return '';
  try {
    const u = new win.URL(urlStr, 'http://local.test/');
    return decodeURIComponent(u.pathname + u.search + u.hash)
      .replace(/\/$/, '');
  } catch {
    return urlStr;
  }
}

function localizar(doc, win, pointer, htmlCodeDica, nivel = 4) {
  let tag = '', txt = '', href = '', src = '', id = '';
  const htmlOriginal = htmlCodeDica;

  if (htmlOriginal) {
    try {
      const temp = doc.createElement('div');
      temp.innerHTML = htmlOriginal;
      const el = temp.firstElementChild;
      if (el) {
        tag = el.tagName.toLowerCase();
        txt = el.textContent.trim();
        href = el.getAttribute('href');
        src = el.getAttribute('src');
        id = el.id;
      }
    } catch { /* html inválido: segue sem dica */ }
  }

  // Estágio 1: seletor exato validado
  try {
    const exato = pointer ? doc.querySelector(pointer) : null;
    if (exato) {
      let isValido = true;
      if (tag && exato.tagName.toLowerCase() !== tag) isValido = false;
      if (txt && txt.length > 1 && exato.textContent) {
        const exatoTxt = exato.textContent.trim();
        if (!exatoTxt.includes(txt) && !txt.includes(exatoTxt)) isValido = false;
      }
      if (isValido) return { elemento: exato, estagio: 'seletor' };
    }
  } catch { /* seletor inválido */ }

  if (!htmlOriginal || !tag) return { elemento: null, estagio: null, motivo: !htmlOriginal ? 'sem-htmlCode' : 'sem-tag' };
  if (nivel < 2) return { elemento: null, estagio: null, motivo: 'fora-seletor' };

  // Estágio 2: getElementById
  if (id) {
    const cand = doc.getElementById(id);
    if (cand) return { elemento: cand, estagio: 'id' };
  }
  if (nivel < 3) return { elemento: null, estagio: null, motivo: 'fora-id' };

  // Estágio 3: casamento por rota (href/src) e por texto exato
  const rotaAlvoHref = extrairRota(href, win);
  const rotaAlvoSrc = extrairRota(src, win);
  let candidatos = [];
  let viaTexto = false;

  if (rotaAlvoHref || rotaAlvoSrc) {
    for (const cand of doc.querySelectorAll(tag)) {
      let match = false;
      if (rotaAlvoHref && cand.hasAttribute('href') && extrairRota(cand.getAttribute('href'), win) === rotaAlvoHref) match = true;
      if (rotaAlvoSrc && cand.hasAttribute('src') && extrairRota(cand.getAttribute('src'), win) === rotaAlvoSrc) match = true;
      if (match) {
        const ct = cand.textContent ? cand.textContent.trim() : '';
        if (!txt || !ct || ct.includes(txt) || txt.includes(ct)) candidatos.push(cand);
      }
    }
  }

  if (candidatos.length === 0 && !rotaAlvoHref && !rotaAlvoSrc && txt.length > 2) {
    viaTexto = true;
    for (const cand of doc.querySelectorAll(tag)) {
      if (cand.textContent.trim() === txt) candidatos.push(cand);
    }
  }

  if (candidatos.length === 1) return { elemento: candidatos[0], estagio: viaTexto ? 'texto' : 'rota' };

  if (candidatos.length > 1) {
    if (nivel < 4) return { elemento: null, estagio: null, motivo: 'ambiguo-sem-similaridade' };
    // Estágio 4: desempate por similaridade de caminho de tags
    const tagsDoPointer = pointer.split('>').map(p => p.trim().split(':')[0].toLowerCase());
    let melhor = null, maior = -1;
    for (const cand of candidatos) {
      const tagsDoCand = [];
      let curr = cand;
      while (curr && curr.tagName) { tagsDoCand.unshift(curr.tagName.toLowerCase()); curr = curr.parentElement; }
      let score = 0, pIdx = tagsDoPointer.length - 1, cIdx = tagsDoCand.length - 1;
      while (pIdx >= 0 && cIdx >= 0) {
        if (tagsDoPointer[pIdx] === tagsDoCand[cIdx]) { score++; pIdx--; cIdx--; }
        else if (cIdx > 0 && tagsDoPointer[pIdx] === tagsDoCand[cIdx - 1]) { cIdx--; }
        else break;
      }
      if (score > maior) { maior = score; melhor = cand; }
    }
    if (melhor) return { elemento: melhor, estagio: viaTexto ? 'texto' : 'similaridade' };
  }

  return { elemento: null, estagio: null, motivo: 'nao-encontrado' };
}

/* ------------------------------------------------------------------ *
 * Processamento de um site
 * ------------------------------------------------------------------ */

function processarSite(site) {
  const html = readFileSync(site.html, 'utf8');
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  const win = dom.window;
  const elementos = extrairElementos(site.json);

  const porEstagio = { seletor: 0, id: 0, rota: 0, texto: 0, similaridade: 0 };
  const motivosFalha = {};
  let localizados = 0;

  // Ablação: taxa acumulada por nível
  const ablacao = { 1: 0, 2: 0, 3: 0, 4: 0 };

  for (const el of elementos) {
    const r = localizar(doc, win, el.pointer, el.htmlCode, 4);
    if (r.elemento) {
      localizados++;
      porEstagio[r.estagio] = (porEstagio[r.estagio] || 0) + 1;
    } else {
      motivosFalha[r.motivo || 'desconhecido'] = (motivosFalha[r.motivo || 'desconhecido'] || 0) + 1;
    }
    for (const nivel of [1, 2, 3, 4]) {
      if (localizar(doc, win, el.pointer, el.htmlCode, nivel).elemento) ablacao[nivel]++;
    }
  }

  const total = elementos.length;
  dom.window.close();
  return { nome: site.nome, total, localizados, porEstagio, motivosFalha, ablacao };
}

/* ------------------------------------------------------------------ *
 * Formatação de saída
 * ------------------------------------------------------------------ */

function pct(n, d) { return d === 0 ? '—' : ((100 * n) / d).toFixed(1) + '%'; }

function imprimirSite(r) {
  console.log(`\n### ${r.nome}`);
  console.log(`  Elementos reportados : ${r.total}`);
  console.log(`  Localizados          : ${r.localizados}  (${pct(r.localizados, r.total)})`);
  console.log(`  Por estágio da cascata:`);
  console.log(`    seletor exato      : ${r.porEstagio.seletor}`);
  console.log(`    getElementById     : ${r.porEstagio.id}`);
  console.log(`    rota href/src      : ${r.porEstagio.rota}`);
  console.log(`    texto exato        : ${r.porEstagio.texto}`);
  console.log(`    similaridade       : ${r.porEstagio.similaridade}`);
  console.log(`  Ablação (taxa acumulada):`);
  console.log(`    S1 só-seletor      : ${pct(r.ablacao[1], r.total)}`);
  console.log(`    S2 +id             : ${pct(r.ablacao[2], r.total)}`);
  console.log(`    S3 +rota/texto     : ${pct(r.ablacao[3], r.total)}`);
  console.log(`    S4 +similaridade   : ${pct(r.ablacao[4], r.total)}`);
  const falhas = Object.entries(r.motivosFalha).sort((a, b) => b[1] - a[1]);
  if (falhas.length) {
    console.log(`  Motivos de falha:`);
    for (const [m, n] of falhas) console.log(`    ${m.padEnd(26)}: ${n}`);
  }
}

/* ------------------------------------------------------------------ *
 * Main
 * ------------------------------------------------------------------ */

function main() {
  const args = process.argv.slice(2);
  const comoJson = args.includes('--json');
  const filtro = args.find(a => !a.startsWith('--'));

  let sites = descobrirSites();
  if (filtro) sites = sites.filter(s => s.nome.toLowerCase() === filtro.toLowerCase());
  if (sites.length === 0) { console.error('Nenhum site encontrado para:', filtro || '(todos)'); process.exit(1); }

  const resultados = [];
  for (const site of sites) {
    try { resultados.push(processarSite(site)); }
    catch (e) { console.error(`Erro ao processar ${site.nome}:`, e.message); }
  }

  if (comoJson) { console.log(JSON.stringify(resultados, null, 2)); return; }

  console.log('================================================================');
  console.log(' MÉTRICAS DE LOCALIZAÇÃO (offline, jsdom) — extensão AMAWeb');
  console.log('================================================================');
  for (const r of resultados) imprimirSite(r);

  // Agregado
  const agg = { total: 0, localizados: 0, porEstagio: { seletor: 0, id: 0, rota: 0, texto: 0, similaridade: 0 }, ablacao: { 1: 0, 2: 0, 3: 0, 4: 0 }, motivosFalha: {} };
  for (const r of resultados) {
    agg.total += r.total; agg.localizados += r.localizados;
    for (const k of Object.keys(agg.porEstagio)) agg.porEstagio[k] += r.porEstagio[k] || 0;
    for (const n of [1, 2, 3, 4]) agg.ablacao[n] += r.ablacao[n];
    for (const [m, c] of Object.entries(r.motivosFalha)) agg.motivosFalha[m] = (agg.motivosFalha[m] || 0) + c;
  }
  console.log('\n================================================================');
  console.log(' AGREGADO (todos os sites)');
  console.log('================================================================');
  imprimirSite({ nome: 'TOTAL', ...agg });
}

main();
