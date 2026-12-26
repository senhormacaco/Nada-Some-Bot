// Ajustes, conversas, prazo de guarda, planilha e apagar tudo.
import assert from 'node:assert/strict';
import { cenario, DIA, HORA, MINUTO, naoTem, recusa, SEGUNDO, tem } from './bancada.js';

const guardadas = (b) => b.banco.q('SELECT count(*) AS n FROM mensagens').get().n;
const abrirConversa = async (b, p, nome) => {
  p.escreve('/conversas');
  await b.passar(SEGUNDO);
  p.toca(nome);
  await b.passar(2 * SEGUNDO);
};

cenario('silenciar uma conversa: guarda, mas não avisa', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const caio = b.pessoa('Caio');
  ana.recebe(beto, 'oi');
  ana.recebe(caio, 'oi');
  await abrirConversa(b, ana, 'Beto');
  assert.match(ana.ultima().text, /Beto[\s\S]*1 mensagem guardada/);
  ana.toca('✅ Receber avisos');
  await b.passar(2 * SEGUNDO);
  assert.ok(ana.botao('Receber avisos').b.text.startsWith('⬜') || !ana.botao('✅ Receber avisos'));
  b.esvaziar(ana);
  ana.apaga(ana.recebe(beto, 'silenciada'));
  ana.apaga(ana.recebe(caio, 'com aviso'));
  await b.passar(6 * SEGUNDO);
  naoTem(ana.textos(), /silenciada/);
  tem(ana.textos(), /com aviso/);
  ana.escreve('/historico');
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /silenciada/);
});

cenario('deixar de guardar uma conversa', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, 'esta foi guardada');
  await abrirConversa(b, ana, 'Beto');
  ana.toca('Guardar esta conversa');
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /Não guardo mensagens novas daqui/);
  b.esvaziar(ana);
  ana.apaga(ana.recebe(beto, 'esta não'));
  await b.passar(6 * SEGUNDO);
  assert.deepEqual(ana.textos(), []);
  assert.equal(guardadas(b), 1);
});

cenario('guardar só as conversas escolhidas', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const caio = b.pessoa('Caio');
  ana.recebe(beto, 'oi');
  ana.recebe(caio, 'oi');
  ana.escreve('/ajustes');
  await b.passar(SEGUNDO);
  const toque = ana.toca('Guardar só as conversas 📌');
  await b.passar(2 * SEGUNDO);
  assert.match(toque.texto, /só guardo as conversas que você marcar/);
  await abrirConversa(b, ana, 'Beto');
  ana.toca('Guardar esta conversa');
  await b.passar(2 * SEGUNDO);
  ana.escreve('/start');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /só as conversas marcadas com 📌/);
  b.esvaziar(ana);
  ana.apaga(ana.recebe(beto, 'do Beto'));
  ana.apaga(ana.recebe(caio, 'do Caio'));
  await b.passar(6 * SEGUNDO);
  tem(ana.textos(), /do Beto/);
  naoTem(ana.textos(), /do Caio/);
});

cenario('modo sem conteúdo: avisa sem guardar o texto', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, 'guardada antes');
  ana.escreve('/ajustes');
  await b.passar(SEGUNDO);
  ana.toca('Guardar por');
  await b.passar(2 * SEGUNDO);
  ana.toca('sem conteúdo');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /Mudar para sem conteúdo\?[\s\S]*1 mensagem já guardada será apagada/);
  assert.equal(guardadas(b), 1, 'nada muda antes de confirmar');
  ana.toca('Sim, mudar');
  await b.passar(2 * SEGUNDO);
  assert.equal(guardadas(b), 0);
  b.esvaziar(ana);

  const m = ana.recebe(beto, 'segredo que não fica');
  const e = ana.recebe(beto, 'outro segredo');
  ana.edita(e, 'outro segredo mudado');
  ana.apaga(m);
  await b.passar(10 * SEGUNDO);
  assert.equal(ana.tela().length, 2);
  tem(ana.textos(), /mensagem apagada[\s\S]*conteúdo não guardado/);
  tem(ana.textos(), /mensagem editada[\s\S]*conteúdo não guardado/);
  naoTem(ana.textos(), /segredo/);
});

cenario('diminuir o prazo apaga as antigas; aumentar vale para as que ficaram', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, 'de dez dias');
  await b.pular(10 * DIA);
  ana.recebe(beto, 'de hoje');
  ana.escreve('/ajustes');
  await b.passar(SEGUNDO);
  ana.toca('Guardar por');
  await b.passar(SEGUNDO);
  ana.toca('7 dias');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /1 mensagem já guardada será apagada/);
  ana.toca('Sim, mudar');
  await b.passar(2 * SEGUNDO);
  assert.equal(guardadas(b), 1);

  ana.toca('Guardar por');
  await b.passar(SEGUNDO);
  ana.toca('90 dias');
  await b.passar(2 * SEGUNDO);
  await b.pular(60 * DIA);
  await b.r.limpeza.limpar();
  assert.equal(guardadas(b), 1);
  await b.pular(40 * DIA);
  await b.r.limpeza.limpar();
  assert.equal(guardadas(b), 0);
});

