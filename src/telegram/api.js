// Conversa com o Telegram (Bot API) usando só o que já vem no Node.
// O token nunca aparece em mensagem de erro nem em registro.

/** O Telegram respondeu, mas recusou o pedido. */
export class ErroTelegram extends Error {
  constructor(metodo, codigo, descricao, parametros = {}) {
    super(`${metodo}: ${codigo} ${descricao}`);
    this.name = 'ErroTelegram';
    this.metodo = metodo;
    this.codigo = codigo;
    this.descricao = descricao;
    /** Segundos que o Telegram mandou esperar (erro 429). */
    this.esperar = Number(parametros?.retry_after) || 0;
  }
}

/** O pedido não chegou, ou a resposta não voltou. Dá para tentar de novo. */
export class ErroRede extends Error {
  constructor(metodo, motivo) {
    super(`${metodo}: sem resposta (${motivo})`);
    this.name = 'ErroRede';
    this.metodo = metodo;
    this.motivo = motivo;
  }
}

/** Arquivo que vai junto do pedido. */
export class Anexo {
  constructor(dados, nome, tipo = 'application/octet-stream') {
    this.dados = dados;
    this.nome = nome;
    this.tipo = tipo;
  }
}

export const FORMATO_TOKEN = /^\d{5,20}:[A-Za-z0-9_-]{30,64}$/;

export function criarApi({
  token,
  servidor = 'https://api.telegram.org',
  ambienteTeste = false,
  prazoPadrao = 30_000,
}) {
  if (!FORMATO_TOKEN.test(token ?? '')) throw new Error('O token do robô está vazio ou fora do formato.');
  const base = `${servidor}/bot${token}/${ambienteTeste ? 'test/' : ''}`;

  function montarCorpo(parametros) {
    const itens = Object.entries(parametros).filter(([, v]) => v !== undefined && v !== null);
    if (!itens.some(([, v]) => v instanceof Anexo)) {
      return {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(itens)),
      };
    }
    const formulario = new FormData();
    for (const [nome, v] of itens) {
      if (v instanceof Anexo) formulario.append(nome, new Blob([v.dados], { type: v.tipo }), v.nome);
      else formulario.append(nome, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    return { body: formulario };
  }

  async function chamar(metodo, parametros = {}, { sinal, prazo = prazoPadrao } = {}) {
    const limite = AbortSignal.timeout(prazo);
    let resposta;
    let dados;
    try {
      resposta = await fetch(base + metodo, {
        method: 'POST',
        ...montarCorpo(parametros),
        signal: sinal ? AbortSignal.any([sinal, limite]) : limite,
        redirect: 'error',
      });
      dados = await resposta.json();
    } catch (erro) {
      if (sinal?.aborted) throw new ErroRede(metodo, 'interrompido');
      if (resposta && !(erro?.name === 'TimeoutError' || erro?.name === 'AbortError')) {
        throw new ErroRede(metodo, `resposta ilegível, código ${resposta.status}`);
      }
      throw new ErroRede(metodo, erro?.cause?.code ?? erro?.code ?? erro?.name ?? 'desconhecido');
    }
    if (dados?.ok === true) return dados.result;
    const codigo = Number(dados?.error_code) || resposta.status;
    // 5xx é problema passageiro do lado do Telegram: tratar como rede.
    if (codigo >= 500) throw new ErroRede(metodo, `servidor ${codigo}`);
    throw new ErroTelegram(metodo, codigo, String(dados?.description ?? 'sem descrição'), dados?.parameters);
  }

  return { chamar, idDoRobo: Number(token.split(':', 1)[0]) };
}
