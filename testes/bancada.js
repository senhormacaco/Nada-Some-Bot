// Monta o robô inteiro com um Telegram de mentira e um relógio que o teste controla.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { conhecerRobo } from '../src/apresentacao.js';
import { abrirBanco } from '../src/dados/banco.js';
import { Cifra } from '../src/dados/cifra.js';
import { criarRobo } from '../src/principal.js';
import { resumoDoErro } from '../src/registro.js';
import { TelegramFalso, vigiar } from './telegram-falso.js';

export { recusa } from './telegram-falso.js';

export const SEGUNDO = 1000;
export const MINUTO = 60 * SEGUNDO;
export const HORA = 60 * MINUTO;
export const DIA = 24 * HORA;

const PROVISORIO = fileURLToPath(new URL('./.provisorio/', import.meta.url));

export function pastaProvisoria() {
  mkdirSync(PROVISORIO, { recursive: true });
  const pasta = mkdtempSync(join(PROVISORIO, 'x-'));
  return { pasta, apagar: () => rmSync(pasta, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }) };
}

const conteudoDe = (x) => (typeof x === 'string' ? { text: x } : x);
const CONTEUDO = [
  'text', 'entities', 'caption', 'caption_entities', 'photo', 'video', 'animation', 'audio', 'document', 'voice',
  'video_note', 'sticker', 'location', 'venue', 'contact', 'poll', 'checklist', 'dice', 'has_media_spoiler', 'live_photo',
];
const semConteudoAntigo = (m) => Object.fromEntries(Object.entries(m).filter(([nome]) => !CONTEUDO.includes(nome)));

// ------------------------------------------------------------------ pessoas

let ligacoesFeitas = 0;
let toquesFeitos = 0;

export class Pessoa {
  constructor(tg, { id, nome, sobrenome, usuario, idioma = 'pt-br', robo = false }) {
    Object.assign(this, { tg, id, iniciou: false, bloqueou: false, numero: 0, mensagens: new Map() });
    this.conta = tg.comoPessoa({
      id, is_bot: robo, first_name: nome, last_name: sobrenome, username: usuario, language_code: idioma ?? undefined,
    });
    Object.assign(this, { first_name: nome, last_name: sobrenome, username: usuario, language_code: idioma });
    this.chat = JSON.parse(JSON.stringify({ id, type: 'private', first_name: nome, last_name: sobrenome, username: usuario }));
    tg.pessoas.set(id, this);
  }

  // ---------------------------------------------------------------- com o robô

  escreve(texto, extra = {}) {
    this.iniciou = true;
    const m = { message_id: this.tg.proximoNumero(this.id), from: this.conta, chat: this.chat, date: this.tg.segundos(), ...extra };
    if (texto !== undefined) m.text = texto;
    const comando = /^\/\w+(@\w+)?/.exec(texto ?? '');
    if (comando) m.entities = [{ type: 'bot_command', offset: 0, length: comando[0].length }];
    this.tg.novidade({ message: m });
    return m;
  }

  tela = () => this.tg.tela(this.id);
  ultima = () => this.tela().at(-1);
  textos = () => this.tela().map((m) => m.text ?? m.caption ?? `[${Object.keys(m).find((k) => CONTEUDO.includes(k)) ?? '?'}]`);

  /** Procura um botão pelo nome, da mensagem mais nova para a mais antiga. */
  botao(nome) {
    for (const m of this.tela().reverse()) {
      const b = m.reply_markup?.inline_keyboard.flat().find((x) => (nome instanceof RegExp ? nome.test(x.text) : x.text.includes(nome)));
      if (b) return { m, b };
    }
    return undefined;
  }

  botoes = () => this.ultima().reply_markup?.inline_keyboard.flat().map((b) => b.text) ?? [];

  toca(nome) {
    const achado = this.botao(nome);
    assert.ok(achado, `não achei o botão ${nome}; na última tela há: ${this.botoes().join(' | ')}`);
    assert.ok(achado.b.callback_data, `o botão ${nome} não é de tocar`);
    return this.tocaCodigo(achado.b.callback_data, achado.m);
  }

  tocaCodigo(data, m = this.ultima(), { antiga = false } = {}) {
    toquesFeitos += 1;
    const id = `toque${toquesFeitos}`;
    const { silenciosa, resposta, dados, cobranca, apagada, ...limpa } = m;
    const message = antiga ? { chat: this.chat, message_id: m.message_id, date: 0 } : limpa;
    this.tg.toques.set(id, { quem: this.id, data });
    this.tg.novidade({ callback_query: { id, from: this.conta, message, chat_instance: '1', data } });
    return this.tg.toques.get(id);
  }

