// Conversas particulares: ligar, apagar, editar e o que aparece para a pessoa.
import assert from 'node:assert/strict';
import { cenario, DIA, HORA, MINUTO, naoTem, recusa, SEGUNDO, tem } from './bancada.js';

const TODOS_OS_ARQUIVOS = [
  ['photo', 'Foto'], ['video', 'Vídeo'], ['animation', 'GIF'], ['audio', 'Música'], ['document', 'Arquivo'],
  ['voice', 'Áudio'], ['video_note', 'Vídeo redondo'], ['sticker', 'Figurinha'], ['live_photo', 'Foto animada'],
];
/** O conteúdo de uma mensagem com arquivo, como o Telegram manda. */
function comArquivo(b, tipo, extra = {}) {
  const objeto = b.tg.arquivo(tipo);
  const m = { [tipo]: tipo === 'photo' ? [objeto] : objeto, ...extra };
  if (tipo === 'animation') m.document = b.tg.arquivo('document');
  if (tipo === 'live_photo') m.photo = [b.tg.arquivo('photo')];
  return m;
}
const campoMostrado = (m) => TODOS_OS_ARQUIVOS.map(([t]) => t).find((t) => m[t]);

cenario('começa, liga e avisa que uma mensagem foi apagada', async (b) => {
  const ana = b.pessoa('Ana');
  const beto = b.pessoa('Beto', { sobrenome: 'Lima' });
  ana.escreve('/start');
  await b.passar(SEGUNDO);
  tem(ana.textos(), /Aviso você quando alguém apaga ou edita/);
  assert.ok(ana.botao('Ligar à minha conta'));

  ana.liga();
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /Tudo pronto, Ana!/);
  b.esvaziar(ana);

  const m = ana.recebe(beto, 'a senha do wifi é batata123');
  await b.passar(10 * SEGUNDO);
  assert.deepEqual(ana.textos(), [], 'só avisa quando algo some');

  ana.apaga(m);
  await b.passar(5 * SEGUNDO);
  const aviso = ana.ultima();
  assert.match(aviso.text, /Beto Lima · mensagem apagada/);
  assert.match(aviso.text, /a senha do wifi é batata123/);
  assert.ok(aviso.entities.some((e) => e.type === 'date_time'), 'o horário aparece no relógio de quem lê');
  naoTem(ana.textos(), /Beto Lima apagou/);
  assert.equal(ana.tela().length, 1);
});

cenario('mostra o passo a passo de ligar, com o nome do robô para copiar', async (b) => {
  const ana = b.pessoa('Ana');
  ana.escreve('/start');
  await b.passar(SEGUNDO);
  ana.toca('Ligar à minha conta');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /Automação de Chats/);
  const botoes = ana.ultima().reply_markup.inline_keyboard.flat();
  assert.ok(botoes.some((x) => x.copy_text?.text === '@NadaSomeTesteBot'), 'botão de copiar o nome');
  assert.ok(botoes.some((x) => x.url === 'tg://settings/edit_profile'), 'botão que abre os ajustes');

  const toque = ana.toca('Já liguei');
  await b.passar(SEGUNDO);
  assert.match(toque.texto, /Ainda não recebi a ligação/);
  ana.liga();
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /Tudo pronto, Ana!/);
});

cenario('sem o botão que abre os ajustes, a tela de ligar ainda aparece', async (b) => {
  b.tg.defeitos.push({
    quando: (m, p) => JSON.stringify(p.reply_markup ?? {}).includes('tg://settings'),
    com: recusa('Bad Request: BUTTON_URL_INVALID'),
  });
  const ana = b.pessoa('Ana');
  ana.escreve('/ligar');
  await b.passar(3 * SEGUNDO);
  assert.match(ana.ultima().text, /Automação de Chats/);
  assert.ok(!JSON.stringify(ana.ultima().reply_markup).includes('tg://settings'));
});

cenario('uma conversa inteira apagada vira um aviso só, em ordem', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const mensagens = [];
  for (let i = 1; i <= 30; i += 1) {
    mensagens.push(ana.recebe(beto, `mensagem número ${i}.`));
    await b.passar(500);
  }
  ana.apaga(...mensagens.slice(0, 20));
  await b.passar(1000);
  ana.apaga(...mensagens.slice(20));
  await b.passar(8 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
  const { text } = ana.ultima();
  assert.match(text, /Beto · 30 mensagens apagadas/);
  const lugares = Array.from({ length: 30 }, (_, i) => text.indexOf(`mensagem número ${i + 1}.`));
  assert.ok(lugares.every((x, i) => x > 0 && (i === 0 || x > lugares[i - 1])), 'na ordem em que foram escritas');
});

