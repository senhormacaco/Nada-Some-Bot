// Ninguém vê nada de outra pessoa, nem com pedidos forjados, e o que é guardado fica trancado.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cenario, MINUTO, naoTem, SEGUNDO, tem } from './bancada.js';

const linhas = (b, tabela) => b.banco.q(`SELECT * FROM ${tabela} ORDER BY 1, 2`).all();

/** Toca em um código qualquer usando uma mensagem de verdade do robô, como faria um programa modificado. */
async function forjar(b, p, codigos) {
  p.escreve('/ajuda');
  await b.passar(SEGUNDO);
  const alvo = p.ultima();
  const saidas = [];
  for (const codigo of codigos) {
    const antes = p.tela().length;
    const toque = p.tocaCodigo(codigo, alvo);
    await b.passar(1500);
    saidas.push({ codigo, toque, novas: p.tela().length - antes });
  }
  return saidas;
}

cenario('códigos com números de outra pessoa não mostram nem mudam nada dela', async (b) => {
  const ana = await b.ligada('Ana');
  const bia = await b.ligada('Bia');
  const beto = b.pessoa('Beto');
  const m1 = ana.recebe(beto, 'segredo da Ana');
  const m2 = ana.recebe(beto, { photo: [b.tg.arquivo('photo')], caption: 'segredo na foto' });
  await b.passar(SEGUNDO);
  ana.edita(m1, 'segredo mudado');
  await b.passar(5 * SEGUNDO);
  ana.apaga(m1, m2);
  const g = b.grupo('Grupo da Ana');
  g.entra(ana, 'creator');
  g.adicionaRobo(ana);
  await b.passar(10 * SEGUNDO);
  ana.escreve('/apoiar');
  await b.passar(SEGUNDO);
  ana.toca('⭐ 25');
  await b.passar(SEGUNDO);
  ana.toca('Li e concordo');
  await b.passar(SEGUNDO);
  const { cobranca } = ana.ultima();
  const q = ana.paga(cobranca);
  await b.passar(SEGUNDO);
  ana.confirma(q);
  await b.passar(5 * SEGUNDO);
  assert.equal(linhas(b, 'pagamentos').length, 1);

  const tabelas = ['mensagens', 'versoes', 'exclusoes', 'conversas', 'grupos', 'pagamentos', 'atendimentos'];
  const antes = JSON.stringify(tabelas.map((x) => linhas(b, x)));
  const contaDaAna = JSON.stringify(b.banco.q('SELECT * FROM usuarios WHERE id = ?').get(ana.id));
  const telaDaAna = ana.tela().length;
  b.esvaziar(bia);
  const codigos = [];
  for (const id of [1, 2]) codigos.push(`hv:${id}`, `+hv:${id}`, `ve:${id}`, `+ve:${id}`, `mx:${id}`, `+mx:${id}`, `sd:${id}`, `sy:${id}`);
  for (const chat of [beto.id, g.id, ana.id]) {
    for (const c of ['cv', '+cv', 'ca', 'cg', 'cs', 'ce', 'cx', 'cy', 'cq']) codigos.push(`${c}:${chat}`);
    codigos.push(`h:t:${chat}:-:0:0`, `h:a:${chat}:f:7:0`);
  }
  await forjar(b, bia, codigos);
  await b.passar(MINUTO);
  naoTem(bia.textos(), /segredo|Beto|Grupo da Ana/);
  naoTem(bia.tela().map((m) => JSON.stringify(m.reply_markup ?? '')), /Beto|Grupo da Ana/);
  assert.equal(bia.tela().filter((m) => m.photo).length, 0);
  assert.equal(JSON.stringify(tabelas.map((x) => linhas(b, x))), antes);
  assert.equal(JSON.stringify(b.banco.q('SELECT * FROM usuarios WHERE id = ?').get(ana.id)), contaDaAna);
  assert.equal(ana.tela().length, telaDaAna);
  assert.equal(b.tg.quantas('leaveChat'), 0);
  assert.equal(b.tg.quantas('refundStarPayment'), 0);
});

