// Os textos nos quatro idiomas: mesmas chaves, mesmos valores, limites do Telegram e comandos certos.
// Para conferir um idioma só: node --test --test-name-pattern="\[en\]" testes/textos.test.js
import assert from 'node:assert/strict';
import test from 'node:test';
import { compilar, formaDoPlural, IDIOMAS, TEXTOS, tradutor, valoresDe } from '../src/idiomas/motor.js';
import { COMANDOS, FORA_DO_MENU } from '../src/regras/comandos.js';

const MARCA = 'Nada Some';
const { pt } = TEXTOS;
const chaves = Object.keys(pt);

/** Avisos rápidos na tela: o Telegram aceita até 200 letras. */
const RAPIDOS = [
  'ligar_ainda_nao', 'ligar_ja_esta', 'hist_sumiu', 'cv_apagada', 'cv_sumiu', 'cv_nova', 'exportar_vazio',
  'exportar_a_caminho', 'grupo_ocupado', 'prazo_mudou', 'escolhidas_ligado', 'minhas_ligado', 'suporte_limite',
  'devolucao_ja_pedida', 'devolucao_fora', 'devolucao_pedida', 'mensal_cancelado', 'mensal_ja_tem',
  'nao_lembrar_feito', 'cancelado', 'botao_antigo', 'algo_falhou', 'apoio_recusado', 'apoio_indisponivel',
];

/** Um valor de cada tipo, para montar todos os textos. */
const VALORES = {
  marca: MARCA, robo: 'NadaSomeBot', nome: 'Ana', autor: 'Beto', texto: 'oi', url: 'https://exemplo.com/a', tipo: 'x',
  quando: '10:00', periodo: 'x', v: '✅', prazo: 'x', data: '25/12/2026', selo: '💙', selo_nome: 'x', situacao: 'x',
  fuso: 'x', guardando: 'x', a: '10:00', b: '10:05',
};
const montar = (t, chave, n) => {
  const valores = { ...VALORES, n, dias: n, max: 10000, p: 1, t: 2, g: n };
  for (const nome of valoresDe(compilar(TEXTOS[t.idioma][chave]))) if (nome.endsWith('#')) valores[nome.slice(0, -1)] = n;
  return t.s(chave, valores);
};

const COMANDOS_DO_IDIOMA = (idioma) => new Set([...COMANDOS, ...FORA_DO_MENU].map((c) => c.nomes[idioma]).concat('paysupport'));
/** A privacidade tem um nome a mais em cada idioma, porque o Telegram procura /privacy. */
const PRIVACIDADE = { pt: 'privacidade', en: 'privacy', es: 'privacidad', ru: 'privacy' };

for (const idioma of IDIOMAS) {
  const textos = TEXTOS[idioma];

  test(`[${idioma}] tem as mesmas chaves, na mesma ordem`, () => {
    assert.deepEqual(Object.keys(textos), chaves);
  });

  test(`[${idioma}] usa os mesmos valores e o número certo de plurais`, () => {
    const formas = idioma === 'ru' ? 3 : 2;
    const problemas = [];
    const conferirPlurais = (nos, chave) => {
      for (const no of nos) {
        if (typeof no === 'string') continue;
        if (no.formas && no.formas.length !== formas) problemas.push(`${chave}: ${no.formas.length} formas de plural, devia ter ${formas}`);
        for (const lista of [no.filhos, ...(no.formas ?? [])]) if (lista) conferirPlurais(lista, chave);
      }
    };
    for (const chave of chaves) {
      const nos = compilar(textos[chave] ?? '');
      const [aqui, la] = [nos, compilar(pt[chave])].map((x) => [...valoresDe(x)].sort().join(' '));
      if (aqui !== la) problemas.push(`${chave}: usa "${aqui}", o português usa "${la}"`);
      conferirPlurais(nos, chave);
    }
    assert.deepEqual(problemas, []);
  });

  test(`[${idioma}] respeita os tamanhos do Telegram`, () => {
    const t = tradutor(idioma);
    const problemas = [];
    const ate = (chave, maximo) => {
      for (const n of [1, 2, 5, 21, 10000]) {
        const s = montar(t, chave, n);
        if (s.length > maximo) problemas.push(`${chave}: ${s.length} letras, o máximo é ${maximo}`);
        if (s !== s.trim()) problemas.push(`${chave}: espaço sobrando nas pontas`);
      }
    };
    for (const chave of chaves) {
      if (/^b_|_sim$|^aj_|^cv_(avisos|guardar|sem_prazo|historico|exportar|apagar)$/.test(chave)) ate(chave, 40);
      else if (/^cmd_/.test(chave)) ate(chave, 60);
      else ate(chave, 4096);
    }
    for (const chave of RAPIDOS) ate(chave, 200);
    ate('perfil_descricao', 512);
    ate('perfil_curto', 120);
    ate('fatura_titulo', 32);
    ate('fatura_titulo_mensal', 32);
    ate('fatura_descricao', 255);
    ate('fatura_descricao_mensal', 255);
    ate('fatura_item', 32);
    assert.deepEqual([...new Set(problemas)], []);
  });

  test(`[${idioma}] só cita comandos que existem, com o nome do idioma`, () => {
    const certos = COMANDOS_DO_IDIOMA(idioma).add(PRIVACIDADE[idioma]);
    const problemas = [];
    for (const chave of chaves) {
      for (const [, nome] of (textos[chave] ?? '').matchAll(/(?<![\p{L}\d<:/])\/([a-z_]+)/gu)) {
        if (!certos.has(nome)) problemas.push(`${chave}: /${nome}`);
      }
    }
    assert.deepEqual(problemas, []);
  });

  test(`[${idioma}] a planilha tem oito colunas`, () => {
    assert.equal(textos.exportar_colunas.split(';').length, 8);
  });

  if (idioma !== 'pt') {
    test(`[${idioma}] está traduzido`, () => {
      const iguais = chaves.filter((c) => pt[c].replace(/\{.*?\}|<.*?>/g, '').length > 14 && textos[c] === pt[c]);
      assert.deepEqual(iguais, []);
      const emPortugues = chaves.filter((c) => /\b(não|você|mensagem|mensagens|apagad[ao]s?)\b/i.test(textos[c] ?? ''));
      assert.deepEqual(emPortugues, []);
      assert.equal(textos.exportar_fuso, 'UTC');
    });
  }
}

test('escolhe a forma certa do plural', () => {
  assert.deepEqual([0, 1, 2, 5].map((n) => formaDoPlural('pt', n)), [1, 0, 1, 1]);
  assert.deepEqual([1, 2, 4, 5, 11, 12, 14, 20, 21, 22, 25, 101, 111, 112].map((n) => formaDoPlural('ru', n)), [0, 1, 1, 2, 2, 2, 2, 2, 0, 1, 2, 0, 2, 2]);
});

test('o que a pessoa escreve nunca vira formatação', () => {
  const t = tradutor('pt');
  const x = t('ap_uma', { nome: '<b>{n}</b> *oi*' });
  assert.equal(x.t, '🗑 <b>{n}</b> *oi* · mensagem apagada');
});