cenario('várias apagadas: mostra um horário só quando foram no mesmo minuto', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.apaga(ana.recebe(beto, 'uma'), ana.recebe(beto, 'duas'));
  await b.passar(8 * SEGUNDO);
  assert.match(ana.ultima().text, /^🗑 Beto · 2 mensagens apagadas\n🕒 \d\d:\d\d\n/);
  const cedo = ana.recebe(beto, 'cedo');
  await b.passar(3 * MINUTO);
  ana.apaga(cedo, ana.recebe(beto, 'tarde'));
  await b.passar(8 * SEGUNDO);
  assert.match(ana.ultima().text, /^🗑 Beto · 2 mensagens apagadas\n🕒 De \d\d:\d\d até \d\d:\d\d\n/);
});

cenario('conversa enorme apagada vira arquivo de texto', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const mensagens = [];
  for (let i = 1; i <= 100; i += 1) mensagens.push(ana.recebe(beto, `${i}: ${'palavras e mais palavras 😀 '.repeat(5)}`));
  await b.passar(SEGUNDO);
  ana.apaga(...mensagens);
  await b.passar(8 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
  const m = ana.ultima();
  assert.match(m.caption, /Beto · 100 mensagens apagadas/);
  assert.equal(m.document.file_name, 'mensagens-apagadas.txt');
  const texto = m.dados.toString('utf8');
  for (let i = 1; i <= 100; i += 1) assert.ok(texto.includes(`: ${i}: palavras`), `faltou a mensagem ${i}`);
});

cenario('mensagem de 4096 letras aparece inteira', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const longo = Array.from({ length: 700 }, (_, i) => `p${i}😀`).join(' ').slice(0, 4096).replace(/[\uD800-\uDBFF]$/, '');
  ana.apaga(ana.recebe(beto, longo));
  await b.passar(8 * SEGUNDO);
  const junto = ana.textos().join('');
  for (const pedaco of longo.split(' ')) assert.ok(junto.includes(pedaco), `sumiu ${pedaco}`);
  assert.equal(ana.tela().filter((m) => !m.silenciosa).length, 1, 'só a primeira parte toca som');
  assert.ok(ana.ultima().reply_markup, 'os botões ficam no fim');
});

for (const [tipo, nome] of TODOS_OS_ARQUIVOS) {
  cenario(`devolve ${nome.toLowerCase()} apagado`, async (b) => {
    const ana = await b.ligada('Ana');
    const beto = b.pessoa('Beto');
    const semLegenda = ['video_note', 'sticker'].includes(tipo);
    const m = ana.recebe(beto, comArquivo(b, tipo, semLegenda ? {} : { caption: 'olha isso' }));
    ana.apaga(m);
    await b.passar(6 * SEGUNDO);
    const midia = ana.tela().find((x) => campoMostrado(x) === tipo);
    assert.ok(midia, `devia ter reenviado; veio: ${ana.textos()}`);
    tem(ana.textos(), /Beto · mensagem apagada/);
    if (semLegenda) {
      assert.equal(ana.tela().length, 2);
      assert.equal(midia.resposta, ana.tela()[0].message_id, 'o arquivo responde ao aviso');
    } else {
      assert.equal(ana.tela().length, 1);
      assert.match(midia.caption, /olha isso/);
    }
  });

  cenario(`se o Telegram não deixar reenviar ${nome.toLowerCase()}, avisa com texto`, async (b) => {
    const ana = await b.ligada('Ana');
    const beto = b.pessoa('Beto');
    const m = ana.recebe(beto, comArquivo(b, tipo));
    for (const a of b.tg.arquivos.values()) a.venceu = true;
    ana.apaga(m);
    await b.passar(8 * SEGUNDO);
    tem(ana.textos(), /Beto · mensagem apagada/);
    tem(ana.textos(), new RegExp(`não deixou reenviar: .*${nome}`));
  });
}

cenario('áudio com os áudios de robôs bloqueados: explica como liberar', async (b) => {
  const ana = await b.ligada('Ana');
  ana.semVoz = true;
  const beto = b.pessoa('Beto');
  ana.apaga(ana.recebe(beto, comArquivo(b, 'voice')));
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /Mensagens de Voz.*@NadaSomeTesteBot/s);
});

