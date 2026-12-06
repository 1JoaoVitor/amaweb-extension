/**
 * @fileoverview Adaptador de respostas da API AMAWeb
 * 
 * Converte JSON complexo da API oficial em estrutura normalizada para UI.
 * Aplica tradução plural/singular, mapeamento de cores, decodificação de critérios WCAG.
 * 
 * Exports: adaptarJsonAmaWeb(nodes, scoreGeral, dicionarioAMA, resultadosTotais)
 */

import testsCatalog from './tests-catalog.js';
import testsColors from './tests-colors.js';
import abntDictionary from '../abnt.json' with { type: 'json' };

const STATUS_POR_VERDICT = {
  failed: 'failed',
  warning: 'warning',
  passed: 'passed'
};

/**
 * Deduz o nível de conformidade WCAG (A, AA ou AAA) a partir de critérios de sucesso.
 * Verifica padrões conhecidos de números de critério para determinar o nível mínimo.
 * @param {string|number} scs String de critérios de sucesso (ex: "1.1.1", "1.2.4")
 * @returns {string} Nível WCAG: 'A' | 'AA' | 'AAA'
 * @example descobrirNivelWCAG('1.2.5') → 'AA'
 */
function descobrirNivelWCAG(scs) {
  if (!scs) return 'A'; 
  const crit = String(scs);

  if (crit.match(/1\.2\.6|1\.2\.7|1\.2\.8|1\.2\.9|1\.3\.6|1\.4\.6|1\.4\.7|1\.4\.8|1\.4\.9|2\.1\.3|2\.2\.3|2\.2\.4|2\.2\.5|2\.2\.6|2\.3\.2|2\.3\.3|2\.4\.8|2\.4\.9|2\.4\.10|3\.1\.3|3\.1\.4|3\.1\.5|3\.1\.6|3\.2\.5|3\.3\.5|3\.3\.6/)) {
    return 'AAA';
  }

  if (crit.match(/1\.2\.4|1\.2\.5|1\.3\.4|1\.3\.5|1\.4\.3|1\.4\.4|1\.4\.5|1\.4\.10|1\.4\.11|1\.4\.12|1\.4\.13|2\.4\.5|2\.4\.6|2\.4\.7|3\.1\.2|3\.2\.3|3\.2\.4|3\.3\.3|3\.3\.4|4\.1\.3/)) {
    return 'AA';
  }

  return 'A';
}

