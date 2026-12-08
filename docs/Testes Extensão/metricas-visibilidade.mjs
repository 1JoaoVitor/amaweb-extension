#!/usr/bin/env node
/**
 * metricas-visibilidade.mjs
 * ------------------------------------------------------------------
 * Mede, em navegador real (Chromium via Playwright), aspectos da
 * sinalização visual que dependem de LAYOUT e que o jsdom não captura:
 *
 *   1. Quantificação do "oculto": quantos elementos localizados são
 *      classificados como ocultos por `obterCaixaVisivel`, e por qual
 *      critério (tamanho, display, visibility, opacity, off-document,
 *      clip). Resolve a crítica do bug "Oculto" medindo seu impacto.
 *
 *   2. Preservação de leiaute: captura a bounding box de uma amostra
 *      de elementos da página ANTES e DEPOIS de injetar as camadas de
 *      overlay, e verifica se houve deslocamento (reflow). Overlays
 *      corretos usam position absolute/fixed e NÃO devem mover o
 *      conteúdo.
 *
 *   3. Redução de marcadores pelo agrupamento: aplica a regra de
 *      agrupamento (raio de 60 px, mesma camada fixed/absolute) sobre
 *      os alvos localizados e compara o número de marcadores
 *      individuais com o número de grupos (badges) resultantes.
 *
 *   4. Desempenho: tempo de localização de todos os alvos e tempo de
 *      injeção/render das camadas de overlay.
 *
 * A lógica de visibilidade e de agrupamento é reproduzida fielmente a
 * partir de extension/content/overlay-manager.js (obterCaixaVisivel e
 * adicionarMarcacao / encontrarElementoRobusto).
 *
 * Uso:
 *   node metricas-visibilidade.mjs            # todos os sites
 *   node metricas-visibilidade.mjs Globo      # um site
 *   node metricas-visibilidade.mjs --headed   # navegador visível
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));

const VIEWPORT = { width: 1366, height: 768 };
const RAIO_AGRUPAMENTO = 60; // px — igual ao overlay-manager.js

/* ------------------------------------------------------------------ *
 * Descoberta de sites (mesma convenção do metricas-localizacao.mjs)
 * ------------------------------------------------------------------ */

function descobrirSites() {
  const entradas = readdirSync(__dirname, { withFileTypes: true });
  const sites = [];
  for (const ent of entradas) {
    if (!ent.isDirectory()) continue;
    const dir = join(__dirname, ent.name);
    const arquivos = readdirSync(dir);
    const htmlPagina = arquivos.find(f => f.toLowerCase().endsWith('.html'));
    const jsonExt = arquivos.find(f =>
      /-extensao\.json$/i.test(f));
    if (htmlPagina && jsonExt) {
      sites.push({ nome: ent.name, html: join(dir, htmlPagina), json: join(dir, jsonExt) });
    }
  }
  return sites.sort((a, b) => a.nome.localeCompare(b.nome));
}

function extrairElementos(jsonPath) {
  const dados = JSON.parse(readFileSync(jsonPath, 'utf8').replace(/^\uFEFF/, ''));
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
      elementos.push({ pointer, htmlCode });
    }
  }
  return elementos;
}

/* ------------------------------------------------------------------ *
 * Código executado DENTRO da página (navegador real)
 * ------------------------------------------------------------------ *
 * Reproduz fielmente obterCaixaVisivel, encontrarElementoRobusto e a
 * regra de agrupamento. Recebe a lista de (pointer, htmlCode) e devolve
 * as métricas. Serializado como string e injetado via page.evaluate.
 */

