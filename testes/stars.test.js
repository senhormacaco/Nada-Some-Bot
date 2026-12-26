// Apoio em Stars: do botão ao recibo, com devolução, mensalidade, extrato e lembretes.
import assert from 'node:assert/strict';
import { tradutor } from '../src/idiomas/motor.js';
import { marcoDe } from '../src/regras/alertas.js';
import { cenario, DIA, HORA, MINUTO, naoTem, recusa, SEGUNDO, tem } from './bancada.js';

const t = tradutor('pt');
const pagamentos = (b) => b.banco.q('SELECT * FROM pagamentos ORDER BY numero').all();

/** Abre a cobrança de um valor pelo caminho normal e devolve o que foi mostrado para pagar. */
async function abrirCobranca(b, p, n) {
  p.escreve('/apoiar');
  await b.passar(2 * SEGUNDO);
  p.toca(new RegExp(`^⭐ ${t.numero(n)}$`));
  await b.passar(2 * SEGUNDO);
  if (p.botao('Li e concordo')) {
    p.toca('Li e concordo');
    await b.passar(3 * SEGUNDO);
  }
  const m = p.tela().findLast((x) => x.invoice);
  return b.tg.daConversa(p.id).get(m.message_id).cobranca;
}

async function apoiar(b, p, n) {
  const q = p.paga(await abrirCobranca(b, p, n));
  await b.passar(SEGUNDO);
  const id = p.confirma(q);
  await b.passar(3 * SEGUNDO);
  return id;
}

async function assinar(b, p, n) {
  p.escreve('/apoiar');
  await b.passar(2 * SEGUNDO);
  p.toca('Apoio mensal');
  await b.passar(2 * SEGUNDO);
  p.toca(new RegExp(`^⭐ ${t.numero(n)}$`));
  await b.passar(2 * SEGUNDO);
  if (p.botao('Li e concordo')) {
    p.toca('Li e concordo');
    await b.passar(3 * SEGUNDO);
  }
  const { b: botao } = p.botao(/^⭐ Ativar por/);
  const cobranca = b.tg.cobrancas.get(botao.url);
  assert.equal(cobranca.mensal, true);
  const q = p.paga(cobranca);
  await b.passar(SEGUNDO);
  const id = p.confirma(q);
  await b.passar(3 * SEGUNDO);
  return { cobranca, id };
}

cenario('apoiar pela primeira vez: termos, cobrança, agradecimento, selo e recibo', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /Apoiar o /);
  ana.toca(/^⭐ 100$/);
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /Antes de apoiar[\s\S]*nenhuma função é vendida[\s\S]*14 dias/);
  assert.equal(b.tg.quantas('sendInvoice'), 0, 'nada é cobrado antes de concordar');
  ana.toca('Li e concordo');
  await b.passar(3 * SEGUNDO);
  const fatura = ana.tela().find((m) => m.invoice);
  assert.equal(fatura.invoice.total_amount, 100);
  assert.equal(fatura.invoice.currency, 'XTR');
  const q = ana.paga(b.tg.daConversa(ana.id).get(fatura.message_id).cobranca);
  await b.passar(SEGUNDO);
  assert.equal(q.resposta.ok, true);
  assert.equal(pagamentos(b).length, 0, 'aceitar não é receber');
  ana.confirma(q);
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /Muito obrigado, Ana![\s\S]*⭐ 100[\s\S]*💙 Apoiador/);
  assert.equal(pagamentos(b).length, 1);
  tem(dona.textos(), /Novo apoio: 100 Stars de Ana\. É a primeira vez dessa pessoa!/);
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /💙 Apoiador/);
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /Você já apoiou com ⭐ 100/);
  ana.toca('Meus apoios');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /⭐ 100 · .* · avulso/);
});

