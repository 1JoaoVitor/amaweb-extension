// Comparador de avaliações da extensão AMAWeb.
// Para cada site, compara o JSON da extensão com o do portal (HTML e URL),
// normalizando por regra, e reporta equivalência / diferenças.
//
// Uso:
//   node comparar.mjs                 (compara todos os sites desta pasta)
//   node comparar.mjs X Globo         (compara apenas os sites indicados)
//
// Observacao: os tres arquivos (-extensao, -html, -url) sao arrays de
// resultados normalizados pela propria extensao/portal. A comparacao usa
// a chave tecnica "Regra" + "Tipo de erro" e o conjunto de ocorrencias.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const BASE = dirname(fileURLToPath(import.meta.url));

// Mapeia o nome da pasta -> prefixo usado nos arquivos JSON.
const SITES = {
  'Amaweb': 'amaweb',
  'Amazon': 'amazon',
  'Consorcio123': 'consorcio123',
  'FalaBR': 'falabr',
  'Globo': 'globo',
  'GovBR': 'govbr',
  'Portal Unifesp': 'portal-unifesp',
  'Wikipedia': 'wikipedia',
  'X': 'x',
  'SEI': 'sei'
};

function carregar(pasta, prefixo, modalidade) {
  // tolera o typo "avaliaco" encontrado em Consorcio123
  const candidatos = [
    `avaliacao-${prefixo}-${modalidade}.json`,
    `avaliaco-${prefixo}-${modalidade}.json`
  ];
  for (const nome of candidatos) {
    const caminho = join(BASE, pasta, nome);
    if (existsSync(caminho)) {
      try {
        return JSON.parse(readFileSync(caminho, 'utf8'));
      } catch (e) {
        return { __erro: `JSON invalido: ${e.message}` };
      }
    }
  }
  return null;
}

// Os exports da extensao e do portal tem ESTRUTURAS diferentes (a extensao
// adiciona Regra/CriteriosRelacionados/AbntRelacionados; o portal traz URI/Data
// e usa Criterio = numero do criterio). Por isso comparamos pelos campos COMUNS:
// quantidade de resultados, nota (normalizada) e o perfil de categorias por nivel.

function normalizarNota(valor) {
  if (valor == null) return null;
  return String(valor).replace(',', '.'); // "8,7" e "8.7" sao iguais
}

function nota(dados) {
  if (!Array.isArray(dados) || dados.length === 0) return null;
  return normalizarNota(dados[0]['Pontuação']);
}

// Perfil agregado: para cada (categoria x nivel), conta quantos resultados.
// Categoria canonica: Sucesso / Aviso(=Para ver manualmente) / Erro(=Nao aceitavel).
function categoriaCanonica(tipo) {
  if (tipo === 'Sucesso') return 'Sucesso';
  if (tipo === 'Aviso' || tipo === 'Para ver manualmente') return 'Revisar';
  if (tipo === 'Erro' || tipo === 'Não aceitável') return 'Erro';
  return tipo || '??';
}

function perfil(dados) {
  const p = {};
  if (!Array.isArray(dados)) return p;
  for (const item of dados) {
    const cat = categoriaCanonica(item['Tipo de erro']);
    const nivel = (item['Nivel de Conformidade'] || '?').trim().toUpperCase();
    const chave = `${cat}/${nivel}`;
    p[chave] = (p[chave] || 0) + 1;
  }
  return p;
}

function comparar(aDados, bDados) {
  const pa = perfil(aDados), pb = perfil(bDados);
  const chaves = new Set([...Object.keys(pa), ...Object.keys(pb)]);
  const difs = [];
  for (const k of [...chaves].sort()) {
    const va = pa[k] || 0, vb = pb[k] || 0;
    if (va !== vb) difs.push(`${k}: ${va} vs ${vb}`);
  }
  return { difs, lenA: Array.isArray(aDados) ? aDados.length : 0, lenB: Array.isArray(bDados) ? bDados.length : 0 };
}

const alvos = process.argv.slice(2);
const pastas = Object.keys(SITES).filter(p => alvos.length === 0 || alvos.includes(p));

let totalIdentico = 0, totalComparado = 0;

for (const pasta of pastas) {
  const prefixo = SITES[pasta];
  const ext = carregar(pasta, prefixo, 'extensao');
  const html = carregar(pasta, prefixo, 'html');
  const url = carregar(pasta, prefixo, 'url');

  console.log(`\n=== ${pasta} ===`);
  if (!ext || !html) {
    console.log('  (sem par extensao/html para comparar)');
    continue;
  }

  totalComparado++;
  const cmp = comparar(ext, html);
  const notaExt = nota(ext), notaHtml = nota(html), notaUrl = url ? nota(url) : '—';
  const identico = cmp.difs.length === 0 && cmp.lenA === cmp.lenB && notaExt === notaHtml;

  console.log(`  Nota: extensao=${notaExt} | html=${notaHtml} | url=${notaUrl}`);
  console.log(`  Resultados: extensao=${cmp.lenA} | html=${cmp.lenB}`);
  if (identico) {
    console.log('  EXTENSAO x HTML: EQUIVALENTE (mesma nota, mesma contagem, mesmo perfil por nivel)');
    totalIdentico++;
  } else {
    console.log('  EXTENSAO x HTML: DIFERENCAS');
    if (notaExt !== notaHtml) console.log(`    nota difere     : ${notaExt} vs ${notaHtml}`);
    if (cmp.lenA !== cmp.lenB) console.log(`    nº resultados   : ${cmp.lenA} vs ${cmp.lenB}`);
    if (cmp.difs.length) console.log('    perfil difere   :', cmp.difs.join(' | '));
  }
}

console.log(`\n--- RESUMO: ${totalIdentico}/${totalComparado} sites identicos (extensao x html) ---`);
