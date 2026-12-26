// As telas do robô: cada função devolve o texto e os botões. Nenhuma delas muda dados.
import { DIA } from '../dados/repositorio.js';
import { IDIOMAS, NOMES_DOS_IDIOMAS } from '../idiomas/motor.js';
import { Texto } from './texto.js';
import { botao, corpoEmTexto, teclado } from './avisos.js';

export const PRAZOS = [1, 7, 30, 90, 0];
export const DIAS_PARA_DEVOLVER = 14;
/** Mude a data quando mudar a privacidade ou os termos: quem apoia confirma de novo. */
export const VERSAO_DOS_TEXTOS = Date.UTC(2026, 11, 25, 12);

const NO_HISTORICO = 6;
const NAS_CONVERSAS = 8;

const O_QUE = { t: undefined, a: 'apagadas', e: 'editadas' };
const TIPOS = {
  '-': { nome: 'hist_tipo_todos' },
  x: { nome: 'hist_tipo_textos', lista: ['texto'] },
  v: { nome: 'hist_tipo_visuais', lista: ['foto', 'foto_viva', 'video', 'gif', 'redondo', 'paga'] },
  s: { nome: 'hist_tipo_audios', lista: ['voz', 'audio'] },
  f: { nome: 'hist_tipo_arquivos', lista: ['arquivo'] },
  o: {
    nome: 'hist_tipo_outros',
    lista: [
      'figurinha', 'contato', 'local', 'lugar', 'enquete', 'lista', 'dado', 'jogo', 'historia', 'widget', 'fatura',
      'sorteio', 'outro',
    ],
  },
};
const PERIODOS = ['0', '1', '7', '30'];

const seguinte = (lista, atual) => lista[(lista.indexOf(atual) + 1) % lista.length];
const marca = (ligado) => (ligado ? '✅' : '⬜');
const curto = (x, maximo) => Texto.de(x).cortar(maximo).t;
export const emPares = (lista, por = 2) =>
  lista.reduce((linhas, item, i) => (i % por ? linhas.at(-1).push(item) : linhas.push([item]), linhas), []);

export const nomeDoPrazo = (t, dias) => (dias ? t.s('prazo_dias', { n: dias }) : t.s('prazo_sem_conteudo'));

