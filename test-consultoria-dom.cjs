'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
test('consultor recebe cópia pública da comunicação do audiodescritor em Mensagens recebidas',async()=>{
 const t=tela('consultor');await t.iniciar();const sala=t.rooms.find(r=>r.token==='publica'),payload=new TextEncoder().encode(JSON.stringify({type:'consultoria-resposta',from:'Audiodescritora: Ana',text:'Estamos ajustando o áudio.'}));
 sala.handlers.dataReceived(payload,undefined);assert.deepEqual(t.calls.filter(x=>x.instantanea).map(x=>x.instantanea),[{from:'Audiodescritora: Ana',text:'Estamos ajustando o áudio.'}]);
 sala.handlers.dataReceived(payload,{identity:'ouvinte'});assert.equal(t.calls.filter(x=>x.instantanea).length,1);
});
function tela(papel,modo='publico',co=true,generos={}){
 const html=fs.readFileSync(__dirname+'/live/transmitir.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
 const {document}=parseHTML(html),window={},calls=[],rooms=[],timers=[];
 let focused=null;Object.defineProperty(document,'activeElement',{get:()=>focused});
 for(const tag of ['input','textarea','button','select']){const proto=Object.getPrototypeOf(document.createElement(tag));proto.focus=function(){focused=this;};}
 const sp=Object.getPrototypeOf(document.createElement('select'));sp.add=function(o){this.appendChild(o);};
 const estado={modo,versao:1,permitirAssumirNaQueda:true,exigirAceiteConsultor:false,pedido:null,audiodescritor:{nome:'Titular fictício',identity:'priv-tx',publicIdentity:'pub-tx'},consultor:co?{nome:'Pessoa <img src=x>',identity:'priv-co',publicIdentity:'audesc-consultor-ficticio'}:null};
 for(const p of ['consultor','audiodescritor'])if(estado[p])estado[p].genero=generos[p]||'masculino';
 class Room{constructor(){rooms.push(this);this.handlers={};this.remoteParticipants=new Map();this.localParticipant={setMicrophoneEnabled:async enabled=>calls.push({token:this.token,mic:enabled}),publishData:async(data,opts)=>calls.push({message:new TextDecoder().decode(data),opts})};}on(k,fn){this.handlers[k]=fn;return this;}async connect(url,token){this.token=token;}async startAudio(){calls.push({escuta:this.token});}async disconnect(){}}
 const storage=new Map();const store={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const fetch=async(url,options)=>{const b=JSON.parse(options?.body||'{}');calls.push({url,body:b});if(url.endsWith('/consultoria/entrada'))return {ok:true,json:async()=>({sessao:'a'.repeat(64),sala:'sala-ficticia',evento:'Evento fictício',privateToken:'privada',publicToken:'publica',estado:structuredClone(estado)})};
  if(b.acao==='solicitar')estado.pedido={id:'pedido',tipo:b.tipo,de:papel,para:papel==='consultor'?'audiodescritor':'consultor'};
  if(b.acao==='retomar'){estado.modo='conversa_publica';estado.pedido=null;}
  if(b.acao==='encerrar')estado.modo='publico';
  return {ok:true,json:async()=>({estado:structuredClone(estado)})};};
 window.AudescGenero=require('./live/genero-equipe.js');window.AUDESC_CONFIG={tokenEndpoint:'https://api-ficticia.invalid/token',livekitUrl:'wss://midia-ficticia.invalid'};window.LivekitClient={Room};window.setTimeout=fn=>{fn();return 1;};window.addEventListener=()=>{};
 const ctx={window,document,fetch,navigator:{mediaDevices:{enumerateDevices:async()=>[]}},sessionStorage:store,localStorage:store,TextEncoder,TextDecoder,URL,console,clearTimeout:()=>{},setTimeout:window.setTimeout,setInterval:fn=>{timers.push(fn);return timers.length;},clearInterval:()=>{},Option:function(text,value){const o=document.createElement('option');o.textContent=text;o.value=value;return o;}};
 vm.createContext(ctx);for(const file of ['common.js','consultoria.js'])vm.runInContext(fs.readFileSync(__dirname+'/live/'+file,'utf8'),ctx);
 const publico=new Room();let retomadas=0,pausas=0,confirmar=false;
 const iniciar=()=>window.AudescConsultoria.iniciar({sala:'sala-ficticia',papel,genero:generos[papel]||'masculino',nome:'Pessoa fictícia',senha:'CABC23',token:'ficticio',...(papel==='audiodescritor'?{publica:publico}:{}),aoMensagem:(from,text)=>calls.push({instantanea:{from,text}}),aoConfirmarEncerramento:async()=>confirmar,aoConfirmarSaida:async()=>confirmar,aoAnunciarMensagem:(from,text)=>{if(document.getElementById('announceReceivedMessages').checked)calls.push({anuncio:from+': '+text});},aoPausar:async()=>pausas++,aoRetomar:async()=>retomadas++});
 return {api:window.AudescConsultoria,C:window.AudescLiveCommon,iniciar,confirmar:v=>confirmar=v,el:id=>document.getElementById(id),document,estado,calls,timers,rooms,get retomadas(){return retomadas;},get pausas(){return pausas;}};
}
test('painel do consultor: controles próprios, cópia de links, nome seguro e texto reservado',async()=>{
 const t=tela('consultor');await t.iniciar();
 for(const id of ['transmissionSettings','muteBtn','endBtn','requestADEvaluationBtn'])assert.equal(t.el(id).hidden,true,id);
 assert.equal(t.el('consultoriaPreferencia').hidden,false);assert.equal(t.el('consultoriaExigirAceite').checked,false);
 assert.equal(t.el('consultoriaQueda').hidden,true);assert.ok(t.el('copyCodeBtn'));assert.ok(t.el('copyLinkBtn'));
 assert.match(t.el('consultorBadge').textContent,/^Consultor: Pessoa <img/);assert.equal(t.el('consultorBadge').querySelector('img'),null);
 await t.el('consultoriaAbrir').onclick();assert.equal(t.calls.filter(x=>x.mic===true).length,0);
 t.el('consultoriaTexto').value='Mensagem privada';await t.el('consultoriaTextoForm').onsubmit({preventDefault(){}});
 assert.equal(t.calls.find(x=>x.message).opts.destinationIdentities.join(','),'priv-tx');
});
test('modo privado não ativa microfone público e atualização não desloca foco',async()=>{
 const t=tela('consultor');await t.iniciar();t.el('consultoriaTexto').focus();t.estado.modo='privado';await t.timers[0]();
 assert.equal(t.calls.some(x=>x.token==='privada'&&x.mic===true),true);
 assert.equal(t.calls.some(x=>x.token==='publica'&&x.mic===true),false);
 assert.equal(t.document.activeElement.id,'consultoriaTexto');
});
test('titular retorna em conversa pública sem aceite e depois encerra explicitamente',async()=>{
 const t=tela('audiodescritor','consultor_transmitindo');await t.iniciar();assert.equal(t.el('consultoriaRetomar').hidden,false);assert.equal(t.pausas,1);
 await t.el('consultoriaRetomar').onclick();assert.equal(t.estado.modo,'conversa_publica');assert.equal(t.retomadas,1);assert.equal(t.el('consultoriaAceitar').hidden,true);
 await t.el('consultoriaEncerrar').onclick();assert.equal(t.estado.modo,'publico');
});
test('sem consultor não há rótulo nem campo vazio; autorização de queda é única e marcada',async()=>{
 const t=tela('audiodescritor','publico',false);await t.iniciar();assert.equal(t.el('consultorBadge').hidden,true);assert.equal(t.el('consultorBadge').textContent,'');assert.equal(t.el('consultoriaAutorizarQueda').checked,true);
});

test('Retomar áudio fica junto aos controles principais do consultor e não abre microfone',async()=>{
 const t=tela('consultor');await t.iniciar();const audio=t.document.createElement('audio');audio.dataset.consultoriaAudio='true';audio.play=async()=>{};t.document.body.appendChild(audio);const button=t.el('consultoriaRetomarAudio');assert.equal(button.hidden,false);assert.equal(button.parentElement,t.el('muteBtn').parentElement);const antes=t.calls.length;await button.onclick();const novas=t.calls.slice(antes);assert.deepEqual(novas.filter(x=>x.escuta).map(x=>x.escuta).sort(),['privada','publica']);assert.equal(novas.some(x=>'mic' in x),false);assert.match(t.el('consultoriaEscutaStatus').textContent,/sucesso/);const tx=tela('audiodescritor');await tx.iniciar();assert.equal(tx.el('consultoriaRetomarAudio').hidden,true);
});

test('texto privado recebido usa anúncio compartilhado nos dois perfis, sem mover foco e mesmo recolhido',async()=>{
 for(const papel of ['consultor','audiodescritor']){const t=tela(papel);await t.iniciar();t.el('announceReceivedMessages').checked=true;t.el('consultoriaPanel').open=false;t.el('consultoriaTexto').focus();const sala=t.rooms.find(r=>r.token==='privada'),peer=papel==='consultor'?'priv-tx':'priv-co',data=new TextEncoder().encode(JSON.stringify({type:'consultoria-texto',text:'Mensagem de teste'}));sala.handlers.dataReceived(data,{identity:peer});sala.handlers.dataReceived(data,{identity:peer});assert.equal(t.calls.filter(x=>x.anuncio).length,2);assert.equal(t.document.activeElement.id,'consultoriaTexto');t.el('announceReceivedMessages').checked=false;sala.handlers.dataReceived(data,{identity:peer});assert.equal(t.calls.filter(x=>x.anuncio).length,2);assert.ok(!t.el('muteStatus').textContent.includes('só será usado'));}
});

test('painel segue presença do consultor; sua saída não retoma o público e mantém retomada manual disponível',async()=>{
 const t=tela('audiodescritor','publico',false);await t.iniciar();assert.equal(t.el('consultoriaPanel').hidden,true);t.estado.consultor={nome:'Consultor fictício',identity:'priv-co',publicIdentity:'pub-co'};await t.timers[0]();assert.equal(t.el('consultoriaPanel').hidden,false);t.estado.consultor=null;t.estado.modo='interrompido';await t.timers[0]();assert.equal(t.el('consultoriaPanel').hidden,true);assert.equal(t.retomadas,0);assert.equal(t.el('consultoriaRetomarSemConsultor').hidden,false);await t.el('consultoriaRetomarSemConsultor').onclick();assert.equal(t.estado.modo,'publico');assert.equal(t.el('consultoriaRetomarSemConsultor').hidden,true);
});

test('consultor troca escuta por microfone ao transmitir e conserva silêncio nas atualizações',async()=>{
 const t=tela('consultor');await t.iniciar();assert.equal(t.el('consultoriaSair').hidden,false);assert.equal(t.el('consultoriaSair').parentElement,t.el('consultoriaRetomarAudio').parentElement);assert.equal(t.el('consultoriaMicrofonePublico').hidden,true);t.estado.modo='consultor_transmitindo';await t.timers[0]();assert.equal(t.el('consultoriaRetomarAudio').hidden,true);assert.equal(t.el('consultoriaMicrofonePublico').hidden,false);await t.el('consultoriaMicrofonePublico').onclick();assert.equal(t.el('consultoriaMicrofonePublico').textContent,'Ativar microfone');const antes=t.calls.length;await t.timers[0]();assert.equal(t.calls.slice(antes).some(x=>x.token==='publica'&&x.mic===true),false);await t.el('consultoriaMicrofonePublico').onclick();assert.equal(t.calls.findLast(x=>x.token==='publica').mic,true);t.estado.modo='publico';await t.timers[0]();assert.equal(t.el('consultoriaRetomarAudio').hidden,false);assert.equal(t.el('consultoriaMicrofonePublico').hidden,true);
});

test('consultor só oferece encerramento quando responsável e exige confirmação',async()=>{
 const t=tela('consultor');await t.iniciar();assert.equal(t.el('consultoriaSair').textContent,'Sair da sala');t.estado.modo='consultor_transmitindo';await t.timers[0]();assert.equal(t.el('consultoriaSair').textContent,'Encerrar transmissão');await t.el('consultoriaSair').onclick();assert.equal(t.calls.some(x=>x.body?.acao==='finalizar_evento'),false);t.confirmar(true);await t.el('consultoriaSair').onclick();assert.equal(t.calls.filter(x=>x.body?.acao==='finalizar_evento').length,1);assert.equal(t.calls.some(x=>x.body?.acao==='sair'),false);
});

test('contador da equipe conta recebidas e ignora mensagens próprias',async()=>{
 const t=tela('consultor');await t.iniciar();assert.match(t.el('consultoriaTitulo').textContent,/\(0\)$/);const sala=t.rooms.find(r=>r.token==='privada'),d=new TextEncoder().encode(JSON.stringify({type:'consultoria-texto',text:'Recebida'}));sala.handlers.dataReceived(d,{identity:'priv-tx'});assert.match(t.el('consultoriaTitulo').textContent,/\(1\)$/);t.el('consultoriaTexto').value='Minha resposta';await t.el('consultoriaTextoForm').onsubmit({preventDefault(){}});assert.match(t.el('consultoriaTitulo').textContent,/\(1\)$/);sala.handlers.dataReceived(d,{identity:'priv-tx'});await t.timers[0]();assert.match(t.el('consultoriaTitulo').textContent,/\(2\)$/);
});
test('pedido recebido anuncia tipo e remetente uma vez mesmo recolhido, sem mudar foco',async()=>{
 for(const papel of ['consultor','audiodescritor']){const t=tela(papel);await t.iniciar();t.el('consultoriaPanel').open=false;t.el('consultoriaTexto').focus();t.el('announceReceivedMessages').checked=false;t.estado.pedido={id:'pedido-publico',de:papel==='consultor'?'audiodescritor':'consultor',para:papel,tipo:'publica'};await t.timers[0]();const live=t.el('consultoriaPedidoAnnouncement');assert.match(live.textContent,/solicita conversa pública/);assert.match(live.textContent,/Aceitar ou Cancelar/);assert.equal(t.document.activeElement.id,'consultoriaTexto');const no=live.firstChild;await t.timers[0]();assert.equal(live.firstChild,no);t.estado.pedido=null;await t.timers[0]();assert.equal(live.textContent,'');}
});
test('cancelar saída conserva conexão; confirmar executa saída',async()=>{
 const t=tela('consultor');await t.iniciar();await t.el('consultoriaSair').onclick();assert.equal(t.calls.some(x=>x.body?.acao==='sair'),false);assert.equal(t.el('consultoriaSair').hidden,false);t.confirmar(true);await t.el('consultoriaSair').onclick();assert.equal(t.calls.filter(x=>x.body?.acao==='sair').length,1);assert.equal(t.el('consultoriaSair').hidden,true);
});
test('temporizador do consultor é visível e conserva nó sem região de anúncio',async()=>{
 const t=tela('consultor');await t.iniciar();const timer=t.el('transmissionTimeStatus');assert.equal(timer.hidden,false);assert.equal(timer.getAttribute('aria-live'),'off');assert.equal(timer.parentElement.nextElementSibling.id,'participantsDetails');t.C.setPassiveStatus('transmissionTimeStatus','Tempo restante: 2 minutos.');const no=timer.firstChild;t.C.setPassiveStatus('transmissionTimeStatus','Tempo restante: 1 minuto.');assert.equal(timer.firstChild,no);assert.equal(timer.getAttribute('aria-live'),'off');assert.equal(timer.hasAttribute('role'),false);
});

test('recuperação do consultor só reinicia microfone do canal atual e conserva silêncio',async()=>{const t=tela('consultor');await t.iniciar();assert.equal(t.api.contextoMicrofone(),null);t.estado.modo='consultor_transmitindo';await t.timers[0]();const sala=t.rooms.find(x=>x.token==='publica');let restart=0,mute=0;const track={kind:'audio',isMuted:true,mediaStreamTrack:{},restartTrack:async()=>restart++,mute:async()=>mute++};sala.localParticipant.audioTrackPublications=new Map([['microfone',{track}]]);Object.defineProperty(t.el('consultoriaMicrofone'),'value',{value:'',writable:true});const c=t.api.contextoMicrofone();assert.equal(c.mudo,true);assert.equal(await c.recuperar(()=>true),true);assert.equal(restart,1);assert.equal(mute,1);t.estado.modo='publico';await t.timers[0]();assert.equal(t.api.contextoMicrofone(),null);});

test('texto no painel permite recuperar escuta sem abrir microfone nem anunciar sucesso automático',async()=>{const t=tela('consultor');await t.iniciar();t.el('consultoriaEscutaStatus').textContent='';const antes=t.calls.length;t.document.dispatchEvent(new t.document.defaultView.Event('input'));await new Promise(setImmediate);const novas=t.calls.slice(antes);assert.equal(novas.filter(x=>x.escuta).length,2);assert.equal(novas.some(x=>x.mic===true),false);assert.equal(t.el('consultoriaEscutaStatus').textContent,'');});

test('transferência mantém aviso visual único e anuncia mudança sem linha repetida',async()=>{const t=tela('audiodescritor');await t.iniciar();t.estado.modo='consultor_transmitindo';await t.timers[0]();const aviso='O consultor está transmitindo sozinho ao público.';assert.equal(t.el('consultoriaModo').textContent,aviso);assert.equal(t.el('consultoriaStatus').textContent,'');assert.equal(t.el('actionAnnouncement').textContent,aviso);});
test('audiodescritor recebe Retomar áudio quando reprodução falha e botão não abre microfone',async()=>{const t=tela('audiodescritor');await t.iniciar();const publica=t.rooms[0];const audio=t.document.createElement('audio');audio.dataset.consultoriaAudio='true';audio.play=async()=>{};t.document.body.appendChild(audio);let tentativas=0;publica.startAudio=async()=>{tentativas++;throw Error('NotAllowedError');};t.estado.modo='consultor_transmitindo';await t.timers[0]();await new Promise(setImmediate);assert.equal(t.el('consultoriaRetomarAudio').hidden,false);assert.equal(tentativas,3);publica.startAudio=async()=>{};const antes=t.calls.length;await t.el('consultoriaRetomarAudio').onclick();assert.equal(t.el('consultoriaRetomarAudio').hidden,true);assert.equal(t.calls.slice(antes).some(x=>x.mic===true),false);});
test('preferência pública aparece marcada para consultor e separada da privada',async()=>{const t=tela('consultor');await t.iniciar();assert.equal(t.el('consultoriaPreferenciaPublica').hidden,false);assert.equal(t.el('consultoriaExigirAceitePublica').checked,true);assert.equal(t.el('consultoriaExigirAceite').checked,false);t.el('consultoriaExigirAceitePublica').checked=false;await t.el('consultoriaExigirAceitePublica').onchange();assert.equal(t.calls.some(x=>x.body?.acao==='preferencia_publica'&&x.body.exigir===false),true);});

for(const generoAD of ['masculino','feminino'])for(const generoCO of ['masculino','feminino'])test('gêneros independentes em rótulos, mensagens, pedidos e anúncios: '+generoAD+'/'+generoCO,async()=>{
 const t=tela('consultor','publico',true,{audiodescritor:generoAD,consultor:generoCO});await t.iniciar();const ad=generoAD==='feminino'?'Audiodescritora':'Audiodescritor',co=generoCO==='feminino'?'Consultora':'Consultor';
 assert.equal(t.el('transmitterBadge').textContent,ad+': Titular fictício');assert.ok(t.el('consultorBadge').textContent.startsWith(co+': '));assert.equal(t.calls.find(x=>x.url?.endsWith('/consultoria/entrada')).body.genero,generoCO);
 t.el('announceReceivedMessages').checked=true;const sala=t.rooms.find(r=>r.token==='privada');sala.handlers.dataReceived(new TextEncoder().encode(JSON.stringify({type:'consultoria-texto',text:'Mensagem preservada'})),{identity:'priv-tx'});assert.equal(t.calls.find(x=>x.anuncio).anuncio,ad+': Titular fictício: Mensagem preservada');
 t.estado.pedido={id:'convite-genero',de:'audiodescritor',para:'consultor',tipo:'publica'};await t.timers[0]();assert.ok(t.el('consultoriaPedidoAnnouncement').textContent.startsWith(ad+': Titular fictício solicita'));
 t.estado.pedido=null;t.estado.modo='consultor_transmitindo';await t.timers[0]();assert.equal(t.el('consultoriaModo').textContent,generoCO==='feminino'?'A consultora está transmitindo sozinha ao público.':'O consultor está transmitindo sozinho ao público.');
});

