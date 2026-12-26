// Cifra os dados das pessoas antes de irem para o disco (AES-256-GCM).
// A chave fica em outro arquivo, fora da pasta do banco.
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const VERSAO = 1;
const TAM_IV = 12;
const TAM_SELO = 16;
const CABECALHO = 1 + TAM_IV + TAM_SELO;

/** Lê a chave mestra. Só cria uma nova quando `podeCriar` for verdadeiro (banco ainda vazio). */
export function carregarChaveMestra(caminho, { podeCriar }) {
  if (existsSync(caminho)) {
    const chave = readFileSync(caminho);
    if (chave.length !== 32) throw new Error('O arquivo da chave dos dados está com tamanho errado.');
    return chave;
  }
  if (!podeCriar) {
    throw new Error(
      'Já existe um banco de dados, mas o arquivo da chave não foi encontrado. ' +
        'Devolva o arquivo da chave ao lugar dele; criar outra chave deixaria os dados ilegíveis.',
    );
  }
  mkdirSync(dirname(caminho), { recursive: true });
  const chave = randomBytes(32);
  const provisorio = `${caminho}.novo`;
  writeFileSync(provisorio, chave, { mode: 0o600, flag: 'w', flush: true });
  renameSync(provisorio, caminho);
  try {
    chmodSync(caminho, 0o600);
  } catch {
    // No Windows quem protege é a pasta, que o robô tranca ao ligar.
  }
  return chave;
}

export class Cifra {
  #chave;
  #chaveMarca;

  constructor(chaveMestra) {
    if (!chaveMestra || chaveMestra.length !== 32) throw new Error('Chave dos dados inválida.');
    this.#chave = Buffer.from(hkdfSync('sha256', chaveMestra, Buffer.alloc(0), 'nada-some/dados/1', 32));
    this.#chaveMarca = Buffer.from(hkdfSync('sha256', chaveMestra, Buffer.alloc(0), 'nada-some/marca/1', 32));
  }

  /** `contexto` amarra o dado ao dono e ao lugar: um dado trocado de lugar não abre. */
  fechar(valor, contexto) {
    const iv = randomBytes(TAM_IV);
    const c = createCipheriv('aes-256-gcm', this.#chave, iv);
    c.setAAD(Buffer.from(contexto, 'utf8'));
    const corpo = Buffer.concat([c.update(JSON.stringify(valor), 'utf8'), c.final()]);
    return Buffer.concat([Buffer.from([VERSAO]), iv, c.getAuthTag(), corpo]);
  }

  abrir(dado, contexto) {
    const b = Buffer.from(dado.buffer, dado.byteOffset, dado.byteLength);
    if (b.length < CABECALHO || b[0] !== VERSAO) throw new Error('Dado cifrado em formato desconhecido.');
    const d = createDecipheriv('aes-256-gcm', this.#chave, b.subarray(1, 1 + TAM_IV));
    d.setAAD(Buffer.from(contexto, 'utf8'));
    d.setAuthTag(b.subarray(1 + TAM_IV, CABECALHO));
    return JSON.parse(Buffer.concat([d.update(b.subarray(CABECALHO)), d.final()]).toString('utf8'));
  }

  /** Impressão digital que não revela o conteúdo (usada no modo sem conteúdo). */
  marca(texto) {
    return createHmac('sha256', this.#chaveMarca).update(texto, 'utf8').digest('base64url').slice(0, 22);
  }
}