function analiseNaPagina({ els, raio }) {
  const elementos = els;
  const raioAgrupamento = raio;
  /* --- obterCaixaVisivel (fiel ao overlay-manager.js) --- */
  function obterCaixaVisivel(elemento) {
    const tag = elemento.tagName.toLowerCase();
    if (['html', 'body', 'head', 'meta', 'title', 'script', 'style', 'link'].includes(tag)) {
      return { rect: { top: 15, left: 15, width: 0, height: 0 }, oculto: false, criterio: 'estrutural' };
    }
    const rect = elemento.getBoundingClientRect();
    const estilo = window.getComputedStyle(elemento);
    const absoluteLeft = rect.left + window.scrollX;
    const absoluteTop = rect.top + window.scrollY;
    const absoluteRight = absoluteLeft + rect.width;
    const absoluteBottom = absoluteTop + rect.height;
    const isOffDocument = (absoluteRight <= 2 || absoluteBottom <= 2);
    const isClipped = (estilo.clip && estilo.clip !== 'auto' && estilo.clip !== 'none');
    let criterio = null;
    if (rect.width <= 2 || rect.height <= 2) criterio = 'tamanho';
    else if (estilo.display === 'none') criterio = 'display-none';
    else if (estilo.visibility === 'hidden') criterio = 'visibility-hidden';
    else if (parseFloat(estilo.opacity) < 0.1) criterio = 'opacity';
    else if (isOffDocument) criterio = 'off-document';
    else if (isClipped) criterio = 'clip';
    return { rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height }, oculto: criterio !== null, criterio };
  }

  /* --- extrairRota + encontrarElementoRobusto (fiel) --- */
  function extrairRota(urlStr) {
    if (!urlStr) return '';
    try {
      const u = new URL(urlStr, window.location.origin);
      return decodeURIComponent(u.pathname + u.search + u.hash).replace(/\/$/, '');
    } catch { return urlStr; }
  }

  function encontrarElementoRobusto(pointer, htmlOriginal) {
    let tag = '', txt = '', href = '', src = '', id = '';
    if (htmlOriginal) {
      try {
        const temp = document.createElement('div');
        temp.innerHTML = htmlOriginal;
        const el = temp.firstElementChild;
        if (el) { tag = el.tagName.toLowerCase(); txt = el.textContent.trim(); href = el.getAttribute('href'); src = el.getAttribute('src'); id = el.id; }
      } catch {}
    }
    try {
      const exato = pointer ? document.querySelector(pointer) : null;
      if (exato) {
        let ok = true;
        if (tag && exato.tagName.toLowerCase() !== tag) ok = false;
        if (txt && txt.length > 1 && exato.textContent) {
          const et = exato.textContent.trim();
          if (!et.includes(txt) && !txt.includes(et)) ok = false;
        }
        if (ok) return exato;
      }
    } catch {}
    if (!htmlOriginal || !tag) return null;
    if (id) { const c = document.getElementById(id); if (c) return c; }
    const rh = extrairRota(href), rs = extrairRota(src);
    let cands = [];
    if (rh || rs) {
      for (const c of document.querySelectorAll(tag)) {
        let m = false;
        if (rh && c.hasAttribute('href') && extrairRota(c.getAttribute('href')) === rh) m = true;
        if (rs && c.hasAttribute('src') && extrairRota(c.getAttribute('src')) === rs) m = true;
        if (m) { const ct = c.textContent ? c.textContent.trim() : ''; if (!txt || !ct || ct.includes(txt) || txt.includes(ct)) cands.push(c); }
      }
    }
    if (cands.length === 0 && !rh && !rs && txt.length > 2) {
      for (const c of document.querySelectorAll(tag)) if (c.textContent.trim() === txt) cands.push(c);
    }
    if (cands.length === 1) return cands[0];
    if (cands.length > 1) {
      const tp = pointer.split('>').map(p => p.trim().split(':')[0].toLowerCase());
      let melhor = null, maior = -1;
      for (const c of cands) {
        const tc = []; let cur = c; while (cur && cur.tagName) { tc.unshift(cur.tagName.toLowerCase()); cur = cur.parentElement; }
        let sc = 0, pi = tp.length - 1, ci = tc.length - 1;
        while (pi >= 0 && ci >= 0) { if (tp[pi] === tc[ci]) { sc++; pi--; ci--; } else if (ci > 0 && tp[pi] === tc[ci - 1]) { ci--; } else break; }
        if (sc > maior) { maior = sc; melhor = c; }
      }
      if (melhor) return melhor;
    }
    return null;
  }

  function ehFixoOuSticky(elemento) {
    let curr = elemento;
    while (curr && curr !== document.body && curr !== document.documentElement) {
      const s = window.getComputedStyle(curr);
      if (s.position === 'fixed' || s.position === 'sticky') return true;
      curr = curr.parentElement;
    }
    return false;
  }

  /* --- 1. amostra de leiaute ANTES da injeção --- */
  const amostraSel = Array.from(document.querySelectorAll('body *')).slice(0, 400);
  const layoutAntes = amostraSel.map(el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, w: r.width, h: r.height }; });

  /* --- 2. localização + visibilidade --- */
  const t0 = performance.now();
  const alvos = [];
  let localizados = 0;
  const criteriosOculto = {};
  let ocultos = 0;
  for (const e of elementos) {
    const el = encontrarElementoRobusto(e.pointer, e.htmlCode);
    if (!el) continue;
    localizados++;
    const caixa = obterCaixaVisivel(el);
    if (caixa.oculto) {
      ocultos++;
      criteriosOculto[caixa.criterio] = (criteriosOculto[caixa.criterio] || 0) + 1;
    } else {
      const isFixed = ehFixoOuSticky(el);
      const targetX = isFixed ? caixa.rect.left : caixa.rect.left + window.scrollX;
      const targetY = isFixed ? caixa.rect.top : caixa.rect.top + window.scrollY;
      alvos.push({ targetX, targetY, isFixed });
    }
  }
  const tLocalizacao = performance.now() - t0;

  /* --- 3. agrupamento (raio) --- */
  const tg = performance.now();
  const containers = [];
  for (const a of alvos) {
    const existe = containers.find(c => Math.abs(c.targetX - a.targetX) < raioAgrupamento && Math.abs(c.targetY - a.targetY) < raioAgrupamento && c.isFixed === a.isFixed);
    if (!existe) containers.push({ targetX: a.targetX, targetY: a.targetY, isFixed: a.isFixed });
  }
  const tAgrupamento = performance.now() - tg;

  /* --- 4. injeção real das camadas + marcadores (mede render) --- */
  const tr = performance.now();
  document.getElementById('amaweb-metr-wrapper')?.remove();
  const wrapper = document.createElement('div');
  wrapper.id = 'amaweb-metr-wrapper';
  wrapper.style.cssText = 'position: static; z-index: 2147483647; pointer-events: none;';
  const absolute = document.createElement('div');
  absolute.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:0;overflow:visible;z-index:2147483646;pointer-events:none;';
  const fixed = document.createElement('div');
  fixed.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;z-index:2147483647;pointer-events:none;';
  wrapper.appendChild(absolute); wrapper.appendChild(fixed);
  (document.body || document.documentElement).appendChild(wrapper);
  for (const c of containers) {
    const alvo = c.isFixed ? fixed : absolute;
    const box = document.createElement('div');
    box.style.cssText = `position:absolute;top:0;left:0;width:24px;height:24px;transform:translate3d(${Math.max(c.targetX, 2)}px,${Math.max(c.targetY, 2)}px,0);border:2px solid red;`;
    alvo.appendChild(box);
  }
  // força layout/reflow
  void document.body.offsetHeight;
  const tRender = performance.now() - tr;

  /* --- 5. leiaute DEPOIS da injeção --- */
  const layoutDepois = amostraSel.map(el => { const r = el.getBoundingClientRect(); return { top: r.top, left: r.left, w: r.width, h: r.height }; });
  let deslocados = 0; let maxDeslocamento = 0;
  for (let i = 0; i < layoutAntes.length; i++) {
    const a = layoutAntes[i], d = layoutDepois[i];
    const dx = Math.abs(a.left - d.left), dy = Math.abs(a.top - d.top);
    const delta = Math.max(dx, dy);
    if (delta > 0.5) deslocados++;
    if (delta > maxDeslocamento) maxDeslocamento = delta;
  }

  return {
    totalReportado: elementos.length,
    localizados,
    ocultos,
    criteriosOculto,
    visiveis: alvos.length,
    marcadores: alvos.length,
    grupos: containers.length,
    reducaoAgrupamento: alvos.length ? (1 - containers.length / alvos.length) : 0,
    amostraLayout: layoutAntes.length,
    layoutDeslocados: deslocados,
    maxDeslocamentoPx: Math.round(maxDeslocamento * 100) / 100,
    tLocalizacaoMs: Math.round(tLocalizacao * 10) / 10,
    tAgrupamentoMs: Math.round(tAgrupamento * 10) / 10,
    tRenderMs: Math.round(tRender * 10) / 10,
  };
}

