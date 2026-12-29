'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');const G=require('./live/genero-equipe.js');
for(const genero of ['masculino','feminino'])test('ouvinte recebe rótulos, avaliação e gênero da equipe: '+genero,async()=>{
 const html=fs.readFileSync(__dirname+'/live/receber.html','utf8');const {document}=parseHTML(html);const listeners=new Map();
 const ctx={document,window:{addEventListener:(tipo,fn)=>listeners.set(tipo,fn)},G,transmitterGender:'masculino',transmitterName:'',eventName:'Evento',roomCode:'sala',persist(){}};
 ctx.rotuloTransmissor=()=>G.rotulo('audiodescritor',ctx.transmitterGender);ctx.fraseTransmissor=texto=>G.texto(texto,{audiodescritor:{genero:ctx.transmitterGender}});
 const inicio=html.indexOf("  window.addEventListener('audesc-equipe-atualizada'");const fim=html.indexOf('  function persist()',inicio);assert.ok(inicio>0&&fim>inicio);vm.createContext(ctx);vm.runInContext(html.slice(inicio,fim),ctx);
 listeners.get('audesc-equipe-atualizada')({detail:{audiodescritor:{nome:'Ana',genero}}});const rotulo=genero==='feminino'?'Audiodescritora':'Audiodescritor';assert.equal(document.getElementById('transmitterBadge').textContent,rotulo+': Ana');assert.equal(document.getElementById('adEvaluationTitle').textContent,'Avaliar '+(genero==='feminino'?'a audiodescritora':'o audiodescritor'));
 const eventos=[];const root={AudescGenero:G,AUDESC_CONFIG:{tokenEndpoint:'https://ficticio.invalid/token'},dispatchEvent:event=>eventos.push(event)};const coctx={window:root,document,fetch:async()=>({ok:true,json:async()=>({habilitado:true,estado:{consultor:{nome:'Pessoa <img src=x>',genero},audiodescritor:{nome:'Ana',genero}}})}),CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail;}},setInterval:()=>1,clearInterval(){}};
 vm.createContext(coctx);vm.runInContext(fs.readFileSync(__dirname+'/live/consultoria-receptor.js','utf8'),coctx);root.AudescConsultoriaOuvinte.iniciar('sala','token','Ouvinte',()=>{});await new Promise(setImmediate);
 assert.ok(document.getElementById('consultorBadge').textContent.startsWith((genero==='feminino'?'Consultora':'Consultor')+': '));assert.equal(document.getElementById('consultorBadge').querySelector('img'),null);assert.equal(eventos[0].detail.audiodescritor.genero,genero);
});
