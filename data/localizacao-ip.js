(function(root){
 'use strict';
 async function identificar({api,aplicar,cancelado=()=>false,fetchImpl=fetch,timeoutMs=4000}){
  let parcial=null;
  const fontes=[
   {nome:'servidor',url:api+'/localizacao-aproximada',ler:j=>j.ok?(j.localizacao||j):null},
   {nome:'ipapi',url:'https://ipapi.co/json/',ler:j=>!j.error?{pais_codigo:j.country_code||j.country,unidade_codigo:j.region_code,unidade_nome:j.region}:null},
   {nome:'ipwho',url:'https://ipwho.is/',ler:j=>j.success!==false?{pais_codigo:j.country_code,unidade_codigo:j.region_code,unidade_nome:j.region}:null}
  ];
  for(const fonte of fontes){
   if(cancelado())return {ok:false,cancelado:true};
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
   try{
    const r=await fetchImpl(fonte.url,{headers:{Accept:'application/json'},cache:'no-store',signal:controller.signal});
    if(!r.ok)continue;const loc=fonte.ler(await r.json());
    if(cancelado())return {ok:false,cancelado:true};
    if(!loc?.pais_codigo)continue;
    const resultado=aplicar(loc)||{};
    if(!resultado.pais)continue;
    const achado={ok:true,completa:!!resultado.unidade,fonte:fonte.nome,localizacao:loc};
    if(achado.completa)return achado;
    if(!parcial)parcial=achado;
   }catch(_){}finally{clearTimeout(timer);}
  }
  if(cancelado())return {ok:false,cancelado:true};
  if(parcial){aplicar(parcial.localizacao);return parcial;}
  return {ok:false};
 }
 const api={identificar};root.AudescLocalizacaoIp=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:{});
