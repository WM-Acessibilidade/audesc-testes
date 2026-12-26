const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const pagina=fs.readFileSync(path.join(__dirname,'cadastrar-evento.html'),'utf8');
const script=[...pagina.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const inicio=script.indexOf(' function mensagemValidacaoNativaCadastro');
const fim=script.indexOf('\n\nfunction mensagemConfirmacaoCadastro',inicio);
const bloco=script.slice(inicio,fim);
assert.ok(inicio>=0&&fim>inicio);
new Function(script); // Garante a sintaxe do script completo.

function montar(){
 let acessosSessao=0;
 let avisos=[];
 let observador;
 const eventos={};
 const doc={activeElement:null,getElementById(id){return id==='eventoForm'?form:status;}};
 const status={id:'status',textContent:'Aguardando preenchimento.',className:'status',focus(){doc.activeElement=this;}};
 function campo(id,nome,tipo='text',atributos={}){
  const attrs=new Map(Object.entries(atributos));
  return {id,type:tipo,tagName:tipo==='select-one'?'SELECT':'INPUT',labels:[{textContent:nome}],minLength:10,maxLength:150,willValidate:true,validity:{valid:true},validationMessage:'Please fill out this field.',
   getAttribute(n){return attrs.has(n)?attrs.get(n):null;},
   setAttribute(n,v){attrs.set(n,v);},removeAttribute(n){attrs.delete(n);},focus(){doc.activeElement=this;}};
 }
 const titulo=campo('titulo_original','Nome do evento','text',{'aria-describedby':'titulo_original_limites titulo_original_contador'});
 const descricao=campo('descricao_original','Descrição do evento');
 descricao.minLength=100;descricao.maxLength=1500;
 const local=campo('pais','País','select-one');
 const url=campo('site_oficial','Site oficial','url');
 const data=campo('data_evento','Data e horário do evento','datetime-local');
 const form={elements:[titulo,descricao,local,url,data],noValidate:false,
  addEventListener(n,fn){eventos[n]=fn;}};
 class MutationObserver {
  constructor(fn){observador=fn;}
  observe(){}
 }
 const ctx=vm.createContext({document:doc,MutationObserver,
  setStatus(id,m,c){status.textContent=m;status.className='status '+c;avisos.push(m);},
  sb:{auth:{async getSession(){acessosSessao++;throw new Error('ENVIO_FOI_LIBERADO');}}}
 });
 // A validação e a função onsubmit originais são executadas, não cópias da produção.
 vm.runInContext(bloco,ctx);
 function invalidar(c,flag){c.validity={valid:false,[flag]:true};}
 async function enviar(){let prevented=false;await form.onsubmit({target:form,preventDefault(){prevented=true;}});assert.ok(prevented);}
 return {titulo,descricao,local,url,data,form,status,doc,invalidar,enviar,
  disparar:(n,c)=>eventos[n]({target:c}),mutacao:()=>observador(),avisos,
  get acessosSessao(){return acessosSessao;}};
}
test('envio inválido: título curto antes de URL inválida, uma mensagem em português com foco e associação',async()=>{
 const f=montar();assert.equal(f.form.noValidate,true);
 f.invalidar(f.titulo,'tooShort');f.invalidar(f.url,'typeMismatch');
 await f.enviar();assert.equal(f.acessosSessao,0);
 assert.equal(f.status.textContent,'O campo "Nome do evento" deve ter pelo menos 10 caracteres.');
 assert.equal(f.doc.activeElement,f.titulo);assert.equal(f.titulo.getAttribute('aria-invalid'),'true');
 assert.equal(f.titulo.getAttribute('aria-describedby'),'titulo_original_limites titulo_original_contador status');
 assert.equal(f.avisos.length,1);
 f.disparar('input',f.titulo);assert.equal(f.titulo.getAttribute('aria-invalid'),null);
 assert.equal(f.titulo.getAttribute('aria-describedby'),'titulo_original_limites titulo_original_contador');
 assert.equal(f.avisos.length,1); // Sem novo anúncio durante a edição.
 f.titulo.validity={valid:true};await f.enviar();
 assert.equal(f.status.textContent,'Informe um endereço de site válido em "Site oficial", por exemplo, https://exemplo.com.');
 assert.equal(f.doc.activeElement,f.url);assert.equal(f.acessosSessao,0);
});
test('descrição curta/longa usa limites configurados, independentemente do idioma do navegador',async()=>{
 const f=montar();f.descricao.minLength=80;f.invalidar(f.descricao,'tooShort');
 await f.enviar();assert.match(f.status.textContent,/80 caracteres/);
 f.descricao.maxLength=700;f.invalidar(f.descricao,'tooLong');f.mutacao();
 assert.equal(f.descricao.getAttribute('aria-invalid'),null);
 await f.enviar();assert.match(f.status.textContent,/não pode ultrapassar 700 caracteres/);
});
test('seleção obrigatória e data incompleta ficam em português',async()=>{
 const f=montar();f.invalidar(f.local,'valueMissing');await f.enviar();
 assert.equal(f.status.textContent,'Selecione uma opção em "País".');assert.equal(f.doc.activeElement,f.local);
 f.local.validity={valid:true};f.disparar('change',f.local);
 f.invalidar(f.data,'badInput');await f.enviar();assert.equal(f.status.textContent,'Preencha a data e o horário completos do evento.');
 assert.equal(f.doc.activeElement,f.data);
});
test('campos desativados e correção programática não conservam erro nem bloqueiam o fluxo existente',async()=>{
 const f=montar();f.invalidar(f.url,'typeMismatch');await f.enviar();
 f.url.willValidate=false;f.mutacao();assert.equal(f.url.getAttribute('aria-invalid'),null);
 assert.equal(f.url.getAttribute('aria-describedby'),null);
 await assert.rejects(f.enviar(),/ENVIO_FOI_LIBERADO/);assert.equal(f.acessosSessao,1);
});
test('reset retira a marcação sem criar uma validade personalizada persistente',async()=>{
 const f=montar();f.invalidar(f.titulo,'valueMissing');await f.enviar();
 assert.equal(f.status.textContent,'Preencha o campo "Nome do evento".');
 f.disparar('reset',f.form);assert.equal(f.titulo.getAttribute('aria-invalid'),null);
 assert.equal(f.titulo.getAttribute('aria-describedby'),'titulo_original_limites titulo_original_contador');
});
test('erro não acessível pelo foco direciona ao próprio status',async()=>{
 const f=montar();f.titulo.focus=()=>{};f.invalidar(f.titulo,'valueMissing');await f.enviar();
 assert.equal(f.doc.activeElement,f.status);
});