cenario('passado o prazo a mensagem some do banco; conversa sem prazo fica', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const caio = b.pessoa('Caio');
  ana.recebe(beto, 'vence');
  ana.recebe(caio, 'fica para sempre');
  await abrirConversa(b, ana, 'Caio');
  ana.toca('Guardar sem prazo');
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /não vencem/);
  await b.pular(31 * DIA);
  await b.r.limpeza.limpar();
  assert.equal(guardadas(b), 1);
  await b.pular(500 * DIA);
  await b.r.limpeza.limpar();
  assert.equal(guardadas(b), 1);
});

cenario('apagar o que foi guardado de uma conversa pede confirmação', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const caio = b.pessoa('Caio');
  for (let i = 0; i < 5; i += 1) ana.recebe(beto, `b${i}`);
  ana.recebe(caio, 'do Caio');
  await abrirConversa(b, ana, 'Beto');
  ana.toca('Apagar o que guardei');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /Apagar tudo de Beto\?[\s\S]*5 mensagens guardadas somem/);
  assert.equal(guardadas(b), 6);
  ana.toca('Sim, apagar');
  await b.passar(2 * SEGUNDO);
  assert.equal(guardadas(b), 1);
});

cenario('planilha de uma conversa: abre em qualquer programa e não executa fórmula', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, '=HYPERLINK("http://golpe.com";"clique")');
  ana.recebe(beto, 'com "aspas"; ponto e vírgula\ne duas linhas');
  const e = ana.recebe(beto, 'antes');
  await b.passar(SEGUNDO);
  ana.edita(e, 'depois');
  await abrirConversa(b, ana, 'Beto');
  b.esvaziar(ana);
  const toque = ana.tocaCodigo(`ce:${beto.id}`, { message_id: 1, date: 0, chat: ana.chat });
  await b.passar(5 * SEGUNDO);
  assert.match(toque.texto, /Preparando a planilha/);
  const m = ana.tela().find((x) => x.document);
  assert.match(m.document.file_name, /\.csv$/);
  const texto = m.dados.toString('utf8');
  assert.ok(texto.startsWith('\uFEFF'), 'para os acentos abrirem certo');
  assert.ok(!/(^|;)"?[=+\-@]/m.test(texto.replace(/^\uFEFF/, '')), 'nenhuma célula começa como fórmula');
  assert.match(texto, /"com ""aspas""; ponto e vírgula\r?\ne duas linhas"/);
  assert.match(texto, /antes/);
  assert.match(texto, /depois/);
});

cenario('baixar a cópia de tudo traz ficha e mensagens', async (b) => {
  const ana = await b.ligada('Ana', { usuario: 'aninha' });
  const beto = b.pessoa('Beto');
  ana.recebe(beto, 'mensagem guardada do Beto');
  ana.escreve('/meusdados');
  await b.passar(SEGUNDO);
  ana.toca('Baixar minha cópia');
  await b.passar(6 * SEGUNDO);
  const arquivos = ana.tela().filter((x) => x.document);
  assert.equal(arquivos.length, 2);
  const tudo = arquivos.map((x) => x.dados.toString('utf8')).join('\n');
  assert.match(tudo, /mensagem guardada do Beto/);
  assert.match(tudo, /aninha/);
});

cenario('apagar tudo e parar; depois voltar a guardar', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'some tudo');
  ana.escreve('/meusdados');
  await b.passar(SEGUNDO);
  ana.toca('Apagar tudo e parar');
  await b.passar(SEGUNDO);
  assert.equal(guardadas(b), 1);
  ana.toca('Sim, apagar tudo');
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /Apaguei tudo/);
  for (const tabela of ['mensagens', 'versoes', 'conversas', 'exclusoes', 'edicoes']) {
    assert.equal(b.banco.q(`SELECT count(*) AS n FROM ${tabela}`).get().n, 0, tabela);
  }
  b.esvaziar(ana);
  ana.recebe(beto, 'não é para guardar');
  ana.apaga(m);
  await b.passar(6 * SEGUNDO);
  assert.equal(guardadas(b), 0);
  assert.deepEqual(ana.textos(), []);

  ana.escreve('/start');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /parado/);
  ana.toca('Voltar a guardar');
  await b.passar(2 * SEGUNDO);
  b.esvaziar(ana);
  ana.apaga(ana.recebe(beto, 'voltou'));
  await b.passar(6 * SEGUNDO);
  tem(ana.textos(), /voltou/);
});

