// O robô em grupos: apresentação, teste, apagadas descobertas por conferência e quem recebe.
import assert from 'node:assert/strict';
import { Grupo, cenario, DIA, HORA, MINUTO, naoTem, recusa, SEGUNDO, tem } from './bancada.js';

const guardadas = (b) => b.banco.q('SELECT count(*) AS n FROM mensagens').get().n;
const noGrupo = (b, g) => b.tg.tela(g.id).map((m) => m.text);
const conferidas = (b) => b.tg.quantas('setMessageReaction');

/** Um grupo com Ana (criadora, já usa o robô) e Beto, com o robô dentro e pronto. */
async function grupoPronto(b, { nome = 'Família', status = 'member', ...dados } = {}) {
  const ana = b.pessoa('Ana');
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  b.r.repo.ajustarUsuario(ana.id, 'lembrar_apoio', 0);
  const beto = b.pessoa('Beto', { sobrenome: 'Silva' });
  const g = b.grupo(nome, dados);
  g.entra(ana, 'creator');
  g.entra(beto);
  g.adicionaRobo(ana, status);
  await b.passar(10 * SEGUNDO);
  return { ana, beto, g };
}

cenario('entrar em um grupo: se apresenta, testa e conta para quem adicionou', async (b) => {
  const { ana, g } = await grupoPronto(b);
  assert.equal(noGrupo(b, g).length, 1, 'a mensagem de teste foi apagada');
  assert.match(noGrupo(b, g)[0], /Ana/);
  tem(ana.textos(), /✅ Família: estou guardando as mensagens novas deste grupo/);
  ana.escreve('/grupos');
  await b.passar(2 * SEGUNDO);
  assert.ok(ana.botao('Família'));
});

cenario('mensagem apagada no grupo: só o responsável recebe', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  b.esvaziar(ana);
  const m = g.escreve(beto, 'falei demais');
  g.escreve(beto, 'esta fica');
  await b.passar(5 * SEGUNDO);
  g.apaga(m);
  await b.passar(2 * MINUTO);
  assert.equal(ana.tela().length, 1);
  assert.match(ana.ultima().text, /Família[\s\S]*falei demais/);
  assert.match(ana.ultima().text, /Beto Silva/);
  assert.equal(noGrupo(b, g).length, 1, 'nada é escrito no grupo');
  assert.equal(beto.tela().length, 0);
});

cenario('apagou várias de uma vez: um aviso só', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  const lista = [];
  for (let i = 0; i < 9; i += 1) {
    lista.push(g.escreve(beto, `linha ${i}`));
    await b.passar(2 * SEGUNDO);
  }
  await b.passar(20 * MINUTO);
  b.esvaziar(ana);
  g.apaga(...lista.slice(2, 7));
  await b.passar(40 * MINUTO);
  assert.equal(ana.tela().length, 1);
  assert.match(ana.ultima().text, /5 mensagens apagadas[\s\S]*linha 2[\s\S]*linha 6/);
});

cenario('sem nenhuma outra mensagem para comparar, espera até ter certeza', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  b.esvaziar(ana);
  // Um administrador apagou a apresentação do robô, e só há uma mensagem no grupo.
  b.tg.daConversa(g.id).get(1).apagada = true;
  g.apaga(g.escreve(beto, 'sozinha'));
  await b.passar(5 * MINUTO);
  assert.equal(ana.tela().length, 0);
  g.escreve(beto, 'chegou outra');
  await b.passar(10 * MINUTO);
  assert.equal(ana.tela().length, 1);
  assert.match(ana.ultima().text, /sozinha/);
});

cenario('edição no grupo chega na hora', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  b.esvaziar(ana);
  const m = g.escreve(beto, 'as 8');
  await b.passar(SEGUNDO);
  g.edita(m, 'às 9');
  await b.passar(5 * SEGUNDO);
  assert.match(ana.ultima().text, /editada[\s\S]*as 8[\s\S]*às 9/);
});

cenario('as próprias mensagens do responsável só entram se ele pedir', async (b) => {
  const { ana, g } = await grupoPronto(b);
  b.esvaziar(ana);
  g.apaga(g.escreve(ana, 'minha'));
  await b.passar(2 * MINUTO);
  assert.equal(ana.tela().length, 0);
  b.r.repo.ajustarUsuario(ana.id, 'incluir_minhas', 1);
  g.apaga(g.escreve(ana, 'minha também'));
  await b.passar(2 * MINUTO);
  tem(ana.textos(), /minha também/);
});

