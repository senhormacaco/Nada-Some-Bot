// Quando o vigia liga de novo, quando espera e quando desiste. O processo e o relógio são de mentira.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { vigiar } from '../src/vigilancia.js';

const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;

function montar(t, { abre = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const v = { filhos: [], notas: [], estado: {}, controle: new AbortController() };
  const registro = { erro: (x) => v.notas.push(x), aviso: (x) => v.notas.push(x) };
  const iniciar = () => {
    const filho = new EventEmitter();
    Object.assign(filho, { pid: abre ? 100 + v.filhos.length : undefined, connected: abre, recados: [], mortes: 0 });
    filho.send = (recado) => filho.recados.push(recado);
    filho.termina = (codigo, sinal = null) => filho.emit('exit', codigo, sinal);
    filho.kill = (sinal) => {
      filho.mortes += 1;
      filho.termina(null, sinal);
    };
    if (!abre) process.nextTick(() => filho.emit('error', Object.assign(new Error('sem memória'), { code: 'EAGAIN' })));
    v.filhos.push(filho);
    return filho;
  };
  v.atual = () => v.filhos.at(-1);
  v.fim = vigiar({ iniciar, registro, parando: v.controle.signal, estado: v.estado });
  const assentar = () => new Promise(setImmediate);
  /** Deixa o tempo andar aos poucos. Com `vivo`, o robô diz que está bem a cada meio minuto. */
  v.passar = async (ms, { vivo = false } = {}) => {
    for (let faltam = ms; faltam > 0; faltam -= SEGUNDO) {
      if (vivo && (faltam / SEGUNDO) % 30 === 0) v.atual().emit('message', { vivo: true });
      t.mock.timers.tick(Math.min(faltam, SEGUNDO));
      await assentar();
    }
    await assentar();
  };
  v.termina = async (codigo) => {
    v.atual().termina(codigo);
    await assentar();
  };
  return v;
}

test('travou no meio do trabalho: liga de novo em poucos minutos', async (t) => {
  const v = montar(t);
  v.atual().emit('message', { noAr: 'robozinho' });
  assert.equal(v.estado.robo, 'robozinho');
  await v.passar(60 * MINUTO, { vivo: true });
  assert.equal(v.filhos.length, 1, 'enquanto dá notícias, ninguém mexe nele');
  await v.passar(3 * MINUTO);
  assert.equal(v.filhos.length, 1);
  await v.passar(2 * MINUTO);
  assert.equal(v.filhos[0].mortes, 1);
  assert.equal(v.filhos.length, 2);
  assert.match(v.notas[0], /travou/);
  assert.equal(v.estado.robo, undefined, 'só está no ar quando ele disser');
  v.controle.abort();
  await v.termina(0);
  assert.equal(await v.fim, 0);
});

test('ao ligar tem mais tempo, para conferir um banco grande', async (t) => {
  const v = montar(t);
  await v.passar(14 * MINUTO);
  assert.equal(v.filhos[0].mortes, 0);
  await v.passar(2 * MINUTO);
  assert.equal(v.filhos[0].mortes, 1);
  assert.equal(v.filhos.length, 2);
  v.controle.abort();
  await v.termina(0);
  assert.equal(await v.fim, 0);
});

test('quedas seguidas: espera cada vez mais, e volta ao começo quando ele fica firme', async (t) => {
  const v = montar(t);
  for (const espera of [2, 4, 8, 16, 32, 64, 128, 256, 300, 300]) {
    const antes = v.filhos.length;
    await v.termina(1);
    assert.match(v.notas.at(-1), new RegExp(`em ${espera} s`));
    await v.passar((espera - 1) * SEGUNDO);
    assert.equal(v.filhos.length, antes, `ainda não passaram ${espera} s`);
    await v.passar(2 * SEGUNDO);
    assert.equal(v.filhos.length, antes + 1);
  }
  await v.passar(11 * MINUTO, { vivo: true });
  await v.termina(1);
  assert.match(v.notas.at(-1), /em 2 s/);
  v.controle.abort();
  assert.equal(await v.fim, 0, 'pedir para parar durante a espera encerra na hora');
  assert.equal(v.filhos.length, 11);
});

test('parar: pede primeiro e só força depois de meio minuto', async (t) => {
  const v = montar(t);
  v.atual().emit('message', { noAr: 'robozinho' });
  v.controle.abort();
  assert.deepEqual(v.atual().recados, ['parar']);
  await v.passar(29 * SEGUNDO);
  assert.equal(v.atual().mortes, 0);
  await v.passar(2 * SEGUNDO);
  assert.equal(v.atual().mortes, 1);
  assert.equal(await v.fim, 0);
  assert.equal(v.filhos.length, 1);
});

test('o que só o dono resolve encerra; parar em ordem também', async (t) => {
  const v = montar(t);
  await v.termina(78);
  assert.equal(await v.fim, 78);
  assert.equal(v.filhos.length, 1);
  t.mock.timers.reset();
  const outro = montar(t);
  await outro.termina(0);
  assert.equal(await outro.fim, 0);
  assert.equal(outro.filhos.length, 1);
});

test('o processo nem abriu: tenta de novo', async (t) => {
  const v = montar(t, { abre: false });
  await v.passar(3 * SEGUNDO);
  assert.equal(v.filhos.length, 2);
  assert.match(v.notas[0], /EAGAIN/);
  v.controle.abort();
  assert.equal(await v.fim, 0);
});
