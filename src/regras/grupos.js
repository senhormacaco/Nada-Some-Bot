// O robô em grupos. Quem adicionou é o responsável: só essa pessoa recebe os avisos.
// O Telegram não conta quando uma mensagem de grupo é apagada, então o robô pergunta de tempos
// em tempos se cada uma ainda existe.
import { HORA, MINUTO, SEGUNDO } from '../dados/repositorio.js';
import { ErroTelegram } from '../telegram/api.js';
import { mensagem, teclado } from './avisos.js';
import { lerComando } from './comandos.js';
import { nomeDe, perfilDe } from './conteudo.js';
import { sumiuSozinha } from './guarda.js';

/** Quanto esperar depois de cada conferência; passadas essas, de hora em hora. */
const ESPERAS = [2, 5, 5, 10, 15, 30].map((n) => n * MINUTO);
const CONFERIR_ATE = 48 * HORA;
const POR_RODADA = 4;
const VIZINHAS = 20;
const ENTRE_VIZINHAS = 30 * SEGUNDO;
const SEM_REDE = 10 * SEGUNDO;

const SUMIU = /message to react not found|MESSAGE_ID_INVALID/i;
const VIROU_SUPERGRUPO = /upgraded to a supergroup/i;

const manda = (x) => x?.status === 'creator' || x?.status === 'administrator';
const estaDentro = (x) => manda(x) || x?.status === 'member' || (x?.status === 'restricted' && x.is_member === true);
const passageiro = (erro) => !(erro instanceof ErroTelegram) || erro.codigo === 429;

