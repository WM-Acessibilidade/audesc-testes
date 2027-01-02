(function() {
  const cfg = window.AUDESC_CONFIG || {};
  const livekitUrl = cfg.livekitUrl;
  const tokenEndpoint = cfg.tokenEndpoint;
  const bundleUrl = cfg.bundleUrl;
  const STORAGE_PREFIX = 'audesc-live';

  function setText(id, value) {
    const el = document.getElementById(id);
    if (!el || el.textContent === String(value)) return;
    const node=el.firstChild;
    if(node?.nodeType===3&&el.childNodes.length===1)node.data=String(value);
    else el.textContent=value;
  }
  let paineisInicializados=false;
  function iniciarPaineis(){
    const escolha=document.getElementById('singlePanelEnabled'),sala=document.getElementById('step-room');
    if(paineisInicializados||!escolha||!sala)return;
    paineisInicializados=true;
    const chave=STORAGE_PREFIX+':single-panel';
    try{escolha.checked=localStorage.getItem(chave)!=='false';}catch{escolha.checked=true;}
    const paineis=Array.from(sala.querySelectorAll('details.collapse'));
    function recolherOutros(atual){
      if(!escolha.checked)return;
      for(const painel of paineis)if(painel!==atual&&!painel.contains(atual)&&!atual.contains(painel)&&painel.open)painel.open=false;
    }
    for(const painel of paineis){
      const titulo=Array.from(painel.children).find(el=>el.tagName==='SUMMARY');
      if(!titulo)continue;
      titulo.addEventListener('click',event=>{
        if(event.defaultPrevented)return;
        const controle=event.target.closest?.('a,button,input,select,textarea');
        if(controle&&controle!==titulo)return;
        // Foca o título antes de ocultar o conteúdo que pode conservar o foco DOM.
        // A ação nativa continua responsável pela expansão e pelo estado acessível.
        try{titulo.focus({preventScroll:true});}catch{titulo.focus();}
        if(!painel.open)recolherOutros(painel);
      });
      painel.addEventListener('toggle',()=>{if(painel.open&&!painel.hidden)recolherOutros(painel);});
    }
    escolha.addEventListener('change',()=>{
      try{localStorage.setItem(chave,String(escolha.checked));}catch{}
      const painel=escolha.closest('details');if(painel&&escolha.checked)recolherOutros(painel);
    });
    const aberto=paineis.find(p=>p.open&&!p.hidden);if(aberto)recolherOutros(aberto);
  }
  function setStatus(id, text, tone) {
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    el.textContent = text;
    el.className = 'status' + (tone ? ' ' + tone : '');

    // Espelha a informação visual em uma região viva persistente.
    // Isso garante o anúncio mesmo quando a ação troca imediatamente de tela.
    const announcement = document.getElementById('actionAnnouncement');
    if (announcement && announcement !== el) {
      announcement.textContent = '';
      window.setTimeout(() => { announcement.textContent = text; }, 20);
    }
  }
  function formatarDuracaoMinutos(valor){
    const n=Number(valor);
    if(!Number.isFinite(n)||n<0)return 'tempo indisponível';
    const total=Math.ceil(n),horas=Math.floor(total/60),minutos=total%60;
    return [horas?horas+(horas===1?' hora':' horas'):'',minutos||!horas?minutos+(minutos===1?' minuto':' minutos'):''].filter(Boolean).join(' e ');
  }
  function mensagemAguardandoJanela(j){const n=Number(j?.minutos_ate_liberacao);return j?.minutos_ate_liberacao!=null&&Number.isFinite(n)&&n>=0?'A transmissão será liberada em aproximadamente '+formatarDuracaoMinutos(n)+'.':j?.mensagem||'Transmissão ainda não liberada.';}
  function setActionStatus(id,text,tone){const anuncio=document.getElementById('actionAnnouncement');if(!anuncio){setStatus(id,text,tone);return;}setPassiveStatus(id,text,tone);anuncio.textContent='';window.setTimeout(()=>{anuncio.textContent=text;},20);}
  function setPassiveStatus(id, text, tone) {
    const el = document.getElementById(id);
    if (!el) return;
    el.removeAttribute('role');
    el.setAttribute('aria-live','off');
    el.removeAttribute('aria-atomic');
    const no=el.firstChild;
    if(no?.nodeType===3&&el.childNodes.length===1){if(no.data!==text)no.data=text;}else if(el.textContent!==text){el.textContent=text;}
    el.className = 'status passive-status' + (tone ? ' ' + tone : '');
  }
  function readValue(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
  }
  function writeValue(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value || '';
  }
  function normalizarSala(nome) {
    return (nome || '').toLowerCase().trim().replace(/\s+/g, '-').replace(/[^a-z0-9_-]/g, '');
  }
  function gerarCodigoCurto() {
    return Math.random().toString(36).substring(2, 7);
  }
  function gerarSalaAutomatica() {
    return 'audesc-' + gerarCodigoCurto();
  }
  function obterSalaDaUrl() {
    const url = new URL(window.location.href);
    return url.searchParams.get('sala') || '';
  }
  function obterSenhaDaUrl() {
    const url = new URL(window.location.href);
    return url.searchParams.get('senha') || url.searchParams.get('password') || '';
  }
  function montarLinkReceptor(sala) {
    return window.location.origin + window.location.pathname.replace(/\/[^/]*$/, '/') + 'receber.html?sala=' + encodeURIComponent(sala);
  }
  async function copiarTexto(texto) {
    try { await navigator.clipboard.writeText(texto); return true; } catch (e) { return false; }
  }
  async function pedirToken(room, identity, role, password = '') {
    let url = tokenEndpoint + '?room=' + encodeURIComponent(room) + '&identity=' + encodeURIComponent(identity) + '&role=' + encodeURIComponent(role);
    if (password) url += '&password=' + encodeURIComponent(password);
    const response = window.AudescContaTransmissao ? await window.AudescContaTransmissao.fetchSeguro(url,{},password) : await fetch(url);
    if (!response.ok) {
      let message = 'Falha ao obter token';
      try { const data = await response.json(); if (data && data.error) message = data.error; } catch(e) {}
      throw new Error(message);
    }
    return response.json();
  }
  function getLiveKitGlobal() {
    return window.LivekitClient || window.livekit || null;
  }
  function carregarLiveKit() {
    return new Promise((resolve, reject) => {
      const existing = getLiveKitGlobal();
      if (existing) return resolve(existing);
      const script = document.createElement('script');
      script.src = bundleUrl;
      script.onload = () => {
        const loaded = getLiveKitGlobal();
        if (loaded) {
          setStatus('diagnosticBox', 'Recursos de transmissão carregados com sucesso.', 'success');
          resolve(loaded);
        } else {
          reject(new Error('Recurso de transmissão carregado, mas sem componente compatível.'));
        }
      };
      script.onerror = () => reject(new Error('Falha ao carregar recurso local de transmissão.'));
      document.head.appendChild(script);
    });
  }
  function criarRoom(LK) {
    if (typeof LK.Room === 'function') return new LK.Room();
    throw new Error('Componente de sala não encontrado no recurso de transmissão.');
  }
  function saveState(key, data) {
    try { localStorage.setItem(STORAGE_PREFIX + ':' + key, JSON.stringify(data)); } catch (e) {}
  }
  function loadState(key) {
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + ':' + key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function clearState(key) {
    try { localStorage.removeItem(STORAGE_PREFIX + ':' + key); } catch (e) {}
  }
  function switchStep(stepId) {
    document.querySelectorAll('.screen-step').forEach(el => el.classList.remove('active'));
    const target = document.getElementById(stepId);
    if (target) target.classList.add('active');
  }
  function encodePayload(obj) {
    return new TextEncoder().encode(JSON.stringify(obj));
  }
  function decodePayload(data) {
    try { return JSON.parse(new TextDecoder().decode(data)); } catch (e) { return null; }
  }
  function attachBeforeUnload(shouldWarnFn) {
    window.addEventListener('beforeunload', function(event) {
      if (!shouldWarnFn()) return;
      event.preventDefault();
      event.returnValue = '';
    });
  }
  window.AudescLiveCommon = {
    livekitUrl, tokenEndpoint, setText, setStatus, setPassiveStatus, setActionStatus, formatarDuracaoMinutos, mensagemAguardandoJanela, readValue, writeValue,
    normalizarSala, gerarSalaAutomatica, obterSalaDaUrl, obterSenhaDaUrl, montarLinkReceptor,
    copiarTexto, pedirToken, carregarLiveKit, criarRoom, saveState, loadState,
    clearState, switchStep, encodePayload, decodePayload, attachBeforeUnload, iniciarPaineis
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',iniciarPaineis,{once:true});
  else iniciarPaineis();
})();
