const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function fixture() {
  const elements=new Map(),timers=new Map(),sockets=[],published=[],unpublished=[],requests=[],captured=[],processors=[];let tid=0;
  function element(id){if(!elements.has(id))elements.set(id,{checked:false,disabled:false,hidden:false,value:'original',textContent:'',handlers:{},classList:{add(){},remove(){}},addEventListener(n,f){this.handlers[n]=f},querySelectorAll(){return [{value:'es'},{value:'en'},{value:'fr'}]},replaceChildren(...items){this.options=items;this.value=items[0].value},pause(){},play:async()=>{},removeAttribute(){}});return elements.get(id);}
  const signal={kind:'audio',stop(){this.stopped=true}};
  class AC {constructor(){this.sampleRate=48000;this.currentTime=0}async resume(){} async close(){this.closed=true} createMediaStreamDestination(){return {stream:{getAudioTracks:()=>[signal]}}}createMediaStreamSource(stream){captured.push(stream);return {connect(){},disconnect(){}}} createScriptProcessor(){const p={connect(){},disconnect(){}};processors.push(p);return p} createBuffer(channels,n,rate){const samples=new Float32Array(n);return {getChannelData:()=>samples,duration:n/rate}}createBufferSource(){return {connect(){},start(){},stop(){},disconnect(){}}} createGain(){return {gain:{},connect(){},disconnect(){}}}}
  class WS{constructor(url){this.url=url;this.readyState=1;this.bufferedAmount=0;sockets.push(this)}send(data){(this.sent||=[]).push(JSON.parse(data))}close(){this.readyState=3;this.onclose?.()}}
  const listeners=new Map(), room={remoteParticipants:new Map(),on(n,f){if(!listeners.has(n))listeners.set(n,[]);listeners.get(n).push(f)},localParticipant:{publishData:async()=>{},publishTrack:async(t,o)=>published.push({t,o}),unpublishTrack:async t=>unpublished.push(t)}};
  const ctx={window:{addEventListener(){},AudescLiveCommon:{encodePayload:x=>x,decodePayload:x=>x},AudioContext:AC},document:{addEventListener(){},getElementById:element},WebSocket:WS,
    setTimeout:(f,ms)=>{timers.set(++tid,{f,ms});return tid},clearTimeout:id=>timers.delete(id),Date,Map,Set,ArrayBuffer,DataView,Uint8Array,MediaStream:class{constructor(tracks){this.tracks=tracks}getAudioTracks(){return this.tracks}},Option:class{constructor(text,value){this.text=text;this.value=value}},
    fetch:async(url,opts)=>{requests.push({url,opts});if(!opts)return {json:async()=>({disponivel:true})};return {ok:true,json:async()=>({token:'auth_tokens/test',reserva:'test',setup:{},expira_em:new Date(Date.now()+900000).toISOString()})};},btoa:x=>Buffer.from(x,'binary').toString('base64'),atob:x=>Buffer.from(x,'base64').toString('binary')};
  vm.createContext(ctx);vm.runInContext(fs.readFileSync(fs.existsSync('live/traducao-piloto.js')?'live/traducao-piloto.js':'traducao-piloto.js','utf8'),ctx);
  return {track:id=>{const t={kind:"audio",mediaStreamTrack:{id},attach:a=>{a.srcObject=new ctx.MediaStream([t.mediaStreamTrack]);return a;},detach:a=>{a.srcObject=null;return [a];}};return t;},ctx,element,room,sockets,published,unpublished,requests,timers,captured,processors,emit:(n,...a)=>{for(const f of listeners.get(n)||[])f(...a)}};
}
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(setImmediate)};
test('trilha nativa usada pelo transmissor real também inicia tradução',async()=>{
 const f=fixture(),native={kind:'audio',enabled:true,readyState:'live'};
 const pilot=f.ctx.window.AudescTranslationPilot.transmitter(()=>({roomCode:'sala',eventPassword:'test',localTrack:native}));pilot.bind(f.room);
 f.element('translationPilotEnabled').checked=true;f.element('translationPilotEnabled').handlers.change();
 const p={identity:'one'};f.room.remoteParticipants.set(p.identity,p);f.emit('dataReceived',{type:'translation-demand',language:'es'},p);
 await flush();assert.equal(f.sockets.length,1);assert.equal(f.published.length,1);
 await f.sockets[0].onmessage({data:JSON.stringify({setupComplete:{}})});
 assert.equal(f.captured[0].tracks[0],native);
 f.processors[0].onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(4800).fill(0.5)}});
 const audio=f.sockets[0].sent.find(m=>m.realtimeInput);assert(audio);assert.equal(Buffer.from(audio.realtimeInput.audio.data,'base64').length,3200);
 assert.equal(audio.realtimeInput.audio.mimeType,'audio/pcm;rate=16000');
 await f.sockets[0].onmessage({data:JSON.stringify({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:Buffer.alloc(4800).toString('base64')}}]}}})});
 pilot.stop();
});
test('transmissor inicia só sob demanda e compartilha canal por idioma',async()=>{
 const f=fixture(),get=()=>({roomCode:'sala',eventPassword:'test',localTrack:{mediaStreamTrack:{},isMuted:false}});
 const pilot=f.ctx.window.AudescTranslationPilot.transmitter(get);pilot.bind(f.room);await flush();
 assert.equal(f.requests.filter(x=>x.opts).length,0);
 const enable=f.element('translationPilotEnabled');enable.checked=true;enable.handlers.change();await flush();assert.equal(f.sockets.length,0);
 for(const id of ['one','two']){const p={identity:id};f.room.remoteParticipants.set(id,p);f.emit('dataReceived',{type:'translation-demand',language:'es'},p)}
 await flush();assert.equal(f.sockets.length,1);assert.equal(f.published.length,1);assert.equal(f.published[0].o.name,'audesc-translation-es');
 pilot.stop();await flush();assert.equal(f.sockets[0].readyState,3);assert.equal(f.unpublished.length,1);assert.equal(enable.checked,false);
});
test('saída do último ouvinte encerra somente depois do intervalo ocioso',async()=>{
 const f=fixture(),pilot=f.ctx.window.AudescTranslationPilot.transmitter(()=>({roomCode:'sala',eventPassword:'test',localTrack:{mediaStreamTrack:{}}}));pilot.bind(f.room);
 f.element('translationPilotEnabled').checked=true;f.element('translationPilotEnabled').handlers.change();const p={identity:'one'};f.room.remoteParticipants.set(p.identity,p);
 f.emit('dataReceived',{type:'translation-demand',language:'en'},p);await flush();f.emit('participantDisconnected',p);
 assert.equal(f.sockets[0].readyState,1);for(const t of [...f.timers.values()])if(t.ms===10000)t.f();assert.equal(f.sockets[0].readyState,3);pilot.stop();
});
test('receptor nunca mistura original e tradução, ignora opções forjadas e retorna ao original na falha',async()=>{
 const f=fixture(),pilot=f.ctx.window.AudescTranslationPilot.receiver(()=>({room:f.room}));pilot.bind(f.room);
 const original=f.track('original'),translated=f.track('es'),p={identity:'transmitter',permissions:{canPublish:true}};f.room.remoteParticipants.set(p.identity,p);
 pilot.accept(original,{trackName:'microphone'},p);pilot.accept(translated,{trackName:'audesc-translation-es'},p);
 assert.equal(f.element('remoteAudio').srcObject.tracks[0].id,'original');
 f.emit('dataReceived',{type:'translation-options',languages:['es']},{identity:'fake',permissions:{canPublish:false}});assert.equal(f.element('translationReceiverPanel').hidden,true);
 f.emit('dataReceived',{type:'translation-options',languages:['es','en','fr']},p);
 const select=f.element('translationLanguage');select.value='es';select.handlers.change();assert.equal(f.element('remoteAudio').srcObject.tracks[0].id,'original');
 f.emit('dataReceived',{type:'translation-audio-ready',language:'es'},p);assert.equal(f.element('remoteAudio').srcObject.tracks.length,1);assert.equal(f.element('remoteAudio').srcObject.tracks[0].id,'es');
 f.emit('dataReceived',{type:'translation-stopped',language:'es',reason:'Erro simulado'},p);assert.equal(select.value,'original');assert.equal(f.element('remoteAudio').srcObject.tracks[0].id,'original');
 pilot.stop();assert.equal(f.element('remoteAudio').srcObject,null);assert.equal(f.element('translationReceiverPanel').hidden,true);
});
test('ausência de áudio traduzido restaura seleção original com aviso após 30 segundos',()=>{
 const f=fixture(),pilot=f.ctx.window.AudescTranslationPilot.receiver(()=>({room:f.room}));pilot.bind(f.room);
 const p={identity:'tx',permissions:{canPublish:true}};f.room.remoteParticipants.set(p.identity,p);
 pilot.accept(f.track('original'),{trackName:'microphone'},p);
 f.emit('dataReceived',{type:'translation-options',languages:['en']},p);
 const select=f.element('translationLanguage');select.value='en';select.handlers.change();
 assert.equal(f.element('remoteAudio').srcObject.tracks[0].id,'original');
 const timeout=[...f.timers.values()].find(t=>t.ms===30000);assert(timeout);timeout.f();
 assert.equal(select.value,'original');assert.match(f.element('translationReceiverStatus').textContent,/30 segundos/);pilot.stop();
});
