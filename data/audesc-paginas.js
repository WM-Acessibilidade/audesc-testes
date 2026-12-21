(function(){
 'use strict';
 const API='https://audesc-events-api-testes.onrender.com',$=id=>document.getElementById(id);
 function elemento(tag,texto){const el=document.createElement(tag);if(texto!==undefined)el.textContent=texto;return el;}
 function paragrafos(root,texto){let lista=null;for(const line of String(texto||'').split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean)){if(line.startsWith('- ')){if(!lista){lista=elemento('ul');root.append(lista);}lista.append(elemento('li',line.slice(2)));}else{lista=null;root.append(elemento('p',line));}}}
 function linkSeguro(value){try{const u=new URL(value,location.href);return ['https:','http:','mailto:','tel:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
 function renderizar(p,root){
  root.replaceChildren();paragrafos(root,p.corpo);
  for(const s of p.secoes||[]){const box=elemento('section');if(s.titulo)box.append(elemento(s.nivel===3?'h3':'h2',s.titulo));paragrafos(box,s.corpo);root.append(box);}
  const links=elemento('div');for(const l of p.links_adicionais||[]){const href=linkSeguro(l.url);if(!href)continue;const par=elemento('p'),a=elemento('a',l.nome);a.href=href;par.append(a);links.append(par);}root.append(links);
 }
 async function navegacao(){
  if(!$('paginasTopo')||!$('paginasRodape'))return;
  try{const r=await fetch(API+'/public/paginas',{cache:'no-store'}),j=await r.json();if(!r.ok||!Array.isArray(j.paginas))return;
   const roots={topo:elemento('div'),rodape:elemento('div')};
   for(const p of j.paginas){if(!roots[p.posicao])continue;const href=linkSeguro(p.url);if(!href)continue;const par=elemento('p'),a=elemento('a',p.nome_link);a.href=href;a.className='button-link';par.append(a);roots[p.posicao].append(par);}
   for(const [pos,id] of [['topo','paginasTopo'],['rodape','paginasRodape']]){
    const root=$(id);root.replaceChildren(...Array.from(roots[pos].children));const area=root.closest('[data-area-paginas]')||root.closest('nav');if(area)area.hidden=!root.children.length;
   }
  }catch{/* A navegação original permanece disponível durante falhas da API. */}
 }
 async function pagina(){
  const root=$('paginaConteudo');if(!root)return;
  const id=document.body.dataset.audescPagina||new URLSearchParams(location.search).get('id');
  if(!id){$('paginaStatus').textContent='Página não informada.';return;}
  try{const r=await fetch(API+'/public/paginas/'+encodeURIComponent(id),{cache:'no-store'}),j=await r.json().catch(()=>({}));if(!r.ok)throw AudescErros.resposta(Error(j.error||'Não foi possível abrir a página.'), j, r.status);
   const p=j.pagina;$('titulo').textContent=p.titulo;document.title=p.titulo+' — Audesc';renderizar(p,root);root.hidden=false;$('paginaStatus').hidden=true;
  }catch(e){root.hidden=true;$('paginaStatus').hidden=false;$('paginaStatus').textContent=AudescErros.mensagem(e, 'Não foi possível carregar a página. Tente novamente.');}
 }
 window.AudescPaginas={renderizar};navegacao();pagina();
})();
