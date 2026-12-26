// Painel de quem cuida do robô: registro do dono, atendimento, avisos gerais e acesso.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cenario, DIA, HORA, naoTem, SEGUNDO, tem } from './bancada.js';

const pedirSuporte = async (b, p, texto) => {
  p.escreve('/suporte');
  await b.passar(SEGUNDO);
  p.escreve(texto);
  await b.passar(3 * SEGUNDO);
};

cenario('o dono se registra uma vez só, com o código que está neste computador', async (b) => {
  const link = b.r.painel.prepararCodigo();
  const arquivo = join(b.pasta, 'segredos', 'codigo-do-dono.txt');
  assert.ok(existsSync(arquivo));
  assert.equal(b.r.painel.prepararCodigo(), link, 'ligar de novo mantém o mesmo código');
  const codigo = new URL(link).searchParams.get('start');
  const curioso = b.pessoa('Curioso');
  curioso.escreve('/start dono_AAAAAAAAAAAAAAAAAAAAAAAA');
  curioso.escreve('/dono');
  await b.passar(3 * SEGUNDO);
  naoTem(curioso.textos(), /Painel/);
  const dona = b.pessoa('Dona');
  dona.escreve(`/start ${codigo}`);
  await b.passar(2 * SEGUNDO);
  tem(dona.textos(), /Painel do dono/);
  assert.ok(!existsSync(arquivo), 'o código some depois de usado');
  curioso.escreve(`/start ${codigo}`);
  await b.passar(3 * SEGUNDO);
  naoTem(curioso.textos(), /Painel/);
  assert.equal(b.r.painel.prepararCodigo(), undefined);
});

cenario('painel mostra só totais, nunca conversas', async (b) => {
  const dona = await b.dono();
  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  assert.match(dona.ultima().text, /Pessoas: 1 \(1 nova em 7 dias\)[\s\S]*: 0 Stars de 0 pessoas$/);
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.apaga(ana.recebe(beto, 'conversa íntima'));
  await b.passar(5 * SEGUNDO);
  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  const { text } = dona.ultima();
  assert.match(text, /Pessoas: 2 \(2 novas em 7 dias\)[\s\S]*Ligadas agora: 1[\s\S]*Apagadas recuperadas: 1/);
  assert.doesNotMatch(text, /íntima|Beto|Ana/);
  for (const nome of ['Atendimentos', 'Voltar', '⭐ Apoios', 'Voltar', 'Atualizar']) {
    dona.toca(nome);
    await b.passar(2 * SEGUNDO);
  }
  assert.match(dona.ultima().text, /Painel do dono/);
});

cenario('suporte: a pessoa escreve, o dono responde pelo robô', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana', { usuario: 'aninha' });
  await pedirSuporte(b, ana, 'não chegou o aviso <b>x</b>');
  tem(ana.textos(), /Recebido!/);
  const pedido = dona.ultima();
  assert.match(pedido.text, /De: Ana \(@aninha\)[\s\S]*não chegou o aviso <b>x<\/b>/);
  dona.toca('Responder');
  await b.passar(2 * SEGUNDO);
  const resposta = 'Oi, Ana! Já arrumei.';
  dona.escreve(resposta, { entities: [{ type: 'bold', offset: 4, length: 3 }] });
  await b.passar(3 * SEGUNDO);
  tem(dona.textos(), /Resposta enviada para Ana/);
  const chegou = ana.ultima();
  assert.match(chegou.text, /Resposta do suporte\s+Oi, Ana! Já arrumei\./);
  const negrito = chegou.entities.filter((e) => e.type === 'bold').map((e) => chegou.text.slice(e.offset, e.offset + e.length));
  assert.ok(negrito.includes('Ana'));
  // Não dá para responder duas vezes o mesmo pedido.
  dona.tocaCodigo('oq:1');
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /já foi concluído/);
});

cenario('suporte: limite por dia, só texto e tamanho', async (b) => {
  const ana = await b.ligada('Ana');
  ana.escreve('/suporte');
  await b.passar(SEGUNDO);
  ana.escreve(undefined, { photo: [b.tg.arquivo('photo')] });
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /texto/);
  ana.escreve('x'.repeat(2001));
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /2\.000|2000/);
  ana.escreve('agora sim');
  await b.passar(2 * SEGUNDO);
  for (let i = 0; i < 4; i += 1) await pedirSuporte(b, ana, `pedido ${i}`);
  assert.equal(b.r.repo.atendimentosAbertos(20).length, 5);
  ana.escreve('/suporte');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /já mandou várias mensagens hoje/);
  await b.pular(DIA + HORA);
  await pedirSuporte(b, ana, 'no outro dia');
  assert.equal(b.r.repo.atendimentosAbertos(20).length, 6);
});

cenario('sem dono registrado os pedidos esperam no painel', async (b) => {
  const ana = await b.ligada('Ana');
  await pedirSuporte(b, ana, 'tem alguém aí?');
  const dona = await b.dono();
  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  dona.toca('Atendimentos (1)');
  await b.passar(2 * SEGUNDO);
  dona.toca('Ana');
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /tem alguém aí\?/);
  dona.toca('Concluir sem responder');
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /Nenhum atendimento aberto/);
});

