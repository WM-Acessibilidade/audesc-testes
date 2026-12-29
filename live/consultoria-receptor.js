(function(root){
 'use strict';const G=root.AudescGenero;let contexto=null;
 const API=()=>root.AUDESC_CONFIG.tokenEndpoint.replace(/\/token$/,'');
 async function atualizar(){const c=contexto;if(!c)return;try{const r=await fetch(API()+'/public/salas/'+encodeURIComponent(c.sala)+'/consultoria',{headers:{Authorization:'Bearer '+c.token},cache:'no-store'});if(!r.ok)return;const j=await r.json();if(contexto!==c)return;c.ativo=!!j.habilitado;const co=j.estado?.consultor;root.dispatchEvent(new CustomEvent('audesc-equipe-atualizada',{detail:j.estado||{}}));let badge=document.getElementById('consultorBadge');if(!badge){badge=document.createElement('span');badge.id='consultorBadge';badge.className='badge';badge.style.display='block';badge.style.flexBasis='100%';badge.hidden=true;document.getElementById('transmitterBadge').insertAdjacentElement('afterend',badge);}badge.hidden=!co;badge.textContent=co?G.identificar('consultor',co):'';}catch{}}
 root.AudescConsultoriaOuvinte={
  iniciar(sala,token,nome,mensagem){if(contexto)clearInterval(contexto.timer);contexto={sala,token,nome,mensagem,ativo:false};atualizar();contexto.timer=setInterval(atualizar,10000);},
  ativo:()=>!!contexto?.ativo,
  async enviar(payload){const c=contexto;if(!c?.ativo)return false;try{const r=await fetch(API()+'/consultoria/mensagem-ouvinte',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.token},body:JSON.stringify({sala:c.sala,nome:c.nome,tipo:payload.type,texto:payload.text}),cache:'no-store'});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Não foi possível enviar a mensagem.');c.mensagem('Você','Mensagem enviada.'+(j.aviso?' '+j.aviso:''));}catch(e){c.mensagem('Sistema',e.message);}return true;},
  parar(){if(contexto)clearInterval(contexto.timer);contexto=null;const badge=document.getElementById('consultorBadge');if(badge)badge.hidden=true;}
 };
})(window);
