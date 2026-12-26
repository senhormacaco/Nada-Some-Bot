// O robô inteiro em processos de verdade, com vigia, banco em disco e um Telegram de mentira pela rede deste computador.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { Pessoa, pastaProvisoria, SEGUNDO, tem } from './bancada.js';
import { abrirServidor, TelegramFalso } from './telegram-falso.js';

const TOKEN = `7700112233:${'AbCdEfGh_-'.repeat(4).slice(0, 35)}`;
const programa = (nome) => fileURLToPath(new URL(`../src/${nome}`, import.meta.url));

/** Espera algo acontecer de verdade, conferindo várias vezes por segundo. */
async function ate(aconteceu, oQue, prazo = 30 * SEGUNDO) {
  for (const limite = Date.now() + prazo; Date.now() < limite; await esperar(50)) {
    const x = await aconteceu();
    if (x) return x;
  }
  throw new Error(`não aconteceu a tempo: ${oQue()}`);
}

async function preparar(t, { token = TOKEN } = {}) {
  const { pasta, apagar } = pastaProvisoria();
  const tg = new TelegramFalso({ agora: Date.now });
  const servidor = await abrirServidor(tg, TOKEN);
  mkdirSync(join(pasta, 'segredos'));
  if (token) writeFileSync(join(pasta, 'segredos', 'token.txt'), `\uFEFF${token}\r\n`);
  writeFileSync(join(pasta, 'config.json'), JSON.stringify({ servidor: servidor.endereco }));

  const abertos = [];
  const abrir = (...argumentos) => {
    const processo = spawn(process.execPath, argumentos, { windowsHide: true });
    const x = { processo, texto: '' };
    for (const saida of [processo.stdout, processo.stderr]) {
      saida.setEncoding('utf8').on('data', (parte) => {
        x.texto += parte;
      });
    }
    x.fim = once(processo, 'close').then(([codigo]) => codigo);
    abertos.push(x);
    return x;
  };
  const casa = { pasta, tg, abrir };
  casa.vigia = (comando) => abrir(programa('vigia.js'), comando, pasta);
  casa.diz = async (comando) => {
    const x = casa.vigia(comando);
    assert.equal(await x.fim, 0, x.texto);
    return x.texto;
  };
  casa.processoDoRobo = async () => Number(/processo (\d+)/.exec(await casa.diz('estado'))[1]);
  casa.ligar = async () => {
    const v = casa.vigia('ligar');
    await ate(() => v.texto.includes('No ar como'), () => v.texto);
    return v;
  };
  casa.diario = () => {
    const registros = join(pasta, 'registros');
    return existsSync(registros) ? readdirSync(registros).map((n) => readFileSync(join(registros, n), 'utf8')).join('') : '';
  };
  casa.pessoa = (id, nome) => new Pessoa(tg, { id, nome });
  casa.ligada = async (id, nome) => {
    const p = casa.pessoa(id, nome);
    p.escreve('/start');
    p.liga();
    await ate(() => p.textos().some((x) => /ligad|pronto/i.test(x)), () => p.textos().join('\n---\n'));
    return p;
  };
  t.after(async () => {
    await casa.vigia('parar').fim;
    for (const x of abertos) if (x.processo.exitCode === null) x.processo.kill('SIGKILL');
    await Promise.all(abertos.map((x) => x.fim));
    await servidor.fechar();
    apagar();
  });
  return casa;
}

const avisosDe = (p, texto) => p.textos().filter((x) => x.includes(texto)).length;

const existe = (processo) => {
  try {
    return process.kill(processo, 0);
  } catch {
    return false;
  }
};

/** Só a conta que ligou o robô, os administradores e o próprio sistema podem abrir. */
function conferirTranca(caminho) {
  if (process.platform !== 'win32') {
    assert.equal(statSync(caminho).mode & 0o077, 0, caminho);
    return;
  }
  const contas = execFileSync('icacls.exe', [caminho], { encoding: 'latin1' }).split('\n').filter((x) => x.includes(':('));
  assert.equal(contas.length, 3, contas.join('\n'));
  assert.equal(contas.filter((x) => x.toLowerCase().includes(`\\${userInfo().username.toLowerCase()}:`)).length, 1, contas.join('\n'));
}

