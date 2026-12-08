/**
 * @fileoverview Renderizador de resultados de avaliação no side panel
 */

import { cacheAvaliacoes } from '../core/cache-store.js';

let regraAtivaIndex = null;

function registrarFalhaDeMensagem(contexto, error) {
  const mensagem = error?.message || String(error);
  const log = mensagem.includes('Receiving end does not exist') ? console.debug : console.warn;
  log(`[SidePanel] Falha em ${contexto}:`, error);
}

export function limparRegraAtiva() {
  regraAtivaIndex = null;
}

export function atualizarListaDeResultados(dadosOriginais, tab) {
  const cache = cacheAvaliacoes.get(tab.id);
  regraAtivaIndex = cache && cache.regraAtivaIndex !== undefined ? cache.regraAtivaIndex : null;

  const listaDetalhada = document.getElementById('lista-detalhada');
  listaDetalhada.replaceChildren();

  const filtroTipo = document.getElementById('filtro-tipo')?.value || 'todos';
  const filtroNivel = document.getElementById('filtro-nivel')?.value || 'todos';
  const ordenacao = document.getElementById('ordenacao')?.value || 'padrao';

  let dadosFiltrados = dadosOriginais.filter(item => {
    const ehErro = item['Tipo de erro'] === 'Erro' || item['Tipo de erro'] === 'Não aceitável';
    const ehAviso = item['Tipo de erro'] === 'Aviso' || item['Tipo de erro'] === 'Para ver manualmente';
    
    if (!ehErro && !ehAviso) return false;
    if (filtroTipo === 'error' && !ehErro) return false;
    if (filtroTipo === 'warning' && !ehAviso) return false;
    if (filtroNivel !== 'todos' && !item['Nivel de Conformidade']?.includes(filtroNivel)) return false;

    return true;
  });

  if (ordenacao === 'ocorrencias-desc') {
    dadosFiltrados.sort((a, b) => (b['Numero de ocorrencias'] || 0) - (a['Numero de ocorrencias'] || 0));
  } else if (ordenacao === 'ocorrencias-asc') {
    dadosFiltrados.sort((a, b) => (a['Numero de ocorrencias'] || 0) - (b['Numero de ocorrencias'] || 0));
  }

  if (dadosFiltrados.length === 0) {
    const emptyState = document.createElement('p');
    emptyState.className = 'empty-state';
    emptyState.textContent = 'Nenhum problema corresponde aos filtros aplicados.';
    listaDetalhada.appendChild(emptyState);
    return;
  }

  dadosFiltrados.forEach((item) => {
    const indexOriginal = dadosOriginais.indexOf(item);
    renderizarCardResultado(item, indexOriginal, tab);
  });
}