cenario('responder quem já apagou os dados ou bloqueou o robô', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  const beto = await b.ligada('Beto');
  await pedirSuporte(b, ana, 'da Ana');
  await pedirSuporte(b, beto, 'do Beto');
  dona.toca('Responder');
  await b.passar(2 * SEGUNDO);
  beto.bloqueia();
  dona.escreve('oi, Beto');
  await b.passar(3 * SEGUNDO);
  assert.match(dona.ultima().text, /bloqueou o robô/);
  ana.escreve('/meusdados');
  await b.passar(SEGUNDO);
  ana.tocaCodigo('dy');
  await b.passar(3 * SEGUNDO);
  dona.tocaCodigo('oi:1');
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /não existe mais/);
});

cenario('aviso para todos: mostra antes, manda uma vez e respeita o ritmo', async (b) => {
  const dona = await b.dono();
  const pessoas = [];
  for (let i = 0; i < 70; i += 1) {
    const p = b.pessoa(`P${i}`, { idioma: ['pt-br', 'en', 'es', 'ru'][i % 4] });
    p.escreve('/start');
    pessoas.push(p);
  }
  await b.passar(20 * SEGUNDO);
  const fora = pessoas.pop();
  fora.bloqueia();
  await b.passar(SEGUNDO);
  b.esvaziar(...pessoas, fora);
  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  dona.toca('Aviso para todos');
  await b.passar(2 * SEGUNDO);
  dona.escreve('Hoje tem novidade: agora dá para isto & <aquilo>.');
  await b.passar(3 * SEGUNDO);
  assert.match(dona.ultima().text, /Mando para 70 pessoas\?/);
  const pronto = dona.ultima();
  dona.toca('Enviar para todos');
  dona.tocaCodigo('oz', pronto);
  await b.passar(15 * SEGUNDO);
  for (const p of pessoas) {
    assert.equal(p.tela().length, 1, p.first_name);
    assert.match(p.ultima().text, /agora dá para isto & <aquilo>\./);
  }
  assert.equal(fora.tela().length, 0);
});

cenario('desistir do aviso geral e aviso que passou do tempo', async (b) => {
  const dona = await b.dono();
  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  dona.toca('Aviso para todos');
  await b.passar(2 * SEGUNDO);
  dona.escreve('quase');
  await b.passar(2 * SEGUNDO);
  const pronto = dona.ultima();
  assert.match(pronto.text, /Mando para 1 pessoa\?/);
  dona.toca('Cancelar');
  await b.passar(2 * SEGUNDO);
  dona.tocaCodigo('oz', pronto);
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /já foi mandado ou passou do tempo/);
  dona.toca('Voltar');
  await b.passar(2 * SEGUNDO);
  dona.toca('Aviso para todos');
  await b.passar(2 * SEGUNDO);
  dona.escreve('esquecido');
  await b.passar(2 * SEGUNDO);
  const velho = dona.ultima();
  await b.pular(2 * HORA);
  dona.tocaCodigo('oz', velho);
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /já foi mandado ou passou do tempo/);
});

cenario('encerrar o acesso de alguém e liberar depois', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, 'x');
  await pedirSuporte(b, ana, 'ofensa');
  dona.toca('Encerrar o acesso');
  await b.passar(2 * SEGUNDO);
  assert.match(dona.ultima().text, /Encerrar o acesso de Ana\?/);
  dona.toca('Sim, encerrar');
  await b.passar(3 * SEGUNDO);
  assert.match(ana.ultima().text, /acesso/i);
  assert.equal(b.r.repo.usuario(ana.id), undefined);
  b.esvaziar(ana);
  ana.escreve('/start');
  ana.recebe(beto, 'não guarda');
  const toque = ana.tocaCodigo('i', { message_id: 1, date: 0, chat: ana.chat });
  toque.ignorar = true;
  ana.liga();
  await b.passar(5 * SEGUNDO);
  assert.deepEqual(ana.textos(), []);
  assert.equal(b.banco.q('SELECT count(*) AS n FROM mensagens').get().n, 0);
  assert.equal(b.r.repo.usuario(ana.id), undefined);

  dona.escreve('/dono');
  await b.passar(SEGUNDO);
  dona.toca('Sem acesso (1)');
  await b.passar(2 * SEGUNDO);
  dona.toca('Liberar');
  await b.passar(2 * SEGUNDO);
  ana.escreve('/start');
  await b.passar(3 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
  // Mensagem nova pela ligação que já existia: o robô confere e volta a guardar.
  ana.apaga(ana.recebe(beto, 'de volta'));
  await b.passar(8 * SEGUNDO);
  tem(ana.textos(), /de volta/);
});

cenario('o dono não consegue encerrar o próprio acesso', async (b) => {
  const dona = await b.dono();
  await pedirSuporte(b, dona, 'teste meu');
  dona.tocaCodigo('oB:1');
  await b.passar(2 * SEGUNDO);
  assert.ok(b.r.painel.ehDono(dona.id));
  assert.ok(b.r.repo.usuario(dona.id));
});
