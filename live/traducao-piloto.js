(function () {
  'use strict';
  const names = {es: 'Espanhol', en: 'Inglês', fr: 'Francês'};
  const C = window.AudescLiveCommon;
  const PREFIX = 'audesc-translation-';
  const API = 'https://audesc-events-api-testes.onrender.com';
  function sender(room, message, targets) {
    if (!room) return;
    return room.localParticipant.publishData(C.encodePayload(message), {reliable: true,
      ...(targets?.length ? {destinationIdentities: targets} : {})}).catch(() => {});
  }
  function transmitter(get) {
    let room = null, allowed = [], enabled = false, generation = 0, context = null;
    const demand = new Map(), channels = new Map();
    const status = document.getElementById('translationPilotStatus');
    const enable = document.getElementById('translationPilotEnabled');
    const fieldset = document.getElementById('translationPilotLanguages');
    const tell = text => { status.textContent = text; };
    const state = () => sender(room, {type: 'translation-options', languages: enabled ? allowed : []});
    function stopLanguage(lang, reason) {
      const ch = channels.get(lang); if (!ch) return;
      channels.delete(lang); ch.closed = true; clearTimeout(ch.limit); clearTimeout(ch.idle); clearTimeout(ch.setupTimer);
      if (ch.processor) { ch.processor.onaudioprocess = null; ch.processor.disconnect(); }
      ch.input?.disconnect(); ch.silent?.disconnect();
      for (const node of ch.playing || []) { try { node.stop(); } catch (e) {} }
      if (ch.ws && ch.ws.readyState < 2) ch.ws.close();
      if (ch.track) { room?.localParticipant.unpublishTrack(ch.track); ch.track.stop(); }
      if (room) sender(room, {type: 'translation-stopped', language: lang, reason});
      tell(names[lang] + ': ' + reason + ' Tempo de uso: ' + Math.round((Date.now() - ch.started) / 1000) + ' segundos.');
      if (ch.authorized) {
        const s = get();
        (window.AudescContaTransmissao?.fetchSeguro||fetch)(API + '/salas/' + encodeURIComponent(s.roomCode) + '/traducao-piloto/release', {
          method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({senha: s.eventPassword, idioma: lang, reserva: ch.reserva})},s.eventPassword).catch(() => {});
      }
    }
    async function startLanguage(lang) {
      if (!enabled || !allowed.includes(lang) || channels.has(lang) || !room) return;
      const s = get(), currentRoom = room, version = generation;
      const mediaTrack = s.localTrack?.mediaStreamTrack || s.localTrack;
      if (!mediaTrack || mediaTrack.readyState === 'ended' || mediaTrack.enabled === false || s.localTrack?.isMuted) {
        const reason='Ative o microfone para iniciar a tradução.';
        tell(reason); sender(room,{type:'translation-stopped',language:lang,reason}); return;
      }
      const ch = {closed: false, started: Date.now(), playing: new Set()}; channels.set(lang, ch);
      try {
        context ||= new (window.AudioContext || window.webkitAudioContext)();
        await context.resume();
        const response = await (window.AudescContaTransmissao?.fetchSeguro||fetch)(API + '/salas/' + encodeURIComponent(s.roomCode) + '/traducao-piloto/token', {
          method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({senha: s.eventPassword, idioma: lang, reserva: ch.reserva})},s.eventPassword);
        const data = await response.json(); if (!response.ok) throw AudescErros.resposta(new Error(data.error), data, response.status);
        ch.authorized = true; ch.reserva = data.reserva;
        if (ch.closed || version !== generation || room !== currentRoom) {
          (window.AudescContaTransmissao?.fetchSeguro||fetch)(API + '/salas/' + encodeURIComponent(s.roomCode) + '/traducao-piloto/release', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({senha:s.eventPassword,idioma:lang,reserva:ch.reserva})},s.eventPassword).catch(()=>{});
          const latest = channels.get(lang); if (latest === ch) stopLanguage(lang, 'Cancelada.');
          return;
        }
        ch.output = context.createMediaStreamDestination();
        ch.track = ch.output.stream.getAudioTracks()[0];
        await currentRoom.localParticipant.publishTrack(ch.track, {name: PREFIX + lang, source: 'unknown', dtx: false});
        if (ch.closed || version !== generation || room !== currentRoom) {
          await currentRoom.localParticipant.unpublishTrack(ch.track); ch.track.stop(); return;
        }
        ch.limit = setTimeout(() => stopLanguage(lang, 'Limite de 15 minutos atingido.'), Math.max(0, Date.parse(data.expira_em) - Date.now()));
        ch.ws = new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=' + encodeURIComponent(data.token));
        ch.ws.onopen = () => ch.ws.send(JSON.stringify({setup: data.setup}));
        ch.setupTimer = setTimeout(() => stopLanguage(lang, 'O tradutor não respondeu.'), 20000);
        ch.ws.onmessage = async event => {
          if (ch.closed) return;
          try {
            const data = JSON.parse(typeof event.data === 'string' ? event.data : await event.data.text());
            if (ch.closed) return;
            if (data.setupComplete) {
              clearTimeout(ch.setupTimer);
              ch.input = context.createMediaStreamSource(new MediaStream([mediaTrack]));
              // ScriptProcessor mantém compatibilidade com Safari; processa somente o áudio original.
              ch.processor = context.createScriptProcessor(4096, 1, 1);
              ch.silent = context.createGain(); ch.silent.gain.value = 0;
              ch.input.connect(ch.processor); ch.processor.connect(ch.silent); ch.silent.connect(context.destination);
              let pending = [];
              ch.processor.onaudioprocess = event => {
                if (ch.closed || ch.ws.readyState !== 1) return;
                if (ch.ws.bufferedAmount > 64000) return stopLanguage(lang, 'Conexão lenta; tradução interrompida para evitar acúmulo de atraso.');
                const samples = event.inputBuffer.getChannelData(0), ratio = context.sampleRate / 16000;
                // O tamanho 4096 não é múltiplo da razão; preservar a fase entre blocos.
                let pos = ch.position || 0;
                while (pos < samples.length) { pending.push(Math.max(-1, Math.min(1, samples[Math.floor(pos)])) * 32767); pos += ratio; }
                ch.position = pos - samples.length;
                while (pending.length >= 1600) {
                  const pcm = new ArrayBuffer(3200), view = new DataView(pcm);
                  pending.splice(0,1600).forEach((v,i) => view.setInt16(i*2, (s.localTrack?.isMuted || mediaTrack.enabled === false) ? 0 : v, true));
                  let binary = ''; for (const byte of new Uint8Array(pcm)) binary += String.fromCharCode(byte);
                  ch.ws.send(JSON.stringify({realtimeInput: {audio: {data: btoa(binary), mimeType: 'audio/pcm;rate=16000'}}}));
                }
              };
              sender(room, {type: 'translation-started', language: lang});
              tell(names[lang] + ': tradução ativa sob demanda. Limite de 15 minutos.');
            }
            if (data.error || data.goAway) return stopLanguage(lang, 'Sessão do tradutor encerrada; selecione o áudio original.');
            for (const part of data.serverContent?.modelTurn?.parts || []) {
              if (!part.inlineData?.data || !part.inlineData.mimeType?.startsWith('audio/pcm')) continue;
              const raw = atob(part.inlineData.data), view = new DataView(new ArrayBuffer(raw.length));
              for (let i=0; i<raw.length; i++) view.setUint8(i, raw.charCodeAt(i));
              const buffer = context.createBuffer(1, Math.floor(raw.length / 2), 24000), values = buffer.getChannelData(0);
              for (let i=0; i<values.length; i++) values[i] = view.getInt16(i*2,true) / 32768;
              ch.next = Math.max(context.currentTime + 0.04, ch.next || 0);
              if (ch.next - context.currentTime > 3) return stopLanguage(lang, 'Áudio acumulado; tradução interrompida para evitar atraso crescente.');
              const source = context.createBufferSource(); source.buffer=buffer; source.connect(ch.output);
              ch.playing.add(source); source.onended=()=>{ch.playing.delete(source);source.disconnect();};
              source.start(ch.next); ch.next += buffer.duration;
              if(!ch.audioReady){ch.audioReady=true;sender(room,{type:'translation-audio-ready',language:lang});}
            }
          } catch (e) { stopLanguage(lang, 'Falha no áudio traduzido.'); }
        };
        ch.ws.onerror = () => stopLanguage(lang, 'Falha de conexão com o tradutor.');
        ch.ws.onclose = () => { if (!ch.closed) stopLanguage(lang, 'Conexão do tradutor encerrada.'); };
      } catch (e) { stopLanguage(lang, AudescErros.mensagem(e, 'Não foi possível iniciar a tradução.')); }
    }
    function reconcile() {
      for (const lang of Object.keys(names)) {
        const wanted = enabled && allowed.includes(lang) && [...demand.values()].includes(lang);
        const ch = channels.get(lang);
        if (wanted) { if (ch) {clearTimeout(ch.idle);ch.idle=null;} else startLanguage(lang); }
        else if (ch && !ch.idle) ch.idle=setTimeout(()=>stopLanguage(lang,'Canal sem ouvintes.'),10000);
      }
    }
    async function change() {
      enabled = enable.checked; fieldset.disabled = !enabled;
      allowed = [...fieldset.querySelectorAll('input:checked')].map(el=>el.value);
      await context?.resume(); state();
      for (const lang of [...channels.keys()]) if (!enabled || !allowed.includes(lang)) stopLanguage(lang,'Desativada pelo transmissor.');
      reconcile();
      if (!channels.size) tell(enabled ? 'Idiomas liberados. Aguardando escolha de um ouvinte.' : 'Tradução desativada.');
    }
    enable.addEventListener('change', () => {
      if (enable.checked) {context ||= new (window.AudioContext || window.webkitAudioContext)();context.resume();}
      change();
    });
    fieldset.addEventListener('change', change);
    document.getElementById('translationPilotStop').addEventListener('click',()=>{enable.checked=false;change();});
    fetch(API+'/public/traducao-piloto').then(r=>r.json()).then(j=>{
      enable.disabled=!j.disponivel;
      tell(j.disponivel?'Piloto disponível. Tradução desativada por padrão.':'Piloto preparado; aguardando chave do projeto gratuito.');
    }).catch(()=>tell('Não foi possível verificar a disponibilidade do piloto.'));
    return {
      bind(r) { room=r; generation++; enabled=false; allowed=[]; demand.clear(); enable.checked=false;fieldset.disabled=true;
        r.on('participantConnected',()=>state());
        r.on('participantDisconnected',p=>{demand.delete(p.identity);reconcile();});
        r.on('dataReceived',(payload,p)=>{if(!p || !r.remoteParticipants.has(p.identity))return;
          const m=C.decodePayload(payload); if(m?.type==='receiver-hello'){state();return;}
          if(m?.type==='translation-demand'){if(m.language==='original') demand.delete(p.identity);
            else if(enabled&&allowed.includes(m.language)) demand.set(p.identity,m.language);reconcile();
            if(channels.get(m.language)?.audioReady) sender(room,{type:'translation-audio-ready',language:m.language},[p.identity]);}
        });
        r.on('disconnected',()=>{if(room===r)this.stop();}); state();
      },
      sourceChanged() {for(const lang of [...channels.keys()]) stopLanguage(lang,'Fonte de áudio alterada. Selecione novamente o idioma.');},
      stop() { generation++; enabled=false;allowed=[];demand.clear();enable.checked=false;fieldset.disabled=true;
        for(const lang of [...channels.keys()]) stopLanguage(lang,'Transmissão ou tradução encerrada.');
        state();room=null;if(context){context.close().catch(()=>{});context=null;}
      }
    };
  }
  function receiver(get) {
    let room=null, publisher=null, language='original', tracks=new Map(), ready=new Set(), waitingTimer=null, originals=new Map(), attached=new Map(), generation=0;
    const panel=document.getElementById('translationReceiverPanel'), select=document.getElementById('translationLanguage');
    const status=document.getElementById('translationReceiverStatus'), audio=document.getElementById('remoteAudio');
    function conferirPublicador() {
      if(publisher && !room?.remoteParticipants.has(publisher)) {
        publisher=null;ready.clear();cancelWait();language='original';select.value='original';
        for(const lang of [...tracks.keys()])if(lang!=='original')tracks.delete(lang);
      }
    }
    function detach(track) {
      const entry=attached.get(track);if(!entry)return;
      attached.delete(track);track.detach(entry.element);entry.element.pause();entry.element.srcObject=null;entry.element.removeAttribute('src');
      if(entry.element!==audio)entry.element.remove();
    }
    function clearAudio(){for(const track of [...attached.keys()])detach(track);}
    async function play() {
      const sala=room, ciclo=generation;
      const translated=language!=='original' && ready.has(language) && tracks.has(language);
      const wanted=translated?[tracks.get(language)]:[...originals].filter(([track,p])=>room?.remoteParticipants.has(p.identity)&&p.permissions?.canPublish&&track.mediaStreamTrack?.readyState!=='ended').map(([track])=>track);
      for(const track of [...attached.keys()])if(!wanted.includes(track))detach(track);
      if(!wanted.length){status.textContent=language==='original'?'Aguardando áudio original.':'Aguardando início da tradução.';return false;}
      for(const track of wanted){
        let entry=attached.get(track);
        if(!entry){
          const baseOcupada=[...attached.values()].some(x=>x.element===audio);
          const element=baseOcupada?document.createElement('audio'):audio;
          element.autoplay=true;element.playsInline=true;element.hidden=true;
          if(element!==audio){element.setAttribute('aria-hidden','true');audio.parentNode.appendChild(element);}
          entry={element};attached.set(track,entry);track.attach(element);
        }else if(!entry.element.srcObject?.getAudioTracks?.().includes(track.mediaStreamTrack))track.attach(entry.element);
        entry.element.muted=false;
      }
      const selection=wanted.map(track=>({track,element:attached.get(track).element}));
      try {
        await sala?.startAudio?.();
        await Promise.all(selection.map(x=>x.element.play()));
        if(room!==sala||generation!==ciclo||selection.some(x=>attached.get(x.track)?.element!==x.element))return false;
        document.getElementById('resumeAudioBtn').classList.remove('visible');return true;
      } catch {
        if(room===sala&&generation===ciclo){status.textContent='Toque em Retomar áudio para ouvir o áudio da transmissão.';document.getElementById('resumeAudioBtn').classList.add('visible');}
        return false;
      }
    }
    function recuperar(){if(!room)return Promise.resolve(false);conferirPublicador();room.remoteParticipants.forEach(p=>p.trackPublications.forEach(pub=>{if(pub.track)controller.accept(pub.track,pub,p);}));return play();}
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)recuperar();});
    window.addEventListener('pageshow',()=>recuperar());
    function cancelWait(){clearTimeout(waitingTimer);waitingTimer=null;}
    function originalWithWarning(message){cancelWait();language='original';select.value='original';play();sender(room,{type:'translation-demand',language});status.textContent=message;}
    function choose() {
      cancelWait();language=select.value;play();sender(room,{type:'translation-demand',language});
      if(language!=='original' && !(ready.has(language)&&tracks.has(language))){
        status.textContent='Preparando tradução para '+names[language]+'. Mantendo o áudio original até chegar o áudio traduzido.';
        waitingTimer=setTimeout(()=>originalWithWarning('A tradução não entregou áudio em 30 segundos. Áudio original selecionado. Tente novamente após verificar o transmissor.'),30000);
      }else status.textContent=language==='original'?'Áudio original selecionado.':names[language]+' — tradução automática selecionada.';
    }
    select.addEventListener('change',choose);
    const controller={
      bind(r) {cancelWait();generation++;clearAudio();originals.clear();room=r;publisher=null;tracks=new Map();ready=new Set();language='original';select.value='original';panel.hidden=true;
        r.on('dataReceived',(payload,p)=>{
          if(room!==r)return;conferirPublicador();
          if(!p?.permissions?.canPublish || (publisher && p.identity!==publisher))return;
          const m=C.decodePayload(payload);if(!m)return;
          if(m.type==='translation-options') {
            publisher=p.identity;
            const langs=Array.isArray(m.languages)?m.languages.filter(l=>names[l]):[];
            select.replaceChildren(new Option('Português — áudio original','original'),...langs.map(l=>new Option(names[l]+' — tradução automática',l)));
            if(!langs.includes(language)) {cancelWait();language='original';select.value='original';play();}
            else select.value=language;
            panel.hidden=!langs.length;
            status.textContent=langs.length?'Tradução automática disponível. Pode haver atraso e erros.':'Tradução desativada. Áudio original selecionado.';
            if(langs.length) sender(room,{type:'translation-demand',language});
          }
          if(m.type==='translation-audio-ready' && names[m.language]){ready.add(m.language);if(language===m.language && tracks.has(language)){cancelWait();play();status.textContent=names[language]+' — tradução automática em reprodução.';}}
          if(m.type==='translation-stopped'){ready.delete(m.language);if(language===m.language)originalWithWarning('Tradução interrompida. Áudio original selecionado. '+(m.reason||''));}
        });
        r.on('participantDisconnected',p=>{if(room!==r)return;for(const [track,owner] of originals)if(owner.identity===p.identity){originals.delete(track);detach(track);}if(p.identity===publisher){publisher=null;tracks.clear();ready.clear();language='original';select.value='original';cancelWait();}play();});
        r.on('reconnected',()=>{if(room===r)recuperar();});
        r.on('trackUnmuted',()=>{if(room===r)recuperar();});
        r.on('participantPermissionsChanged',()=>{if(room===r)recuperar();});
        r.on('trackUnsubscribed',(track,pub)=>{if(room!==r)return;originals.delete(track);detach(track);const lang=pub.trackName?.startsWith(PREFIX)?pub.trackName.slice(PREFIX.length):'original';if(tracks.get(lang)===track){tracks.delete(lang);ready.delete(lang);if(lang!=='original'&&language===lang){originalWithWarning('Canal traduzido desconectado. Áudio original selecionado.');return;}}play();});
        r.on('disconnected',()=>{if(room===r)this.stop();});
      },
      accept(track,pub,p) {
        if(track.kind!=='audio')return false;
        conferirPublicador();
        if(!p?.permissions?.canPublish)return true;
        const lang=pub.trackName?.startsWith(PREFIX)?pub.trackName.slice(PREFIX.length):'original';
        if(lang==='original')originals.set(track,p);
        else if(!names[lang]||(publisher&&p.identity!==publisher))return true;
        tracks.set(lang,track);if(lang===language || lang==='original'){play();if(lang===language&&ready.has(lang)){cancelWait();status.textContent=names[lang]+' — tradução automática em reprodução.';}}return true;
      },
      resume:recuperar,
      stop(){cancelWait();generation++;clearAudio();originals.clear();room=null;publisher=null;tracks.clear();ready.clear();language='original';select.value='original';panel.hidden=true;audio.pause();audio.srcObject=null;audio.removeAttribute('src');}
    };
    return controller;
  }
  window.AudescTranslationPilot={transmitter,receiver};
})();
