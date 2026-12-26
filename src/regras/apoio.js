// Apoio voluntário em Stars: escolher o valor, pagar, agradecer, devolver e conferir com o extrato.
// Nada aqui libera ou bloqueia função do robô.
import { randomBytes } from 'node:crypto';
import { DIA, HORA } from '../dados/repositorio.js';
import { ErroTelegram } from '../telegram/api.js';
import { botao, mensagem, teclado } from './avisos.js';
import { DIAS_PARA_DEVOLVER, emPares, VERSAO_DOS_TEXTOS } from './telas.js';

export const VALORES = [25, 50, 100, 250, 500, 1000];
export const VALOR_MAXIMO = 10_000;
const MES_EM_SEGUNDOS = 2_592_000;
const VALIDADE_DO_PEDIDO = DIA;
const FESTA = '5046509860389126442';
const PREFIXO = 'apoio:';

const SELOS = [
  { desde: 2500, emoji: '💎', nome: 'selo_4' },
  { desde: 1000, emoji: '🥇', nome: 'selo_3' },
  { desde: 250, emoji: '🥈', nome: 'selo_2' },
  { desde: 1, emoji: '💙', nome: 'selo_1' },
];

export const valorValido = (n) => Number.isInteger(n) && n >= 1 && n <= VALOR_MAXIMO;
const pedidoDe = (payload) => (typeof payload === 'string' && payload.startsWith(PREFIXO) ? payload.slice(PREFIXO.length) : undefined);

