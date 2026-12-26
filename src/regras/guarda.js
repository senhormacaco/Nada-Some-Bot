// Decide o que guardar e percebe o que mudou: mensagem nova, editada ou apagada.
import { mesmoConteudo, normalizar, semConteudo } from './conteudo.js';
import { MINUTO } from '../dados/repositorio.js';

const JUNTAR_APAGADAS = { juntar: 1500, maximo: 8000 };
// Em grupo a conferência é feita aos poucos: espera mais para juntar tudo em um aviso.
const JUNTAR_APAGADAS_GRUPO = { juntar: 8000, maximo: 40_000 };
const JUNTAR_EDICOES = { juntar: 3000, maximo: 15_000 };
const MAXIMO_DE_VERSOES = 50;

/** O próprio Telegram apaga as mensagens quando a conversa tem o relógio de apagar sozinha: ninguém apagou nada. */
export const sumiuSozinha = (m, agora) => m.some_em !== null && agora >= m.some_em - MINUTO;

export function criarGuarda(r) {
  const { repo, cifra } = r;

  const guardando = (u, conversa) =>
    !u.bloqueou_em && conversa.regra !== 'ignorar' && (!u.so_escolhidas || conversa.regra === 'guardar');
  const aceita = (u, conversa, minha) => guardando(u, conversa) && (!minha || u.incluir_minhas === 1);

  /** Uma conversa sem prazo foi escolhida para arquivo: nela o conteúdo é guardado sempre. */
  const noModo = (u, conversa, c) => (u.dias_guardar === 0 && !conversa.sem_prazo ? semConteudo(c, cifra) : c);

  function receber(u, conversa, m, { minha, autor, conferir = false }) {
    if (!aceita(u, conversa, minha)) return undefined;
    const lido = normalizar(m, { autor });
    if (!lido) return undefined;
    const agora = r.agora();
    const id = repo.guardarMensagem(
      {
        usuario: u.id,
        chat: conversa.chat_id,
        mensagem: m.message_id,
        minha,
        album: m.media_group_id,
        enviada: m.date * 1000,
        some: conversa.auto_apaga ? (m.date + conversa.auto_apaga) * 1000 : null,
        conteudo: noModo(u, conversa, lido),
        semPrazo: conversa.sem_prazo === 1,
        dias: u.dias_guardar,
      },
      agora,
    );
    if (id && conferir) repo.marcarConferencia(id, agora + MINUTO, 0);
    return id;
  }

  function editar(u, conversa, m, opcoes) {
    if (!aceita(u, conversa, opcoes.minha)) return;
    const guardada = repo.mensagem(u.id, conversa.chat_id, m.message_id);
    if (!guardada) {
      // É de antes da ligação: não há "antes" para mostrar, mas a próxima mudança já terá.
      receber(u, conversa, m, opcoes);
      return;
    }
    if (guardada.apagada_em) return;
    const lido = normalizar(m, { autor: opcoes.autor });
    if (!lido) return;
    const novo = noModo(u, conversa, lido);
    // O Telegram também avisa mudanças que não aparecem (prévia de link, botões): essas não contam.
    if (mesmoConteudo(repo.versaoAtual(guardada).conteudo, novo, cifra)) return;
    if (guardada.versoes >= MAXIMO_DE_VERSOES) {
      repo.trocarVersaoAtual(guardada, novo);
      return;
    }
    const agora = r.agora();
    repo.novaVersao(guardada, novo, m.edit_date ? m.edit_date * 1000 : agora, u.dias_guardar);
    repo.somarContador(u.id, 'total_editadas', 1);
    if (u.avisar_editadas && !conversa.calada) repo.abrirEdicao(guardada, guardada.versoes, agora, JUNTAR_EDICOES);
  }

  /** Devolve quantas das mensagens apagadas eram conhecidas. */
  function apagar(u, chat, ids, { grupo = false } = {}) {
    const conversa = repo.conversa(u.id, chat);
    if (!conversa || u.bloqueou_em) return 0;
    const agora = r.agora();
    const avisar = u.avisar_apagadas === 1 && !conversa.calada;
    let exclusao;
    let quantas = 0;
    for (const id of ids) {
      const m = repo.mensagem(u.id, chat, id);
      if (!m || m.apagada_em || sumiuSozinha(m, agora)) continue;
      const conta = !m.minha || u.incluir_minhas === 1;
      if (conta && avisar) {
        exclusao ??= repo.abrirExclusao(u.id, chat, agora, grupo ? JUNTAR_APAGADAS_GRUPO : JUNTAR_APAGADAS);
      }
      repo.marcarApagada(m, conta && avisar ? exclusao : null, agora, u.dias_guardar);
      if (conta) quantas += 1;
    }
    if (quantas) repo.somarContador(u.id, 'total_apagadas', quantas);
    return quantas;
  }

  return { receber, editar, apagar, guardando };
}