cenario('na segunda vez não pede os termos de novo e o selo sobe', async (b) => {
  const ana = await b.ligada('Ana');
  await apoiar(b, ana, 100);
  b.esvaziar(ana);
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  ana.toca(/^⭐ 250$/);
  await b.passar(2 * SEGUNDO);
  assert.ok(!ana.botao('Li e concordo'));
  const q = ana.paga(b.tg.daConversa(ana.id).get(ana.tela().find((m) => m.invoice).message_id).cobranca);
  await b.passar(SEGUNDO);
  ana.confirma(q);
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /🥈 Apoiador Prata/);
});

cenario('outro valor: aceita número escrito de vários jeitos e recusa o resto', async (b) => {
  const ana = await b.ligada('Ana');
  b.r.repo.ajustarUsuario(ana.id, 'termos_apoio', (await import('../src/regras/telas.js')).VERSAO_DOS_TEXTOS);
  for (const [escrito, n] of [['75', 75], ['1', 1], ['10000', 10000], ['33 stars', 33], ['8⭐', 8]]) {
    b.esvaziar(ana);
    ana.escreve('/apoiar');
    await b.passar(SEGUNDO);
    ana.toca('Outro valor');
    await b.passar(2 * SEGUNDO);
    ana.escreve(escrito);
    await b.passar(3 * SEGUNDO);
    assert.equal(ana.tela().find((m) => m.invoice)?.invoice.total_amount, n, escrito);
  }
  b.esvaziar(ana);
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  ana.toca('Outro valor');
  await b.passar(2 * SEGUNDO);
  const antes = b.tg.quantas('sendInvoice');
  for (const ruim of ['0', '-5', '10001', '99999999', 'cem', '12,5', '1.5', '٣']) {
    ana.escreve(ruim);
    await b.passar(3 * SEGUNDO);
    assert.match(ana.ultima().text, /Mande só o número de Stars, de 1 a 10\.000/, ruim);
  }
  assert.equal(b.tg.quantas('sendInvoice'), antes);
  // Um comando no meio desiste do valor.
  ana.escreve('/ajuda');
  await b.passar(2 * SEGUNDO);
  ana.escreve('50');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.tg.quantas('sendInvoice'), antes);
});

cenario('cobranças que não valem são recusadas com explicação', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = await b.ligada('Beto');
  const boa = await abrirCobranca(b, ana, 50);
  const casos = [
    [beto, boa, 'cobrança de outra pessoa'],
    [ana, { ...boa, total: 1 }, 'valor trocado'],
    [ana, { ...boa, codigo: 'apoio:inventado' }, 'código inventado'],
    [ana, { ...boa, codigo: 'outra coisa' }, 'código de outro lugar'],
  ];
  for (const [p, c, porque] of casos) {
    const q = p.paga(c);
    await b.passar(SEGUNDO);
    assert.equal(q.resposta.ok, false, porque);
    assert.match(q.resposta.error_message, /venceu/, porque);
  }
  const estranho = b.pessoa('Zé', { idioma: 'ru' });
  const q = estranho.paga(boa);
  await b.passar(SEGUNDO);
  assert.equal(q.resposta.error_message, tradutor('ru').s('apoio_recusado'));
  await b.pular(25 * HORA);
  const velha = ana.paga(boa);
  await b.passar(SEGUNDO);
  assert.equal(velha.resposta.ok, false, 'pedido de ontem');
});

cenario('a mesma cobrança não é paga duas vezes', async (b) => {
  const ana = await b.ligada('Ana');
  const c = await abrirCobranca(b, ana, 50);
  const q = ana.paga(c);
  await b.passar(SEGUNDO);
  ana.confirma(q);
  await b.passar(2 * SEGUNDO);
  const outra = ana.paga(c);
  await b.passar(SEGUNDO);
  assert.equal(outra.resposta.ok, false);
});

