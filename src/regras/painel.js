// Painel de quem cuida do robô: totais, apoios, atendimento e avisos gerais. Nunca mostra conversas guardadas.
import { createHash, timingSafeEqual } from 'node:crypto';
import { DIA, HORA } from '../dados/repositorio.js';
import { apagarCodigoDoDono, criarCodigoDoDono, lerCodigoDoDono, linkDoDono } from '../dono.js';
import { tradutor } from '../idiomas/motor.js';
import { botao, mensagem, teclado } from './avisos.js';
import { limparMarcacoes, Texto } from './texto.js';

const RESPOSTA_MAXIMA = 3500;
const NUMERO = /^\d{1,15}$/;

export function criarPainel(r) {
  const { repo, api } = r;
  const pt = tradutor('pt');
  const contar = (n, um, muitos) => `${pt.numero(n)} ${n === 1 ? um : muitos}`;
  const voltar = (para, nome = '‹ Voltar') => [botao(nome, para)];
  const aviso = (texto, para = 'o') => ({ texto: Texto.de(texto), teclado: teclado([voltar(para)]) });
  const perigo = (nome, codigo) => [{ ...botao(nome, codigo), style: 'danger' }];

  // ------------------------------------------------------------------ quem é o dono

  const dono = () => repo.lerEstado('dono');
  const ehDono = (id) => dono()?.id === id;

  /** Enquanto ninguém for o dono, mantém pronto o código de uso único e devolve o link com ele. */
  function prepararCodigo() {
    if (dono()) {
      apagarCodigoDoDono(r.config);
      return undefined;
    }
    if (!lerCodigoDoDono(r.config)) criarCodigoDoDono(r.config);
    return linkDoDono(r.eu.username, lerCodigoDoDono(r.config));
  }

  function registrar(u, codigo) {
    const certo = lerCodigoDoDono(r.config);
    const resumo = (x) => createHash('sha256').update(x).digest();
    if (dono() || !certo || !timingSafeEqual(resumo(codigo), resumo(certo))) return false;
    repo.gravarEstado('dono', { id: u.id, chat: u.chat_id });
    r.depois(() => apagarCodigoDoDono(r.config));
    r.registro.info('O dono do robô foi registrado');
    return true;
  }

  function avisarDono(texto, { teclado: botoes, som = true } = {}) {
    const d = dono();
    if (d) r.enviar(d.chat, [mensagem(texto, { teclado: botoes, som })], { prioridade: 3 });
  }

  // ------------------------------------------------------------------ pessoas sem acesso

  const banidos = () => repo.lerEstado('banidos') ?? [];
  const banido = (id) => banidos().includes(id);

  // ------------------------------------------------------------------ telas

  const nomeDaPessoa = (u) => (u ? u.perfil.n : 'pessoa que apagou os dados');

  function inicio() {
    const n = repo.numerosGerais(r.agora());
    const mes = repo.resumoDoApoio(r.agora() - 30 * DIA);
    const x = (v) => pt.numero(v);
    const texto = new Texto().negrito('🛠 Painel do dono').linha(2);
    texto.escrever(`👥 Pessoas: ${x(n.pessoas)} (${contar(n.novas, 'nova', 'novas')} em 7 dias)`).linha();
    texto.escrever(`🔌 Ligadas agora: ${x(n.ligadas)}`).linha();
    texto.escrever(`👋 Bloquearam: ${x(n.bloquearam)}`).linha();
    texto.escrever(`🗑 Apagadas recuperadas: ${x(n.apagadas)}`).linha();
    texto.escrever(`✏️ Edições registradas: ${x(n.editadas)}`).linha();
    texto.escrever(`📤 Avisos na fila: ${x(n.naFila)}`).linha(2);
    const estrelas = contar(mes.estrelas - mes.devolvidas, 'Star', 'Stars');
    texto.escrever(`⭐ Últimos 30 dias: ${estrelas} de ${contar(mes.pessoas, 'pessoa', 'pessoas')}`);
    const fora = banidos().length;
    return {
      texto,
      teclado: teclado([
        [botao(`✍️ Atendimentos (${x(n.atendimentos)})`, 'ot'), botao('⭐ Apoios', 'oa')],
        [botao('📢 Aviso para todos', 'ov'), ...(fora ? [botao(`⛔ Sem acesso (${x(fora)})`, 'ol')] : [])],
        [botao('🔄 Atualizar', 'o'), botao('🏠 Início', 'i')],
      ]),
    };
  }

  const devolvivel = (p) => !p.devolvido_em || (p.mensal === 1 && !p.cancelado_em && p.vale_ate > r.agora());

  function apoios(saldo) {
    const tudo = repo.resumoDoApoio(0);
    const lista = repo.ultimosPagamentos(10);
    const stars = (v) => contar(v, 'Star', 'Stars');
    const texto = new Texto().negrito('⭐ Apoios').linha(2);
    texto.escrever(`Saldo no Telegram: ${saldo === undefined ? 'não consegui ver agora' : stars(saldo)}`).linha();
    texto.escrever(`Recebido até hoje: ${stars(tudo.estrelas)} em ${contar(tudo.pagamentos, 'apoio', 'apoios')}`).linha();
    texto.escrever(`Devolvido: ${stars(tudo.devolvidas)}`);
    if (lista.length) texto.linha(2).negrito('Últimos');
    const botoes = [];
    for (const p of lista) {
      const nome = Texto.de(nomeDaPessoa(repo.usuario(p.usuario_id))).cortar(30).t;
      const tipo = p.devolvido_em ? 'devolvido' : p.mensal ? 'mensal' : 'avulso';
      texto.linha().escrever(`⭐ ${pt.numero(p.estrelas)} · ${pt.quando(p.pago_em, r.agora())} · ${nome} · ${tipo}`);
      if (devolvivel(p)) botoes.push([botao(`↩️ Devolver ⭐ ${p.estrelas} de ${nome}`, `or:${p.numero}`)]);
    }
    return { texto, teclado: teclado([...botoes, voltar('o')]) };
  }

  function mostrarApoios(mostrar) {
    r.depois(async () => {
      let saldo;
      try {
        saldo = (await api.chamar('getMyStarBalance')).amount;
      } catch (erro) {
        r.registro.erro('Não consegui ver o saldo de Stars', erro);
      }
      r.transacao(() => mostrar(apoios(saldo)));
    });
  }

  function devolverCerteza(numero) {
    const p = repo.pagamentoNumero(numero);
    if (!p || !devolvivel(p)) return aviso('Esse apoio não pode ser devolvido.', 'oa');
    const nome = nomeDaPessoa(repo.usuario(p.usuario_id));
    return {
      texto: new Texto()
        .negrito(`↩️ Devolver ⭐ ${p.estrelas} para ${nome}?`)
        .linha(2)
        .escrever(`As Stars saem do saldo do robô.${p.mensal ? ' O apoio mensal também é cancelado.' : ''}`),
      teclado: teclado([perigo('↩️ Sim, devolver', `oR:${numero}`), voltar('oa')]),
    };
  }

  function devolver(numero, mostrar) {
    r.depois(async () => {
      const resposta = await r.apoio.devolver(numero);
      r.transacao(() => mostrar(aviso(resposta, 'oa')));
    });
  }

  // ------------------------------------------------------------------ atendimento

  const assunto = (a) => (a.assunto === 'devolucao' ? 'devolução' : 'mensagem');

  function atendimentos() {
    const lista = repo.atendimentosAbertos(20);
    if (!lista.length) return aviso('✍️ Nenhum atendimento aberto.');
    return {
      texto: new Texto().negrito('✍️ Atendimentos abertos').linha(2).escrever('Do mais antigo para o mais novo.'),
      teclado: teclado([
        ...lista.map((a) => {
          const nome = Texto.de(nomeDaPessoa(repo.usuario(a.usuario_id))).cortar(30).t;
          return [botao(`${a.id} · ${nome} · ${assunto(a)}`, `oi:${a.id}`)];
        }),
        voltar('o'),
      ]),
    };
  }

  function atendimento(id) {
    const a = repo.atendimento(id);
    if (!a) return aviso('Esse atendimento não existe mais.', 'ot');
    const u = repo.usuario(a.usuario_id);
    const texto = new Texto().negrito(`✍️ Atendimento ${a.id} · ${a.respondido_em ? 'concluído' : 'aberto'}`).linha();
    texto.escrever('De: ').mencionar(u.perfil.n, u.id);
    if (u.perfil.u) texto.escrever(` (@${u.perfil.u})`);
    texto.linha().escrever(`Quando: ${pt.quando(a.criado_em, r.agora())}`).linha(2);
    const botoes = [];
    if (a.assunto === 'devolucao') {
      const p = repo.pagamentoNumero(a.dados.pagamento);
      texto.escrever(`Pede a devolução de ⭐ ${p?.estrelas ?? '?'}${p ? `, apoio de ${pt.dia(p.pago_em)}` : ''}.`);
      if (!a.respondido_em && p) {
        botoes.push([botao(`↩️ Devolver ⭐ ${p.estrelas}`, `or:${p.numero}`)], [botao('✖️ Não aprovar', `on:${id}`)]);
      }
    } else {
      texto.escrever(a.dados.texto);
    }
    if (!a.respondido_em) {
      botoes.push([botao('💬 Responder', `oq:${id}`)]);
      if (a.assunto === 'ajuda') botoes.push([botao('✅ Concluir sem responder', `of:${id}`)]);
    }
    if (!ehDono(u.id)) botoes.push([botao('⛔ Encerrar o acesso', `ob:${id}`)]);
    return { texto, teclado: teclado([...botoes, voltar('ot')]) };
  }

  /** Chegou um pedido: mostra na conversa do dono. Sem dono registrado, espera na lista do painel. */
  function mostrarAtendimento(id) {
    const tela = atendimento(id);
    avisarDono(tela.texto, { teclado: tela.teclado });
  }

  function responder(u, id) {
    const a = repo.atendimento(id);
    if (!a || a.respondido_em) return aviso('Esse atendimento já foi concluído.', 'ot');
    repo.esperar(u.id, 'resposta', { id }, r.agora() + HORA);
    return {
      texto: `💬 Escreva a resposta para ${nomeDaPessoa(repo.usuario(a.usuario_id))} em uma mensagem de texto.`,
      teclado: teclado([voltar(`oi:${id}`, 'Cancelar')]),
    };
  }

  function naoAprovar(id) {
    const a = repo.atendimento(id);
    if (a?.assunto === 'devolucao' && repo.fecharAtendimento(id, r.agora())) {
      const u = repo.usuario(a.usuario_id);
      const n = repo.pagamentoNumero(a.dados.pagamento)?.estrelas ?? 0;
      r.enviar(u.chat_id, [mensagem(r.t(u)('devolucao_recusada', { n }))]);
    }
    return atendimentos();
  }

  function encerrarCerteza(id) {
    const a = repo.atendimento(id);
    if (!a || ehDono(a.usuario_id)) return atendimentos();
    return {
      texto: new Texto()
        .negrito(`⛔ Encerrar o acesso de ${nomeDaPessoa(repo.usuario(a.usuario_id))}?`)
        .linha(2)
        .escrever('Apago os dados dessa pessoa, aviso a ela e passo a ignorar o que ela mandar. Você pode liberar depois.'),
      teclado: teclado([perigo('⛔ Sim, encerrar', `oB:${id}`), voltar(`oi:${id}`)]),
    };
  }

  function encerrar(id) {
    const a = repo.atendimento(id);
    if (!a || ehDono(a.usuario_id)) return atendimentos();
    const u = repo.usuario(a.usuario_id);
    repo.gravarEstado('banidos', [...new Set([...banidos(), u.id])]);
    r.ligacao.apagarTudo(u);
    r.enviar(u.chat_id, [mensagem(r.t(u)('acesso_encerrado'))]);
    r.registro.info('O dono encerrou o acesso de uma pessoa');
    return atendimentos();
  }

  function semAcesso() {
    const lista = banidos();
    if (!lista.length) return aviso('Ninguém está sem acesso.');
    return {
      texto: new Texto().negrito('⛔ Pessoas sem acesso').linha(2).escrever('Toque em um número para liberar.'),
      teclado: teclado([...lista.slice(-50).map((id) => [botao(`✅ Liberar ${id}`, `ou:${id}`)]), voltar('o')]),
    };
  }

  function liberar(id) {
    repo.gravarEstado('banidos', banidos().filter((x) => x !== id));
    return semAcesso();
  }

  // ------------------------------------------------------------------ aviso para todos

  function pedirAviso(u) {
    repo.esperar(u.id, 'aviso', {}, r.agora() + HORA);
    return {
      texto: `📢 Escreva o aviso em uma mensagem de texto, com até ${RESPOSTA_MAXIMA} letras. Mostro como fica antes de mandar.`,
      teclado: teclado([voltar('o', 'Cancelar')]),
    };
  }

  function mandarAviso(u) {
    const espera = repo.espera(u.id, r.agora());
    if (espera?.tipo !== 'aviso_pronto') return aviso('Esse aviso já foi mandado ou passou do tempo.');
    repo.pararDeEsperar(u.id);
    const texto = new Texto(espera.dados.x, espera.dados.e);
    const lote = `aviso:${r.agora()}`;
    const destinos = repo.destinosParaAviso();
    for (const d of destinos) {
      r.enviar(d.chat_id, [mensagem(tradutor(d.idioma)('aviso_geral', { texto }), { som: false })], { prioridade: 9, lote });
    }
    const quantas = contar(destinos.length, 'pessoa', 'pessoas');
    r.registro.info(`Aviso geral posto na fila para ${quantas}`);
    return aviso(`📤 Mandando para ${quantas}. O andamento aparece em “Avisos na fila”.`);
  }

  // ------------------------------------------------------------------ o que o dono toca ou escreve

  /** Devolve a tela, ou `null` quando ela chega depois. */
  function tocar(u, codigo, partes, mostrar) {
    const numero = partes.length === 1 && NUMERO.test(partes[0]) ? Number(partes[0]) : undefined;
    if (codigo !== 'oz') repo.pararDeEsperar(u.id);
    if (numero === undefined) {
      if (partes.length) return undefined;
      if (codigo === 'o') return inicio();
      if (codigo === 'ot') return atendimentos();
      if (codigo === 'ol') return semAcesso();
      if (codigo === 'ov') return pedirAviso(u);
      if (codigo === 'oz') return mandarAviso(u);
      if (codigo !== 'oa') return undefined;
      mostrarApoios(mostrar);
      return null;
    }
    if (codigo === 'oi') return atendimento(numero);
    if (codigo === 'oq') return responder(u, numero);
    if (codigo === 'of') {
      repo.fecharAtendimento(numero, r.agora());
      return atendimentos();
    }
    if (codigo === 'on') return naoAprovar(numero);
    if (codigo === 'ob') return encerrarCerteza(numero);
    if (codigo === 'oB') return encerrar(numero);
    if (codigo === 'ou') return liberar(numero);
    if (codigo === 'or') return devolverCerteza(numero);
    if (codigo !== 'oR') return undefined;
    devolver(numero, mostrar);
    return null;
  }

  /** O dono escreveu algo que o painel pediu. Devolve as telas a mandar. */
  function escrito(u, espera, m) {
    const cancelar = (para) => teclado([voltar(para, 'Cancelar')]);
    const volta = espera.tipo === 'resposta' ? `oi:${espera.dados.id}` : 'o';
    if (!m.text) return [{ texto: 'Mande só texto, por favor.', teclado: cancelar(volta) }];
    if (m.text.length > RESPOSTA_MAXIMA) {
      return [{ texto: `Ficou longo demais. Use até ${RESPOSTA_MAXIMA} letras.`, teclado: cancelar(volta) }];
    }
    const texto = new Texto(m.text, limparMarcacoes(m.entities, m.text.length));
    if (espera.tipo === 'resposta') {
      repo.pararDeEsperar(u.id);
      const a = repo.atendimento(espera.dados.id);
      if (!a || !repo.fecharAtendimento(a.id, r.agora())) return [aviso('Esse atendimento já foi concluído.', 'ot')];
      const pessoa = repo.usuario(a.usuario_id);
      if (pessoa.bloqueou_em) return [aviso('Essa pessoa bloqueou o robô: a resposta não chegaria.', 'ot')];
      const t = r.t(pessoa);
      r.enviar(pessoa.chat_id, [
        mensagem(t('suporte_resposta', { texto }), { teclado: teclado([[botao(t.s('b_suporte'), '+s')]]) }),
      ]);
      return [aviso(`✅ Resposta enviada para ${pessoa.perfil.n}.`, 'ot')];
    }
    // Aviso geral: mostra como fica e espera o dono confirmar.
    repo.esperar(u.id, 'aviso_pronto', { x: texto.t, e: texto.e }, r.agora() + HORA);
    const quantas = contar(repo.destinosParaAviso().length, 'pessoa', 'pessoas');
    return [
      { texto: r.t(u)('aviso_geral', { texto }) },
      {
        texto: `Assim fica o aviso. Mando para ${quantas}?`,
        teclado: teclado([[botao('📤 Enviar para todos', 'oz')], voltar('o', 'Cancelar')]),
      },
    ];
  }

  return { ehDono, prepararCodigo, registrar, avisarDono, banido, mostrarAtendimento, tocar, escrito };
}
