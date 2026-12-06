#!/usr/bin/env node
/**
 * auditoria-painel-axe.mjs
 * ------------------------------------------------------------------
 * Audita a acessibilidade do PAINEL da própria extensão (popup.html)
 * com axe-core, num Chromium real (Playwright).
 *
 * O painel depende de `chrome.*` e de popup.js (módulo). Para auditar o
 * DOM estático sem o runtime da extensão, o script:
 *   - injeta um stub mínimo de `chrome.*` antes de qualquer script;
 *   - carrega popup.html via file://;
 *   - injeta axe-core e roda axe.run com as regras WCAG 2.x A/AA.
 *
 * Também audita o estado com o painel de RESULTADOS visível (removendo
 * a classe que o esconde), pois é o estado de uso real.
 *
 * Uso:
 *   node auditoria-painel-axe.mjs
 *   node auditoria-painel-axe.mjs --headed
 */

import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');
const __dirname = dirname(fileURLToPath(import.meta.url));
const popupPath = resolve(__dirname, '..', '..', 'extension', 'sidepanel', 'popup.html');

const CHROME_STUB = `
  window.chrome = {
    runtime: { connect: () => ({ onDisconnect: { addListener(){} }, postMessage(){}, disconnect(){} }),
               sendMessage: () => {}, onMessage: { addListener(){} }, id: 'stub' },
    storage: { local: { get: (k, cb) => cb && cb({}), set: () => {}, remove: () => {} } },
    tabs: { query: (q, cb) => cb && cb([{ id: 1 }]), sendMessage: () => {} },
    sidePanel: { open: () => {} },
  };
`;

const AXE_OPTIONS = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
};

async function rodarAxe(page, axeSource, rotulo, prepararDom) {
  if (prepararDom) await page.evaluate(prepararDom);
  await page.evaluate(axeSource);
  const resultado = await page.evaluate(async (opts) => {
    return await window.axe.run(document, opts);
  }, AXE_OPTIONS);
  return { rotulo, resultado };
}

function imprimir({ rotulo, resultado }) {
  console.log(`\n================================================================`);
  console.log(` ${rotulo}`);
  console.log(`================================================================`);
  console.log(`  Violações : ${resultado.violations.length}`);
  console.log(`  Aprovadas : ${resultado.passes.length}`);
  console.log(`  Incompletas: ${resultado.incomplete.length}`);
  if (resultado.violations.length) {
    for (const v of resultado.violations) {
      console.log(`\n  [${v.impact || 'n/a'}] ${v.id} — ${v.help}`);
      console.log(`     ${v.helpUrl}`);
      for (const n of v.nodes.slice(0, 5)) {
        console.log(`     • ${n.target.join(' ')}`);
        const resumo = (n.failureSummary || '').split('\n').filter(Boolean).slice(0, 2).join(' | ');
        if (resumo) console.log(`       ${resumo}`);
      }
      if (v.nodes.length > 5) console.log(`     … e mais ${v.nodes.length - 5} nó(s)`);
    }
  } else {
    console.log('  Nenhuma violação WCAG 2.x A/AA.');
  }
  if (resultado.incomplete.length) {
    console.log(`\n  Itens que exigem verificação manual (incomplete):`);
    for (const i of resultado.incomplete) {
      console.log(`     - ${i.id}: ${i.help} (${i.nodes.length} nó[s])`);
      if (process.argv.includes('--detalhe')) {
        for (const n of i.nodes) {
          const msg = (n.any[0] && n.any[0].message) || (n.all[0] && n.all[0].message) || (n.none[0] && n.none[0].message) || '';
          console.log(`         >> ${n.target.join(' ')}  ${msg}`);
        }
      }
    }
  }
}

async function main() {
  const headed = process.argv.includes('--headed');
  const axeSource = (await import('node:fs')).readFileSync(axePath, 'utf8');

  const browser = await chromium.launch({ headless: !headed });
  const context = await browser.newContext({ viewport: { width: 400, height: 900 } });
  // injeta stub de chrome.* antes de qualquer script da página
  await context.addInitScript(CHROME_STUB);
  const page = await context.newPage();
  page.on('pageerror', () => {}); // ignora erros do popup.js sem runtime

  await page.goto(pathToFileURL(popupPath).href, { waitUntil: 'domcontentloaded' });

  const relatorios = [];

  // Estado 1: painel inicial (como carrega)
  relatorios.push(await rodarAxe(page, axeSource, 'Painel — estado inicial'));

  // Estado 2: painel de resultados visível + aviso de privacidade visível
  relatorios.push(await rodarAxe(page, axeSource, 'Painel — resultados e aviso visíveis', () => {
    document.getElementById('results-panel')?.classList.add('active');
    const rp = document.getElementById('results-panel'); if (rp) rp.style.display = 'block';
    const pn = document.querySelector('.privacy-notice'); if (pn) pn.style.display = 'block';
    document.getElementById('score-value') && (document.getElementById('score-value').textContent = '8,7');
  }));

  // Estado 3: aba Lista de Erros ativa
  relatorios.push(await rodarAxe(page, axeSource, 'Painel — aba Lista de Erros', () => {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById('view-detalhes')?.classList.add('active');
  }));

  // Estado 4: aba Ordem de Foco ativa
  relatorios.push(await rodarAxe(page, axeSource, 'Painel — aba Ordem de Foco', () => {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById('view-foco')?.classList.add('active');
  }));

  await browser.close();

  for (const r of relatorios) imprimir(r);

  // resumo agregado (violações únicas por id)
  const idsUnicos = new Map();
  for (const { resultado } of relatorios) for (const v of resultado.violations) {
    if (!idsUnicos.has(v.id)) idsUnicos.set(v.id, { impact: v.impact, help: v.help, nos: 0 });
    idsUnicos.get(v.id).nos += v.nodes.length;
  }
  console.log(`\n================================================================`);
  console.log(` RESUMO — violações únicas em todos os estados`);
  console.log(`================================================================`);
  if (idsUnicos.size === 0) console.log('  Nenhuma. Painel aprovado nas regras WCAG 2.x A/AA do axe-core.');
  else for (const [id, info] of idsUnicos) console.log(`  [${info.impact}] ${id}: ${info.help} (${info.nos} nó[s])`);
}

main();
