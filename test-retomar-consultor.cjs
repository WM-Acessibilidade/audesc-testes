'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const html=fs.readFileSync(__dirname+'/live/transmitir.html','utf8');
const persist=html.slice(html.indexOf('  function persist()'),html.indexOf('  function ehMonitorAdministrativo('));
const setup=html.slice(html.indexOf('  async function setupRoomConnection('),html.indexOf("  document.getElementById('startBtn').addEventListener"));
const resume=html.slice(html.indexOf("  document.getElementById('resumeLastRoomBtn').addEventListener"),html.indexOf("  document.getElementById('copyCodeBtn').addEventListener"));
function pagina(storage){
 const {document}=parseHTML(html),handlers={};document.getElementById('resumeLastRoomBtn').addEventListener=(name,fn)=>handlers[name]=fn;
 let opcoes,monitoramentos=0;const C={saveState:(k,v)=>storage.set(k,JSON.parse(JSON.stringify(v))),loadState:k=>storage.get(k),clearState:k=>storage.delete(k),readValue:id=>document.getElementById(id).value||'',writeValue:(id,v)=>document.getElementById(id).value=v,setText:(id,v)=>document.getElementById(id).textContent=v,switchStep:id=>{document.querySelectorAll('.screen-step').forEach(n=>n.classList.remove('active'));document.getElementById(id).classList.add('active');},setStatus(){},montarLinkReceptor:r=>'https://testes.audesc.com/live/receber.html?sala='+r};
 const ctx={document,C,EVENTS_API_URL:'https://teste.invalid',fetch:async()=>({ok:true,json:async()=>({papel:'consultor'})}),AudescConsultoria:{iniciar:async opts=>{opcoes=opts;return {publica:{on(){}},sala:'audesc2CJN',evento:'Evento fictício'};}},roomCode:'audesc2cjn',eventName:'Evento fictício',transmitterName:'Consultor fictício',eventPassword:'CABC23',activeSession:false,room:null,iniciarMonitoramentoJanelaTransmissao:async()=>{monitoramentos++;},pararMonitoramentoJanelaTransmissao(){},addMessage(){},updateReceiverList(){},playMessageBeep(){},playTeamMessageBeep(){},anunciarMensagemRecebida(){},confirmarAcao(){}};
 vm.createContext(ctx);vm.runInContext(persist+setup+resume,ctx);return {ctx,handlers,get monitoramentos(){return monitoramentos;},get opcoes(){return opcoes;}};
}
test('entrada do consultor salva última sala; saída preserva dados e retomada os recupera após nova página',async()=>{
 const storage=new Map(),p=pagina(storage);await p.ctx.setupRoomConnection(false);const last=storage.get('last-transmitter-room');assert.equal(last.roomCode,'audesc2CJN');assert.equal(last.eventPassword,'CABC23');p.opcoes.aoSair();assert.equal(storage.has('transmitter'),false);assert.deepEqual(storage.get('last-transmitter-room'),last);
 const nova=pagina(storage);nova.ctx.roomCode='';nova.ctx.eventPassword='';await nova.handlers.click();assert.equal(nova.opcoes.sala,'audesc2CJN');assert.equal(nova.opcoes.senha,'CABC23');assert.equal(nova.opcoes.papel,'consultor');assert.equal(nova.ctx.activeSession,true);assert.equal(p.monitoramentos,1);assert.equal(nova.monitoramentos,1);
});
