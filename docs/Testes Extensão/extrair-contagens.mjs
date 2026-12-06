#!/usr/bin/env node
/**
 * extrair-contagens.mjs
 * ------------------------------------------------------------------
 * Para cada site, extrai nota e contagens por categoria (Aceitável /
 * Revisar / Erro) e total, nas quatro vias disponíveis:
 *   EXT  = avaliacao-<site>-extensao.json
 *   HTML = avaliacao-<site>-html.json   (portal, modalidade HTML)
 *   URL  = avaliacao-<site>-url.json    (portal, modalidade URL)
 * Imprime uma tabela única para alimentar o texto (Tabelas II/III).
 *
 * Categorias canônicas (iguais ao comparar.mjs):
 *   Sucesso -> Aceitável
 *   Aviso / "Para ver manualmente" -> Revisar
 *   Erro / "Não aceitável" -> Erro
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASE = dirname(fileURLToPath(import.meta.url));

const SITES = {
  'Amaweb': 'amaweb', 'Amazon': 'amazon', 'Consorcio123': 'consorcio123',
  'FalaBR': 'falabr', 'Globo': 'globo', 'GovBR': 'govbr',
  'Portal Unifesp': 'portal-unifesp', 'Wikipedia': 'wikipedia', 'X': 'x', 'SEI': 'sei'
};

function carregar(pasta, prefixo, modalidade) {
  const candidatos = [
    `avaliacao-${prefixo}-${modalidade}.json`,
    `avaliaco-${prefixo}-${modalidade}.json`,
  ];
  for (const nome of candidatos) {
    const caminho = join(BASE, pasta, nome);
    if (existsSync(caminho)) {
      try { return JSON.parse(readFileSync(caminho, 'utf8').replace(/^\uFEFF/, '')); }
      catch (e) { return { __erro: e.message }; }
    }
  }
  return null;
}

function cat(tipo) {
  if (tipo === 'Sucesso') return 'Aceit';
  if (tipo === 'Aviso' || tipo === 'Para ver manualmente') return 'Revisar';
  if (tipo === 'Erro' || tipo === 'Não aceitável') return 'Erro';
  return '??';
}

function contar(dados) {
  if (!Array.isArray(dados) || dados.length === 0) return null;
  const c = { Aceit: 0, Revisar: 0, Erro: 0, total: 0, nota: String(dados[0]['Pontuação']).replace('.', ',') };
  for (const item of dados) {
    const k = cat(item['Tipo de erro']);
    if (c[k] !== undefined) c[k]++;
    c.total++;
  }
  return c;
}

function fmt(c) {
  if (!c) return 'N/A'.padEnd(28);
  return `${c.nota.padStart(4)} | ${String(c.Aceit).padStart(3)} ${String(c.Revisar).padStart(3)} ${String(c.Erro).padStart(3)} = ${String(c.total).padStart(3)}`;
}

console.log('Site'.padEnd(16), '| via  |  nota | Ace Rev Err = tot');
console.log('-'.repeat(70));
for (const [pasta, prefixo] of Object.entries(SITES)) {
  const ext = contar(carregar(pasta, prefixo, 'extensao'));
  const html = contar(carregar(pasta, prefixo, 'html'));
  const url = contar(carregar(pasta, prefixo, 'url'));
  console.log(`${pasta.padEnd(16)} | EXT  | ${fmt(ext)}`);
  console.log(`${''.padEnd(16)} | HTML | ${fmt(html)}`);
  console.log(`${''.padEnd(16)} | URL  | ${fmt(url)}`);
  console.log('-'.repeat(70));
}