function limparMarcacao(texto = '') {
  const entidades = {
    '&lt;': '<',
    '&gt;': '>',
    '&amp;': '&',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'"
  };

  return String(texto)
    .replace(/<[^>]*>/g, '')
    .replace(/&(lt|gt|amp|quot|#39|apos);/g, entidade => entidades[entidade] || entidade);
}

/**
 * Resolve as referências ABNT NBR 17225 de uma regra.
 * Replicado de processRelatedAbnt (@amaweb/core processResult.ts).
 * @param {string} directRefs   IDs diretos (abnt_ref), separados por vírgula
 * @param {string} compRefs     IDs complementares (abnt_ref_comp), separados por vírgula
 * @returns {Array} [{id, title, type, reference}]
 */
function resolverAbnt(directRefs = '', compRefs = '') {
  const related = [];
  const seen = new Set();

  const add = (id, reference) => {
    const criteria = abntDictionary[id];
    if (!criteria || seen.has(id)) return;
    seen.add(id);
    related.push({ id, title: criteria.title, type: criteria.type, reference });
  };

  directRefs.split(',').map(s => s.trim()).filter(Boolean).forEach(id => add(id, 'direct'));
  compRefs.split(',').map(s => s.trim()).filter(Boolean).forEach(id => add(id, 'complementary'));

  return related;
}

/**
 * Localiza um teste no catálogo oficial a partir do nome técnico e verdict.
 * @param {string} nomeDaRegra Nome técnico do teste (ex: 'imgAltNo')
 * @param {string} verdict Resultado do teste ('failed'|'warning'|'passed')
 * @returns {Array|null} [chave, regraObject] ou null se não encontrado
 */
function localizarRegra(nomeDaRegra, verdict) {
  const esperado = STATUS_POR_VERDICT[verdict] || verdict;
  const candidatas = Object.entries(testsCatalog).filter(([, regra]) =>
    regra.test === nomeDaRegra && regra.result === esperado
  );
  if (candidatas.length > 0) return candidatas[0];

  const regrasDoTeste = Object.entries(testsCatalog).filter(([, regra]) => regra.test === nomeDaRegra);
  return regrasDoTeste.length === 1 ? regrasDoTeste[0] : null;
}

/**
 * Traduz um resultado de teste selecionando a forma singular/plural da mensagem.
 * Substitui placeholders {{value}} pela contagem de ocorrências.
 */
function traduzirResultado(chave, ocorrencias, dicionarioAMA) {
  const mensagens = dicionarioAMA?.TESTS_RESULTS?.[chave];
  if (!mensagens) return '';
  const plural = Number(ocorrencias) === 1 ? mensagens.s : mensagens.p;
  return limparMarcacao(plural || mensagens.s || mensagens.p || '')
    .replace(/\{\{value\}\}/g, String(ocorrencias));
}

/**
 * Converte resposta JSON da API AMAWeb em formato normalizado para a UI.
 * Baseia a iteração primária em 'resultadosTotais' para garantir consistência estrutural com o portal.
 * 
 * @param {Object} nodes Objeto de resultados da API (chave=teste, valor=array de resultados)
 * @param {string|number} scoreGeral Pontuação geral de acessibilidade (0-100)
 * @param {Object} dicionarioAMA Dicionário com { ELEMS: {...}, TESTS_RESULTS: {...}, ... }
 * @param {Object} resultadosTotais Resultados globais presentes em data.tot.results
 * @returns {Array} Array de objetos normalizados com estrutura UI.
 */
export function adaptarJsonAmaWeb(nodes, scoreGeral, dicionarioAMA, resultadosTotais = {}) {
  const resultadosNormalizados = [];
  const mapNodesPorRegra = new Map();

  // 1. Organizar os nós HTML por chave técnica de prática
  if (nodes) {
    for (const [nomeDaRegra, arrayDeResultados] of Object.entries(nodes)) {
      if (!Array.isArray(arrayDeResultados)) continue;
      
      arrayDeResultados.forEach(resultadoNode => {
        const matchOficial = localizarRegra(nomeDaRegra, resultadoNode.verdict);
        const chaveAgrupamento = matchOficial ? matchOficial[0] : `${nomeDaRegra}-${resultadoNode.verdict}`;
        
        if (!mapNodesPorRegra.has(chaveAgrupamento)) {
            mapNodesPorRegra.set(chaveAgrupamento, []);
        }
        
        if (Array.isArray(resultadoNode.elements)) {
            mapNodesPorRegra.get(chaveAgrupamento).push(...resultadoNode.elements);
        }
      });
    }
  }

  // 2. Definir a base de avaliação: Prioriza o "tot.results" do Portal para não perder regras globais
  const chavesParaAvaliar = Object.keys(resultadosTotais || {}).length > 0 
      ? Object.keys(resultadosTotais) 
      : Array.from(mapNodesPorRegra.keys());

  // 3. Iterar sobre as práticas e formatar a saída final
  chavesParaAvaliar.forEach(chavePratica => {
    const regraCatalogo = testsCatalog[chavePratica];
    const nomeTecnico = regraCatalogo ? regraCatalogo.test : chavePratica.split('-')[0];
    
    // Ler o veredito fornecido pelo motor estrutural
    const vereditoDaApi = resultadosTotais[chavePratica]?.verdict || (regraCatalogo ? regraCatalogo.result : 'warning');
    
    // APLICAÇÃO DA LÓGICA DE NEGÓCIO — alinhada com o portal (processData.ts @amaweb/core):
    // O portal usa testsColors[key] como fonte de verdade para a classificação visual:
    //   'R' → Erro   (failed)
    //   'Y' → Revisar manualmente (warning) — SEMPRE, independente do verdict da API
    //   'G' → Aceito (passed) — segue o verdict da API
    //
    // Para regras 'G': o verdict da API é respeitado diretamente.
    // Para regras 'Y': sempre warning, independente do que a API retornou.
    // Para regras 'R': o verdict da API é respeitado (falhas reais).
    // Fallback (regra não encontrada em testsColors): usa verdict da API.
    const corDaRegra = testsColors[chavePratica];
    let resultadoFinalDaRegra;
    if (corDaRegra === 'Y') {
        resultadoFinalDaRegra = 'warning';
    } else {
        resultadoFinalDaRegra = vereditoDaApi;
    }

    // Tradução do veredito final para a Interface
    let tipoDeErroFormatado = "Para ver manualmente";
    if (resultadoFinalDaRegra === "failed") tipoDeErroFormatado = "Erro";
    else if (resultadoFinalDaRegra === "warning") tipoDeErroFormatado = "Aviso";
    else if (resultadoFinalDaRegra === "passed") tipoDeErroFormatado = "Sucesso";

    // Mapeamento de metadados
    const nivelWCAG = regraCatalogo?.level?.toUpperCase() || descobrirNivelWCAG(regraCatalogo?.scs);
    const criteriosRelacionados = regraCatalogo?.scs || '';
    const referencia = regraCatalogo?.ref || '';

    // Critérios ABNT NBR 17225
    const abntRelacionados = resolverAbnt(regraCatalogo?.abnt_ref, regraCatalogo?.abnt_ref_comp);

    // Cruzamento com os elementos do DOM
    const elementosHtml = mapNodesPorRegra.get(chavePratica) || [];
    const ocorrencias = Math.max(elementosHtml.length, 1); // Regras globais mantêm o valor mínimo de 1

    const tituloTraduzido = limparMarcacao(dicionarioAMA?.ELEMS?.[nomeTecnico] || nomeTecnico);
    let descricao = traduzirResultado(chavePratica, ocorrencias, dicionarioAMA) || tituloTraduzido;

    resultadosNormalizados.push({
      'Pontuação': scoreGeral,
      'Tipo de erro': tipoDeErroFormatado,
      'Criterio': tituloTraduzido,
      'Descricao': descricao.trim(),
      'Numero de ocorrencias': ocorrencias,
      'Valor': ocorrencias,
      'Regra': chavePratica,
      'Referencia': referencia,
      'CriteriosRelacionados': criteriosRelacionados,
      'Nivel de Conformidade': nivelWCAG,
      'AbntRelacionados': abntRelacionados,
      'Elementos': {
        'elementosHtml': elementosHtml
      }
    });
  });

  return resultadosNormalizados;
}