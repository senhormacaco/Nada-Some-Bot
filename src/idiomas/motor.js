// Monta os textos do robô em cada idioma.
// Nos modelos: <b> negrito, <i> itálico, <u> sublinhado, <s> riscado, <c> copiável, <q> citação,
// {nome} valor e {n#forma um|forma muitos} plural (# vira o número).
// O valor entra como texto puro: nada que uma pessoa escreva vira formatação.
import { Texto } from '../regras/texto.js';
import pt from './pt.js';
import en from './en.js';
import es from './es.js';
import ru from './ru.js';

export const TEXTOS = { pt, en, es, ru };
export const IDIOMAS = ['pt', 'en', 'es', 'ru'];
export const NOMES_DOS_IDIOMAS = { pt: '🇧🇷 Português', en: '🇺🇸 English', es: '🇪🇸 Español', ru: '🇷🇺 Русский' };

const LOCAIS = { pt: 'pt-BR', en: 'en-US', es: 'es', ru: 'ru' };
const FUSO = { pt: 'America/Sao_Paulo' };
const MARCAS = {
  b: 'bold', i: 'italic', u: 'underline', s: 'strikethrough', c: 'code', q: 'blockquote',
};

export function idiomaDe(codigo) {
  const base = String(codigo ?? '').toLowerCase().split(/[-_]/)[0];
  return IDIOMAS.includes(base) ? base : 'en';
}

// ------------------------------------------------------------------ leitura dos modelos

