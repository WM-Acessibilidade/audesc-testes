const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const pagina=fs.readFileSync(require('node:path').join(__dirname,'meu-evento.html'),'utf8');
const script=[...pagina.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
new Function(script);
const bloco=script.slice(script.indexOf('function limparErroCampoEdicao()'),script.lastIndexOf('document.addEventListener(\'click\''));
const cancelar=script.slice(script.indexOf('function cancelarEdicao()'),script.indexOf('function marcarAlteracao()'));
const links=['site_oficial','link_ingressos','link_inscricao','link_programacao','link_acessibilidade'];
function montar(){
 const fields={},requests=[],ordem=[],events={},messages=[];let imagemFalha=false,leituraFalha=false,sessionCount=0;
 const doc={activeElement:null,getElementById:id=>fields[id]||null,addEventListener:(n,f)=>events[n]=f};
 function campo(id,value='',opts={}){
  const attrs=new Map();const el={id,value,disabled:false,required:false,validity:{typeMismatch:false},labels:[{textContent:id}],checkValidity:()=>true,files:[],focus(){doc.activeElement=this;},getAttribute(n){return attrs.get(n)??null},setAttribute(n,v){attrs.set(n,v)},removeAttribute(n){attrs.delete(n)},...opts};fields[id]=el;return el;
 }
 const status=campo('status');
 for(const id of links)campo(id,'',{labels:[{textContent:id==='site_oficial'?'Site oficial':id}]});
 for(const id of ['titulo_original','data_evento','categoria_evento','classificacao_etaria','modalidade_evento','pais','uf','imagem_evento_arquivo','imagem_evento_alt','salvarEdicao'])campo(id);
 fields.titulo_original.value='Evento fictício';fields.categoria_evento.value='arte';fields.modalidade_evento.value='presencial';fields.pais.value='Brasil';
 const ctx=vm.createContext({URL,document:doc,window:{},API:'https://example.test',eventoAtual:{id:'ficticio',imagem_evento_url:'',imagem_evento_alt:''},erroCampoEdicao:null,dadosSalvosNestaEdicao:false,removerImagemEventoSolicitado:false,modoEdicao:true,formularioAlterado:true,salvandoEdicao:false,MeuEventoSelecionado:null,
  AudescErros:{mensagem:e=>e.message,resposta:e=>e},marcarAlteracao(){},render(){ordem.push('render');},
  setMsg(m,c){status.textContent=m;messages.push([m,c]);},validarLimitesAntesDeSalvar(){},dataObrigatoriaPorAgendaEdicao:()=>false,
  async sessao(){sessionCount++;ordem.push('sessao');return {access_token:'fake'};},contextoBuscaEndereco:()=>({}),servicosSelecionadosEdicao:()=>['audesc_transmissao'],camposConfigFormulario:()=>({}),valorCampo:id=>fields[id]?.value||'',paisesDivulgacaoMeuEvento:()=>[],servicoComTransmissao:()=>true,servicoSomenteProfissional:()=>false,regraCampoServicoAtual:()=>null,
  FileReader:class{readAsDataURL(){ordem.push('ler');if(leituraFalha)this.onerror();else{this.result='data:image/png;base64,AA==';this.onload();}}},
  async fetch(url,opt){requests.push({url,...opt});ordem.push(opt.method);if(url.endsWith('/imagem')&&imagemFalha)return {ok:false,status:500,json:async()=>({error:'Falha de conexão.'})};return {ok:true,json:async()=>({evento:{...ctx.eventoAtual,titulo_original:'Evento fictício'}})};}
 });
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'data/mensagens-erros.js'),'utf8'),ctx);
 vm.runInContext(bloco+'\n'+cancelar,ctx);
 return {ctx,fields,doc,requests,ordem,messages,events,status,salvar:()=>ctx.salvar(),cancelar:()=>ctx.cancelarEdicao(),file:(type='image/png',size=10)=>fields.imagem_evento_arquivo.files=[{type,size}],falharLeitura:()=>{leituraFalha=true},falharImagem:()=>{imagemFalha=true},get sessionCount(){return sessionCount}};
}
for(const id of links)test('link '+id+': inválido não envia, foca e associa mensagem',async()=>{
 assert.match(pagina,new RegExp('<input id="'+id+'" type="url"'));
 const f=montar();f.fields[id].value='endereco-sem-protocolo';await f.salvar();
 assert.equal(f.requests.length,0);assert.equal(f.sessionCount,0);assert.equal(f.doc.activeElement,f.fields[id]);
 assert.match(f.status.textContent,/Informe um endereço de site válido/);assert.equal(f.fields[id].getAttribute('aria-invalid'),'true');assert.equal(f.fields[id].getAttribute('aria-describedby'),'status');
 f.events.input({target:f.fields[id]});assert.equal(f.fields[id].getAttribute('aria-invalid'),null);
});
test('HTTP/HTTPS válidos, vazios opcionais e campos ocultos não bloqueiam',async()=>{const f=montar();f.fields.site_oficial.value='https://exemplo.com/ingressos?x=1';f.fields.link_ingressos.value='http://exemplo.com';f.fields.link_programacao.value='legado';f.fields.link_programacao.disabled=true;await f.salvar();assert.deepEqual(f.ordem,['sessao','PATCH','render']);assert.match(f.status.textContent,/sucesso/);});
test('esquema não web é bloqueado e campo visível obrigatório é respeitado',async()=>{const f=montar();f.fields.site_oficial.value='javascript:alert(1)';await f.salvar();assert.equal(f.requests.length,0);f.fields.site_oficial.value='';f.fields.site_oficial.required=true;await f.salvar();assert.match(f.status.textContent,/Preencha o campo/);assert.equal(f.requests.length,0);});
for(const [nome,tamanho,tipo,alt,esperado,campo] of [
 ['sem alt',10,'image/png','',/texto alternativo/,'imagem_evento_alt'],['tipo inválido',10,'image/gif','descrição',/JPEG/,'imagem_evento_arquivo'],['tamanho excessivo',1572865,'image/png','descrição',/1,5 MB/,'imagem_evento_arquivo'],['arquivo vazio',0,'image/png','descrição',/vazia/,'imagem_evento_arquivo'],['alt longo',10,'image/png','a'.repeat(301),/300 caracteres/,'imagem_evento_alt']
])test('imagem '+nome+' bloqueia todas as gravações',async()=>{const f=montar();f.file(tipo,tamanho);f.fields.imagem_evento_alt.value=alt;await f.salvar();assert.equal(f.requests.length,0);assert.equal(f.sessionCount,0);assert.match(f.status.textContent,esperado);assert.equal(f.doc.activeElement,f.fields[campo]);});
test('falha na leitura local bloqueia PATCH',async()=>{const f=montar();f.file();f.fields.imagem_evento_alt.value='imagem de teste';f.falharLeitura();await f.salvar();assert.deepEqual(f.ordem,['ler']);assert.match(f.status.textContent,/Não foi possível ler a imagem/);});
test('imagem válida é lida antes de salvar e enviada depois do PATCH',async()=>{const f=montar();f.file();f.fields.imagem_evento_alt.value='imagem de teste';await f.salvar();assert.deepEqual(f.ordem,['ler','sessao','PATCH','POST','render']);assert.deepEqual(JSON.parse(f.requests[1].body),{data_url:'data:image/png;base64,AA==',alt:'imagem de teste'});});
test('imagem existente: alt removido bloqueia; alt alterado e exclusão válida mantêm fluxo',async()=>{const f=montar();f.ctx.eventoAtual.imagem_evento_url='https://example.test/a.png';f.ctx.eventoAtual.imagem_evento_alt='descrição';await f.salvar();assert.equal(f.requests.length,0);f.fields.imagem_evento_alt.value='nova descrição';await f.salvar();assert.equal(f.requests[1].method,'POST');assert.deepEqual(JSON.parse(f.requests[1].body),{alt:'nova descrição'});const g=montar();g.ctx.removerImagemEventoSolicitado=true;await g.salvar();assert.equal(g.requests[1].method,'DELETE');});
test('falha remota da imagem informa salvamento parcial e cancelar não afirma que nada foi salvo',async()=>{const f=montar();f.file();f.fields.imagem_evento_alt.value='imagem de teste';f.falharImagem();await f.salvar();assert.deepEqual(f.ordem,['ler','sessao','PATCH','POST']);assert.match(f.status.textContent,/Dados do evento salvos, mas/);assert.equal(f.ctx.modoEdicao,true);f.cancelar();assert.match(f.status.textContent,/alterações já salvas/);});