  mudaAcesso(antes, depois) {
    const user = this.tg.comoPessoa(this.tg.robo);
    const membro = (status) => (status === 'kicked' ? { status, user, until_date: 0 } : { status, user });
    this.tg.novidade({
      my_chat_member: { chat: this.chat, from: this.conta, date: this.tg.segundos(), old_chat_member: membro(antes), new_chat_member: membro(depois) },
    });
  }

  bloqueia({ avisar = true } = {}) {
    this.bloqueou = true;
    if (avisar) this.mudaAcesso('member', 'kicked');
  }

  desbloqueia() {
    this.bloqueou = false;
    this.mudaAcesso('kicked', 'member');
  }

  // ---------------------------------------------------------------- robô ligado à conta

  liga({ avisar = true } = {}) {
    ligacoesFeitas += 1;
    const l = { id: `lig${ligacoesFeitas}`, ativa: true, criada: this.tg.segundos() };
    l.dados = () => ({ id: l.id, user: this.conta, user_chat_id: this.id, date: l.criada, rights: {}, is_enabled: l.ativa });
    this.tg.ligacoes.set(l.id, l);
    this.ligacao = l;
    this.iniciou = true;
    if (avisar) this.tg.novidade({ business_connection: l.dados() });
    return l;
  }

  desliga() {
    this.ligacao.ativa = false;
    this.tg.novidade({ business_connection: this.ligacao.dados() });
  }

  entrega(tipo, dados) {
    if (this.ligacao?.ativa) this.tg.novidade({ [tipo]: { business_connection_id: this.ligacao.id, ...dados } });
  }

  /** `de` escreve para esta pessoa, em conversa particular. */
  recebe(de, conteudo, { minha = false, ...extra } = {}) {
    this.numero += 1;
    const m = {
      message_id: this.numero, date: this.tg.segundos(), chat: de.chat, from: minha ? this.conta : de.conta, ...conteudoDe(conteudo), ...extra,
    };
    this.mensagens.set(m.message_id, m);
    this.entrega('business_message', m);
    return m;
  }

  manda = (para, conteudo, extra = {}) => this.recebe(para, conteudo, { ...extra, minha: true });

  edita(m, conteudo) {
    const nova = { ...semConteudoAntigo(this.mensagens.get(m.message_id)), ...conteudoDe(conteudo), edit_date: this.tg.segundos() };
    this.mensagens.set(m.message_id, nova);
    this.entrega('edited_business_message', nova);
    return nova;
  }

  apaga(...lista) {
    this.entrega('deleted_business_messages', { chat: lista[0].chat, message_ids: lista.map((m) => m.message_id) });
  }

  // ---------------------------------------------------------------- Stars

  /** Toca em pagar. O pagamento só anda depois que o robô responder: use `confirma`. */
  paga({ codigo, total, mensal = false }) {
    const id = `consulta${this.tg.consultas.size + 1}`;
    this.tg.consultas.set(id, { em: this.tg.agora(), codigo, total, mensal, pessoa: this.id });
    this.tg.novidade({ pre_checkout_query: { id, from: this.conta, currency: 'XTR', total_amount: total, invoice_payload: codigo } });
    return this.tg.consultas.get(id);
  }

  /** O Telegram cobra e conta ao robô. */
  confirma(q, { avisar = true } = {}) {
    assert.equal(q.resposta?.ok, true, `o robô recusou a cobrança: ${q.resposta?.error_message}`);
    return this.cobranca(q, { avisar, primeira: true });
  }

  cobranca({ codigo, total, mensal }, { avisar = true, primeira = false } = {}) {
    const id = `cobranca${this.tg.transacoes.length + 1}`;
    const ate = this.tg.segundos() + 2592000;
    this.tg.transacoes.push({
      id, amount: total, date: this.tg.segundos(),
      source: {
        type: 'user', transaction_type: 'invoice_payment', user: this.conta, invoice_payload: codigo, ...(mensal && { subscription_period: 2592000 }),
      },
    });
    if (mensal && primeira) this.tg.assinaturas.set(id, { pessoa: this.id, codigo });
    const recorrente = mensal && { subscription_expiration_date: ate, is_recurring: true, ...(primeira && { is_first_recurring: true }) };
    if (avisar) {
      this.escreve(undefined, {
        successful_payment: {
          currency: 'XTR', total_amount: total, invoice_payload: codigo, telegram_payment_charge_id: id, provider_payment_charge_id: '', ...recorrente,
        },
      });
    }
    return id;
  }
}

