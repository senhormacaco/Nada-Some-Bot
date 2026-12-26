// Liga, desliga e mostra como está o robô. Só um vigia por pasta pode ficar ligado.
// Uso: node src/vigia.js [ligar | parar | estado] [pasta]
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { createConnection, createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ErroDeConfiguracao, lerConfig, RAIZ } from './config.js';
import { lerCodigoDoDono, linkDoDono } from './dono.js';
import { anotarQueda, criarRegistro } from './registro.js';
import { PRECISA_DO_DONO, SINAIS_DE_PARAR, vigiar } from './vigilancia.js';

const EXECUTAR = fileURLToPath(new URL('./executar.js', import.meta.url));
const PRAZO_DE_RESPOSTA = 60_000;
const NINGUEM_ATENDE = ['ENOENT', 'ECONNREFUSED'];

// ------------------------------------------------------------------ conversa entre vigias

/** Um endereço interno deste computador para cada pasta. Se o vigia cair, o sistema libera sozinho. */
function endereco(config) {
  const pasta = createHash('sha256').update(realpathSync.native(config.raiz)).digest('hex').slice(0, 32);
  return process.platform === 'win32' ? `\\\\.\\pipe\\nada-some-${pasta}` : `\0nada-some-${pasta}`;
}

/** Reserva o lugar de único vigia da pasta. Devolve false se já houver um. */
function ocuparLugar(config, atender) {
  return new Promise((pronto, falhou) => {
    const porta = createServer((fio) => {
      fio.unref();
      fio.setEncoding('utf8');
      fio.on('error', () => {});
      fio.once('data', (pedido) => atender(pedido, fio));
    });
    porta.on('error', (erro) => (erro.code === 'EADDRINUSE' ? pronto(false) : falhou(erro)));
    porta.listen(endereco(config), () => {
      porta.unref();
      pronto(true);
    });
  });
}

/** Faz um pedido ao vigia e espera ele encerrar a conversa. Sem vigia ligado, devolve undefined. */
function pedir(config, pedido) {
  return new Promise((pronto, falhou) => {
    let resposta;
    const fio = createConnection(endereco(config));
    fio.setEncoding('utf8');
    fio.setTimeout(PRAZO_DE_RESPOSTA, () => {
      falhou(new Error('o robô está ligado, mas não respondeu'));
      fio.destroy();
    });
    fio.on('connect', () => {
      resposta = '';
      fio.write(pedido);
    });
    fio.on('data', (parte) => {
      resposta += parte;
    });
    fio.on('error', (erro) => {
      if (resposta === undefined && !NINGUEM_ATENDE.includes(erro.code)) falhou(erro);
    });
    fio.on('close', () => pronto(resposta));
  });
}

// ------------------------------------------------------------------ comandos

async function ligar(config) {
  const controle = new AbortController();
  const parar = () => controle.abort();
  const situacao = {};
  const consegui = await ocuparLugar(config, (pedido, fio) => {
    // Ao parar, a conversa fica aberta até este processo terminar: é o sinal de que desligou mesmo.
    if (pedido === 'parar') parar();
    else fio.end(JSON.stringify(situacao));
  });
  if (!consegui) {
    console.log('O robô já está ligado.');
    return 0;
  }
  const registro = criarRegistro(config.pastaDeRegistros, { tela: true });
  anotarQueda(registro);
  for (const sinal of SINAIS_DE_PARAR) process.on(sinal, parar);
  const iniciar = () =>
    fork(EXECUTAR, [config.raiz], { windowsHide: true, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  return vigiar({ iniciar, registro, parando: controle.signal, estado: situacao });
}

async function parar(config) {
  const resposta = await pedir(config, 'parar');
  console.log(resposta === undefined ? 'O robô já estava desligado.' : 'O robô foi desligado.');
  return 0;
}

async function estado(config) {
  const resposta = await pedir(config, 'estado');
  const { robo, desde, processo } = resposta ? JSON.parse(resposta) : {};
  if (resposta === undefined) console.log('Desligado.');
  else if (!robo) console.log('Ligando… ainda não consegui falar com o Telegram.');
  else console.log(`Ligado: @${robo} no ar desde ${new Date(desde).toLocaleString('pt-BR')} (processo ${processo}).`);

  const codigo = lerCodigoDoDono(config);
  if (robo && codigo) {
    console.log(`\nO robô ainda não tem dono. Para virar o dono, abra no Telegram e toque em Iniciar:\n${linkDoDono(robo, codigo)}`);
  }
  const dias = existsSync(config.pastaDeRegistros) ? readdirSync(config.pastaDeRegistros).sort() : [];
  if (dias.length) {
    const linhas = readFileSync(join(config.pastaDeRegistros, dias.at(-1)), 'utf8').trimEnd().split('\n');
    console.log(`\nÚltimas anotações (${dias.at(-1).slice(0, 10)}):\n${linhas.slice(-6).join('\n')}`);
  }
  return 0;
}

const COMANDOS = { ligar, parar, estado };
const [comando = 'ligar', pasta = RAIZ] = process.argv.slice(2);
try {
  if (!Object.hasOwn(COMANDOS, comando)) {
    throw new ErroDeConfiguracao('Use: node src/vigia.js [ligar | parar | estado] [pasta]');
  }
  process.exitCode = await COMANDOS[comando](lerConfig(resolve(pasta)));
} catch (erro) {
  const doDono = erro instanceof ErroDeConfiguracao;
  console.error(doDono ? erro.message : `Não deu certo: ${erro.message}`);
  process.exitCode = doDono ? PRECISA_DO_DONO : 1;
}
