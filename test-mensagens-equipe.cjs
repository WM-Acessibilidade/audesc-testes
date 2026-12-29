'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('audiodescritor recebe comunicação do consultor pelo painel compartilhado de mensagens',()=>{
 const html=fs.readFileSync(__dirname+'/live/transmitir.html','utf8');const inicio=html.indexOf("    room.on('dataReceived', (payload, participant) => {");const fim=html.indexOf('    await room.connect(',inicio);assert.ok(inicio>=0&&fim>inicio);
 let receber;const recebidas=[];const ctx={room:{on:(tipo,fn)=>{receber=fn;}},ehMonitorAdministrativo:()=>false,C:{decodePayload:JSON.parse},addMessage:(from,text)=>recebidas.push({from,text}),rotuloOuvinte:()=>'',messagesBlocked:false};vm.createContext(ctx);vm.runInContext(html.slice(inicio,fim),ctx);
 const payload=JSON.stringify({type:'consultoria-resposta',from:'Consultora: Maria',text:'Auxílio providenciado.'});receber(payload,undefined);assert.deepEqual(recebidas,[{from:'Consultora: Maria',text:'Auxílio providenciado.'}]);receber(payload,{identity:'ouvinte'});assert.equal(recebidas.length,1);
});