cenario('aviso de pagamento repetido: um recibo e um agradecimento', async (b) => {
  const ana = await b.ligada('Ana');
  const id = await apoiar(b, ana, 50);
  const { invoice_payload: codigo } = b.tg.transacoes[0].source;
  ana.escreve(undefined, {
    successful_payment: {
      currency: 'XTR', total_amount: 50, invoice_payload: codigo, telegram_payment_charge_id: id, provider_payment_charge_id: '',
    },
  });
  await b.passar(3 * SEGUNDO);
  assert.equal(pagamentos(b).length, 1);
  assert.equal(ana.textos().filter((x) => /Muito obrigado/.test(x)).length, 1);
});

cenario('o extrato traz o pagamento antes do aviso; o agradecimento sai uma vez', async (b) => {
  const ana = await b.ligada('Ana');
  const c = await abrirCobranca(b, ana, 100);
  const q = ana.paga(c);
  await b.passar(SEGUNDO);
  const id = ana.confirma(q, { avisar: false });
  assert.equal(await b.r.apoio.conferirExtrato(), 1);
  assert.equal(await b.r.apoio.conferirExtrato(), 0);
  assert.equal(pagamentos(b).length, 1);
  await b.passar(2 * SEGUNDO);
  naoTem(ana.textos(), /Muito obrigado/);
  ana.escreve(undefined, {
    successful_payment: {
      currency: 'XTR', total_amount: 100, invoice_payload: c.codigo, telegram_payment_charge_id: id, provider_payment_charge_id: '',
    },
  });
  await b.passar(3 * SEGUNDO);
  assert.equal(pagamentos(b).length, 1);
  assert.equal(ana.textos().filter((x) => /Muito obrigado/.test(x)).length, 1);
});

cenario('extrato grande é lido em páginas e só o que falta entra', async (b) => {
  const ana = await b.ligada('Ana');
  const user = ana.conta;
  for (let i = 0; i < 230; i += 1) {
    b.tg.transacoes.push({
      id: `antiga${i}`, amount: 5, date: b.tg.segundos(),
      source: { type: 'user', transaction_type: 'invoice_payment', user, invoice_payload: `apoio:${i}` },
    });
  }
  b.tg.transacoes.push({ id: 'saque', amount: 100, date: b.tg.segundos(), receiver: { type: 'fragment' } });
  assert.equal(await b.r.apoio.conferirExtrato(), 230);
  assert.equal(pagamentos(b).length, 230);
  assert.equal(b.r.repo.totalApoiado(ana.id).estrelas, 1150);
  await apoiar(b, ana, 25);
  assert.equal(await b.r.apoio.conferirExtrato(), 0);
  assert.equal(pagamentos(b).length, 231);
});

cenario('pedir devolução: a pessoa pede, o dono aprova, as Stars voltam', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  await apoiar(b, ana, 100);
  b.esvaziar(ana, dona);
  ana.escreve('/paysupport');
  await b.passar(SEGUNDO);
  ana.toca(/Devolver|devolução/i);
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /Pedir a devolução de ⭐ 100\?/);
  ana.toca('Sim, pedir');
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /Pedido enviado/);
  assert.equal(b.tg.quantas('refundStarPayment'), 0, 'quem devolve é o dono');
  tem(dona.textos(), /Pede a devolução de ⭐ 100/);
  dona.toca('Devolver ⭐ 100');
  await b.passar(2 * SEGUNDO);
  assert.equal(b.tg.quantas('refundStarPayment'), 0, 'ainda falta confirmar');
  dona.toca('Sim, devolver');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.tg.quantas('refundStarPayment'), 1);
  tem(dona.textos(), /Devolvi ⭐ 100/);
  assert.equal(ana.textos().filter((x) => /Devolução feita/.test(x)).length, 1, 'avisa uma vez, mesmo com o aviso do Telegram');
  assert.equal(b.r.repo.totalApoiado(ana.id).estrelas, 0);
  assert.equal(b.r.repo.atendimentosAbertos(10).length, 0);
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  assert.doesNotMatch(ana.ultima().text, /Apoiador/);
});

