(function(root){
 'use strict';
 const G=root.AudescGenero;
 const tituloEquipe=()=>G.texto('Comunicação entre audiodescritor e consultor',atual?.estado||{});
 const C=root.AudescLiveCommon,API=()=>root.AUDESC_CONFIG.tokenEndpoint.replace(/\/token$/,'');
 let atual=null;
 const el=id=>document.getElementById(id);
 function texto(id,value){C.setText(id,value);}
 function guardar(key,value){try{sessionStorage.setItem(key,value);}catch{}}
 function ler(key){try{return sessionStorage.getItem(key)||'';}catch{return '';}}
 async function api(path,body,token){const request=window.AudescContaTransmissao?.fetchSeguro||fetch;const response=await request(API()+path,{method:'POST',headers:{'Content-Type':'application/json',...(atual?.sessao?{'x-consultoria-sessao':atual.sessao,'x-consultoria-conexao':atual.conexao}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store'},body?.senha);const j=await response.json().catch(()=>({}));if(!response.ok){const e=Error(j.error||'Não foi possível concluir a operação.');e.status=response.status;throw e;}return j;}
 function status(message){C.setStatus('consultoriaStatus',G.texto(message,atual?.estado||{}));}
 function adicionarLog(from,text){const p=document.createElement('p');const strong=document.createElement('strong');strong.textContent=from+': ';p.append(strong,document.createTextNode(text));const box=el('consultoriaMensagens');p.dataset.recebida=String(from!=='Você');box.prepend(p);if(from!=='Você'){atual?.aoAlerta?.();atual?.aoAnunciarMensagem?.(from,text);}while(box.children.length>50)box.lastElementChild.remove();texto('consultoriaTitulo',tituloEquipe()+' ('+Array.from(box.children).filter(item=>item.dataset.recebida==='true').length+')');}
 function anexarAudio(sala){const anexadas=new WeakSet();const anexar=track=>{if(track.kind!=='audio'||anexadas.has(track))return;anexadas.add(track);const audio=track.attach();audio.dataset.consultoriaAudio='true';audio.hidden=true;document.body.appendChild(audio);track.setVolume(Number(el('consultoriaVolume').value)/100);const vinculo=atual;audio.play().catch(()=>{if(atual===vinculo){vinculo.tentativasEscuta=0;falhaEscuta(vinculo);agendarEscuta();}});};sala.on('trackSubscribed',anexar);sala.on('trackUnsubscribed',track=>{anexadas.delete(track);track.detach().forEach(node=>node.remove());});sala.remoteParticipants.forEach(p=>p.audioTrackPublications.forEach(pub=>{if(pub.track)anexar(pub.track);}));}
 function contextoEstado(estado){if(!atual)return;const anterior=atual.estado;const mudouEquipe=['audiodescritor','consultor'].some(p=>anterior?.[p]?.publicIdentity!==estado[p]?.publicIdentity);atual.estado=estado;const consultor=atual.papel==='consultor',publicando=['conversa_publica','consultor_transmitindo','retomando_conversa_publica'].includes(estado.modo);el('consultoriaRetomarAudio').hidden=consultor?publicando:!atual.escutaBloqueada;el('consultoriaEscutaStatus').hidden=!consultor&&!atual.escutaBloqueada;el('consultoriaMicrofonePublico').hidden=!consultor||!publicando;texto('consultoriaSair',estado.modo==='consultor_transmitindo'?'Encerrar transmissão':'Sair da sala');texto('consultoriaMicrofonePublico',atual.microfonePublicoMudo?'Ativar microfone':'Silenciar microfone');if(consultor)texto('muteStatus',publicando?(atual.microfonePublicoMudo?'Microfone silenciado.':'Microfone ativo para transmissão pública.'):'Escuta da transmissão.');el('muteBtn').disabled=atual.papel==='audiodescritor'&&!['publico','conversa_publica'].includes(estado.modo);const co=estado.consultor;el('consultoriaPanel').hidden=!co;el('consultoriaRetomarSemConsultor').hidden=atual.papel!=='audiodescritor'||!!co||estado.modo!=='interrompido';let badge=el('consultorBadge');if(!badge){badge=document.createElement('span');badge.id='consultorBadge';badge.className='badge';badge.style.display='block';badge.style.flexBasis='100%';badge.hidden=true;el('transmitterBadge').insertAdjacentElement('afterend',badge);}badge.hidden=!co;badge.textContent=co?G.identificar('consultor',co):'';
  texto('transmitterBadge',estado.audiodescritor?G.identificar('audiodescritor',estado.audiodescritor):'Aguardando audiodescritor');
  texto('consultoriaConfigTitulo',tituloEquipe());
  texto('consultoriaTitulo',tituloEquipe()+' ('+Array.from(el('consultoriaMensagens').children).filter(item=>item.dataset.recebida==='true').length+')');
  texto('consultoriaSubstituir',G.texto('Passar temporariamente a transmissão ao consultor',estado));
  const queda=el('consultoriaQueda');if(queda.lastChild?.nodeType===3)queda.lastChild.textContent=G.texto(' Permitir que o consultor assuma a transmissão em caso de queda da minha conexão (nos modos público e privado)',estado);
  texto('consultoriaAbrir','Abrir conversa privada');
  el('consultoriaAbrir').hidden=!['publico','conversa_publica'].includes(estado.modo);el('consultoriaAbrir').disabled=atual.busy||!estado.consultor||!estado.audiodescritor;
  el('consultoriaEncerrar').hidden=atual.papel!=='audiodescritor'||!['privado','interrompido','conversa_publica'].includes(estado.modo);
  el('consultoriaPublica').hidden=!['publico','privado'].includes(estado.modo);el('consultoriaPublica').disabled=atual.busy||!estado.consultor||!estado.audiodescritor;
  const pedido=estado.pedido?.para===atual.papel;if(!pedido&&el('consultoriaPedidoAnnouncement').textContent)el('consultoriaPedidoAnnouncement').textContent='';if(pedido&&atual.ultimoPedidoAnunciado!==estado.pedido.id){atual.ultimoPedidoAnunciado=estado.pedido.id;const a=atual,p=estado.pedido,origem=G.identificar(p.de,estado[p.de]),tipo=p.tipo==='publica'?'conversa pública. Os ouvintes ouvirão vocês.':p.tipo==='substituicao'?'substituição. Você assumirá a transmissão pública.':'conversa privada.',live=el('consultoriaPedidoAnnouncement');live.textContent='';root.setTimeout(()=>{if(atual===a&&atual.estado.pedido?.id===p.id&&atual.estado.pedido.para===atual.papel)live.textContent=origem+' solicita '+tipo+' Abra '+tituloEquipe()+' e escolha Aceitar ou Cancelar.';},40);}el('consultoriaAceitar').hidden=!pedido;el('consultoriaRecusar').hidden=!pedido;
  const modeLabel={consultor_transmitindo:'O consultor está transmitindo sozinho ao público.',preparando_substituicao:'Preparando a substituição na transmissão pública.',retomando_conversa_publica:'O audiodescritor está retomando em conversa pública. A fala do consultor continua.',conversa_publica:'Conversa pública: os ouvintes estão ouvindo vocês.',preparando_publica:'Encerrando o canal reservado antes de abrir a conversa pública.',fechando_conversa_publica:'Encerrando a participação pública do consultor.',publico:'Transmissão pública ativa.',isolando_publico:'Interrompendo o áudio público.',privado:'Conversa privada ativa. O público não recebe esta conversa.',fechando_privado:'Encerrando a conversa privada.',interrompido:'Áudio público interrompido. Somente o audiodescritor pode retomar.'};
  el('consultoriaSubstituir').hidden=atual.papel!=='audiodescritor'||!['publico','privado','conversa_publica'].includes(estado.modo)||!estado.consultor;
  el('consultoriaRetomar').hidden=atual.papel!=='audiodescritor'||estado.modo!=='consultor_transmitindo';
  el('consultoriaAssumir').hidden=atual.papel!=='consultor'||!!estado.audiodescritor||!estado.permitirAssumirNaQueda||!['publico','privado','interrompido','conversa_publica'].includes(estado.modo);
  if(document.activeElement!==el('consultoriaAutorizarQueda'))el('consultoriaAutorizarQueda').checked=estado.permitirAssumirNaQueda!==false;
  texto('consultoriaModo',G.texto(pedido?'Pedido de conversa '+(estado.pedido.tipo==='substituicao'?'de substituição: você transmitirá '+(atual.genero==='feminino'?'sozinha':'sozinho')+' ao público.':estado.pedido.tipo==='publica'?'pública: os ouvintes ouvirão vocês.':'privada.')+' Aguardando sua resposta.':modeLabel[estado.modo]||'Verificando o áudio.',estado));
  if(document.activeElement!==el('consultoriaExigirAceitePublica'))el('consultoriaExigirAceitePublica').checked=estado.exigirAceitePublicaConsultor!==false;
  if(document.activeElement!==el('consultoriaExigirAceite'))el('consultoriaExigirAceite').checked=!!estado.exigirAceiteConsultor;
  if(document.activeElement!==el('blockMessagesEnabled'))el('blockMessagesEnabled').checked=!!estado[atual.papel]?.indisponivel;
  if(mudouEquipe)atual.aoEstado?.();
 }
 async function sincronizar(estado){if(!atual)return;const a=atual;const anterior=a.estado?.modo;contextoEstado(estado);
  if(!['publico','conversa_publica'].includes(estado.modo)&&a.papel==='audiodescritor'&&!a.publicoPausado){a.publicoPausado=true;await a.aoPausar?.();}
  if(estado.modo!=='privado')await a.privada.localParticipant.setMicrophoneEnabled(false);
  else if(!a.micFalhou){try{await a.privada.localParticipant.setMicrophoneEnabled(true,{deviceId:el('consultoriaMicrofone').value||undefined});}catch(e){a.micFalhou=true;status('Não foi possível ativar seu microfone privado. Verifique a permissão do navegador e use Ativar meu microfone.');}}
  el('consultoriaMicRetry').hidden=estado.modo!=='privado'||!a.micFalhou;
  if(a.papel==='consultor'){const transmitir=['conversa_publica','consultor_transmitindo','retomando_conversa_publica'].includes(estado.modo);if(!transmitir)await a.publica.localParticipant.setMicrophoneEnabled(false);else if(!a.micFalhou){try{await a.publica.localParticipant.setMicrophoneEnabled(!a.microfonePublicoMudo,{deviceId:el('consultoriaMicrofone').value||undefined});}catch{a.micFalhou=true;status('Não foi possível ativar seu microfone público. Verifique a permissão e use Ativar meu microfone.');}}}
  el('consultoriaMicRetry').hidden=!['privado','conversa_publica','consultor_transmitindo'].includes(estado.modo)||!a.micFalhou;
  if(['publico','conversa_publica'].includes(estado.modo)&&a.publicoPausado){a.publicoPausado=false;await a.aoRetomar?.();status('Transmissão pública retomada.');}
  if(anterior&&anterior!==estado.modo){a.tentativasEscuta=0;agendarEscuta();texto('consultoriaStatus','');const live=el('actionAnnouncement'),mensagem=el('consultoriaModo').textContent;if(live){live.textContent='';root.setTimeout(()=>{if(atual===a&&a.estado.modo===estado.modo)live.textContent=mensagem;},40);}}root.AudescObservarMicrofone?.();
 }
 async function atualizar(){if(!atual||atual.polling)return;const a=atual;a.polling=true;try{const j=await api('/consultoria/estado',{sala:a.sala});await sincronizar(j.estado);}catch(e){await a.privada.localParticipant.setMicrophoneEnabled(false).catch(()=>{});if([401,403].includes(e.status)){await parar();C.switchStep('step-form');C.setStatus('transmitterStatus',e.message);return;}status(e.message);}finally{a.polling=false;}}
 async function acao(acao,dados={}){if(!atual||atual.busy)return;atual.busy=true;try{const j=await api('/consultoria/acao',{sala:atual.sala,acao,...dados});await sincronizar(j.estado);}catch(e){status(e.message);await atualizar();}finally{if(atual){atual.busy=false;contextoEstado(atual.estado);}}}
 function falhaEscuta(a){if(!a||atual!==a)return;a.escutaBloqueada=true;if(a.estado)contextoEstado(a.estado);else{el('consultoriaRetomarAudio').hidden=false;el('consultoriaEscutaStatus').hidden=false;}if(!a.bloqueioEscutaAvisado){a.bloqueioEscutaAvisado=true;C.setStatus('consultoriaEscutaStatus','A escuta foi interrompida. Tentando recuperar; se necessário, use Retomar áudio.');}}
 const retomarEscuta=async(automatico=false)=>{if(!atual||atual.recuperandoEscuta)return;const a=atual;a.recuperandoEscuta=true;if(automatico)a.tentativasEscuta=(a.tentativasEscuta||0)+1;let repetir=false;try{await Promise.all([atual.publica.startAudio(),atual.privada.startAudio()]);if(atual!==a)return;const audios=Array.from(document.querySelectorAll('audio[data-consultoria-audio]'));if(!audios.length){if(!automatico)C.setStatus('consultoriaEscutaStatus','Aguardando áudio da sala.');return;}await Promise.all(audios.map(audio=>audio.play()));a.bloqueioEscutaAvisado=false;a.escutaBloqueada=false;a.tentativasEscuta=0;contextoEstado(a.estado);if(!automatico){C.setStatus('consultoriaEscutaStatus','Áudio retomado com sucesso.');status('Áudio retomado com sucesso.');}}catch{if(atual===a){falhaEscuta(a);repetir=automatico&&a.tentativasEscuta<3;}}finally{a.recuperandoEscuta=false;if(repetir&&atual===a)agendarEscuta();}};
 let retomadaEscutaTimer;
 function agendarEscuta(){clearTimeout(retomadaEscutaTimer);retomadaEscutaTimer=setTimeout(()=>{if(atual)retomarEscuta(true);},1200);}
 document.addEventListener('input',agendarEscuta);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)agendarEscuta();});
 root.addEventListener('focus',agendarEscuta);root.addEventListener('pageshow',agendarEscuta);
 function controles(){
  el('consultoriaSubstituir').onclick=()=>acao('solicitar',{tipo:'substituicao'});el('consultoriaAssumir').onclick=()=>acao('assumir_queda');el('consultoriaRetomar').onclick=()=>acao('retomar');
  el('consultoriaAutorizarQueda').onchange=()=>acao('autorizar_queda',{permitir:el('consultoriaAutorizarQueda').checked});
  el('consultoriaAbrir').onclick=()=>acao('solicitar',{tipo:'privada'});el('consultoriaPublica').onclick=()=>acao('solicitar',{tipo:'publica'});el('consultoriaEncerrar').onclick=()=>acao('encerrar');el('consultoriaRetomarSemConsultor').onclick=()=>acao('encerrar');
  el('consultoriaAceitar').onclick=()=>acao('responder',{pedidoId:atual.estado.pedido.id,aceitar:true});el('consultoriaRecusar').onclick=()=>acao('responder',{pedidoId:atual.estado.pedido.id,aceitar:false});
  el('consultoriaExigirAceitePublica').onchange=()=>acao('preferencia_publica',{exigir:el('consultoriaExigirAceitePublica').checked});
  el('consultoriaExigirAceite').onchange=()=>acao('preferencia',{exigir:el('consultoriaExigirAceite').checked});
  el('consultoriaVolume').oninput=()=>{for(const sala of [atual.publica,atual.privada])sala?.remoteParticipants.forEach(p=>p.audioTrackPublications.forEach(pub=>pub.track?.setVolume(Number(el('consultoriaVolume').value)/100)));};
  el('consultoriaEscutar').onclick=()=>retomarEscuta(false);el('consultoriaRetomarAudio').onclick=()=>retomarEscuta(false);
  el('consultoriaMicRetry').onclick=()=>{atual.micFalhou=false;sincronizar(atual.estado).catch(e=>status(e.message));};
  el('consultoriaMicrofone').onchange=async()=>{if(atual.estado.modo==='privado'){await atual.privada.localParticipant.setMicrophoneEnabled(false);atual.micFalhou=false;await sincronizar(atual.estado);}};
  el('consultoriaMicrofonePublico').onclick=async()=>{const a=atual;if(!a||a.papel!=='consultor'||!['conversa_publica','consultor_transmitindo','retomando_conversa_publica'].includes(a.estado.modo))return;const mudo=!a.microfonePublicoMudo;try{await a.publica.localParticipant.setMicrophoneEnabled(!mudo,{deviceId:el('consultoriaMicrofone').value||undefined});a.microfonePublicoMudo=mudo;contextoEstado(a.estado);C.setStatus('consultoriaEscutaStatus',mudo?'Microfone silenciado.':'Microfone ativado.');}catch{C.setStatus('consultoriaEscutaStatus','Não foi possível alterar o microfone. Verifique a permissão do navegador.');}};
  el('consultoriaSair').onclick=async()=>{const a=atual;if(!a)return;if(a.estado.modo==='consultor_transmitindo'){if(!await a.aoConfirmarEncerramento?.())return;try{await api('/consultoria/acao',{sala:a.sala,acao:'finalizar_evento'});await parar(false);C.switchStep('step-form');C.setStatus('transmitterStatus','Transmissão encerrada.');}catch(e){status(e.message);}return;}if(!await a.aoConfirmarSaida?.())return;await acao('sair');await parar(false);C.switchStep('step-form');};
  el('consultoriaTextoForm').onsubmit=async e=>{e.preventDefault();const text=el('consultoriaTexto').value.trim();if(!text||!atual)return;const outro=atual.papel==='consultor'?'audiodescritor':'consultor',destino=atual.estado[outro];if(!destino)return status('O destinatário não está conectado.');try{await atual.privada.localParticipant.publishData(C.encodePayload({type:'consultoria-texto',text}),{reliable:true,destinationIdentities:[destino.identity]});adicionarLog('Você',text);el('consultoriaTexto').value='';}catch(e){status('Não foi possível enviar a mensagem privada.');}};
 }
 async function iniciar(options){
  if(atual)await parar(false);
  const key='audesc-consultoria:'+options.sala+':'+options.papel;
  const j=await api('/consultoria/entrada',{sala:options.sala,nome:options.nome,genero:G.normalizar(options.genero),papel:options.papel,senha:options.senha,sessao:ler(key)},options.token);
  const LK=await C.carregarLiveKit(),privada=new LK.Room();
  atual={...options,sessao:j.sessao,conexao:j.conexao,sala:j.sala,privada,estado:null,busy:false,micFalhou:false,publicoPausado:false};guardar(key,j.sessao);el('consultoriaMensagens').replaceChildren();texto('consultoriaTitulo','Comunicação entre audiodescritor e consultor (0)');el('consultoriaPedidoAnnouncement').textContent='';
  try{
   if(options.papel==='consultor'){
    atual.publica=new LK.Room();anexarAudio(atual.publica);
    atual.publica.on('dataReceived',(data,p)=>{const m=C.decodePayload(data);if(!p&&['consultoria-ouvinte','consultoria-resposta'].includes(m?.type))options.aoMensagem(m.from,m.text);if(m?.type==='transmission-ended'&&p?.identity===atual?.estado?.audiodescritor?.publicIdentity){const aviso=G.texto('A transmissão foi encerrada pelo audiodescritor.',atual.estado);parar().then(()=>{C.switchStep('step-form');C.setStatus('transmitterStatus',aviso);}).catch(()=>{});}});
    await atual.publica.connect(C.livekitUrl,j.publicToken);
   }
   if(options.papel==='audiodescritor')anexarAudio(atual.publica);
   anexarAudio(privada);
   privada.on('dataReceived',(data,p)=>{const m=C.decodePayload(data),outro=atual?.papel==='consultor'?'audiodescritor':'consultor',dest=atual?.estado?.[outro];if(m?.type==='consultoria-texto'&&p?.identity===dest?.identity)adicionarLog(G.identificar(outro,dest),String(m.text||'').slice(0,4000));});
   await privada.connect(C.livekitUrl,j.privateToken);
   const vinculo=atual;
   for(const sala of [atual.publica,privada])sala.on('audioPlaybackStatusChanged',()=>{if(atual===vinculo){if(!sala.canPlaybackAudio)falhaEscuta(vinculo);agendarEscuta();}});
   for(const sala of [atual.publica,privada])sala.on('reconnected',()=>{if(atual===vinculo){vinculo.tentativasEscuta=0;agendarEscuta();}});
   for(const sala of [atual.publica,privada])sala.on('disconnected',()=>{if(atual===vinculo)parar().finally(()=>{C.switchStep('step-form');C.setStatus('transmitterStatus','Conexão da equipe encerrada. Entre novamente para retornar.');}).catch(()=>{});});
   controles();el('consultoriaRetomarAudio').hidden=options.papel!=='consultor';el('consultoriaEscutaStatus').hidden=options.papel!=='consultor';el('consultoriaConfig').hidden=false;el('consultoriaPreferencia').hidden=options.papel!=='consultor';el('consultoriaPreferenciaPublica').hidden=options.papel!=='consultor';el('consultoriaQueda').hidden=options.papel!=='audiodescritor';el('consultoriaSair').hidden=options.papel!=='consultor';
   for(const id of ['transmissionSettings','muteBtn','endBtn','requestADEvaluationBtn'])if(el(id))el(id).hidden=options.papel==='consultor';
   texto('blockMessagesEnabled-label','Indisponível para receber mensagens dos ouvintes');
   if(options.papel==='consultor'){el('transmissionTimeStatus').hidden=false;texto('muteStatus','Escuta da transmissão.');}
   const devices=await navigator.mediaDevices.enumerateDevices().catch(()=>[]);const select=el('consultoriaMicrofone');select.replaceChildren(new Option('Padrão do dispositivo',''));for(const d of devices.filter(x=>x.kind==='audioinput'))select.add(new Option(d.label||'Microfone '+(select.options.length),d.deviceId));
   await sincronizar(j.estado);atual.timer=setInterval(atualizar,3000);status(options.papel==='consultor'?G.rotulo('consultor',options.genero)+(options.genero==='feminino'?' conectada.':' conectado.'):'Canal da equipe conectado.');
   return {publica:atual.publica,sala:j.sala,evento:j.evento,estado:j.estado};
  }catch(e){await parar();throw e;}
 }
 async function parar(avisar=true){const a=atual;if(!a)return;atual=null;clearTimeout(retomadaEscutaTimer);clearInterval(a.timer);a.aoSair?.();el('consultoriaPedidoAnnouncement').textContent='';if(avisar)await fetch(API()+'/consultoria/acao',{method:'POST',headers:{'Content-Type':'application/json','x-consultoria-sessao':a.sessao,'x-consultoria-conexao':a.conexao},body:JSON.stringify({sala:a.sala,acao:'sair'}),keepalive:true}).catch(()=>{});await a.privada.localParticipant.setMicrophoneEnabled(false).catch(()=>{});await a.privada.disconnect();await a.publica?.disconnect();el('consultoriaPanel').hidden=true;el('consultoriaRetomarSemConsultor').hidden=true;el('consultoriaConfig').hidden=true;el('consultoriaRetomarAudio').hidden=true;el('consultoriaMicrofonePublico').hidden=true;el('consultoriaSair').hidden=true;el('consultoriaEscutaStatus').hidden=true;}
 root.addEventListener('pagehide',()=>{if(atual)fetch(API()+'/consultoria/acao',{method:'POST',headers:{'Content-Type':'application/json','x-consultoria-sessao':atual.sessao,'x-consultoria-conexao':atual.conexao},body:JSON.stringify({sala:atual.sala,acao:'sair'}),keepalive:true}).catch(()=>{});});
 root.AudescConsultoria={contextoMicrofone(){
  const a=atual;if(!a)return undefined;const modo=a.estado?.modo,privado=modo==='privado',publico=a.papel==='consultor'&&['conversa_publica','consultor_transmitindo','retomando_conversa_publica'].includes(modo);
  if(a.papel==='audiodescritor'&&['publico','conversa_publica'].includes(modo))return undefined;
  if(!privado&&!publico)return null;
  const sala=privado?a.privada:a.publica,track=[...(sala.localParticipant.audioTrackPublications?.values()||[])].find(p=>p.track?.kind==='audio')?.track;
  if(!track||typeof track.restartTrack!=='function')return null;
  const mudo=!!track.isMuted||(!privado&&!!a.microfonePublicoMudo);
  return {key:track,modo,mudo,track:track.mediaStreamTrack,recuperar:async valida=>{
    const escolhido=el('consultoriaMicrofone').value,devices=await navigator.mediaDevices.enumerateDevices();if(!valida())return false;
    const disponivel=devices.some(d=>d.kind==='audioinput'&&d.deviceId===escolhido);const deviceId=disponivel?escolhido:'default';if(!disponivel)el('consultoriaMicrofone').value='';
    await track.restartTrack({deviceId});if(!valida()){await track.mute();return false;}if(mudo)await track.mute();return true;
  }};
 },iniciar,parar,ativo:()=>!!atual,modo:()=>atual?.estado?.modo,
  finalizarEvento:async()=>{await acao('finalizar_evento');await parar(false);},
  ehEquipe:id=>id.startsWith('audesc-consultor-')||['consultor','audiodescritor'].some(p=>atual?.estado?.[p]?.publicIdentity===id),
  disponibilidade:indisponivel=>acao('disponibilidade',{indisponivel}),
  async enviarOuvintes(payload,selecionados){await api('/consultoria/ouvintes',{sala:atual.sala,texto:payload.text,modo:selecionados?.length?'selecionados':'todos',selecionados:selecionados||[]});}
 };
})(window);