function renderizarCardResultado(item, index, tab) {
  const ehErro = item['Tipo de erro'] === 'Erro' || item['Tipo de erro'] === 'Não aceitável';
  
  const mapaElementos = new Map();
  if (Array.isArray(item.Elementos?.elementosHtml)) {
    item.Elementos.elementosHtml.forEach(el => {
      if (el.pointer && !mapaElementos.has(el.pointer)) {
        mapaElementos.set(el.pointer, el.htmlCode || '');
      }
    });
  }
  
  const ponteiros = Array.from(mapaElementos.keys());
  const dicasHtml = Object.fromEntries(mapaElementos); 

  const ocorrencias = item['Numero de ocorrencias'] || 1;
  let valorReal = ocorrencias;
  if (item.Valor !== undefined && item.Valor !== null && item.Valor !== '') {
    valorReal = item.Valor;
  }
  
  let descricao = (item.Descricao || item.Elementos?.descricao || '').replace(/\{\{value\}\}/g, valorReal);
  descricao = descricao.replace('1 cabeçalhos', '1 cabeçalho').replace('1 elementos', '1 elemento');
  
  const card = document.createElement('div');
  card.className = 'am-card';

  const colorBar = document.createElement('div');
  colorBar.className = `am-card-color ${ehErro ? 'error' : 'warning'}`;
  colorBar.innerHTML = ehErro 
    ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>' 
    : '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>';

  const body = document.createElement('div');
  body.className = 'am-card-body';
  
  const title = document.createElement('p');
  title.className = 'am-card-title';
  const criterion = document.createElement('strong');
  criterion.textContent = item.Criterio || 'Regra sem nome';
  const description = document.createElement('span');
  description.className = 'am-card-description';
  description.textContent = descricao;
  title.append(criterion, document.createElement('br'), description);

  const level = document.createElement('p');
  level.className = 'am-card-level';
  level.textContent = `Nível: ${item['Nivel de Conformidade'] || 'A'}`;

  const footer = document.createElement('div');
  footer.className = 'am-card-footer';

  const btnExpandir = document.createElement('button');
  btnExpandir.className = 'btn-expandir';
  btnExpandir.textContent = 'Ver Detalhes ▼';
  
  const painelDetalhes = document.createElement('div');
  painelDetalhes.className = 'am-card-details';

  // --- Abas WCAG / ABNT ---
  const abntRelacionados = Array.isArray(item.AbntRelacionados) ? item.AbntRelacionados : [];
  const temAbnt = abntRelacionados.length > 0;

  const abasNav = document.createElement('div');
  abasNav.className = 'am-details-tabs';

  const tabWcag = document.createElement('button');
  tabWcag.className = 'am-details-tab active';
  tabWcag.type = 'button';
  tabWcag.textContent = 'Conforme WCAG';

  const tabAbnt = document.createElement('button');
  tabAbnt.className = 'am-details-tab';
  tabAbnt.type = 'button';
  tabAbnt.textContent = 'Conforme ABNT 17225';
  if (!temAbnt) tabAbnt.disabled = true;

  abasNav.append(tabWcag, tabAbnt);
  painelDetalhes.appendChild(abasNav);

  // --- Painel WCAG ---
  const painelWcag = document.createElement('div');
  painelWcag.className = 'am-details-pane';

  const criteriosText = document.createElement('p');
  criteriosText.className = 'am-details-criteria';
  criteriosText.textContent = `Critérios: ${item.CriteriosRelacionados || 'N/A'} (Nível ${item['Nivel de Conformidade'] || 'A'})`;
  painelWcag.appendChild(criteriosText);

  // Referência da técnica exibida como texto. O link direto foi removido
  // temporariamente: o código de referência (ex.: H37, F65 ou id ACT) não mapeia
  // de forma confiável para uma URL única das técnicas WCAG, gerando links quebrados.
  if (item.Referencia && typeof item.Referencia === 'string') {
    const refTexto = document.createElement('p');
    refTexto.className = 'am-details-criteria';
    refTexto.textContent = `Técnica de referência: ${item.Referencia}`;
    painelWcag.appendChild(refTexto);
  }

  if (ponteiros.length > 0) {
    const tituloSeletores = document.createElement('p');
    tituloSeletores.className = 'am-details-selectors-title';
    tituloSeletores.textContent = 'Seletores afetados:';
    painelWcag.appendChild(tituloSeletores);

    const listaSeletores = document.createElement('ul');
    listaSeletores.className = 'am-details-list';
    ponteiros.forEach(p => {
      const li = document.createElement('li');
      li.textContent = p;
      listaSeletores.appendChild(li);
    });
    painelWcag.appendChild(listaSeletores);
  }

  painelDetalhes.appendChild(painelWcag);

  // --- Painel ABNT ---
  const painelAbnt = document.createElement('div');
  painelAbnt.className = 'am-details-pane hidden';

  if (temAbnt) {
    // Separar diretos e complementares
    const diretos = abntRelacionados.filter(r => r.reference === 'direct');
    const complementares = abntRelacionados.filter(r => r.reference === 'complementary');

    const renderGrupo = (lista, labelReferencia) => {
      if (lista.length === 0) return;

      // Agrupar por type (Requisito / Recomendação)
      const grupos = {};
      lista.forEach(r => {
        if (!grupos[r.type]) grupos[r.type] = [];
        grupos[r.type].push(r);
      });

      const wrapperGrupo = document.createElement('div');
      wrapperGrupo.className = 'am-abnt-grupo';

      const badgeRef = document.createElement('span');
      badgeRef.className = `am-abnt-badge ${labelReferencia === 'direct' ? 'direct' : 'complementary'}`;
      badgeRef.textContent = labelReferencia === 'direct' ? 'Referência Direta' : 'Referência Complementar';
      wrapperGrupo.appendChild(badgeRef);

      for (const [tipo, itens] of Object.entries(grupos)) {
        const secaoTipo = document.createElement('div');
        secaoTipo.className = 'am-abnt-tipo';

        const labelTipo = document.createElement('span');
        labelTipo.className = `am-abnt-tipo-label ${tipo === 'Requisito' ? 'requisito' : 'recomendacao'}`;
        labelTipo.textContent = tipo === 'Requisito' ? 'Requisitos' : 'Recomendações';
        secaoTipo.appendChild(labelTipo);

        const listaItens = document.createElement('ul');
        listaItens.className = 'am-abnt-lista';
        itens.forEach(r => {
          const li = document.createElement('li');
          li.className = 'am-abnt-item';
          const idSpan = document.createElement('span');
          idSpan.className = 'am-abnt-id';
          idSpan.textContent = r.id;
          const titleSpan = document.createElement('span');
          titleSpan.textContent = r.title;
          li.append(idSpan, ' ', titleSpan);
          listaItens.appendChild(li);
        });
        secaoTipo.appendChild(listaItens);
        wrapperGrupo.appendChild(secaoTipo);
      }

      painelAbnt.appendChild(wrapperGrupo);
    };

    renderGrupo(diretos, 'direct');
    renderGrupo(complementares, 'complementary');
    // Link direto para a norma removido temporariamente: apontava para uma página
    // genérica, não para o critério específico. Os IDs e títulos ABNT seguem exibidos.
  } else {
    const semAbnt = document.createElement('p');
    semAbnt.className = 'am-abnt-vazio';
    semAbnt.textContent = 'Esta regra não possui critérios ABNT NBR 17225 associados.';
    painelAbnt.appendChild(semAbnt);
  }

  painelDetalhes.appendChild(painelAbnt);

  // Lógica de troca de abas
  tabWcag.addEventListener('click', () => {
    tabWcag.classList.add('active');
    tabAbnt.classList.remove('active');
    painelWcag.classList.remove('hidden');
    painelAbnt.classList.add('hidden');
  });
  tabAbnt.addEventListener('click', () => {
    if (tabAbnt.disabled) return;
    tabAbnt.classList.add('active');
    tabWcag.classList.remove('active');
    painelAbnt.classList.remove('hidden');
    painelWcag.classList.add('hidden');
  });

  btnExpandir.addEventListener('click', () => {
    card.classList.toggle('expandido');
    btnExpandir.textContent = card.classList.contains('expandido') ? 'Ocultar Detalhes ▲' : 'Ver Detalhes ▼';
  });

  if (ponteiros.length === 0) {
    const filtroVis = document.getElementById('filtro-visibilidade')?.value || 'todos';
    if (filtroVis === 'ocultos' || filtroVis === 'contem_ocultos') {
        card.style.display = 'none';
        setTimeout(verificarEstadoVazio, 50);
    }

    const globalError = document.createElement('span');
    globalError.className = 'am-card-global';
    globalError.textContent = 'Erro global';
    
    const botoesAcao = document.createElement('div');
    botoesAcao.className = 'am-card-actions'; 
    botoesAcao.append(btnExpandir);
    
    footer.append(globalError, botoesAcao);
  } else {
    const countWrapper = document.createElement('div');
    countWrapper.className = 'am-card-counter-wrapper';

    const count = document.createElement('span');
    count.className = 'am-card-count';
    count.textContent = ponteiros.length;
    
    const countLabel = document.createElement('span');
    countLabel.className = 'am-card-count-label';
    countLabel.textContent = ponteiros.length === 1 ? ' elemento' : ' elementos';

    const button = document.createElement('button');
    button.className = 'btn-destacar';
    button.type = 'button';
    button.dataset.index = index;

    if (regraAtivaIndex === index) {
        button.classList.add('ativo');
        button.textContent = 'Remover Destaque';
    } else {
        button.textContent = 'Destacar';
    }

    const navContainer = document.createElement('div');
    navContainer.className = 'am-nav-destaque';
    let currentIndex = 0;
    let ponteirosAtivos = [...ponteiros];
    
    if (ponteiros.length > 1) {
      const btnPrev = document.createElement('button');
      btnPrev.className = 'am-nav-btn';
      btnPrev.textContent = '◄';
      
      const txtCount = document.createElement('span');
      txtCount.className = 'am-nav-txt';
      txtCount.textContent = `1 de ${ponteiros.length}`;
      
      const btnNext = document.createElement('button');
      btnNext.className = 'am-nav-btn';
      btnNext.textContent = '►';

      const focarAtual = async () => {
        txtCount.textContent = `...`; 
        try {
          const response = await chrome.tabs.sendMessage(tab.id, { 
            action: 'FOCUS_V2', 
            pointer: ponteirosAtivos[currentIndex],
            dicasHtml: dicasHtml 
          });

          if (response?.status === 'not_found') {
            txtCount.textContent = `${currentIndex + 1}/${ponteirosAtivos.length} (Ñ enc.)`;
            txtCount.title = "O elemento foi removido ou alterado pela página.";
          } else if (response?.status === 'hidden') {
            txtCount.textContent = `${currentIndex + 1}/${ponteirosAtivos.length} (Oculto)`;
            txtCount.title = "O elemento está invisível na tela no momento.";
          } else {
            txtCount.textContent = `${currentIndex + 1} de ${ponteirosAtivos.length}`;
            txtCount.title = "";
          }
        } catch (error) {
          registrarFalhaDeMensagem('foco da ocorrência', error);
          txtCount.textContent = `${currentIndex + 1} de ${ponteirosAtivos.length}`;
        }
      };

      btnPrev.addEventListener('click', () => {
        if (currentIndex > 0) { currentIndex--; focarAtual(); }
      });

      btnNext.addEventListener('click', () => {
        if (currentIndex < ponteirosAtivos.length - 1) { currentIndex++; focarAtual(); }
      });

      navContainer.append(btnPrev, txtCount, btnNext);

      if (regraAtivaIndex === index) {
        navContainer.classList.add('show');
        
        chrome.tabs.sendMessage(tab.id, { 
           action: 'FOCUS_V2', pointer: ponteiros[0], dicasHtml: dicasHtml 
        }).then(res => {
           if (res?.status === 'not_found') txtCount.textContent = `1/${ponteiros.length} (Ñ enc.)`;
           else if (res?.status === 'hidden') txtCount.textContent = `1/${ponteiros.length} (Oculto)`;
        }).catch(error => registrarFalhaDeMensagem('restauração do foco da ocorrência', error));
      }
    }
    
    countWrapper.append(count, countLabel, navContainer);

    chrome.tabs.sendMessage(tab.id, {
      action: 'FILTER_V2',
      pointers: ponteiros,
      dicasHtml: dicasHtml
    }).then(response => {
      if (response && response.validPointers) {
        const visiveis = response.validPointers.length;
        const total = ponteiros.length;
        
        const filtroVis = document.getElementById('filtro-visibilidade')?.value || 'todos';
        let mostrarCard = true;

        if (filtroVis === 'visiveis' && visiveis !== total) mostrarCard = false;
        if (filtroVis === 'ocultos' && visiveis !== 0) mostrarCard = false;
        if (filtroVis === 'contem_ocultos' && visiveis === total) mostrarCard = false;

        if (!mostrarCard) {
          card.style.display = 'none';
          verificarEstadoVazio();
          return;
        }

        if (visiveis === 0) {
          button.textContent = 'Oculto no DOM';
          button.classList.remove('ativo');
          button.classList.add('btn-inacessivel');
          button.disabled = true;
          countLabel.textContent = ponteiros.length === 1 ? ' elemento (Oculto)' : ' elementos (Ocultos)';
          
          if (regraAtivaIndex === index) navContainer.classList.remove('show');
        } else if (visiveis < ponteiros.length) {
          const ocultos = ponteiros.length - visiveis;
          countLabel.textContent = ` elementos (${ocultos} oculto${ocultos > 1 ? 's' : ''})`;
        }
      }
    }).catch(error => registrarFalhaDeMensagem('filtro de visibilidade', error));
    
    button.addEventListener('click', async () => {
      const cache = cacheAvaliacoes.get(tab.id);
      
      document.querySelectorAll('.am-nav-destaque').forEach(el => el.classList.remove('show'));

      if (regraAtivaIndex === index) {
        regraAtivaIndex = null;
        if (cache) { cache.regraAtivaIndex = null; cacheAvaliacoes.set(tab.id, cache); }

        button.classList.remove('ativo');
        button.textContent = 'Destacar';
        count.textContent = ponteiros.length;
        
        chrome.tabs.sendMessage(tab.id, { action: 'FILTER_V2', pointers: ponteiros, dicasHtml: dicasHtml }).then(res => {
          if (res && res.validPointers && res.validPointers.length < ponteiros.length) {
            const ocultos = ponteiros.length - res.validPointers.length;
            countLabel.textContent = ` elementos (${ocultos} oculto${ocultos > 1 ? 's' : ''})`;
          } else {
            countLabel.textContent = ponteiros.length === 1 ? ' elemento' : ' elementos';
          }
        }).catch(error => {
          registrarFalhaDeMensagem('atualização da visibilidade', error);
          countLabel.textContent = ponteiros.length === 1 ? ' elemento' : ' elementos';
        });
        
        chrome.tabs.sendMessage(tab.id, { action: 'CLEAR_HIGHLIGHT' })
          .catch(error => registrarFalhaDeMensagem('remoção do destaque', error));
        return;
      }
      
      regraAtivaIndex = index;
      if (cache) { cache.regraAtivaIndex = index; cacheAvaliacoes.set(tab.id, cache); }

      document.querySelectorAll('.btn-destacar').forEach(otherButton => {
        otherButton.classList.remove('ativo');
        if (!otherButton.classList.contains('btn-inacessivel')) {
            otherButton.textContent = 'Destacar';
        }
      });
      
      button.classList.add('ativo');
      button.textContent = 'Buscando...'; 

      let qtdVisiveis = ponteiros.length;
      try {
        const response = await chrome.tabs.sendMessage(tab.id, {
          action: 'FILTER_V2',
          pointers: ponteiros,
          dicasHtml: dicasHtml
        });
        if (response && response.validPointers) {
          qtdVisiveis = response.validPointers.length;
        }
      } catch (error) {
        registrarFalhaDeMensagem('consulta de visibilidade', error);
      }

      button.textContent = 'Remover Destaque';
      count.textContent = ponteiros.length;
      
      if (qtdVisiveis === ponteiros.length) {
        countLabel.textContent = ponteiros.length === 1 ? ' elemento' : ' elementos';
      } else {
        const ocultos = ponteiros.length - qtdVisiveis;
        countLabel.textContent = ` elementos (${ocultos} oculto${ocultos > 1 ? 's' : ''})`;
      }

      if (ponteiros.length > 1) {
        navContainer.classList.add('show');
        currentIndex = 0;
        const txtC = navContainer.querySelector('.am-nav-txt');
        txtC.textContent = `1 de ${ponteiros.length}`;
        
        chrome.tabs.sendMessage(tab.id, { 
           action: 'FOCUS_V2', pointer: ponteiros[0], dicasHtml: dicasHtml 
        }).then(res => {
           if (res?.status === 'not_found') txtC.textContent = `1/${ponteiros.length} (Ñ enc.)`;
           else if (res?.status === 'hidden') txtC.textContent = `1/${ponteiros.length} (Oculto)`;
        }).catch(error => registrarFalhaDeMensagem('foco da primeira ocorrência', error));
      }

      try {
        const hRes = await chrome.tabs.sendMessage(tab.id, {
          action: 'HIGHLIGHT_V2', pointers: ponteiros, dicasHtml: dicasHtml,
          criterio: item.Criterio || 'AMAWeb', tipo: ehErro ? 'error' : 'warning', descricao: descricao 
        });

        if (hRes && hRes.encontrados === 0) {
          button.textContent = 'Oculto no DOM';
          button.classList.remove('ativo');
          button.classList.add('btn-inacessivel');
          button.disabled = true;
          countLabel.textContent = ponteiros.length === 1 ? ' elemento (Oculto)' : ' elementos (Ocultos)';
        }
      } catch (error) {
        registrarFalhaDeMensagem('destaque da regra', error);
      }
    });

    const botoesAcao = document.createElement('div');
    botoesAcao.className = 'am-card-actions'; 
    botoesAcao.append(button, btnExpandir); 
    
    footer.append(countWrapper, botoesAcao);
  }

  body.append(title, level, footer, painelDetalhes);
  card.append(colorBar, body);
  document.getElementById('lista-detalhada').appendChild(card);
} 

