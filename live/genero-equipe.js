(function(root){
 'use strict';
 const normalizar=valor=>valor==='feminino'?'feminino':'masculino';
 const rotulo=(papel,genero)=> (papel==='consultor'?'Consultor':'Audiodescritor')+(normalizar(genero)==='feminino'?'a':'');
 const identificar=(papel,pessoa)=>rotulo(papel,pessoa?.genero)+(pessoa?.nome?': '+pessoa.nome:'');
 function texto(valor,estado={}){
  let resultado=String(valor||'');
  for(const papel of ['audiodescritor','consultor']){
   const feminino=normalizar(estado[papel]?.genero)==='feminino';
   const termo=feminino?papel+'a':papel;
   resultado=resultado.replace(new RegExp('\\b(ao|do|pelo|o|um) ('+papel+')(?:\\(a\\))?(?![a-zá-ú])','gi'),(t,artigo,nome)=>{
    const a=feminino?({ao:'à',do:'da',pelo:'pela',o:'a',um:'uma'})[artigo.toLowerCase()]:artigo.toLowerCase();
    return (artigo[0]===artigo[0].toUpperCase()?a[0].toUpperCase()+a.slice(1):a)+' '+(nome[0]===nome[0].toUpperCase()?termo[0].toUpperCase()+termo.slice(1):termo);
   });
   resultado=resultado.replace(new RegExp('\\b'+papel+'(?:\\(a\\))?(?![a-zá-ú])','gi'),nome=>nome[0]===nome[0].toUpperCase()?termo[0].toUpperCase()+termo.slice(1):termo);
   if(feminino)resultado=resultado.replace(new RegExp('('+papel+'a(?: está)?(?: transmitindo)? )(conectado|sozinho|ativo|autorizado)(?:\\(a\\))?(?![a-zá-ú])','gi'),(t,antes,adjetivo)=>antes+adjetivo.slice(0,-1)+'a');
  }
  if(normalizar(estado.audiodescritor?.genero)==='feminino'&&normalizar(estado.consultor?.genero)==='feminino')resultado=resultado.replace('precisam estar conectados','precisam estar conectadas');
  return resultado;
 }
 const api=Object.freeze({normalizar,rotulo,identificar,texto});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AudescGenero=api;
})(typeof globalThis!=='undefined'?globalThis:window);
