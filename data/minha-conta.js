'use strict';
(function(){
const sb=supabase.createClient('https://vdtwfqnjfqswliefwccx.supabase.co',"sb_publishable_tWszpsCEaIPcM3BDbqls1A_ULBnfV_H");
const $=id=>document.getElementById(id), message=t=>{$('conta-status').textContent=t};
const roles=()=>Array.from(document.querySelectorAll('input[name="perfil"]:checked')).map(el=>el.value);
const dests=new Set(['meus-eventos.html','cadastrar-evento.html']);
const next=new URLSearchParams(location.search).get('retorno');
let user=null, profile=null, pendingEmail='', saving=false;
const emailRedirectTo=location.origin+location.pathname+(dests.has(next)?'?retorno='+encodeURIComponent(next):'');
function show(id,yes){$(id).hidden=!yes}
function toggleOther(){const yes=roles().includes('outro');show('conta-outro-box',yes);$('conta-outro').required=yes}
const locais=window.AUDESC_LOCAIS;
for(const country of locais.nomesPaises(true)){ $('conta-pais').add(new Option(country,country));}
function units(value=''){const s=$('conta-unidade');s.replaceChildren(new Option('Não informada',''));for(const u of locais.opcoesUnidades($('conta-pais').value)){s.add(new Option(u.texto,u.valor));}s.disabled=s.options.length===1;s.value=value;}
$('conta-pais').onchange=()=>units();
document.querySelectorAll('input[name="perfil"]').forEach(el=>el.onchange=toggleOther);
function fill(p){$('conta-nome').value=p?.nome||'';$('conta-telefone').value=p?.telefone||'';$('conta-pais').value=p?.pais||'';units(p?.unidade||'');$('conta-idioma').value=p?.idioma||'pt';document.querySelectorAll('input[name="perfil"]').forEach(el=>el.checked=(p?.perfis||[]).includes(el.value));$('conta-outro').value=p?.outro_perfil||'';$('conta-comunicacoes').checked=p?.comunicacoes===true;toggleOther()}
async function refresh(){
try{const {data,error}=await sb.auth.getUser();user=data?.user||null;
if(error||!user||!user.email_confirmed_at||user.is_anonymous){user=null;show('conta-login',true);show('conta-perfil',false);message('Entre com e-mail e senha ou confirme seu e-mail.');return;}
$('conta-email-verificado').textContent='E-mail confirmado: '+user.email;
const result=await sb.from('audesc_perfis_usuarios').select('nome,telefone,pais,unidade,idioma,perfis,outro_perfil,comunicacoes').eq('user_id',user.id).maybeSingle();
if(result.error)throw result.error;profile=result.data;fill(profile);show('conta-login',false);show('conta-perfil',true);message(profile?'Sessão ativa. Você pode editar seus dados.':'E-mail confirmado. Preencha seu perfil e defina uma senha pessoal.');
}catch{show('conta-perfil',false);show('conta-login',true);message('Não foi possível carregar a conta. Tente novamente.')}
}
function bind(id,fn){$(id).addEventListener('submit',async e=>{e.preventDefault();if(saving)return;saving=true;const btn=e.currentTarget.querySelector('button[type=submit]');btn.disabled=true;try{await fn();}catch{message('Não foi possível concluir a operação. Confira os dados ou tente novamente mais tarde.')}finally{saving=false;btn.disabled=false;}})}
bind('conta-login-form',async()=>{const password=$('conta-senha').value;const {error}=await sb.auth.signInWithPassword({email:$('conta-email').value.trim(),password});$('conta-senha').value='';if(error){message('Não foi possível entrar. Confira e-mail e senha ou confirme seu e-mail para recuperar o acesso.');return;}if(dests.has(next)){location.replace(next);return;}await refresh()});
bind('conta-otp-form',async()=>{pendingEmail=$('conta-confirmar-email').value.trim();const {error}=await sb.auth.signInWithOtp({email:pendingEmail,options:{shouldCreateUser:true,emailRedirectTo}});if(error)throw error;show('conta-token-form',true);message('Se o endereço puder receber mensagens, confira o link e o código enviados.');$('conta-token').focus()});
bind('conta-token-form',async()=>{if(!pendingEmail)return;const {error}=await sb.auth.verifyOtp({email:pendingEmail,token:$('conta-token').value,type:'email'});if(error){message('Código inválido ou expirado. Solicite novo código.');return;}await refresh()});
bind('conta-perfil-form',async()=>{if(!user)return;const perfis=roles();if(!perfis.length){message('Selecione ao menos um perfil de atuação.');document.querySelector('input[name=perfil]').focus();return;}const telefone=$('conta-telefone').value.trim().replace(/[\s().-]/g,'');if(telefone&&!/^\+[1-9][0-9]{6,14}$/.test(telefone)){message('Informe o telefone com código internacional, seguido do número.');$('conta-telefone').focus();return;}
const dados={nome:$('conta-nome').value.trim(),telefone:telefone||null,pais:$('conta-pais').value,unidade:$('conta-unidade').value,idioma:$('conta-idioma').value,perfis,outro_perfil:perfis.includes('outro')?$('conta-outro').value.trim():'',comunicacoes:$('conta-comunicacoes').checked};
const q=profile?sb.from('audesc_perfis_usuarios').update(dados).eq('user_id',user.id):sb.from('audesc_perfis_usuarios').insert({user_id:user.id,...dados});
const {data,error}=await q.select('user_id').single();if(error||data?.user_id!==user.id)throw error||new Error();profile=dados;message('Dados da conta salvos.');});
bind('conta-password-form',async()=>{if(!user)return;const password=$('conta-nova-senha').value;if(password!==$('conta-confirmar-senha').value){message('As senhas não coincidem.');$('conta-confirmar-senha').focus();return;}if(new TextEncoder().encode(password).length>72){message('Use uma senha com até 72 bytes.');return;}const {error}=await sb.auth.updateUser({password});$('conta-nova-senha').value='';$('conta-confirmar-senha').value='';if(error){message('Não foi possível alterar a senha. Saia e confirme novamente seu e-mail antes de tentar.');return;}message('Senha pessoal salva. Você pode entrar usando e-mail e senha.');});
$('conta-sair').onclick=async()=>{const {error}=await sb.auth.signOut({scope:'local'});if(error){message('Não foi possível sair.');return;}user=null;profile=null;fill(null);await refresh();$('conta-email').focus()};
refresh();
})();