(() => {
  function capturar() {
    try {
      const documentClone = document.documentElement.cloneNode(true);
      const elementosDaExtensao = documentClone.querySelectorAll('[id^="amaweb-"], [class^="amaweb-"], [class*=" amaweb-"]');
      elementosDaExtensao.forEach(elemento => elemento.remove());

      const html = documentClone.outerHTML;
      console.log(`[Content Script] HTML otimizado: ${(html.length / 1024 / 1024).toFixed(2)} MB`);
      return { sucesso: true, html };
    } catch (error) {
      console.error('[Content Script] Erro ao capturar HTML:', error);
      return { sucesso: false, erro: error.toString() };
    }
  }

  globalThis.AmawebDomCapture = { capturar };
})();

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'CAPTURE_HTML') {
    sendResponse(globalThis.AmawebDomCapture.capturar());
    return true;
  }
});