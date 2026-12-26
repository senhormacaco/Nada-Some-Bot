// Lê uma mensagem do Telegram e guarda só o necessário para mostrá-la depois.
import { limparMarcacoes, Texto } from './texto.js';

// Avisos do próprio Telegram ("fulano entrou", "chamada encerrada"...). Nunca são guardados.
const SERVICO = [
  'new_chat_members', 'left_chat_member', 'chat_owner_left', 'chat_owner_changed', 'new_chat_title',
  'new_chat_photo', 'delete_chat_photo', 'group_chat_created', 'supergroup_chat_created',
  'channel_chat_created', 'message_auto_delete_timer_changed', 'migrate_to_chat_id',
  'migrate_from_chat_id', 'pinned_message', 'successful_payment', 'refunded_payment', 'users_shared',
  'chat_shared', 'gift', 'unique_gift', 'gift_upgrade_sent', 'connected_website',
  'write_access_allowed', 'passport_data', 'proximity_alert_triggered', 'boost_added',
  'chat_background_set', 'checklist_tasks_done', 'checklist_tasks_added', 'direct_message_price_changed',
  'forum_topic_created', 'forum_topic_edited', 'forum_topic_closed', 'forum_topic_reopened',
  'general_forum_topic_hidden', 'general_forum_topic_unhidden', 'giveaway_created',
  'giveaway_completed', 'managed_bot_created', 'paid_message_price_changed', 'paid_messages_waived',
  'poll_option_added', 'poll_option_deleted', 'suggested_post_approved',
  'suggested_post_approval_failed', 'suggested_post_declined', 'suggested_post_paid',
  'suggested_post_refunded', 'ton_wallet_transfer', 'video_chat_scheduled', 'video_chat_started',
  'video_chat_ended', 'video_chat_participants_invited', 'web_app_data',
];

/** Tipos que o robô consegue mandar de volta como arquivo. */
export const COM_ARQUIVO = new Set([
  'foto', 'foto_viva', 'video', 'gif', 'audio', 'arquivo', 'voz', 'redondo', 'figurinha',
]);

/** Encurta sem partir um emoji ao meio. */
const curto = (s, maximo) => (s.length > maximo ? s.slice(0, maximo).replace(/[\uD800-\uDBFF]$/, '') : s);
const texto = (v, maximo = 512) => (v === undefined || v === null ? undefined : curto(String(v), maximo));

// Sinais invisíveis que escondem ou viram do avesso o que está escrito.
const TRUQUES = /[\p{Cc}\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/gu;
const VAZIOS = /[\s\u115F\u1160\u200C\u200D\u2800\u3164\uFFA0]/g;
/** Nome em uma linha só, sem truques. Vazio se não sobrar nada para ler. */
function linha(v, maximo) {
  const s = String(v ?? '').replace(/\s+/g, ' ').replace(TRUQUES, '').trim();
  return s.replace(VAZIOS, '') ? curto(s, maximo) : '';
}

function semVazios(objeto) {
  for (const chave of Object.keys(objeto)) {
    const v = objeto[chave];
    if (v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length)) {
      delete objeto[chave];
    }
  }
  return objeto;
}

const arquivo = (a) =>
  semVazios({
    id: a.file_id,
    u: a.file_unique_id,
    n: linha(a.file_name, 200),
    m: texto(a.mime_type, 100),
    k: a.file_size,
    d: a.duration,
    a: linha(a.performer, 100),
    h: linha(a.title, 100),
  });

const maiorFoto = (tamanhos) =>
  tamanhos.reduce((m, f) => ((f.width ?? 0) * (f.height ?? 0) >= (m.width ?? 0) * (m.height ?? 0) ? f : m));

/** Nome de uma pessoa, de um grupo ou de um canal (só estes dois têm título). */
export function nomeDe(p) {
  const nome = p?.first_name ? [p.first_name, p.last_name].filter(Boolean).join(' ') : p?.title;
  return linha(nome, 128) || p?.username || '?';
}

export const perfilDe = (p) => semVazios({ n: nomeDe(p), u: texto(p?.username, 64) });

