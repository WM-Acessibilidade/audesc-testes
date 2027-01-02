'use strict';
(function(){
const API='https://audesc-events-api-testes.onrender.com';
const sb=supabase.createClient('https://vdtwfqnjfqswliefwccx.supabase.co',"sb_publishable_tWszpsCEaIPcM3BDbqls1A_ULBnfV_H");
const prefix='@conta:';
const isConta=senha=>typeof senha==='string'&&senha.startsWith(prefix);
async function authHeaders(papel){const {data,error}=await sb.auth.getSession();if(error||!data?.session?.access_token)throw new Error('Sessão da conta expirada. Entre novamente.');return {'x-audesc-conta':data.session.access_token,'x-audesc-papel':papel}}
async function fetchSeguro(url,opts={},senha){
 if(!isConta(senha))return fetch(url,opts);
 const u=new URL(url,location.href);if(u.origin!==API)throw new Error('Destino de autenticação inválido.');
 u.searchParams.delete('senha');u.searchParams.delete('password');
 let body=opts.body;if(typeof body==='string'){const p=JSON.parse(body);delete p.senha;delete p.password;body=JSON.stringify(p)}
 const headers=new Headers(opts.headers||{});for(const [k,v] of Object.entries(await authHeaders(senha.slice(prefix.length))))headers.set(k,v);
 return fetch(u.href,{...opts,headers,body,cache:'no-store'});
}
async function listar(email,senha,modo){
 let r;if(modo==='sala'){r=await fetch(API+'/conta/localizar-transmissao',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,senha}),cache:'no-store'});}
 else {const {data,error}=await sb.auth.signInWithPassword({email,password:senha});if(error||!data?.session)throw new Error('Não foi possível entrar com a conta. Confira as credenciais ou escolha senha da transmissão.');r=await fetch(API+'/conta/transmissoes',{headers:{Authorization:'Bearer '+data.session.access_token},cache:'no-store'});}
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Não foi possível consultar as transmissões.');return Array.isArray(j.transmissoes)?j.transmissoes:[];
}
window.AudescContaTransmissao={isConta,fetchSeguro,listar,marcador:papel=>prefix+papel};
})();