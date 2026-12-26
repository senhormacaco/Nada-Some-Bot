// O que acontece quando algo dá errado: internet, Telegram, quedas do robô e novidades repetidas.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { conhecerRobo } from '../src/apresentacao.js';
import { ErroDeConfiguracao } from '../src/config.js';
import { ErroRede } from '../src/telegram/api.js';
import { cenario, DIA, HORA, MINUTO, naoTem, recusa, SEGUNDO, tem } from './bancada.js';

const contar = (b, tabela) => b.banco.q(`SELECT count(*) AS n FROM ${tabela}`).get().n;

cenario('novidade repetida só vale uma vez', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'uma só');
  ana.apaga(m);
  const lote = structuredClone(b.tg.novidades);
  await b.r.eventos.tratarLote(lote);
  await b.r.eventos.tratarLote(lote);
  await b.r.eventos.tratarLote([...lote, ...lote]);
  await b.passar(6 * SEGUNDO);
  assert.equal(contar(b, 'mensagens'), 1);
  assert.equal(ana.tela().length, 1);
  assert.equal(b.r.repo.usuario(ana.id).total_apagadas, 1);
});

cenario('o robô cai entre a mensagem apagada e o aviso: o aviso sai quando ele volta', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.apaga(ana.recebe(beto, 'quase perdida'));
  await b.r.eventos.tratarLote(structuredClone(b.tg.novidades));
  assert.equal(ana.tela().length, 0);
  await b.ligarRobo();
  await b.pular(HORA);
  assert.equal(ana.tela().length, 1);
  tem(ana.textos(), /quase perdida/);
});

cenario('o robô cai no meio da fila: continua de onde parou, em ordem', async (b) => {
  const ana = await b.ligada('Ana');
  for (let i = 1; i <= 8; i += 1) b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: `n${i}` } }]);
  b.r.fila.rodada();
  await b.r.fila.assentar();
  assert.equal(ana.tela().length, 1);
  await b.ligarRobo();
  await b.passar(12 * SEGUNDO);
  assert.deepEqual(ana.textos(), ['n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8']);
  assert.equal(contar(b, 'envios'), 0);
});

cenario('internet fora por uma hora: nada se perde e a ordem é mantida', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const queda = { quando: () => true, com: 'rede', vezes: Infinity };
  b.tg.defeitos.push(queda);
  for (let i = 1; i <= 4; i += 1) {
    ana.apaga(ana.recebe(beto, `apagada ${i}`));
    await b.passar(10 * SEGUNDO);
  }
  assert.deepEqual(ana.textos(), []);
  await b.pular(HORA);
  assert.deepEqual(ana.textos(), []);
  const antes = b.tg.chamadas.length;
  await b.passar(5 * MINUTO);
  assert.ok(b.tg.chamadas.length - antes <= 8, `insistiu ${b.tg.chamadas.length - antes} vezes em 5 minutos`);
  b.tg.defeitos.length = 0;
  await b.passar(80 * SEGUNDO);
  assert.equal(ana.tela().length, 4);
  ana.textos().forEach((t, i) => assert.match(t, new RegExp(`apagada ${i + 1}`)));
});

cenario('a resposta do Telegram se perde: pode repetir, mas nunca some', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  b.tg.defeitos.push({ quando: (m) => m === 'sendMessage', com: 'perdida', vezes: 1 });
  ana.apaga(ana.recebe(beto, 'importante'));
  await b.passar(10 * SEGUNDO);
  assert.equal(ana.tela().length, 2);
  tem(ana.textos(), /importante/);
  assert.equal(contar(b, 'envios'), 0);
});

