// Transforma o que foi percebido em avisos, no momento certo, e às vezes convida a apoiar.
import { DIA } from '../dados/repositorio.js';
import { avisoDeApagada, avisoDeEditada, avisoDeVarias, botao, mensagem, teclado } from './avisos.js';

const MARCOS = [3, 20, 60, 150, 400];
const PASSO_DEPOIS = 500;
const ENTRE_LEMBRETES = 7 * DIA;
const DEPOIS_DE_APOIAR = 30 * DIA;

/** Quantos marcos já foram passados: 3, 20, 60, 150, 400 e depois a cada 500. */
export function marcoDe(total) {
  const iniciais = MARCOS.filter((m) => total >= m).length;
  return iniciais < MARCOS.length ? iniciais : MARCOS.length + Math.floor((total - MARCOS.at(-1)) / PASSO_DEPOIS);
}

export function criarAlertas(r) {
  const { repo } = r;

  function contexto(u) {
    return { t: r.t(u), agora: r.agora(), som: u.sem_som !== 1, robo: r.eu.username };
  }

  function avisarEdicao(m) {
    repo.fecharEdicao(m.id);
    const u = repo.usuario(m.usuario_id);
    const conversa = repo.conversa(m.usuario_id, m.chat_id);
    if (!u?.avisar_editadas || conversa.calada || u.bloqueou_em) return;
    const antes = repo.versao(m, m.de_versao)?.conteudo;
    const depois = repo.versaoAtual(m)?.conteudo;
    if (!antes || !depois) return;
    r.enviar(u.chat_id, avisoDeEditada(contexto(u), { m, antes, depois, conversa }));
    lembrarApoio(u.id);
  }

  function avisarExclusao(e) {
    repo.fecharExclusao(e.id, r.agora());
    const u = repo.usuario(e.usuario_id);
    const conversa = repo.conversa(e.usuario_id, e.chat_id);
    if (!u?.avisar_apagadas || !conversa || conversa.calada || u.bloqueou_em) return;
    const itens = [];
    for (const m of repo.mensagensDaExclusao(e.id)) {
      // Editou e apagou logo depois: o aviso da edição sai primeiro.
      const aberta = repo.edicaoAberta(m);
      if (aberta) avisarEdicao({ ...m, de_versao: aberta.de_versao });
      itens.push({ m, c: repo.versaoAtual(m).conteudo });
    }
    if (!itens.length) return;
    const ctx = contexto(u);
    const passos =
      itens.length === 1
        ? avisoDeApagada(ctx, { ...itens[0], conversa })
        : avisoDeVarias(ctx, { itens, conversa, exclusao: e });
    r.enviar(u.chat_id, passos);
    lembrarApoio(u.id);
  }

  /** Convite para apoiar: raro, só depois de o robô ter ajudado, e dá para desligar. */
  function lembrarApoio(id) {
    const u = repo.usuario(id);
    if (!u.lembrar_apoio) return;
    const agora = r.agora();
    const total = u.total_apagadas + u.total_editadas;
    const marco = marcoDe(total);
    if (marco <= u.lembrete_marco || agora - u.lembrete_em < ENTRE_LEMBRETES) return;
    const apoio = repo.totalApoiado(id);
    if (apoio.ultimo && agora - apoio.ultimo < DEPOIS_DE_APOIAR) return;
    repo.registrarLembrete(id, marco, agora);
    const t = r.t(u);
    const botoes = teclado([
      [25, 50, 100].map((n) => botao(t.s('b_valor', { n }), `+av:${n}`)),
      [botao(t.s('b_outro_valor'), '+ap')],
      [botao(t.s('b_nao_lembrar'), 'an')],
    ]);
    r.enviar(u.chat_id, [mensagem(t('lembrete', { n: total, marca: r.marca }), { teclado: botoes, som: false })], {
      prioridade: 6,
    });
  }

  /** Cada aviso é separado: se um falhar, os outros saem, e ele não fica tentando para sempre. */
  function cadaUm(lista, fazer, fechar, nome) {
    for (const item of lista) {
      try {
        repo.ponto(() => fazer(item));
      } catch (erro) {
        r.registro.erro(`Um aviso de ${nome} não pôde ser montado`, erro);
        fechar(item);
      }
    }
  }

  function bater() {
    const agora = r.agora();
    const edicoes = repo.edicoesParaAvisar(agora);
    const exclusoes = repo.exclusoesParaAvisar(agora);
    if (!edicoes.length && !exclusoes.length) return false;
    repo.transacao(() => {
      cadaUm(edicoes, avisarEdicao, (m) => repo.fecharEdicao(m.id), 'edição');
      cadaUm(exclusoes, avisarExclusao, (e) => repo.fecharExclusao(e.id, agora), 'apagada');
    });
    return true;
  }

  return { bater, contexto };
}
