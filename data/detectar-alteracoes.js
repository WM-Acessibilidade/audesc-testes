(function(global){
 'use strict';
 function retrato(root,extra){
  return JSON.stringify({campos:[...root.querySelectorAll('input,textarea,select')].map((el,i)=>{
   const tipo=String(el.type||el.tagName).toLowerCase();
   const valor=tipo==='checkbox'||tipo==='radio'?!!el.checked:tipo==='file'?[...(el.files||[])].map(f=>[f.name,f.size,f.lastModified]):el.multiple?[...el.options].filter(o=>o.selected).map(o=>o.value):el.value;
   return [el.id||el.name||i,tipo,valor];
  }),extra:extra?extra():null});
 }
 function iniciar({root,button,extra,isBusy=()=>false,onChange=()=>{},schedule=setInterval,unschedule=clearInterval}){
  const original=retrato(root,extra);let ativo=true;
  function verificar(){if(!ativo)return false;const mudou=retrato(root,extra)!==original;button.disabled=isBusy()||!mudou;onChange(mudou);return mudou;}
  const eventos=['input','change','focusout'];eventos.forEach(e=>root.addEventListener(e,verificar));
  const timer=schedule(verificar,300);verificar();
  return {verificar,destruir(){ativo=false;unschedule(timer);eventos.forEach(e=>root.removeEventListener(e,verificar));}};
 }
 const api={iniciar,retrato};global.AudescAlteracoes=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:{});