cenario('mensagens sem arquivo: contato, lugar, enquete, dado, lista e localização', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const opcao = (text) => ({ persistent_id: text, text, voter_count: 0 });
  const enquete = {
    id: '1', question: 'Pizza ou sushi?', options: [opcao('Pizza'), opcao('Sushi')], total_voter_count: 0, is_closed: false,
    is_anonymous: true, type: 'regular', allows_multiple_answers: false, allows_revoting: false, members_only: false,
  };
  const casos = [
    [{ poll: enquete }, /Enquete: Pizza ou sushi\?/, /• Sushi/],
    [{ contact: { phone_number: '+5511999999999', first_name: 'Carla', last_name: 'Dias' } }, /Contato: Carla Dias/, /5511999999999/],
    [{ location: { latitude: -23.55, longitude: -46.63 } }, /Localização/, /-23\.55, -46\.63/],
    [
      { venue: { location: { latitude: -23.5, longitude: -46.6 }, title: 'Padaria', address: 'Rua A, 1' }, location: { latitude: -23.5, longitude: -46.6 } },
      /Lugar: Padaria/, /Rua A, 1/,
    ],
    [{ dice: { emoji: '🎯', value: 6 } }, /🎯 6/],
    [{ checklist: { title: 'Feira', tasks: [{ id: 1, text: 'banana' }, { id: 2, text: 'uva' }] } }, /Feira/, /banana/, /uva/],
  ];
  for (const [conteudo, ...regras] of casos) {
    const m = ana.recebe(beto, conteudo);
    await b.passar(2 * SEGUNDO);
    ana.apaga(m);
    await b.passar(8 * SEGUNDO);
    for (const regra of regras) tem(ana.textos(), regra);
    b.esvaziar(ana);
  }
  assert.equal(b.tg.quantas('sendLocation'), 1);
  assert.equal(b.tg.quantas('sendVenue'), 1);

});

cenario('álbum apagado volta como álbum; se não der, um por um', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const album = (n, id) => Array.from({ length: n }, (_, i) =>
    ana.recebe(beto, comArquivo(b, i % 2 ? 'video' : 'photo', { media_group_id: id, ...(i === 0 && { caption: 'nossa viagem' }) })));
  ana.apaga(...album(4, 'A'));
  await b.passar(10 * SEGUNDO);
  assert.match(ana.tela()[0].text, /Beto · 4 mensagens apagadas/);
  assert.equal(ana.tela().filter((m) => m.media_group_id).length, 4);
  tem(ana.textos(), /nossa viagem/);
  b.esvaziar(ana);

  const outro = album(3, 'B');
  b.tg.arquivos.get(outro[1].video.file_id).venceu = true;
  ana.apaga(...outro);
  await b.passar(12 * SEGUNDO);
  assert.equal(ana.tela().filter((m) => m.photo).length, 2, 'as que dão certo aparecem');
  tem(ana.textos(), /não deixou reenviar: .*Vídeo/);
});

cenario('muitos arquivos apagados de uma vez: pede um toque antes de mandar todos', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const mensagens = Array.from({ length: 24 }, () => ana.recebe(beto, comArquivo(b, 'photo')));
  ana.apaga(...mensagens);
  await b.passar(10 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
  assert.equal(ana.tela().filter((m) => m.photo).length, 0);
  ana.toca('Receber as 24 mídias');
  await b.passar(20 * SEGUNDO);
  assert.equal(ana.tela().filter((m) => m.photo).length, 24);
});

cenario('mensagem editada mostra antes e depois; várias edições têm versões', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'te pago 100 reais');
  await b.passar(20 * SEGUNDO);
  ana.edita(m, 'te pago 10 reais');
  await b.passar(6 * SEGUNDO);
  const aviso = ana.ultima().text;
  assert.match(aviso, /Beto · mensagem editada/);
  assert.ok(aviso.indexOf('te pago 100 reais') < aviso.indexOf('te pago 10 reais'));
  assert.ok(!ana.botao('Ver versões'));

  ana.edita(m, 'não te pago nada');
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /Antes\nte pago 10 reais/);
  assert.match(ana.ultima().text, /Agora\nnão te pago nada/);
  ana.toca('Ver versões');
  await b.passar(3 * SEGUNDO);
  for (const parte of ['Versão 1', 'te pago 100 reais', 'Versão 2', 'te pago 10 reais', 'Versão 3', 'não te pago nada']) {
    assert.ok(ana.ultima().text.includes(parte), `faltou ${parte}`);
  }
});

