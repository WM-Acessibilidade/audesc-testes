
const API_URL='https://audesc-events-api-testes.onrender.com';
let ADMIN_TOKEN='';

function status(id,msg,cls){const el=document.getElementById(id);el.textContent=msg;el.className='status'+(cls?' '+cls:'')}
function val(v){return v==null?'':String(v)}
async function api(path, options={}){
  const headers=Object.assign({'Content-Type':'application/json','x-admin-token':ADMIN_TOKEN}, options.headers||{});
  const res=await fetch(API_URL+path,Object.assign({},options,{headers}));
  const json=await res.json().catch(()=>({}));
  if(!res.ok) throw AudescErros.resposta(new Error(json.error||'Erro na API'), json, res.status);
  return json;
}

const unidadesAdministrativas = window.AUDESC_UNIDADES_ADMINISTRATIVAS || {};


function paisesAdminOptions(valorAtual){
  const paises = window.AUDESC_LOCAIS?.nomesPaises(true) || ['Brasil','Outros','Internacional'];
  return paises.map(p => `<option value="${attr(p)}" ${p === valorAtual ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('');
}
function rotuloLocal(pais){ return pais === 'Internacional' ? 'Origem da transmissão' : (unidadesAdministrativas[pais]?.rotulo || 'Local'); }

function rotuloResumoLocal(pais){
  return pais === 'Internacional' ? 'Origem da transmissão' : (unidadesAdministrativas[pais]?.rotulo || 'Local');
}

function nomeLocal(pais, valor){
  if(!valor) return '';
  const dados = unidadesAdministrativas[pais];
  if(!dados) return valor;
  for(const item of dados.opcoes){
    if(Array.isArray(item) && item[0] === valor) return `${item[1]} (${item[0]})`;
    if(!Array.isArray(item) && item === valor) return item;
  }
  return valor;
}
function locaisAdminOptions(pais, valorAtual){
  const dados = unidadesAdministrativas[pais];
  if(!dados) return '<option value="">Não se aplica</option>';
  let out = '<option value="">Selecione</option>';
  for(const item of dados.opcoes){
    const valor = Array.isArray(item) ? item[0] : item;
    const texto = Array.isArray(item) ? `${item[1]} (${item[0]})` : item;
    out += `<option value="${attr(valor)}" ${valor === valorAtual ? 'selected' : ''}>${escapeHtml(texto)}</option>`;
  }
  return out;
}


function textoSelecionado(select){
  if(!select || select.selectedIndex < 0) return '';
  return select.options[select.selectedIndex].textContent.trim();
}
function codigoPaisISO(pais){return window.AUDESC_LOCAIS?.codigoPaisISO(pais) || '';}
function codigoUnidadeLocalAdmin(pais, uf, ufTexto){return window.AUDESC_LOCAIS?.codigoUnidade(pais, uf, ufTexto) || uf || '';}
function contextoBuscaEnderecoAdmin(card){
  const paisSelect=card.querySelector('[data-field="pais"]');
  const ufSelect=card.querySelector('[data-field="uf"]');
  const origemSelect=card.querySelector('[data-field="origem_transmissao"]');
  const pais=paisSelect?.value || '';
  const origem=origemSelect?.value || '';
  const paisReferencia=pais === 'Internacional' ? origem : pais;
  const uf=ufSelect?.disabled ? '' : (ufSelect?.value || '');
  const ufTexto=ufSelect?.disabled ? '' : textoSelecionado(ufSelect);
  const paisCodigo=codigoPaisISO(paisReferencia);
  const unidadeCodigo=pais === 'Internacional' ? '' : codigoUnidadeLocalAdmin(paisReferencia,uf,ufTexto);
  return {pais:paisReferencia || pais,uf,ufTexto,paisCodigo,unidadeCodigo};
}
async function buscarCoordenadasAdmin(card){
  const localInput=card.querySelector('[data-field="local_evento"]');
  const latInput=card.querySelector('[data-field="latitude"]');
  const lonInput=card.querySelector('[data-field="longitude"]');
  const st=card.querySelector('.localizacaoAdminStatus');
  const q=(localInput?.value || '').trim();
  if(!q){ if(st){st.textContent='Informe o nome ou endereço do local.'; st.className='status localizacaoAdminStatus error';} return; }
  const ctx=contextoBuscaEnderecoAdmin(card);
  const params=new URLSearchParams({q,pais:ctx.pais||'',uf:ctx.uf||'',ufTexto:ctx.ufTexto||'',paisCodigo:ctx.paisCodigo||'',unidadeCodigo:ctx.unidadeCodigo||''});
  if(st){st.textContent='Buscando coordenadas pelo endereço...'; st.className='status localizacaoAdminStatus';}
  try{
    const r=await fetch(API_URL+'/geocode?'+params.toString());
    const j=await r.json().catch(()=>({}));
    if(!r.ok) throw AudescErros.resposta(new Error(j.error || 'Não foi possível buscar as coordenadas.'), j, r.status);
    const info=j.resultado || {};
    if(!Number.isFinite(Number(info.lat)) || !Number.isFinite(Number(info.lon))) throw new Error('A busca não retornou coordenadas válidas.');
    latInput.value=Number(info.lat).toFixed(6);
    lonInput.value=Number(info.lon).toFixed(6);
    if(st){st.textContent='Coordenadas encontradas. Confira se correspondem ao local correto antes de salvar.'; st.className='status localizacaoAdminStatus success';}
  }catch(e){
    if(st){st.textContent='Erro: '+(AudescErros.mensagem(e, 'não foi possível buscar as coordenadas.')); st.className='status localizacaoAdminStatus error';}
  }
}

function nomeServicoAdmin(s){ return window.AUDESC_SERVICOS?.nome(s) || s || '—'; }


function servicoDependeAgenda(servico){ return !!(window.AUDESC_SERVICOS?.requerAgenda(servico) ?? ['audesc_com_audiodescritor','somente_audiodescritor','somente_consultor'].includes(servico || '')); }
function formatarMoedaAdmin(valor, moeda){
  const n=Number(valor || 0);
  const currency=moeda || 'BRL';
  try{return n.toLocaleString('pt-BR',{style:'currency',currency});}catch{return String(n.toFixed(2));}
}
function moedaEventoAdmin(ev){
  const pais=(ev.pais === 'Internacional' ? ev.origem_transmissao : ev.pais) || '';
  if(pais === 'Brasil') return 'BRL';
  if(pais === 'Portugal') return 'EUR';
  return 'USD';
}
function agendaOptions(valorAtual){
  const atual=valorAtual || 'pendente';
  const opcoes=[['pendente','Pendente: verificar disponibilidade'],['disponivel','Disponível: liberar pagamento'],['indisponivel','Indisponível: impossibilidade do serviço']];
  return opcoes.map(([v,t])=>`<option value="${v}" ${v===atual?'selected':''}>${escapeHtml(t)}</option>`).join('');
}
async function carregarValorAgenda(card,id){
  const st=card.querySelector('.agendaAdminStatus');
  const sugerido=card.querySelector('[data-field="valor_sugerido_agenda"]');
  const final=card.querySelector('[data-field="valor_final_agenda"]');
  if(!st || !sugerido || !final) return;
  st.textContent='Calculando valor sugerido pela precificação...';
  st.className='status agendaAdminStatus';
  try{
    const data=await api('/admin/eventos/'+id+'/valor-agenda');
    sugerido.value=Number(data.valor_sugerido_agenda || 0).toFixed(2);
    if(!final.value) final.value=Number(data.valor_final_agenda || data.valor_sugerido_agenda || 0).toFixed(2);
    const moeda=data.moeda || 'BRL';
    st.textContent='Valor sugerido: '+formatarMoedaAdmin(data.valor_sugerido_agenda,moeda)+'. Edite o valor final, se necessário, antes de confirmar a agenda.';
    st.className='status agendaAdminStatus success';
  }catch(e){
    st.textContent='Erro ao calcular valor sugerido: '+AudescErros.mensagem(e);
    st.className='status agendaAdminStatus error';
  }
}
async function salvarAgendaAdmin(id,card){
  const st=card.querySelector('.agendaAdminStatus');
  const body={
    status_agenda:card.querySelector('[data-field="status_agenda"]')?.value || 'pendente',
    observacao_agenda:card.querySelector('[data-field="observacao_agenda"]')?.value || '',
    valor_final_agenda:card.querySelector('[data-field="valor_final_agenda"]')?.value || ''
  };
  if(st){st.textContent='Salvando agenda e valor final...'; st.className='status agendaAdminStatus';}
  try{
    const data=await api('/admin/eventos/'+id+'/agenda',{method:'PATCH',body:JSON.stringify(body)});
    if(st){
      const moeda=moedaEventoAdmin(data.evento || {});
      st.textContent='Agenda salva. Valor final para pagamento: '+formatarMoedaAdmin(data.valor_final_agenda,moeda)+'.';
      st.className='status agendaAdminStatus success';
    }
    await loadEvents();
  }catch(e){
    if(st){st.textContent='Erro: '+AudescErros.mensagem(e); st.className='status agendaAdminStatus error';}
  }
}

function servicosAdminOptions(valorAtual){
  const servicos = [
    ['audesc_transmissao','Transmissão Audesc (transmissor e receptores)'],
    ['divulgacao_gratuita','Somente divulgação no Audesc'],
    ['audesc_com_audiodescritor','Serviço completo - Audesc + audiodescritor'],
    ['somente_audiodescritor','Audiodescritor'],
    ['somente_consultor','Consultor']
  ];
  return servicos.map(([valor,texto]) => `<option value="${attr(valor)}" ${valor === valorAtual ? 'selected' : ''}>${escapeHtml(texto)}</option>`).join('');
}

function ouvintesAdminOptions(valorAtual){
  const valores = ['10','20','30','40','60','80','100','120','150','200','300'];
  return valores.map(v => `<option value="${v}" ${v === String(valorAtual || '') ? 'selected' : ''}>${v} ouvintes</option>`).join('');
}

function origemTransmissaoOptions(valorAtual){
  const paises = [''].concat(window.AUDESC_LOCAIS?.nomesPaises(false) || ['Brasil']);
  return paises.map(p => `<option value="${attr(p)}" ${p === (valorAtual || '') ? 'selected' : ''}>${escapeHtml(p || 'Selecione')}</option>`).join('');
}


function atualizarLocalAdmin(card){
  const pais = card.querySelector('[data-field="pais"]');
  const local = card.querySelector('[data-field="uf"]');
  const label = card.querySelector('.local-admin-label');
  const localBox = card.querySelector('.uf-admin-box');
  const origemBox = card.querySelector('.origem-admin-box');
  const origem = card.querySelector('[data-field="origem_transmissao"]');
  if(!pais || !local || !label) return;

  const atual = local.value;
  label.textContent = rotuloLocal(pais.value);
  local.innerHTML = locaisAdminOptions(pais.value, atual);

  if(pais.value === 'Internacional'){
    local.value = '';
    local.disabled = true;
    if(localBox) localBox.classList.add('hidden');
    if(origemBox) origemBox.classList.remove('hidden');
    if(origem){ origem.disabled = false; origem.required = true; }
  }else{
    if(localBox) localBox.classList.remove('hidden');
    if(origemBox) origemBox.classList.add('hidden');
    if(origem){ origem.value=''; origem.disabled=true; origem.required=false; }

    if(pais.value === 'Outros'){
      local.value = '';
      local.disabled = true;
    } else {
      local.disabled = false;
      if([...local.options].some(o => o.value === atual)) local.value = atual;
    }
  }

  ajustarCamposAdmin(card);
}

function ajustarCamposAdmin(card){
  const servico = card.querySelector('[data-field="tipo_servico"]')?.value || '';
  const tipoEventoBox = card.querySelector('.tipo-evento-admin-box');
  const duracaoBox = card.querySelector('.duracao-admin-box');
  const ouvintesBox = card.querySelector('.ouvintes-admin-box');
  const tipoEvento = card.querySelector('[data-field="tipo_evento"]');
  const duracao = card.querySelector('[data-field="duracao_horas"]');
  const ouvintes = card.querySelector('[data-field="max_ouvintes"]');

  const divulgacao = window.AUDESC_SERVICOS?.somenteDivulgacao(servico) ?? (servico === 'divulgacao_gratuita');
  const somenteProfissional = window.AUDESC_SERVICOS?.somenteProfissional(servico) ?? (servico === 'somente_audiodescritor' || servico === 'somente_consultor');

  if(divulgacao){
    if(tipoEvento) tipoEvento.value = 'publico';
    if(tipoEventoBox) tipoEventoBox.classList.add('hidden');
    if(duracaoBox) duracaoBox.classList.add('hidden');
    if(ouvintesBox) ouvintesBox.classList.add('hidden');
    if(duracao) duracao.disabled = true;
    if(ouvintes) ouvintes.disabled = true;
  }else{
    if(tipoEventoBox) tipoEventoBox.classList.remove('hidden');
    if(duracaoBox) duracaoBox.classList.remove('hidden');
    if(duracao) duracao.disabled = false;

    if(somenteProfissional){
      if(ouvintesBox) ouvintesBox.classList.add('hidden');
      if(ouvintes) ouvintes.disabled = true;
    }else{
      if(ouvintesBox) ouvintesBox.classList.remove('hidden');
      if(ouvintes) ouvintes.disabled = false;
    }
  }
}

function renderEvent(ev){
  const card=document.createElement('section');
  const createdAt = ev.created_at ? new Date(ev.created_at) : null;
  const olderThan2Days = createdAt && ((Date.now() - createdAt.getTime()) > 2*24*60*60*1000);
  card.className='card' + (ev.status_publicacao==='pendente' && olderThan2Days ? ' urgent' : '');
  const badgeClass = 'badge-' + (ev.status_publicacao || 'pendente');
  const ageInfo = createdAt ? 'Criado em: ' + createdAt.toLocaleString('pt-BR') : '';
  card.innerHTML=`
    <h3>${escapeHtml(ev.titulo_publicado||ev.titulo_original||'Sem título')}</h3>
    <p>
      <span class="badge ${badgeClass}">${ev.status_publicacao||'sem status'}</span>
      <span class="badge">${nomeServicoAdmin(ev.tipo_servico)}</span>
      <span class="badge">${ev.tipo_evento||''}</span>
    </p>
    <p class="small">ID: ${ev.id}<br>${ageInfo}${olderThan2Days && ev.status_publicacao==='pendente' ? '<br><strong>Atenção: pendente há mais de 2 dias.</strong>' : ''}</p>
    <div class="grid">
      <div><strong>Serviço:</strong> ${nomeServicoAdmin(ev.tipo_servico)}</div>
      <div><strong>Evento:</strong> ${ev.tipo_evento||''}</div>
      <div><strong>Publicação:</strong> ${ev.status_publicacao||''}</div>
      <div><strong>Pagamento:</strong> ${ev.status_pagamento||''}</div>${servicoDependeAgenda(ev.tipo_servico) ? `<div><strong>Agenda:</strong> ${ev.status_agenda || 'pendente'}</div><div><strong>Valor final de agenda:</strong> ${ev.valor_final_agenda != null ? formatarMoedaAdmin(ev.valor_final_agenda, moedaEventoAdmin(ev)) : 'a definir'}</div>` : ''}
      <div><strong>Operação:</strong> ${ev.status_operacao||''}</div>
      <div><strong>E-mail:</strong> ${ev.email_usuario||''}</div><div><strong>País:</strong> ${ev.pais||''}</div>${ev.pais === 'Internacional' ? `<div><strong>Origem da transmissão:</strong> ${ev.origem_transmissao||''}</div>` : ''}<div><strong>${rotuloResumoLocal(ev.pais)}:</strong> ${nomeLocal(ev.pais, ev.uf) || ''}${ev.pais ? ' — ' + escapeHtml(ev.pais) : ''}</div>
      <div><strong>Local do evento:</strong> ${escapeHtml(ev.local_evento || '')}</div>
      <div><strong>Latitude:</strong> ${ev.latitude ?? ''}</div>
      <div><strong>Longitude:</strong> ${ev.longitude ?? ''}</div>
      <div><strong>Data e horário:</strong> ${formatarData(ev.data_evento)}</div>
      <div><strong>Horas de transmissão:</strong> ${ev.duracao_horas || ''}</div>
      <div><strong>Máximo de ouvintes:</strong> ${ev.max_ouvintes || ''}</div>
    </div>
    <label>Título publicado</label>
    <input data-field="titulo_publicado" value="${attr(ev.titulo_publicado||ev.titulo_original||'')}">
    <label>Descrição publicada</label>
    <textarea data-field="descricao_publicada">${escapeHtml(ev.descricao_publicada||ev.descricao_original||'')}</textarea>
    <div class="grid">
      <div><label>Status publicação</label><select data-field="status_publicacao">
        ${opt('pendente',ev.status_publicacao)}${opt('aprovado',ev.status_publicacao)}${opt('rejeitado',ev.status_publicacao)}${opt('removido',ev.status_publicacao)}
      </select></div>
      <div><label>Status pagamento</label><select data-field="status_pagamento">
        ${opt('pendente',ev.status_pagamento)}${opt('pago',ev.status_pagamento)}${opt('cancelado',ev.status_pagamento)}${opt('dispensado',ev.status_pagamento)}
      </select></div>
      <div><label>Tipo de solicitação</label><select data-field="tipo_servico" class="servico-admin-select">
        ${servicosAdminOptions(ev.tipo_servico || 'audesc_transmissao')}
      </select></div>
      <div class="tipo-evento-admin-box"><label>Visibilidade</label><select data-field="tipo_evento">
        ${opt('publico',ev.tipo_evento)}${opt('privado',ev.tipo_evento)}
      </select></div>
    </div>
    ${servicoDependeAgenda(ev.tipo_servico) ? `
    <section class="agenda-box" aria-label="Agenda e valor do profissional">
      <h4>Agenda e valor do profissional</h4>
      <p class="small">Confira o valor sugerido pela precificação, edite o valor final se necessário e só depois confirme a disponibilidade de agenda.</p>
      <div class="grid">
        <div><label>Status da agenda</label><select data-field="status_agenda">
          ${agendaOptions(ev.status_agenda || 'pendente')}
        </select></div>
        <div><label>Valor sugerido pela precificação</label><input data-field="valor_sugerido_agenda" value="${attr(ev.valor_sugerido_agenda ?? '')}" inputmode="decimal" readonly></div>
        <div><label>Valor final para pagamento</label><input data-field="valor_final_agenda" value="${attr(ev.valor_final_agenda ?? '')}" inputmode="decimal"></div>
      </div>
      <label>Observação sobre a agenda</label>
      <textarea data-field="observacao_agenda">${escapeHtml(ev.observacao_agenda || '')}</textarea>
      <p>
        <button class="calcularValorAgendaBtn secondary" type="button">Calcular valor sugerido</button>
        <button class="salvarAgendaBtn ok" type="button">Salvar agenda e valor final</button>
      </p>
      <div class="status agendaAdminStatus">Valor de agenda ainda não conferido nesta tela.</div>
    </section>` : ''}
    <div class="grid">
      <div><label>País</label><select data-field="pais" class="pais-admin-select">
        ${paisesAdminOptions(ev.pais || 'Brasil')}
      </select></div>
      <div class="uf-admin-box ${ev.pais === 'Internacional' ? 'hidden' : ''}"><label class="local-admin-label">${rotuloLocal(ev.pais || 'Brasil')}</label><select data-field="uf" class="uf-admin-select" ${(ev.pais === 'Outros' || ev.pais === 'Internacional') ? 'disabled' : ''}>
        ${locaisAdminOptions(ev.pais || 'Brasil', ev.uf || '')}
      </select></div>
      <div class="origem-admin-box ${ev.pais === 'Internacional' ? '' : 'hidden'}"><label>Origem da transmissão</label><select data-field="origem_transmissao" ${ev.pais === 'Internacional' ? '' : 'disabled'}>
        ${origemTransmissaoOptions(ev.origem_transmissao || '')}
      </select></div>
    </div>

    <div class="grid">
      <div><label>Nome ou endereço do local do evento</label><input data-field="local_evento" value="${attr(ev.local_evento || '')}" placeholder="Exemplo: Memorial MPF, Brasília, DF"></div>
      <div><label>Latitude</label><input data-field="latitude" value="${attr(ev.latitude ?? '')}" inputmode="decimal" placeholder="Preenchimento automático ou manual"></div>
      <div><label>Longitude</label><input data-field="longitude" value="${attr(ev.longitude ?? '')}" inputmode="decimal" placeholder="Preenchimento automático ou manual"></div>
    </div>
    <p><button class="geocodeAdminBtn secondary" type="button">Buscar coordenadas pelo endereço</button></p>
    <div class="status localizacaoAdminStatus">Informe ou confira o local do evento.</div>

    <div class="grid">
      <div><label>Data e horário do evento</label><input data-field="data_evento" type="datetime-local" value="${valorDataInput(ev.data_evento)}"></div>
      <div class="duracao-admin-box"><label>Horas de transmissão</label><select data-field="duracao_horas">
        ${opt('1', String(ev.duracao_horas || ''))}${opt('2', String(ev.duracao_horas || ''))}${opt('3', String(ev.duracao_horas || ''))}${opt('4', String(ev.duracao_horas || ''))}${opt('5', String(ev.duracao_horas || ''))}${opt('6', String(ev.duracao_horas || ''))}${opt('7', String(ev.duracao_horas || ''))}${opt('8', String(ev.duracao_horas || ''))}
      </select></div>
      <div class="ouvintes-admin-box"><label>Número máximo de ouvintes</label><select data-field="max_ouvintes">
        ${ouvintesAdminOptions(ev.max_ouvintes || '')}
      </select></div>
    </div>

    <div class="grid">
      <div><label>Site oficial</label><input data-field="site_oficial" value="${attr(ev.site_oficial)}"></div>
      <div><label>Ingressos</label><input data-field="link_ingressos" value="${attr(ev.link_ingressos)}"></div>
      <div><label>Inscrição</label><input data-field="link_inscricao" value="${attr(ev.link_inscricao)}"></div>
      <div><label>Programação</label><input data-field="link_programacao" value="${attr(ev.link_programacao)}"></div>
      <div><label>Acessibilidade</label><input data-field="link_acessibilidade" value="${attr(ev.link_acessibilidade)}"></div>
    </div>
    <p><strong>Sala:</strong> ${ev.sala_codigo||'ainda não gerada'}<br><strong>Senha:</strong> ${ev.senha_transmissor||'ainda não gerada'}</p>
    <button class="saveBtn" type="button">Salvar edições</button>
    <button class="approveBtn ok" type="button">Aprovar publicação</button>
    <button class="rejectBtn danger" type="button">Rejeitar</button>
    <button class="removeBtn danger" type="button">Remover da publicação</button>
    <button class="approveLiberateBtn ok" type="button">Aprovar + liberar</button>
    <button class="liberateBtn secondary" type="button">Liberar / gerar acesso</button>
    <button class="deleteBtn danger" type="button">Excluir evento</button>
    <div class="status eventStatus">Pronto.</div>
  `;
  const paisSelectAdmin = card.querySelector('.pais-admin-select');
  if(paisSelectAdmin) paisSelectAdmin.addEventListener('change',()=>atualizarLocalAdmin(card));
  const servicoSelectAdmin = card.querySelector('.servico-admin-select');
  if(servicoSelectAdmin) servicoSelectAdmin.addEventListener('change',()=>ajustarCamposAdmin(card));
  const geocodeBtn = card.querySelector('.geocodeAdminBtn');
  if(geocodeBtn) geocodeBtn.addEventListener('click',()=>buscarCoordenadasAdmin(card));
  const calcularValorAgendaBtn = card.querySelector('.calcularValorAgendaBtn');
  if(calcularValorAgendaBtn) calcularValorAgendaBtn.addEventListener('click',()=>carregarValorAgenda(card, ev.id));
  const salvarAgendaBtn = card.querySelector('.salvarAgendaBtn');
  if(salvarAgendaBtn) salvarAgendaBtn.addEventListener('click',()=>salvarAgendaAdmin(ev.id, card));
  if(servicoDependeAgenda(ev.tipo_servico) && (ev.valor_sugerido_agenda == null || ev.valor_final_agenda == null)){
    setTimeout(()=>carregarValorAgenda(card, ev.id), 0);
  }
  atualizarLocalAdmin(card);
  ajustarCamposAdmin(card);
  card.querySelector('.saveBtn').onclick=()=>saveEvent(ev.id,card);
  card.querySelector('.approveBtn').onclick=()=>quickUpdate(ev.id,{status_publicacao:'aprovado'},card);
  card.querySelector('.rejectBtn').onclick=()=>quickUpdate(ev.id,{status_publicacao:'rejeitado'},card);
  card.querySelector('.removeBtn').onclick=()=>quickUpdate(ev.id,{status_publicacao:'removido'},card);
  card.querySelector('.approveLiberateBtn').onclick=async()=>{const body={status_publicacao:'aprovado'}; if(ev.tipo_servico!=='divulgacao_gratuita') body.status_pagamento='pago'; await quickUpdate(ev.id,body,card,false); await liberate(ev.id,card);};
  card.querySelector('.liberateBtn').onclick=()=>liberate(ev.id,card);
  const deleteBtn = card.querySelector('.deleteBtn');
  if(deleteBtn) deleteBtn.onclick=()=>deleteEvent(ev.id,card);
  return card;
}
function opt(value,current){return `<option value="${value}" ${value===current?'selected':''}>${value}</option>`}
function escapeHtml(s){return val(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function attr(s){return escapeHtml(s).replace(/"/g,'&quot;')}
let allEvents = [];

async function loadEvents(){
  status('status','Carregando eventos...','');
  const list=document.getElementById('eventsList');
  list.innerHTML='';
  try{
    const data=await api('/admin/eventos');
    allEvents = data.eventos || [];
    renderEventSections();
    status('status','Eventos carregados com sucesso.','success');
  }catch(e){
    status('status','Erro: '+AudescErros.mensagem(e),'error');
  }
}

function renderEventSections(){
  const list=document.getElementById('eventsList');
  list.innerHTML='';

  const q=(document.getElementById('searchInput')?.value||'').toLowerCase().trim();
  const filter=document.getElementById('filterSelect')?.value||'todos';

  let eventos = allEvents.slice();
  if(q){
    eventos = eventos.filter(e => [
      e.id,
      e.email_usuario,
      e.titulo_original,
      e.titulo_publicado,
      e.descricao_original,
      e.descricao_publicada,
      e.pais,
      e.uf,
      e.data_evento,
      e.duracao_horas,
      e.max_ouvintes
    ].some(v => String(v||'').toLowerCase().includes(q)));
  }
  if(filter !== 'todos'){
    eventos = eventos.filter(e => (e.status_publicacao || 'pendente') === filter);
  }

  document.getElementById('dashboardSummary').textContent =
    `Total de eventos: ${allEvents.length} | Exibidos: ${eventos.length}`;

  if(!eventos.length){
    const vazio=document.createElement('p');
    vazio.textContent='Nenhum evento encontrado para o filtro atual.';
    list.appendChild(vazio);
    return;
  }

  const pendentes = eventos.filter(e => (e.status_publicacao || 'pendente') === 'pendente');
  const aprovados = eventos.filter(e => e.status_publicacao === 'aprovado');
  const rejeitados = eventos.filter(e => e.status_publicacao === 'rejeitado');
  const removidos = eventos.filter(e => e.status_publicacao === 'removido');

  function criarSecao(titulo, classe, listaEventos){
    const secao=document.createElement('section');
    secao.className='panel';
    const h=document.createElement('h2');
    h.className='section-title '+classe;
    h.textContent=`${titulo} (${listaEventos.length})`;
    secao.appendChild(h);
    if(!listaEventos.length){
      const p=document.createElement('p');
      p.textContent='Nenhum evento nesta categoria.';
      secao.appendChild(p);
    } else {
      listaEventos.forEach(ev=>secao.appendChild(renderEvent(ev)));
    }
    return secao;
  }

  list.appendChild(criarSecao('Pendentes de análise', 'section-pendente', pendentes));
  list.appendChild(criarSecao('Aprovados', 'section-aprovado', aprovados));
  list.appendChild(criarSecao('Rejeitados', 'section-rejeitado', rejeitados));
  list.appendChild(criarSecao('Removidos da publicação', 'section-removido', removidos));
}


function formatarData(v){
  if(!v) return '';
  const d = new Date(v);
  if(Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR');
}
function valorDataInput(v){
  if(!v) return '';
  const d = new Date(v);
  if(Number.isNaN(d.getTime())) return '';
  const local = new Date(d.getTime() - d.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,16);
}

async function saveEvent(id,card){
  const body={};
  card.querySelectorAll('[data-field]').forEach(el=>body[el.dataset.field]=el.value);

  if(body.data_evento){
    body.data_evento = new Date(body.data_evento).toISOString();
  } else if(Object.prototype.hasOwnProperty.call(body, 'data_evento')) {
    body.data_evento = null;
  }

  if(body.duracao_horas !== undefined && body.duracao_horas !== ''){
    body.duracao_horas = Number(body.duracao_horas);
  }

  if(body.max_ouvintes !== undefined && body.max_ouvintes !== ''){
    body.max_ouvintes = Number(body.max_ouvintes);
  }

  const ctxLocalizacao=contextoBuscaEnderecoAdmin(card);
  body.pais_codigo=ctxLocalizacao.paisCodigo || '';
  body.unidade_codigo=ctxLocalizacao.unidadeCodigo || '';
  body.cidade=body.cidade || '';

  if(body.pais === 'Outros') body.uf = '';
  if(body.pais === 'Internacional') body.uf = '';
  if(body.pais !== 'Internacional') body.origem_transmissao = '';
  if(body.tipo_servico === 'divulgacao_gratuita'){
    body.tipo_evento = 'publico';
    delete body.duracao_horas;
    delete body.max_ouvintes;
  }
  if(body.tipo_servico === 'somente_audiodescritor' || body.tipo_servico === 'somente_consultor'){
    delete body.max_ouvintes;
  }
  await quickUpdate(id,body,card);
}
async function quickUpdate(id,body,card,reload=true){
  const st=card.querySelector('.eventStatus');
  st.textContent='Salvando...'; st.className='status eventStatus';
  try{
    await api('/admin/eventos/'+id,{method:'PATCH',body:JSON.stringify(body)});
    st.textContent='Alteração salva.'; st.className='status eventStatus success';
    if(reload) await loadEvents();
  }catch(e){st.textContent='Erro: '+AudescErros.mensagem(e); st.className='status eventStatus error'}
}
async function liberate(id,card){
  const st=card.querySelector('.eventStatus');
  st.textContent='Liberando evento...'; st.className='status eventStatus';
  try{
    const data=await api('/liberar-evento/'+id,{method:'POST'});
    st.textContent='Evento liberado. '+(data.senha_transmissor?('Senha: '+data.senha_transmissor+' | Sala: '+data.sala_codigo):'');
    st.className='status eventStatus success';
    await loadEvents();
  }catch(e){st.textContent='Erro: '+AudescErros.mensagem(e); st.className='status eventStatus error'}
}

async function deleteEvent(id,card){
  const confirmed = confirm('Tem certeza de que deseja excluir definitivamente este evento? Esta ação não poderá ser desfeita.');
  if(!confirmed) return;

  const st = card.querySelector('.eventStatus');
  st.textContent='Excluindo evento...';
  st.className='status eventStatus';

  try{
    await api('/admin/eventos/'+id,{method:'DELETE'});
    st.textContent='Evento excluído definitivamente.';
    st.className='status eventStatus success';
    await loadEvents();
  }catch(e){
    st.textContent='Erro ao excluir: '+AudescErros.mensagem(e);
    st.className='status eventStatus error';
  }
}

document.getElementById('loginBtn').onclick=()=>{
  ADMIN_TOKEN=document.getElementById('adminToken').value.trim();
  if(!ADMIN_TOKEN){status('loginStatus','Informe a senha.','error');return}
  document.getElementById('loginPanel').style.display='none';
  document.getElementById('eventsPanel').style.display='block';
  loadEvents();
};
document.getElementById('refreshBtn').onclick=loadEvents;
document.getElementById('searchInput').addEventListener('input', renderEventSections);
document.getElementById('filterSelect').addEventListener('change', renderEventSections);