cenario('nada é guardado antes de o grupo saber que o robô está ali', async (b) => {
  const ana = b.pessoa('Ana');
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  const beto = b.pessoa('Beto');
  const g = b.grupo('Família');
  g.entra(ana, 'creator');
  g.entra(beto);
  b.tg.defeitos.push({ quando: (m, p) => p.chat_id === g.id, com: 'rede', vezes: Infinity });
  g.adicionaRobo(ana);
  g.escreve(beto, 'cedo demais');
  await b.passar(10 * SEGUNDO);
  assert.equal(guardadas(b), 0);

  b.tg.defeitos.length = 0;
  await b.pular(2 * MINUTO);
  b.r.grupos.testarPendentes();
  await b.passar(5 * SEGUNDO);
  assert.equal(noGrupo(b, g).length, 1);
  g.escreve(beto, 'agora sim');
  await b.passar(SEGUNDO);
  assert.equal(guardadas(b), 1);
});

cenario('grupo em que o robô não pode escrever: sai e explica', async (b) => {
  const ana = b.pessoa('Ana');
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  b.esvaziar(ana);
  const g = b.grupo('Mudo');
  g.calado = true;
  g.entra(ana, 'creator');
  g.adicionaRobo(ana);
  await b.passar(10 * SEGUNDO);
  assert.equal(b.tg.quantas('leaveChat'), 1);
  assert.equal(ana.tela().length, 1);
  assert.match(ana.ultima().text, /Mudo/);
  assert.equal(b.r.repo.grupo(g.id), undefined);
});

cenario('sem permissão de ler: avisa; virou administrador: testa de novo', async (b) => {
  b.tg.robo.can_read_all_group_messages = false;
  await b.ligarRobo();
  const { ana, g } = await grupoPronto(b);
  assert.match(ana.ultima().text, /Família/);
  const { tradutor } = await import('../src/idiomas/motor.js');
  const t = tradutor('pt');
  assert.equal(ana.ultima().text, t.s('grupo_sem_leitura', { nome: 'Família' }));
  g.muda(b.tg.robo.id, { status: 'administrator' }, ana);
  await b.passar(10 * SEGUNDO);
  assert.equal(ana.ultima().text, t.s('grupo_pronto', { nome: 'Família' }));
  assert.equal(noGrupo(b, g).length, 1, 'não se apresenta de novo');
});

cenario('grupo em que o Telegram não deixa conferir: só edições, sem ficar perguntando', async (b) => {
  const ana = b.pessoa('Ana');
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  const beto = b.pessoa('Beto');
  const g = b.grupo('Restrito');
  g.semReacao = true;
  g.entra(ana, 'creator');
  g.entra(beto);
  g.adicionaRobo(ana);
  await b.passar(10 * SEGUNDO);
  const { tradutor } = await import('../src/idiomas/motor.js');
  assert.equal(ana.ultima().text, tradutor('pt').s('grupo_so_edicoes', { nome: 'Restrito' }));
  const antes = conferidas(b);
  b.esvaziar(ana);
  const m = g.escreve(beto, 'a');
  await b.passar(5 * MINUTO);
  assert.equal(conferidas(b), antes);
  g.edita(m, 'b');
  await b.passar(5 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
});

cenario('resposta estranha do Telegram para o grupo todo não vira alarme falso', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  await b.ligarRobo();
  b.esvaziar(ana);
  for (let i = 0; i < 12; i += 1) g.escreve(beto, `m${i}`);
  b.tg.defeitos.push({ quando: (m) => m === 'setMessageReaction', com: recusa('Bad Request: message to react not found'), vezes: Infinity });
  await b.passar(30 * MINUTO);
  assert.equal(ana.tela().length, 0);
});

cenario('o Telegram pede calma nas conferências: pausa e depois acha', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  b.esvaziar(ana);
  const m = g.escreve(beto, 'com pausa');
  g.escreve(beto, 'outra');
  g.apaga(m);
  b.tg.defeitos.push({ quando: (x) => x === 'setMessageReaction', com: recusa('Too Many Requests: retry after 90', 429, { retry_after: 90 }), vezes: 1 });
  await b.passar(70 * SEGUNDO);
  const depois = conferidas(b);
  await b.passar(60 * SEGUNDO);
  assert.equal(conferidas(b), depois, 'esperou o tempo pedido');
  await b.passar(2 * MINUTO);
  tem(ana.textos(), /com pausa/);
});