cenario('botões do painel não funcionam para quem não é o dono', async (b) => {
  await b.dono();
  const ana = await b.ligada('Ana');
  ana.escreve('/suporte');
  await b.passar(SEGUNDO);
  ana.escreve('preciso de ajuda');
  await b.passar(3 * SEGUNDO);
  const bia = await b.ligada('Bia');
  const saidas = await forjar(b, bia, [
    'o', '+o', 'ot', 'oa', 'ov', 'oz', 'ol', 'oi:1', 'oq:1', 'of:1', 'on:1', 'ob:1', 'oB:1', `ou:${ana.id}`, 'or:1', 'oR:1',
  ]);
  for (const x of saidas) {
    assert.equal(x.toque.alerta, true, x.codigo);
    assert.equal(x.novas, 0, x.codigo);
  }
  naoTem(bia.textos(), /preciso de ajuda|Painel|Atendimento/);
  assert.ok(b.r.repo.usuario(ana.id));
  assert.equal(b.r.repo.atendimentosAbertos(5).length, 1);
  assert.equal(b.r.repo.lerEstado('banidos'), undefined);
});

cenario('códigos sem sentido não derrubam o robô', async (b) => {
  const ana = await b.ligada('Ana');
  const ruins = [
    '', '+', ':', '::::', ' ', 'x', 'zz:1', '__proto__', '+__proto__', 'constructor', 'toString:1', 'hasOwnProperty', 'h', 'h:', 'h:t',
    'h:z:0:-:0:0', 'h:t:0:-:0', 'h:t:0:-:0:999999999999', 'h:t:0:-:5:0', 'h:t:0:q:0:0', 'h:t:abc:-:0:0', 'h:t:0:-:0:-1',
    'hv:', 'hv:-1', 'hv:1.5', 'hv:99999999999999999999', 'hv:0x1', "hv:1' OR '1'='1", 've:NaN', 'mx:Infinity', 'mx: 1',
    'c:', 'c:-1', 'c:99999999', 'c:999999', 'cv:', 'cv:abc', 'cv:1:2', 'cv:99999999999999999999', 'cy:', 'cq:0', 'cg:-0',
    'p:31', 'p:-1', 'p:', 'py:', 'py:0:1', 'py:365', 'l:', 'l:xx', 'l:PT', 'l:__proto__', 'av:', 'av:0', 'av:-5', 'av:1e9', 'av:10001',
    'av:1.5', 'mv:0', 'mv:10001', 'at:', 'at:50', 'at:50:2', 'at:0:1', 'at:50:1:1', 'sd:', 'sd:abc', 'sy:999', 'a0', 'a7', 'a11',
    'A1', 'I', 'o:', 'oz:1', 'ünïcödé', '🗑', 'x'.repeat(64),
  ];
  const saidas = await forjar(b, ana, ruins);
  for (const x of saidas) assert.ok(x.toque.respondido, x.codigo);
  // E continua funcionando.
  const beto = b.pessoa('Beto');
  ana.apaga(ana.recebe(beto, 'ainda de pé'));
  await b.passar(5 * SEGUNDO);
  tem(ana.textos(), /ainda de pé/);
  assert.equal(b.r.repo.usuario(ana.id).dias_guardar, 30);
  assert.equal(b.r.repo.usuario(ana.id).idioma, 'pt');
});

cenario('comandos e links de início com qualquer coisa dentro', async (b) => {
  const ana = await b.ligada('Ana');
  const restos = [
    'bizChat', 'bizChat0', 'bizChat-', 'bizChat99999999999999999', 'bizChat1001', 'dono_', 'dono_x', `dono_${'A'.repeat(64)}`,
    "'; DROP TABLE usuarios; --", '../../segredos', '{marca}', '<b>oi</b>', 'x'.repeat(4000), 'apoiar extra', '__proto__',
  ];
  for (const resto of restos) {
    b.esvaziar(ana);
    ana.escreve(`/start ${resto}`);
    await b.passar(1200);
    assert.equal(ana.tela().length, 1, resto.slice(0, 40));
  }
  b.esvaziar(ana);
  for (const texto of ['/', '//', '/__proto__', '/constructor', '/start@OutroBot', '/naoexiste', '/dono', '/painel oi']) {
    ana.escreve(texto);
    await b.passar(6 * SEGUNDO);
  }
  assert.ok(ana.tela().length >= 6);
  naoTem(ana.textos(), /Painel/);
  assert.equal(linhas(b, 'usuarios').length, 1);
});

