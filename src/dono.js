// O código de uso único que registra o dono do robô. Existe só neste computador, até alguém usá-lo.
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const arquivo = (config) => join(config.pastaDeSegredos, 'codigo-do-dono.txt');

export function lerCodigoDoDono(config) {
  try {
    return readFileSync(arquivo(config), 'utf8').trim() || undefined;
  } catch {
    return undefined;
  }
}

export function criarCodigoDoDono(config) {
  mkdirSync(config.pastaDeSegredos, { recursive: true });
  writeFileSync(arquivo(config), randomBytes(18).toString('base64url'), { mode: 0o600 });
}

export const apagarCodigoDoDono = (config) => rmSync(arquivo(config), { force: true });

/** Quem abrir este endereço no Telegram e tocar em Iniciar vira o dono. */
export const linkDoDono = (robo, codigo) => `https://t.me/${robo}?start=dono_${codigo}`;
