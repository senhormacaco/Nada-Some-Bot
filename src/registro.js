// Diário do robô: conta o que aconteceu, nunca o que as pessoas escreveram.
import { appendFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ErroRede, ErroTelegram } from './telegram/api.js';

const DIAS_GUARDADOS = 14;
const TOKEN = /\d{5,20}:[A-Za-z0-9_-]{30,64}/g;
const NOME_DO_ARQUIVO = /^\d{4}-\d{2}-\d{2}\.txt$/;

const doisDigitos = (n) => String(n).padStart(2, '0');
const diaDe = (d) => `${d.getFullYear()}-${doisDigitos(d.getMonth() + 1)}-${doisDigitos(d.getDate())}`;
const horaDe = (d) => [d.getHours(), d.getMinutes(), d.getSeconds()].map(doisDigitos).join(':');

/**
 * Só o que ajuda a achar o defeito. Mensagens de erro podem citar o dado que causou o problema
 * ("Unexpected token 'o', "oi amor"..."), então essas partes ficam de fora.
 */
export function resumoDoErro(erro) {
  if (erro instanceof ErroTelegram) return `${erro.metodo}: ${erro.codigo} ${erro.descricao}`;
  if (erro instanceof ErroRede) return `${erro.metodo}: ${erro.motivo}`;
  if (!(erro instanceof Error)) return typeof erro;
  const partes = [erro.name];
  if (erro.code) partes.push(String(erro.code));
  if (erro.errcode) partes.push(String(erro.errcode));
  if (!(erro instanceof SyntaxError)) partes.push(String(erro.message).split(/ Received |["“'`]/)[0].slice(0, 160));
  const onde = String(erro.stack ?? '')
    .split('\n')
    .map((l) => /([\w.-]+\.js:\d+:\d+)\)?$/.exec(l)?.[1])
    .filter(Boolean)
    .slice(0, 4);
  return `${partes.join(' ')}${onde.length ? ` [${onde.join(' < ')}]` : ''}`;
}

export function criarRegistro(pasta, { tela = false } = {}) {
  mkdirSync(pasta, { recursive: true });
  let hoje;

  function limpar() {
    const antigo = diaDe(new Date(Date.now() - DIAS_GUARDADOS * 86_400_000));
    for (const nome of readdirSync(pasta)) {
      if (NOME_DO_ARQUIVO.test(nome) && nome.slice(0, 10) < antigo) rmSync(join(pasta, nome), { force: true });
    }
  }

  function anotar(sinal, texto) {
    const agora = new Date();
    const linha = `${horaDe(agora)} ${sinal} ${String(texto).replaceAll(TOKEN, '<token>').replaceAll(/\s*\n\s*/g, ' ')}`;
    if (tela) console.log(linha);
    try {
      const dia = diaDe(agora);
      if (dia !== hoje) {
        hoje = dia;
        limpar();
      }
      appendFileSync(join(pasta, `${dia}.txt`), `${linha}\n`);
    } catch {
      // Sem espaço ou sem permissão: o robô não pode parar só por causa do diário.
    }
  }

  return {
    info: (texto) => anotar('·', texto),
    aviso: (texto) => anotar('!', texto),
    erro: (texto, erro) => anotar('x', erro === undefined ? texto : `${texto}: ${resumoDoErro(erro)}`),
  };
}

/** Um erro que ninguém tratou derruba o processo; antes disso, o motivo fica anotado. */
export function anotarQueda(registro) {
  process.on('uncaughtException', (erro) => {
    registro.erro('Caí por um erro inesperado', erro);
    process.exit(1);
  });
}