cenario('o dono não aprova a devolução', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  await apoiar(b, ana, 50);
  ana.escreve('/paysupport');
  await b.passar(SEGUNDO);
  ana.toca(/^↩️/);
  await b.passar(2 * SEGUNDO);
  ana.toca('Sim, pedir');
  await b.passar(2 * SEGUNDO);
  dona.toca('Não aprovar');
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /não foi aprovado/);
  assert.equal(b.tg.quantas('refundStarPayment'), 0);
  assert.equal(pagamentos(b)[0].devolvido_em, null);
});

cenario('devolução: só de quem pagou, dentro de 14 dias, uma vez', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = await b.ligada('Beto');
  await apoiar(b, ana, 50);
  const { numero } = pagamentos(b)[0];
  beto.escreve('/paysupport');
  await b.passar(SEGUNDO);
  beto.tocaCodigo(`sy:${numero}`);
  await b.passar(2 * SEGUNDO);
  assert.match(beto.ultima().text, /não pode mais ser devolvido/);
  assert.equal(b.r.repo.atendimentosAbertos(10).length, 0);
  for (let i = 0; i < 2; i += 1) {
    ana.escreve('/paysupport');
    await b.passar(2 * SEGUNDO);
    ana.tocaCodigo(`sy:${numero}`);
    await b.passar(2 * SEGUNDO);
  }
  assert.match(ana.ultima().text, /já foi enviado/);
  assert.equal(b.r.repo.atendimentosAbertos(10).length, 1);
  await b.pular(15 * DIA);
  ana.escreve('/paysupport');
  await b.passar(2 * SEGUNDO);
  assert.ok(!ana.botao(/^↩️/));
});

cenario('o dono devolve pelo painel e o Telegram falha no meio: repetir termina o serviço', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  await apoiar(b, ana, 50);
  const { numero } = pagamentos(b)[0];
  // O Telegram devolveu, mas nem a resposta nem o aviso chegaram ao robô.
  b.tg.defeitos.push({ quando: (m) => m === 'refundStarPayment', com: 'perdida', vezes: 1 });
  const { novidade } = b.tg;
  b.tg.novidade = function filtrada(n) {
    return n.message?.refunded_payment ? undefined : novidade.call(this, n);
  };
  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  dona.tocaCodigo(`oR:${numero}`);
  await b.passar(3 * SEGUNDO);
  tem(dona.textos(), /Não consegui falar com o Telegram[\s\S]*nunca sai duas vezes/);
  b.esperado(/não aceitou uma devolução/);
  dona.tocaCodigo(`oR:${numero}`);
  await b.passar(3 * SEGUNDO);
  tem(dona.textos(), /Devolvi ⭐ 50/);
  assert.ok(pagamentos(b)[0].devolvido_em);
  dona.tocaCodigo(`oR:${numero}`);
  await b.passar(3 * SEGUNDO);
  assert.match(dona.ultima().text, /já tinha sido devolvido/);
  assert.equal(ana.textos().filter((x) => /Devolução feita/.test(x)).length, 1);
});

cenario('apoio mensal: ativar, renovar, falhar e cancelar', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  const { cobranca, id } = await assinar(b, ana, 50);
  tem(ana.textos(), /Muito obrigado, Ana!/);
  tem(dona.textos(), /50 Stars \(mensal\)/);
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /Apoio mensal de ⭐ 50\. Próxima cobrança: 24\/01\/2027/);
  assert.ok(!ana.botao('Outro valor') || ana.botao('Cancelar o apoio mensal'));

  // Renovou.
  await b.pular(30 * DIA - HORA);
  b.esvaziar(ana);
  ana.cobranca(cobranca);
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /foi renovado/);
  assert.equal(b.r.repo.totalApoiado(ana.id).estrelas, 100);

  // Não conseguiu renovar.
  await b.pular(30 * DIA);
  b.esvaziar(ana);
  b.tg.novidade({ subscription: { user: ana.conta, invoice_payload: cobranca.codigo, state: 'failed' } });
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /não conseguiu renovar[\s\S]*continuam grátis/);
  ana.cobranca(cobranca);
  await b.passar(3 * SEGUNDO);

  // Cancelou.
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  ana.toca('Cancelar o apoio mensal');
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /Apoio mensal cancelado/);
  assert.equal(b.tg.assinaturas.get(id).cancelada, true, 'cancela pela primeira cobrança, como o Telegram pede');
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /cancelado: não haverá nova cobrança/);
  assert.ok(ana.botao(/^📅 Apoio mensal$/), 'pode começar outro');
});

