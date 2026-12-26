// Cópias em arquivo: planilha com as mensagens guardadas e "meus dados".
// O arquivo é montado só na hora do envio e nunca fica gravado no disco.
import { LIMITE_LEGENDA } from './texto.js';
import { Anexo } from '../telegram/api.js';
import { corpoEmTexto, mensagem } from './avisos.js';

const LINHAS_MAXIMAS = 50_000;
const BYTES_MAXIMOS = 45 * 1024 * 1024;

/** Um texto que começa com "=" viraria fórmula ao abrir na planilha. O apóstrofo impede. */
function celula(valor, separador) {
  let s = String(valor ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return s.includes(separador) || /["\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

export function criarExportar(r) {
  const { repo } = r;

  function planilha(u, t, chat) {
    const separador = t.idioma === 'en' ? ',' : ';';
    const linha = (celulas) => `${celulas.map((c) => celula(c, separador)).join(separador)}\r\n`;
    const partes = ['\uFEFF', linha(t.s('exportar_colunas').split(';'))];
    const nomes = new Map();
    const nomeDaConversa = (id) => {
      if (!nomes.has(id)) nomes.set(id, repo.conversa(u.id, id)?.perfil.n ?? '');
      return nomes.get(id);
    };
    let linhas = 0;
    let bytes = 0;
    let parcial = false;
    for (const m of repo.percorrerMensagens(u.id, chat, LINHAS_MAXIMAS + 1)) {
      const conversa = nomeDaConversa(m.chat_id);
      for (const { numero, desde, conteudo } of m.lista) {
        const autor = m.minha ? t.s('ap_eu') : (conteudo.a?.n ?? conversa);
        const texto = linha([
          t.planilha(m.enviada_em),
          conversa,
          autor,
          t.s(t.tem(`tipo_${conteudo.t}`) ? `tipo_${conteudo.t}` : 'tipo_outro'),
          numero,
          corpoEmTexto(conteudo, t).t,
          numero > 1 ? t.planilha(desde) : '',
          m.apagada_em ? t.planilha(m.apagada_em) : '',
        ]);
        bytes += Buffer.byteLength(texto);
        if (linhas >= LINHAS_MAXIMAS || bytes > BYTES_MAXIMOS) {
          parcial = true;
          break;
        }
        partes.push(texto);
        linhas += 1;
      }
      if (parcial) break;
    }
    return { dados: partes.join(''), linhas, parcial };
  }

  function ficha(u, t) {
    const pt = t.idioma === 'pt';
    const data = (ms) => (ms ? new Date(ms).toISOString() : null);
    const sim = (v) => v === 1;
    const nomear = (pares) => Object.fromEntries(pares.map(([emPortugues, emIngles, valor]) => [pt ? emPortugues : emIngles, valor]));
    const { total } = repo.listarConversas(u.id, 0, 1);
    return nomear([
      ['gerado_em', 'generated_at', data(r.agora())],
      ['perfil', 'profile', nomear([
        ['id', 'id', u.id],
        ['nome', 'name', u.perfil.n],
        ['usuario', 'username', u.perfil.u ?? null],
        ['idioma', 'language', u.idioma],
        ['desde', 'since', data(u.criado_em)],
        ['visto_em', 'last_seen_at', data(u.visto_em)],
      ])],
      ['ajustes', 'settings', nomear([
        ['avisar_apagadas', 'alert_deleted', sim(u.avisar_apagadas)],
        ['avisar_editadas', 'alert_edited', sim(u.avisar_editadas)],
        ['incluir_minhas', 'include_mine', sim(u.incluir_minhas)],
        ['avisos_com_som', 'alerts_with_sound', !sim(u.sem_som)],
        ['so_escolhidas', 'only_selected_chats', sim(u.so_escolhidas)],
        ['lembrar_de_apoiar', 'support_reminders', sim(u.lembrar_apoio)],
        ['dias_guardados', 'retention_days', u.dias_guardar],
      ])],
      ['totais', 'totals', nomear([
        ['apagadas', 'deleted', u.total_apagadas],
        ['editadas', 'edited', u.total_editadas],
      ])],
      ['conversas', 'chats', repo.listarConversas(u.id, 0, total).itens.map((c) =>
        nomear([
          ['id', 'id', c.chat_id],
          ['nome', 'name', c.perfil.n],
          ['usuario', 'username', c.perfil.u ?? null],
          ['regra', 'rule', pt ? c.regra : { padrao: 'default', guardar: 'always', ignorar: 'ignored' }[c.regra]],
          ['silenciada', 'muted', sim(c.calada)],
          ['sem_prazo', 'no_expiry', sim(c.sem_prazo)],
          ['ultima_mensagem', 'last_message_at', data(c.ultima_em)],
        ]),
      )],
      ['apoios_em_stars', 'stars_support', repo.pagamentosDe(u.id, 10_000).map((p) =>
        nomear([
          ['recibo', 'receipt', p.cobranca],
          ['stars', 'stars', p.estrelas],
          ['mensal', 'monthly', sim(p.mensal)],
          ['pago_em', 'paid_at', data(p.pago_em)],
          ['devolvido_em', 'refunded_at', data(p.devolvido_em)],
        ]),
      )],
      ['pedidos_de_suporte', 'support_requests', repo.atendimentosDe(u.id).map((a) =>
        nomear([
          ['data', 'date', data(a.criado_em)],
          ['assunto', 'subject', pt ? a.assunto : { ajuda: 'help', devolucao: 'refund' }[a.assunto]],
          ['texto', 'text', a.dados.texto ?? null],
          ['respondido_em', 'answered_at', data(a.respondido_em)],
        ]),
      )],
    ]);
  }

  const nomeDoArquivo = (t, final) => `${r.eu.username}-${t.planilha(r.agora()).slice(0, 10)}.${final}`;

  /** Chamada pela fila na hora de enviar. */
  function gerar({ tipo, usuario, chat = null }) {
    const u = repo.usuario(usuario);
    if (!u) throw new Error('A pessoa não está mais no banco.');
    const t = r.t(u);
    if (tipo === 'ficha') {
      const dados = Buffer.from(JSON.stringify(ficha(u, t), null, 2), 'utf8');
      return {
        anexo: { campo: 'document', dados: new Anexo(dados, nomeDoArquivo(t, 'json'), 'application/json') },
        p: t('dados_legenda').comoLegenda(),
      };
    }
    const { dados, linhas, parcial } = planilha(u, t, chat);
    if (!linhas) return { m: 'sendMessage', p: mensagem(t('exportar_vazio')).p };
    const nome = chat === null ? t.s('exportar_todas') : (repo.conversa(u.id, chat)?.perfil.n ?? '');
    const legenda = t('exportar_legenda', { nome, n: linhas, fuso: t.s('exportar_fuso') });
    if (parcial) legenda.linha().escrever(t('exportar_parcial', { n: linhas }));
    return {
      anexo: { campo: 'document', dados: new Anexo(Buffer.from(dados, 'utf8'), nomeDoArquivo(t, 'csv'), 'text/csv') },
      p: legenda.cortar(LIMITE_LEGENDA).comoLegenda(),
    };
  }

  const passo = (t, spec) => ({ m: 'sendDocument', p: {}, gerar: spec, ou: [mensagem(t('algo_falhou'))] });

  /** Uma exportação por vez para cada pessoa. Devolve falso se já havia uma a caminho. */
  function pedir(u, chat = null, { comFicha = false } = {}) {
    const lote = `exportar:${u.id}`;
    if (repo.temEnvio(u.chat_id, lote)) return false;
    const t = r.t(u);
    r.enviar(
      u.chat_id,
      [
        ...(comFicha ? [passo(t, { tipo: 'ficha', usuario: u.id })] : []),
        passo(t, { tipo: 'planilha', usuario: u.id, chat }),
      ],
      { prioridade: 4, lote },
    );
    return true;
  }

  return { gerar, pedir };
}
