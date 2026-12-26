// Monta os avisos de mensagens apagadas e editadas, como uma lista de passos de envio.
//
// Cada passo: { m método, p parâmetros, r responde ao passo anterior, arq arquivo criado na hora,
//   ou  alternativas se o Telegram recusar (com `se`, só para aquele motivo),
//   cada passos avulsos que substituem um álbum recusado }.
import { LIMITE_LEGENDA, LIMITE_TEXTO, Texto } from './texto.js';
import { COM_ARQUIVO, linksEscondidos, textoDe } from './conteudo.js';

const ENVIO = {
  foto: ['sendPhoto', 'photo'],
  foto_viva: ['sendLivePhoto', 'live_photo'],
  video: ['sendVideo', 'video'],
  gif: ['sendAnimation', 'animation'],
  audio: ['sendAudio', 'audio'],
  arquivo: ['sendDocument', 'document'],
  voz: ['sendVoice', 'voice'],
  redondo: ['sendVideoNote', 'video_note'],
  figurinha: ['sendSticker', 'sticker'],
};
const SEM_LEGENDA = new Set(['redondo', 'figurinha']);
const COM_VEU = new Set(['foto', 'foto_viva', 'video', 'gif']);
const ALBUM = { foto: 'photo', video: 'video', foto_viva: 'live_photo', arquivo: 'document', audio: 'audio' };
const FAMILIA = { foto: 'visual', video: 'visual', foto_viva: 'visual', arquivo: 'arquivo', audio: 'audio' };

const MIDIAS_AUTOMATICAS = 10;
export const MIDIAS_POR_PEDIDO = 100;
const CORPO_MAXIMO = 3400;
const TRANSCRICAO_MAXIMA = 6800;
const LINKS_MOSTRADOS = 5;

const semPrevia = { link_preview_options: { is_disabled: true } };
const recolher = (t) => t.tamanho > 700 || t.t.split('\n').length > 9;

export const botao = (text, callback_data) => ({ text, callback_data });
export const teclado = (linhas) => ({ inline_keyboard: linhas.filter((l) => l.length) });

export function mensagem(texto, { teclado: botoes, som = true, ...extra } = {}) {
  return {
    m: 'sendMessage',
    p: {
      ...Texto.de(texto).comoMensagem(),
      ...semPrevia,
      ...(botoes ? { reply_markup: botoes } : {}),
      ...(som ? {} : { disable_notification: true }),
    },
    ...extra,
  };
}

// ------------------------------------------------------------------ descrição do conteúdo

/** Rótulo curto do tipo: "📄 Arquivo contrato.pdf (1,2 MB)". */
export function rotulo(c, t) {
  let nome = t.s(t.tem(`tipo_${c.t}`) ? `tipo_${c.t}` : 'tipo_outro');
  const f = c.f ?? {};
  if (c.t === 'audio' && (f.h || f.a)) nome += ` ${[f.a, f.h].filter(Boolean).join(' - ')}`;
  else if (f.n && (c.t === 'arquivo' || c.t === 'audio')) nome += ` ${f.n}`;
  if (c.t === 'figurinha' && c.z?.e) nome += ` ${c.z.e}`;
  if (c.t === 'dado' && c.z) nome = `${c.z.e ?? '🎲'} ${c.z.v ?? ''}`.trim();
  if (f.d && c.t !== 'gif') nome += ` ${t.duracao(f.d)}`;
  if (f.k && c.t === 'arquivo') nome += ` (${t.tamanho(f.k)})`;
  return nome;
}

/** O conteúdo inteiro em forma de texto. */
export function corpoEmTexto(c, t) {
  if (c.so) return t('ap_sem_conteudo', { tipo: rotulo(c, t) });
  if (c.t === 'texto') return textoDe(c);
  const z = c.z ?? {};
  const corpo = new Texto(rotulo(c, t));
  if (z.n && c.t !== 'paga') corpo.escrever(': ').negrito(z.n);
  if (c.t === 'paga' && z.n) corpo.escrever(` · ⭐ ${t.numero(z.n)}`);
  if (z.f) corpo.linha().escrever(z.f);
  if (z.e && c.t === 'lugar') corpo.linha().escrever(z.e);
  if (z.d) corpo.linha().escrever(z.d);
  for (const item of z.i ?? []) corpo.linha().escrever('• ').escrever(item);
  if (z.la !== undefined) corpo.linha().codigo(`${z.la}, ${z.lo}`);
  if (c.x) corpo.linha().escrever(textoDe(c));
  return corpo;
}

