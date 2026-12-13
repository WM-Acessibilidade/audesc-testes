(function(){
 'use strict';
 const links=Array.from(document.querySelectorAll('[data-audesc-guia]'));
 if(!links.length)return;
 fetch('https://audesc-events-api-testes.onrender.com/public/guias',{cache:'no-store'})
 .then(async r=>{if(!r.ok)throw Error('Guias indisponíveis');return r.json();})
 .then(j=>{if(!Array.isArray(j.guias))return;for(const a of links){const guia=j.guias.find(g=>g.id===a.dataset.audescGuia);a.hidden=!guia;if(guia)a.textContent=guia.nome_link;}})
 .catch(()=>{/* Uma falha na consulta dos guias não interfere na transmissão ou recepção. */});
})();
