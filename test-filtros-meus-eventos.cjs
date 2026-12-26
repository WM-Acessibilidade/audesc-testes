const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname,'meus-eventos.html'),'utf8');
const detalhe = fs.readFileSync(path.join(__dirname,'meu-evento.html'),'utf8');

async function testar(html, detalhe, assert) {
 const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
 assert.ok(!/id="contador(?:Total|Pendentes|Liberados)">0</.test(html));
 assert.ok(/id="status"[^>]+role="status"[^>]+aria-live="polite"/.test(html));
 assert.ok(/<fieldset id="filtrosEventos"[^>]*disabled/.test(html));
 const anuncios=[];
 const elementos = new Map();
 function elemento(id) {
  if (!elementos.has(id)) elementos.set(id, {
   hidden: id==='eventosBox',
   _textContent: '', 
   get textContent(){return this._textContent;},
   set textContent(valor){this._textContent=valor;if(id==='status') anuncios.push(valor);},
   innerHTML: '', checked: false, disabled:false,
   eventos: {}, atributos: {},
   addEventListener(tipo, fn) { this.eventos[tipo]=fn; },
   setAttribute(nome, valor) { this.atributos[nome]=valor; },
   getAttribute(nome) { return this.atributos[nome]??null; },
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
 const fetch=()=>new Promise(resolve=>{responder=(ok=true,body={eventos:registros})=>resolve({ok,status:ok?200:500,json:async()=>body});});
 const inicio=new Function('document','window','localStorage','supabase','fetch','setTimeout','AudescErros',
  script.replace(/carregarEventos\(\);\s*$/, 'return carregarEventos;')
 );
 const AudescErros={resposta:e=>e,mensagem:(e,padrao)=>e?.message||padrao};
 const carregar=inicio(document,window,localStorage,supabase,fetch,fn=>tarefas.push(fn),AudescErros);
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
 function conferirCarregamento(){
  assert.equal(elemento('status').textContent,'Carregando eventos...');
  assert.equal(elemento('filtrosEventos').disabled,true);
  assert.equal(lista.getAttribute('aria-busy'),'true');
  assert.equal(lista.innerHTML,'');
  assert.equal(elemento('contadorTotal').textContent,'');
  assert.equal(elemento('contadorPendentes').textContent,'');
  assert.equal(elemento('contadorLiberados').textContent,'');
  assert.equal(radios[0].getAttribute('aria-label'),'Total de eventos');
  assert.equal(radios[1].getAttribute('aria-label'),'Eventos pendentes');
  assert.equal(radios[2].getAttribute('aria-label'),'Eventos liberados');
 }
 function conferirCarregado(){
  assert.equal(elemento('status').textContent,'');
  assert.equal(elemento('filtrosEventos').disabled,false);
  assert.equal(lista.getAttribute('aria-busy'),'false');
 }
 // Carregamento inicial, navegador restaura Total sem change antes da resposta.
 const {pendente}=await load();
 conferirCarregamento();
 pageshow(); marcar(0); concluirPageshow();
 conferirCarregamento();
 assert.equal(anuncios.filter(a=>a==='Carregando eventos...').length,1);
 responder(); await pendente;
 conferirCarregado();
 conferir('Total de eventos',14);
 assert.equal(elemento('contadorTotal').textContent,', 14');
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
 conferirCarregamento();
 marcar(2,true); pageshow(); concluirPageshow();
 conferirCarregamento();
 responder(); await recarga.pendente; conferir('Eventos liberados',3);
 conferirCarregado();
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
 assert.equal(elemento('contadorTotal').textContent,', 0');
 assert.equal(radios[0].getAttribute('aria-label'),'Total de eventos, 0');
 conferirCarregado();
 // Falhas de rede/API e respostas sem lista não viram zero nem reabrem dados antigos.
 const erro=await load(); conferirCarregamento();
 responder(false,{error:'Falha fictícia'}); await erro.pendente;
 assert.ok(elemento('status').textContent.includes('Erro:'));
 assert.equal(elemento('filtrosEventos').disabled,true);
 assert.equal(lista.getAttribute('aria-busy'),'false');
 assert.equal(elemento('contadorTotal').textContent,'');
 marcar(1,true); pageshow(); concluirPageshow();
 assert.equal(lista.innerHTML,'');
 const invalida=await load(); responder(true,{}); await invalida.pendente;
 assert.ok(elemento('status').textContent.includes('Resposta de eventos inválida.'));
 assert.equal(elemento('contadorTotal').textContent,'');
 // Logout enquanto carrega: uma resposta atrasada jamais repõe os dados.
 const atraso=await load(); conferirCarregamento();
 const responderAtrasado=responder;
 await elemento('sair').eventos.click();
 assert.equal(elemento('eventosBox').hidden,true);
 assert.equal(elemento('status').textContent,'');
 responderAtrasado(true,{eventos:[{id:'antigo',titulo_original:'Não exibir'}]});
 await atraso.pendente;
 marcar(2); pageshow(); concluirPageshow();
 assert.equal(lista.innerHTML,'');
 assert.equal(elemento('contadorTotal').textContent,'');
 assert.equal(elemento('filtrosEventos').disabled,true);
 // A sessão não autenticada continua oculta e sem dados.
 await carregar();
 assert.equal(elemento('eventosBox').hidden,true);
 assert.equal(elemento('status').textContent,'');
}

testar(html,detalhe,assert).then(()=>console.log('OK: sincronização dos filtros, retorno pelo histórico e carregamento.'));