function rodapeDeLinks(c, t) {
  const saida = new Texto();
  for (const link of linksEscondidos(c).slice(0, LINKS_MOSTRADOS)) {
    if (link.url.length > 1000) continue;
    if (saida.t) saida.linha();
    saida.escrever(t('link_escondido', { texto: Texto.de(link.texto).cortar(60), url: link.url }));
  }
  return saida;
}

/** Junta cabeçalho e citações em uma ou mais mensagens dentro do limite. */
function emMensagens(cabecalho, blocos) {
  const mensagens = [];
  let atual = new Texto().escrever(cabecalho);
  const juntar = (pedaco, separador) => {
    if (!pedaco.t) return;
    if (atual.t && atual.tamanho + pedaco.tamanho + separador.length > LIMITE_TEXTO) {
      mensagens.push(atual);
      atual = new Texto();
    }
    if (atual.t) atual.escrever(separador);
    atual.escrever(pedaco);
  };
  for (const { titulo, corpo, rodape } of blocos) {
    const partes = corpo.dividir(CORPO_MAXIMO);
    if (!partes.length) partes.push(corpo);
    partes.forEach((parte, i) => {
      const pedaco = new Texto();
      if (i === 0 && titulo) pedaco.escrever(titulo).linha();
      pedaco.citar(parte, recolher(parte));
      juntar(pedaco, '\n\n');
    });
    if (rodape?.t) juntar(rodape, '\n');
  }
  if (atual.t) mensagens.push(atual);
  return mensagens;
}

// ------------------------------------------------------------------ cabeçalhos

const comPerfil = (nome, id) => (id > 0 ? new Texto().mencionar(nome, id) : new Texto(nome));

function nomes(ctx, m, c, conversa) {
  const nome = Texto.de(conversa.perfil.n).cortar(64).t;
  const autor = c?.a ? comPerfil(Texto.de(c.a.n).cortar(64).t, c.a.u) : undefined;
  return { nome: comPerfil(nome, conversa.chat_id), autor };
}

function cabecalho(ctx, tipo, m, c, conversa, instante) {
  const { t, agora } = ctx;
  const quem = nomes(ctx, m, c, conversa);
  const chave = quem.autor ? `${tipo}_grupo` : m.minha ? `${tipo}_minha` : `${tipo}_uma`;
  const saida = t(chave, quem).linha();
  const tempos = tipo === 'ap' && conversa.chat_id < 0 ? 'ap_tempos_grupo' : `${tipo}_tempos`;
  saida.escrever(t(tempos, { a: t.quando(m.enviada_em, agora), b: t.quando(instante, agora) }));
  return saida;
}

function botoesDoAviso(ctx, m, conversa) {
  const linha = [botao(ctx.t.s('b_esta_conversa'), `+cv:${conversa.chat_id}`)];
  if (m && m.versoes > 1) linha.unshift(botao(ctx.t.s('b_versoes'), `+ve:${m.id}`));
  return teclado([linha]);
}

// ------------------------------------------------------------------ arquivos

/** Passo que reenvia o arquivo guardado, com saída em texto se o Telegram recusar. */
function passoDeArquivo(ctx, c, { legenda = new Texto(), botoes, responder = false, som = ctx.som } = {}) {
  const { t, robo } = ctx;
  const [metodo, campo] = ENVIO[c.t];
  const comLegenda = !SEM_LEGENDA.has(c.t);
  const comuns = {
    ...(c.p ? { protect_content: true } : {}),
    ...(botoes ? { reply_markup: botoes } : {}),
    ...(som ? {} : { disable_notification: true }),
  };
  const texto = (motivo) => {
    const x = new Texto().escrever(legenda);
    if (x.t) x.linha(2);
    return mensagem(x.escrever(motivo), { teclado: botoes, som });
  };
  const ou = [];
  if (c.t === 'voz' || c.t === 'redondo') {
    ou.push({ se: 'VOICE_MESSAGES_FORBIDDEN', ...texto(t('voz_bloqueada', { robo })) });
  }
  if (c.t === 'foto_viva' && c.g) {
    ou.push({
      m: 'sendPhoto',
      p: { photo: c.g, ...legenda.comoLegenda(), ...comuns, ...(c.s ? { has_spoiler: true } : {}) },
    });
  }
  ou.push(texto(t('arquivo_falhou', { tipo: rotulo(c, t) })));
  return {
    m: metodo,
    p: {
      [campo]: c.f.id,
      ...(c.t === 'foto_viva' && c.g ? { photo: c.g } : {}),
      ...(comLegenda ? legenda.comoLegenda() : {}),
      ...(c.s && COM_VEU.has(c.t) ? { has_spoiler: true } : {}),
      ...comuns,
    },
    ...(responder ? { r: 1 } : {}),
    ou,
  };
}

