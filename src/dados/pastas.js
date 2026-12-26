// As pastas de segredos e de dados só abrem para a conta que liga o robô (e para o próprio sistema).
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const SISTEMA = 'S-1-5-18';
const ADMINISTRADORES = 'S-1-5-32-544';

const doWindows = (programa, argumentos) =>
  execFileSync(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', programa), argumentos, {
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const minhaConta = () => /S-1-[\d-]+/.exec(doWindows('whoami.exe', ['/user', '/fo', 'csv', '/nh']))[0];

/** Cria as pastas que faltam. */
export function criarPastas(caminhos) {
  for (const caminho of caminhos) mkdirSync(caminho, { recursive: true, mode: 0o700 });
}

/** Fecha as pastas para as outras contas deste computador, com tudo o que há dentro. */
export function trancarPastas(caminhos) {
  if (process.platform !== 'win32') {
    for (const caminho of caminhos) chmodSync(caminho, 0o700);
    return;
  }
  const quem = [minhaConta(), SISTEMA, ADMINISTRADORES].map((conta) => `*${conta}:(OI)(CI)F`);
  for (const caminho of caminhos) doWindows('icacls.exe', [caminho, '/inheritance:r', '/grant:r', ...quem]);
}