cenario('o Telegram pede calma: espera o tempo pedido e não atrasa os outros', async (b) => {
  const ana = await b.ligada('Ana');
  const caio = await b.ligada('Caio');
  const beto = b.pessoa('Beto');
  b.tg.defeitos.push({
    quando: (m, p) => m === 'sendMessage' && p.chat_id === ana.id,
    com: recusa('Too Many Requests: retry after 9', 429, { retry_after: 9 }),
    vezes: 1,
  });
  ana.apaga(ana.recebe(beto, 'da Ana'));
  caio.apaga(caio.recebe(beto, 'do Caio'));
  await b.passar(4 * SEGUNDO);
  assert.equal(caio.tela().length, 1);
  await b.passar(5 * SEGUNDO);
  assert.equal(ana.tela().length, 0);
  assert.equal(b.tg.chamadas.filter((c) => c.metodo === 'sendMessage' && c.p.chat_id === ana.id && /da Ana/.test(c.p.text)).length, 1);
  await b.passar(5 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
});

cenario('uma pessoa com problema não segura as outras', async (b) => {
  const lentas = [];
  for (let i = 0; i < 12; i += 1) lentas.push(await b.ligada(`P${i}`));
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  b.tg.defeitos.push({ quando: (m, p) => p.chat_id !== ana.id, com: 'rede', vezes: Infinity });
  for (const p of lentas) p.apaga(p.recebe(beto, 'x'));
  ana.apaga(ana.recebe(beto, 'chega logo'));
  await b.passar(5 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
  b.tg.defeitos.length = 0;
  await b.passar(70 * SEGUNDO);
  for (const p of lentas) assert.equal(p.tela().length, 1);
});

cenario('três dias sem conseguir enviar: desiste, avisando no registro', async (b) => {
  const ana = await b.ligada('Ana');
  b.tg.defeitos.push({ quando: () => true, com: 'rede', vezes: Infinity });
  b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: 'velha' } }]);
  await b.pular(3 * DIA + HORA);
  b.tg.defeitos.length = 0;
  await b.passar(2 * MINUTO);
  assert.equal(contar(b, 'envios'), 0);
  assert.deepEqual(ana.textos(), []);
  b.esperado(/Desisti de um envio depois de 3 dias/, 'aviso');
});

cenario('bloqueio descoberto na hora de enviar', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.bloqueia({ avisar: false });
  ana.apaga(ana.recebe(beto, 'x'));
  await b.passar(5 * SEGUNDO);
  assert.ok(b.r.repo.usuario(ana.id).bloqueou_em);
  assert.equal(contar(b, 'envios'), 0);
  // Parou de guardar enquanto está bloqueado.
  ana.recebe(beto, 'y');
  await b.passar(SEGUNDO);
  assert.equal(contar(b, 'mensagens'), 1);
  ana.desbloqueia();
  ana.escreve('/start');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.r.repo.usuario(ana.id).bloqueou_em, null);
  ana.apaga(ana.recebe(beto, 'de volta'));
  await b.passar(5 * SEGUNDO);
  tem(ana.textos(), /de volta/);
});

cenario('conta apagada ou conversa que não existe mais: descarta sem repetir', async (b) => {
  const ana = await b.ligada('Ana');
  b.tg.defeitos.push({ quando: () => true, com: recusa('Bad Request: chat not found'), vezes: Infinity });
  b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: 'a' } }]);
  b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: 'b' } }]);
  await b.passar(5 * SEGUNDO);
  assert.equal(contar(b, 'envios'), 0);
});

cenario('envio recusado por outro motivo não segura os seguintes', async (b) => {
  const ana = await b.ligada('Ana');
  b.tg.defeitos.push({ quando: (m, p) => p.text === 'ruim', com: recusa('Bad Request: algo novo'), vezes: 1 });
  b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: 'ruim' } }, { m: 'sendMessage', p: { text: 'segunda parte' } }]);
  b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: 'outra' } }]);
  await b.passar(5 * SEGUNDO);
  assert.deepEqual(ana.textos(), ['segunda parte', 'outra']);
  b.esperado(/O Telegram recusou um envio \(sendMessage: Bad Request: algo novo\)/, 'aviso');
});

cenario('ligou à conta com o robô fora do ar e o aviso se perdeu', async (b) => {
  const ana = b.pessoa('Ana');
  const beto = b.pessoa('Beto');
  ana.liga({ avisar: false });
  const m = ana.recebe(beto, 'primeira');
  await b.passar(3 * SEGUNDO);
  tem(ana.textos(), /Tudo pronto, Ana/);
  b.esvaziar(ana);
  ana.apaga(m);
  await b.passar(5 * SEGUNDO);
  tem(ana.textos(), /primeira/);
  assert.equal(b.tg.quantas('getBusinessConnection'), 1);
});