function legendaDeItem(ctx, { m, c }, mostrarAutor, nomeDaConversa) {
  const { t, agora } = ctx;
  const x = new Texto().escrever(t.quando(m.enviada_em, agora));
  if (mostrarAutor) x.escrever(' · ').negrito(autorDe(ctx, m, c, nomeDaConversa));
  if (c.x) x.linha().citar(textoDe(c));
  return x.cortar(LIMITE_LEGENDA);
}

const autorDe = (ctx, m, c, nomeDaConversa) => (m.minha ? ctx.t.s('ap_eu') : (c.a?.n ?? nomeDaConversa));

/** Vários arquivos: agrupa em álbuns o que o Telegram deixa agrupar. */
export function passosDeMidias(ctx, itens, { mostrarAutor = false, nome = '', legendaPronta } = {}) {
  const legenda = (item, i) => legendaPronta?.(item, i) ?? legendaDeItem(ctx, item, mostrarAutor, nome);
  const passos = [];
  let grupo = [];
  const avulso = (item, i) => passoDeArquivo(ctx, item.c, { legenda: legenda(item, i), som: false });
  const fecharGrupo = () => {
    if (grupo.length === 1) passos.push(avulso(grupo[0].item, grupo[0].i));
    else if (grupo.length > 1) {
      passos.push({
        m: 'sendMediaGroup',
        p: {
          media: grupo.map(({ item, i }) => ({
            type: ALBUM[item.c.t],
            media: item.c.f.id,
            ...(item.c.t === 'foto_viva' && item.c.g ? { photo: item.c.g } : {}),
            ...legenda(item, i).comoLegenda(),
            ...(item.c.s && COM_VEU.has(item.c.t) ? { has_spoiler: true } : {}),
          })),
          ...(grupo[0].item.c.p ? { protect_content: true } : {}),
          disable_notification: true,
        },
        peso: grupo.length,
        cada: grupo.map(({ item, i }) => avulso(item, i)),
      });
    }
    grupo = [];
  };
  itens.forEach((item, i) => {
    const familia = FAMILIA[item.c.t];
    const cabe =
      familia &&
      item.c.f?.id &&
      (item.c.t !== 'foto_viva' || item.c.g) &&
      grupo.length < 10 &&
      (!grupo.length || (FAMILIA[grupo[0].item.c.t] === familia && Boolean(grupo[0].item.c.p) === Boolean(item.c.p)));
    if (!cabe) fecharGrupo();
    if (familia && (item.c.t !== 'foto_viva' || item.c.g)) {
      grupo.push({ item, i });
      return;
    }
    if (SEM_LEGENDA.has(item.c.t)) passos.push(mensagem(legenda(item, i), { som: false }));
    passos.push(passoDeArquivo(ctx, item.c, { legenda: legenda(item, i), som: false, responder: SEM_LEGENDA.has(item.c.t) }));
  });
  fecharGrupo();
  return passos;
}

export const temArquivo = (c) => !c.so && COM_ARQUIVO.has(c.t) && Boolean(c.f?.id);

// ------------------------------------------------------------------ apagadas