cenario('as conferências vão ficando raras e param em dois dias', async (b) => {
  const { beto, g } = await grupoPronto(b);
  const antes = conferidas(b);
  g.escreve(beto, 'antiga');
  await b.passar(70 * SEGUNDO);
  assert.equal(conferidas(b) - antes, 1);
  for (let i = 0; i < 60; i += 1) await b.pular(HORA, 2 * SEGUNDO);
  const total = conferidas(b) - antes;
  assert.ok(total >= 30 && total <= 60, `${total} conferências`);
  const fim = conferidas(b);
  await b.pular(DIA, MINUTO);
  assert.equal(conferidas(b), fim);
});

cenario('mensagem que some pelo relógio do grupo não é aviso', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  g.escreve(beto, undefined, { message_auto_delete_timer_changed: { message_auto_delete_time: 86400 }, text: undefined });
  await b.passar(SEGUNDO);
  b.esvaziar(ana);
  const m = g.escreve(beto, 'some amanhã');
  await b.passar(MINUTO);
  await b.pular(DIA, 0);
  g.apaga(m);
  await b.passar(2 * HORA / 60);
  assert.equal(ana.tela().length, 0);
  const n = g.escreve(beto, 'apagada antes do relógio');
  g.apaga(n);
  await b.passar(2 * MINUTO);
  tem(ana.textos(), /apagada antes do relógio/);
});

cenario('o responsável saiu do grupo: para de receber e o robô sai', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  g.entra(ana, 'left');
  g.escreve(ana, undefined, { left_chat_member: ana.conta, text: undefined });
  await b.passar(3 * SEGUNDO);
  assert.equal(b.tg.quantas('leaveChat'), 1);
  assert.equal(b.r.repo.grupo(g.id), undefined);
  b.esvaziar(ana);
  g.escreve(beto, 'já podemos falar');
  await b.passar(2 * MINUTO);
  assert.equal(ana.tela().length, 0);
  assert.equal(guardadas(b), 0);
});

cenario('o responsável saiu e o Telegram não contou: a conferência diária percebe', async (b) => {
  const { ana, g } = await grupoPronto(b);
  await b.r.grupos.conferirResponsaveis();
  assert.ok(b.r.repo.grupo(g.id));
  g.entra(ana, 'left');
  await b.r.grupos.conferirResponsaveis();
  await b.passar(3 * SEGUNDO);
  assert.equal(b.r.repo.grupo(g.id), undefined);
  assert.equal(b.tg.quantas('leaveChat'), 1);
});

cenario('tiraram o robô: avisa o responsável e o histórico continua', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  b.esvaziar(ana);
  g.apaga(g.escreve(beto, 'fica no histórico'));
  await b.passar(2 * MINUTO);
  g.tiraRobo(beto);
  await b.passar(3 * SEGUNDO);
  assert.match(ana.ultima().text, /Família/);
  ana.escreve('/historico');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /fica no histórico/);
  const antes = conferidas(b);
  await b.passar(10 * MINUTO);
  assert.equal(conferidas(b), antes);
});

cenario('sair do grupo pelo botão', async (b) => {
  const { ana, g } = await grupoPronto(b);
  ana.escreve('/grupos');
  await b.passar(2 * SEGUNDO);
  ana.toca('Família');
  await b.passar(2 * SEGUNDO);
  ana.toca('Sair deste grupo');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.tg.quantas('leaveChat'), 1);
  assert.equal(b.r.repo.grupo(g.id), undefined);
});

cenario('o grupo virou supergrupo: continua com o mesmo responsável e o que já estava guardado', async (b) => {
  const { ana, beto, g } = await grupoPronto(b, { tipo: 'group' });
  g.escreve(beto, 'antes de virar');
  await b.passar(3 * SEGUNDO);
  const novo = new Grupo(b.tg, { id: g.id - 5000, nome: 'Família' });
  novo.membros = new Map(g.membros);
  g.escreve(beto, undefined, { migrate_to_chat_id: novo.id, text: undefined });
  g.virou = novo.id;
  g.membros = new Map();
  novo.adicionaRobo(ana);
  novo.escreve(beto, undefined, { migrate_from_chat_id: g.id, text: undefined });
  await b.passar(10 * SEGUNDO);
  assert.equal(b.r.repo.grupo(g.id), undefined);
  assert.equal(b.r.repo.grupo(novo.id).usuario_id, ana.id);
  assert.equal(noGrupo(b, novo).length, 0, 'não se apresenta de novo');
  assert.equal(guardadas(b), 1);
  b.esvaziar(ana);
  novo.apaga(novo.escreve(beto, 'depois de virar'));
  novo.escreve(beto, 'segue');
  await b.passar(3 * MINUTO);
  assert.equal(ana.tela().length, 1);
  assert.match(ana.ultima().text, /depois de virar/);
});

