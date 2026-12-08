#!/usr/bin/env node
/**
 * analise-nao-localizados.mjs
 * ------------------------------------------------------------------
 * Para os elementos que a cascata NÃO reencontra (medição offline em
 * jsdom), classifica a causa provável da falha, respondendo à crítica
 * de que os ~657 não localizados precisam de uma análise de causas.
 *
 * Categorias de causa (heurísticas, sobre o HTML salvo):
 *   iframe-no-pointer   : o pointer atravessa um <iframe> (conteúdo de
 *                         outro documento, inacessível por querySelector).
 *   tag-ausente         : a tag de referência não existe no documento.
 *   titulo-duplicado    : pointer aponta head>title:nth-child(N>1) — há
 *                         múltiplos <title> (serialização instável).
 *   seletor-posicional  : querySelector falha e o elemento tem tag comum
 *                         sem id/href/src/texto distintivo (nth-child
 *                         deslocado, sem âncora estável).
 *   ambiguo             : vários candidatos e o desempate não resolveu.
 *   sem-htmlcode        : não há htmlCode para apoiar a recuperação.
 *   outro               : não enquadrado acima.
 *
 * Uso: node analise-nao-localizados.mjs
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { JSDOM } from 'jsdom';

const __dirname = dirname(fileURLToPath(import.meta.url));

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
    const t = d[k];
    const lista = t?.Elementos?.elementosHtml;
    if (!Array.isArray(lista)) continue;
    for (const e of lista) {
      if (!e) continue;
      const pointer = (e.pointer || '').trim();
      const htmlCode = (e.htmlCode || '').trim();
      if (pointer || htmlCode) els.push({ pointer, htmlCode });
    }
  }
  return els;
}

function tagDoHtml(doc, htmlCode) {
  if (!htmlCode) return '';
  try {
    const tmp = doc.createElement('div');
    tmp.innerHTML = htmlCode;
    const el = tmp.firstElementChild;
    return el ? el.tagName.toLowerCase() : '';
  } catch { return ''; }
}

// localizador simplificado: devolve true se a cascata completa acha algo.
// Reusa a lógica essencial de metricas-localizacao.mjs.
function localiza(doc, win, pointer, htmlCode) {
  let tag = '', txt = '', href = '', src = '', id = '';
  if (htmlCode) {
    try {
      const t = doc.createElement('div'); t.innerHTML = htmlCode;
      const el = t.firstElementChild;
      if (el) { tag = el.tagName.toLowerCase(); txt = el.textContent.trim(); href = el.getAttribute('href'); src = el.getAttribute('src'); id = el.id; }
    } catch {}
  }
  try {
    const ex = pointer ? doc.querySelector(pointer) : null;
    if (ex) {
      let ok = true;
      if (tag && ex.tagName.toLowerCase() !== tag) ok = false;
      if (txt && txt.length > 1 && ex.textContent) { const et = ex.textContent.trim(); if (!et.includes(txt) && !txt.includes(et)) ok = false; }
      if (ok) return { ok: true };
    }
  } catch {}
  if (!htmlCode || !tag) return { ok: false, tag, id, href, src, txt };
  if (id) { if (doc.getElementById(id)) return { ok: true }; }
  const rota = s => { if (!s) return ''; try { const u = new win.URL(s, 'http://local/'); return decodeURIComponent(u.pathname + u.search + u.hash).replace(/\/$/, ''); } catch { return s; } };
  const rh = rota(href), rs = rota(src);
  let cands = [];
  if (rh || rs) {
    for (const c of doc.querySelectorAll(tag)) {
      let m = false;
      if (rh && c.hasAttribute('href') && rota(c.getAttribute('href')) === rh) m = true;
      if (rs && c.hasAttribute('src') && rota(c.getAttribute('src')) === rs) m = true;
      if (m) { const ct = c.textContent ? c.textContent.trim() : ''; if (!txt || !ct || ct.includes(txt) || txt.includes(ct)) cands.push(c); }
    }
  }
  let viaTexto = false;
  if (cands.length === 0 && !rh && !rs && txt.length > 2) { viaTexto = true; for (const c of doc.querySelectorAll(tag)) if (c.textContent.trim() === txt) cands.push(c); }
  if (cands.length === 1) return { ok: true };
  if (cands.length > 1) return { ok: true }; // desempate sempre devolve um
  return { ok: false, tag, id, href, src, txt, viaTexto, nCands: cands.length };
}

function classificarFalha(doc, pointer, htmlCode, info) {
  const tag = info.tag || tagDoHtml(doc, htmlCode);
  if (!htmlCode) return 'sem-htmlcode';
  if (/(^|>)\s*iframe\b/i.test(pointer) || /iframe/i.test(pointer)) return 'iframe-no-pointer';
  // título duplicado: head > title:nth-child(N) com N>1
  const mTit = pointer.match(/title:nth-child\((\d+)\)/i);
  if (mTit && Number(mTit[1]) > 1) return 'titulo-duplicado';
  // tag ausente no documento
  if (tag) {
    let existe = 0;
    try { existe = doc.getElementsByTagName(tag).length; } catch {}
    if (existe === 0) return 'tag-ausente';
  }
  // sem âncora estável: não tem id, href, src nem texto >2
  const semAncora = !info.id && !info.href && !info.src && (!info.txt || info.txt.length <= 2);
  if (semAncora) return 'seletor-posicional';
  // tinha candidatos mas não resolveu
  if (info.nCands === 0 && (info.href || info.src || (info.txt && info.txt.length > 2))) return 'ancora-sem-correspondencia';
  return 'outro';
}

function main() {
  const sites = descobrirSites();
  const agg = {};
  let totalFalhas = 0, totalElementos = 0;
  const exemplos = {};

  for (const site of sites) {
    const html = readFileSync(site.html, 'utf8');
    const dom = new JSDOM(html);
    const doc = dom.window.document, win = dom.window;
    const els = extrair(site.json);
    totalElementos += els.length;
    for (const e of els) {
      const r = localiza(doc, win, e.pointer, e.htmlCode);
      if (r.ok) continue;
      totalFalhas++;
      const causa = classificarFalha(doc, e.pointer, e.htmlCode, r);
      agg[causa] = (agg[causa] || 0) + 1;
      if (!exemplos[causa]) exemplos[causa] = [];
      if (exemplos[causa].length < 3) exemplos[causa].push({ site: site.nome, pointer: e.pointer.slice(-70), tag: r.tag });
    }
    dom.window.close();
  }

  console.log('================================================================');
  console.log(' ANÁLISE DE CAUSAS DOS ELEMENTOS NÃO LOCALIZADOS (jsdom)');
  console.log('================================================================');
  console.log(`Elementos avaliados : ${totalElementos}`);
  console.log(`Não localizados     : ${totalFalhas}  (${(100 * totalFalhas / totalElementos).toFixed(1)}%)`);
  console.log('\nCausas (ordem decrescente):');
  for (const [c, n] of Object.entries(agg).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${c.padEnd(28)}: ${String(n).padStart(4)}  (${(100 * n / totalFalhas).toFixed(1)}% das falhas)`);
    for (const ex of exemplos[c]) console.log(`       ex: [${ex.site}] <${ex.tag}> ...${ex.pointer}`);
  }
}

main();
