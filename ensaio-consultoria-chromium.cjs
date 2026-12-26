'use strict';
// Ensaio de interface em Chromium, com API e mídia simuladas; não comprova áudio real.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({args:['--no-sandbox']});
 try{
  const page=await browser.newPage();const erros=[];page.on('pageerror',e=>erros.push(e.message));
  const html=fs.readFileSync(path.join(__dirname,'live/transmitir.html'),'utf8').replace(/<meta[^>]*Content-Security-Policy[^>]*>/i,'').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
  async function preparar(papel,modo='publico',consultor=true){
   await page.setContent(html);
   await page.evaluate(({papel,modo,consultor})=>{
    window.AUDESC_CONFIG={tokenEndpoint:'https://api-ficticia.invalid/token',livekitUrl:'wss://midia-ficticia.invalid'};
    window.mock={papel,calls:[],retomadas:0,pausas:0,rooms:[],estado:{modo,versao:1,permitirAssumirNaQueda:true,exigirAceiteConsultor:false,pedido:null,audiodescritor:{nome:'Titular fictício',identity:'priv-tx',publicIdentity:'pub-tx'},consultor:consultor?{nome:'Pessoa <img src=x>',identity:'priv-co',publicIdentity:'audesc-consultor-ficticio'}:null}};
    Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{enumerateDevices:async()=>[]}});
    window.LivekitClient={Room:class{
     constructor(){window.mock.rooms.push(this);this.handlers={};this.remoteParticipants=new Map();this.localParticipant={setMicrophoneEnabled:async enabled=>{window.mock.calls.push({token:this.token,mic:enabled});},publishData:async(data,opts)=>{window.mock.calls.push({text:new TextDecoder().decode(data),opts});}};}
     on(k,fn){this.handlers[k]=fn;return this;}async connect(url,token){this.token=token;}async startAudio(){}async disconnect(){}
    }};
    window.fetch=async(url,opt)=>{const b=JSON.parse(opt?.body||'{}');mock.calls.push({endpoint:String(url),body:b});
     if(String(url).endsWith('/consultoria/entrada'))return {ok:true,json:async()=>({sessao:'s'.repeat(64),sala:'sala-ficticia',evento:'Evento fictício',privateToken:'privada',publicToken:'publica',estado:structuredClone(mock.estado)})};
     if(b.acao==='solicitar')mock.estado.pedido={id:'pedido-ficticio',tipo:b.tipo,de:papel,para:papel==='consultor'?'audiodescritor':'consultor'};
     if(b.acao==='retomar'){mock.estado.modo='conversa_publica';mock.estado.pedido=null;}
     if(b.acao==='encerrar')mock.estado.modo='publico';
     if(b.acao==='preferencia')mock.estado.exigirAceiteConsultor=b.exigir;
     if(b.acao==='autorizar_queda')mock.estado.permitirAssumirNaQueda=b.permitir;
     return {ok:true,json:async()=>({estado:structuredClone(mock.estado)})};
    };
   },{papel,modo,consultor});
   await page.addScriptTag({path:path.join(__dirname,'live/common.js')});
   await page.addScriptTag({path:path.join(__dirname,'live/consultoria.js')});
   await page.evaluate(async({papel})=>{await AudescConsultoria.iniciar({sala:'sala-ficticia',papel,nome:'Pessoa fictícia',senha:'CABC23',token:'token-ficticio',...(papel==='audiodescritor'?{publica:new LivekitClient.Room()}:{}) ,aoMensagem:()=>{},aoPausar:async()=>mock.pausas++,aoRetomar:async()=>mock.retomadas++});AudescLiveCommon.switchStep('step-room');},{papel});
  }
  await preparar('consultor');
  for(const id of ['transmissionSettings','muteBtn','endBtn','requestADEvaluationBtn'])assert.equal(await page.locator('#'+id).isVisible(),false,id);
  assert.equal(await page.locator('#consultoriaPreferencia').isVisible(),true);
  assert.equal(await page.locator('#consultoriaExigirAceite').isChecked(),false);
  assert.equal(await page.locator('#consultoriaQueda').isVisible(),false);
  assert.equal(await page.locator('#copyCodeBtn').isVisible(),true);
  assert.equal(await page.locator('#copyLinkBtn').isVisible(),true);
  assert.match(await page.locator('#consultorBadge').textContent(),/^Consultor\(a\): Pessoa <img/);
  assert.equal(await page.locator('#consultorBadge img').count(),0);
  await page.locator('#consultoriaAbrir').click();
  assert.equal((await page.evaluate(()=>mock.calls.filter(x=>x.mic===true))).length,0);
  await page.locator('#consultoriaTexto').fill('Texto reservado');await page.locator('#consultoriaTextoForm button').click();
  const enviada=await page.evaluate(()=>mock.calls.find(x=>x.text));assert.deepEqual(enviada.opts.destinationIdentities,['priv-tx']);
  await page.locator('#consultoriaTexto').focus();
  await page.evaluate(()=>{mock.estado.modo='privado';mock.estado.pedido=null;});
  await page.waitForFunction(()=>mock.calls.some(x=>x.token==='privada'&&x.mic===true),{},{timeout:6000});
  assert.equal(await page.evaluate(()=>document.activeElement.id),'consultoriaTexto');
  assert.equal((await page.evaluate(()=>mock.calls.filter(x=>x.token==='publica'&&x.mic===true))).length,0);
  console.log('Consultor: controles por função, escuta, convite sem abertura automática, texto privado direcionado, nome seguro e foco preservado: OK.');
  await preparar('audiodescritor','consultor_transmitindo');
  assert.equal(await page.locator('#consultoriaRetomar').isVisible(),true);assert.equal(await page.evaluate(()=>mock.pausas),1);
  await page.locator('#consultoriaRetomar').click();
  await page.waitForFunction(()=>mock.estado.modo==='conversa_publica'&&mock.retomadas===1);
  assert.equal(await page.locator('#consultoriaAceitar').isVisible(),false);
  await page.locator('#consultoriaEncerrar').click();await page.waitForFunction(()=>mock.estado.modo==='publico');
  console.log('Titular: retomada em conversa pública sem aceite, seguida de encerramento explícito: OK.');
  await preparar('audiodescritor','publico',false);
  assert.equal(await page.locator('#consultorBadge').isVisible(),false);assert.equal(await page.locator('#consultorBadge').textContent(),'');
  assert.equal(await page.locator('#consultoriaAutorizarQueda').isChecked(),true);
  assert.deepEqual(erros,[]);console.log('Sem consultor: identificação ausente; autorização única marcada por padrão; nenhuma exceção de JavaScript: OK.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
