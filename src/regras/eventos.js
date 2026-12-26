// Recebe as novidades do Telegram, em lotes, e entrega cada uma a quem cuida dela.
// Um lote é tudo ou nada: ou fica gravado junto com a marca de até onde se leu, ou volta inteiro.
import { MINUTO } from '../dados/repositorio.js';
import { ErroTelegram } from '../telegram/api.js';
import { ehServico, perfilDe } from './conteudo.js';

export const OUVIR = [
  'message',
  'edited_message',
  'business_connection',
  'business_message',
  'edited_business_message',
  'deleted_business_messages',
  'callback_query',
  'pre_checkout_query',
  'my_chat_member',
  'subscription',
];

/** Contas do próprio Telegram: nelas chegam códigos de acesso, que nunca devem ser guardados. */
const DO_TELEGRAM = new Set([777000, 333000, 42777, 489000, 708513, 2666000, 1271266957]);

/** Problemas do banco que não são culpa da novidade: ocupado, sem espaço, disco com defeito. */
const BANCO_COM_PROBLEMA = new Set([5, 6, 8, 10, 11, 13, 14, 26]);
const ehProblemaDoBanco = (e) => e?.code === 'ERR_SQLITE_ERROR' && BANCO_COM_PROBLEMA.has(e.errcode & 0xff);

const PERGUNTAR_DE_NOVO = 10 * MINUTO;
const FALHAS_TOLERADAS = 3;

export function criarEventos(r) {
  const { repo, api } = r;
  /** Ligação desconhecida → quando pode ser perguntada outra vez. */
  const perguntadas = new Map();
  let falhas = 0;

  // ------------------------------------------------------------------ conversas particulares

  /** De quem é a ligação, se ela vale e a pessoa ainda recebe do robô. */
  function donoDaLigacao(id) {
    const c = repo.conexao(id);
    if (c?.ativa !== 1 || r.painel.banido(c.usuario_id)) return undefined;
    const u = repo.usuario(c.usuario_id);
    return u.bloqueou_em ? undefined : u;
  }

  function daConta(m, editada) {
    const { chat, from } = m;
    const u = donoDaLigacao(m.business_connection_id);
    if (!u || chat.id === u.id || chat.id === r.eu.id || DO_TELEGRAM.has(chat.id)) return;
    const relogio = m.message_auto_delete_timer_changed;
    if (!relogio && (ehServico(m) || m.sender_business_bot || from?.is_bot)) return;
    const conversa = repo.garantirConversa(u.id, chat.id, perfilDe(chat), r.agora());
    if (relogio) {
      repo.ajustarConversa(u.id, chat.id, 'auto_apaga', relogio.message_auto_delete_time);
      return;
    }
    const opcoes = { minha: from?.id === u.id };
    if (editada) r.guarda.editar(u, conversa, m, opcoes);
    else r.guarda.receber(u, conversa, m, opcoes);
  }

  function apagadas({ business_connection_id: ligacao, chat, message_ids: ids }) {
    const u = donoDaLigacao(ligacao);
    if (u) r.guarda.apagar(u, chat.id, ids);
  }

  // ------------------------------------------------------------------ conversa com o robô e grupos

  const ehGrupo = (chat) => chat.type === 'group' || chat.type === 'supergroup';

  function mensagem(m) {
    if (ehGrupo(m.chat)) {
      r.grupos.chegou(m);
      return;
    }
    if (m.chat.type !== 'private') return;
    // Vem em nome do próprio robô, por isso antes de olhar quem escreveu.
    if (m.refunded_payment) {
      r.apoio.registrarDevolucao(m.refunded_payment.telegram_payment_charge_id);
      return;
    }
    if (!m.from || m.from.is_bot) return;
    if (r.painel.banido(m.from.id) && !m.successful_payment) return;
    r.comandos.escrita(m);
  }

  function presenca(c) {
    if (c.chat.type !== 'private') {
      r.grupos.presenca(c);
      return;
    }
    const u = repo.usuario(c.chat.id);
    if (!u) return;
    const bloqueou = c.new_chat_member.status === 'kicked';
    repo.marcarBloqueio(u.id, bloqueou ? r.agora() : null);
    if (bloqueou) repo.descartarEnviosPara(u.chat_id);
  }

  const semBanidos = (campo, fazer) => (x) => {
    if (!r.painel.banido(x[campo].id)) fazer(x);
  };

  const CUIDAR = {
    message: mensagem,
    edited_message: (m) => ehGrupo(m.chat) && r.grupos.chegou(m, { editada: true }),
    business_connection: semBanidos('user', (c) => r.ligacao.mudou(c)),
    business_message: (m) => daConta(m, false),
    edited_business_message: (m) => daConta(m, true),
    deleted_business_messages: apagadas,
    callback_query: semBanidos('from', (q) => r.comandos.tocar(q)),
    pre_checkout_query: (q) => r.apoio.conferirCobranca(q),
    my_chat_member: presenca,
    subscription: (s) => r.apoio.situacaoDoMensal(s),
  };

  // ------------------------------------------------------------------ lote

  /** Uma novidade com defeito é desfeita e pulada, sem derrubar as outras. */
  function tentar(oque, fazer) {
    try {
      r.ponto(fazer);
    } catch (erro) {
      if (ehProblemaDoBanco(erro)) throw erro;
      r.registro.erro(`Pulei uma novidade que deu erro (${oque})`, erro);
    }
  }

  /**
   * Chegou mensagem por uma ligação que o robô não conhece, ou que achava encerrada: o aviso dela
   * se perdeu enquanto ele estava fora do ar. Pergunta ao Telegram antes de continuar.
   */
  async function ligacoesQueFaltam(novidades) {
    const agora = r.agora();
    const avisadas = new Set(novidades.map((n) => n.business_connection?.id));
    const faltam = new Set();
    for (const n of novidades) {
      const id = (n.business_message ?? n.edited_business_message ?? n.deleted_business_messages)?.business_connection_id;
      if (!id || avisadas.has(id) || repo.conexao(id)?.ativa === 1 || repo.conexaoParada(id)) continue;
      if ((perguntadas.get(id) ?? 0) <= agora) faltam.add(id);
    }
    const achadas = [];
    for (const id of faltam) {
      try {
        achadas.push(await api.chamar('getBusinessConnection', { business_connection_id: id }));
        falhas = 0;
      } catch (erro) {
        const definitivo = erro instanceof ErroTelegram && erro.codigo === 400;
        falhas += 1;
        if (!definitivo && falhas < FALHAS_TOLERADAS) throw erro;
      }
      perguntadas.set(id, agora + PERGUNTAR_DE_NOVO);
    }
    return achadas;
  }

  async function tratarLote(novidades) {
    if (!novidades.length) return;
    const ligacoes = await ligacoesQueFaltam(novidades);
    r.transacao(() => {
      for (const c of ligacoes) tentar('ligação', () => CUIDAR.business_connection(c));
      for (const n of novidades) {
        const tipo = OUVIR.find((t) => n[t]);
        tentar(tipo ?? 'desconhecida', () => {
          if (repo.marcarAtualizacao(n.update_id, r.agora()) && tipo) CUIDAR[tipo](n[tipo]);
        });
      }
      repo.gravarEstado('ultima_atualizacao', { id: novidades.at(-1).update_id, em: r.agora() });
    });
  }

  function limpar(agora) {
    for (const [id, quando] of perguntadas) if (quando <= agora) perguntadas.delete(id);
  }

  return { tratarLote, limpar };
}