// ------------------------------------------------------------------ grupos

export class Grupo {
  constructor(tg, { id, nome, tipo = 'supergroup' }) {
    Object.assign(this, { tg, id, membros: new Map(), ultima: 0 });
    this.chat = { id, type: tipo, title: nome };
    tg.grupos.set(id, this);
  }

  muda(id, novo, por) {
    const antes = this.membros.get(id) ?? { status: 'left' };
    this.membros.set(id, novo);
    if (id !== this.tg.robo.id) return;
    this.tg.novidade({
      my_chat_member: {
        chat: this.chat, from: this.tg.comoPessoa(por.conta ?? por), date: this.tg.segundos(),
        old_chat_member: this.tg.comoMembro(id, antes), new_chat_member: this.tg.comoMembro(id, novo),
      },
    });
  }

  entra(pessoa, status = 'member') {
    this.membros.set(pessoa.id, { status });
  }

  adicionaRobo(por, status = 'member') {
    this.muda(this.tg.robo.id, { status }, por);
  }

  tiraRobo(por) {
    this.muda(this.tg.robo.id, { status: 'kicked' }, por);
  }

  escreve(pessoa, conteudo, extra = {}) {
    this.ultima += 1;
    const m = { message_id: this.ultima, from: pessoa.conta, chat: this.chat, date: this.tg.segundos(), ...conteudoDe(conteudo), ...extra };
    this.tg.daConversa(this.id).set(m.message_id, { ...m });
    if (!['left', 'kicked'].includes(this.membros.get(this.tg.robo.id)?.status ?? 'left')) this.tg.novidade({ message: m });
    return m;
  }

  edita(m, conteudo) {
    const nova = { ...semConteudoAntigo(m), ...conteudoDe(conteudo), edit_date: this.tg.segundos() };
    this.tg.daConversa(this.id).set(m.message_id, { ...nova });
    this.tg.novidade({ edited_message: nova });
    return nova;
  }

  /** Em grupo o Telegram não avisa o robô. */
  apaga(...lista) {
    for (const m of lista) this.tg.daConversa(this.id).get(m.message_id).apagada = true;
  }
}

// ------------------------------------------------------------------ bancada

