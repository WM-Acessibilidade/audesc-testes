(function(){
 'use strict';
 const API='https://audesc-events-api-testes.onrender.com',SESSION='audesc_admin_session_v1',$=id=>document.getElementById(id);
 let token='',paginas=[],atual=null,sujo=false,ocupado=false,contador=0;
 const nomes={rascunho:'Rascunho',publicado:'Publicado',oculto:'Oculto'};
 function status(id,msg,tipo=''){const e=$(id);e.textContent=msg;e.className='status'+(tipo?' '+tipo:'');}
 function el(tag,texto){const e=document.createElement(tag);if(texto!==undefined)e.textContent=texto;return e;}
 async function api(path,opt={}){
  let r;try{r=await fetch(API+path,{...opt,cache:'no-store',headers:{'Content-Type':'application/json','x-admin-token':token}});}catch{throw Error('Não foi possível comunicar com o servidor. Seu texto foi preservado.');}
  const j=await r.json().catch(()=>({}));if(!r.ok){if(r.status===403){token='';sessionStorage.removeItem(SESSION);$('loginPanel').hidden=false;$('adminToken').value='';status('loginStatus','Confirme sua senha para continuar.','error');}throw Error(j.error||'Não foi possível concluir a operação.');}return j;
 }
 function ocupadoAgora(v){ocupado=v;$('campos').disabled=v;$('novaPagina').disabled=v;$('atualizarLista').disabled=v;for(const b of document.querySelectorAll('#lista button,#guias button,#excluidas button'))b.disabled=v;}
 function podeTrocar(){return !ocupado&&(!sujo||window.confirm('Há alterações não salvas. Deseja descartá-las?'));}
 function campo(box,label,tag,value,props={}){const e=el(tag);Object.assign(e,props);e.id='paginaCampo'+(++contador);e.value=value||'';const l=el('label',label);l.htmlFor=e.id;box.append(l,e);return e;}
 function adicionarSecao(s={titulo:'',nivel:2,corpo:''},foco=false){
  const box=el('fieldset');box.append(el('legend','Seção de texto '+($('secoes').children.length+1)));campo(box,'Subtítulo da seção','input',s.titulo,{maxLength:220}).dataset.campo='titulo';
  const nivel=campo(box,'Nível do subtítulo','select','');for(const [v,t] of [[2,'Nível 2 — seção principal'],[3,'Nível 3 — subseção']]){const o=el('option',t);o.value=String(v);nivel.append(o);}nivel.value=String(s.nivel);nivel.dataset.campo='nivel';
  campo(box,'Texto da seção','textarea',s.corpo,{maxLength:20000}).dataset.campo='corpo';const b=el('button','Remover esta seção');b.type='button';b.className='danger';b.onclick=()=>{box.remove();sujo=true;$('adicionarSecao').disabled=false;$('adicionarSecao').focus();};box.append(b);$('secoes').append(box);$('adicionarSecao').disabled=$('secoes').children.length>=40;if(foco)box.querySelector('input').focus();
 }
 function adicionarLink(l={nome:'',url:'',visivel:true},foco=false){
  const box=el('fieldset');box.append(el('legend','Link adicional '+($('links').children.length+1)));campo(box,'Nome do link','input',l.nome,{maxLength:200,required:true}).dataset.campo='nome';campo(box,'Endereço do link','input',l.url,{maxLength:2000,required:true,inputMode:'url',placeholder:'https:// ou mailto:'}).dataset.campo='url';
  const v=el('input');v.type='checkbox';v.checked=l.visivel!==false;v.dataset.campo='visivel';const label=el('label');label.append(v,document.createTextNode(' Exibir este link na página'));box.append(label);const b=el('button','Remover este link');b.type='button';b.className='danger';b.onclick=()=>{box.remove();sujo=true;$('adicionarLink').disabled=false;$('adicionarLink').focus();};box.append(b);$('links').append(box);$('adicionarLink').disabled=$('links').children.length>=30;if(foco)box.querySelector('input').focus();
 }
 function editar(p){
  if(!podeTrocar())return;atual=p||null;contador=0;$('paginaForm').reset();$('secoes').replaceChildren();$('links').replaceChildren();
  $('nomeLink').value=p?.nome_link||'';$('titulo').value=p?.titulo||'';$('corpo').value=p?.corpo||'';$('posicao').value=p?.posicao||'topo';$('ordem').value=p?.ordem??0;$('publicacao').value=p?.status_publicacao||'rascunho';$('exibirInicio').checked=p?.exibir_inicio!==false;
  for(const s of p?.secoes||[])adicionarSecao(s);for(const l of p?.links_adicionais||[])adicionarLink(l);
  const guia=p?.grupo==='guias';for(const id of ['posicaoBox','ordemBox','exibirInicioBox'])$(id).hidden=guia;document.querySelector('label[for=nomeLink]').textContent=guia?'Nome do link na página de acesso':'Nome do link na tela principal';
  const funcional=p?.tipo==='funcional';$('edicaoConteudo').hidden=funcional;$('edicaoConteudo').disabled=funcional;$('publicacaoBox').hidden=funcional;$('publicacao').disabled=funcional;$('funcionalAviso').hidden=!funcional;
  $('adicionarSecao').disabled=$('secoes').children.length>=40;$('adicionarLink').disabled=$('links').children.length>=30;$('editorTitulo').textContent=p?'Editar '+(funcional?'link: ':'página: ')+p.nome_link:'Criar página';$('editor').hidden=false;sujo=false;status('editorStatus','Edite os campos e use Salvar página.');$('nomeLink').focus();
 }
 function render(){
  $('guias').replaceChildren();$('lista').replaceChildren();$('excluidas').replaceChildren();for(const p of paginas){
   const guia=p.grupo==='guias',funcional=p.tipo==='funcional',card=el('article');card.className='card';card.append(el('h3',p.nome_link),el('p',(funcional?'Página funcional. ':nomes[p.status_publicacao]+'. ')+(guia?'Guia da página de '+(p.id.endsWith('transmissor')?'transmissão.':'recepção.') :p.exibir_inicio?'Link no '+(p.posicao==='topo'?'topo':'rodapé')+'.':'Link oculto na tela principal.')));
   const b=el('button',p.excluida?'Restaurar '+p.nome_link:'Editar '+p.nome_link);b.type='button';b.onclick=()=>p.excluida?restaurar(p):editar(p);card.append(b);
   if(!p.excluida){if(p.status_publicacao==='publicado'){const a=el('a','Abrir página pública: '+p.nome_link);a.href=p.url;a.className='button secondary';card.append(a);}const d=el('button',(funcional?'Remover link: ':'Excluir página: ')+p.nome_link);d.type='button';d.className='danger';d.onclick=()=>excluir(p);card.append(d);}
   $(p.excluida?'excluidas':guia?'guias':'lista').append(card);
  }$('excluidasBox').hidden=!$('excluidas').children.length;if(!$('lista').children.length)$('lista').append(el('p','Nenhuma página cadastrada.'));
 }
 async function carregar(){const j=await api('/admin/paginas');paginas=j.paginas||[];render();status('listaStatus',paginas.filter(p=>!p.excluida).length+' páginas e links cadastrados.');}
 async function entrar(e){e?.preventDefault();if(ocupado)return;token=$('adminToken').value||token;if(!token)return;ocupadoAgora(true);$('loginBtn').disabled=true;status('loginStatus','Carregando páginas...');try{await carregar();sessionStorage.setItem(SESSION,JSON.stringify({token}));$('adminToken').value='';$('loginPanel').hidden=true;$('conteudo').hidden=false;}catch(e){status('loginStatus',AudescErros.mensagem(e),'error');}finally{ocupadoAgora(false);$('loginBtn').disabled=false;}}
 async function salvar(e){
  e.preventDefault();if(ocupado||!$('paginaForm').reportValidity())return;const funcional=atual?.tipo==='funcional';
  const dados={titulo:funcional?atual.titulo:$('titulo').value,nome_link:$('nomeLink').value,corpo:funcional?atual.corpo:$('corpo').value,secoes:funcional?atual.secoes:[...$('secoes').children].map(b=>({titulo:b.querySelector('[data-campo="titulo"]').value,nivel:Number(b.querySelector('[data-campo="nivel"]').value),corpo:b.querySelector('[data-campo="corpo"]').value})),links_adicionais:funcional?atual.links_adicionais:[...$('links').children].map(b=>({nome:b.querySelector('[data-campo="nome"]').value,url:b.querySelector('[data-campo="url"]').value,visivel:b.querySelector('[data-campo="visivel"]').checked})),status_publicacao:funcional?atual.status_publicacao:$('publicacao').value,exibir_inicio:$('exibirInicio').checked,posicao:$('posicao').value,ordem:Number($('ordem').value)};
  if(atual)dados.base_atualizado_em=atual.atualizado_em;ocupadoAgora(true);status('editorStatus','Salvando...');let salvo=false;
  try{const j=await api('/admin/paginas'+(atual?'/'+encodeURIComponent(atual.id):''),{method:atual?'PUT':'POST',body:JSON.stringify(dados)});atual=j.pagina;sujo=false;salvo=true;$('editorTitulo').textContent='Editar '+(funcional?'link: ':'página: ')+atual.nome_link;status('editorStatus','Página salva. '+(atual.status_publicacao==='publicado'?'Configuração disponível ao público.':'Disponível somente no painel.'),'success');await carregar();}catch(e){status('editorStatus',(salvo?'A página foi salva, mas não foi possível atualizar a lista. ':'Não foi possível salvar. ')+AudescErros.mensagem(e),'error');}finally{ocupadoAgora(false);}
 }
 async function excluir(p){
  if(!podeTrocar()||!window.confirm(p.tipo==='funcional'?'Remover este link da navegação? A página funcional continuará disponível pelo endereço direto.':'Excluir esta página e retirá-la da navegação? Você poderá restaurá-la na lista de excluídas.'))return;
  ocupadoAgora(true);try{await api('/admin/paginas/'+encodeURIComponent(p.id),{method:'DELETE',body:JSON.stringify({base_atualizado_em:p.atualizado_em})});if(atual?.id===p.id){atual=null;sujo=false;$('editor').hidden=true;}await carregar();status('listaStatus','Exclusão concluída. O item pode ser restaurado na lista de excluídos.','success');$('novaPagina').focus();}catch(e){status('listaStatus',AudescErros.mensagem(e),'error');}finally{ocupadoAgora(false);}
 }
 async function restaurar(p){if(!podeTrocar())return;ocupadoAgora(true);try{await api('/admin/paginas/'+encodeURIComponent(p.id)+'/restaurar',{method:'POST',body:JSON.stringify({base_atualizado_em:p.atualizado_em})});await carregar();status('listaStatus','Item restaurado com a configuração anterior.','success');}catch(e){status('listaStatus',AudescErros.mensagem(e),'error');}finally{ocupadoAgora(false);}}
 $('loginForm').onsubmit=entrar;$('paginaForm').onsubmit=salvar;$('paginaForm').oninput=()=>sujo=true;$('paginaForm').onchange=()=>sujo=true;$('novaPagina').onclick=()=>editar(null);$('cancelar').onclick=()=>{if(podeTrocar()){$('editor').hidden=true;atual=null;sujo=false;$('novaPagina').focus();}};
 $('atualizarLista').onclick=async()=>{if(ocupado)return;ocupadoAgora(true);try{await carregar();}catch(e){status('listaStatus',AudescErros.mensagem(e),'error');}finally{ocupadoAgora(false);}};
 $('adicionarSecao').onclick=()=>{if($('secoes').children.length<40){adicionarSecao(undefined,true);sujo=true;}};$('adicionarLink').onclick=()=>{if($('links').children.length<30){adicionarLink(undefined,true);sujo=true;}};
 window.addEventListener('beforeunload',e=>{if(sujo){e.preventDefault();e.returnValue='';}});try{token=JSON.parse(sessionStorage.getItem(SESSION)||'null')?.token||'';}catch{}if(token)entrar();
})();
