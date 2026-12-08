import { registrarRoteadorDeMensagens } from './message-router.js';

const CAMINHO_PAINEL = 'sidepanel/popup.html';

// Garante que o clique no ícone dispare o nosso onClicked (abertura controlada
// por aba) em vez de o Chrome abrir o painel automaticamente de forma global.
function configurarComportamentoDoIcone() {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});
}
chrome.runtime.onInstalled.addListener(configurarComportamentoDoIcone);
chrome.runtime.onStartup.addListener(configurarComportamentoDoIcone);
configurarComportamentoDoIcone();

// Aba na qual o painel foi aberto. O painel fica vinculado a essa aba e some ao
// trocar para outra, replicando o comportamento das ferramentas de
// desenvolvedor do navegador.
//
// Nota: o side panel só fecha ao trocar de aba quando é configurado por aba
// (setOptions com tabId). Por isso NÃO usamos "default_path" global no manifest
// — todo o controle é feito aqui com tabId explícito.
let abaVinculada = null;

function habilitarNaAba(tabId, enabled) {
  return chrome.sidePanel.setOptions({
    tabId,
    path: CAMINHO_PAINEL,
    enabled
  }).catch(() => {});
}

/**
 * Desabilita o painel em todas as abas, exceto na aba informada.
 */
async function desabilitarOutrasAbas(tabIdMantida) {
  try {
    const abas = await chrome.tabs.query({});
    await Promise.all(abas.map(aba => {
      if (aba.id == null || aba.id === tabIdMantida) return Promise.resolve();
      return habilitarNaAba(aba.id, false);
    }));
  } catch (error) {
    console.debug('[Extension] Falha ao desabilitar outras abas:', error);
  }
}

chrome.action.onClicked.addListener(tab => {
  if (!tab.id) return;
  // IMPORTANTE: sidePanel.open() precisa ser chamado de forma SÍNCRONA dentro do
  // gesto do usuário (o clique). Qualquer await antes dele quebra o vínculo com o
  // gesto e o Chrome recusa a abertura. Por isso habilitamos a aba de forma
  // síncrona, abrimos o painel e só então desabilitamos as demais abas.
  abaVinculada = tab.id;
  habilitarNaAba(tab.id, true);
  chrome.sidePanel.open({ tabId: tab.id });
  desabilitarOutrasAbas(tab.id);
});

// Ao trocar de aba, a aba de destino tem o painel desabilitado (a menos que seja
// a aba vinculada), fazendo o navegador fechá-lo — comportamento estilo DevTools.
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  if (abaVinculada == null) return;
  await habilitarNaAba(tabId, tabId === abaVinculada);
});

// Novas abas nascem com o painel desabilitado.
chrome.tabs.onCreated.addListener(aba => {
  if (aba.id != null) habilitarNaAba(aba.id, false);
});

// Limpa a referência quando a aba vinculada é fechada.
chrome.tabs.onRemoved.addListener(tabId => {
  if (tabId === abaVinculada) abaVinculada = null;
});

// Conexão persistente com o painel. Permite detectar quando o painel fecha
// para desfazer todas as alterações feitas na página (overlays e marcadores).
chrome.runtime.onConnect.addListener(porta => {
  if (porta.name !== 'amaweb-painel') return;

  let abaDoPainel = null;
  porta.onMessage.addListener(msg => {
    if (msg.action === 'PANEL_BOUND' && typeof msg.tabId === 'number') {
      abaDoPainel = msg.tabId;
    }
  });

  porta.onDisconnect.addListener(async () => {
    if (abaDoPainel == null) return;
    // Desfaz todas as alterações na página ao fechar o painel: primeiro os
    // marcadores de foco, depois os overlays. Enviadas em sequência (await) para
    // garantir que ambas cheguem antes de o service worker poder suspender.
    try { await chrome.tabs.sendMessage(abaDoPainel, { action: 'CLEAR_FOCUS_ORDER' }); } catch {}
    try { await chrome.tabs.sendMessage(abaDoPainel, { action: 'CLEAR_OVERLAYS' }); } catch {}
  });
});

registrarRoteadorDeMensagens();