cenario('outra pessoa pede para cuidar do grupo', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  const caio = b.pessoa('Caio');
  caio.escreve('/start');
  await b.passar(2 * SEGUNDO);
  g.entra(caio, 'administrator');
  b.esvaziar(caio, ana);
  g.escreve(caio, '/start@NadaSomeTesteBot');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.r.repo.grupo(g.id).usuario_id, ana.id);
  assert.match(caio.ultima().text, /Família/);

  // A responsável bloqueou o robô: um administrador pode assumir; quem não é administrador, não.
  ana.bloqueia();
  g.escreve(beto, '/start@NadaSomeTesteBot');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.r.repo.grupo(g.id).usuario_id, ana.id);
  g.escreve(caio, '/start@NadaSomeTesteBot');
  await b.passar(8 * SEGUNDO);
  assert.equal(b.r.repo.grupo(g.id).usuario_id, caio.id);
  b.esvaziar(caio);
  g.apaga(g.escreve(beto, 'para o Caio'));
  await b.passar(2 * MINUTO);
  tem(caio.textos(), /para o Caio/);
  naoTem(caio.textos(), /falei/);
});

cenario('mensagens em nome do grupo ou de um canal levam o nome certo', async (b) => {
  const { ana, g } = await grupoPronto(b);
  b.esvaziar(ana);
  const anonimo = { conta: { id: 1087968824, is_bot: true, first_name: 'Group', username: 'GroupAnonymousBot' } };
  g.apaga(g.escreve(anonimo, 'em nome do grupo', { sender_chat: g.chat }));
  await b.passar(2 * MINUTO);
  assert.match(ana.ultima().text, /em nome do grupo/);
  const robo = { conta: { id: 555, is_bot: true, first_name: 'Outro robô' } };
  g.escreve(robo, 'de robô');
  await b.passar(SEGUNDO);
  assert.equal(guardadas(b), 1, 'de outros robôs não guarda');
});

cenario('canal: o robô sai sozinho', async (b) => {
  const ana = b.pessoa('Ana');
  const c = b.grupo('Canal', { tipo: 'channel' });
  c.entra(ana, 'creator');
  c.muda(b.tg.robo.id, { status: 'administrator' }, ana);
  await b.passar(3 * SEGUNDO);
  assert.equal(b.tg.quantas('leaveChat'), 1);
  assert.equal(b.r.repo.grupo(c.id), undefined);
});

cenario('muitos grupos: todos têm vez e o ritmo é respeitado', async (b) => {
  const ana = b.pessoa('Ana');
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  b.r.repo.ajustarUsuario(ana.id, 'lembrar_apoio', 0);
  const beto = b.pessoa('Beto');
  const lista = [];
  for (let i = 0; i < 12; i += 1) {
    const g = b.grupo(`G${i}`);
    g.entra(ana, 'creator');
    g.entra(beto);
    g.adicionaRobo(ana);
    lista.push(g);
    await b.passar(3 * SEGUNDO);
  }
  await b.passar(20 * SEGUNDO);
  b.esvaziar(ana);
  // Um grupo muito movimentado não pode deixar os outros esperando.
  for (let i = 0; i < 200; i += 1) lista[0].escreve(beto, `cheio ${i}`);
  const apagadas = lista.slice(1).map((g, i) => g.escreve(beto, `apagada em G${i + 1}`));
  lista.slice(1).forEach((g, i) => g.apaga(apagadas[i]));
  await b.passar(2 * MINUTO);
  assert.equal(ana.textos().filter((x) => /apagada em G\d/.test(x)).length, 11);
});

cenario('silenciar e parar de guardar um grupo', async (b) => {
  const { ana, beto, g } = await grupoPronto(b);
  b.r.repo.ajustarConversa(ana.id, g.id, 'calada', 1);
  b.esvaziar(ana);
  g.apaga(g.escreve(beto, 'silenciada'));
  await b.passar(2 * MINUTO);
  assert.equal(ana.tela().length, 0);
  assert.equal(b.r.repo.usuario(ana.id).total_apagadas, 1);
});

cenario('apagar tudo também tira o robô dos grupos', async (b) => {
  const { ana, g } = await grupoPronto(b);
  ana.escreve('/meusdados');
  await b.passar(SEGUNDO);
  ana.tocaCodigo('dy');
  await b.passar(3 * SEGUNDO);
  assert.equal(b.tg.quantas('leaveChat'), 1);
  assert.equal(b.r.repo.grupo(g.id), undefined);
  assert.equal(b.r.repo.usuario(ana.id), undefined);
});
