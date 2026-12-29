'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
function tela(pagina='transmitir.html',storage=new Map()){
 const {document}=parseHTML(fs.readFileSync(__dirname+'/live/'+pagina,'utf8'));let foco=document.body;
 Object.defineProperty(document,'activeElement',{get:()=>foco});
 for(const tag of ['summary','input','button'])Object.getPrototypeOf(document.createElement(tag)).focus=function(opts){foco=this;this.ultimoFoco=opts;};
 for(const d of document.querySelectorAll('details'))Object.defineProperty(d,'open',{get(){return this.hasAttribute('open');},set(v){if(v)this.setAttribute('open','');else this.removeAttribute('open');}});
 const ctx={window:{AUDESC_CONFIG:{}},document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}};vm.createContext(ctx);vm.runInContext(fs.readFileSync(__dirname+'/live/common.js','utf8'),ctx);ctx.window.AudescLiveCommon.iniciarPaineis();
 const el=id=>document.getElementById(id),titulo=d=>d.querySelector('summary');
 function acionar(id){const d=el(id),s=titulo(d);s.dispatchEvent(new document.defaultView.Event('click',{bubbles:true}));d.open=!d.open;d.dispatchEvent(new document.defaultView.Event('toggle'));}
 return {document,el,acionar,titulo,C:ctx.window.AudescLiveCommon,storage};
}
test('ao expandir e recolher após navegar no conteúdo, foco permanece no título acionado',()=>{
 const t=tela(),d=t.el('instantMessagesDetails'),s=t.titulo(d);t.acionar(d.id);assert.equal(d.open,true);assert.equal(t.document.activeElement,s);t.el('msgHowAudioBtn').focus();t.acionar(d.id);assert.equal(d.open,false);assert.equal(t.document.activeElement,s);assert.equal(s.ultimoFoco.preventScroll,true);
});
test('opção começa marcada e abrir outro painel recolhe os demais sem roubar foco',()=>{
 const t=tela();assert.equal(t.el('singlePanelEnabled').checked,true);t.acionar('instantMessagesDetails');t.acionar('settingsDetails');assert.equal(t.el('instantMessagesDetails').open,false);assert.equal(t.el('settingsDetails').open,true);assert.equal(t.document.activeElement,t.titulo(t.el('settingsDetails')));
 t.el('instantMessagesDetails').dispatchEvent(new t.document.defaultView.Event('toggle'));assert.equal(t.document.activeElement,t.titulo(t.el('settingsDetails')));
});
test('desmarcar permite vários painéis, persiste preferência e mantém foco ao recolher',()=>{
 const t=tela(),c=t.el('singlePanelEnabled');t.acionar('settingsDetails');c.checked=false;c.dispatchEvent(new t.document.defaultView.Event('change'));t.acionar('instantMessagesDetails');assert.equal(t.el('settingsDetails').open,true);t.acionar('instantMessagesDetails');assert.equal(t.document.activeElement,t.titulo(t.el('instantMessagesDetails')));assert.equal(tela('receber.html',t.storage).el('singlePanelEnabled').checked,false);
});
test('remarcar recolhe outros painéis e conserva foco na própria configuração',()=>{
 const t=tela(),c=t.el('singlePanelEnabled');c.checked=false;c.dispatchEvent(new t.document.defaultView.Event('change'));t.acionar('instantMessagesDetails');t.acionar('settingsDetails');c.focus();c.checked=true;c.dispatchEvent(new t.document.defaultView.Event('change'));assert.equal(t.el('instantMessagesDetails').open,false);assert.equal(t.el('settingsDetails').open,true);assert.equal(t.document.activeElement,c);
});
test('atualizações de título preservam o nó de texto e não movem foco',()=>{
 const t=tela(),s=t.el('sentMessagesSummary'),no=s.firstChild;s.focus();t.C.setText(s.id,s.textContent);assert.equal(s.firstChild,no);t.C.setText(s.id,'Mensagens recebidas (1)');assert.equal(s.firstChild,no);assert.equal(t.document.activeElement,s);
});
test('Compartilhar transmissão começa fechado e contém código, link e os dois botões',()=>{
 const t=tela(),d=t.el('shareTransmissionDetails');assert.equal(d.open,false);for(const id of ['roomCodeBox','receiverLinkBox','copyCodeBtn','copyLinkBtn'])assert.ok(d.contains(t.el(id)));assert.equal(d.contains(t.el('muteBtn')),false);t.acionar(d.id);assert.equal(d.open,true);
});
test('painéis do ouvinte seguem a mesma regra e o mesmo foco',()=>{
 const t=tela('receber.html');t.acionar('receiverInstantMessagesDetails');t.acionar('settingsDetails');assert.equal(t.el('receiverInstantMessagesDetails').open,false);assert.equal(t.document.activeElement,t.titulo(t.el('settingsDetails')));
});
