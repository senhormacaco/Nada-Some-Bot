// Texto com marcações (negrito, citação, hora local...) no formato do Telegram.
// As posições do Telegram são contadas em unidades UTF-16, as mesmas do JavaScript.

export const LIMITE_TEXTO = 4096;
export const LIMITE_LEGENDA = 1024;
const LIMITE_MARCACOES = 100;

const CAMPOS_ACEITOS = {
  bold: [],
  italic: [],
  underline: [],
  strikethrough: [],
  spoiler: [],
  code: [],
  pre: ['language'],
  text_link: ['url'],
  text_mention: ['user'],
  custom_emoji: ['custom_emoji_id'],
  blockquote: [],
  expandable_blockquote: [],
  date_time: ['unix_time', 'date_time_format'],
};
const OBRIGATORIOS = {
  text_link: ['url'],
  text_mention: ['user'],
  custom_emoji: ['custom_emoji_id'],
  date_time: ['unix_time'],
};

const ehCitacao = (tipo) => tipo === 'blockquote' || tipo === 'expandable_blockquote';
const meioDePar = (s, i) => {
  const antes = s.charCodeAt(i - 1);
  const depois = s.charCodeAt(i);
  return antes >= 0xd800 && antes <= 0xdbff && depois >= 0xdc00 && depois <= 0xdfff;
};

/**
 * Guarda só as marcações que podem ser reenviadas. As automáticas (links escritos,
 * @nomes, #tags) o próprio Telegram detecta de novo ao receber o texto.
 */
export function limparMarcacoes(lista, tamanhoTexto = Infinity) {
  if (!Array.isArray(lista)) return [];
  const saida = [];
  for (const m of lista) {
    const campos = CAMPOS_ACEITOS[m?.type];
    if (!campos) continue;
    if (!Number.isInteger(m.offset) || !Number.isInteger(m.length)) continue;
    if (m.offset < 0 || m.length <= 0 || m.offset + m.length > tamanhoTexto) continue;
    if ((OBRIGATORIOS[m.type] ?? []).some((c) => m[c] === undefined || m[c] === null)) continue;
    const limpa = { type: m.type, offset: m.offset, length: m.length };
    for (const c of campos) {
      if (m[c] === undefined || m[c] === null) continue;
      limpa[c] =
        c === 'user'
          ? { id: m.user.id, is_bot: Boolean(m.user.is_bot), first_name: String(m.user.first_name ?? '') }
          : m[c];
    }
    saida.push(limpa);
  }
  return saida;
}

export class Texto {
  constructor(t = '', e = []) {
    this.t = t;
    this.e = e;
  }

  static de(x) {
    return x instanceof Texto ? x : new Texto(String(x ?? ''));
  }

  get tamanho() {
    return this.t.length;
  }

  escrever(x) {
    if (x instanceof Texto) {
      const deslocar = this.t.length;
      this.t += x.t;
      for (const m of x.e) this.e.push({ ...m, offset: m.offset + deslocar });
    } else if (x !== undefined && x !== null) {
      this.t += String(x);
    }
    return this;
  }

  marcar(tipo, x, extra = {}) {
    const inicio = this.t.length;
    this.escrever(x);
    const tamanho = this.t.length - inicio;
    if (tamanho > 0) this.e.push({ type: tipo, offset: inicio, length: tamanho, ...extra });
    return this;
  }

  negrito(x) {
    return this.marcar('bold', x);
  }

  codigo(x) {
    return this.marcar('code', String(x));
  }

  mencionar(nome, idUsuario) {
    return this.marcar('text_mention', String(nome), {
      user: { id: idUsuario, is_bot: false, first_name: String(nome).slice(0, 64) || '-' },
    });
  }

  linha(n = 1) {
    this.t += '\n'.repeat(n);
    return this;
  }

  /** Citação. O Telegram não aceita citação dentro de citação, então as internas saem. */
  citar(x, recolher = false) {
    const dentro = Texto.de(x).aparar();
    return this.marcar(
      recolher ? 'expandable_blockquote' : 'blockquote',
      new Texto(
        dentro.t,
        dentro.e.filter((m) => !ehCitacao(m.type)),
      ),
    );
  }

  /** Pedaço [inicio, fim) com as marcações recortadas. */
  fatia(inicio, fim = this.t.length) {
    const marcas = [];
    for (const m of this.e) {
      const de = Math.max(m.offset, inicio);
      const ate = Math.min(m.offset + m.length, fim);
      if (ate > de) marcas.push({ ...m, offset: de - inicio, length: ate - de });
    }
    return new Texto(this.t.slice(inicio, fim), marcas);
  }

  /** Tira espaços e linhas em branco das pontas, sem estragar as marcações. */
  aparar() {
    const inicio = this.t.length - this.t.trimStart().length;
    const fim = this.t.trimEnd().length;
    if (inicio === 0 && fim === this.t.length) return this;
    if (fim <= inicio) return new Texto('');
    return this.fatia(inicio, fim);
  }

  cortar(maximo) {
    if (this.t.length <= maximo) return this;
    let fim = Math.max(1, maximo - 1);
    if (meioDePar(this.t, fim)) fim -= 1;
    const curto = this.fatia(0, fim).aparar();
    curto.t += '…';
    return curto;
  }

  /** Divide em mensagens que cabem no limite, preferindo quebrar em linhas ou espaços. */
  dividir(maximo = LIMITE_TEXTO) {
    const partes = [];
    let resto = this.aparar();
    while (resto.t.length > maximo) {
      const minimo = Math.floor(maximo / 2);
      let corte = resto.t.lastIndexOf('\n', maximo);
      if (corte < minimo) corte = resto.t.lastIndexOf(' ', maximo);
      if (corte < minimo) corte = maximo;
      if (meioDePar(resto.t, corte)) corte -= 1;
      const parte = resto.fatia(0, corte).aparar();
      if (parte.t) partes.push(parte);
      resto = resto.fatia(corte).aparar();
    }
    if (resto.t) partes.push(resto);
    return partes;
  }

  /** Marcações prontas para envio: em ordem e dentro do máximo do Telegram. */
  marcacoes() {
    let lista = this.e.filter((m) => m.length > 0);
    if (lista.length > LIMITE_MARCACOES) {
      lista = [...lista].sort((a, b) => b.length - a.length).slice(0, LIMITE_MARCACOES);
    }
    return [...lista].sort((a, b) => a.offset - b.offset || b.length - a.length);
  }

  comoMensagem() {
    const entities = this.marcacoes();
    return entities.length ? { text: this.t, entities } : { text: this.t };
  }

  comoLegenda() {
    const marcas = this.marcacoes();
    if (!this.t) return {};
    return marcas.length ? { caption: this.t, caption_entities: marcas } : { caption: this.t };
  }

  toString() {
    return this.t;
  }
}
