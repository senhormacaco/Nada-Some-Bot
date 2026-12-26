// Onde ficam as coisas. O config.json é opcional e nunca leva segredo: só o caminho do arquivo do token.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FORMATO_TOKEN } from './telegram/api.js';

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const PADRAO = {
  /** Nome mostrado nos textos. Vazio: usa o nome que o robô tem no Telegram. */
  marca: '',
  arquivoDoToken: 'segredos/token.txt',
  pastaDeDados: 'dados',
  pastaDeSegredos: 'segredos',
  pastaDeRegistros: 'registros',
  servidor: 'https://api.telegram.org',
  ambienteTeste: false,
};
const CAMINHOS = ['arquivoDoToken', 'pastaDeDados', 'pastaDeSegredos', 'pastaDeRegistros'];

/** Erro que só o dono resolve: tentar de novo não adianta. */
export class ErroDeConfiguracao extends Error {
  constructor(mensagem) {
    super(mensagem);
    this.name = 'ErroDeConfiguracao';
  }
}

const lerTexto = (caminho) => readFileSync(caminho, 'utf8').replace(/^\uFEFF/, '');

export function lerConfig(raiz = RAIZ) {
  const caminho = join(raiz, 'config.json');
  let dados = {};
  if (existsSync(caminho)) {
    try {
      dados = JSON.parse(lerTexto(caminho));
    } catch {
      throw new ErroDeConfiguracao('O arquivo config.json está com erro de escrita.');
    }
  }
  if (typeof dados !== 'object' || dados === null || Array.isArray(dados)) {
    throw new ErroDeConfiguracao('O arquivo config.json precisa ser uma lista de opções entre chaves.');
  }
  for (const [nome, valor] of Object.entries(dados)) {
    if (!Object.hasOwn(PADRAO, nome)) throw new ErroDeConfiguracao(`O config.json tem uma opção que não existe: ${nome}.`);
    if (typeof valor !== typeof PADRAO[nome]) throw new ErroDeConfiguracao(`O config.json tem um valor errado em ${nome}.`);
  }
  const config = { raiz, ...PADRAO, ...dados };
  for (const nome of CAMINHOS) config[nome] = resolve(raiz, config[nome]);
  if (config.pastaDeSegredos === config.pastaDeDados) {
    throw new ErroDeConfiguracao('A chave precisa ficar separada dos dados: use pastas diferentes.');
  }
  return config;
}

export function lerToken(config) {
  let token;
  try {
    token = lerTexto(config.arquivoDoToken).trim();
  } catch {
    throw new ErroDeConfiguracao('Não encontrei o arquivo com o token do robô.');
  }
  if (!FORMATO_TOKEN.test(token)) throw new ErroDeConfiguracao('O arquivo do token não tem um token de robô do Telegram.');
  return token;
}