// Cada teste tem sua pasta, seu Telegram e seus processos, então vários rodam ao mesmo tempo.
describe('o robô inteiro', { concurrency: 3 }, () => {
  test('liga, trabalha, mostra como está, recusa uma segunda cópia e desliga em ordem', async (t) => {
    const casa = await preparar(t);
    assert.match(await casa.diz('estado'), /^Desligado\./);
    const principal = await casa.ligar();
    for (const nome of ['segredos', 'dados', 'segredos/token.txt', 'dados/nada-some.db']) conferirTranca(join(casa.pasta, nome));
    const ana = await casa.ligada(501, 'Ana');
    const beto = casa.pessoa(502, 'Beto');
    ana.apaga(ana.recebe(beto, 'segredo do Beto'));
    await ate(() => avisosDe(ana, 'segredo do Beto'), () => ana.textos().join('\n---\n'));

    const estado = await casa.diz('estado');
    assert.match(estado, new RegExp(`^Ligado: @${casa.tg.robo.username} no ar desde`));
    const codigo = /\?start=(dono_[\w-]+)/.exec(estado)?.[1];
    assert.ok(codigo, estado);
    const dona = casa.pessoa(503, 'Dona');
    dona.escreve(`/start ${codigo}`);
    await ate(() => dona.textos().some((x) => x.includes('Painel do dono')), () => dona.textos().join('\n---\n'));
    assert.doesNotMatch(await casa.diz('estado'), /start=dono_/, 'depois de usado, o código some');

    assert.match(await casa.diz('ligar'), /já está ligado/);

    const inicio = Date.now();
    assert.match(await casa.diz('parar'), /foi desligado/);
    assert.ok(Date.now() - inicio < 8 * SEGUNDO, `demorou ${Date.now() - inicio} ms para desligar`);
    assert.equal(await principal.fim, 0);
    assert.match(await casa.diz('estado'), /^Desligado\.[\s\S]*Desliguei em ordem/);
    assert.match(await casa.diz('parar'), /já estava desligado/);

    assert.deepEqual(casa.tg.erros, []);
    const diario = casa.diario();
    for (const segredo of [TOKEN, TOKEN.split(':')[1], codigo.slice(5), 'segredo do Beto', 'Beto']) {
      assert.ok(!diario.includes(segredo) && !principal.texto.includes(segredo), `o diário não pode ter: ${segredo}`);
    }
    assert.doesNotMatch(diario, /^\S+ [x!] /m, 'nenhum problema anotado');
  });

  test('caiu no meio do trabalho: volta sozinho, não perde nada e não repete nada', async (t) => {
    const casa = await preparar(t);
    const principal = await casa.ligar();
    const ana = await casa.ligada(501, 'Ana');
    const beto = casa.pessoa(502, 'Beto');
    const antes = ana.recebe(beto, 'chegou antes da queda');
    const lida = () => casa.tg.novidades.length === 0;
    ana.apaga(ana.recebe(beto, 'aviso que já saiu'));
    await ate(() => avisosDe(ana, 'aviso que já saiu') && lida(), () => ana.textos().join('\n---\n'));

    const processo = await casa.processoDoRobo();
    process.kill(processo, 'SIGKILL');
    await ate(() => /parou sozinho/.test(principal.texto), () => principal.texto);
    ana.apaga(antes, ana.recebe(beto, 'chegou durante a queda'));
    await ate(() => avisosDe(ana, 'chegou antes da queda') && avisosDe(ana, 'chegou durante a queda'), () => ana.textos().join('\n---\n'));
    await esperar(2 * SEGUNDO);
    for (const texto of ['chegou antes da queda', 'chegou durante a queda', 'aviso que já saiu']) assert.equal(avisosDe(ana, texto), 1, texto);
    assert.notEqual(await casa.processoDoRobo(), processo);
    assert.equal(principal.processo.exitCode, null, 'o vigia é o mesmo');
    assert.deepEqual(casa.tg.erros, []);
  });

  test('o vigia caiu: o robô não fica solto e outro vigia assume', async (t) => {
    const casa = await preparar(t);
    const primeiro = await casa.ligar();
    const ana = await casa.ligada(501, 'Ana');
    const processo = await casa.processoDoRobo();
    primeiro.processo.kill('SIGKILL');
    await ate(() => !existe(processo), () => 'o robô continuou ligado sem vigia');
    await casa.ligar();
    ana.apaga(ana.recebe(casa.pessoa(502, 'Beto'), 'com o segundo vigia'));
    await ate(() => avisosDe(ana, 'com o segundo vigia') === 1, () => ana.textos().join('\n---\n'));
    assert.deepEqual(casa.tg.erros, []);
  });

  test('duas cópias nunca trabalham nos mesmos dados', async (t) => {
    const casa = await preparar(t);
    await casa.ligar();
    const intrusa = casa.abrir(programa('executar.js'), casa.pasta);
    assert.equal(await intrusa.fim, 1);
    assert.match(intrusa.texto, /database is locked/);
    assert.match(await casa.diz('estado'), /^Ligado/);
  });

  test('sem token, ou com token recusado, explica e não fica insistindo', async (t) => {
    const sem = await preparar(t, { token: null });
    const semToken = sem.vigia('ligar');
    assert.equal(await semToken.fim, 78);
    assert.match(semToken.texto, /Não encontrei o arquivo com o token/);

    const outro = await preparar(t, { token: `7700112233:${'z'.repeat(35)}` });
    const recusado = outro.vigia('ligar');
    assert.equal(await recusado.fim, 78);
    assert.match(recusado.texto, /O Telegram recusou o token/);
    assert.match(await outro.diz('estado'), /^Desligado\.[\s\S]*recusou o token/);

    const errado = outro.vigia('dançar');
    assert.equal(await errado.fim, 78);
    assert.match(errado.texto, /ligar \| parar \| estado/);
    tem([outro.diario()], /recusou o token/);
  });
});
