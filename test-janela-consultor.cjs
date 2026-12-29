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
test('restauração automática e clique em Retomar compartilham uma única tentativa',async()=>{
 let verificacoes=0,rejeitar;const erro=new Error('Teste controlado');const espera=new Promise((resolve,reject)=>{rejeitar=reject;});const ctx=vm.createContext({validarJanelaTransmissaoAntesDeEntrar:async()=>{verificacoes++;await espera;}});
 const entrar=vm.runInContext(setup+'\nsetupRoomConnection',ctx);const primeira=entrar(true),segunda=entrar(true);assert.equal(verificacoes,1);rejeitar(erro);const resultados=await Promise.allSettled([primeira,segunda]);assert.ok(resultados.every(r=>r.status==='rejected'&&r.reason===erro));
 const terceira=entrar(true);await assert.rejects(terceira,e=>e===erro);assert.equal(verificacoes,2);
});
for(const senha of ['CABC12','A12345'])test('Bloqueio de horário antes de conexões para senha '+senha,async()=>{
 const chamadas=[];const erro=Object.assign(new Error('A transmissão será liberada em aproximadamente 20 minutos.'),{aguardandoJanela:true});
 const context=vm.createContext({eventPassword:senha,validarJanelaTransmissaoAntesDeEntrar:async()=>{chamadas.push('janela');throw erro;},fetch:async()=>{chamadas.push('rede');throw Error('A entrada não deveria prosseguir.');},AudescConsultoria:{iniciar:async()=>{chamadas.push('conexao');throw Error('Conexão antecipada.');}}});
 const entrar=vm.runInContext(setup+'\nsetupRoomConnection',context);
 await assert.rejects(entrar(),e=>e===erro);assert.deepEqual(chamadas,['janela']);
});
