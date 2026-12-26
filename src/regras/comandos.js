// A conversa direta com a pessoa: comandos, botões e o que ela escreve para o robô.
import { DIA, HORA } from '../dados/repositorio.js';
import { IDIOMAS } from '../idiomas/motor.js';
import { VALOR_MAXIMO, valorValido } from './apoio.js';
import {
  botao, mensagem, MIDIAS_POR_PEDIDO, mostrarGuardada, mostrarVersoes, passosDeMidias, teclado, temArquivo,
} from './avisos.js';
import { ehServico } from './conteudo.js';
import { nomeDoPrazo, PRAZOS } from './telas.js';

const comando = (acao, pt, en, es, ...outros) => ({
  acao,
  nomes: { pt, en, es, ru: en },
  todos: [pt, en, es, ...outros],
});

/** Os que aparecem no menu, com o nome em cada idioma. Todos os nomes funcionam em qualquer idioma. */
export const COMANDOS = [
  comando('start', 'start', 'start', 'start', 'inicio', 'menu'),
  comando('historico', 'historico', 'history', 'historial'),
  comando('conversas', 'conversas', 'chats', 'chats'),
  comando('grupos', 'grupos', 'groups', 'grupos'),
  comando('ajustes', 'ajustes', 'settings', 'ajustes', 'configuracoes', 'retention', 'prazo'),
  comando('numeros', 'numeros', 'stats', 'estadisticas', 'estatisticas'),
  comando('apoiar', 'apoiar', 'donate', 'apoyar', 'donar', 'doar', 'stars'),
  comando('meusdados', 'meusdados', 'mydata', 'misdatos', 'my_data'),
  comando('ajuda', 'ajuda', 'help', 'ayuda'),
  comando('privacidade', 'privacy', 'privacy', 'privacy', 'privacidade', 'privacidad'),
  comando('termos', 'termos', 'terms', 'terminos'),
  comando('suporte', 'suporte', 'support', 'soporte'),
  comando('paysupport', 'paysupport', 'paysupport', 'paysupport'),
];
export const FORA_DO_MENU = [
  comando('ligar', 'ligar', 'connect', 'conectar'),
  comando('idioma', 'idioma', 'language', 'idioma', 'lang'),
  comando('cancelar', 'cancelar', 'cancel', 'cancelar'),
  comando('dono', 'dono', 'dono', 'dono', 'painel'),
];
const ACAO_DO_COMANDO = new Map([...COMANDOS, ...FORA_DO_MENU].flatMap((c) => c.todos.map((nome) => [nome, c.acao])));

const COMANDO = /^\/([a-z0-9_]+)(?:@(\w+))?(?:\s+([\s\S]*))?$/i;
/** Lê "/comando@robo resto". Devolve undefined se for para outro robô ou não for comando. */
export function lerComando(texto, robo) {
  const partes = COMANDO.exec(texto ?? '');
  if (!partes || (partes[2] && partes[2].toLowerCase() !== robo.toLowerCase())) return undefined;
  return { nome: partes[1].toLowerCase(), resto: (partes[3] ?? '').trim() };
}

const VALE_POR = HORA;
const SUPORTE_MAXIMO = 2000;
const SUPORTES_POR_DIA = 5;
const TOQUES = { quantos: 20, janela: 10_000 };
const ENTRE_NAO_ENTENDI = 5000;
const VALOR = /^\s*(\d{1,6})\s*(?:stars?|⭐️?)?\s*$/iu;
const AJUSTES = {
  a1: 'avisar_apagadas', a2: 'avisar_editadas', a3: 'incluir_minhas', a4: 'sem_som', a5: 'so_escolhidas', a6: 'lembrar_apoio',
};

const numero = (x, regra) => (regra.test(x ?? '') ? Number(x) : undefined);
const conversaDe = (x) => numero(x, /^-?\d{1,16}$/);
const inteiro = (x) => numero(x, /^\d{1,15}$/);