export function avisoDeApagada(ctx, { m, c, conversa }) {
  const { t, som } = ctx;
  const cab = cabecalho(ctx, 'ap', m, c, conversa, m.apagada_em);
  if (m.versoes > 1) cab.linha().escrever(t('ap_editada_antes', { n: m.versoes - 1 }));
  if (c.o) cab.linha().escrever(t('ap_encaminhada', { nome: Texto.de(c.o).cortar(80) }));
  const botoes = botoesDoAviso(ctx, m, conversa);

  if (temArquivo(c)) {
    if (SEM_LEGENDA.has(c.t)) {
      return [
        mensagem(new Texto().escrever(cab).linha(2).escrever(rotulo(c, t)), { teclado: botoes, som }),
        passoDeArquivo(ctx, c, { responder: true, som: false }),
      ];
    }
    const escrito = textoDe(c);
    const legenda = new Texto().escrever(cab);
    if (escrito.t) legenda.linha(2).citar(escrito, recolher(escrito));
    const links = rodapeDeLinks(c, t);
    if (links.t) legenda.linha().escrever(links);
    if (legenda.tamanho <= LIMITE_LEGENDA) return [passoDeArquivo(ctx, c, { legenda, botoes })];
    const resto = emMensagens(new Texto(), [{ corpo: escrito, rodape: links }]);
    return [
      passoDeArquivo(ctx, c, { legenda: cab }),
      ...resto.map((x, i) =>
        mensagem(x, { som: false, r: i === 0 ? 1 : undefined, teclado: i === resto.length - 1 ? botoes : undefined }),
      ),
    ];
  }

  const textos = emMensagens(cab, [{ corpo: corpoEmTexto(c, t), rodape: rodapeDeLinks(c, t) }]);
  const passos = textos.map((x, i) =>
    mensagem(x, { som: som && i === 0, teclado: i === textos.length - 1 ? botoes : undefined }),
  );
  const mapa = passoDeMapa(c);
  if (mapa) passos.push(mapa);
  return passos;
}

function passoDeMapa(c) {
  if (c.so || c.z?.la === undefined || c.z?.lo === undefined) return undefined;
  const lugar = { latitude: c.z.la, longitude: c.z.lo };
  return c.t === 'lugar' && c.z.n && c.z.e
    ? { m: 'sendVenue', p: { ...lugar, title: c.z.n, address: c.z.e, disable_notification: true }, r: 1, livre: 1 }
    : { m: 'sendLocation', p: { ...lugar, disable_notification: true }, r: 1, livre: 1 };
}

/** Transcrição em texto puro, para o arquivo .txt. */
function transcricaoEmArquivo(ctx, itens, conversa, titulo) {
  const linhas = [titulo, ''];
  for (const { m, c } of itens) {
    linhas.push(`[${ctx.t.diaEHoraFixo(m.enviada_em)}] ${autorDe(ctx, m, c, conversa.perfil.n)}: ${corpoEmTexto(c, ctx.t).t}`);
    for (const link of linksEscondidos(c)) linhas.push(`    🔗 ${link.texto} → ${link.url}`);
  }
  return `\uFEFF${linhas.join('\r\n')}\r\n`;
}

export function avisoDeVarias(ctx, { itens, conversa, exclusao }) {
  const { t, som, agora } = ctx;
  const nome = conversa.perfil.n;
  const cab = t('ap_varias', { nome: nomes(ctx, null, null, conversa).nome, n: itens.length }).linha();
  const primeira = t.quando(itens[0].m.enviada_em, agora);
  const ultima = t.quando(itens.at(-1).m.enviada_em, agora);
  if (primeira.t === ultima.t) cab.escrever('🕒 ').escrever(primeira);
  else cab.escrever(t('ap_tempos_varias', { a: primeira, b: ultima }));
  const midias = itens.filter((i) => temArquivo(i.c));
  const mostrarAutor = conversa.chat_id < 0 || itens.some((i) => i.m.minha);
  const comuns = botoesDoAviso(ctx, undefined, conversa).inline_keyboard;

  // Um álbum inteiro apagado: reenvia como álbum, com o cabeçalho antes.
  const album = itens[0].m.album;
  const mesmoAlbum = album && midias.length === itens.length && itens.every((i) => i.m.album === album);

  const passos = [];
  if (mesmoAlbum) {
    passos.push(mensagem(cab, { teclado: teclado(comuns), som }));
  } else {
    const corpo = new Texto();
    for (const { m, c } of itens) {
      if (corpo.t) corpo.linha();
      corpo.escrever(t.quando(m.enviada_em, agora)).escrever(' ');
      if (mostrarAutor) corpo.negrito(`${Texto.de(autorDe(ctx, m, c, nome)).cortar(40).t}:`).escrever(' ');
      corpo.escrever(corpoEmTexto(c, t));
    }
    const muitas = midias.length > MIDIAS_AUTOMATICAS;
    const botoes = teclado([
      ...(muitas
        ? [[botao(t.s('b_midias', { n: Math.min(midias.length, MIDIAS_POR_PEDIDO) }), `+mx:${exclusao.id}`)]]
        : []),
      ...comuns,
    ]);
    if (corpo.tamanho <= TRANSCRICAO_MAXIMA) {
      const textos = emMensagens(cab, [{ corpo }]);
      textos.forEach((x, i) =>
        passos.push(mensagem(x, { som: som && i === 0, teclado: i === textos.length - 1 ? botoes : undefined })),
      );
    } else {
      passos.push({
        m: 'sendDocument',
        p: {
          ...new Texto().escrever(cab).linha().escrever(t('ap_no_arquivo')).comoLegenda(),
          reply_markup: botoes,
          ...(som ? {} : { disable_notification: true }),
        },
        arq: {
          campo: 'document',
          nome: t.s('nome_arquivo_apagadas'),
          tipo: 'text/plain; charset=utf-8',
          texto: transcricaoEmArquivo(ctx, itens, conversa, cab.t.split('\n')[0]),
        },
      });
    }
    if (muitas) return passos;
  }
  passos.push(...passosDeMidias(ctx, midias, { mostrarAutor, nome }));
  return passos;
}