export function criarGrupos(r) {
  const { repo, api } = r;
  const preparando = new Set();
  const pausas = new Map();
  const adiantadas = new Map();
  // Grupos em que o Telegram já confirmou que uma mensagem de alguém existe: sem isso, um "sumiu" não vale.
  const provados = new Set();
  let semRedeAte = 0;
  let vez = 0;

  const mandar = (u, texto) => r.enviar(u.chat_id, [mensagem(texto)]);

  // ------------------------------------------------------------------ entrar e sair

  /** Sai do grupo sem reclamar se já estava fora. */
  function deixar(chat) {
    r.depois(async () => {
      try {
        await api.chamar('leaveChat', { chat_id: chat });
      } catch (erro) {
        if (passageiro(erro)) throw erro;
      }
    });
  }

  function largar(g, texto) {
    const u = repo.usuario(g.usuario_id);
    const conversa = repo.conversa(u.id, g.chat_id);
    if (conversa.sem_prazo) repo.mudarSemPrazo(u.id, g.chat_id, false, u.dias_guardar, r.agora());
    repo.apagarGrupo(g.chat_id);
    if (texto) mandar(u, r.t(u)(texto, { nome: conversa.perfil.n }));
  }

  /** A pessoa pediu para o robô sair. */
  function sair(u, chat) {
    const g = repo.grupo(chat);
    if (g?.usuario_id !== u.id) return;
    largar(g);
    deixar(chat);
  }

  function assumir(chat, de) {
    if (r.painel.banido(de.id)) return;
    const u = r.conhecer(de, de.id);
    repo.garantirConversa(u.id, chat.id, perfilDe(chat), r.agora());
    repo.gravarGrupo(chat.id, u.id, r.agora());
    preparar(chat.id);
  }

  /** O robô entrou, saiu ou mudou de permissão em um grupo ou canal. */
  function presenca({ chat, from, date, old_chat_member: antes, new_chat_member: depois }) {
    if (chat.type === 'channel') {
      if (estaDentro(depois)) deixar(chat.id);
      return;
    }
    const g = repo.grupo(chat.id);
    if (!estaDentro(depois)) {
      if (g) largar(g, 'grupo_saiu');
      return;
    }
    if (!estaDentro(antes)) {
      // Virar supergrupo também aparece como entrada: o responsável continua o mesmo.
      if (g?.avisado_em && date * 1000 < g.desde + MINUTO) return;
      if (g) repo.apagarGrupo(chat.id);
      // Entrou pelas mãos de um administrador anônimo: fica sem responsável até alguém escrever /start.
      if (!from.is_bot) assumir(chat, from);
      return;
    }
    if (g && manda(antes) !== manda(depois) && !r.eu.can_read_all_group_messages) {
      repo.testarGrupoDeNovo(chat.id, r.agora());
      preparar(chat.id);
    }
  }

  /** Um administrador escreveu /start no grupo: vira responsável se não houver ninguém recebendo. */
  function pedirParaCuidar({ chat, from, sender_chat: emNomeDe }, g) {
    if (!from || from.is_bot || emNomeDe) return;
    const atual = g && repo.usuario(g.usuario_id);
    if (atual?.id === from.id) return;
    if (atual && !atual.bloqueou_em) {
      const quem = repo.usuario(from.id);
      if (quem) mandar(quem, r.t(quem)('grupo_ocupado', { nome: perfilDe(chat).n }));
      return;
    }
    r.depois(async () => {
      if (!manda(await api.chamar('getChatMember', { chat_id: chat.id, user_id: from.id }))) return;
      r.transacao(() => {
        if (repo.grupo(chat.id)?.usuario_id === g?.usuario_id) assumir(chat, from);
      });
    });
  }

  // ------------------------------------------------------------------ apresentação e teste

  function preparar(chat) {
    r.depois(async () => {
      if (preparando.has(chat)) return;
      preparando.add(chat);
      try {
        await prepararGrupo(chat);
      } catch (erro) {
        // Falha de rede: o grupo continua sem teste e entra na próxima tentativa.
        if (!passageiro(erro)) r.transacao(() => repo.marcarPercepcao(chat, false));
        r.registro.erro('Não terminei de preparar um grupo', erro);
      } finally {
        preparando.delete(chat);
      }
    });
  }

  async function prepararGrupo(chat) {
    const g = repo.grupo(chat);
    if (!g) return;
    // Enquanto espera o Telegram, o grupo pode ter saído da lista ou trocado de responsável.
    const naMesma = (fazer) =>
      r.transacao(() => {
        const x = repo.grupo(chat);
        if (x?.usuario_id !== g.usuario_id || x.desde !== g.desde) return false;
        fazer(x);
        return true;
      });
    const u = repo.usuario(g.usuario_id);
    const t = r.t(u);
    const nome = repo.conversa(u.id, chat).perfil.n;

    if (!g.avisado_em) {
      const abrir = teclado([[{ text: t.s('b_abrir'), url: `https://t.me/${r.eu.username}?start=grupo` }]]);
      const ola = mensagem(t('grupo_ola', { marca: r.marca, nome: u.perfil.n }), { teclado: abrir });
      let aviso;
      try {
        aviso = await api.chamar('sendMessage', { chat_id: chat, ...ola.p });
      } catch (erro) {
        if (passageiro(erro) || VIROU_SUPERGRUPO.test(erro.descricao)) return;
        // Sem poder contar que está ali, o robô não fica.
        naMesma((x) => {
          largar(x, 'grupo_sem_aviso');
          deixar(chat);
        });
        return;
      }
      if (!naMesma(() => repo.marcarGrupoAvisado(chat, aviso.message_id, r.agora()))) return;
    }

    const { message_auto_delete_time: relogio = 0 } = await api.chamar('getChat', { chat_id: chat });
    const percebe = await testarPercepcao(chat, t);
    const le =
      r.eu.can_read_all_group_messages === true ||
      manda(await api.chamar('getChatMember', { chat_id: chat, user_id: r.eu.id }));
    naMesma(() => {
      repo.ajustarConversa(u.id, chat, 'auto_apaga', relogio);
      repo.marcarPercepcao(chat, percebe);
      mandar(u, t(!le ? 'grupo_sem_leitura' : percebe ? 'grupo_pronto' : 'grupo_so_edicoes', { nome }));
    });
  }

  /** Manda uma mensagem de teste, apaga e vê se o Telegram conta a diferença. */
  async function testarPercepcao(chat, t) {
    const teste = await api.chamar('sendMessage', {
      chat_id: chat,
      text: t.s('grupo_teste'),
      disable_notification: true,
    });
    const alvo = { chat_id: chat, message_id: teste.message_id };
    let apagada = false;
    try {
      const antes = await existe(alvo.chat_id, alvo.message_id);
      await api.chamar('deleteMessage', alvo);
      apagada = true;
      const depois = antes ? await existe(alvo.chat_id, alvo.message_id) : null;
      if (antes === undefined || depois === undefined) throw new Error('O teste do grupo ficou pela metade');
      return antes === true && depois === false;
    } finally {
      if (!apagada) await api.chamar('deleteMessage', alvo).catch(() => {});
    }
  }

  /** true existe, false sumiu, null o Telegram não disse, undefined tente mais tarde. */
  async function existe(chat, id) {
    try {
      // Sem dizer qual reação, o pedido não muda nada; só responde se a mensagem está lá.
      await api.chamar('setMessageReaction', { chat_id: chat, message_id: id });
      return true;
    } catch (erro) {
      if (!(erro instanceof ErroTelegram)) {
        semRedeAte = r.agora() + SEM_REDE;
        return undefined;
      }
      if (erro.codigo === 429) {
        pausas.set(chat, r.agora() + (erro.esperar + 1) * SEGUNDO);
        return undefined;
      }
      return SUMIU.test(erro.descricao) ? false : null;
    }
  }

  // ------------------------------------------------------------------ mensagens

  function chegou(m, { editada = false } = {}) {
    const { chat } = m;
    if (m.migrate_to_chat_id) {
      repo.levarGrupo(chat.id, m.migrate_to_chat_id, perfilDe(chat), r.agora());
      return;
    }
    const g = repo.grupo(chat.id);
    if (!editada && ['start', 'inicio'].includes(lerComando(m.text, r.eu.username)?.nome)) {
      pedirParaCuidar(m, g);
      return;
    }
    // Nada é guardado antes de o grupo saber que o robô está ali.
    if (!g?.avisado_em) return;
    const u = repo.usuario(g.usuario_id);
    const relogio = m.message_auto_delete_timer_changed;
    if (relogio) {
      repo.ajustarConversa(u.id, chat.id, 'auto_apaga', relogio.message_auto_delete_time);
      return;
    }
    if (m.left_chat_member?.id === u.id) {
      // Quem saiu do grupo não pode continuar vendo o que se passa nele.
      largar(g, 'grupo_saiu');
      deixar(chat.id);
      return;
    }
    const emNomeDe = m.sender_chat;
    if (!emNomeDe && (!m.from || m.from.is_bot)) return;
    const conversa = repo.garantirConversa(u.id, chat.id, perfilDe(chat), r.agora());
    const opcoes = {
      minha: !emNomeDe && m.from.id === u.id,
      autor: emNomeDe ? { n: perfilDe(emNomeDe).n } : { n: nomeDe(m.from), u: m.from.id },
      conferir: g.percebe_apagadas !== 0,
    };
    if (editada) r.guarda.editar(u, conversa, m, opcoes);
    else r.guarda.receber(u, conversa, m, opcoes);
  }

  // ------------------------------------------------------------------ conferência

  /** Uma passada: no máximo uma pergunta por grupo e quatro ao todo. */
  async function conferir() {
    const agora = r.agora();
    if (agora < semRedeAte) return;
    const prontos = repo.gruposParaConferir(agora).filter((g) => (pausas.get(g.chat_id) ?? 0) <= agora);
    const quantos = Math.min(POR_RODADA, prontos.length);
    const escolhidos = Array.from({ length: quantos }, (_, i) => prontos[(vez + i) % prontos.length]);
    vez = quantos ? (vez + quantos) % prontos.length : 0;
    await Promise.all(escolhidos.map((g) => conferirUma(repo.mensagemParaConferir(g, agora))));
  }

  /** Pergunta por outra mensagem do grupo e pela apresentação do robô, até uma existir. */
  async function provar(m) {
    for (const id of [repo.outraDoGrupo(m)?.mensagem_id, repo.grupo(m.chat_id)?.aviso_id]) {
      if (provados.has(m.chat_id)) break;
      if (id && (await existe(m.chat_id, id))) provados.add(m.chat_id);
    }
    return provados.has(m.chat_id);
  }

  async function conferirUma(m) {
    if (sumiuSozinha(m, r.agora())) {
      repo.marcarConferencia(m.id, null, m.conferencias);
      return;
    }
    let ha = await existe(m.chat_id, m.mensagem_id);
    if (ha === undefined) return;
    if (ha) provados.add(m.chat_id);
    else if (ha === false && !(await provar(m))) ha = null;
    r.transacao(() => {
      const agora = r.agora();
      const atual = repo.mensagemDe(m.usuario_id, m.id);
      if (!atual || atual.conferir_em === null) return;
      if (ha === false) {
        repo.marcarConferencia(m.id, null, atual.conferencias);
        r.guarda.apagar(repo.usuario(m.usuario_id), m.chat_id, [m.mensagem_id], { grupo: true });
        if (agora - (adiantadas.get(m.chat_id) ?? 0) < ENTRE_VIZINHAS) return;
        adiantadas.set(m.chat_id, agora);
        repo.adiantarConferencia(m, agora, VIZINHAS);
        return;
      }
      const proxima = agora + (ESPERAS[atual.conferencias] ?? HORA);
      const acabou = proxima - m.enviada_em > CONFERIR_ATE;
      repo.marcarConferencia(m.id, acabou ? null : proxima, atual.conferencias + 1);
    });
  }

  /** Quem ficou sem teste (sem rede, por exemplo) tenta de novo. */
  function testarPendentes() {
    for (const g of repo.gruposParaTestar(r.agora() - MINUTO)) preparar(g.chat_id);
  }

  /** O Telegram nem sempre conta que alguém saiu de um grupo grande: confere se o responsável ainda está. */
  async function conferirResponsaveis() {
    for (const { chat_id: chat, usuario_id: dono } of repo.todosOsGrupos()) {
      if (r.sinal.aborted) return;
      let membro;
      try {
        membro = await api.chamar('getChatMember', { chat_id: chat, user_id: dono });
      } catch {
        continue;
      }
      if (estaDentro(membro)) continue;
      r.transacao(() => {
        const g = repo.grupo(chat);
        if (g?.usuario_id !== dono) return;
        largar(g, 'grupo_saiu');
        deixar(chat);
      });
    }
  }

  function limpar(agora) {
    for (const [chat, ate] of pausas) if (ate <= agora) pausas.delete(chat);
    for (const [chat, em] of adiantadas) if (agora - em >= ENTRE_VIZINHAS) adiantadas.delete(chat);
  }

  return { presenca, chegou, sair, deixar, conferir, testarPendentes, conferirResponsaveis, limpar };
}
