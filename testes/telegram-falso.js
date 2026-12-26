// Um Telegram de mentira para os testes. Confere cada pedido com as regras da documentação oficial
// (telegram-oficial.json) e responde como o servidor de verdade responderia.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { Anexo, ErroRede, ErroTelegram } from '../src/telegram/api.js';

const OFICIAL = JSON.parse(readFileSync(new URL('./telegram-oficial.json', import.meta.url), 'utf8'));

// ------------------------------------------------------------------ regras oficiais

const ehLista = (tipo) => Array.isArray(tipo) && tipo[0] === 'lista';
const opcoesDe = (tipo) =>
  Array.isArray(tipo) && tipo[0] === 'um' ? tipo.slice(1).flatMap(opcoesDe) : OFICIAL.tipos[tipo]?.um?.flatMap(opcoesDe) ?? [tipo];

const PRIMITIVOS = {
  Integer: Number.isSafeInteger,
  Float: Number.isFinite,
  String: (v) => typeof v === 'string',
  Boolean: (v) => typeof v === 'boolean',
  True: (v) => v === true,
  InputFile: (v) => v instanceof Anexo,
};

/** Lista os problemas de um valor em relação ao tipo oficial. */
export function problemas(tipo, valor, onde = String(tipo)) {
  if (ehLista(tipo)) {
    if (!Array.isArray(valor)) return [`${onde}: devia ser uma lista`];
    return valor.flatMap((x, i) => problemas(tipo[1], x, `${onde}[${i}]`));
  }
  const opcoes = opcoesDe(tipo);
  if (opcoes.length > 1) {
    const tentativas = opcoes.map((o) => problemas(o, valor, onde));
    return tentativas.reduce((a, b) => (b.length < a.length ? b : a));
  }
  if (PRIMITIVOS[tipo]) return PRIMITIVOS[tipo](valor) ? [] : [`${onde}: não é ${tipo}`];
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return [`${onde}: devia ser ${tipo}`];
  return camposErrados(OFICIAL.tipos[tipo].campos, valor, onde);
}

function camposErrados(campos, valor, onde) {
  const erros = [];
  for (const [nome, [, obrigatorio]] of Object.entries(campos)) {
    if (obrigatorio && valor[nome] === undefined) erros.push(`${onde}: falta ${nome}`);
  }
  for (const [nome, v] of Object.entries(valor)) {
    if (v === undefined) continue;
    if (!Object.hasOwn(campos, nome)) {
      erros.push(`${onde}: ${nome} não existe`);
      continue;
    }
    const [tipo, , fixo] = campos[nome];
    erros.push(...problemas(tipo, v, `${onde}.${nome}`));
    if (fixo && v !== fixo) erros.push(`${onde}.${nome}: devia ser ${fixo}`);
  }
  return erros;
}

/** O robô lê todos os arquivos do mesmo jeito: vale o campo que existir em qualquer um destes. */
const ARQUIVOS = ['PhotoSize', 'Video', 'Animation', 'Audio', 'Document', 'Voice', 'VideoNote', 'Sticker', 'LivePhoto'];

/** Embrulha uma novidade: se o robô ler um campo que a documentação não tem, dá erro. */
export function vigiar(tipo, valor) {
  if (valor === null || typeof valor !== 'object') return valor;
  if (Array.isArray(valor)) return valor.map((x) => vigiar(tipo[1], x));
  const campos = opcoesDe(tipo).flatMap((o) => (ARQUIVOS.includes(o) ? ARQUIVOS : [o])).map((o) => OFICIAL.tipos[o]?.campos).filter(Boolean);
  return new Proxy(valor, {
    get(alvo, nome) {
      if (typeof nome === 'symbol' || nome === 'toJSON') return alvo[nome];
      const tipos = campos.filter((c) => Object.hasOwn(c, nome)).map((c) => c[nome][0]);
      if (!tipos.length) throw new Error(`Campo que não existe na documentação: ${tipo}.${nome}`);
      return vigiar(tipos.length === 1 ? tipos[0] : ['um', ...tipos], alvo[nome]);
    },
  });
}

// ------------------------------------------------------------------ textos e botões

