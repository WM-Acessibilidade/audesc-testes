(function(root){
 'use strict';
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const orcamento='Seu orçamento está sendo preparado pela equipe Audesc e será disponibilizado em breve.';
 function manual(calculo){return !!calculo&&calculo.pagamentos_ativos===false;}
 function aviso(calculo){
  const c=calculo?.cobranca_evento||{};
  if(c.modo==='link'){
   let u;try{u=new URL(c.link);}catch(_){return '<div class="msg error">O link de cobrança não está disponível. Entre em contato com a equipe Audesc.</div>';}
   if(u.protocol!=='https:'||u.username||u.password)return '<div class="msg error">O link de cobrança não está disponível. Entre em contato com a equipe Audesc.</div>';
   return '<div class="msg"><p>A equipe Audesc disponibilizou o link de cobrança deste evento.</p><p><a class="acessar-pagamento" href="'+escape(u.href)+'" rel="noopener noreferrer">Acessar pagamento</a></p><p>A confirmação será feita pela administração após a verificação do pagamento.</p></div>';
  }
  if(c.modo==='instrucoes')return '<section class="msg" aria-label="Instruções de pagamento"><h3>Instruções de pagamento</h3><p style="white-space:pre-wrap">'+escape(c.instrucoes)+'</p><p>A confirmação será feita pela administração após a verificação do pagamento.</p></section>';
  return '<div class="msg"><p><strong>'+orcamento+'</strong></p><p>Você receberá as orientações pelo e-mail informado no cadastro.</p></div>';
 }
 root.AudescCobrancaPagamento={manual,aviso};
 if(typeof module==='object'&&module.exports)module.exports={manual,aviso};
})(typeof window==='object'?window:{});
