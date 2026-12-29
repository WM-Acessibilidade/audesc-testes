'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/live/transmitir.html','utf8');
const inicio=html.indexOf('  async function setupRoomConnection(');
const fim=html.indexOf("  document.getElementById('startBtn').addEventListener",inicio);
assert.ok(inicio>=0&&fim>inicio);
const setup=html.slice(inicio,fim);
for(const senha of ['CABC12','A12345'])test('Bloqueio de horário antes de conexões para senha '+senha,async()=>{
 const chamadas=[];const erro=Object.assign(new Error('A transmissão será liberada em aproximadamente 20 minutos.'),{aguardandoJanela:true});
 const context=vm.createContext({eventPassword:senha,validarJanelaTransmissaoAntesDeEntrar:async()=>{chamadas.push('janela');throw erro;},fetch:async()=>{chamadas.push('rede');throw Error('A entrada não deveria prosseguir.');},AudescConsultoria:{iniciar:async()=>{chamadas.push('conexao');throw Error('Conexão antecipada.');}}});
 const entrar=vm.runInContext(setup+'\nsetupRoomConnection',context);
 await assert.rejects(entrar(),e=>e===erro);assert.deepEqual(chamadas,['janela']);
});