export async function montar({ inicio = Date.UTC(2026, 11, 25, 15), robo } = {}) {
  const relogio = { agora: inicio };
  const tg = new TelegramFalso({ agora: () => relogio.agora, robo });
  const { pasta, apagar } = pastaProvisoria();
  const banco = abrirBanco(':memory:');
  const cifra = new Cifra(randomBytes(32));
  const registro = { linhas: [] };
  for (const tipo of ['info', 'aviso', 'erro']) {
    registro[tipo] = (texto, erro) => registro.linhas.push({ tipo, texto: erro ? `${texto}: ${resumoDoErro(erro)}` : texto, erro });
  }
  const b = { tg, relogio, banco, cifra, registro, pasta };
  let proximoId = 1000;

  /** Liga o robô. Chamar de novo simula ele cair e voltar: só o que está no banco continua. */
  b.ligarRobo = async () => {
    b.robo = criarRobo({
      config: { raiz: pasta, marca: '', pastaDeSegredos: join(pasta, 'segredos') },
      api: tg.api, banco, cifra, registro, agora: () => relogio.agora,
    });
    b.r = b.robo.r;
    await conhecerRobo(b.r, b.robo.parando);
  };
  await b.ligarRobo();

  b.pessoa = (nome, dados = {}) => {
    proximoId += 1;
    return new Pessoa(tg, { id: proximoId, nome, ...dados });
  };
  b.grupo = (nome, dados = {}) => {
    proximoId += 1;
    return new Grupo(tg, { id: -1_000_000_000_000 - proximoId, nome, ...dados });
  };

  let ultimaConferencia = 0;

  /** Uma volta de tudo o que o robô faz sozinho. */
  async function volta() {
    for (;;) {
      const ate = b.r.repo.lerEstado('ultima_atualizacao');
      const lote = tg.getUpdates({ offset: ate ? ate.id + 1 : undefined });
      if (!lote.length) break;
      await b.r.eventos.tratarLote(lote.map((n) => vigiar('Update', structuredClone(n))));
      await b.r.assentar();
    }
    b.r.alertas.bater();
    if (tg.grupos.size && relogio.agora - ultimaConferencia >= SEGUNDO) {
      ultimaConferencia = relogio.agora;
      await b.r.grupos.conferir();
    }
    for (;;) {
      const antes = tg.chamadas.length;
      b.r.fila.rodada();
      await b.r.fila.assentar();
      await b.r.assentar();
      if (tg.chamadas.length === antes) break;
    }
  }

  /** Deixa o tempo andar com o robô trabalhando. */
  b.passar = async (ms = 0) => {
    const fim = relogio.agora + ms;
    await volta();
    while (relogio.agora < fim) {
      relogio.agora = Math.min(fim, relogio.agora + 500);
      await volta();
    }
  };

  /** Salta o tempo de uma vez e deixa o robô trabalhar um pouco. */
  b.pular = async (ms, depois = 5 * SEGUNDO) => {
    relogio.agora += ms;
    await b.passar(depois);
  };

  /** Liga o robô à conta de alguém e limpa a tela. O convite para apoiar só aparece se o teste pedir. */
  b.ligada = async (nome, { lembrar = false, ...dados } = {}) => {
    const p = b.pessoa(nome, dados);
    p.escreve('/start');
    p.liga();
    await b.passar(3 * SEGUNDO);
    if (!lembrar) b.r.repo.ajustarUsuario(p.id, 'lembrar_apoio', 0);
    b.esvaziar(p);
    return p;
  };

  /** Tira da tela o que já foi conferido, para olhar só o que vem depois. */
  b.esvaziar = (...pessoas) => {
    for (const p of pessoas) tg.daConversa(p.id).clear();
  };

  /** Registra alguém como dono do robô, do jeito de verdade: pelo link de uso único. */
  b.dono = async (nome = 'Dona') => {
    const p = b.pessoa(nome);
    const link = b.r.painel.prepararCodigo();
    p.escreve(`/start ${new URL(link).searchParams.get('start')}`);
    await b.passar(2 * SEGUNDO);
    assert.ok(b.r.painel.ehDono(p.id));
    b.esvaziar(p);
    return p;
  };

  /** Problemas esperados neste teste: confere que aconteceram e tira da lista. */
  b.esperado = (regra, tipo = 'erro') => {
    const achados = registro.linhas.filter((l) => l.tipo === tipo && regra.test(l.texto));
    assert.ok(achados.length, `esperava ${tipo} ${regra}; houve: ${registro.linhas.map((l) => l.texto).join(' / ')}`);
    registro.linhas = registro.linhas.filter((l) => !achados.includes(l));
    return achados;
  };

  /** Todo teste termina com o robô sem nenhum problema escondido. */
  b.fim = async ({ deuCerto }) => {
    try {
      if (!deuCerto) return;
      assert.deepEqual(tg.erros, [], 'pedidos fora das regras do Telegram');
      assert.deepEqual(registro.linhas.filter((l) => l.tipo !== 'info').map((l) => l.texto), [], 'erros anotados pelo robô');
      const semResposta = [...tg.toques.values()].filter((q) => !q.respondido && !q.ignorar);
      assert.deepEqual(semResposta, [], 'toques sem resposta');
      assert.equal(banco.conferir(), 'ok');
      assert.deepEqual(banco.q('PRAGMA foreign_key_check').all(), []);
    } finally {
      banco.fechar();
      apagar();
    }
  };
  return b;
}

/** Um teste com o robô inteiro montado. */
export function cenario(nome, fazer, opcoes) {
  test(nome, async () => {
    const b = await montar(opcoes);
    let deuCerto = false;
    try {
      await fazer(b);
      deuCerto = true;
    } catch (erro) {
      const linhas = [...b.tg.erros, ...b.registro.linhas.filter((l) => l.tipo !== 'info').map((l) => l.erro?.stack ?? l.texto)];
      if (linhas.length) erro.stack = `${erro.message}\n--- o robô anotou:\n${linhas.slice(0, 5).join('\n')}\n${erro.stack}`;
      throw erro;
    } finally {
      await b.fim({ deuCerto });
    }
  });
}

/** Confere que algum texto da lista combina com a regra. */
export function tem(lista, regra) {
  assert.ok(lista.some((x) => regra.test(x)), `não achei ${regra} em:\n${lista.join('\n---\n')}`);
}

export function naoTem(lista, regra) {
  assert.ok(!lista.some((x) => regra.test(x)), `não devia ter ${regra} em:\n${lista.join('\n---\n')}`);
}
