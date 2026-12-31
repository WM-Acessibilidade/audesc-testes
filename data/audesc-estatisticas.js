(function(){
 'use strict';if(window.AudescEstatisticas)return;
 const API='https://audesc-events-api-testes.onrender.com',UUID=/^[a-f0-9-]{36}$/i;
 let visitante;try{visitante=localStorage.getItem('audesc-estatisticas:visitante');}catch{}
 if(!UUID.test(visitante||'')){visitante=crypto.randomUUID();try{localStorage.setItem('audesc-estatisticas:visitante',visitante);}catch{}}
 window.AudescEstatisticas=Object.freeze({visitante});
 const original=window.fetch.bind(window);
 window.fetch=function(input,init){
  try{const url=new URL(typeof input==='string'||input instanceof URL?String(input):input.url,location.href),method=String(init?.method||input?.method||'GET').toUpperCase();
   if(url.origin===new URL(API).origin&&method==='POST'&&(/^(\/criar-evento|\/notificacoes\/(ativar|solicitar))$/.test(url.pathname)||/^\/public\/salas\/[^/]+\/participacao$/.test(url.pathname))){const headers=new Headers(init?.headers||input?.headers||{});headers.set('x-audesc-visitante',visitante);return original(input,{...init,headers});}
  }catch{}
  return original(input,init);
 };
 function registrar(){try{const parte=location.pathname.split('/').pop()||'index.html';let pagina=parte.replace(/\.html$/,'');if(pagina==='pagina'){const p=new URLSearchParams(location.search).get('id')||document.body?.dataset.pagina;if(!/^[a-z0-9_-]{1,80}$/i.test(p||''))return;pagina='pagina:'+p;}
  const evento_id=pagina==='evento'?new URLSearchParams(location.search).get('id'):null;
  original(API+'/public/estatisticas/acesso',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:crypto.randomUUID(),pagina,evento_id,visitante}),keepalive:true}).catch(()=>{});
 }catch{}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',registrar,{once:true});else registrar();
 window.addEventListener('pageshow',event=>{if(event.persisted)registrar();});
})();