cenario('várias edições seguidas viram um aviso só, do primeiro texto para o último', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'um');
  await b.passar(SEGUNDO);
  ana.edita(m, 'dois');
  await b.passar(SEGUNDO);
  ana.edita(m, 'três');
  await b.passar(10 * SEGUNDO);
  assert.equal(ana.tela().length, 1);
  assert.match(ana.ultima().text, /Antes\num\n/);
  assert.match(ana.ultima().text, /Agora\ntrês/);
});

cenario('edição sem mudança visível não avisa', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'veja https://exemplo.com');
  await b.passar(SEGUNDO);
  ana.edita(m, { text: 'veja https://exemplo.com', link_preview_options: { is_disabled: true } });
  await b.passar(10 * SEGUNDO);
  assert.deepEqual(ana.textos(), []);
});

cenario('trocou a foto na edição: o aviso traz a foto antiga', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const antiga = comArquivo(b, 'photo', { caption: 'antes' });
  const m = ana.recebe(beto, antiga);
  await b.passar(SEGUNDO);
  ana.edita(m, comArquivo(b, 'photo', { caption: 'depois' }));
  await b.passar(10 * SEGUNDO);
  tem(ana.textos(), /O arquivo também mudou/);
  const foto = ana.tela().find((x) => x.photo);
  assert.equal(foto.photo[0].file_id, antiga.photo[0].file_id);
});

cenario('editou e apagou em seguida: os dois avisos saem, a edição primeiro', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'original');
  await b.passar(SEGUNDO);
  ana.edita(m, 'trocado');
  await b.passar(SEGUNDO);
  ana.apaga(m);
  await b.passar(10 * SEGUNDO);
  const textos = ana.textos();
  assert.equal(textos.length, 2);
  assert.match(textos[0], /mensagem editada/);
  assert.match(textos[1], /mensagem apagada[\s\S]*Tinha sido editada 1 vez[\s\S]*trocado/);
});

cenario('endereço escondido num link e formatação aparecem', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.apaga(ana.recebe(beto, {
    text: 'clique aqui para ganhar',
    entities: [{ type: 'text_link', offset: 7, length: 4, url: 'https://golpe.exemplo.com/x' }, { type: 'bold', offset: 0, length: 6 }],
  }));
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /🔗 aqui → https:\/\/golpe\.exemplo\.com\/x/);
  assert.ok(ana.ultima().entities.some((e) => e.type === 'bold'));
});

cenario('mensagem encaminhada diz de quem veio', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const caio = b.pessoa('Caio');
  ana.apaga(ana.recebe(beto, { text: 'fofoca', forward_origin: { type: 'user', sender_user: caio.conta, date: b.tg.segundos() } }));
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /Encaminhada de Caio/);
});

cenario('as minhas mensagens só contam se eu ligar', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.apaga(ana.manda(beto, 'escrevi sem querer'));
  await b.passar(6 * SEGUNDO);
  assert.deepEqual(ana.textos(), []);

  ana.escreve('/ajustes');
  await b.passar(SEGUNDO);
  ana.toca('Incluir as minhas');
  await b.passar(2 * SEGUNDO);
  b.esvaziar(ana);
  ana.apaga(ana.manda(beto, 'agora guarda'));
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /Sua mensagem para Beto foi apagada[\s\S]*agora guarda/);
});

cenario('nada de avisar sobre mensagens de antes da ligação', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.apaga({ message_id: 9999, chat: beto.chat });
  await b.passar(6 * SEGUNDO);
  assert.deepEqual(ana.textos(), []);
  const antiga = { message_id: 500, date: b.tg.segundos() - 86400, chat: beto.chat, from: beto.conta, text: 'velha' };
  ana.mensagens.set(500, antiga);
  ana.edita(antiga, 'primeira que vejo');
  await b.passar(6 * SEGUNDO);
  assert.deepEqual(ana.textos(), [], 'não há "antes" para mostrar');
  ana.edita(antiga, 'segunda');
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /Antes\nprimeira que vejo/);
});

cenario('códigos de acesso do Telegram e robôs nunca são guardados', async (b) => {
  const ana = await b.ligada('Ana');
  const { Pessoa } = await import('./bancada.js');
  const telegram = new Pessoa(b.tg, { id: 777000, nome: 'Telegram' });
  const robo = new Pessoa(b.tg, { id: 555, nome: 'OutroRobo', robo: true, usuario: 'outrobot' });
  const a = ana.recebe(telegram, 'Login code: 12345');
  const c = ana.recebe(robo, 'sou um robô');
  ana.apaga(a);
  ana.apaga(c);
  await b.passar(6 * SEGUNDO);
  assert.deepEqual(ana.textos(), []);
  assert.equal(b.banco.q('SELECT count(*) AS n FROM mensagens').get().n, 0);
  assert.equal(b.banco.q('SELECT count(*) AS n FROM conversas').get().n, 0);
});