function lerNos(modelo, pos, fins) {
  const nos = [];
  let solto = '';
  const soltar = () => {
    if (solto) nos.push(solto);
    solto = '';
  };
  while (pos.i < modelo.length) {
    const resto = modelo.slice(pos.i);
    if (fins.some((f) => resto.startsWith(f))) break;
    const abre = /^<([biuscq])>/.exec(resto);
    if (abre) {
      soltar();
      pos.i += abre[0].length;
      const fim = `</${abre[1]}>`;
      const filhos = lerNos(modelo, pos, [fim]);
      if (!modelo.startsWith(fim, pos.i)) throw new Error(`Falta ${fim} em: ${modelo}`);
      pos.i += fim.length;
      nos.push({ marca: MARCAS[abre[1]], filhos });
      continue;
    }
    const plural = /^\{(\w+)#/.exec(resto);
    if (plural) {
      soltar();
      pos.i += plural[0].length;
      const formas = [];
      for (;;) {
        formas.push(lerNos(modelo, pos, ['|', '}']));
        const fim = modelo[pos.i];
        if (!fim) throw new Error(`Plural sem fim em: ${modelo}`);
        pos.i += 1;
        if (fim === '}') break;
      }
      nos.push({ plural: plural[1], formas });
      continue;
    }
    const valor = /^\{(\w+)\}/.exec(resto);
    if (valor) {
      soltar();
      pos.i += valor[0].length;
      nos.push({ valor: valor[1] });
      continue;
    }
    solto += modelo[pos.i];
    pos.i += 1;
  }
  soltar();
  return nos;
}

export function compilar(modelo) {
  const pos = { i: 0 };
  const nos = lerNos(modelo, pos, []);
  if (pos.i !== modelo.length || /<\/?\w+>/.test(nos.filter((n) => typeof n === 'string').join(''))) {
    throw new Error(`Modelo mal formado: ${modelo}`);
  }
  return nos;
}

/** Nomes dos valores usados num modelo (para os testes compararem os idiomas). */
export function valoresDe(nos, achados = new Set()) {
  for (const no of nos) {
    if (typeof no === 'string') continue;
    if (no.valor) achados.add(no.valor);
    if (no.plural) achados.add(`${no.plural}#`);
    for (const lista of [no.filhos, ...(no.formas ?? [])]) if (lista) valoresDe(lista, achados);
  }
  return achados;
}

export function formaDoPlural(idioma, n) {
  if (idioma !== 'ru') return n === 1 ? 0 : 1;
  const d = n % 10;
  const c = n % 100;
  if (d === 1 && c !== 11) return 0;
  return d >= 2 && d <= 4 && (c < 12 || c > 14) ? 1 : 2;
}

// ------------------------------------------------------------------ montagem

function criarTradutor(idioma) {
  const modelos = new Map(Object.entries(TEXTOS[idioma]).map(([chave, m]) => [chave, compilar(m)]));
  const local = LOCAIS[idioma];
  const numeros = new Intl.NumberFormat(local, { maximumFractionDigits: 1 });
  const fuso = FUSO[idioma] ?? 'UTC';
  const formato = (opcoes) => new Intl.DateTimeFormat(idioma === 'en' ? 'en-GB' : local, { timeZone: fuso, ...opcoes });
  const soHora = formato({ hour: '2-digit', minute: '2-digit' });
  const diaEHora = formato({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const soDia = formato({ day: '2-digit', month: '2-digit', year: 'numeric' });
  const completo = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso, dateStyle: 'short', timeStyle: 'medium' });
  const sufixo = fuso === 'UTC' ? ' UTC' : '';

  function montar(nos, valores, numero, chave) {
    const saida = new Texto();
    for (const no of nos) {
      if (typeof no === 'string') {
        saida.escrever(numero === undefined ? no : no.replaceAll('#', numeros.format(numero)));
      } else if (no.valor) {
        const v = valores?.[no.valor];
        if (v === undefined || v === null) throw new Error(`Falta o valor "${no.valor}" no texto "${chave}"`);
        saida.escrever(typeof v === 'number' ? numeros.format(v) : v);
      } else if (no.plural) {
        const n = valores?.[no.plural];
        if (typeof n !== 'number') throw new Error(`Falta o número "${no.plural}" no texto "${chave}"`);
        const formas = no.formas;
        saida.escrever(montar(formas[Math.min(formaDoPlural(idioma, n), formas.length - 1)], valores, n, chave));
      } else {
        saida.marcar(no.marca, montar(no.filhos, valores, numero, chave));
      }
    }
    return saida;
  }

  function t(chave, valores) {
    const nos = modelos.get(chave);
    if (!nos) throw new Error(`Texto inexistente: ${chave}`);
    return montar(nos, valores, undefined, chave);
  }

  const horario = (ms, texto, codigo) =>
    new Texto().marcar('date_time', texto + sufixo, {
      unix_time: Math.floor(ms / 1000),
      date_time_format: codigo,
    });

  return Object.assign(t, {
    idioma,
    /** Só o texto, sem formatação (botões e avisos rápidos). */
    s: (chave, valores) => t(chave, valores).t,
    tem: (chave) => modelos.has(chave),
    numero: (n) => numeros.format(n),
    /** O Telegram troca pelo horário local de quem lê; o texto escrito é a reserva. */
    quando: (ms, agora) =>
      Math.abs(agora - ms) < 12 * 3_600_000
        ? horario(ms, soHora.format(ms), 't')
        : horario(ms, diaEHora.format(ms).replace(',', ''), 'dt'),
    dia: (ms) => soDia.format(ms),
    diaEHoraFixo: (ms) => diaEHora.format(ms).replace(',', '') + sufixo,
    /** "2026-12-25 14:05:33": as planilhas reconhecem como data. */
    planilha: (ms) => completo.format(ms),
    tamanho(bytes) {
      const unidades = ['B', 'KB', 'MB', 'GB'];
      let i = 0;
      let v = bytes;
      while (v >= 1024 && i < unidades.length - 1) {
        v /= 1024;
        i += 1;
      }
      return `${numeros.format(i < 2 ? Math.round(v) : v)} ${unidades[i]}`;
    },
    duracao(segundos) {
      const s = Math.max(0, Math.round(segundos));
      const partes = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
      if (!partes[0]) partes.shift();
      return partes.map((p, i) => (i ? String(p).padStart(2, '0') : String(p))).join(':');
    },
  });
}

const prontos = new Map();

export function tradutor(idioma) {
  const codigo = IDIOMAS.includes(idioma) ? idioma : 'en';
  if (!prontos.has(codigo)) prontos.set(codigo, criarTradutor(codigo));
  return prontos.get(codigo);
}