cenario('ligação que o Telegram não reconhece: não guarda nada nem fica perguntando', async (b) => {
  const ana = b.pessoa('Ana');
  const beto = b.pessoa('Beto');
  ana.liga({ avisar: false });
  b.tg.ligacoes.clear();
  for (let i = 0; i < 5; i += 1) {
    ana.recebe(beto, `x${i}`);
    await b.passar(SEGUNDO);
  }
  assert.equal(b.tg.quantas('getBusinessConnection'), 1);
  assert.equal(contar(b, 'mensagens'), 0);
  await b.pular(11 * MINUTO);
  await b.r.limpeza.limpar();
  ana.recebe(beto, 'z');
  await b.passar(SEGUNDO);
  assert.equal(b.tg.quantas('getBusinessConnection'), 2);
});

cenario('perguntar da ligação falha por internet: a novidade não é perdida', async (b) => {
  const ana = b.pessoa('Ana');
  const beto = b.pessoa('Beto');
  ana.liga({ avisar: false });
  ana.recebe(beto, 'não me perca');
  b.tg.defeitos.push({ quando: (m) => m === 'getBusinessConnection', com: 'rede', vezes: 2 });
  await assert.rejects(b.r.eventos.tratarLote(structuredClone(b.tg.novidades)));
  await assert.rejects(b.r.eventos.tratarLote(structuredClone(b.tg.novidades)));
  await b.passar(3 * SEGUNDO);
  assert.equal(contar(b, 'mensagens'), 1);
});

cenario('uma novidade com defeito é pulada e as outras seguem', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const { receber } = b.r.guarda;
  b.r.guarda.receber = (u, c, m, o) => {
    receber(u, c, m, o);
    if (m.text === 'ruim') throw new Error('defeito de teste');
  };
  const boa = ana.recebe(beto, 'boa');
  ana.recebe(beto, 'ruim');
  const outra = ana.recebe(beto, 'outra');
  await b.passar(SEGUNDO);
  assert.equal(contar(b, 'mensagens'), 2, 'o que deu errado foi desfeito inteiro');
  b.esperado(/Pulei uma novidade que deu erro \(business_message\)/);
  ana.apaga(boa, outra);
  await b.passar(5 * SEGUNDO);
  tem(ana.textos(), /boa[\s\S]*outra/);
});

cenario('disco cheio: o lote volta inteiro e é lido de novo depois', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const { receber } = b.r.guarda;
  b.r.guarda.receber = (u, c, m, o) => {
    receber(u, c, m, o);
    if (m.text === 'segunda') throw Object.assign(new Error('database or disk is full'), { code: 'ERR_SQLITE_ERROR', errcode: 13 });
  };
  ana.recebe(beto, 'primeira');
  ana.recebe(beto, 'segunda');
  const antes = b.r.repo.lerEstado('ultima_atualizacao').id;
  await assert.rejects(b.r.eventos.tratarLote(structuredClone(b.tg.novidades)), /disk is full/);
  assert.equal(contar(b, 'mensagens'), 0);
  assert.equal(b.r.repo.lerEstado('ultima_atualizacao').id, antes);
  b.r.guarda.receber = receber;
  await b.passar(SEGUNDO);
  assert.equal(contar(b, 'mensagens'), 2);
});

cenario('muita coisa acumulada enquanto o robô estava desligado', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const lista = [];
  for (let i = 0; i < 350; i += 1) lista.push(ana.recebe(beto, `acumulada ${i}`));
  ana.apaga(...lista.slice(0, 40));
  await b.pular(10 * HORA, 10 * SEGUNDO);
  assert.equal(contar(b, 'mensagens'), 350);
  assert.equal(ana.tela().length, 1);
  assert.match(ana.ultima().text, /40 mensagens apagadas/);
});

cenario('novidades que o robô não conhece são ignoradas', async (b) => {
  await b.r.eventos.tratarLote([{ update_id: 1, novidade_do_futuro: { a: 1 } }, { update_id: 2 }]);
  assert.equal(b.r.repo.lerEstado('ultima_atualizacao').id, 2);
});