const MARCACOES = new Set([
  'mention', 'hashtag', 'cashtag', 'bot_command', 'url', 'email', 'phone_number', 'bank_card_number', 'ton_address',
  'bold', 'italic', 'underline', 'strikethrough', 'spoiler', 'blockquote', 'expandable_blockquote', 'code', 'pre',
  'text_link', 'text_mention', 'custom_emoji', 'date_time',
]);
const CITACAO = new Set(['blockquote', 'expandable_blockquote']);
const ENDERECO = /^(https?:\/\/[^\s.]+\.[^\s]+|tg:\/\/\S+)$/i;
const FORMATO_DE_DATA = /^(r|w?[dD]?[tT]?)$/;
const ACOES_DO_BOTAO = [
  'url', 'callback_data', 'web_app', 'login_url', 'switch_inline_query', 'switch_inline_query_current_chat',
  'switch_inline_query_chosen_chat', 'copy_text', 'callback_game', 'pay', 'disabled',
];

function textoErrado(texto, marcacoes = [], maximo, onde) {
  const erros = [];
  if (texto.length > maximo) erros.push(`${onde}: passou de ${maximo} letras (${texto.length})`);
  if (maximo === 4096 && !texto.trim()) erros.push(`${onde}: texto vazio`);
  if (/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(texto)) erros.push(`${onde}: emoji cortado ao meio`);
  if (/\bundefined\b|\bNaN\b|\[object|\bnull\b|\{[a-z]+[}#]/.test(texto)) erros.push(`${onde}: sobrou coisa de programa no texto: ${texto.slice(0, 200)}`);
  if (marcacoes.length > 100) erros.push(`${onde}: mais de 100 marcações`);
  const meio = (i) => /[\uDC00-\uDFFF]/.test(texto[i] ?? '') && /[\uD800-\uDBFF]/.test(texto[i - 1] ?? '');
  marcacoes.forEach((m, i) => {
    const aqui = `${onde} marcação ${i} (${m.type})`;
    const fim = m.offset + m.length;
    if (!MARCACOES.has(m.type)) erros.push(`${aqui}: tipo não existe`);
    if (m.offset < 0 || m.length < 1 || fim > texto.length) erros.push(`${aqui}: fora do texto`);
    if (meio(m.offset) || meio(fim)) erros.push(`${aqui}: corta um emoji`);
    if (!texto.slice(m.offset, fim).trim()) erros.push(`${aqui}: só tem espaço`);
    if (m.type === 'text_link' && !ENDERECO.test(m.url ?? '')) erros.push(`${aqui}: endereço ruim ${m.url}`);
    if (m.type === 'text_mention' && !m.user) erros.push(`${aqui}: sem pessoa`);
    if (m.type === 'date_time' && (!m.unix_time || !FORMATO_DE_DATA.test(m.date_time_format ?? ''))) erros.push(`${aqui}: data ruim`);
    marcacoes.forEach((x, j) => {
      const fimDoOutro = x.offset + x.length;
      if (i === j || x.offset >= fim || fimDoOutro <= m.offset) return;
      const umDentroDoOutro = (x.offset >= m.offset && fimDoOutro <= fim) || (m.offset >= x.offset && fim <= fimDoOutro);
      if (!umDentroDoOutro) erros.push(`${aqui}: cruza com ${x.type}`);
      if (CITACAO.has(m.type) && CITACAO.has(x.type)) erros.push(`${aqui}: citação dentro de citação`);
      if ((m.type === 'code' || m.type === 'pre') && !CITACAO.has(x.type)) erros.push(`${aqui}: tem outra marcação junto (${x.type})`);
    });
  });
  return erros;
}

function tecladoErrado(teclado, comPagar) {
  if (!teclado) return [];
  if (!teclado.inline_keyboard) return ['teclado: só uso botões na mensagem'];
  const erros = [];
  const botoes = teclado.inline_keyboard.flat();
  if (!botoes.length || teclado.inline_keyboard.some((l) => !l.length)) erros.push('teclado: linha sem botão');
  if (botoes.length > 100 || teclado.inline_keyboard.some((l) => l.length > 8)) erros.push('teclado: botões demais');
  for (const b of botoes) {
    const onde = `botão "${b.text}"`;
    const acoes = ACOES_DO_BOTAO.filter((a) => b[a] !== undefined);
    if (acoes.length !== 1) erros.push(`${onde}: tem ${acoes.length} ações`);
    if (!b.text.trim()) erros.push(`${onde}: sem nome`);
    if (/\bundefined\b|\bNaN\b|\[object/.test(b.text)) erros.push(`${onde}: sobrou coisa de programa`);
    if (b.callback_data !== undefined) {
      const bytes = Buffer.byteLength(b.callback_data);
      if (bytes < 1 || bytes > 64) erros.push(`${onde}: código com ${bytes} bytes`);
    }
    if (b.url !== undefined && !ENDERECO.test(b.url)) erros.push(`${onde}: endereço ruim ${b.url}`);
    if (b.copy_text && (b.copy_text.text.length < 1 || b.copy_text.text.length > 256)) erros.push(`${onde}: texto de copiar ruim`);
    if (b.style !== undefined && !['danger', 'success', 'primary'].includes(b.style)) erros.push(`${onde}: cor ruim`);
    if (b.pay && !comPagar) erros.push(`${onde}: botão de pagar fora de cobrança`);
  }
  return erros;
}

// ------------------------------------------------------------------ arquivos

const DE_ARQUIVO = {
  sendPhoto: 'photo', sendVideo: 'video', sendAnimation: 'animation', sendAudio: 'audio', sendDocument: 'document',
  sendVoice: 'voice', sendVideoNote: 'video_note', sendSticker: 'sticker', sendLivePhoto: 'live_photo',
};
const SEM_LEGENDA = new Set(['video_note', 'sticker']);

const recusa = (descricao, codigo = 400, parametros = undefined) => ({ recusa: true, codigo, descricao, parametros });
const estaDentro = (m) => m && !['left', 'kicked'].includes(m.status);

export class TelegramFalso {
  constructor({ agora, robo = {} }) {
    this.agora = agora;
    this.robo = {
      id: 7000000001, is_bot: true, first_name: 'Nada Some', username: 'NadaSomeTesteBot', can_join_groups: true,
      can_read_all_group_messages: true, supports_guest_queries: false, supports_inline_queries: false,
      needs_inline_query_location: false, can_connect_to_business: true, has_main_web_app: false,
      has_topics_enabled: false, allows_users_to_create_topics: false, has_topic_sidebar: false, can_manage_bots: false,
      supports_join_request_queries: false, ...robo,
    };
    this.webhook = '';
    this.pessoas = new Map();
    this.grupos = new Map();
    this.conversas = new Map();
    this.arquivos = new Map();
    this.ligacoes = new Map();
    this.novidades = [];
    this.proximaNovidade = 5000;
    this.chamadas = [];
    /** Pedidos fora das regras oficiais: qualquer um reprova o teste. */
    this.erros = [];
    /** Defeitos a provocar: { quando(metodo, p), com: recusa | 'rede' | 'perdida', vezes }. */
    this.defeitos = [];
    this.toques = new Map();
    this.consultas = new Map();
    this.cobrancas = new Map();
    this.transacoes = [];
    this.assinaturas = new Map();
    this.perfil = { fotos: 0, comandos: {}, descricao: {}, resumo: {} };
    this.recentes = new Map();
    this.contador = 100;
  }

  api = {
    chamar: async (metodo, parametros = {}, { sinal } = {}) => {
      if (sinal?.aborted) throw new ErroRede(metodo, 'interrompido');
      const limpos = Object.fromEntries(
        Object.entries(parametros)
          .filter(([, v]) => v !== undefined && v !== null)
          .map(([nome, v]) => [nome, v instanceof Anexo ? v : JSON.parse(JSON.stringify(v))]),
      );
      const saida = this.atender(metodo, limpos);
      if (saida === 'rede') throw new ErroRede(metodo, 'ECONNRESET');
      if (saida?.recusa) throw new ErroTelegram(metodo, saida.codigo, saida.descricao, saida.parametros);
      return structuredClone(saida);
    },
  };

  segundos = () => Math.floor(this.agora() / 1000);

  // ---------------------------------------------------------------- pedidos do robô

  atender(metodo, p) {
    this.chamadas.push({ metodo, p, em: this.agora() });
    const regras = OFICIAL.metodos[metodo];
    if (!regras) return this.reprovar(metodo, ['o robô usou um pedido que não está na documentação']);
    const errados = camposErrados(regras, p, metodo);
    if (errados.length) return this.reprovar(metodo, errados);
    const defeito = this.defeitos.find((d) => d.vezes !== 0 && d.quando(metodo, p));
    if (defeito) {
      if (defeito.vezes) defeito.vezes -= 1;
      if (defeito.com !== 'perdida') return defeito.com;
      this[metodo](p);
      return 'rede';
    }
    return this[metodo](p);
  }

  reprovar(metodo, motivos) {
    this.erros.push(...motivos.map((m) => `${metodo}: ${m}`));
    return recusa(`Bad Request: ${motivos[0]}`);
  }

  /** Mais de 5 mensagens em 2 segundos na mesma conversa ou 30 por segundo no total: rápido demais. */
  rapidoDemais(chat, peso = 1) {
    const agora = this.agora();
    const contar = (chave, janela, maximo) => {
      const lista = (this.recentes.get(chave) ?? []).filter((x) => agora - x < janela);
      for (let i = 0; i < peso; i += 1) lista.push(agora);
      this.recentes.set(chave, lista);
      return lista.length > maximo;
    };
    const nesta = contar(chat, 2000, Math.max(5, peso));
    const noTotal = contar('total', 1000, Math.max(30, peso));
    if (!nesta && !noTotal) return undefined;
    this.erros.push(`rápido demais em ${chat}`);
    return recusa('Too Many Requests: retry after 3', 429, { retry_after: 3 });
  }

  /** Vê se o robô pode escrever ali. */
  semAcesso(chat) {
    const p = this.pessoas.get(chat);
    if (p) {
      if (p.apagada) return recusa('Forbidden: user is deactivated', 403);
      if (p.bloqueou) return recusa('Forbidden: bot was blocked by the user', 403);
      return p.iniciou ? undefined : recusa("Forbidden: bot can't initiate conversation with a user", 403);
    }
    const g = this.grupos.get(chat);
    if (!g) return recusa('Bad Request: chat not found');
    if (g.virou) return recusa('Bad Request: group chat was upgraded to a supergroup chat', 400, { migrate_to_chat_id: g.virou });
    if (!estaDentro(g.membros.get(this.robo.id))) return recusa('Forbidden: bot was kicked from the supergroup chat', 403);
    if (g.calado) return recusa('Bad Request: not enough rights to send text messages to the chat');
    return undefined;
  }

  daConversa(chat) {
    if (!this.conversas.has(chat)) this.conversas.set(chat, new Map());
    return this.conversas.get(chat);
  }

  chatDe(id) {
    const p = this.pessoas.get(id);
    return p ? p.chat : this.grupos.get(id).chat;
  }

  proximoNumero(chat) {
    const g = this.grupos.get(chat);
    if (!g) {
      this.contador += 1;
      return this.contador;
    }
    g.ultima += 1;
    return g.ultima;
  }

  /** Confere e publica uma mensagem do robô. */
  publicar(metodo, p, conteudo, erros = []) {
    erros.push(...tecladoErrado(p.reply_markup, metodo === 'sendInvoice'));
    if (p.message_effect_id && p.chat_id < 0) erros.push('efeito só vale em conversa particular');
    if (erros.length) return this.reprovar(metodo, erros);
    const barrado = this.semAcesso(p.chat_id) ?? this.rapidoDemais(p.chat_id);
    if (barrado) return barrado;
    const resposta = p.reply_parameters?.message_id;
    if (resposta && !this.daConversa(p.chat_id).has(resposta) && !p.reply_parameters.allow_sending_without_reply) {
      return recusa('Bad Request: message to be replied not found');
    }
    const m = {
      message_id: this.proximoNumero(p.chat_id),
      from: this.comoPessoa(this.robo),
      chat: this.chatDe(p.chat_id),
      date: this.segundos(),
      ...conteudo,
    };
    if (p.reply_markup) m.reply_markup = p.reply_markup;
    if (p.protect_content) m.has_protected_content = true;
    this.daConversa(p.chat_id).set(m.message_id, { ...m, silenciosa: p.disable_notification === true, resposta });
    return m;
  }

  comoPessoa = ({ id, is_bot = false, first_name, last_name, username, language_code }) =>
    JSON.parse(JSON.stringify({ id, is_bot, first_name, last_name, username, language_code }));

  sendMessage(p) {
    const texto = textoErrado(p.text, p.entities, 4096, 'texto');
    return this.publicar('sendMessage', p, { text: p.text, ...(p.entities && { entities: p.entities }) }, texto);
  }

  mandarArquivo(metodo, p) {
    const campo = DE_ARQUIVO[metodo];
    const erros = textoErrado(p.caption ?? '', p.caption_entities, 1024, 'legenda');
    if (campo === 'live_photo' && this.arquivos.get(p.photo)?.tipo !== 'photo') erros.push('a capa da foto viva não é uma foto');
    const recebido = p[campo];
    let objeto;
    if (recebido instanceof Anexo) {
      const dados = Buffer.from(recebido.dados);
      if (!dados.length) erros.push('arquivo vazio');
      objeto = { ...this.arquivo(campo, { file_name: recebido.nome, mime_type: recebido.tipo, file_size: dados.length }), dados };
    } else {
      const a = this.arquivos.get(recebido);
      if (!a || a.venceu) return recusa('Bad Request: wrong file identifier/HTTP URL specified');
      if (a.tipo !== campo) return recusa(`Bad Request: can't use file of type ${a.tipo} as ${campo}`);
      objeto = a.objeto;
      if (['voice', 'video_note'].includes(campo) && this.pessoas.get(p.chat_id)?.semVoz) {
        return recusa('Bad Request: VOICE_MESSAGES_FORBIDDEN');
      }
    }
    if (!SEM_LEGENDA.has(campo) && p.caption) objeto = { ...objeto };
    const { dados, ...semDados } = objeto;
    const conteudo = { [campo]: campo === 'photo' ? [semDados] : semDados };
    if (p.caption) conteudo.caption = p.caption;
    if (p.caption_entities) conteudo.caption_entities = p.caption_entities;
    if (p.has_spoiler) conteudo.has_media_spoiler = true;
    const m = this.publicar(metodo, p, conteudo, erros);
    if (dados && !m.recusa) this.daConversa(p.chat_id).get(m.message_id).dados = dados;
    return m;
  }

  sendPhoto = (p) => this.mandarArquivo('sendPhoto', p);
  sendVideo = (p) => this.mandarArquivo('sendVideo', p);
  sendAnimation = (p) => this.mandarArquivo('sendAnimation', p);
  sendAudio = (p) => this.mandarArquivo('sendAudio', p);
  sendDocument = (p) => this.mandarArquivo('sendDocument', p);
  sendVoice = (p) => this.mandarArquivo('sendVoice', p);
  sendVideoNote = (p) => this.mandarArquivo('sendVideoNote', p);
  sendSticker = (p) => this.mandarArquivo('sendSticker', p);
  sendLivePhoto = (p) => this.mandarArquivo('sendLivePhoto', p);

  sendMediaGroup(p) {
    const erros = [];
    if (p.media.length < 2 || p.media.length > 10) erros.push(`álbum com ${p.media.length} itens`);
    const tipos = new Set(p.media.map((x) => x.type));
    for (const so of ['document', 'audio']) if (tipos.has(so) && tipos.size > 1) erros.push(`${so} misturado no álbum`);
    p.media.forEach((x, i) => erros.push(...textoErrado(x.caption ?? '', x.caption_entities, 1024, `legenda ${i}`)));
    if (erros.length) return this.reprovar('sendMediaGroup', erros);
    const barrado = this.semAcesso(p.chat_id) ?? this.rapidoDemais(p.chat_id, 1);
    if (barrado) return barrado;
    for (const x of p.media) {
      const a = this.arquivos.get(x.media);
      if (!a || a.venceu || a.tipo !== x.type) return recusa('Bad Request: wrong file identifier/HTTP URL specified');
    }
    const album = String(this.proximoNumero(0));
    return p.media.map((x) => {
      const { objeto } = this.arquivos.get(x.media);
      const m = {
        message_id: this.proximoNumero(p.chat_id),
        from: this.comoPessoa(this.robo),
        chat: this.chatDe(p.chat_id),
        date: this.segundos(),
        media_group_id: album,
        [x.type]: x.type === 'photo' ? [objeto] : objeto,
        ...(x.caption && { caption: x.caption }),
      };
      this.daConversa(p.chat_id).set(m.message_id, { ...m, silenciosa: p.disable_notification === true });
      return m;
    });
  }

  sendLocation = (p) =>
    this.publicar('sendLocation', p, { location: { latitude: p.latitude, longitude: p.longitude } }, this.lugarRuim(p));

  sendVenue(p) {
    const location = { latitude: p.latitude, longitude: p.longitude };
    return this.publicar('sendVenue', p, { venue: { location, title: p.title, address: p.address }, location }, this.lugarRuim(p));
  }

  lugarRuim = ({ latitude, longitude }) => (Math.abs(latitude) > 90 || Math.abs(longitude) > 180 ? ['lugar fora do mapa'] : []);

  editMessageText(p) {
    const erros = [...textoErrado(p.text, p.entities, 4096, 'texto'), ...tecladoErrado(p.reply_markup)];
    if (erros.length) return this.reprovar('editMessageText', erros);
    const barrado = this.semAcesso(p.chat_id) ?? this.rapidoDemais(p.chat_id);
    if (barrado) return barrado;
    const m = this.daConversa(p.chat_id).get(p.message_id);
    if (!m || m.apagada) return recusa('Bad Request: message to edit not found');
    if (m.from.id !== this.robo.id) return recusa("Bad Request: message can't be edited");
    if (m.text === undefined) return recusa('Bad Request: there is no text in the message to edit');
    const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    if (m.text === p.text && igual(m.entities, p.entities) && igual(m.reply_markup, p.reply_markup)) {
      return recusa('Bad Request: message is not modified: specified new message content and reply markup are exactly the same as a current content and reply markup of the message');
    }
    Object.assign(m, { text: p.text, entities: p.entities, reply_markup: p.reply_markup, edit_date: this.segundos() });
    const { silenciosa, resposta, ...limpa } = m;
    return JSON.parse(JSON.stringify(limpa));
  }

  deleteMessage(p) {
    const barrado = this.semAcesso(p.chat_id);
    if (barrado) return barrado;
    const m = this.daConversa(p.chat_id).get(p.message_id);
    if (!m || m.apagada) return recusa('Bad Request: message to delete not found');
    m.apagada = true;
    return true;
  }

  setMessageReaction(p) {
    const barrado = this.semAcesso(p.chat_id);
    if (barrado) return barrado;
    const g = this.grupos.get(p.chat_id);
    if (g?.semReacao) return recusa('Bad Request: not enough rights');
    const m = this.daConversa(p.chat_id).get(p.message_id);
    return !m || m.apagada ? recusa('Bad Request: message to react not found') : true;
  }

  // ---------------------------------------------------------------- toques e ligações

  answerCallbackQuery(p) {
    if ((p.text?.length ?? 0) > 200) return this.reprovar('answerCallbackQuery', [`aviso com ${p.text.length} letras`]);
    const q = this.toques.get(p.callback_query_id);
    if (!q || q.respondido) return recusa('Bad Request: query is too old and response timeout expired or query ID is invalid');
    Object.assign(q, { respondido: true, texto: p.text, alerta: p.show_alert === true });
    return true;
  }

  getBusinessConnection({ business_connection_id: id }) {
    const l = this.ligacoes.get(id);
    return l ? l.dados() : recusa('Bad Request: business connection not found');
  }

  // ---------------------------------------------------------------- grupos

  getChat({ chat_id: id }) {
    const barrado = this.semAcesso(id);
    if (barrado?.codigo === 403 || barrado?.descricao.includes('not found')) return barrado;
    const g = this.grupos.get(id);
    return {
      ...this.chatDe(id), accent_color_id: 0, max_reaction_count: 11,
      accepted_gift_types: {
        unlimited_gifts: true, limited_gifts: true, unique_gifts: true, premium_subscription: true, gifts_from_channels: true,
      },
      ...(g?.relogio && { message_auto_delete_time: g.relogio }),
    };
  }

  getChatMember({ chat_id: id, user_id: quem }) {
    const g = this.grupos.get(id);
    if (!g) return recusa('Bad Request: chat not found');
    if (!estaDentro(g.membros.get(this.robo.id))) return recusa('Forbidden: bot is not a member of the supergroup chat', 403);
    const m = g.membros.get(quem);
    return m ? this.comoMembro(quem, m) : { status: 'left', user: this.quem(quem) };
  }

  leaveChat({ chat_id: id }) {
    const g = this.grupos.get(id);
    if (!g || !estaDentro(g.membros.get(this.robo.id))) return recusa('Forbidden: bot is not a member of the supergroup chat', 403);
    g.muda(this.robo.id, { status: 'left' }, this.robo);
    return true;
  }

  quem = (id) => (id === this.robo.id ? this.comoPessoa(this.robo) : this.comoPessoa(this.pessoas.get(id)));

  comoMembro(id, { status }) {
    const user = this.quem(id);
    if (status === 'creator') return { status, user, is_anonymous: false };
    if (status === 'kicked') return { status, user, until_date: 0 };
    if (status !== 'administrator') return { status, user };
    const direitos = Object.entries(OFICIAL.tipos.ChatMemberAdministrator.campos).filter(([, [tipo, sempre]]) => tipo === 'Boolean' && sempre);
    return { ...Object.fromEntries(direitos.map(([nome]) => [nome, false])), status, user };
  }

  // ---------------------------------------------------------------- Stars

  cobrancaErrada(p) {
    const erros = [];
    const bytes = Buffer.byteLength(p.payload);
    if (p.title.length < 1 || p.title.length > 32) erros.push(`título com ${p.title.length} letras`);
    if (p.description.length < 1 || p.description.length > 255) erros.push(`descrição com ${p.description.length} letras`);
    if (bytes < 1 || bytes > 128) erros.push('código interno fora do tamanho');
    if (p.currency !== 'XTR' || (p.provider_token ?? '') !== '') erros.push('não é cobrança em Stars');
    if (p.prices.length !== 1 || p.prices[0].amount < 1) erros.push('preço ruim');
    if (p.subscription_period !== undefined && (p.subscription_period !== 2592000 || p.prices[0].amount > 10000)) erros.push('mensalidade ruim');
    return erros;
  }

  sendInvoice(p) {
    const erros = this.cobrancaErrada(p);
    if (p.reply_markup && !p.reply_markup.inline_keyboard?.[0]?.[0]?.pay) erros.push('o primeiro botão devia ser o de pagar');
    const total = p.prices[0].amount;
    const m = this.publicar('sendInvoice', p, {
      invoice: { title: p.title, description: p.description, start_parameter: p.start_parameter ?? '', currency: 'XTR', total_amount: total },
    }, erros);
    if (!m.recusa) this.daConversa(p.chat_id).get(m.message_id).cobranca = { codigo: p.payload, total };
    return m;
  }

  createInvoiceLink(p) {
    const erros = this.cobrancaErrada(p);
    if (erros.length) return this.reprovar('createInvoiceLink', erros);
    const link = `https://t.me/$${this.cobrancas.size + 1}teste`;
    this.cobrancas.set(link, { codigo: p.payload, total: p.prices[0].amount, mensal: p.subscription_period !== undefined });
    return link;
  }

  answerPreCheckoutQuery(p) {
    const q = this.consultas.get(p.pre_checkout_query_id);
    if (!q || q.resposta || this.agora() - q.em > 10_000) return recusa('Bad Request: query is too old and response timeout expired or query ID is invalid');
    if (!p.ok && !p.error_message) return this.reprovar('answerPreCheckoutQuery', ['recusou sem dizer o motivo']);
    q.resposta = p;
    return true;
  }

  getMyStarBalance = () => ({ amount: this.transacoes.reduce((s, t) => s + (t.source ? t.amount : -t.amount), 0) });

  getStarTransactions({ offset = 0, limit = 100 }) {
    if (limit < 1 || limit > 100 || offset < 0) return this.reprovar('getStarTransactions', ['página ruim']);
    return { transactions: this.transacoes.slice(offset, offset + limit) };
  }

  refundStarPayment({ user_id: quem, telegram_payment_charge_id: id }) {
    const t = this.transacoes.find((x) => x.id === id && x.source?.user.id === quem);
    if (!t) return recusa('Bad Request: CHARGE_NOT_FOUND');
    if (this.transacoes.some((x) => x.id === id && x.receiver)) return recusa('Bad Request: CHARGE_ALREADY_REFUNDED');
    const { source, ...resto } = t;
    this.transacoes.push({ ...resto, date: this.segundos(), receiver: source });
    this.novidade({
      message: {
        message_id: this.proximoNumero(quem), from: this.comoPessoa(this.robo), chat: this.chatDe(quem), date: this.segundos(),
        refunded_payment: { currency: 'XTR', total_amount: t.amount, invoice_payload: source.invoice_payload, telegram_payment_charge_id: id },
      },
    });
    return true;
  }

  editUserStarSubscription({ user_id: quem, telegram_payment_charge_id: id, is_canceled: cancelar }) {
    const a = this.assinaturas.get(id);
    if (!a || a.pessoa !== quem) return recusa('Bad Request: SUBSCRIPTION_NOT_FOUND');
    a.cancelada = cancelar;
    return true;
  }

  // ---------------------------------------------------------------- perfil do robô e novidades

  getMe() {
    const errado = problemas('BotFullInfo', this.robo);
    return errado.length ? this.reprovar('getMe', errado) : { ...this.robo };
  }

  getWebhookInfo = () => ({ url: this.webhook, has_custom_certificate: false, pending_update_count: this.novidades.length });
  getUserProfilePhotos = () => ({ total_count: this.perfil.fotos, photos: [] });

  setMySettings(p) {
    Object.assign(this.robo, p);
    return true;
  }

  setMyProfilePhoto() {
    this.perfil.fotos += 1;
    return true;
  }

  guardarTexto(onde, p, valor, maximo) {
    if (valor.length > maximo) return this.reprovar(onde, [`texto com ${valor.length} letras`]);
    this.perfil[onde][p.language_code ?? 'geral'] = valor;
    return true;
  }

  setMyDescription = (p) => this.guardarTexto('descricao', p, p.description, 512);
  setMyShortDescription = (p) => this.guardarTexto('resumo', p, p.short_description, 120);

  setMyCommands(p) {
    const ruins = p.commands.filter((c) => !/^[a-z0-9_]{1,32}$/.test(c.command) || !c.description || c.description.length > 256);
    if (ruins.length || p.commands.length > 100) return this.reprovar('setMyCommands', [`comando ruim: ${JSON.stringify(ruins)}`]);
    this.perfil.comandos[p.language_code ?? 'geral'] = p.commands.map((c) => c.command);
    return true;
  }

  getUpdates({ offset, limit = 100 }) {
    if (this.webhook) return recusa("Conflict: can't use getUpdates method while webhook is active", 409);
    if (offset !== undefined) this.novidades = this.novidades.filter((n) => n.update_id >= offset);
    return this.novidades.slice(0, limit);
  }

  /** Põe uma novidade na fila, conferindo se ela é como as de verdade. */
  novidade(dados) {
    this.proximaNovidade += 1;
    const n = JSON.parse(JSON.stringify({ update_id: this.proximaNovidade, ...dados }));
    const erros = problemas('Update', n);
    if (erros.length) throw new Error(`O teste criou uma novidade fora do padrão: ${erros.join('; ')}`);
    this.novidades.push(n);
    return n;
  }

  // ---------------------------------------------------------------- arquivos

  /** Cria um arquivo e devolve o objeto que o Telegram mandaria. */
  arquivo(tipo, extra = {}) {
    this.contador += 1;
    const id = `${tipo}-${this.contador}`;
    const tamanho = ['photo', 'video', 'animation', 'live_photo', 'sticker'].includes(tipo) ? { width: 640, height: 480 } : {};
    const tempo = ['video', 'animation', 'audio', 'voice', 'video_note', 'live_photo'].includes(tipo) ? { duration: 7 } : {};
    const proprio = {
      sticker: { type: 'regular', is_animated: false, is_video: false, emoji: '😺' },
      video_note: { length: 240 },
      document: { file_name: 'contrato.pdf', mime_type: 'application/pdf' },
    }[tipo];
    const objeto = { file_id: id, file_unique_id: `u${this.contador}`, ...tamanho, ...tempo, ...proprio, ...extra };
    this.arquivos.set(id, { tipo, objeto });
    return objeto;
  }

  // ---------------------------------------------------------------- para os testes lerem

  /** O que está na tela da conversa com o robô, na ordem. */
  tela(chat) {
    return [...this.daConversa(chat).values()].filter((m) => !m.apagada && m.from.id === this.robo.id);
  }

  ultima = (chat) => this.tela(chat).at(-1);
  quantas = (metodo) => this.chamadas.filter((c) => c.metodo === metodo).length;
}

export { recusa };

// ------------------------------------------------------------------ servidor de verdade, para o teste completo

/** Atende por HTTP, como api.telegram.org, para rodar o robô inteiro em outro processo. */
export async function abrirServidor(tg, token) {
  const responder = (res, codigo, corpo) => {
    res.writeHead(codigo, { 'content-type': 'application/json' });
    res.end(JSON.stringify(corpo));
  };
  const servidor = createServer(async (req, res) => {
    try {
      const partes = [];
      for await (const x of req) partes.push(x);
      const [, chave, metodo] = /^\/bot([^/]+)\/(\w+)$/.exec(req.url) ?? [];
      if (chave !== token) return responder(res, 401, { ok: false, error_code: 401, description: 'Unauthorized' });
      const p = await lerPedido(req, Buffer.concat(partes));
      let saida = tg.atender(metodo, p);
      if (metodo === 'getUpdates' && Array.isArray(saida) && !saida.length) {
        await new Promise((pronto) => setTimeout(pronto, 150));
        saida = tg.getUpdates(p);
      }
      if (saida === 'rede') return req.socket.destroy();
      if (saida?.recusa) {
        return responder(res, saida.codigo, {
          ok: false, error_code: saida.codigo, description: saida.descricao, parameters: saida.parametros,
        });
      }
      return responder(res, 200, { ok: true, result: saida });
    } catch (erro) {
      tg.erros.push(`o Telegram de mentira quebrou: ${erro.stack}`);
      return responder(res, 500, { ok: false, error_code: 500, description: 'Internal Server Error' });
    }
  });
  await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  return {
    endereco: `http://127.0.0.1:${servidor.address().port}`,
    fechar: () => new Promise((pronto) => {
      servidor.close(pronto);
      servidor.closeAllConnections();
    }),
  };
}

async function lerPedido(req, corpo) {
  const tipo = req.headers['content-type'] ?? '';
  if (tipo.startsWith('application/json')) return JSON.parse(corpo.toString('utf8') || '{}');
  const formulario = await new Response(corpo, { headers: { 'content-type': tipo } }).formData();
  const p = {};
  for (const [nome, v] of formulario) {
    if (typeof v === 'string') {
      try {
        p[nome] = JSON.parse(v);
      } catch {
        p[nome] = v;
      }
    } else p[nome] = new Anexo(Buffer.from(await v.arrayBuffer()), v.name, v.type);
  }
  return p;
}
