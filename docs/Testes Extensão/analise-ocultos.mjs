#!/usr/bin/env node
/**
 * analise-ocultos.mjs
 * ------------------------------------------------------------------
 * Caracteriza, em navegador real (Playwright), os elementos localizados
 * que foram classificados como OCULTOS, separando os triviais (área
 * <= 2 px, inequivocamente sem retângulo) dos NÃO triviais (ocultos por
 * opacity, visibility, off-document, clip), que merecem verificação.
 *
 * Para os não triviais, coleta uma amostra com dados objetivos
 * (dimensões, opacidade, visibility, posição) para permitir julgar se a
 * classificação de "oculto" está correta. Responde à crítica de que os
 * ~25% de ocultos sem explicação de tamanho carecem de análise.
 *
 * Uso: node analise-ocultos.mjs
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const VIEWPORT = { width: 1366, height: 768 };

function descobrirSites() {
  const sites = [];
  for (const ent of readdirSync(__dirname, { withFileTypes: true })) {
    if (!ent.isDirectory()) continue;
    const dir = join(__dirname, ent.name);
    const arqs = readdirSync(dir);
    const html = arqs.find(f => f.toLowerCase().endsWith('.html'));
    const json = arqs.find(f => /-extensao\.json$/i.test(f));
    if (html && json) sites.push({ nome: ent.name, html: join(dir, html), json: join(dir, json) });
  }
  return sites.sort((a, b) => a.nome.localeCompare(b.nome));
}

function extrair(jsonPath) {
  const d = JSON.parse(readFileSync(jsonPath, 'utf8').replace(/^\uFEFF/, ''));
  const els = [];
  for (const k of Object.keys(d)) {
    const lista = d[k]?.Elementos?.elementosHtml;
    if (!Array.isArray(lista)) continue;
    for (const e of lista) { if (!e) continue; const pointer = (e.pointer || '').trim(); const htmlCode = (e.htmlCode || '').trim(); if (pointer || htmlCode) els.push({ pointer, htmlCode }); }
  }
  return els;
}

function analise(elementos) {
  function rota(s) { if (!s) return ''; try { const u = new URL(s, location.origin); return decodeURIComponent(u.pathname + u.search + u.hash).replace(/\/$/, ''); } catch { return s; } }
  function encontra(pointer, htmlCode) {
    let tag = '', txt = '', href = '', src = '', id = '';
    if (htmlCode) { try { const t = document.createElement('div'); t.innerHTML = htmlCode; const el = t.firstElementChild; if (el) { tag = el.tagName.toLowerCase(); txt = el.textContent.trim(); href = el.getAttribute('href'); src = el.getAttribute('src'); id = el.id; } } catch {} }
    try { const ex = pointer ? document.querySelector(pointer) : null; if (ex) { let ok = true; if (tag && ex.tagName.toLowerCase() !== tag) ok = false; if (txt && txt.length > 1 && ex.textContent) { const et = ex.textContent.trim(); if (!et.includes(txt) && !txt.includes(et)) ok = false; } if (ok) return ex; } } catch {}
    if (!htmlCode || !tag) return null;
    if (id) { const c = document.getElementById(id); if (c) return c; }
    const rh = rota(href), rs = rota(src); let cands = [];
    if (rh || rs) { for (const c of document.querySelectorAll(tag)) { let m = false; if (rh && c.hasAttribute('href') && rota(c.getAttribute('href')) === rh) m = true; if (rs && c.hasAttribute('src') && rota(c.getAttribute('src')) === rs) m = true; if (m) { const ct = c.textContent ? c.textContent.trim() : ''; if (!txt || !ct || ct.includes(txt) || txt.includes(ct)) cands.push(c); } } }
    if (cands.length === 0 && !rh && !rs && txt.length > 2) { for (const c of document.querySelectorAll(tag)) if (c.textContent.trim() === txt) cands.push(c); }
    if (cands.length === 1) return cands[0];
    if (cands.length > 1) {
      // desempate por similaridade de caminho de tags (igual ao overlay-manager)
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

  const criterios = {};
  let ocultos = 0, triviais = 0, naoTriviais = 0;
  const amostraNaoTrivial = [];

  for (const e of elementos) {
    const el = encontra(e.pointer, e.htmlCode);
    if (!el) continue;
    const tag = el.tagName.toLowerCase();
    if (['html', 'body', 'head', 'meta', 'title', 'script', 'style', 'link'].includes(tag)) continue;
    const rect = el.getBoundingClientRect();
    const estilo = getComputedStyle(el);
    const aL = rect.left + scrollX, aT = rect.top + scrollY, aR = aL + rect.width, aB = aT + rect.height;
    const tamanho = rect.width <= 2 || rect.height <= 2;
    const offdoc = aR <= 2 || aB <= 2;
    const clip = (estilo.clip && estilo.clip !== 'auto' && estilo.clip !== 'none');
    let criterio = null;
    if (tamanho) criterio = 'tamanho';
    else if (estilo.display === 'none') criterio = 'display-none';
    else if (estilo.visibility === 'hidden') criterio = 'visibility-hidden';
    else if (parseFloat(estilo.opacity) < 0.1) criterio = 'opacity';
    else if (offdoc) criterio = 'off-document';
    else if (clip) criterio = 'clip';
    if (!criterio) continue; // visível
    ocultos++;
    criterios[criterio] = (criterios[criterio] || 0) + 1;
    if (criterio === 'tamanho') { triviais++; continue; }
    naoTriviais++;
    amostraNaoTrivial.push({ tag, criterio, w: Math.round(rect.width), h: Math.round(rect.height), op: estilo.opacity, vis: estilo.visibility, aL: Math.round(aL), aT: Math.round(aT) });
  }
  return { ocultos, triviais, naoTriviais, criterios, amostraNaoTrivial };
}

async function main() {
  const sites = descobrirSites();
  const browser = await chromium.launch({ headless: true });
  const agg = { ocultos: 0, triviais: 0, naoTriviais: 0, criterios: {} };
  const amostras = [];
  for (const site of sites) {
    const page = await browser.newPage({ viewport: VIEWPORT });
    await page.goto(pathToFileURL(site.html).href, { waitUntil: 'load', timeout: 60000 }).catch(() => {});
    const r = await page.evaluate(analise, extrair(site.json));
    await page.close();
    agg.ocultos += r.ocultos; agg.triviais += r.triviais; agg.naoTriviais += r.naoTriviais;
    for (const [k, v] of Object.entries(r.criterios)) agg.criterios[k] = (agg.criterios[k] || 0) + v;
    for (const a of r.amostraNaoTrivial) amostras.push({ site: site.nome, ...a });
  }
  await browser.close();

  console.log('================================================================');
  console.log(' ANÁLISE DOS ELEMENTOS OCULTOS (navegador real)');
  console.log('================================================================');
  console.log(`Total ocultos     : ${agg.ocultos}`);
  console.log(`  triviais (<=2px): ${agg.triviais}  (${(100 * agg.triviais / agg.ocultos).toFixed(1)}%)`);
  console.log(`  não triviais    : ${agg.naoTriviais}  (${(100 * agg.naoTriviais / agg.ocultos).toFixed(1)}%)`);
  console.log('\nCritérios (todos os ocultos):');
  for (const [k, v] of Object.entries(agg.criterios).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(20)}: ${v}`);

  // Classificação dos não triviais (universo = todos, não só amostra)
  const porCriterio = {};
  for (const a of amostras) porCriterio[a.criterio] = (porCriterio[a.criterio] || 0) + 1;
  console.log(`\nNão triviais por critério (universo completo = ${amostras.length}):`);
  for (const [k, v] of Object.entries(porCriterio).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(20)}: ${v}`);

  // off-document: quão distante está? distingue "muito fora" de "borda na dobra"
  const off = amostras.filter(a => a.criterio === 'off-document');
  const muitoFora = off.filter(a => a.aL <= -1000 || a.aT <= -1000).length;
  const bordaDobra = off.length - muitoFora;
  console.log(`\noff-document (${off.length}): muito fora (<= -1000px) = ${muitoFora}; junto da borda (skip links/barras) = ${bordaDobra}`);
}

main();