export function criarApoio(r) {
  const { repo, api } = r;
  const seloDe = (estrelas) => SELOS.find((s) => estrelas >= s.desde);
  const voltar = (t, para = 'ap') => [botao(t.s('b_voltar'), para)];
  /** Uma assinatura já cancelada vale até o fim do mês pago, mas não impede começar outra. */
  const mensalRenovando = (usuario) => {
    const p = repo.mensalAtivo(usuario, r.agora());
    return p && !p.cancelado_em ? p : undefined;
  };

  // ------------------------------------------------------------------ telas

  function tela(u) {
    const t = r.t(u);
    const total = repo.totalApoiado(u.id).estrelas;
    const mensal = repo.mensalAtivo(u.id, r.agora());
    const texto = t('apoiar', { marca: r.marca });
    if (total) texto.linha(2).escrever(t('apoiar_ja', { n: total }));
    if (mensal) {
      const data = t.dia(mensal.vale_ate);
      texto.linha(2).escrever(
        mensal.cancelado_em ? t('apoiar_mensal_cancelado', { data }) : t('apoiar_mensal_ativo', { n: mensal.estrelas, data }),
      );
    }
    const doMensal = mensal && !mensal.cancelado_em ? botao(t.s('b_cancelar_mensal'), 'ar') : botao(t.s('b_mensal'), 'am');
    return {
      texto,
      teclado: teclado([
        ...emPares(VALORES.map((n) => botao(t.s('b_valor', { n }), `av:${n}`)), 3),
        [botao(t.s('b_outro_valor'), 'ao')],
        [doMensal],
        ...(repo.pagamentosDe(u.id, 1).length ? [[botao(t.s('b_recibos'), 'ax')]] : []),
        [botao(t.s('b_voltar'), 'i')],
      ]),
    };
  }

  function telaMensal(u) {
    const t = r.t(u);
    if (mensalRenovando(u.id)) return { texto: t('mensal_ja_tem'), teclado: teclado([voltar(t)]) };
    return {
      texto: t('mensal'),
      teclado: teclado([...emPares(VALORES.map((n) => botao(t.s('b_valor', { n }), `mv:${n}`)), 3), voltar(t)]),
    };
  }

  function telaRecibos(u) {
    const t = r.t(u);
    const lista = repo.pagamentosDe(u.id, 20);
    const texto = t(lista.length ? 'recibos' : 'recibos_vazio');
    if (lista.length) texto.linha();
    for (const p of lista) {
      const situacao = t.s(p.devolvido_em ? 'recibo_devolvido' : p.mensal ? 'recibo_mensal' : 'recibo_avulso');
      texto.linha().escrever(t('recibo_linha', { n: p.estrelas, data: t.dia(p.pago_em), situacao }));
    }
    return { texto, teclado: teclado([voltar(t)]) };
  }

  function telaTermos(u, estrelas, mensal) {
    const t = r.t(u);
    return {
      texto: t('apoio_termos', { dias: DIAS_PARA_DEVOLVER }),
      teclado: teclado([[botao(t.s('b_concordo'), `at:${estrelas}:${mensal ? 1 : 0}`)], voltar(t)]),
    };
  }

  // ------------------------------------------------------------------ pagar

  /** Mostra a cobrança. Devolve uma tela quando falta algum passo antes dela. */
  function cobrar(u, estrelas, mensal) {
    if (!valorValido(estrelas)) return tela(u);
    if (mensal && mensalRenovando(u.id)) return telaMensal(u);
    if (u.termos_apoio !== VERSAO_DOS_TEXTOS) return telaTermos(u, estrelas, mensal);
    const t = r.t(u);
    const id = randomBytes(12).toString('hex');
    repo.criarPedido({ id, usuario: u.id, estrelas, mensal }, r.agora());
    const fatura = {
      title: t.s(mensal ? 'fatura_titulo_mensal' : 'fatura_titulo', { marca: r.marca }).slice(0, 32),
      description: t.s(mensal ? 'fatura_descricao_mensal' : 'fatura_descricao', { n: estrelas }).slice(0, 255),
      payload: PREFIXO + id,
      provider_token: '',
      currency: 'XTR',
      prices: [{ label: t.s('fatura_item'), amount: estrelas }],
    };
    if (!mensal) {
      // start_parameter: se a cobrança for encaminhada, abre o robô em vez de cobrar outra pessoa.
      r.enviar(
        u.chat_id,
        [{ m: 'sendInvoice', p: { ...fatura, start_parameter: 'apoiar' }, ou: [mensagem(t('apoio_indisponivel'))] }],
        { prioridade: 0 },
      );
      return undefined;
    }
    r.depois(async () => {
      let passo;
      try {
        const link = await api.chamar('createInvoiceLink', { ...fatura, subscription_period: MES_EM_SEGUNDOS });
        passo = mensagem(t('mensal_pronto', { n: estrelas }), {
          teclado: { inline_keyboard: [[{ text: t.s('b_mensal_ativar', { n: estrelas }), url: link }]] },
        });
      } catch (erro) {
        r.registro.erro('O Telegram não criou a cobrança do apoio mensal', erro);
        passo = mensagem(t('apoio_indisponivel'));
      }
      repo.transacao(() => r.enviar(u.chat_id, [passo], { prioridade: 0 }));
    });
    return undefined;
  }

  function aceitarTermos(u, estrelas, mensal) {
    repo.ajustarUsuario(u.id, 'termos_apoio', VERSAO_DOS_TEXTOS);
    return cobrar(repo.usuario(u.id), estrelas, mensal);
  }

  /**
   * Pedido novo vale por um dia. Um mensal já pago só é aceito de novo quando for mesmo a renovação dele:
   * assim o mesmo link nunca abre duas assinaturas.
   */
  function aindaVale(pedido) {
    const agora = r.agora();
    if (pedido.pago_em === null) {
      return agora - pedido.criado_em < VALIDADE_DO_PEDIDO && !(pedido.mensal && mensalRenovando(pedido.usuario_id));
    }
    const ultima = pedido.mensal === 1 ? repo.ultimaCobranca(pedido.id) : undefined;
    return Boolean(ultima && !ultima.cancelado_em && !ultima.devolvido_em && ultima.vale_ate - agora < 3 * DIA);
  }

  /** Última conferência antes de o Telegram cobrar. Precisa responder em 10 segundos. */
  function conferirCobranca(q) {
    const id = pedidoDe(q.invoice_payload);
    const pedido = id && repo.pedido(id);
    const vale =
      pedido &&
      pedido.usuario_id === q.from.id &&
      q.currency === 'XTR' &&
      q.total_amount === pedido.estrelas &&
      aindaVale(pedido);
    const u = repo.usuario(q.from.id);
    const t = r.t(u ?? { idioma: r.idiomaDe(q.from.language_code) });
    r.depois(
      () =>
        api.chamar(
          'answerPreCheckoutQuery',
          vale
            ? { pre_checkout_query_id: q.id, ok: true }
            : { pre_checkout_query_id: q.id, ok: false, error_message: t.s('apoio_recusado') },
          { prazo: 8000 },
        ),
      { urgente: true },
    );
  }

  function receber(u, pagamento, quando) {
    if (pagamento.currency !== 'XTR') return;
    const pedido = pedidoDe(pagamento.invoice_payload);
    const mensal = Boolean(pagamento.is_recurring || pagamento.subscription_expiration_date);
    const antes = seloDe(repo.totalApoiado(u.id).estrelas);
    const novo = repo.registrarPagamento({
      cobranca: pagamento.telegram_payment_charge_id,
      pedido,
      usuario: u.id,
      estrelas: pagamento.total_amount,
      mensal,
      pago: quando,
      vale: pagamento.subscription_expiration_date ? pagamento.subscription_expiration_date * 1000 : undefined,
      origem: 'aviso',
    });
    if (pedido) repo.marcarPedidoPago(pedido, quando);
    if (!novo && !repo.confirmarPeloAviso(pagamento.telegram_payment_charge_id)) return;
    if (repo.pagamento(pagamento.telegram_payment_charge_id).devolvido_em) return;
    const t = r.t(u);
    const n = pagamento.total_amount;
    if (mensal && pagamento.is_first_recurring !== true) {
      r.enviar(u.chat_id, [mensagem(t('apoio_renovado', { n }), { som: false })]);
    } else {
      const selo = seloDe(repo.totalApoiado(u.id).estrelas);
      const obrigado = mensagem(
        t('apoio_obrigado', { nome: u.perfil.n, n, selo: selo.emoji, selo_nome: t.s(selo.nome) }),
        { teclado: teclado([[botao(t.s('b_inicio'), '+i')]]) },
      );
      r.enviar(u.chat_id, [{ ...obrigado, p: { ...obrigado.p, message_effect_id: FESTA }, ou: [obrigado] }], { prioridade: 1 });
    }
    r.avisarDono(
      `⭐ Novo apoio: ${n} Stars${mensal ? ' (mensal)' : ''} de ${u.perfil.n}.${antes ? '' : ' É a primeira vez dessa pessoa!'}`,
    );
  }

  // ------------------------------------------------------------------ apoio mensal

  function situacaoDoMensal(aviso) {
    const pedido = pedidoDe(aviso.invoice_payload);
    if (!pedido) return;
    if (aviso.state === 'canceled') repo.marcarMensalCancelado(pedido, r.agora());
    else if (aviso.state === 'active') repo.marcarMensalCancelado(pedido, null);
    else if (aviso.state === 'failed') {
      const u = repo.usuario(aviso.user.id);
      if (u) r.enviar(u.chat_id, [mensagem(r.t(u)('apoio_mensal_falhou'), { som: false })]);
    }
  }

  /** O Telegram pede a cobrança que deu início à assinatura, não a do último mês. */
  async function pararDeRenovar(pagamento) {
    const primeira = (pagamento.pedido && repo.primeiraCobranca(pagamento.pedido)) || pagamento;
    await api.chamar('editUserStarSubscription', {
      user_id: pagamento.usuario_id,
      telegram_payment_charge_id: primeira.cobranca,
      is_canceled: true,
    });
    repo.marcarMensalCancelado(pagamento.pedido, r.agora());
  }

  /** O robô só sabe cancelar: retomar uma assinatura cancelada é com a própria pessoa, no Telegram. */
  function cancelarMensal(u, mostrar) {
    const t = r.t(u);
    const mensal = mensalRenovando(u.id);
    if (!mensal) {
      mostrar(tela(u));
      return;
    }
    r.depois(async () => {
      let aviso;
      try {
        await pararDeRenovar(mensal);
        aviso = t('mensal_cancelado');
      } catch (erro) {
        r.registro.erro('O Telegram não cancelou o apoio mensal', erro);
        aviso = t('algo_falhou');
      }
      repo.transacao(() => mostrar({ texto: aviso, teclado: teclado([voltar(t)]) }));
    });
  }

  // ------------------------------------------------------------------ devolução

  const podeDevolver = (p, u) =>
    p && p.usuario_id === u.id && !p.devolvido_em && r.agora() - p.pago_em < DIAS_PARA_DEVOLVER * DIA;

  function telaPagamentos(u) {
    const t = r.t(u);
    const lista = repo.pagamentosDe(u.id, 10).filter((p) => podeDevolver(p, u));
    return {
      texto: t('suporte_pagamentos'),
      teclado: teclado([
        ...lista.map((p) => [botao(t.s('b_devolver', { n: p.estrelas, data: t.dia(p.pago_em) }), `sd:${p.numero}`)]),
        [botao(t.s('b_suporte'), 's')],
        [botao(t.s('b_voltar'), 'i')],
      ]),
    };
  }

  function pedirDevolucao(u, numero, certeza) {
    const t = r.t(u);
    const fim = teclado([voltar(t, 'sp')]);
    const p = repo.pagamentoNumero(numero);
    if (!podeDevolver(p, u)) return { texto: t('devolucao_fora'), teclado: teclado([[botao(t.s('b_suporte'), 's')], voltar(t, 'sp')]) };
    if (repo.devolucaoAberta(u.id, numero)) return { texto: t('devolucao_ja_pedida'), teclado: fim };
    if (!certeza) {
      return {
        texto: t('devolucao_certeza', { n: p.estrelas }),
        teclado: teclado([[botao(t.s('devolucao_sim'), `sy:${numero}`)], voltar(t, 'sp')]),
      };
    }
    const id = repo.abrirAtendimento(u.id, 'devolucao', { pagamento: numero }, r.agora());
    r.painel.mostrarAtendimento(id);
    return { texto: t('devolucao_pedida'), teclado: fim };
  }

  /** Marca a devolução e avisa a pessoa. Pode ser chamada mais de uma vez sem repetir o aviso. */
  function registrarDevolucao(cobranca) {
    if (!repo.marcarDevolvido(cobranca, r.agora())) return false;
    const p = repo.pagamento(cobranca);
    const aberta = repo.devolucaoAberta(p.usuario_id, p.numero);
    if (aberta) repo.fecharAtendimento(aberta.id, r.agora());
    const u = repo.usuario(p.usuario_id);
    if (u) r.enviar(u.chat_id, [mensagem(r.t(u)('devolucao_feita', { n: p.estrelas }))]);
    return true;
  }

  /** Devolve as Stars (decisão do dono) e diz como foi. Pode ser repetida: só faz o que ainda falta. */
  async function devolver(numero) {
    const p = repo.pagamentoNumero(numero);
    if (!p) return 'Não encontrei esse pagamento.';
    const renova = p.mensal === 1 && p.vale_ate > r.agora() && !p.cancelado_em;
    if (p.devolvido_em && !renova) return 'Esse pagamento já tinha sido devolvido.';
    if (!p.devolvido_em) {
      try {
        await api.chamar('refundStarPayment', { user_id: p.usuario_id, telegram_payment_charge_id: p.cobranca });
      } catch (erro) {
        // Já devolvido antes de o robô conseguir anotar: só falta registrar.
        if (!(erro instanceof ErroTelegram && /ALREADY_REFUNDED/i.test(erro.descricao))) {
          r.registro.erro('O Telegram não aceitou uma devolução', erro);
          return erro instanceof ErroTelegram
            ? `O Telegram não aceitou a devolução agora (${erro.descricao}).`
            : 'Não consegui falar com o Telegram. Tente de novo em instantes: a devolução nunca sai duas vezes.';
        }
      }
      repo.transacao(() => registrarDevolucao(p.cobranca));
    }
    if (renova) {
      try {
        await pararDeRenovar(p);
      } catch (erro) {
        r.registro.erro('Devolvi as Stars, mas não consegui cancelar o apoio mensal', erro);
        return `Devolvi ⭐ ${p.estrelas}, mas não consegui cancelar a renovação mensal. Tente de novo mais tarde.`;
      }
    }
    return `Devolvi ⭐ ${p.estrelas}.`;
  }

  // ------------------------------------------------------------------ extrato

  /** Compara com o extrato do Telegram: nenhum pagamento ou devolução fica de fora. */
  async function conferirExtrato() {
    let posicao = repo.lerEstado('extrato') ?? 0;
    let achados = 0;
    for (;;) {
      const { transactions = [] } = await api.chamar('getStarTransactions', { offset: posicao, limit: 100 });
      if (!transactions.length) break;
      repo.transacao(() => {
        for (const x of transactions) if (anotarDoExtrato(x)) achados += 1;
        repo.gravarEstado('extrato', posicao + transactions.length);
      });
      posicao += transactions.length;
      if (transactions.length < 100) break;
    }
    if (achados) r.registro.info(`O extrato trouxe ${achados} movimento(s) que faltavam`);
    return achados;
  }

  function anotarDoExtrato(x) {
    const veio = x.source;
    if (veio?.type === 'user' && veio.transaction_type === 'invoice_payment') {
      const pedido = pedidoDe(veio.invoice_payload);
      if (!pedido || !(x.amount > 0)) return false;
      const pago = x.date * 1000;
      const novo = repo.registrarPagamento({
        cobranca: x.id,
        pedido,
        usuario: veio.user.id,
        estrelas: x.amount,
        mensal: Boolean(veio.subscription_period),
        pago,
        vale: veio.subscription_period ? pago + veio.subscription_period * 1000 : undefined,
        origem: 'extrato',
      });
      repo.marcarPedidoPago(pedido, pago);
      return novo;
    }
    if (x.receiver?.type === 'user' && repo.pagamento(x.id)) return registrarDevolucao(x.id);
    return false;
  }

  return {
    seloDe, tela, telaMensal, telaRecibos, telaPagamentos, cobrar, aceitarTermos, conferirCobranca, receber,
    situacaoDoMensal, cancelarMensal, pedirDevolucao, registrarDevolucao, devolver, conferirExtrato, INTERVALO_EXTRATO: 6 * HORA,
  };
}