function origem(o) {
  if (!o) return undefined;
  if (o.type === 'user') return nomeDe(o.sender_user);
  if (o.type === 'hidden_user') return texto(o.sender_user_name, 128);
  if (o.type === 'chat') return nomeDe(o.sender_chat);
  if (o.type === 'channel') return nomeDe(o.chat);
  return undefined;
}

// ------------------------------------------------------------------ mensagem formatada em blocos

function textoRico(r) {
  if (r === undefined || r === null) return new Texto();
  if (typeof r === 'string') return new Texto(r);
  if (Array.isArray(r)) return r.reduce((t, parte) => t.escrever(textoRico(parte)), new Texto());
  const dentro = textoRico(r.text);
  const simples = {
    bold: 'bold', italic: 'italic', underline: 'underline', strikethrough: 'strikethrough',
    spoiler: 'spoiler', code: 'code',
  }[r.type];
  if (simples) return new Texto().marcar(simples, dentro);
  if (r.type === 'url' && r.url) return new Texto().marcar('text_link', dentro, { url: r.url });
  if (r.type === 'custom_emoji') return new Texto(r.alternative_text ?? '');
  if (r.type === 'mathematical_expression') return new Texto(r.expression ?? '');
  if (r.type === 'button') return new Texto(r.button?.text ?? '');
  return dentro;
}

function blocos(lista, nivel = 0) {
  const saida = new Texto();
  if (!Array.isArray(lista) || nivel > 8) return saida;
  const linha = (x) => {
    const t = Texto.de(x).aparar();
    if (!t.t) return;
    if (saida.t) saida.linha();
    saida.escrever(t);
  };
  for (const b of lista) {
    if (b.type === 'heading') linha(new Texto().negrito(textoRico(b.text)));
    else if (b.type === 'divider') linha('———');
    else if (b.type === 'mathematical_expression') linha(b.expression ?? '');
    else if (b.type === 'list') {
      for (const item of b.items ?? []) {
        const marca = item.has_checkbox ? (item.is_checked ? '☑' : '☐') : (item.label ?? '•');
        linha(new Texto(`${marca} `).escrever(blocos(item.blocks, nivel + 1)));
      }
    } else if (b.type === 'table') {
      for (const fila of b.cells ?? []) {
        const celulas = new Texto();
        fila.forEach((c, i) => celulas.escrever(i ? ' | ' : '').escrever(textoRico(c?.text)));
        linha(celulas);
      }
    } else {
      if (b.summary) linha(new Texto().negrito(textoRico(b.summary)));
      if (b.text !== undefined) linha(textoRico(b.text));
      if (b.blocks) linha(blocos(b.blocks, nivel + 1));
      if (b.caption) linha(textoRico(b.caption?.text ?? b.caption));
      if (b.credit) linha(textoRico(b.credit));
    }
  }
  return saida;
}

// ------------------------------------------------------------------ leitura da mensagem

function identificar(m) {
  if (m.animation) return { t: 'gif', f: arquivo(m.animation) };
  if (m.live_photo) {
    const fotos = m.live_photo.photo ?? m.photo;
    return { t: 'foto_viva', f: arquivo(m.live_photo), g: fotos?.length ? maiorFoto(fotos).file_id : undefined };
  }
  if (m.photo?.length) return { t: 'foto', f: arquivo(maiorFoto(m.photo)) };
  if (m.video) return { t: 'video', f: arquivo(m.video) };
  if (m.video_note) return { t: 'redondo', f: arquivo(m.video_note) };
  if (m.voice) return { t: 'voz', f: arquivo(m.voice) };
  if (m.audio) return { t: 'audio', f: arquivo(m.audio) };
  if (m.document) return { t: 'arquivo', f: arquivo(m.document) };
  if (m.sticker) return { t: 'figurinha', f: arquivo(m.sticker), z: { e: m.sticker.emoji } };
  if (m.paid_media) return { t: 'paga', z: { n: m.paid_media.star_count, q: m.paid_media.paid_media?.length } };
  if (m.contact) {
    const c = m.contact;
    return { t: 'contato', z: { n: nomeDe(c), f: texto(c.phone_number, 64) } };
  }
  if (m.venue) {
    const v = m.venue;
    return {
      t: 'lugar',
      z: { la: v.location?.latitude, lo: v.location?.longitude, n: texto(v.title, 256), e: texto(v.address, 512) },
    };
  }
  if (m.location) {
    const l = m.location;
    return { t: 'local', z: { la: l.latitude, lo: l.longitude, vivo: Boolean(l.live_period) } };
  }
  if (m.poll) {
    const p = m.poll;
    return {
      t: 'enquete',
      z: { n: texto(p.question), i: (p.options ?? []).map((o) => texto(o.text, 200)), d: texto(p.description, 1024) },
    };
  }
  if (m.checklist) {
    const c = m.checklist;
    return { t: 'lista', z: { n: texto(c.title), i: (c.tasks ?? []).map((i) => texto(i.text, 500)) } };
  }
  if (m.dice) return { t: 'dado', z: { e: m.dice.emoji, v: m.dice.value } };
  if (m.game) return { t: 'jogo', z: { n: texto(m.game.title), d: texto(m.game.text ?? m.game.description, 1024) } };
  if (m.story) return { t: 'historia', z: { n: nomeDe(m.story.chat) } };
  if (m.invoice) return { t: 'fatura', z: { n: texto(m.invoice.title), d: texto(m.invoice.description) } };
  if (m.giveaway || m.giveaway_winners) return { t: 'sorteio' };
  if (m.widget) return { t: 'widget' };
  if (typeof m.text === 'string' || m.rich_message) return { t: 'texto' };
  return { t: 'outro' };
}