export function criarComandos(r) {
  const { repo, telas, apoio } = r;
  const toques = new Map();
  const naoEntendi = new Map();

  // ------------------------------------------------------------------ mostrar e responder

  /** Troca a tela no lugar; se não der (mensagem antiga demais), manda uma nova. */
  function mostrar(u, tela, { q, nova = false } = {}) {
    const { texto, teclado: botoes, reserva } = tela;
    const m = q?.message;
    const jeitos = reserva ? [botoes, reserva] : [botoes];
    const novas = jeitos.map((k) => mensagem(texto, { teclado: k }));
    const trocas =
      nova || !m || m.date === 0
        ? []
        : novas.map((passo) => ({ m: 'editMessageText', p: { ...passo.p, message_id: m.message_id } }));
    const [primeiro, ...ou] = [...trocas, ...novas];
    const lote = trocas.length ? `tela:${m.message_id}` : null;
    // Tocou de novo antes de a tela anterior sair: só a última interessa.
    if (lote) repo.descartarLote(u.chat_id, lote);
    r.enviar(u.chat_id, [{ ...primeiro, ou }], { prioridade: 0, lote });
  }

  function responder(q, texto, alerta = false) {
    const p = { callback_query_id: q.id };
    if (texto) Object.assign(p, { text: String(texto).slice(0, 200), show_alert: alerta });
    r.depois(async () => {
      try {
        await r.api.chamar('answerCallbackQuery', p, { prazo: 10_000 });
      } catch {
        // O toque venceu (o robô estava fora do ar): a tela muda do mesmo jeito.
      }
    });
  }

  /** Segura quem toca ou escreve sem parar. */
  function dentroDoRitmo(id) {
    const agora = r.agora();
    let x = toques.get(id);
    if (!x || agora - x.desde >= TOQUES.janela) {
      x = { desde: agora, quantos: 0 };
      toques.set(id, x);
    }
    x.quantos += 1;
    return x.quantos <= TOQUES.quantos;
  }

  function limpar(agora) {
    for (const [id, x] of toques) if (agora - x.desde >= TOQUES.janela) toques.delete(id);
    for (const [id, em] of naoEntendi) if (agora - em >= ENTRE_NAO_ENTENDI) naoEntendi.delete(id);
  }

  function pessoa(de, chat) {
    const u = r.conhecer(de, chat);
    if (!u.bloqueou_em) return u;
    repo.marcarBloqueio(u.id, null);
    return repo.usuario(u.id);
  }

  const cancelar = (t, para) => teclado([[botao(t.s('b_cancelar'), para)]]);

  // ------------------------------------------------------------------ ações usadas por comando e por botão

  function abrirLigar(u) {
    return repo.conexaoAtiva(u.id) || repo.paradaDe(u.id) ? telas.inicio(u) : telas.ligar(u);
  }

  function abrirSuporte(u, dizer) {
    const t = r.t(u);
    if (repo.contarAtendimentos(u.id, r.agora() - DIA) >= SUPORTES_POR_DIA) {
      if (dizer) {
        dizer(t.s('suporte_limite'), true);
        return null;
      }
      return { texto: t('suporte_limite') };
    }
    repo.esperar(u.id, 'suporte', {}, r.agora() + VALE_POR);
    return { texto: t('suporte'), teclado: cancelar(t, 'i') };
  }

  function abrirValor(u) {
    const t = r.t(u);
    repo.esperar(u.id, 'valor', { mensal: false }, r.agora() + VALE_POR);
    return { texto: t('apoio_valor', { max: VALOR_MAXIMO }), teclado: cancelar(t, 'ap') };
  }

  // ------------------------------------------------------------------ botões
  // Cada um devolve a tela a mostrar, `null` se já resolveu, ou undefined se o botão não vale.

  const BOTOES = {
    i: ({ u }) => telas.inicio(u),
    li: ({ u }) => abrirLigar(u),
    lj: ({ u, t, dizer }) => {
      if (!repo.conexaoAtiva(u.id)) {
        if (repo.paradaDe(u.id)) return telas.inicio(u);
        dizer(t.s('ligar_ainda_nao'), true);
        return null;
      }
      dizer(t.s('ligar_ja_esta'));
      return telas.inicio(u);
    },
    vg: ({ u, trocar }) => {
      r.ligacao.voltarAGuardar(u, trocar);
      return null;
    },

    h: ({ u, partes }) => (partes.length === 5 ? telas.historicoPedido(u, partes) : undefined),
    hv: (x) => abrirGuardada(x, mostrarGuardada, (m) => m.apagada_em || m.editada_em),
    ve: (x) => abrirGuardada(x, mostrarVersoes, (m) => m.versoes > 1),
    mx: receberMidias,

    c: ({ u, partes }) => {
      const pagina = numero(partes[0], /^\d{1,6}$/);
      return pagina === undefined ? undefined : telas.conversas(u, pagina);
    },
    cv: comConversa(({ u, chat }) => telas.conversa(u, chat)),
    ca: comConversa(({ u, chat, conversa }) => {
      repo.ajustarConversa(u.id, chat, 'calada', conversa.calada ? 0 : 1);
      return telas.conversa(u, chat);
    }),
    cg: comConversa(({ u, chat, conversa }) => {
      const guarda = r.guarda.guardando(u, conversa);
      const regra = guarda ? (u.so_escolhidas ? 'padrao' : 'ignorar') : u.so_escolhidas ? 'guardar' : 'padrao';
      repo.ajustarConversa(u.id, chat, 'regra', regra);
      return telas.conversa(u, chat);
    }),
    cs: comConversa(({ u, chat, conversa, agora }) => {
      repo.mudarSemPrazo(u.id, chat, !conversa.sem_prazo, u.dias_guardar, agora);
      return telas.conversa(u, chat);
    }),
    ce: comConversa(({ u, t, chat, dizer }) => {
      if (!repo.contarDaConversa(u.id, chat).guardadas) dizer(t.s('exportar_vazio'), true);
      else {
        r.exportar.pedir(u, chat);
        dizer(t.s('exportar_a_caminho'));
      }
      return null;
    }),
    cx: comConversa(({ u, chat }) => telas.apagarConversa(u, chat)),
    cy: comConversa(({ u, t, chat, dizer }) => {
      repo.apagarMensagensDaConversa(u.id, chat);
      dizer(t.s('cv_apagada'));
      return telas.conversa(u, chat);
    }),
    cq: comConversa(({ u, chat }) => {
      r.grupos.sair(u, chat);
      return telas.grupos(u);
    }),
    g: ({ u }) => telas.grupos(u),

    a: ({ u }) => telas.ajustes(u),
    ...Object.fromEntries(Object.entries(AJUSTES).map(([codigo, campo]) => [codigo, (x) => mudarAjuste(x, campo)])),
    p: ({ u, t, partes, dizer, agora }) => {
      if (!partes.length) return telas.prazo(u);
      const dias = prazoEscolhido(partes);
      if (dias === undefined) return undefined;
      if (dias === u.dias_guardar) return telas.ajustes(u);
      const saem = repo.contarForaDoPrazo(u.id, dias, agora);
      return saem ? telas.prazoCerteza(u, dias, saem) : mudarPrazo(u, t, dias, dizer);
    },
    py: ({ u, t, partes, dizer }) => {
      const dias = prazoEscolhido(partes);
      return dias === undefined ? undefined : mudarPrazo(u, t, dias, dizer);
    },
    l: ({ u, partes }) => {
      if (!partes.length) return telas.idioma(u);
      if (!IDIOMAS.includes(partes[0])) return undefined;
      repo.escolherIdioma(u.id, partes[0]);
      return telas.inicio(repo.usuario(u.id));
    },
    n: ({ u }) => telas.numeros(u),

    d: ({ u }) => telas.dados(u),
    db: ({ u, t, dizer }) => {
      r.exportar.pedir(u, null, { comFicha: true });
      dizer(t.s('exportar_a_caminho'));
      return null;
    },
    dx: ({ u }) => telas.dadosCerteza(u),
    dy: ({ u, t }) => {
      r.ligacao.apagarTudo(u);
      return { texto: t('dados_apagados') };
    },
    aj: ({ u }) => telas.ajuda(u),
    pr: ({ u }) => telas.privacidade(u),
    te: ({ u }) => telas.termos(u),

    s: ({ u, dizer }) => abrirSuporte(u, dizer),
    sp: ({ u }) => apoio.telaPagamentos(u),
    sd: ({ u, partes }) => devolucao(u, partes, false),
    sy: ({ u, partes }) => devolucao(u, partes, true),

    ap: ({ u }) => apoio.tela(u),
    ao: ({ u }) => abrirValor(u),
    am: ({ u }) => apoio.telaMensal(u),
    av: ({ u, partes }) => pagar(partes, (n) => apoio.cobrar(u, n, false) ?? null),
    mv: ({ u, partes }) => pagar(partes, (n) => apoio.cobrar(u, n, true) ?? null),
    at: ({ u, partes }) => {
      if (partes.length !== 2 || !/^[01]$/.test(partes[1])) return undefined;
      return pagar(partes.slice(0, 1), (n) => apoio.aceitarTermos(u, n, partes[1] === '1') ?? apoio.tela(repo.usuario(u.id)));
    },
    ar: ({ u, trocar }) => {
      apoio.cancelarMensal(u, trocar);
      return null;
    },
    ax: ({ u }) => apoio.telaRecibos(u),
    an: ({ u, t }) => {
      repo.ajustarUsuario(u.id, 'lembrar_apoio', 0);
      return { texto: t('nao_lembrar_feito') };
    },
  };

  /** Só segue se a conversa for mesmo desta pessoa. */
  function comConversa(fazer) {
    return (x) => {
      const chat = conversaDe(x.partes[0]);
      if (chat === undefined || x.partes.length !== 1) return undefined;
      const conversa = repo.conversa(x.u.id, chat);
      return conversa ? fazer({ ...x, chat, conversa }) : telas.conversa(x.u, chat);
    };
  }

  function abrirGuardada({ u, t, partes, dizer }, montar, vale) {
    const id = inteiro(partes[0]);
    if (id === undefined) return undefined;
    const m = repo.mensagemDe(u.id, id);
    if (!m || !vale(m)) {
      dizer(t.s('hist_sumiu'), true);
      return null;
    }
    const dados = { m, versoes: repo.versoes(m), conversa: repo.conversa(u.id, m.chat_id) };
    r.enviar(u.chat_id, montar(r.alertas.contexto(u), dados), { prioridade: 1 });
    return null;
  }

  function receberMidias({ u, t, partes, dizer }) {
    const id = inteiro(partes[0]);
    if (id === undefined) return undefined;
    const e = repo.exclusaoDe(u.id, id);
    const lote = `midias:${id}`;
    if (e && repo.temEnvio(u.chat_id, lote)) return null;
    const itens = e
      ? repo
          .mensagensDaExclusao(id)
          .map((m) => ({ m, c: repo.versaoAtual(m).conteudo }))
          .filter((x) => temArquivo(x.c))
          .slice(0, MIDIAS_POR_PEDIDO)
      : [];
    if (!itens.length) {
      dizer(t.s('hist_sumiu'), true);
      return null;
    }
    const conversa = repo.conversa(u.id, e.chat_id);
    const mostrarAutor = conversa.chat_id < 0 || itens.some((x) => x.m.minha);
    const passos = passosDeMidias({ ...r.alertas.contexto(u), som: false }, itens, { mostrarAutor, nome: conversa.perfil.n });
    r.enviar(u.chat_id, passos, { prioridade: 4, lote });
    return null;
  }

  function mudarAjuste({ u, t, dizer }, campo) {
    const ligar = u[campo] ? 0 : 1;
    repo.ajustarUsuario(u.id, campo, ligar);
    if (ligar && campo === 'incluir_minhas') dizer(t.s('minhas_ligado'));
    if (ligar && campo === 'so_escolhidas') dizer(t.s('escolhidas_ligado'), true);
    return telas.ajustes(repo.usuario(u.id));
  }

  function prazoEscolhido(partes) {
    const dias = partes.length === 1 ? inteiro(partes[0]) : undefined;
    return PRAZOS.includes(dias) ? dias : undefined;
  }

  function mudarPrazo(u, t, dias, dizer) {
    repo.mudarGuarda(u.id, dias, r.agora());
    dizer(t.s('prazo_mudou', { prazo: nomeDoPrazo(t, dias) }));
    return telas.ajustes(repo.usuario(u.id));
  }

  function devolucao(u, partes, certeza) {
    const id = partes.length === 1 ? inteiro(partes[0]) : undefined;
    return id === undefined ? undefined : apoio.pedirDevolucao(u, id, certeza);
  }

  function pagar(partes, fazer) {
    const n = partes.length === 1 ? inteiro(partes[0]) : undefined;
    return valorValido(n) ? fazer(n) : undefined;
  }

  /** A pessoa tocou em um botão. O conteúdo pode ser forjado: nada aqui confia nele. */
  function tocar(q) {
    const m = q.message;
    if (m?.chat?.type !== 'private' || m.chat.id !== q.from.id || typeof q.data !== 'string') {
      responder(q);
      return;
    }
    if (!dentroDoRitmo(q.from.id)) return;
    const u = pessoa(q.from, m.chat.id);
    const t = r.t(u);
    const nova = q.data.startsWith('+');
    const [codigo, ...partes] = q.data.slice(nova ? 1 : 0).split(':');
    const trocar = (tela) => mostrar(u, tela, { q, nova });
    let fala;
    const dizer = (texto, alerta) => {
      fala = [texto, alerta];
    };
    let tela;
    if (codigo.startsWith('o') && r.painel.ehDono(u.id)) tela = r.painel.tocar(u, codigo, partes, trocar);
    else if (Object.hasOwn(BOTOES, codigo)) {
      repo.pararDeEsperar(u.id);
      tela = BOTOES[codigo]({ u, t, partes, trocar, dizer, agora: r.agora() });
    }
    if (tela === undefined) dizer(t.s('botao_antigo'), true);
    else if (tela) trocar(tela);
    responder(q, ...(fala ?? []));
  }

  // ------------------------------------------------------------------ comandos

  const ACOES = {
    start: (u, resto) => iniciar(u, resto),
    historico: (u) => telas.historico(u),
    conversas: (u) => telas.conversas(u),
    grupos: (u) => telas.grupos(u),
    ajustes: (u) => telas.ajustes(u),
    numeros: (u) => telas.numeros(u),
    apoiar: (u) => apoio.tela(u),
    meusdados: (u) => telas.dados(u),
    ajuda: (u) => telas.ajuda(u),
    privacidade: (u) => telas.privacidade(u),
    termos: (u) => telas.termos(u),
    suporte: (u) => abrirSuporte(u),
    paysupport: (u) => apoio.telaPagamentos(u),
    ligar: (u) => abrirLigar(u),
    idioma: (u) => telas.idioma(u),
    dono: (u) => (r.painel.ehDono(u.id) ? r.painel.tocar(u, 'o', []) : undefined),
  };

  function iniciar(u, resto) {
    const t = r.t(u);
    const conversa = /^bizChat(-?\d{1,16})$/.exec(resto);
    if (conversa) {
      const chat = Number(conversa[1]);
      if (repo.conversa(u.id, chat)) return telas.conversa(u, chat);
      return { texto: t('cv_nova'), teclado: teclado([[botao(t.s('b_conversas'), 'c:0')], [botao(t.s('b_inicio'), 'i')]]) };
    }
    if (resto === 'apoiar') return apoio.tela(u);
    if (resto === 'grupo' && repo.gruposDe(u.id).length) return telas.grupos(u);
    const codigo = /^dono_([\w-]{8,64})$/.exec(resto);
    if (codigo && r.painel.registrar(u, codigo[1])) return r.painel.tocar(u, 'o', []);
    return telas.inicio(u);
  }

  // ------------------------------------------------------------------ mensagens escritas

  function escrita(m) {
    const u = pessoa(m.from, m.chat.id);
    const quando = m.date * 1000;
    if (m.successful_payment) {
      apoio.receber(u, m.successful_payment, quando);
      return;
    }
    if (ehServico(m) || !dentroDoRitmo(u.id)) return;
    const pedido = lerComando(m.text, r.eu.username);
    if (pedido) {
      const acao = ACAO_DO_COMANDO.get(pedido.nome);
      const esperava = repo.pararDeEsperar(u.id);
      if (acao === 'cancelar') {
        r.enviar(u.chat_id, [mensagem(r.t(u)(esperava ? 'cancelado' : 'nada_a_cancelar'))], { prioridade: 0 });
        return;
      }
      const tela = acao && ACOES[acao](u, pedido.resto);
      if (tela) mostrar(u, tela);
      else avisarQueNaoEntendi(u);
      return;
    }
    const espera = repo.espera(u.id, r.agora());
    if (espera?.tipo === 'valor') valorEscrito(u, espera, m);
    else if (espera?.tipo === 'suporte') suporteEscrito(u, m);
    else if (espera && r.painel.ehDono(u.id)) for (const tela of r.painel.escrito(u, espera, m)) mostrar(u, tela);
    else avisarQueNaoEntendi(u);
  }

  function avisarQueNaoEntendi(u) {
    const agora = r.agora();
    if (agora - (naoEntendi.get(u.id) ?? 0) < ENTRE_NAO_ENTENDI) return;
    naoEntendi.set(u.id, agora);
    const t = r.t(u);
    mostrar(u, { texto: t('nao_entendi'), teclado: teclado([[botao(t.s('b_inicio'), 'i')]]) });
  }

  function valorEscrito(u, espera, m) {
    const t = r.t(u);
    const n = Number(VALOR.exec(m.text ?? '')?.[1]);
    if (!valorValido(n)) {
      mostrar(u, { texto: t('apoio_valor_ruim', { max: VALOR_MAXIMO }), teclado: cancelar(t, 'ap') });
      return;
    }
    repo.pararDeEsperar(u.id);
    const tela = apoio.cobrar(u, n, espera.dados.mensal);
    if (tela) mostrar(u, tela);
  }

  function suporteEscrito(u, m) {
    const t = r.t(u);
    const erro = !m.text ? t('so_texto') : m.text.length > SUPORTE_MAXIMO ? t('texto_longo', { n: SUPORTE_MAXIMO }) : undefined;
    if (erro) {
      mostrar(u, { texto: erro, teclado: cancelar(t, 'i') });
      return;
    }
    repo.pararDeEsperar(u.id);
    r.painel.mostrarAtendimento(repo.abrirAtendimento(u.id, 'ajuda', { texto: m.text }, r.agora()));
    mostrar(u, { texto: t('suporte_recebido'), teclado: teclado([[botao(t.s('b_inicio'), 'i')]]) });
  }

  return { tocar, escrita, pessoa, limpar };
}