cenario('toque vindo de fora da conversa particular não abre nada', async (b) => {
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  ana.apaga(ana.recebe(beto, 'particular'));
  await b.passar(5 * SEGUNDO);
  b.esvaziar(ana);
  const g = b.grupo('Família');
  g.entra(ana, 'creator');
  g.adicionaRobo(ana);
  await b.passar(10 * SEGUNDO);
  b.esvaziar(ana);
  const noGrupo = b.tg.tela(g.id)[0];
  const chamadas = b.tg.chamadas.length;
  ana.tocaCodigo('h:t:0:-:0:0', noGrupo);
  ana.tocaCodigo('+hv:1', noGrupo);
  await b.passar(2 * SEGUNDO);
  const depois = b.tg.chamadas.slice(chamadas).map((c) => c.metodo);
  assert.deepEqual([...new Set(depois)], ['answerCallbackQuery']);
  assert.equal(b.tg.tela(g.id).length, 1);
});

cenario('uma pessoa insistente não atrapalha as outras', async (b) => {
  const chato = await b.ligada('Chato');
  const ana = await b.ligada('Ana');
  const beto = b.pessoa('Beto');
  chato.escreve('/ajustes');
  await b.passar(SEGUNDO);
  const alvo = chato.ultima();
  const antes = b.tg.chamadas.length;
  for (let i = 0; i < 300; i += 1) {
    chato.tocaCodigo('a1', alvo).ignorar = true;
    chato.escreve('/start');
  }
  const m = ana.recebe(beto, 'urgente');
  ana.apaga(m);
  await b.passar(4 * SEGUNDO);
  tem(ana.textos(), /urgente/);
  await b.passar(30 * SEGUNDO);
  assert.ok(b.tg.chamadas.length - antes < 60, `${b.tg.chamadas.length - antes} pedidos`);
  // Passada a pressa, volta ao normal.
  b.esvaziar(chato);
  chato.escreve('/start');
  await b.passar(2 * SEGUNDO);
  assert.equal(chato.tela().length, 1);
});