export const ehServico = (m) => SERVICO.some((campo) => m[campo] !== undefined);

/**
 * Formato guardado: t tipo, x texto, e marcações, f arquivo, g capa da foto viva, p protegida,
 * s com véu, o encaminhada de, a autor (só em grupo), z dados próprios do tipo.
 */
export function normalizar(m, { autor } = {}) {
  if (!m || ehServico(m)) return null;
  const c = identificar(m);
  let corpo;
  if (m.rich_message) corpo = blocos(m.rich_message.blocks).aparar().cortar(16_000);
  else {
    const escrito = m.text ?? m.caption ?? '';
    corpo = new Texto(escrito, limparMarcacoes(m.entities ?? m.caption_entities, escrito.length));
  }
  if (c.z) semVazios(c.z);
  return semVazios({
    ...c,
    x: corpo.t,
    e: corpo.e,
    p: m.has_protected_content ? 1 : undefined,
    s: m.has_media_spoiler ? 1 : undefined,
    o: origem(m.forward_origin),
    a: autor,
  });
}

/** O que muda numa edição de verdade. Localização ao vivo, votos e tarefas marcadas ficam de fora. */
export function assinatura(c) {
  const z = { ...(c.z ?? {}) };
  if (z.vivo) {
    delete z.la;
    delete z.lo;
  }
  const marcas = (c.e ?? []).map((m) => [m.type, m.offset, m.length, m.url ?? m.custom_emoji_id ?? m.unix_time ?? '']);
  return JSON.stringify([c.t, c.x ?? '', marcas, c.f?.u ?? '', z, c.s ?? 0]);
}

/** No modo sem conteúdo fica só o tipo e uma marca que não permite reconstruir a mensagem. */
export const semConteudo = (c, cifra) =>
  semVazios({ t: c.t, so: 1, marca: cifra.marca(assinatura(c)), a: c.a, p: c.p });

export const mesmoConteudo = (antigo, novo, cifra) =>
  antigo.so ? antigo.marca === (novo.so ? novo.marca : cifra.marca(assinatura(novo))) : !novo.so && assinatura(antigo) === assinatura(novo);

export const textoDe = (c) => new Texto(c.x ?? '', c.e ?? []);

/** Links em que o texto mostrado é diferente do endereço de verdade. */
export function linksEscondidos(c) {
  const vistos = new Set();
  const lista = [];
  for (const m of c.e ?? []) {
    if (m.type !== 'text_link') continue;
    const mostrado = c.x.slice(m.offset, m.offset + m.length).trim();
    const simples = (s) => s.replace(/^https?:\/\//i, '').replace(/\/$/, '').toLowerCase();
    if (simples(mostrado) === simples(m.url) || vistos.has(m.url)) continue;
    vistos.add(m.url);
    lista.push({ texto: mostrado, url: m.url });
  }
  return lista;
}