cenario('o mesmo link mensal não abre duas assinaturas', async (b) => {
  const ana = await b.ligada('Ana');
  const { cobranca } = await assinar(b, ana, 50);
  const q = ana.paga(cobranca);
  await b.passar(SEGUNDO);
  assert.equal(q.resposta.ok, false);
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  ana.tocaCodigo('mv:100');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /já tem um apoio mensal ativo/);
  assert.equal(b.tg.quantas('createInvoiceLink'), 1);
});

cenario('cancelou a assinatura direto no Telegram, e depois voltou', async (b) => {
  const ana = await b.ligada('Ana');
  const { cobranca } = await assinar(b, ana, 50);
  const situacao = (state) => b.tg.novidade({ subscription: { user: ana.conta, invoice_payload: cobranca.codigo, state } });
  situacao('canceled');
  ana.escreve('/apoiar');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /cancelado/);
  situacao('active');
  ana.escreve('/apoiar');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /Próxima cobrança/);
});

cenario('devolver um apoio mensal também para a renovação', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  const { id } = await assinar(b, ana, 50);
  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  dona.toca('⭐ Apoios');
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /Saldo no Telegram: 50 Stars/);
  dona.toca('Devolver ⭐ 50 de Ana');
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /mensal também é cancelado/);
  b.tg.defeitos.push({ quando: (m) => m === 'editUserStarSubscription', com: 'rede', vezes: 1 });
  dona.toca('Sim, devolver');
  await b.passar(3 * SEGUNDO);
  assert.match(dona.ultima().text, /não consegui cancelar a renovação/);
  b.esperado(/não consegui cancelar o apoio mensal/);
  dona.toca('Voltar');
  await b.passar(2 * SEGUNDO);
  dona.toca('Devolver ⭐ 50 de Ana');
  await b.passar(2 * SEGUNDO);
  dona.toca('Sim, devolver');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.tg.assinaturas.get(id).cancelada, true);
  assert.equal(b.tg.transacoes.filter((x) => x.receiver).length, 1);
});

cenario('o Telegram não abre a cobrança: avisa e não quebra', async (b) => {
  const ana = await b.ligada('Ana');
  b.r.repo.ajustarUsuario(ana.id, 'termos_apoio', (await import('../src/regras/telas.js')).VERSAO_DOS_TEXTOS);
  b.tg.defeitos.push({ quando: (m) => m === 'sendInvoice' || m === 'createInvoiceLink', com: recusa('Bad Request: STARS_INVOICE_INVALID'), vezes: 2 });
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  ana.toca(/^⭐ 25$/);
  await b.passar(3 * SEGUNDO);
  assert.match(ana.ultima().text, /não abriu o pagamento agora/);
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  ana.tocaCodigo('mv:25');
  await b.passar(3 * SEGUNDO);
  assert.match(ana.ultima().text, /não abriu o pagamento agora/);
  b.esperado(/não criou a cobrança do apoio mensal/);
});

cenario('quem apagou os dados mantém só o recibo e ainda pode pedir devolução', async (b) => {
  const ana = await b.ligada('Ana');
  await apoiar(b, ana, 100);
  ana.escreve('/meusdados');
  await b.passar(SEGUNDO);
  ana.toca('Apagar tudo e parar');
  await b.passar(SEGUNDO);
  ana.toca('Sim, apagar tudo');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.r.repo.usuario(ana.id), undefined);
  assert.equal(pagamentos(b).length, 1);
  ana.escreve('/paysupport');
  await b.passar(2 * SEGUNDO);
  assert.ok(ana.botao(/^↩️/));
});

