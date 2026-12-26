const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(__dirname + '/data/formulario-config-admin.js', 'utf8');
const html = fs.readFileSync(__dirname + '/formulario-cadastro.html', 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const nome = 'audesc_transmissao';
const profissional = 'somente_consultor';
const regrasAlvo = ['tipo_evento','local_evento'];

function preparar() {
  const nodes = new Map();
  const controls = [];
  function node(id) {
    if(!nodes.has(id)) {
      const listeners = {};
      const el = {
        id, value:'', textContent:'', disabled:false, options:[], selectedIndex:0,
        classList:{contains:()=>false,add(){},remove(){},toggle(){}},
        addEventListener(tipo, fn){(listeners[tipo] ||= []).push(fn);},
        emitir(tipo){(listeners[tipo]||[]).forEach(fn=>fn({target:this}));},
        querySelectorAll(){return controls;},
        setAttribute(){}
      };
      nodes.set(id,el);
      controls.push(el);
    }
    return nodes.get(id);
  }
  const document = { getElementById:node, querySelectorAll:()=>[], addEventListener(){} };
  let confirma = false;
  const catalogo = {
    getParesConfiguraveis:()=>[['tipo_evento','Visibilidade'],['local_evento','Local']],
    getLimitesTexto:()=>[['titulo_original','Título',10,150]],
    getCamposParaRegrasPorServico:()=>regrasAlvo
  };
  const servicos = [nome,profissional];
  const window = {AUDESC_CONFIG:{catalogo,servicos:{getLista:()=>servicos.map(codigo=>({codigo,nome:codigo}))}},confirm:()=>confirma};
  const injecao = source.replace('  LimitesEventos.iniciar();\n  Eventos.iniciar();',
    '  globalThis.teste = {Estado, Elementos, Util, Localizacao, Modelo, LeituraTela, Pendencias, Render, Persistencia, Api, Eventos};');
  assert.notEqual(injecao,source);
  const ctx = {window,document,console:{error(){}},AudescErros:{mensagem:e=>e.message}};
  vm.runInNewContext(injecao,ctx);
  const x = ctx.teste;
  const {Estado, Elementos, Modelo, LeituraTela, Pendencias, Render, Localizacao, Api} = x;
  const saved = {
    padrao:{servicosDisponiveis:servicos,campos:{tipo_evento:{visivel:true,obrigatorio:true},local_evento:{visivel:true,obrigatorio:false}},limites:{titulo_original:{limitarMinimo:true,minimo:10,limitarMaximo:true,maximo:150}},regrasPorServico:{}},
    regras:[
      {pais_codigo:'BR',unidade_codigo:'DF',nome:'Brasil - DF',servicosDisponiveis:[...servicos],campos:{},limites:{},regrasPorServico:{}},
      {pais_codigo:'BR',unidade_codigo:'RJ',nome:'Brasil - RJ',servicosDisponiveis:[nome],campos:{local_evento:{visivel:false,obrigatorio:false}},limites:{},regrasPorServico:{}}
    ]
  };
  Estado.config = clone(saved);
  Estado.configSalva = clone(saved);
  Elementos.pais.value = 'Brasil';
  Elementos.uf.value = 'DF';
  Elementos.uf.options = [{textContent:'DF'}];
  Localizacao.codigoPais = () => Elementos.pais.value === 'Brasil' ? 'BR' : 'US';
  Localizacao.codigoUnidade = () => Elementos.uf.value;
  Localizacao.nomeRegra = () => Elementos.pais.value + ' - ' + Elementos.uf.value;
  Localizacao.atualizarUnidades = () => { Elementos.uf.value = Elementos.pais.value === 'Brasil' ? 'DF' : 'CA'; };
  const tela = {};
  LeituraTela.servicos = () => clone(tela.servicos);
  LeituraTela.campos = () => clone(tela.campos);
  LeituraTela.limites = () => clone(tela.limites);
  LeituraTela.regraServico = () => clone(tela.servico);
  Render.servicos = () => {tela.servicos = clone(Modelo.servicosEfetivos());};
  Render.campos = () => {tela.campos = clone(Modelo.camposEfetivos());};
  Render.limites = () => {tela.limites = clone(Modelo.limitesEfetivos());};
  Render.preview = () => {};
  Render.regrasServico = (capturar=true) => {
    const disponiveis = Modelo.servicosEfetivos();
    if(!disponiveis.includes(Elementos.servicoRegras.value)) Elementos.servicoRegras.value = disponiveis[0] || '';
    const codigo = Elementos.servicoRegras.value;
    const regra = Modelo.regrasServicoEfetivas()[codigo] || {};
    tela.servico={campos:Object.fromEntries(regrasAlvo.map(id=>[id,clone(regra.campos?.[id] || {comportamento:'usuario',valor:''})]))};
    if(capturar && Estado.tela) {Pendencias.capturarServico();Pendencias.atualizar();}
  };
  let payload, erro = false;
  Api.requisitar = async(url,opcoes) => {
    assert.equal(url,'/admin/formulario-config');
    assert.equal(opcoes.method,'PATCH');
    payload = JSON.parse(opcoes.body).config;
    if(erro) throw new Error('Falha simulada');
    return {config:clone(payload)};
  };
  Render.tudo();
  x.Eventos.iniciar();
  const alterar = (id,comportamento,valor='') => {
    tela.servico.campos[id]={comportamento,valor};
    Elementos.regrasServicoBox.emitir('input');
  };
  const mover = unidade => {Elementos.uf.value=unidade;Elementos.uf.emitir('change');};
  const trocarServico = servico => {Elementos.servicoRegras.value=servico;Elementos.servicoRegras.emitir('change');};
  return {...x,tela,saved,alterar,mover,trocarServico,confirmar:v=>{confirma=v;},falhar:v=>{erro=v;},payload:()=>payload};
}
const rotulo = x => x.Elementos.salvarBtn.textContent;
const guardado = x => x.Elementos.salvarServicoBtn.disabled;
const local = 'Salvar configuração deste local';
const todos = 'Salvar todas as alterações pendentes';
const fixa = (x,valor='privado') => x.alterar('tipo_evento','fixo',valor);
const regra = (config,unidade) => config.regras.find(r=>r.unidade_codigo===unidade);

test('HTML começa com Guardar desabilitado e texto de pendências acessível',()=>{
  assert.match(html, /id="salvarServicoBtn"[^>]*\bdisabled/);
  assert.match(html, /id="pendenciasConfig"[^>]*role="status"[^>]*aria-live="polite"/);
});
test('Guardar muda apenas por diferença efetiva; valor não fixo não conta e reverter desabilita',()=>{
  const x=preparar();
  assert.equal(guardado(x),true);
  assert.equal(rotulo(x),local);
  x.alterar('tipo_evento','usuario','privado');
  assert.equal(guardado(x),true);
  fixa(x);
  assert.equal(guardado(x),false);
  x.alterar('tipo_evento','usuario','privado');
  assert.equal(guardado(x),true);
  fixa(x);
  x.Persistencia.guardarRegrasServicoNaTela();
  assert.equal(guardado(x),true);
  assert.equal(regra(x.Estado.config,'DF').regrasPorServico[nome].campos.tipo_evento.valor,'privado');
});
test('Guardar em um local e alternar: escopo final inclui outro local, apenas enquanto diferença existir',()=>{
  const x=preparar();
  fixa(x);
  x.Persistencia.guardarRegrasServicoNaTela();
  x.mover('SP');
  assert.equal(rotulo(x),todos);
  x.mover('DF');
  x.alterar('tipo_evento','usuario');
  x.Persistencia.guardarRegrasServicoNaTela();
  assert.equal(guardado(x),true);
  x.mover('SP');
  assert.equal(rotulo(x),local);
  assert.deepEqual(clone(x.Estado.config),x.saved);
});
test('Guardar e reverter local que herdava padrão não cria regra artificial',()=>{
  const x=preparar();
  x.mover('SP');
  fixa(x);
  x.Persistencia.guardarRegrasServicoNaTela();
  assert.ok(regra(x.Estado.config,'SP'));
  x.alterar('tipo_evento','usuario');
  x.Persistencia.guardarRegrasServicoNaTela();
  assert.equal(regra(x.Estado.config,'SP'),undefined);
  x.mover('DF');
  assert.equal(rotulo(x),local);
});
test('cancelar troca de serviço/local conserva seleção e edição; confirmar descarta sem guardar',()=>{
  const x=preparar();
  fixa(x);
  x.trocarServico(profissional);
  assert.equal(x.Elementos.servicoRegras.value,nome);
  assert.equal(guardado(x),false);
  x.mover('SP');
  assert.equal(x.Elementos.uf.value,'DF');
  assert.equal(guardado(x),false);
  x.confirmar(true);
  x.trocarServico(profissional);
  assert.equal(x.Elementos.servicoRegras.value,profissional);
  assert.equal(guardado(x),true);
  assert.deepEqual(clone(x.Estado.config),x.saved);
});
test('salvar reúne ajustes guardados de outros locais mais edição atual; falha preserva pendências e botão',async()=>{
  const x=preparar();
  x.mover('SP');
  fixa(x,'privado');
  x.Persistencia.guardarRegrasServicoNaTela();
  x.mover('DF');
  fixa(x,'publico');
  assert.equal(rotulo(x),todos);
  x.falhar(true);
  await assert.rejects(()=>x.Persistencia.salvar(),/Falha simulada/);
  assert.equal(rotulo(x),todos);
  assert.equal(guardado(x),false);
  assert.equal(regra(x.Estado.config,'DF').regrasPorServico[nome],undefined);
  const p=x.payload();
  assert.equal(regra(p,'DF').regrasPorServico[nome].campos.tipo_evento.valor,'publico');
  assert.equal(regra(p,'SP').regrasPorServico[nome].campos.tipo_evento.valor,'privado');
  assert.deepEqual(regra(p,'RJ'),regra(x.saved,'RJ'));
  x.falhar(false);
  await x.Persistencia.salvar();
  assert.equal(rotulo(x),local);
  assert.equal(guardado(x),true);
  assert.deepEqual(clone(x.Estado.configSalva),x.payload());
});
test('salvar apenas alterações locais de campos sem materializar os demais',async()=>{
  const x=preparar();
  x.tela.campos.local_evento.visivel=false;
  x.Elementos.camposBox.emitir('change');
  await x.Persistencia.salvar();
  assert.deepEqual(regra(x.payload(),'DF').campos,{local_evento:{visivel:false,obrigatorio:false}});
  assert.deepEqual(regra(x.payload(),'RJ'),regra(x.saved,'RJ'));
  assert.equal(rotulo(x),local);
});
test('usar padrão pode remover regra local sem recriá-la ao salvar',async()=>{
  const x=preparar();
  x.Persistencia.usarPadrao();
  await x.Persistencia.salvar();
  assert.equal(regra(x.payload(),'DF'),undefined);
  assert.deepEqual(regra(x.payload(),'RJ'),regra(x.saved,'RJ'));
});
test('nenhuma edição não cria regra local, nem chama gravação',async()=>{
  const x=preparar();
  x.mover('SP');
  await x.Persistencia.salvar();
  assert.equal(x.payload(),undefined);
  assert.equal(regra(x.Estado.config,'SP'),undefined);
  assert.equal(rotulo(x),local);
});

test('reverter a uma regra fixa original recupera exatamente a configuração persistida',()=>{
  const x=preparar();
  const baseline=clone(x.saved);
  regra(baseline,'DF').regrasPorServico[nome]={campos:{tipo_evento:{comportamento:'fixo',valor:'publico'}}};
  x.Estado.config=clone(baseline);
  x.Estado.configSalva=clone(baseline);
  x.Render.tudo();
  fixa(x,'privado');
  x.Persistencia.guardarRegrasServicoNaTela();
  x.mover('SP');
  assert.equal(rotulo(x),todos);
  x.mover('DF');
  fixa(x,'publico');
  x.Persistencia.guardarRegrasServicoNaTela();
  assert.deepEqual(clone(x.Estado.config),baseline);
  x.mover('SP');
  assert.equal(rotulo(x),local);
});
test('troca de país cancelada mantém país, unidade, edição e pendências',()=>{
  const x=preparar();
  fixa(x,'privado');
  x.Elementos.pais.value='Estados Unidos';
  x.Elementos.pais.emitir('change');
  assert.equal(x.Elementos.pais.value,'Brasil');
  assert.equal(x.Elementos.uf.value,'DF');
  assert.equal(guardado(x),false);
  x.confirmar(true);
  x.Elementos.pais.value='Estados Unidos';
  x.Elementos.pais.emitir('change');
  assert.equal(x.Elementos.uf.value,'CA');
  assert.equal(guardado(x),true);
  assert.deepEqual(clone(x.Estado.config),x.saved);
});