/* ------------------------------------------------------------------ *
 * Driver
 * ------------------------------------------------------------------ */

function pct(x) { return (100 * x).toFixed(1) + '%'; }

async function processarSite(browser, site) {
  const elementos = extrairElementos(site.json);
  const page = await browser.newPage({ viewport: VIEWPORT });
  const url = pathToFileURL(site.html).href;
  const tNav0 = Date.now();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
  const tNav = Date.now() - tNav0;
  const r = await page.evaluate(analiseNaPagina, { els: elementos, raio: RAIO_AGRUPAMENTO });
  await page.close();
  return { nome: site.nome, tNavMs: tNav, ...r };
}

function imprimir(r) {
  console.log(`\n### ${r.nome}`);
  console.log(`  Reportados / localizados : ${r.totalReportado} / ${r.localizados}`);
  console.log(`  Visíveis / ocultos       : ${r.visiveis} / ${r.ocultos}  (ocultos: ${r.localizados ? pct(r.ocultos / r.localizados) : '—'})`);
  const crit = Object.entries(r.criteriosOculto || {}).sort((a, b) => b[1] - a[1]);
  if (crit.length) console.log(`  Critérios de oculto      : ${crit.map(([k, v]) => `${k}=${v}`).join(', ')}`);
  console.log(`  Marcadores -> grupos     : ${r.marcadores} -> ${r.grupos}  (redução ${pct(r.reducaoAgrupamento)})`);
  console.log(`  Layout: amostra ${r.amostraLayout}, deslocados ${r.layoutDeslocados}, máx ${r.maxDeslocamentoPx}px`);
  console.log(`  Tempos (ms): nav ${r.tNavMs}, localização ${r.tLocalizacaoMs}, agrupamento ${r.tAgrupamentoMs}, render ${r.tRenderMs}`);
}