// ------------------------------------------------------------------ editadas

export function avisoDeEditada(ctx, { m, antes, depois, conversa }) {
  const { t, som } = ctx;
  const cab = cabecalho(ctx, 'ed', m, depois, conversa, m.editada_em);
  const botoes = botoesDoAviso(ctx, m.versoes > 2 ? m : undefined, conversa);
  if (antes.so || depois.so) {
    cab.linha(2).escrever(t('ap_sem_conteudo', { tipo: rotulo(depois, t) }));
    return [mensagem(cab, { teclado: botoes, som })];
  }
  const trocouArquivo = (antes.f?.u ?? '') !== (depois.f?.u ?? '');
  const lado = (c) => {
    // Só a legenda mudou: não repete o nome do arquivo dos dois lados.
    const corpo = !trocouArquivo && antes.t === depois.t && c.f ? textoDe(c) : corpoEmTexto(c, t);
    return { corpo: corpo.t ? corpo : new Texto().marcar('italic', t('ed_vazio')), rodape: rodapeDeLinks(c, t) };
  };
  const textos = emMensagens(cab, [
    { titulo: t('ed_antes'), ...lado(antes) },
    { titulo: t('ed_agora'), ...lado(depois) },
  ]);
  const reenviar = trocouArquivo && temArquivo(antes);
  if (reenviar) {
    const aviso = t('ed_arquivo_trocado');
    if (textos.at(-1).tamanho + aviso.tamanho + 2 <= LIMITE_TEXTO) textos.at(-1).linha(2).escrever(aviso);
    else textos.push(aviso);
  }
  const passos = textos.map((x, i) =>
    mensagem(x, { som: som && i === 0, teclado: i === textos.length - 1 ? botoes : undefined }),
  );
  if (reenviar) {
    passos.push(passoDeArquivo(ctx, antes, { legenda: t('ed_arquivo_anterior'), responder: true, som: false }));
  }
  return passos;
}

// ------------------------------------------------------------------ histórico

/** A mensagem inteira, como foi avisada, a pedido da pessoa. */
export function mostrarGuardada(ctx, { m, versoes, conversa }) {
  const atual = versoes.at(-1).conteudo;
  if (m.apagada_em) return avisoDeApagada(ctx, { m, c: atual, conversa });
  return avisoDeEditada(ctx, { m, antes: versoes.at(-2)?.conteudo ?? atual, depois: atual, conversa });
}

/** Todas as versões de uma mensagem editada. */
export function mostrarVersoes(ctx, { m, versoes, conversa }) {
  const { t, agora } = ctx;
  const cab = cabecalho(ctx, m.apagada_em ? 'ap' : 'ed', m, versoes.at(-1).conteudo, conversa, m.apagada_em ?? m.editada_em);
  const textos = emMensagens(
    cab,
    versoes.map((v) => ({
      titulo: t('ed_versao', { n: v.numero, quando: t.quando(v.desde, agora) }),
      corpo: corpoEmTexto(v.conteudo, t),
      rodape: rodapeDeLinks(v.conteudo, t),
    })),
  );
  const passos = textos.map((x) => mensagem(x, { som: false }));
  const arquivos = [];
  versoes.forEach((v, i) => {
    if (temArquivo(v.conteudo) && v.conteudo.f.u !== versoes[i - 1]?.conteudo.f?.u) {
      arquivos.push({ m: { ...m, enviada_em: v.desde }, c: { ...v.conteudo, x: undefined, e: undefined } });
    }
  });
  if (arquivos.length > 1) passos.push(...passosDeMidias(ctx, arquivos));
  return passos;
}
