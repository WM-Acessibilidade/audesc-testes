const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname,'meus-eventos.html'),'utf8');
const detalhe = fs.readFileSync(path.join(__dirname,'meu-evento.html'),'utf8');

async function testar(html, detalhe, assert) {
 const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
 const elementos = new Map();
 function elemento(id) {
  if (!elementos.has(id)) elementos.set(id, {
   hidden: id==='eventosBox',
   textContent: '', innerHTML: '', checked: false,
   eventos: {}, atributos: {},
   addEventListener(tipo, fn) { this.eventos[tipo]=fn; },
   setAttribute(nome, valor) { this.atributos[nome]=valor; },
  });
  return elementos.get(id);
 }
 const radios = ['Total','Pendentes','Liberados'].map((nome,i) => Object.assign(elemento('filtro'+nome), {
  value:['todos','pendentes','liberados'][i], checked:i===1
 }));
 const document = {
  getElementById:elemento,
  querySelectorAll:()=>radios,
  querySelector:()=>radios.find(r=>r.checked)||null,
 };
 const window = {eventos:{},addEventListener(tipo, fn) { this.eventos[tipo]=fn; }};
 const tarefas=[];
 const localStorage={getItem:()=>null};
 let sessao={access_token:'ficticio',user:{email:'teste@example.invalid'}};
 const supabase={createClient:()=>({auth:{
  getSession:async()=>({data:{session:sessao}}),
  signOut:async()=>{sessao=null;}
 }})};
 let registros=Array.from({length:14},(_,i)=>({
  id:'ficticio-'+i,titulo_original:'Teste '+i,
  status_operacao:i<11?'nao_liberado':'liberado',
  status_publicacao:'aprovado',status_pagamento:'dispensado',
  tipo_evento:i===11?'publico':'privado',sala_codigo:i===12?'sala-ficticia':null,senha_transmissor:i===12?'senha-ficticia':null,
 }));
 let responder;
 const fetch=()=>new Promise(resolve=>{responder=()=>resolve({ok:true,json:async()=>({eventos:registros})});});
 const inicio=new Function('document','window','localStorage','supabase','fetch','setTimeout',
  script.replace(/carregarEventos\(\);\s*$/, 'return carregarEventos;')
 );
 const carregar=inicio(document,window,localStorage,supabase,fetch,fn=>tarefas.push(fn));
 const lista=elemento('lista-eventos');
 function marcar(i,disparar=false) {
  radios.forEach((r,j)=>{r.checked=i===j;});
  if(disparar) radios[i].eventos.change();
 }
 function conferir(titulo, quantidade) {
  assert.ok(lista.innerHTML.startsWith('<h2>'+titulo+'</h2>'));
  assert.equal((lista.innerHTML.match(/<section class="card">/g)||[]).length,quantidade);
  assert.equal(radios.filter(r=>r.checked).length,1);
 }
 function pageshow() {
  window.eventos.pageshow();
 }
 function concluirPageshow() {while(tarefas.length) tarefas.shift()();}
 async function load() {
  const pendente=carregar();
  await Promise.resolve();
  return {pendente};
 }
 // Carregamento inicial, navegador restaura Total sem change antes da resposta.
 const {pendente}=await load();
 pageshow(); marcar(0); concluirPageshow();
 assert.equal(lista.innerHTML,'');
 responder(); await pendente;
 conferir('Total de eventos',14);
 assert.equal(elemento('contadorTotal').textContent,'14');
 assert.equal(radios[2].atributos['aria-label'],'Eventos liberados, 3');
 // Trocas manuais.
 marcar(1,true); conferir('Eventos pendentes',11);
 marcar(2,true); conferir('Eventos liberados',3);
 assert.ok(lista.innerHTML.includes('href="evento.html?id=ficticio-11"'));
 assert.ok(lista.innerHTML.includes('href="meu-evento.html?id=ficticio-12"'));
 assert.ok(lista.innerHTML.includes('href="meu-evento.html?id=ficticio-13"'));
 assert.ok(lista.innerHTML.includes('sala-ficticia'));
 assert.ok(lista.innerHTML.includes('senha-ficticia'));
 marcar(0,true); conferir('Total de eventos',14);
 // Restauração sem change depois do pageshow; a tarefa adiada sincroniza.
 pageshow(); marcar(1); concluirPageshow(); conferir('Eventos pendentes',11);
 pageshow(); marcar(2); concluirPageshow(); conferir('Eventos liberados',3);
 pageshow(); marcar(0); concluirPageshow(); conferir('Total de eventos',14);
 // Retorno com recarga e mudança de rádio durante a requisição: não mostra cache velho.
 const recarga=await load();
 marcar(2,true); pageshow(); concluirPageshow();
 assert.equal(lista.innerHTML,'');
 responder(); await recarga.pendente; conferir('Eventos liberados',3);
 // Se o navegador não restaurar rádio algum, garantir padrão coerente.
 radios.forEach(r=>{r.checked=false;});
 pageshow(); concluirPageshow(); conferir('Eventos pendentes',11);
 assert.equal(radios[1].checked,true);
 // Ficha autenticada: anúncio público só para o pedido público.
 const renderDetalhe=detalhe.slice(detalhe.indexOf('function render(){'),detalhe.indexOf('function iniciarEdicao()'));
 const podeEditar=detalhe.match(/function podeEditar\(ev\)\{[^\n]+\}/)[0];
 const executarDetalhe=new Function('eventoAtual','document','preview','esc',
  'let detectorAlteracoes=null,modoEdicao=false;'+podeEditar+renderDetalhe+'render();');
 executarDetalhe(registros[11],document,()=>'<p>Prévia preservada</p>',String);
 assert.ok(elemento('conteudo').innerHTML.includes('Abrir anúncio público do evento'));
 executarDetalhe(registros[12],document,()=>'<p>Prévia preservada</p>',String);
 assert.ok(!elemento('conteudo').innerHTML.includes('Abrir anúncio público do evento'));
 assert.ok(elemento('conteudo').innerHTML.includes('Evento restrito, sem divulgação pública.'));
 assert.ok(elemento('conteudo').innerHTML.includes('Prévia preservada'));
 assert.ok(elemento('conteudo').innerHTML.includes('A edição pelo organizador está bloqueada.'));
 // Sem eventos, contadores e título permanecem coerentes.
 registros=[];
 const vazia=await load(); responder(); await vazia.pendente;
 conferir('Eventos pendentes',0);
 marcar(0,true); conferir('Total de eventos',0);
 assert.equal(elemento('contadorTotal').textContent,'0');
 // Uma restauração após logout não revela a lista antiga.
 await elemento('sair').eventos.click();
 const anterior=lista.innerHTML;
 marcar(2); pageshow(); concluirPageshow();
 assert.equal(elemento('eventosBox').hidden,true);
 assert.equal(lista.innerHTML,anterior);
}

testar(html,detalhe,assert).then(()=>console.log('OK: sincronização dos filtros, retorno pelo histórico e carregamento.'));