cenario('pagamento de quem perdeu o acesso ainda é registrado', async (b) => {
  const ana = await b.ligada('Ana');
  const c = await abrirCobranca(b, ana, 50);
  const q = ana.paga(c);
  await b.passar(SEGUNDO);
  b.r.repo.gravarEstado('banidos', [ana.id]);
  ana.confirma(q);
  await b.passar(3 * SEGUNDO);
  assert.equal(pagamentos(b).length, 1);
});

// ------------------------------------------------------------------ convite para apoiar

cenario('convite: aparece depois de ajudar, é raro e dá para desligar', async (b) => {
  const ana = await b.ligada('Ana', { lembrar: true });
  const beto = b.pessoa('Beto');
  const apagarUma = async () => {
    ana.apaga(ana.recebe(beto, 'x'));
    await b.passar(20 * SEGUNDO);
  };
  await apagarUma();
  await apagarUma();
  naoTem(ana.textos(), /vive de apoio voluntário/);
  await apagarUma();
  tem(ana.textos(), /Já recuperei 3 mensagens para você![\s\S]*grátis/);
  assert.deepEqual(ana.botoes().slice(0, 3), ['⭐ 25', '⭐ 50', '⭐ 100']);
  for (let i = 0; i < 30; i += 1) await apagarUma();
  assert.equal(ana.textos().filter((x) => /vive de apoio voluntário/.test(x)).length, 1, 'não insiste na mesma semana');
  await b.pular(8 * DIA);
  await apagarUma();
  assert.equal(ana.textos().filter((x) => /vive de apoio voluntário/.test(x)).length, 2);
  ana.toca('Não lembrar mais');
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /não lembro mais/);
  await b.pular(60 * DIA);
  for (let i = 0; i < 40; i += 1) await apagarUma();
  assert.equal(ana.textos().filter((x) => /vive de apoio voluntário/.test(x)).length, 1, 'o segundo convite virou a confirmação e não veio outro');
});

cenario('convite: quem apoiou há pouco não recebe; o botão do convite abre a cobrança', async (b) => {
  const ana = await b.ligada('Ana', { lembrar: true });
  const beto = b.pessoa('Beto');
  for (let i = 0; i < 3; i += 1) {
    ana.apaga(ana.recebe(beto, 'x'));
    await b.passar(20 * SEGUNDO);
  }
  const convite = ana.ultima();
  ana.toca(/^⭐ 25$/);
  await b.passar(2 * SEGUNDO);
  ana.toca('Li e concordo');
  await b.passar(3 * SEGUNDO);
  assert.ok(ana.tela().some((m) => m.message_id === convite.message_id && /Já recuperei/.test(m.text)), 'o convite continua lá');
  const m = ana.tela().find((x) => x.invoice);
  const q = ana.paga(b.tg.daConversa(ana.id).get(m.message_id).cobranca);
  await b.passar(SEGUNDO);
  ana.confirma(q);
  await b.passar(3 * SEGUNDO);
  b.esvaziar(ana);
  await b.pular(8 * DIA);
  for (let i = 0; i < 25; i += 1) {
    ana.apaga(ana.recebe(beto, 'x'));
    await b.passar(20 * SEGUNDO);
  }
  naoTem(ana.textos(), /vive de apoio voluntário/);
  await b.pular(31 * DIA);
  ana.apaga(ana.recebe(beto, 'x'));
  await b.passar(MINUTO);
  tem(ana.textos(), /vive de apoio voluntário/);
});

cenario('marcos do convite', async () => {
  assert.deepEqual([0, 2, 3, 19, 20, 60, 150, 399, 400, 899, 900, 1400].map(marcoDe), [0, 0, 1, 1, 2, 3, 4, 4, 5, 5, 6, 7]);
});