async function main() {
  const args = process.argv.slice(2);
  const headed = args.includes('--headed');
  const filtro = args.find(a => !a.startsWith('--'));

  let sites = descobrirSites();
  if (filtro) sites = sites.filter(s => s.nome.toLowerCase() === filtro.toLowerCase());
  if (sites.length === 0) { console.error('Nenhum site encontrado.'); process.exit(1); }

  const browser = await chromium.launch({ headless: !headed });
  const resultados = [];
  for (const site of sites) {
    try { resultados.push(await processarSite(browser, site)); }
    catch (e) { console.error(`Erro em ${site.nome}:`, e.message); }
  }
  await browser.close();

  console.log('================================================================');
  console.log(' MÉTRICAS DE VISIBILIDADE / LAYOUT / DESEMPENHO (Playwright)');
  console.log('================================================================');
  for (const r of resultados) imprimir(r);

  const agg = { totalReportado: 0, localizados: 0, visiveis: 0, ocultos: 0, marcadores: 0, grupos: 0, criteriosOculto: {}, amostraLayout: 0, layoutDeslocados: 0, maxDeslocamentoPx: 0 };
  for (const r of resultados) {
    agg.totalReportado += r.totalReportado || 0; agg.localizados += r.localizados || 0;
    agg.visiveis += r.visiveis || 0; agg.ocultos += r.ocultos || 0;
    agg.marcadores += r.marcadores || 0; agg.grupos += r.grupos || 0;
    agg.amostraLayout += r.amostraLayout || 0; agg.layoutDeslocados += r.layoutDeslocados || 0;
    agg.maxDeslocamentoPx = Math.max(agg.maxDeslocamentoPx, r.maxDeslocamentoPx || 0);
    for (const [k, v] of Object.entries(r.criteriosOculto || {})) agg.criteriosOculto[k] = (agg.criteriosOculto[k] || 0) + v;
  }
  agg.reducaoAgrupamento = agg.marcadores ? (1 - agg.grupos / agg.marcadores) : 0;
  console.log('\n================================================================');
  console.log(' AGREGADO');
  console.log('================================================================');
  imprimir({ nome: 'TOTAL', tNavMs: '—', tLocalizacaoMs: '—', tAgrupamentoMs: '—', tRenderMs: '—', ...agg });

  // saída JSON opcional
  if (args.includes('--json')) {
    console.log('\n@@JSON@@');
    console.log(JSON.stringify({ sites: resultados, agregado: agg }, null, 2));
  }
}

main();