cenario('conversa com relógio de apagar sozinha não enche de avisos', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, { message_auto_delete_timer_changed: { message_auto_delete_time: 86400 } });
  const some = ana.recebe(beto, 'vou sumir sozinha');
  const antes = ana.recebe(beto, 'apagada antes da hora');
  await b.passar(SEGUNDO);
  ana.apaga(antes);
  await b.passar(6 * SEGUNDO);
  assert.equal(ana.tela().length, 1, 'apagar antes do prazo conta');
  b.esvaziar(ana);
  await b.pular(DIA);
  ana.apaga(some);
  await b.passar(6 * SEGUNDO);
  assert.deepEqual(ana.textos(), []);
});

cenario('sem som: os avisos chegam em silêncio', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.escreve('/ajustes');
  await b.passar(SEGUNDO);
  ana.toca('Avisos com som');
  await b.passar(2 * SEGUNDO);
  b.esvaziar(ana);
  ana.apaga(ana.recebe(beto, 'psiu'));
  await b.passar(6 * SEGUNDO);
  assert.equal(ana.ultima().silenciosa, true);
});

cenario('desligar para de guardar; ligar de novo volta', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'antes de desligar');
  await b.passar(SEGUNDO);
  ana.desliga();
  await b.passar(2 * SEGUNDO);
  tem(ana.textos(), /Fui desligado da sua conta/);
  b.esvaziar(ana);
  ana.escreve('/start');
  await b.passar(SEGUNDO);
  assert.match(ana.ultima().text, /Não estou ligado às suas conversas/);
  ana.liga();
  await b.passar(2 * SEGUNDO);
  b.esvaziar(ana);
  ana.apaga(m);
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /antes de desligar/);
});

cenario('mensagem temporária de duas pessoas: cada uma só vê a própria', async (b) => {
  const ana = await b.ligada('Ana');
  const caio = await b.ligada('Caio');
  const beto = b.pessoa('Beto');
  const a = ana.recebe(beto, 'segredo da Ana');
  const c = caio.recebe(beto, 'segredo do Caio');
  ana.apaga(a);
  caio.apaga(c);
  await b.passar(6 * SEGUNDO);
  assert.match(ana.ultima().text, /segredo da Ana/);
  assert.match(caio.ultima().text, /segredo do Caio/);
  naoTem(ana.textos(), /Caio/);
  naoTem(caio.textos(), /segredo da Ana/);
});

cenario('histórico: filtros, páginas e abrir uma mensagem', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const caio = b.pessoa('Caio');
  for (let i = 1; i <= 13; i += 1) {
    ana.apaga(ana.recebe(i % 2 ? beto : caio, `recado ${i}`));
    await b.passar(10 * SEGUNDO);
  }
  const e = ana.recebe(beto, 'versão um');
  await b.passar(SEGUNDO);
  ana.edita(e, 'versão dois');
  ana.apaga(ana.recebe(caio, comArquivo(b, 'photo', { caption: 'foto do Caio' })));
  await b.passar(15 * SEGUNDO);
  b.esvaziar(ana);

  ana.escreve('/historico');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /Histórico · 15 mensagens/);
  assert.match(ana.ultima().text, /foto do Caio/);
  ana.toca('›');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /Página 2 de/);
  assert.equal(ana.tela().length, 1, 'troca a tela no lugar');

  ana.toca('✏️ Editadas');
  await b.passar(2 * SEGUNDO);
  assert.match(ana.ultima().text, /1 mensagem/);
  ana.toca(/^1$/);
  await b.passar(3 * SEGUNDO);
  assert.match(ana.ultima().text, /versão um[\s\S]*versão dois/);
  assert.equal(ana.tela().length, 2, 'a mensagem inteira vem separada');
});

cenario('silêncio de meses e depois uma apagada: usa data e hora', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  const m = ana.recebe(beto, 'de vinte dias atrás');
  await b.pular(20 * DIA + HORA);
  ana.apaga(m);
  await b.passar(6 * SEGUNDO);
  const datas = ana.ultima().entities.filter((x) => x.type === 'date_time').map((x) => x.date_time_format);
  assert.deepEqual(datas, ['dt', 't']);
});
