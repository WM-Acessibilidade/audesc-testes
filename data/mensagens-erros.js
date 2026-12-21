/* Audesc: apresentação de falhas ao usuário. Não altera erros, sessões ou requisições. */
(function (root) {
  'use strict';
  const ptBR = Object.freeze({
    desconhecido: 'Não foi possível concluir a operação. Tente novamente. Se o problema persistir, contate o suporte.',
    codigo: 'Código de validação inválido ou expirado. Solicite um novo código e use somente o mais recente.',
    sessao: 'Sua sessão expirou ou ficou inválida. Valide novamente seu e-mail.',
    espera: 'Muitas solicitações em um curto período. Aguarde alguns instantes antes de tentar novamente.',
    conexao: 'Não foi possível estabelecer conexão com o servidor. Verifique sua internet e tente novamente.',
    tempo: 'O tempo de resposta foi excedido. Tente novamente em alguns instantes.',
    servidor: 'O serviço está temporariamente indisponível. Tente novamente mais tarde.',
    acesso: 'Acesso não autorizado. Confira suas credenciais ou solicite autorização.',
    local: 'Não foi possível localizar o recurso solicitado. Atualize a página e tente novamente.',
    dados: 'Não foi possível processar os dados informados. Confira os campos e tente novamente.',
    conflito: 'Os dados foram alterados ou já existem. Atualize a página antes de tentar novamente.',
    tamanho: 'O arquivo ou os dados enviados excedem o tamanho permitido.',
    email: 'O endereço de e-mail é inválido. Confira o endereço informado.',
    envio: 'Não foi possível enviar o e-mail. Confira o endereço ou tente novamente mais tarde.',
    microfone: 'Não foi possível acessar o microfone ou o dispositivo de áudio. Confira as permissões do navegador e a conexão do dispositivo.',
    dispositivo: 'O dispositivo de áudio solicitado não foi encontrado. Verifique se está conectado e selecione-o novamente.',
    ocupado: 'Não foi possível iniciar o dispositivo de áudio. Verifique se outro aplicativo está utilizando-o.',
    permissao: 'Permissão negada. Confira as permissões do navegador e tente novamente.',
    gps: 'Não foi possível obter sua localização. Verifique as permissões de localização e tente novamente.',
    sala: 'Não foi possível estabelecer conexão com a sala. Verifique sua internet e tente entrar novamente.',
    cartao: 'O cartão foi recusado. Confira os dados ou escolha outra forma de pagamento.',
    pagamento: 'Não foi possível iniciar o pagamento. Confira os dados e tente novamente.',
    configuracao: 'A integração necessária não está disponível no momento. Contate o suporte.',
    pix: 'O Pix está indisponível para esta conta ou configuração. Escolha outra forma de pagamento ou contate o suporte.',
    cancelado: 'A operação foi cancelada.',
    audio: 'O navegador bloqueou a reprodução de áudio. Use o controle de reprodução para tentar novamente.'
  });
  const porCodigo = Object.freeze({
    otp_expired:'codigo', otp_disabled:'configuracao', invalid_otp:'codigo', email_not_confirmed:'sessao',
    refresh_token_not_found:'sessao', refresh_token_already_used:'sessao', session_not_found:'sessao',
    session_expired:'sessao', bad_jwt:'sessao', invalid_credentials:'acesso',
    over_email_send_rate_limit:'espera', over_request_rate_limit:'espera', over_sms_send_rate_limit:'espera',
    email_address_invalid:'email', email_address_not_authorized:'email', email_provider_disabled:'configuracao',
    invalid_grant:'sessao', card_declined:'cartao', insufficient_funds:'cartao', invalid_card:'cartao',
    invalid_billing_type:'pagamento', invalid_payment:'pagamento', rate_limit_exceeded:'espera',
    notallowederror:'permissao', notfounderror:'dispositivo', notreadableerror:'ocupado',
    overconstrainederror:'dispositivo', aborterror:'cancelado', timeouterror:'tempo'
  });
  const porTexto = [
    [/token has expired or is invalid|(?:invalid|expired) (?:otp|verification code)|otp (?:expired|invalid)|invalid token.*(?:otp|email)/i,'codigo'],
    [/invalid refresh token|refresh token not found|session (?:has )?expired|session not found|jwt expired|invalid jwt|invalid access token|auth session missing/i,'sessao'],
    [/too many requests|rate limit|request limit|email rate limit|security purposes.*request/i,'espera'],
    [/failed to fetch|fetch failed|networkerror|network error|network request failed|load failed|err_network|econnreset|econnrefused|internet.*disconnected/i,'conexao'],
    [/connection timeout|timed out|timeout|deadline exceeded/i,'tempo'],
    [/internal server error|bad gateway|service unavailable|gateway timeout|unexpected end of json|unexpected token.*json/i,'servidor'],
    [/invalid login credentials|unauthorized|forbidden|access denied|permission denied/i,'acesso'],
    [/email.*(?:invalid|not valid)|invalid email/i,'email'],
    [/error sending.*email|failed to send.*email|smtp error/i,'envio'],
    [/requested device not found|device not found|no audio input/i,'dispositivo'],
    [/could not start (?:audio|video) source|device in use|trackstart/i,'ocupado'],
    [/microphone.*(?:denied|unavailable|not found)|getusermedia|permission dismissed/i,'microfone'],
    [/geolocation.*(?:denied|unavailable|timeout)|position unavailable|user denied geolocation/i,'gps'],
    [/could not connect|failed to connect|connection.*(?:closed|disconnected)|signal connection/i,'sala'],
    [/card (?:was )?declined|card_declined|insufficient funds|invalid card/i,'cartao'],
    [/pix.*(?:key|disabled|not enabled|unavailable)|(?:chave pix).*(?:não cadastrada|ausente)/i,'pix'],
    [/invalid payment|payment failed|checkout failed|payment.*(?:unavailable|not supported)/i,'pagamento'],
    [/api[_ -]?key|client[_ -]?secret|service[_ -]?role|client[_ -]?token|not configured|not enabled|(?:chave|credenciais|integração|public_key|api_key|client_token).*(?:não (?:está |estão )?configurad|não habilitad)/i,'configuracao'],
    [/play\(\).*failed|autoplay|user didn't interact|user gesture/i,'audio'],
    [/payload too large|request entity too large|file too large/i,'tamanho'],
    [/not found/i,'local'], [/bad request|invalid request|validation failed/i,'dados'],
    [/already exists|duplicate key|conflict/i,'conflito'], [/aborted|cancelled|canceled/i,'cancelado']
  ];
  const porStatus = {400:'dados',401:'sessao',403:'acesso',404:'local',408:'tempo',409:'conflito',413:'tamanho',422:'dados',429:'espera',500:'servidor',502:'servidor',503:'servidor',504:'servidor'};

  // Somente frases funcionais em português; nunca repassar JSON, credenciais,
  // stack traces, conteúdo HTML, URLs ou respostas técnicas arbitrárias.
  const tecnico = /(?:https?:\/\/|[<>{}]|[\r\n]|(?:bearer|authorization|password|api[_ -]?key|client[_ -]?secret|service[_ -]?role|access[_ -]?token|refresh[_ -]?token|client[_ -]?token|sqlstate|stack trace|postgres|undefined|null pointer|secret\s*[:=]|token\s*[:=]|senha\s*[:=])\b|[A-Za-z0-9_-]{32,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/i;
  const segredo = /\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/;
  const frasePublica = /^(?:(?:Não|Nao) (?:foi|é|e |há|ha |existe|pode|será|será|possui|encontr)|(?:O |A |Os |As |Este |Esta |Estes |Estas |Seu |Sua |Somente |Apenas |Para |Um |Uma |Nenhum|Nenhuma|Informe |Selecione |Preencha |Use |Volte |Acesse |Aguarde |Confirme |Confira |Recarregue |Atualize |Tente |Solicite |Permita |Escolha |Marque |Digite |Digite |Falha |Erro |Evento |Sala |Senha |Código |Codig|Sessão |Sessao |E-mail |Email |Local |Localização |Latitude |Longitude |Imagem |Áudio |Arquivo |Categoria |Classificação |Solicitação |Identificação |Identificacao |Autenticação |Acesso |País |Moeda |Plataforma |Cupom |Tipo |Status |Dados |Forma |Recurso |Demonstração |Pedido |Ciclo |Data |Mercado Pago |Asaas |Paddle |Transmissão |Eventos |Guias |Destino |Revisão |Fragmento |Tentativa |Você |Voce |Limite ))/i;
  function mensagem(erro, fallback) {
    const obj = erro && typeof erro === 'object' ? erro : {};
    const bruto = typeof erro === 'string' ? erro : [obj.message,obj.error,obj.erro].find(v => typeof v === 'string') || '';
    const t = bruto.trim();
    const codigo = String(obj.audescCodigo || obj.code || obj.error_code || '').toLowerCase();
    if (Object.prototype.hasOwnProperty.call(porCodigo,codigo)) return ptBR[porCodigo[codigo]];
    // Nome de DOMException distingue permissões e dispositivos sem depender do idioma do navegador.
    const nome = String(obj.name || '').toLowerCase();
    if (typeof obj.code === 'number' && ['1','2','3'].includes(String(obj.code)) && !nome) return ptBR.gps;
    if (Object.prototype.hasOwnProperty.call(porCodigo,nome)) return ptBR[porCodigo[nome]];
    for (const [padrao,chave] of porTexto) if (padrao.test(t)) return ptBR[chave];
    if (t && t.length <= 500 && !tecnico.test(t) && !segredo.test(t) && !/^(?:Erro(?: HTTP)?|HTTP)\s+\d{3}\.?$/i.test(t) && (frasePublica.test(t) || / (?:deve ter pelo menos|não pode ultrapassar) \d+ caracteres\.$/i.test(t))) return t;
    const status = Number(obj.audescStatus || obj.status || obj.statusCode || (t.match(/^(?:Erro(?: HTTP)?|HTTP)\s+(\d{3})\.?$/i)||[])[1]);
    if (Object.prototype.hasOwnProperty.call(porStatus,status)) return ptBR[porStatus[status]];
    // Fallback é uma frase fixa fornecida pelo próprio ponto de apresentação.
    return fallback && typeof fallback === 'string' && !tecnico.test(fallback) ? fallback : ptBR.desconhecido;
  }
  // Preserva a mensagem técnica e acrescenta metadados apenas para apresentação.
  function resposta(erro, corpo, status) {
    if (corpo && typeof corpo === 'object') {
      erro.audescCodigo = corpo.code || corpo.codigo || corpo.error_code;
    }
    erro.audescStatus = status;
    return erro;
  }
  root.AudescErros = Object.freeze({mensagem, resposta, catalogos:Object.freeze({'pt-BR':ptBR})});
})(typeof globalThis !== 'undefined' ? globalThis : window);