export function criarTelas(r) {
  const { repo } = r;
  const voltar = (t, para = 'i') => [botao(t.s('b_voltar'), para)];
  const compartilhar = (t) => ({
    text: t.s('b_compartilhar'),
    url: `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${r.eu.username}`)}&text=${encodeURIComponent(t.s('compartilhar_texto'))}`,
  });

  function inicio(u) {
    const t = r.t(u);
    const ligada = repo.conexaoAtiva(u.id);
    const doDono = r.ehDono(u.id) ? [[botao('🛠 Painel do dono', 'o')]] : [];
    if (!ligada && repo.paradaDe(u.id)) {
      return {
        texto: t('inicio_pausado', { marca: r.marca }),
        teclado: teclado([[botao(t.s('b_voltar_a_guardar'), 'vg')], [botao(t.s('b_ajuda'), 'aj')], ...doDono]),
      };
    }
    if (!ligada && !repo.listarConversas(u.id, 0, 1).total) {
      return {
        texto: t('inicio_novo', { marca: r.marca }),
        teclado: teclado([
          [botao(t.s('b_ligar'), 'li')],
          [botao(t.s('b_grupos'), 'g'), botao(t.s('b_idioma'), 'l')],
          [botao(t.s('b_ajuda'), 'aj'), botao(t.s('b_privacidade'), 'pr')],
          [compartilhar(t)],
          ...doDono,
        ]),
      };
    }
    // Quem só usa em grupos, ou desligou há pouco, continua com o menu inteiro.
    const contas = { marca: r.marca, a: u.total_apagadas, e: u.total_editadas };
    const guardando = u.dias_guardar === 0 ? 'guardando_sem_conteudo' : u.so_escolhidas ? 'guardando_escolhidas' : 'guardando_tudo';
    const texto = ligada ? t('inicio_ligado', { ...contas, guardando: t(guardando) }) : t('inicio_desligado', contas);
    const selo = r.apoio.seloDe(repo.totalApoiado(u.id).estrelas);
    if (selo) texto.linha(2).escrever(t('inicio_selo', { selo: selo.emoji, nome: t.s(selo.nome) }));
    return {
      texto,
      teclado: teclado([
        ...(ligada ? [] : [[botao(t.s('b_ligar'), 'li')]]),
        [botao(t.s('b_historico'), 'h:t:0:-:0:0'), botao(t.s('b_conversas'), 'c:0')],
        [botao(t.s('b_grupos'), 'g'), botao(t.s('b_numeros'), 'n')],
        [botao(t.s('b_ajustes'), 'a'), botao(t.s('b_dados'), 'd')],
        [botao(t.s('b_apoiar'), 'ap'), botao(t.s('b_ajuda'), 'aj')],
        [compartilhar(t)],
        ...doDono,
      ]),
    };
  }

  /** `reserva`: os mesmos botões sem o atalho das Configurações, se o Telegram não aceitar esse tipo de link. */
  function ligar(u) {
    const t = r.t(u);
    const robo = r.eu.username;
    const botoes = (comAtalho) => ({
      inline_keyboard: [
        [{ text: t.s('b_copiar', { robo }), copy_text: { text: `@${robo}` } }],
        ...(comAtalho ? [[{ text: t.s('b_abrir_perfil'), url: 'tg://settings/edit_profile' }]] : []),
        [botao(t.s('b_ja_liguei'), 'lj')],
        voltar(t),
      ],
    });
    return { texto: t('ligar'), teclado: botoes(true), reserva: botoes(false) };
  }

  // ------------------------------------------------------------------ histórico

  function historico(u, oque = 't', chat = 0, tipo = '-', periodo = '0', pagina = 0) {
    const t = r.t(u);
    const agora = r.agora();
    const filtro = {
      usuario: u.id,
      oque: O_QUE[oque],
      chat,
      tipos: TIPOS[tipo].lista,
      desde: Number(periodo) ? agora - Number(periodo) * DIA : 0,
      incluirMinhas: u.incluir_minhas === 1,
    };
    let { total, itens } = repo.historico(filtro, pagina, NO_HISTORICO);
    const paginas = Math.max(1, Math.ceil(total / NO_HISTORICO));
    if (pagina >= paginas) {
      pagina = paginas - 1;
      ({ total, itens } = repo.historico(filtro, pagina, NO_HISTORICO));
    }
    const texto = t('hist_titulo', { n: total });
    const nomes = new Map();
    const conversaDe = (id) => {
      if (!nomes.has(id)) nomes.set(id, repo.conversa(u.id, id)?.perfil.n ?? '?');
      return nomes.get(id);
    };
    if (chat) texto.linha().escrever(t('hist_de', { nome: curto(conversaDe(chat), 60) }));
    const para = (mudar) => {
      const f = { oque, chat, tipo, periodo, pagina: 0, ...mudar };
      return `h:${f.oque}:${f.chat}:${f.tipo}:${f.periodo}:${f.pagina}`;
    };
    if (!total) {
      const filtrado = oque !== 't' || chat || tipo !== '-' || periodo !== '0';
      texto.linha(2).escrever(t(filtrado ? 'hist_vazio_filtro' : 'hist_vazio'));
    }
    const numeros = [];
    itens.forEach((m, i) => {
      const n = pagina * NO_HISTORICO + i + 1;
      const c = repo.versaoAtual(m).conteudo;
      const sinais = `${m.apagada_em ? '🗑' : ''}${m.editada_em ? '✏️' : ''}`;
      const nome = conversaDe(m.chat_id);
      const quem = m.minha ? t.s('hist_minha', { nome }) : c.a ? `${c.a.n} · ${nome}` : nome;
      texto.linha(2).negrito(`${n}.`).escrever(` ${sinais} `).negrito(curto(quem, 60));
      texto.escrever(' · ').escrever(t.quando(m.quando, agora)).linha();
      texto.escrever(curto(corpoEmTexto(c, t).t.replaceAll('\n', ' '), 90));
      numeros.push(botao(String(n), `+hv:${m.id}`));
    });
    if (total) texto.linha(2).marcar('italic', t('hist_pagina', { p: pagina + 1, t: paginas }));
    const escolha = (codigo, nome) => botao(`${codigo === oque ? '• ' : ''}${t.s(nome)}`, para({ oque: codigo }));
    const linhas = [
      numeros,
      [
        ...(pagina > 0 ? [botao(t.s('b_anterior'), para({ pagina: pagina - 1 }))] : []),
        ...(pagina < paginas - 1 ? [botao(t.s('b_proxima'), para({ pagina: pagina + 1 }))] : []),
      ],
      [escolha('t', 'hist_tudo'), escolha('a', 'hist_apagadas'), escolha('e', 'hist_editadas')],
      [
        botao(t.s('hist_tipo', { tipo: t.s(TIPOS[tipo].nome) }), para({ tipo: seguinte(Object.keys(TIPOS), tipo) })),
        botao(
          t.s('hist_periodo', {
            periodo: periodo === '0' ? t.s('hist_periodo_tudo') : t.s('hist_periodo_dias', { n: Number(periodo) }),
          }),
          para({ periodo: seguinte(PERIODOS, periodo) }),
        ),
      ],
      ...(chat ? [[botao(t.s('hist_todas_conversas'), para({ chat: 0 }))]] : []),
      voltar(t, chat ? `cv:${chat}` : 'i'),
    ];
    return { texto, teclado: teclado(linhas) };
  }

  /** Só aceita filtros que existem: o conteúdo de um botão pode ser forjado. */
  function historicoPedido(u, partes) {
    const [oque, chat, tipo, periodo, pagina] = partes;
    if (!Object.hasOwn(O_QUE, oque) || !Object.hasOwn(TIPOS, tipo) || !PERIODOS.includes(periodo)) return undefined;
    if (!/^-?\d{1,16}$/.test(chat) || !/^\d{1,6}$/.test(pagina)) return undefined;
    return historico(u, oque, Number(chat), tipo, periodo, Number(pagina));
  }

  // ------------------------------------------------------------------ conversas

  function conversas(u, pagina = 0) {
    const t = r.t(u);
    let { total, itens } = repo.listarConversas(u.id, pagina, NAS_CONVERSAS);
    const paginas = Math.max(1, Math.ceil(total / NAS_CONVERSAS));
    if (pagina >= paginas) {
      pagina = paginas - 1;
      ({ total, itens } = repo.listarConversas(u.id, pagina, NAS_CONVERSAS));
    }
    if (!total) return { texto: t('conversas_vazio'), teclado: teclado([voltar(t)]) };
    const botoes = itens.map((c) => {
      const sinais = [
        c.chat_id < 0 ? '👥' : '',
        c.regra === 'guardar' ? '📌' : '',
        c.regra === 'ignorar' ? '🚫' : '',
        c.calada ? '🔕' : '',
        c.sem_prazo ? '♾' : '',
      ].join('');
      return botao(`${sinais}${sinais ? ' ' : ''}${curto(c.perfil.n, 40)}`, `cv:${c.chat_id}`);
    });
    return {
      texto: t('conversas', { n: total }),
      teclado: teclado([
        ...emPares(botoes),
        [
          ...(pagina > 0 ? [botao(t.s('b_anterior'), `c:${pagina - 1}`)] : []),
          ...(pagina < paginas - 1 ? [botao(t.s('b_proxima'), `c:${pagina + 1}`)] : []),
        ],
        voltar(t),
      ]),
    };
  }

  function conversa(u, chat) {
    const t = r.t(u);
    const c = repo.conversa(u.id, chat);
    if (!c) return { texto: t('cv_sumiu'), teclado: teclado([voltar(t, 'c:0')]) };
    const n = repo.contarDaConversa(u.id, chat);
    const guardando = r.guarda.guardando({ ...u, bloqueou_em: null }, c);
    const texto = t('conversa', { nome: curto(c.perfil.n, 100), g: n.guardadas, a: n.apagadas, e: n.editadas });
    if (!guardando) texto.linha(2).escrever(t('conversa_ignorada'));
    if (c.sem_prazo) texto.linha(2).escrever(t('conversa_sem_prazo'));
    const noGrupo = chat < 0 && repo.grupo(chat)?.usuario_id === u.id;
    return {
      texto,
      teclado: teclado([
        [botao(t.s('cv_avisos', { v: marca(!c.calada) }), `ca:${chat}`)],
        [botao(t.s('cv_guardar', { v: marca(guardando) }), `cg:${chat}`)],
        [botao(t.s('cv_sem_prazo', { v: marca(c.sem_prazo) }), `cs:${chat}`)],
        [botao(t.s('cv_historico'), `h:t:${chat}:-:0:0`)],
        [botao(t.s('cv_exportar'), `ce:${chat}`)],
        ...(n.guardadas ? [[botao(t.s('cv_apagar'), `cx:${chat}`)]] : []),
        ...(noGrupo ? [[botao(t.s('cv_sair_grupo'), `cq:${chat}`)]] : []),
        voltar(t, 'c:0'),
      ]),
    };
  }

  function apagarConversa(u, chat) {
    const t = r.t(u);
    const c = repo.conversa(u.id, chat);
    if (!c) return conversa(u, chat);
    const n = repo.contarDaConversa(u.id, chat).guardadas;
    return {
      texto: t('cv_apagar_certeza', { nome: curto(c.perfil.n, 60), n }),
      teclado: teclado([[{ ...botao(t.s('cv_apagar_sim'), `cy:${chat}`), style: 'danger' }], voltar(t, `cv:${chat}`)]),
    };
  }

  function grupos(u) {
    const t = r.t(u);
    const lista = repo.gruposDe(u.id);
    const texto = t('grupos');
    if (lista.length) texto.linha(2).escrever(t('grupos_lista'));
    return {
      texto,
      teclado: {
        inline_keyboard: [
          ...lista.slice(0, 20).map((g) => [botao(`👥 ${curto(g.conversa.perfil.n, 40)}`, `cv:${g.chat_id}`)]),
          [{ text: t.s('b_adicionar_grupo'), url: `https://t.me/${r.eu.username}?startgroup=aqui` }],
          voltar(t),
        ],
      },
    };
  }

  // ------------------------------------------------------------------ números e ajustes

  function numeros(u) {
    const t = r.t(u);
    const { geral, conversas: mais, tipos } = repo.numerosDe(u.id);
    const texto = t('numeros', {
      a: u.total_apagadas,
      e: u.total_editadas,
      g: geral.guardadas,
      data: t.dia(u.criado_em),
    });
    if (mais.length) {
      texto.linha(2).escrever(t('numeros_quem'));
      for (const c of mais) {
        texto.linha().escrever(`• ${curto(c.conversa.perfil.n, 40)}: 🗑 ${t.numero(c.apagadas)} · ✏️ ${t.numero(c.editadas)}`);
      }
    }
    if (tipos.length) {
      texto.linha(2).escrever(t('numeros_oque'));
      for (const x of tipos) texto.linha().escrever(`• ${t.s(`tipo_${x.tipo}`)}: ${t.numero(x.n)}`);
    }
    return { texto, teclado: teclado([[botao(t.s('b_apoiar'), 'ap'), compartilhar(t)], voltar(t)]) };
  }

  function ajustes(u) {
    const t = r.t(u);
    return {
      texto: t('ajustes'),
      teclado: teclado([
        [botao(t.s('aj_apagadas', { v: marca(u.avisar_apagadas) }), 'a1')],
        [botao(t.s('aj_editadas', { v: marca(u.avisar_editadas) }), 'a2')],
        [botao(t.s('aj_minhas', { v: marca(u.incluir_minhas) }), 'a3')],
        [botao(t.s('aj_som', { v: marca(!u.sem_som) }), 'a4')],
        [botao(t.s('aj_escolhidas', { v: marca(u.so_escolhidas) }), 'a5')],
        [botao(t.s('aj_lembrar', { v: marca(u.lembrar_apoio) }), 'a6')],
        [botao(t.s('aj_prazo', { prazo: nomeDoPrazo(t, u.dias_guardar) }), 'p')],
        [botao(t.s('b_idioma'), 'l')],
        voltar(t),
      ]),
    };
  }

  function prazo(u) {
    const t = r.t(u);
    const opcao = (d) => botao(`${d === u.dias_guardar ? '✅ ' : ''}${nomeDoPrazo(t, d)}`, `p:${d}`);
    return { texto: t('prazo'), teclado: teclado([...emPares(PRAZOS.map(opcao)), voltar(t, 'a')]) };
  }

  function prazoCerteza(u, dias, n) {
    const t = r.t(u);
    return {
      texto: t('prazo_certeza', { prazo: nomeDoPrazo(t, dias), n }),
      teclado: teclado([[{ ...botao(t.s('prazo_sim'), `py:${dias}`), style: 'danger' }], voltar(t, 'p')]),
    };
  }

  function idioma(u) {
    const t = r.t(u);
    const opcao = (i) => botao(`${i === u.idioma ? '✅ ' : ''}${NOMES_DOS_IDIOMAS[i]}`, `l:${i}`);
    return { texto: t('idioma'), teclado: teclado([...emPares(IDIOMAS.map(opcao)), voltar(t)]) };
  }

  // ------------------------------------------------------------------ dados, ajuda e textos longos

  function dados(u) {
    const t = r.t(u);
    return {
      texto: t('dados'),
      teclado: teclado([
        [botao(t.s('dados_baixar'), 'db')],
        [botao(t.s('dados_apagar'), 'dx')],
        voltar(t),
      ]),
    };
  }

  function dadosCerteza(u) {
    const t = r.t(u);
    return {
      texto: t('dados_certeza'),
      teclado: teclado([[{ ...botao(t.s('dados_apagar_sim'), 'dy'), style: 'danger' }], voltar(t, 'd')]),
    };
  }

  function ajuda(u) {
    const t = r.t(u);
    return {
      texto: t('ajuda'),
      teclado: teclado([
        [botao(t.s('b_suporte'), 's')],
        [botao(t.s('b_privacidade'), 'pr'), botao(t.s('b_termos'), 'te')],
        voltar(t),
      ]),
    };
  }

  const privacidade = (u) => {
    const t = r.t(u);
    return {
      texto: t('privacidade', { data: t.dia(VERSAO_DOS_TEXTOS) }),
      teclado: teclado([[botao(t.s('b_dados'), 'd'), botao(t.s('b_termos'), 'te')], voltar(t)]),
    };
  };

  const termos = (u) => {
    const t = r.t(u);
    return {
      texto: t('termos', { marca: r.marca, dias: DIAS_PARA_DEVOLVER, data: t.dia(VERSAO_DOS_TEXTOS) }),
      teclado: teclado([[botao(t.s('b_privacidade'), 'pr')], voltar(t)]),
    };
  };

  return {
    inicio, ligar, historico, historicoPedido, conversas, conversa, apagarConversa, grupos, numeros, ajustes, prazo,
    prazoCerteza, idioma, dados, dadosCerteza, ajuda, privacidade, termos,
  };
}