cenario('token recusado no envio: para e diz o motivo', async (b) => {
  const ana = await b.ligada('Ana');
  b.tg.defeitos.push({ quando: () => true, com: recusa('Unauthorized', 401), vezes: 1 });
  b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: 'x' } }]);
  b.r.fila.rodada();
  await b.r.fila.assentar();
  assert.equal(b.robo.parando.aborted, true);
  assert.equal(b.robo.parouPorPedido(), false);
  assert.equal(contar(b, 'envios'), 1, 'o envio fica para quando o token voltar');
});

cenario('ligar com webhook, token recusado ou token de outro robô: recusa com explicação', async (b) => {
  const sinal = b.robo.parando;
  b.tg.webhook = 'https://exemplo.com/x';
  await assert.rejects(conhecerRobo(b.r, sinal), ErroDeConfiguracao);
  b.tg.webhook = '';
  b.tg.defeitos.push({ quando: (m) => m === 'getMe', com: recusa('Unauthorized', 401), vezes: 1 });
  await assert.rejects(conhecerRobo(b.r, sinal), (e) => e instanceof ErroDeConfiguracao && /token/.test(e.message));
  const antes = b.tg.robo;
  b.tg.robo = { ...antes, id: 7000000099, username: 'OutroTesteBot' };
  await assert.rejects(conhecerRobo(b.r, sinal), ErroDeConfiguracao);
  b.tg.robo = antes;
  await conhecerRobo(b.r, sinal);
});

cenario('desligar não fica esperando um Telegram que não responde, e nada se perde', async (b) => {
  const ana = await b.ligada('Ana');
  const { chamar } = b.tg.api;
  const presos = new Set();
  b.tg.api.chamar = (metodo, p, { sinal }) =>
    new Promise((_, recusar) => {
      presos.add(metodo);
      sinal.addEventListener('abort', () => recusar(new ErroRede(metodo, 'interrompido')));
    });
  b.r.grupos.conferir = () => b.r.api.chamar('setMessageReaction', {});
  b.r.enviar(ana.id, [{ m: 'sendMessage', p: { text: 'aviso importante' } }]);
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    let desligou = false;
    const fim = b.robo.trabalhar().then(() => {
      desligou = true;
    });
    mock.timers.tick(0);
    while (presos.size < 3) await esperar(20);
    assert.deepEqual([...presos].sort(), ['getUpdates', 'sendMessage', 'setMessageReaction']);
    b.robo.parar();
    mock.timers.tick(9 * SEGUNDO);
    await esperar(50);
    assert.ok(!desligou, 'o que está saindo tem um tempo para terminar');
    mock.timers.tick(SEGUNDO);
    await Promise.race([fim, esperar(3 * SEGUNDO)]);
    assert.ok(desligou, 'o robô ficou preso');
  } finally {
    mock.timers.reset();
  }
  b.tg.api.chamar = chamar;
  await b.ligarRobo();
  await b.pular(MINUTO);
  assert.deepEqual(ana.textos(), ['aviso importante']);
});

cenario('apresentação do robô: só manda o que mudou', async (b) => {
  const { apresentarRobo } = await import('../src/apresentacao.js');
  await apresentarRobo(b.r);
  const primeira = b.tg.chamadas.length;
  assert.deepEqual(Object.keys(b.tg.perfil.comandos).sort(), ['es', 'geral', 'pt', 'ru']);
  assert.ok(b.tg.robo.can_connect_to_business);
  await apresentarRobo(b.r);
  const segunda = b.tg.chamadas.slice(primeira).map((c) => c.metodo).filter((m) => m.startsWith('set'));
  assert.deepEqual(segunda, []);
});

cenario('apagar enquanto o aviso ainda está na fila não quebra nada', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const fotos = [];
  for (let i = 0; i < 6; i += 1) fotos.push(ana.recebe(beto, { photo: [b.tg.arquivo('photo')], caption: `foto ${i}` }));
  ana.apaga(...fotos);
  await b.passar(2 * SEGUNDO);
  ana.escreve('/meusdados');
  await b.passar(500);
  ana.tocaCodigo('dy');
  await b.passar(10 * SEGUNDO);
  assert.equal(contar(b, 'mensagens'), 0);
  naoTem(ana.textos().slice(-1), /foto/);
});