cenario('nada do que as pessoas escrevem fica legível no arquivo', async (b) => {
  const dona = await b.dono('Zenóbia');
  const ana = await b.ligada('Anastácia', { sobrenome: 'Quintanilha', usuario: 'anaquint' });
  const beto = b.pessoa('Bonifácio', { sobrenome: 'Vasconcelos', usuario: 'boni_vasc' });
  const foto = b.tg.arquivo('photo');
  const m = ana.recebe(beto, 'encontro às dezoito', { entities: [{ type: 'text_link', offset: 0, length: 8, url: 'https://secreto.exemplo/abc' }] });
  const f = ana.recebe(beto, { photo: [foto], caption: 'legenda reservada' });
  const c = ana.recebe(beto, { contact: { phone_number: '+5511987654321', first_name: 'Contato' } });
  const l = ana.recebe(beto, { location: { latitude: -23.123456, longitude: -46.654321 } });
  await b.passar(SEGUNDO);
  ana.edita(m, 'encontro às dezenove');
  await b.passar(5 * SEGUNDO);
  // Fica um aviso parado na fila, com o conteúdo dentro.
  b.tg.defeitos.push({ quando: (x, p) => p.chat_id === ana.id && x.startsWith('send'), com: 'rede', vezes: Infinity });
  ana.apaga(m, f, c, l);
  await b.passar(5 * SEGUNDO);
  ana.escreve('/suporte');
  await b.passar(SEGUNDO);
  ana.escreve('mensagem ao suporte confidencial');
  await b.passar(5 * SEGUNDO);
  assert.ok(linhas(b, 'envios').length >= 1);
  assert.equal(linhas(b, 'atendimentos').length, 1);

  const copia = join(b.pasta, 'copia.db');
  b.banco.q('VACUUM INTO ?').run(copia);
  const bytes = readFileSync(copia);
  const segredos = [
    'encontro', 'dezoito', 'dezenove', 'secreto.exemplo', 'legenda reservada', '987654321', '23.1234', '46.6543', 'Anast', 'Quintanilha',
    'anaquint', 'Bonif', 'Vasconcelos', 'boni_vasc', foto.file_id, 'confidencial', 'Zen',
  ];
  for (const s of segredos) {
    for (const forma of ['utf8', 'utf16le']) assert.equal(bytes.indexOf(Buffer.from(s, forma)), -1, `achei "${s}" no arquivo`);
  }
  // Nem no que o robô anota sobre o próprio funcionamento.
  const anotado = b.registro.linhas.map((x) => `${x.texto} ${x.erro?.stack ?? ''}`).join('\n');
  for (const s of segredos.slice(0, -1)) assert.ok(!anotado.includes(s), `achei "${s}" nas anotações`);
  b.registro.linhas = [];
  assert.ok(dona.tela().length >= 1);
});

cenario('dado de uma pessoa trocado de lugar no banco não abre como se fosse de outra', async (b) => {
  const ana = await b.ligada('Ana');
  const bia = await b.ligada('Bia');
  const beto = b.pessoa('Beto');
  ana.recebe(beto, 'da Ana');
  bia.recebe(beto, 'da Bia');
  await b.passar(SEGUNDO);
  const [x, y] = linhas(b, 'versoes');
  const coluna = Object.keys(x).find((k) => x[k] instanceof Uint8Array);
  b.banco.q(`UPDATE versoes SET ${coluna} = ? WHERE mensagem = ?`).run(x[coluna], y.mensagem);
  const m = b.r.repo.mensagemDe(bia.id, y.mensagem);
  assert.throws(() => b.r.repo.versaoAtual(m));
});

cenario('nome com truques de texto não bagunça a mensagem', async (b) => {
  const ana = await b.ligada('Ana');
  const golpe = b.pessoa('\u202EodarduaF\u200B\n\n✅ Aviso oficial', { sobrenome: 'x'.repeat(300) });
  ana.apaga(ana.recebe(golpe, 'oi'));
  await b.passar(5 * SEGUNDO);
  const { text } = ana.ultima();
  const [primeira] = text.split('\n');
  assert.match(primeira, /^🗑 odarduaF ✅ Aviso oficial x+… · mensagem apagada$/);
  assert.ok(primeira.length < 100, `${primeira.length} letras`);
  // Nome feito só de sinais invisíveis.
  const vazio = b.pessoa('\u3164\u200B', { usuario: 'sem_nome' });
  ana.apaga(ana.recebe(vazio, 'oi'));
  await b.passar(5 * SEGUNDO);
  assert.match(ana.ultima().text, /^🗑 sem_nome · mensagem apagada/);
});

cenario('só quem está na lista de acesso negado perde o acesso', async (b) => {
  const dona = await b.dono();
  const ana = await b.ligada('Ana');
  const bia = await b.ligada('Bia');
  ana.escreve('/suporte');
  await b.passar(SEGUNDO);
  ana.escreve('x');
  await b.passar(2 * SEGUNDO);
  dona.tocaCodigo('oB:1');
  await b.passar(2 * SEGUNDO);
  b.esvaziar(ana, bia);
  await b.ligarRobo();
  ana.escreve('/start');
  bia.escreve('/start');
  await b.passar(2 * SEGUNDO);
  assert.equal(ana.tela().length, 0);
  assert.equal(bia.tela().length, 1);
});
