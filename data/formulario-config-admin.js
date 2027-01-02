(function () {
  'use strict';

  const API_URL = 'https://audesc-events-api-testes.onrender.com';
  const CAMPOS = window.AUDESC_CONFIG?.catalogo.getParesConfiguraveis() || [];
  const LIMITES_TEXTO = window.AUDESC_CONFIG?.catalogo.getLimitesTexto() || [];

  const Estado = {
    adminToken: '',
    config: null,
    configSalva: null,
    tela: null,
    salvando: false,
    paises: []
  };

  const Elementos = {
    loginPanel: document.getElementById('loginPanel'),
    configPanel: document.getElementById('configPanel'),
    adminToken: document.getElementById('adminToken'),
    loginBtn: document.getElementById('loginBtn'),
    loginStatus: document.getElementById('loginStatus'),
    paisesPanel: document.getElementById('paisesPanel'), togglePaises: document.getElementById('togglePaises'), conteudoPaises: document.getElementById('conteudoPaises'), buscarPais: document.getElementById('buscarPais'), listaLusofonos: document.getElementById('listaLusofonos'), listaPrioritarios: document.getElementById('listaPrioritarios'), qtdLusofonos: document.getElementById('qtdLusofonos'), qtdPrioritarios: document.getElementById('qtdPrioritarios'), qtdTotalPaises: document.getElementById('qtdTotalPaises'), selecionarLusofonos: document.getElementById('selecionarLusofonos'), selecionarPrioritarios: document.getElementById('selecionarPrioritarios'), desmarcarInternacionais: document.getElementById('desmarcarInternacionais'), salvarPaises: document.getElementById('salvarPaises'), statusPaises: document.getElementById('statusPaises'),
    pais: document.getElementById('pais'),
    uf: document.getElementById('uf'),
    ufLabel: document.getElementById('ufLabel'),
    status: document.getElementById('status'),
    servicosBox: document.getElementById('servicosBox'),
    camposBox: document.getElementById('camposBox'),
    limitesBox: document.getElementById('limitesBox'),
    servicoRegras: document.getElementById('servicoRegras'),
    regrasServicoBox: document.getElementById('regrasServicoBox'),
    preview: document.getElementById('preview'),
    carregarRegra: document.getElementById('carregarRegra'),
    usarPadrao: document.getElementById('usarPadrao'),
    salvarBtn: document.getElementById('salvarBtn'),
    salvarServicoBtn: document.getElementById('salvarServicoBtn'),
    pendenciasConfig: document.getElementById('pendenciasConfig')
  };

  const Util = {
    esc(valor) {
      return String(valor ?? '').replace(/[&<>\"]/g, caractere => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;'
      }[caractere]));
    },

    normalizarCodigoLocal(valor) {
      return String(valor || '').trim().toUpperCase();
    },

    copiar(valor) { return JSON.parse(JSON.stringify(valor)); },

    iguais(a, b) {
      const ordenar = valor => Array.isArray(valor) ? valor.map(ordenar)
        : valor && typeof valor === 'object'
          ? Object.fromEntries(Object.keys(valor).sort().map(chave => [chave, ordenar(valor[chave])]))
          : valor;
      return JSON.stringify(ordenar(a)) === JSON.stringify(ordenar(b));
    },

    setStatus(mensagem, classe = '') {
      Elementos.status.textContent = mensagem;
      Elementos.status.className = 'status ' + classe;
    }
  };

  const Api = {
    async requisitar(caminho, opcoes = {}) {
      const headers = Object.assign({
        'Content-Type': 'application/json',
        'x-admin-token': Estado.adminToken
      }, opcoes.headers || {});

      const resposta = await fetch(API_URL + caminho, Object.assign({}, opcoes, { headers }));
      const corpo = await resposta.json().catch(() => ({}));
      if (!resposta.ok) {
        let mensagem = corpo.error || corpo.message || `Erro HTTP ${resposta.status}`;
        if (resposta.status === 401 || resposta.status === 403) mensagem = 'Senha administrativa recusada pelo servidor.';
        if (resposta.status === 404) mensagem = 'A rota do catálogo de países ainda não está disponível no backend publicado.';
        const erro = new Error(mensagem);
        erro.status = resposta.status;
        erro.caminho = caminho;
        throw erro;
      }
      return corpo;
    }
  };



  const CatalogoPaises = {
    catalogoIncorporado(){
      const moedas = {BR:'BRL',AO:'AOA',CV:'CVE',GW:'XOF',GQ:'XAF',MZ:'MZN',PT:'EUR',ST:'STN',TL:'USD',US:'USD',CA:'CAD',ES:'EUR',FR:'EUR',DE:'EUR',GB:'GBP',IT:'EUR',NL:'EUR',IE:'EUR',CH:'CHF',AU:'AUD',NZ:'NZD',MX:'MXN',AR:'ARS',CL:'CLP',CO:'COP',JP:'JPY',KR:'KRW',AE:'AED'};
      const lusofonos = new Set(['BR','AO','CV','GW','GQ','MZ','PT','ST','TL']);
      const base = Array.isArray(window.AUDESC_LOCAIS?.paises) ? window.AUDESC_LOCAIS.paises : [];
      return base.map((pais, indice) => ({
        codigo_iso: pais.codigo,
        nome: pais.nome,
        moeda: moedas[pais.codigo] || '',
        grupo: lusofonos.has(pais.codigo) ? 'lusofono' : 'prioritario',
        habilitado: true,
        configurado: true,
        ordem: indice + 1
      }));
    },
    async carregar(){
      Elementos.statusPaises.textContent='Carregando catálogo de países...';
      Elementos.statusPaises.className='status';
      try {
        const corpo=await Api.requisitar('/admin/paises-disponiveis');
        if(!Array.isArray(corpo.paises) || !corpo.paises.length) throw new Error('O servidor respondeu sem países cadastrados.');
        Estado.paises=corpo.paises;
        this.render();
        this.aplicarNosSelects();
        Elementos.statusPaises.textContent='Catálogo de países carregado com sucesso.';
        Elementos.statusPaises.className='status success';
        return true;
      } catch (erro) {
        Estado.paises=this.catalogoIncorporado();
        this.render();
        this.aplicarNosSelects();
        Elementos.statusPaises.textContent=`Catálogo local exibido. Não foi possível consultar o catálogo salvo no servidor: ${AudescErros.mensagem(erro)}`;
        Elementos.statusPaises.className='status error';
        console.error('Falha ao carregar catálogo administrativo de países:', erro);
        return false;
      }
    },
    itemHtml(p){
      const status=p.configurado?'Configurado':'Configuração pendente';
      const classe=p.configurado?'configurado':'pendente';
      return `<div class="pais-item" data-nome-pais="${Util.esc(p.nome.toLowerCase())}"><label class="check"><input type="checkbox" data-pais-codigo="${Util.esc(p.codigo_iso)}" ${p.habilitado?'checked':''}> ${Util.esc(p.nome)}</label><span class="${classe}">${status}</span></div>`;
    },
    render(){
      const filtro=String(Elementos.buscarPais?.value||'').trim().toLowerCase();
      const visiveis=Estado.paises.filter(p=>!filtro||String(p.nome).toLowerCase().includes(filtro));
      Elementos.listaLusofonos.innerHTML=visiveis.filter(p=>p.grupo==='lusofono').map(p=>this.itemHtml(p)).join('')||'<p>Nenhum país encontrado.</p>';
      Elementos.listaPrioritarios.innerHTML=visiveis.filter(p=>p.grupo==='prioritario').map(p=>this.itemHtml(p)).join('')||'<p>Nenhum país encontrado.</p>';
      this.resumo();
    },
    sincronizarEstado(){
      document.querySelectorAll('[data-pais-codigo]').forEach(c=>{const p=Estado.paises.find(x=>x.codigo_iso===c.dataset.paisCodigo);if(p)p.habilitado=c.checked;});
      this.resumo();
    },
    resumo(){
      const ativos=Estado.paises.filter(p=>p.habilitado);
      Elementos.qtdLusofonos.textContent=ativos.filter(p=>p.grupo==='lusofono').length;
      Elementos.qtdPrioritarios.textContent=ativos.filter(p=>p.grupo==='prioritario').length;
      Elementos.qtdTotalPaises.textContent=ativos.length;
      Elementos.togglePaises.textContent=`${Elementos.conteudoPaises.classList.contains('hidden')?'Expandir':'Recolher'} países disponíveis no Audesc — ${ativos.length} selecionados`;
    },
    marcarGrupo(grupo,valor){ Estado.paises.forEach(p=>{if(p.grupo===grupo)p.habilitado=valor;}); this.render(); },
    aplicarNosSelects(){
      window.AUDESC_LOCAIS?.definirPaisesHabilitados(Estado.paises.filter(p=>p.habilitado).map(p=>p.codigo_iso));
      const atual=Elementos.pais.value||'Brasil', unidade=Elementos.uf.value;
      Localizacao.preencherPaises();
      if([...Elementos.pais.options].some(o=>o.value===atual)) Elementos.pais.value=atual;
      Localizacao.atualizarUnidades();
      if(Elementos.pais.value===atual && [...Elementos.uf.options].some(o=>o.value===unidade)) Elementos.uf.value=unidade;
      if(Estado.config) Pendencias.atualizar();
    },
    async salvar(){
      this.sincronizarEstado();
      Elementos.statusPaises.textContent='Salvando países disponíveis...';
      const corpo=await Api.requisitar('/admin/paises-disponiveis',{method:'PATCH',body:JSON.stringify({paises:Estado.paises})});
      Estado.paises=corpo.paises||Estado.paises; this.render(); this.aplicarNosSelects();
      Elementos.statusPaises.textContent='Países disponíveis salvos com sucesso.'; Elementos.statusPaises.className='status success';
    }
  };

  const Localizacao = {
    preencherPaises() {
      window.AUDESC_CONFIG?.localizacao.preencherPaises(Elementos.pais, 'Brasil', { incluirEspeciais: false });
      this.atualizarUnidades();
    },

    atualizarUnidades() {
      const resultado = window.AUDESC_CONFIG?.localizacao.preencherUnidades(
        Elementos.uf,
        Elementos.pais.value,
        undefined,
        { incluirNacional: false }
      );
      Elementos.ufLabel.textContent = resultado?.rotulo || 'Unidade administrativa';
      Elementos.uf.disabled = !resultado?.disponivel;
    },

    codigoPais() {
      return Util.normalizarCodigoLocal(
        window.AUDESC_CONFIG?.localizacao.getCodigoPais(Elementos.pais.value) || ''
      );
    },

    codigoUnidade() {
      const texto = Elementos.uf.options[Elementos.uf.selectedIndex]?.textContent
        ?.replace(/\s*\([^)]*\)\s*$/, '') || '';
      return Util.normalizarCodigoLocal(
        window.AUDESC_CONFIG?.localizacao.getCodigoUnidade(
          Elementos.pais.value,
          Elementos.uf.value,
          texto
        ) || Elementos.uf.value || ''
      );
    },

    nomeRegra() {
      return `${Elementos.pais.value} - ${Elementos.uf.options[Elementos.uf.selectedIndex]?.textContent || ''}`;
    }
  };

  const Modelo = {
    padrao(config = Estado.config) {
      return config?.padrao || {
        servicosDisponiveis: ['audesc_transmissao', 'divulgacao_gratuita'],
        campos: {}
      };
    },

    regraAtual(config = Estado.config) {
      const pais = Localizacao.codigoPais();
      const unidade = Localizacao.codigoUnidade();
      return (config?.regras || []).find(regra =>
        Util.normalizarCodigoLocal(regra.pais_codigo) === pais &&
        Util.normalizarCodigoLocal(regra.unidade_codigo) === unidade
      );
    },

    camposEfetivos() {
      return Object.assign({}, this.padrao().campos || {}, this.regraAtual()?.campos || {});
    },

    limitesEfetivos() {
      return Object.assign({}, this.padrao().limites || {}, this.regraAtual()?.limites || {});
    },

    servicosEfetivos() {
      return this.regraAtual()?.servicosDisponiveis || this.padrao().servicosDisponiveis || [];
    },

    regrasServicoEfetivas() {
      return Object.assign(
        {},
        this.padrao().regrasPorServico || {},
        this.regraAtual()?.regrasPorServico || {}
      );
    },

    substituirRegraLocal(regra, config = Estado.config) {
      const pais = Localizacao.codigoPais();
      const unidade = Localizacao.codigoUnidade();
      const regras = config.regras || [];
      const indice = regras.findIndex(item =>
        Util.normalizarCodigoLocal(item.pais_codigo) === pais &&
        Util.normalizarCodigoLocal(item.unidade_codigo) === unidade
      );
      if(indice < 0) regras.push(regra);
      else regras[indice] = regra;
      config.regras = regras;
    },

    removerRegraLocal(config = Estado.config) {
      const pais = Localizacao.codigoPais();
      const unidade = Localizacao.codigoUnidade();
      config.regras = (config.regras || []).filter(item => !(
        Util.normalizarCodigoLocal(item.pais_codigo) === pais &&
        Util.normalizarCodigoLocal(item.unidade_codigo) === unidade
      ));
    }
  };

  const LeituraTela = {
    servicos() {
      return [...document.querySelectorAll('input[name="servico"]:checked')].map(input => input.value);
    },

    campos() {
      const campos = {};
      for (const [id] of CAMPOS) {
        const visivel = [...document.querySelectorAll('input[name="campo_visivel"]')]
          .find(input => input.value === id)?.checked !== false;
        const obrigatorio = visivel && [...document.querySelectorAll('input[name="campo_obrigatorio"]')]
          .find(input => input.value === id)?.checked === true;
        campos[id] = { visivel, obrigatorio };
      }
      return campos;
    },

    limites() {
      const limites = {};
      for (const [id, , minimoPadrao, maximoPadrao] of LIMITES_TEXTO) {
        const limitarMinimo = [...document.querySelectorAll('input[name="limitar_minimo"]')]
          .find(input => input.value === id)?.checked !== false;
        const limitarMaximo = [...document.querySelectorAll('input[name="limitar_maximo"]')]
          .find(input => input.value === id)?.checked !== false;
        const minimo = Number(document.getElementById(id + '_minimo')?.value || minimoPadrao);
        const maximo = Number(document.getElementById(id + '_maximo')?.value || maximoPadrao);
        limites[id] = { limitarMinimo, minimo, limitarMaximo, maximo };
      }
      return limites;
    },

    dadosLocais() {
      return { servicosDisponiveis: this.servicos(), campos: this.campos(), limites: this.limites() };
    },

    regraServico() {
      const campos = {};
      document.querySelectorAll('[data-regra-campo]').forEach(div => {
        const id = div.getAttribute('data-regra-campo');
        const comportamento = div.querySelector('[data-comportamento-campo]')?.value || 'usuario';
        const valor = div.querySelector('[data-valor-campo]')?.value || '';
        campos[id] = { comportamento, valor: comportamento === 'fixo' ? valor : '' };
      });
      return { campos };
    }
  };

  const Pendencias = {
    chave(pais, unidade) {
      return Util.normalizarCodigoLocal(pais) + '/' + Util.normalizarCodigoLocal(unidade);
    },
    chaveAtual() { return this.chave(Localizacao.codigoPais(), Localizacao.codigoUnidade()); },
    servicoComparavel(regra) {
      const alvo = window.AUDESC_CONFIG?.catalogo.getCamposParaRegrasPorServico() || [];
      return Object.fromEntries(alvo.map(id => {
        const campo = regra?.campos?.[id] || {};
        const comportamento = campo.comportamento || 'usuario';
        return [id, { comportamento, valor: comportamento === 'fixo' ? String(campo.valor ?? '') : '' }];
      }));
    },
    capturarServico() {
      if(!Estado.tela) return;
      Estado.tela.servico = Elementos.servicoRegras.value;
      Estado.tela.regraServico = this.servicoComparavel(LeituraTela.regraServico());
    },
    capturarLocal() {
      Estado.tela = {
        chave: this.chaveAtual(), pais: Elementos.pais.value, uf: Elementos.uf.value,
        dados: LeituraTela.dadosLocais()
      };
      this.capturarServico();
      this.atualizar();
    },
    servicoAlterado() {
      return !!Estado.tela?.servico && !Util.iguais(
        Estado.tela.regraServico, this.servicoComparavel(LeituraTela.regraServico())
      );
    },
    localAlterado() {
      return !!Estado.tela && !Util.iguais(Estado.tela.dados, LeituraTela.dadosLocais());
    },
    localValido() {
      return !!Estado.config && !!Estado.tela && !!Localizacao.codigoPais() &&
        !!Localizacao.codigoUnidade() && Estado.tela.chave === this.chaveAtual();
    },
    locaisGuardados(config = Estado.config) {
      const mapear = c => new Map((c?.regras || []).map(r => [this.chave(r.pais_codigo, r.unidade_codigo), r]));
      const salvas = mapear(Estado.configSalva), atuais = mapear(config);
      return [...new Set([...salvas.keys(), ...atuais.keys()])].filter(chave =>
        !Util.iguais(salvas.get(chave), atuais.get(chave))
      );
    },
    atualizar() {
      const valido = this.localValido();
      const outros = this.locaisGuardados().filter(chave => chave !== this.chaveAtual()).length;
      const guarda = valido && !!Elementos.servicoRegras.value && this.servicoAlterado();
      Elementos.salvarServicoBtn.disabled = Estado.salvando || !guarda;
      Elementos.salvarBtn.disabled = Estado.salvando || !valido;
      const rotulo = outros ? 'Salvar todas as alterações pendentes' : 'Salvar configuração deste local';
      if(Elementos.salvarBtn.textContent !== rotulo) Elementos.salvarBtn.textContent = rotulo;
      const frases = [];
      if(outros) frases.push(outros === 1
        ? 'Há alterações guardadas em outro local. A gravação final inclui esse local.'
        : 'Há alterações guardadas em ' + outros + ' outros locais. A gravação final inclui todos eles.');
      if(guarda) frases.push('Há ajustes deste serviço ainda não guardados na tela.');
      if(Estado.config && !valido) frases.push('Carregue a regra do local selecionado antes de salvar.');
      const mensagem = frases.join(' ');
      if(Elementos.pendenciasConfig.textContent !== mensagem) Elementos.pendenciasConfig.textContent = mensagem;
    },
    confirmarDescarte(incluirLocal = true) {
      if(!this.servicoAlterado() && (!incluirLocal || !this.localAlterado())) return true;
      return window.confirm('Há alterações que ainda não foram guardadas. Deseja descartá-las? Cancele para continuar ajustando ou salvar.');
    },
    restaurarLocal() {
      if(!Estado.tela) return;
      Elementos.pais.value = Estado.tela.pais;
      Elementos.uf.value = Estado.tela.uf;
      this.atualizar();
    }
  };

  const Render = {
    inputValorFixo(campo, valor) {
      const esc = Util.esc;
      if (campo === 'tipo_evento') {
        return `<select data-valor-campo="${esc(campo)}"><option value="publico" ${valor === 'publico' ? 'selected' : ''}>Pública, com divulgação no Audesc</option><option value="privado" ${valor === 'privado' ? 'selected' : ''}>Restrita, sem divulgação pública</option></select>`;
      }
      if (campo === 'divulgar_acesso_ouvintes') {
        return `<select data-valor-campo="${esc(campo)}"><option value="false" ${String(valor) !== 'true' ? 'selected' : ''}>Não</option><option value="true" ${String(valor) === 'true' ? 'selected' : ''}>Sim</option></select>`;
      }
      if (campo === 'duracao_horas') {
        return `<select data-valor-campo="${esc(campo)}">${[1, 2, 3, 4, 5, 6, 7, 8].map(numero => `<option value="${numero}" ${String(valor) === String(numero) ? 'selected' : ''}>${numero} hora(s)</option>`).join('')}</select>`;
      }
      if (campo === 'max_ouvintes') {
        return `<select data-valor-campo="${esc(campo)}">${[10, 20, 30, 40, 60, 80, 100, 120, 150, 200, 300, 400, 500].map(numero => `<option value="${numero}" ${String(valor) === String(numero) ? 'selected' : ''}>${numero} ouvintes</option>`).join('')}</select>`;
      }
      return `<input data-valor-campo="${esc(campo)}" value="${esc(valor)}">`;
    },

    servicos() {
      const ativos = new Set(Modelo.servicosEfetivos());
      Elementos.servicosBox.innerHTML = (window.AUDESC_CONFIG?.servicos.getLista() || [])
        .filter(servico => servico.ativo !== false)
        .map(servico => `<label class="check"><input type="checkbox" name="servico" value="${Util.esc(servico.codigo)}" ${ativos.has(servico.codigo) ? 'checked' : ''}>${Util.esc(servico.nome)}. <span class="small">${Util.esc(servico.categoriaNome || servico.categoria || '')}</span></label>`)
        .join('');
    },

    campos() {
      const efetivos = Modelo.camposEfetivos();
      Elementos.camposBox.innerHTML = CAMPOS.map(([id, nome]) => {
        const configuracao = efetivos[id] || { visivel: true, obrigatorio: false };
        const visivel = configuracao.visivel !== false;
        return `<div class="panel"><strong>${Util.esc(nome)}</strong><label class="check"><input type="checkbox" name="campo_visivel" value="${Util.esc(id)}" ${visivel ? 'checked' : ''}>Exibir campo</label><label class="check"><input type="checkbox" name="campo_obrigatorio" value="${Util.esc(id)}" ${!visivel ? 'disabled' : configuracao.obrigatorio ? 'checked' : ''}>Tornar obrigatório</label></div>`;
      }).join('');
    },

    limites() {
      const efetivos = Modelo.limitesEfetivos();
      Elementos.limitesBox.innerHTML = LIMITES_TEXTO.map(([id, nome, minimoPadrao, maximoPadrao]) => {
        const configuracao = efetivos[id] || {};
        const limitarMinimo = configuracao.limitarMinimo !== false;
        const limitarMaximo = configuracao.limitarMaximo !== false;
        const minimo = Number(configuracao.minimo ?? minimoPadrao);
        const maximo = Number(configuracao.maximo ?? maximoPadrao);
        return `<div class="panel"><strong>${Util.esc(nome)}</strong><label class="check"><input type="checkbox" name="limitar_minimo" value="${Util.esc(id)}" ${limitarMinimo ? 'checked' : ''}>Exigir quantidade mínima de caracteres</label><label for="${Util.esc(id)}_minimo">Quantidade mínima de caracteres</label><input id="${Util.esc(id)}_minimo" name="limite_minimo" data-campo="${Util.esc(id)}" type="number" min="0" max="10000" value="${Util.esc(minimo)}"><label class="check"><input type="checkbox" name="limitar_maximo" value="${Util.esc(id)}" ${limitarMaximo ? 'checked' : ''}>Limitar quantidade máxima de caracteres</label><label for="${Util.esc(id)}_maximo">Quantidade máxima de caracteres</label><input id="${Util.esc(id)}_maximo" name="limite_maximo" data-campo="${Util.esc(id)}" type="number" min="1" max="50000" value="${Util.esc(maximo)}"></div>`;
      }).join('');
    },

    regrasServico(capturar = true) {
      const disponiveis = Modelo.servicosEfetivos();
      const lista = (window.AUDESC_CONFIG?.servicos.getLista() || [])
        .filter(servico => servico.ativo !== false && disponiveis.includes(servico.codigo));
      const anterior = Elementos.servicoRegras.value;

      Elementos.servicoRegras.innerHTML = lista.map(servico =>
        `<option value="${Util.esc(servico.codigo)}" ${servico.codigo === anterior ? 'selected' : ''}>${Util.esc(servico.nome)}</option>`
      ).join('');

      if (anterior && lista.some(servico => servico.codigo === anterior)) {
        Elementos.servicoRegras.value = anterior;
      }

      const codigo = Elementos.servicoRegras.value || lista[0]?.codigo || '';
      if (codigo) Elementos.servicoRegras.value = codigo;
      const regra = Modelo.regrasServicoEfetivas()[codigo] || { campos: {} };
      const camposAlvo = window.AUDESC_CONFIG?.catalogo.getCamposParaRegrasPorServico() || [];

      Elementos.regrasServicoBox.innerHTML = camposAlvo.map(id => {
        const nome = (CAMPOS.find(([codigoCampo]) => codigoCampo === id) || [, id])[1];
        const regraCampo = regra.campos?.[id] || { comportamento: 'usuario', valor: '' };
        const comportamento = regraCampo.comportamento || 'usuario';
        return `<div class="panel" data-regra-campo="${Util.esc(id)}"><strong>${Util.esc(nome)}</strong><label for="comp_${Util.esc(id)}">Comportamento do campo</label><select id="comp_${Util.esc(id)}" data-comportamento-campo="${Util.esc(id)}"><option value="usuario" ${comportamento === 'usuario' ? 'selected' : ''}>Usuário escolhe</option><option value="fixo" ${comportamento === 'fixo' ? 'selected' : ''}>Valor fixo do sistema</option><option value="oculto_sem_valor" ${comportamento === 'oculto_sem_valor' ? 'selected' : ''}>Campo oculto sem valor</option></select><label>Valor fixo, quando aplicável</label>${this.inputValorFixo(id, regraCampo.valor ?? '')}</div>`;
      }).join('');
      if(capturar && Estado.tela) {
        Pendencias.capturarServico();
        Pendencias.atualizar();
      }
    },

    preview() {
      const servicos = (window.AUDESC_CONFIG?.servicos.getLista() || [])
        .filter(servico => Modelo.servicosEfetivos().includes(servico.codigo))
        .map(servico => servico.nome);
      const camposEfetivos = Modelo.camposEfetivos();
      const campos = CAMPOS
        .filter(([id]) => camposEfetivos[id]?.visivel !== false)
        .map(([, nome]) => nome);
      const limitesEfetivos = Modelo.limitesEfetivos();
      const limites = LIMITES_TEXTO.map(([id, nome]) => {
        const limite = limitesEfetivos[id] || {};
        const partes = [];
        if (limite.limitarMinimo !== false) partes.push(`mínimo ${limite.minimo}`);
        if (limite.limitarMaximo !== false) partes.push(`máximo ${limite.maximo}`);
        return `${nome}: ${partes.join(', ') || 'sem limite configurado'}`;
      });

      Elementos.preview.innerHTML = `<p><strong>Local:</strong> ${Util.esc(Elementos.pais.value)} — ${Util.esc(Elementos.uf.options[Elementos.uf.selectedIndex]?.textContent || '')}</p><p><strong>Serviços exibidos:</strong> ${Util.esc(servicos.join('; ') || 'nenhum')}</p><p><strong>Campos exibidos:</strong> ${Util.esc(campos.join('; ') || 'nenhum')}</p><p><strong>Limites de texto:</strong> ${Util.esc(limites.join('; '))}</p><p><strong>Regras por serviço:</strong> ${Util.esc(Object.keys(Modelo.regrasServicoEfetivas()).length + ' serviço(s) com ajustes específicos.')}</p>`;
    },

    tudo() {
      this.servicos();
      this.campos();
      this.limites();
      this.regrasServico(false);
      this.preview();
      Pendencias.capturarLocal();
    }
  };

  const Persistencia = {
    async carregar() {
      const resposta = await Api.requisitar('/admin/formulario-config');
      Estado.config = resposta.config;
      Estado.configSalva = Util.copiar(resposta.config);
      Render.tudo();
      Util.setStatus('Configuração carregada.', 'success');
    },

    regraEditavel(config) {
      const existente = Modelo.regraAtual(config);
      return existente ? Util.copiar(existente) : {
        pais_codigo: Localizacao.codigoPais(),
        unidade_codigo: Localizacao.codigoUnidade(),
        nome: Localizacao.nomeRegra(),
        servicosDisponiveis: Util.copiar(Modelo.padrao(config).servicosDisponiveis || []),
        campos: {}, limites: {}, regrasPorServico: {}
      };
    },

    aplicarServico(config) {
      const codigo = Elementos.servicoRegras.value;
      if(!codigo || !Pendencias.servicoAlterado()) return;
      const regra = this.regraEditavel(config);
      const original = Modelo.regraAtual(Estado.configSalva);
      const padraoOriginal = Modelo.padrao(Estado.configSalva).regrasPorServico || {};
      const efetivaOriginal = original?.regrasPorServico?.[codigo] || padraoOriginal[codigo] || {};
      const leitura = LeituraTela.regraServico();
      const regras = Object.assign({}, regra.regrasPorServico || {});
      if(Util.iguais(Pendencias.servicoComparavel(leitura), Pendencias.servicoComparavel(efetivaOriginal))){
        if(Object.prototype.hasOwnProperty.call(original?.regrasPorServico || {}, codigo)) {
          regras[codigo] = Util.copiar(original.regrasPorServico[codigo]);
        } else {
          delete regras[codigo];
        }
      } else {
        const efetiva = regras[codigo] || Modelo.padrao(config).regrasPorServico?.[codigo] || {};
        regras[codigo] = { ...efetiva, campos: { ...(efetiva.campos || {}), ...leitura.campos } };
      }
      regra.regrasPorServico = regras;
      // Não crie uma regra local apenas por voltar aos valores herdados do padrão.
      if(!original && !Object.keys(regra.campos || {}).length &&
         !Object.keys(regra.limites || {}).length && !Object.keys(regras).length &&
         Util.iguais(regra.servicosDisponiveis, Modelo.padrao(config).servicosDisponiveis || [])) {
        Modelo.removerRegraLocal(config);
      } else {
        Modelo.substituirRegraLocal(regra, config);
      }
    },

    aplicarDadosLocais(config) {
      if(!Pendencias.localAlterado()) return;
      const anterior = Estado.tela.dados;
      const atual = LeituraTela.dadosLocais();
      const regra = this.regraEditavel(config);
      if(!Util.iguais(anterior.servicosDisponiveis, atual.servicosDisponiveis)) regra.servicosDisponiveis = atual.servicosDisponiveis;
      for(const propriedade of ['campos','limites']){
        const valores = { ...(regra[propriedade] || {}) };
        for(const id of Object.keys(atual[propriedade])) {
          if(!Util.iguais(anterior[propriedade][id], atual[propriedade][id])) valores[id] = atual[propriedade][id];
        }
        regra[propriedade] = valores;
      }
      Modelo.substituirRegraLocal(regra, config);
    },

    guardarRegrasServicoNaTela() {
      if(Estado.salvando || !Pendencias.localValido() || !Pendencias.servicoAlterado()) return;
      this.aplicarServico(Estado.config);
      Pendencias.capturarServico();
      Render.preview();
      Pendencias.atualizar();
      Util.setStatus(
        'Ajustes deste serviço guardados na tela. Use o botão de salvamento final para gravar.',
        'success'
      );
    },

    async salvar() {
      if(Estado.salvando) return;
      if(!Pendencias.localValido()){
        Util.setStatus('Selecione país e unidade administrativa e carregue a regra.', 'error');
        return;
      }

      const config = Util.copiar(Estado.config);
      this.aplicarServico(config);
      this.aplicarDadosLocais(config);
      if(!Pendencias.locaisGuardados(config).length) {
        Util.setStatus('Nenhuma alteração pendente para salvar.', 'success');
        return;
      }

      // Preserve o rascunho e a edição atual em caso de falha. Só confirme após resposta.
      const controles = [...Elementos.configPanel.querySelectorAll('input, select, button')];
      const desabilitados = controles.map(el => el.disabled);
      Estado.salvando = true;
      controles.forEach(el => { el.disabled = true; });
      Pendencias.atualizar();
      Util.setStatus('Salvando configurações.', '');
      try {
        const resposta = await Api.requisitar('/admin/formulario-config', {
          method: 'PATCH',
          body: JSON.stringify({ config })
        });
        if(!resposta.config) throw new Error('O servidor não confirmou a configuração salva.');
        Estado.config = resposta.config;
        Estado.configSalva = Util.copiar(resposta.config);
      } finally {
        Estado.salvando = false;
        controles.forEach((el, indice) => { el.disabled = desabilitados[indice]; });
        Pendencias.atualizar();
      }
      Render.tudo();
      Util.setStatus('Configuração salva.', 'success');
    },

    usarPadrao() {
      if(Estado.salvando || !Pendencias.localValido() || !Pendencias.confirmarDescarte()) return;
      Modelo.removerRegraLocal();
      Render.tudo();
      Util.setStatus(
        'Regra local removida. Ao salvar, este local usará a configuração padrão.',
        ''
      );
    }
  };

  const LimitesEventos = (() => {
    const el=id=>document.getElementById('limiteEventos'+id);
    let excecoes=new Map();
    let carregado=false;
    let ocupado=false;
    function status(texto,classe='',focus=false){
      el('Status').textContent=texto;
      el('Status').className='status '+classe;
      if(focus)el('Status').focus();
    }
    function sincronizar(){
      el('Campos').disabled=!carregado||ocupado;
      el('Padrao').disabled=el('PadraoIlimitado').checked;
      el('Individual').disabled=el('IndividualIlimitado').checked;
      el('Recarregar').disabled=ocupado;
    }
    function numero(input,semLimite){
      if(semLimite.checked)return null;
      const n=input.valueAsNumber;
      if(!input.checkValidity()||!Number.isInteger(n)||n<0||n>2147483647)throw new Error('Informe um limite inteiro não negativo ou marque Sem limite.');
      return n;
    }
    function textoLimite(valor){return valor===null?'Sem limite':String(valor);}
    function render(){
      const lista=el('Lista');lista.replaceChildren();
      const itens=[...excecoes.entries()].sort(([a],[b])=>a.localeCompare(b,'pt-BR'));
      if(!itens.length){const li=document.createElement('li');li.textContent='Nenhuma exceção cadastrada.';lista.append(li);return;}
      for(const [email,limite] of itens){
        const li=document.createElement('li');
        const texto=document.createElement('span');texto.textContent=email+' — '+textoLimite(limite);
        const editar=document.createElement('button');editar.type='button';editar.className='secondary';editar.textContent='Editar';editar.setAttribute('aria-label','Editar limite de '+email);
        editar.onclick=()=>{el('Email').value=email;el('IndividualIlimitado').checked=limite===null;el('Individual').value=limite===null?'3':String(limite);sincronizar();el('Email').focus();};
        const remover=document.createElement('button');remover.type='button';remover.className='secondary';remover.textContent='Remover';remover.setAttribute('aria-label','Remover exceção de '+email);
        remover.onclick=()=>{excecoes.delete(email);render();status('Exceção removida da lista. Salve as configurações para aplicar o limite padrão.', '',true);};
        li.append(texto,document.createTextNode(' '),editar,remover);lista.append(li);
      }
    }
    function aplicarConfig(config){
      el('PadraoIlimitado').checked=config.limite_padrao===null;
      el('Padrao').value=config.limite_padrao===null?'3':String(config.limite_padrao);
      excecoes=new Map(Object.entries(config.excecoes||{}));render();
    }
    async function carregar(){
      ocupado=true;carregado=false;sincronizar();status('Carregando configurações de limite.');
      try{
        const r=await Api.requisitar('/admin/limite-eventos-pendentes');
        aplicarConfig(r.config);carregado=true;status('Configurações de limite carregadas.','success');
      }catch(e){status('Não foi possível carregar os limites: '+AudescErros.mensagem(e),'error');}
      finally{ocupado=false;sincronizar();}
    }
    function adicionar(){
      try{
        const email=el('Email').value.trim().toLowerCase();
        if(!email||!el('Email').checkValidity()||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Informe um e-mail válido.');
        const limite=numero(el('Individual'),el('IndividualIlimitado'));
        excecoes.set(email,limite);render();el('Email').value='';
        status('Exceção incluída ou atualizada na lista. Salve as configurações para aplicar a mudança.','',true);
      }catch(e){status(AudescErros.mensagem(e),'error',true);}
    }
    async function salvar(){
      try{
        if(!carregado||ocupado)return;
        const config={limite_padrao:numero(el('Padrao'),el('PadraoIlimitado')),excecoes:Object.fromEntries(excecoes)};
        ocupado=true;sincronizar();status('Salvando configurações de limite.');
        const r=await Api.requisitar('/admin/limite-eventos-pendentes',{method:'PUT',body:JSON.stringify({config})});
        aplicarConfig(r.config);status('Configurações de limite salvas.','success',true);
      }catch(e){status('Erro: '+AudescErros.mensagem(e),'error',true);}
      finally{ocupado=false;sincronizar();}
    }
    function iniciar(){
      el('PadraoIlimitado').onchange=sincronizar;
      el('IndividualIlimitado').onchange=sincronizar;
      el('Adicionar').onclick=adicionar;
      el('Salvar').onclick=salvar;
      el('Recarregar').onclick=carregar;
    }
    return {iniciar,carregar};
  })();

  const Eventos = {
    iniciar() {
      Elementos.loginBtn.onclick = async () => {
        Estado.adminToken = Elementos.adminToken.value.trim();
        if (!Estado.adminToken) {
          Elementos.loginStatus.textContent = 'Informe a senha.';
          return;
        }
        Elementos.loginPanel.classList.add('hidden');
        Elementos.configPanel.classList.remove('hidden');
        Elementos.paisesPanel.classList.remove('hidden');
        await CatalogoPaises.carregar();
        Localizacao.preencherPaises();
        try {
          await Persistencia.carregar();
          document.getElementById('limiteEventosPanel').classList.remove('hidden');
          await LimitesEventos.carregar();
          await window.AudescCredenciaisAdmin?.iniciar(Estado.adminToken);
          Elementos.loginStatus.textContent = 'Acesso administrativo confirmado.';
        } catch (erro) {
          Util.setStatus('Erro: ' + AudescErros.mensagem(erro), 'error');
          if (erro.status === 401 || erro.status === 403) {
            Elementos.loginPanel.classList.remove('hidden');
            Elementos.configPanel.classList.add('hidden');
            Elementos.paisesPanel.classList.add('hidden');
            document.getElementById('limiteEventosPanel').classList.add('hidden');
            document.getElementById('credenciaisSalasPanel')?.classList.add('hidden');
            Elementos.loginStatus.textContent = AudescErros.mensagem(erro);
            Elementos.loginStatus.className = 'status error';
          }
        }
      };

      Elementos.togglePaises.addEventListener('click',()=>{const abrir=Elementos.conteudoPaises.classList.contains('hidden');Elementos.conteudoPaises.classList.toggle('hidden',!abrir);Elementos.togglePaises.setAttribute('aria-expanded',String(abrir));CatalogoPaises.resumo();});
  Elementos.buscarPais.addEventListener('input',()=>CatalogoPaises.render());
  Elementos.selecionarLusofonos.addEventListener('click',()=>CatalogoPaises.marcarGrupo('lusofono',true));
  Elementos.selecionarPrioritarios.addEventListener('click',()=>CatalogoPaises.marcarGrupo('prioritario',true));
  Elementos.desmarcarInternacionais.addEventListener('click',()=>CatalogoPaises.marcarGrupo('prioritario',false));
  Elementos.salvarPaises.addEventListener('click',()=>CatalogoPaises.salvar().catch(e=>{Elementos.statusPaises.textContent=AudescErros.mensagem(e);Elementos.statusPaises.className='status error';}));
  document.addEventListener('change',e=>{if(e.target.matches('[data-pais-codigo]'))CatalogoPaises.sincronizarEstado();});

      Elementos.pais.addEventListener('change', () => {
        if(!Pendencias.confirmarDescarte()) { Pendencias.restaurarLocal(); return; }
        Localizacao.atualizarUnidades();
        Render.tudo();
      });
      Elementos.uf.addEventListener('change', () => {
        if(!Pendencias.confirmarDescarte()) { Pendencias.restaurarLocal(); return; }
        Render.tudo();
      });
      Elementos.carregarRegra.onclick = () => {
        if(Pendencias.confirmarDescarte()) Render.tudo();
      };
      Elementos.usarPadrao.onclick = () => Persistencia.usarPadrao();
      Elementos.salvarBtn.onclick = () => Persistencia.salvar()
        .catch(erro => Util.setStatus('Erro: ' + AudescErros.mensagem(erro), 'error'));
      const atualizarEdicao = () => { Render.preview(); Pendencias.atualizar(); };
      Elementos.servicosBox.addEventListener('change', atualizarEdicao);
      Elementos.camposBox.addEventListener('change', evento => {
        if(evento.target.name === 'campo_visivel'){
          const obrigatorio = [...document.querySelectorAll('input[name="campo_obrigatorio"]')]
            .find(input => input.value === evento.target.value);
          if(obrigatorio){
            obrigatorio.disabled = !evento.target.checked;
            if(obrigatorio.disabled) obrigatorio.checked = false;
          }
        }
        atualizarEdicao();
      });
      Elementos.limitesBox.addEventListener('input', atualizarEdicao);
      Elementos.limitesBox.addEventListener('change', atualizarEdicao);
      Elementos.servicoRegras.addEventListener('change', () => {
        if(!Pendencias.confirmarDescarte(false)) {
          Elementos.servicoRegras.value = Estado.tela.servico;
          Pendencias.atualizar();
          return;
        }
        Render.regrasServico();
      });
      Elementos.regrasServicoBox.addEventListener('change', atualizarEdicao);
      Elementos.regrasServicoBox.addEventListener('input', () => Pendencias.atualizar());
      Elementos.salvarServicoBtn.onclick = () => Persistencia.guardarRegrasServicoNaTela();
    }
  };

  LimitesEventos.iniciar();
  Eventos.iniciar();
}());
