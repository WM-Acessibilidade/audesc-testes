(function(root){
 'use strict';
 function montar(card,ev,api){
  const box=document.createElement('fieldset');box.className='cobranca-evento-box';
  const prefix='cobranca-'+ev.id;
  box.innerHTML=`<legend>Cobrança deste evento</legend>
   <label for="${prefix}-modo">Forma de cobrança</label>
   <select id="${prefix}-modo" class="cobranca-modo" disabled>
    <option value="geral">Usar configuração geral do país</option>
    <option value="preparando">Orçamento em preparação</option>
    <option value="mercadopago">Mercado Pago</option><option value="paddle">Paddle</option>
    <option value="link">Link de cobrança</option><option value="instrucoes">Instruções de pagamento (por exemplo, Pix)</option>
   </select>
   <div class="cobranca-moeda-box" hidden><label for="${prefix}-moeda">Moeda da cobrança (código de três letras, como BRL ou USD)</label><input id="${prefix}-moeda" class="cobranca-moeda" maxlength="3" autocomplete="off"></div>
   <div class="cobranca-link-box" hidden><label for="${prefix}-link">Link de cobrança HTTPS</label><input id="${prefix}-link" class="cobranca-link" type="url" maxlength="2048" autocomplete="off"></div>
   <div class="cobranca-instrucoes-box" hidden><label for="${prefix}-instrucoes">Instruções de pagamento para o responsável pelo evento</label><textarea id="${prefix}-instrucoes" class="cobranca-instrucoes" maxlength="5000"></textarea></div>
   <p>Esta cobrança tem prioridade sobre a configuração geral. Links e instruções não confirmam o pagamento automaticamente.</p>
   <label for="${prefix}-mensagem">Mensagem para o responsável</label><textarea id="${prefix}-mensagem" class="cobranca-mensagem" maxlength="5000" disabled></textarea>
   <p class="cobranca-destinatario"></p>
   <label for="${prefix}-enviar"><input id="${prefix}-enviar" class="cobranca-enviar" type="checkbox" style="width:auto" disabled> Enviar aviso por e-mail ao responsável ao salvar</label>
   <button type="button" class="cobranca-salvar ok" disabled>Salvar cobrança do evento</button>
   <p class="cobranca-status status" role="status" aria-live="polite">Carregando cobrança do evento...</p>`;
  const anchor=card.querySelector('.agenda-box');if(anchor)anchor.before(box);else card.appendChild(box);
  const q=s=>box.querySelector(s),modo=q('.cobranca-modo'),save=q('.cobranca-salvar'),st=q('.cobranca-status');
  let geral={},avisoId=null;
  const mensagem=q('.cobranca-mensagem'),enviar=q('.cobranca-enviar');
  function campos(){
   for(const [name,on] of [['moeda',['mercadopago','paddle'].includes(modo.value)],['link',modo.value==='link'],['instrucoes',modo.value==='instrucoes']]){
    q('.cobranca-'+name+'-box').hidden=!on;q('.cobranca-'+name).disabled=!on;
   }
  }
  function preencher(data){
   const cfg=data.cobranca||{modo:'geral'};geral=data.configuracao_geral||{};
   modo.value=cfg.modo||'geral';q('.cobranca-moeda').value=cfg.moeda||geral.moeda||'BRL';
   q('.cobranca-link').value=cfg.link||'';q('.cobranca-instrucoes').value=cfg.instrucoes||'';mensagem.value=cfg.mensagem_aviso||data.mensagem_padrao||'Olá! A cobrança referente ao evento já está disponível. Acesse Meus Eventos e clique em Pagar para consultar os valores e as orientações de pagamento.';q('.cobranca-destinatario').textContent='Destinatário: '+(data.email_responsavel||ev.email_usuario||'e-mail do responsável pelo evento');campos();
  }
  modo.addEventListener('change',()=>{if(modo.value==='mercadopago')q('.cobranca-moeda').value='BRL';campos();st.textContent='Alteração ainda não salva.';});
  box.addEventListener('input',()=>{avisoId=null;});box.addEventListener('change',()=>{avisoId=null;});
  save.addEventListener('click',async()=>{
   const body={modo:modo.value,moeda:q('.cobranca-moeda').value.trim().toUpperCase(),link:q('.cobranca-link').value.trim(),instrucoes:q('.cobranca-instrucoes').value.trim(),mensagem_aviso:mensagem.value.trim(),enviar_aviso:enviar.checked===true};
   if(body.enviar_aviso){if(!body.mensagem_aviso){st.textContent='Preencha a mensagem antes de enviar o aviso.';st.className='cobranca-status status error';mensagem.focus();return;}avisoId=avisoId||root.crypto.randomUUID();body.aviso_id=avisoId;}
   box.querySelectorAll('input,select,textarea,button').forEach(el=>{el.disabled=true;});st.textContent='Salvando cobrança...';st.className='cobranca-status status';
   try{const data=await api('/admin/eventos/'+encodeURIComponent(ev.id)+'/cobranca',{method:'PATCH',body:JSON.stringify(body)});preencher(data);if(data.aviso_email?.solicitado){if(data.aviso_email.ok){enviar.checked=false;avisoId=null;st.textContent='Cobrança salva e aviso enviado por e-mail ao responsável.';st.className='cobranca-status status success';}else{st.textContent='Cobrança salva, mas não foi possível confirmar o envio do aviso. Você pode tentar enviar novamente.';st.className='cobranca-status status error';}}else{st.textContent='Cobrança salva. Nenhum aviso por e-mail foi enviado.';st.className='cobranca-status status success';}}
   catch(e){st.textContent='Erro ao salvar cobrança: '+AudescErros.mensagem(e);st.className='cobranca-status status error';}
   finally{box.querySelectorAll('input,select,textarea,button').forEach(el=>{el.disabled=false;});campos();}
  });
  const ready=api('/admin/eventos/'+encodeURIComponent(ev.id)+'/cobranca').then(data=>{preencher(data);modo.disabled=false;save.disabled=false;mensagem.disabled=false;enviar.disabled=false;enviar.checked=false;st.textContent='Cobrança carregada. O aviso por e-mail está desmarcado.';}).catch(e=>{st.textContent='Não foi possível carregar a cobrança: '+AudescErros.mensagem(e)+'. Atualize a página para tentar novamente.';st.className='cobranca-status status error';});
  return {box,ready};
 }
 root.AudescCobrancaAdmin={montar};
})(window);