cenario('trocar o idioma muda telas e avisos', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.escreve('/idioma');
  await b.passar(SEGUNDO);
  ana.toca('English');
  await b.passar(2 * SEGUNDO);
  assert.equal(b.r.repo.usuario(ana.id).idioma, 'en');
  b.esvaziar(ana);
  ana.apaga(ana.recebe(beto, 'hello'));
  await b.passar(6 * SEGUNDO);
  const { tradutor } = await import('../src/idiomas/motor.js');
  assert.ok(ana.ultima().text.startsWith(tradutor('en').s('ap_uma', { nome: 'Beto' })));
});

cenario('quem usa o Telegram em outro idioma já começa nele', async (b) => {
  const casos = [['pt-br', 'pt'], ['es-mx', 'es'], ['ru', 'ru'], ['en-gb', 'en'], ['de', 'en'], [null, 'en']];
  for (const [idioma, esperado] of casos) {
    const p = b.pessoa('Alguém', { idioma });
    p.escreve('/start');
    await b.passar(2 * SEGUNDO);
    assert.equal(b.r.repo.usuario(p.id).idioma, esperado, idioma);
  }
});

cenario('desligou e sumiu: os dados somem em até 30 dias', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, 'x');
  await abrirConversa(b, ana, 'Beto');
  ana.toca('Guardar sem prazo');
  await b.passar(2 * SEGUNDO);
  ana.desliga();
  await b.passar(2 * SEGUNDO);
  await b.pular(28 * DIA);
  await b.r.limpeza.limpar();
  assert.equal(guardadas(b), 1);
  await b.pular(DIA + HORA);
  await b.r.limpeza.limpar();
  assert.equal(guardadas(b), 0, 'nem as sem prazo ficam');
});

cenario('bloqueou o robô: para tudo e apaga em até 30 dias', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'x');
  await b.passar(SEGUNDO);
  ana.bloqueia();
  ana.apaga(m);
  ana.recebe(beto, 'não guarda');
  await b.passar(6 * SEGUNDO);
  assert.equal(guardadas(b), 1);
  assert.equal(b.tg.chamadas.filter((c) => c.p.chat_id === ana.id && c.em > b.relogio.agora - 7000).length, 0, 'não tenta escrever');
  await b.pular(31 * DIA);
  await b.r.limpeza.limpar();
  assert.equal(b.r.repo.usuario(ana.id), undefined);
  assert.equal(guardadas(b), 0);
});

cenario('ajustes: todos ligam e desligam', async (b) => {
  const ana = await b.ligada('Ana');
  ana.escreve('/ajustes');
  await b.passar(SEGUNDO);
  const nomes = ['Avisar apagadas', 'Avisar editadas', 'Incluir as minhas', 'Avisos com som', 'Guardar só as conversas', 'Lembrar às vezes'];
  for (const nome of nomes) {
    const antes = ana.botao(nome).b.text;
    ana.toca(nome);
    await b.passar(2 * SEGUNDO);
    assert.notEqual(ana.botao(nome).b.text, antes, nome);
    ana.toca(nome);
    await b.passar(2 * SEGUNDO);
    assert.equal(ana.botao(nome).b.text, antes, nome);
  }
  assert.equal(ana.tela().length, 1);
});

cenario('todos os comandos do menu respondem, nos quatro idiomas', async (b) => {
  const { COMANDOS, FORA_DO_MENU } = await import('../src/regras/comandos.js');
  for (const idioma of ['pt-br', 'en', 'es', 'ru']) {
    const p = await b.ligada('Ana', { idioma });
    const base = idioma.slice(0, 2);
    for (const c of [...COMANDOS, ...FORA_DO_MENU]) {
      if (c.acao === 'dono') continue;
      b.esvaziar(p);
      p.escreve(`/${c.nomes[base]}`);
      await b.passar(6 * SEGUNDO);
      assert.equal(p.tela().length, 1, `/${c.nomes[base]} em ${base}`);
    }
  }
});

cenario('tela atual antiga demais para trocar: manda uma nova', async (b) => {
  const ana = await b.ligada('Ana');
  b.tg.defeitos.push({ quando: (m) => m === 'editMessageText', com: recusa("Bad Request: message can't be edited"), vezes: 1 });
  ana.escreve('/ajustes');
  await b.passar(SEGUNDO);
  ana.toca('Guardar por');
  await b.passar(3 * SEGUNDO);
  assert.equal(ana.tela().length, 2);
  assert.match(ana.ultima().text, /Por quanto tempo guardar/);
  ana.tocaCodigo('n', ana.tela()[0], { antiga: true });
  await b.passar(3 * SEGUNDO);
  assert.match(ana.ultima().text, /Seus números/);
});

cenario('números: totais e onde mais apagaram', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  for (let i = 0; i < 4; i += 1) {
    ana.apaga(ana.recebe(beto, `n${i}`));
    await b.passar(MINUTO / 4);
  }
  ana.escreve('/numeros');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /4 apagadas recuperadas/);
  assert.match(ana.ultima().text, /Onde mais apagaram ou editaram[\s\S]*Beto/);
  assert.match(ana.ultima().text, /25\/12\/2026/);
});
