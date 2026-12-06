(() => {
  let itensFocaveis = [];
  let wrapper = null;
  let atualizarAgendado = false;
  let indiceFocadoAtual = -1;

  function elementoVisivel(elemento) {
    const estilo = window.getComputedStyle(elemento);
    const rect = elemento.getBoundingClientRect();
    return estilo.display !== 'none' &&
      estilo.visibility !== 'hidden' &&
      parseFloat(estilo.opacity) > 0 &&
      rect.width > 0 &&
      rect.height > 0 &&
      elemento.getAttribute('aria-hidden') !== 'true';
  }

  function elementoFocavel(elemento) {
    if (elemento.disabled || elemento.closest('[disabled], [inert]')) return false;
    if (elemento.tabIndex < 0 || !elementoVisivel(elemento)) return false;
    if (elemento.closest('[id^="amaweb-"], [class^="amaweb-"], [class*=" amaweb-"]')) return false;
    return true;
  }

  function coletarElementos() {
    const seletor = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]';
    const candidatos = Array.from(document.querySelectorAll(seletor));
    const focaveis = candidatos.filter(elementoFocavel);

    return focaveis
      .map((elemento, ordemDom) => ({ elemento, ordemDom, tabIndex: elemento.tabIndex }))
      .sort((a, b) => {
        const aPositivo = a.tabIndex > 0;
        const bPositivo = b.tabIndex > 0;
        if (aPositivo !== bPositivo) return aPositivo ? -1 : 1;
        if (aPositivo && a.tabIndex !== b.tabIndex) return a.tabIndex - b.tabIndex;
        return a.ordemDom - b.ordemDom;
      })
      .map(item => item.elemento);
  }

  function atualizarPosicoes() {
    if (!wrapper) return;
    wrapper.querySelectorAll('.amaweb-focus-order-marker').forEach((marcador, index) => {
      const elemento = itensFocaveis[index];
      if (!elemento || !elemento.isConnected || !elementoVisivel(elemento)) {
        marcador.style.display = 'none';
        return;
      }

      const rect = elemento.getBoundingClientRect();
      marcador.style.display = 'flex';
      marcador.style.transform = `translate3d(${Math.max(0, rect.left + window.scrollX - 8)}px, ${Math.max(0, rect.top + window.scrollY - 8)}px, 0)`;
    });
  }

  function agendarAtualizacao() {
    if (atualizarAgendado) return;
    atualizarAgendado = true;
    window.requestAnimationFrame(() => {
      atualizarAgendado = false;
      atualizarPosicoes();
    });
  }

  function limpar() {
    wrapper?.remove();
    wrapper = null;
    itensFocaveis = [];
    indiceFocadoAtual = -1;
  }

  function notificarFoco(index) {
    try {
      chrome.runtime.sendMessage({ action: 'FOCUS_ORDER_FOCUSED', index });
    } catch {
      /* painel pode estar fechado; ignorar */
    }
  }

  function destacarMarcador(index) {
    if (!wrapper) return;
    wrapper.querySelectorAll('.amaweb-focus-order-marker.amaweb-foco-ativo')
      .forEach(m => m.classList.remove('amaweb-foco-ativo'));
    const marcadores = wrapper.querySelectorAll('.amaweb-focus-order-marker');
    marcadores[index]?.classList.add('amaweb-foco-ativo');
  }

  function focarElemento(elemento, index) {
    // Foco direto no documento da página. Quando o comando parte de dentro da
    // própria página (clique no marcador sobre a página), o foco de teclado recai
    // no elemento e o navegador desenha o indicador de foco visível REAL — que é
    // o que o avaliador precisa inspecionar. Não aplicamos nenhum realce
    // artificial: o marcador laranja na lateral apenas identifica o elemento atual.
    try { window.focus(); } catch { /* ignorar */ }
    try {
      elemento.focus({ preventScroll: true, focusVisible: true });
    } catch {
      elemento.focus({ preventScroll: true });
    }
    elemento.scrollIntoView({ behavior: 'smooth', block: 'center' });
    indiceFocadoAtual = index;
    destacarMarcador(index);
    notificarFoco(index);
  }

  /**
   * Move o foco para o próximo (passo=1) ou anterior (passo=-1) elemento da
   * sequência de foco, a partir do índice atualmente focado. Usado para que o
   * Tab a partir do painel lateral continue a navegação na página.
   * @returns {number} índice efetivamente focado, ou -1 se não houver.
   */
  function moverFoco(passo) {
    if (itensFocaveis.length === 0) return -1;
    let proximo = indiceFocadoAtual;
    for (let i = 0; i < itensFocaveis.length; i++) {
      proximo += passo;
      if (proximo < 0 || proximo >= itensFocaveis.length) return -1;
      const elemento = itensFocaveis[proximo];
      if (elemento && elemento.isConnected && elementoFocavel(elemento)) {
        focarElemento(elemento, proximo);
        return proximo;
      }
    }
    return -1;
  }

  function renderizar() {
    limpar();
    itensFocaveis = coletarElementos();
    wrapper = document.createElement('div');
    wrapper.id = 'amaweb-focus-order-wrapper';

    itensFocaveis.forEach((elemento, index) => {
      const marcador = document.createElement('button');
      marcador.type = 'button';
      marcador.className = 'amaweb-focus-order-marker';
      marcador.textContent = String(index + 1);
      marcador.title = `Focar no elemento ${index + 1}`;
      // Mantém os marcadores fora da ordem de tabulação para não poluir o
      // fluxo de foco real da página: ao dar Tab a partir do elemento focado,
      // o foco segue para o próximo elemento focável do site, não para um marcador.
      marcador.tabIndex = -1;
      // Impede que o mousedown mova o foco para o marcador antes do clique;
      // assim o foco acaba efetivamente no elemento-alvo da página.
      marcador.addEventListener('mousedown', event => event.preventDefault());
      marcador.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        focarElemento(elemento, index);
      });
      wrapper.appendChild(marcador);
    });

    (document.body || document.documentElement).appendChild(wrapper);
    atualizarPosicoes();
  }

  window.addEventListener('scroll', agendarAtualizacao, { capture: true, passive: true });
  window.addEventListener('resize', agendarAtualizacao, { passive: true });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'RENDER_FOCUS_ORDER') {
      renderizar();
      sendResponse({ status: 'ok', count: itensFocaveis.length });
      return true;
    }

    if (message.action === 'CLEAR_FOCUS_ORDER') {
      limpar();
      sendResponse({ status: 'ok' });
      return true;
    }

    if (message.action === 'FOCUS_ORDER_ITEM') {
      const elemento = itensFocaveis[message.index];
      if (!elemento || !elemento.isConnected || !elementoFocavel(elemento)) {
        sendResponse({ status: 'not_found' });
        return true;
      }

      focarElemento(elemento, message.index);
      sendResponse({ status: 'ok', index: message.index });
      return true;
    }

    if (message.action === 'FOCUS_ORDER_STEP') {
      const passo = message.direction === 'prev' ? -1 : 1;
      const indice = moverFoco(passo);
      sendResponse({ status: indice >= 0 ? 'ok' : 'edge', index: indice });
      return true;
    }
  });

  // Quando o foco de teclado está no documento da página (clique direto no
  // marcador), o Tab já navega naturalmente pela página. Sincronizamos o
  // índice ao focar outro elemento manualmente para manter o destaque coerente.
  document.addEventListener('focusin', event => {
    if (itensFocaveis.length === 0) return;
    const alvo = event.target;
    const idx = itensFocaveis.indexOf(alvo);
    if (idx >= 0 && idx !== indiceFocadoAtual) {
      indiceFocadoAtual = idx;
      destacarMarcador(idx);
      notificarFoco(idx);
    }
  }, true);
})();