export function atualizarEstatisticas(dados, modo = 'elementos') {
  const stats = {
    sucesso: { total: 0, A: 0, AA: 0, AAA: 0, regrasUnicas: new Set(), regrasA: new Set(), regrasAA: new Set(), regrasAAA: new Set() },
    aviso: { total: 0, A: 0, AA: 0, AAA: 0, regrasUnicas: new Set(), regrasA: new Set(), regrasAA: new Set(), regrasAAA: new Set() },
    erro: { total: 0, A: 0, AA: 0, AAA: 0, regrasUnicas: new Set(), regrasA: new Set(), regrasAA: new Set(), regrasAAA: new Set() },
    geral: { total: 0, A: 0, AA: 0, AAA: 0, regrasUnicas: new Set(), regrasA: new Set(), regrasAA: new Set(), regrasAAA: new Set() }
  };

  dados.forEach(item => {
    let cat = null;
    const tipo = item['Tipo de erro'];
    
    if (tipo === 'Sucesso') cat = 'sucesso';
    else if (tipo === 'Aviso' || tipo === 'Para ver manualmente') cat = 'aviso';
    else if (tipo === 'Erro' || tipo === 'Não aceitável') cat = 'erro';

    if (cat) {
      const nivel = (item['Nivel de Conformidade'] || 'A').trim().toUpperCase();
      const nomeRegra = item.Regra || item.Criterio || 'Regra Desconhecida';
      
      if (modo === 'elementos') {
        const ocorrencias = parseInt(item['Numero de ocorrencias']) || 1;
        stats[cat].total += ocorrencias;
        stats.geral.total += ocorrencias;
        
        if (stats[cat][nivel] !== undefined) {
          stats[cat][nivel] += ocorrencias;
          stats.geral[nivel] += ocorrencias;
        }
      } else {
        stats[cat].regrasUnicas.add(nomeRegra);
        stats.geral.regrasUnicas.add(nomeRegra);
        
        if (nivel === 'A') { stats[cat].regrasA.add(nomeRegra); stats.geral.regrasA.add(nomeRegra); }
        else if (nivel === 'AA') { stats[cat].regrasAA.add(nomeRegra); stats.geral.regrasAA.add(nomeRegra); }
        else if (nivel === 'AAA') { stats[cat].regrasAAA.add(nomeRegra); stats.geral.regrasAAA.add(nomeRegra); }
      }
    }
  });

  if (modo === 'regras') {
    ['sucesso', 'aviso', 'erro', 'geral'].forEach(cat => {
      stats[cat].total = stats[cat].regrasUnicas.size;
      stats[cat].A = stats[cat].regrasA.size;
      stats[cat].AA = stats[cat].regrasAA.size;
      stats[cat].AAA = stats[cat].regrasAAA.size;
    });
  }

  const atualizarDOM = (id, valor) => {
    const el = document.getElementById(id);
    if (el) el.textContent = valor;
  };

  atualizarDOM('count-sucesso-total', stats.sucesso.total);
  atualizarDOM('count-sucesso-a', stats.sucesso.A);
  atualizarDOM('count-sucesso-aa', stats.sucesso.AA);
  atualizarDOM('count-sucesso-aaa', stats.sucesso.AAA);
  atualizarDOM('count-aviso-total', stats.aviso.total);
  atualizarDOM('count-aviso-a', stats.aviso.A);
  atualizarDOM('count-aviso-aa', stats.aviso.AA);
  atualizarDOM('count-aviso-aaa', stats.aviso.AAA);
  atualizarDOM('count-erro-total', stats.erro.total);
  atualizarDOM('count-erro-a', stats.erro.A);
  atualizarDOM('count-erro-aa', stats.erro.AA);
  atualizarDOM('count-erro-aaa', stats.erro.AAA);
  atualizarDOM('count-geral-total', stats.geral.total);
  atualizarDOM('count-geral-a', stats.geral.A);
  atualizarDOM('count-geral-aa', stats.geral.AA);
  atualizarDOM('count-geral-aaa', stats.geral.AAA);
}

function verificarEstadoVazio() {
  const lista = document.getElementById('lista-detalhada');
  if (!lista) return;
  const cardsVisiveis = lista.querySelectorAll('.am-card:not([style*="display: none"])');
  let emptyMsg = lista.querySelector('.empty-state');
  
  if (cardsVisiveis.length === 0) {
    if (!emptyMsg) {
      emptyMsg = document.createElement('p');
      emptyMsg.className = 'empty-state';
      emptyMsg.textContent = 'Nenhum problema corresponde aos filtros aplicados.';
      lista.appendChild(emptyMsg);
    }
  } else {
    if (emptyMsg) emptyMsg.remove();
  }
}