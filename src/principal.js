// Junta as peças do robô e cuida do que acontece sozinho: ouvir, enviar, avisar e limpar.
import { setTimeout as esperar } from 'node:timers/promises';
import { DIA, HORA, MINUTO, Repositorio, SEGUNDO } from './dados/repositorio.js';
import { idiomaDe, tradutor } from './idiomas/motor.js';
import { criarAlertas } from './regras/alertas.js';
import { criarApoio } from './regras/apoio.js';
import { criarComandos } from './regras/comandos.js';
import { perfilDe } from './regras/conteudo.js';
import { criarEventos, OUVIR } from './regras/eventos.js';
import { criarExportar } from './regras/exportar.js';
import { criarFila, ehTokenRecusado, tokenRecusado } from './regras/fila.js';
import { criarGrupos } from './regras/grupos.js';
import { criarGuarda } from './regras/guarda.js';
import { criarLigacao } from './regras/ligacao.js';
import { criarLimpeza } from './regras/limpeza.js';
import { criarPainel } from './regras/painel.js';
import { criarTelas } from './regras/telas.js';
import { Ritmo } from './telegram/ritmo.js';

/** Passados estes dias sem novidade, o Telegram recomeça a contagem: não dá mais para dizer onde paramos. */
const CONTAGEM_VALE = 3 * DIA;
const TOLERANCIA_AO_PARAR = 10 * SEGUNDO;
const SEM_SINAL_DE_VIDA = 3 * MINUTO;

const PERDEU_ACESSO = /blocked by the user|user is deactivated/i;

const dormir = (ms, signal) => esperar(ms, undefined, { signal }).catch(() => {});

export function criarRobo({ config, api, banco, cifra, registro, agora = Date.now }) {
  const repo = new Repositorio(banco, cifra);
  const trabalho = new AbortController();
  const envios = new AbortController();
  const parando = trabalho.signal;
  let motivo;

  // ------------------------------------------------------------------ transações e o que vem depois delas

  /** Pedidos ao Telegram que esperam a transação ser gravada; se ela for desfeita, nem saem. */
  let espera = null;
  const andamento = new Set();

  function executar(fazer) {
    const tarefa = Promise.resolve()
      .then(fazer)
      .catch((erro) => registro.erro('Uma tarefa não terminou', erro))
      .finally(() => andamento.delete(tarefa));
    andamento.add(tarefa);
  }

  function depois(fazer, { urgente = false } = {}) {
    if (espera) espera[urgente ? 'urgentes' : 'normais'].push(fazer);
    else executar(fazer);
  }

  function transacao(fazer) {
    if (espera) return fazer();
    const minha = { urgentes: [], normais: [] };
    espera = minha;
    let saida;
    try {
      saida = repo.transacao(fazer);
    } finally {
      espera = null;
    }
    for (const tarefa of [...minha.urgentes, ...minha.normais]) executar(tarefa);
    return saida;
  }

  /** Uma parte da transação que pode falhar sozinha, sem levar o resto. */
  function ponto(fazer) {
    const { urgentes, normais } = espera;
    const antes = [urgentes.length, normais.length];
    try {
      return repo.ponto(fazer);
    } catch (erro) {
      [urgentes.length, normais.length] = antes;
      throw erro;
    }
  }

  async function assentar() {
    while (andamento.size) await Promise.all(andamento);
  }

  // ------------------------------------------------------------------ fila de envio

  let filaLigada = false;
  let relogioDaFila;

  function acordarFila(ms = 0) {
    if (!filaLigada) return;
    clearTimeout(relogioDaFila);
    relogioDaFila = setTimeout(() => {
      try {
        acordarFila(r.fila.rodada());
      } catch (erro) {
        registro.erro('A fila de envio deu erro; tento de novo em instantes', erro);
        acordarFila(5 * SEGUNDO);
      }
    }, Math.min(ms, MINUTO));
  }

  function enviar(destino, passos, opcoes) {
    repo.enfileirar(destino, passos, agora(), opcoes);
    acordarFila();
  }

  /** O Telegram não deixa mais escrever para esta pessoa. */
  function perdeuAcesso(destino, descricao) {
    if (PERDEU_ACESSO.test(descricao) && repo.usuario(destino)) repo.marcarBloqueio(destino, agora());
  }

  // ------------------------------------------------------------------ peças

  /** Sem motivo, foi um pedido; com um erro, foi um problema. */
  function parar(erro) {
    motivo ??= erro;
    trabalho.abort();
  }

  const conhecer = (de, chat) =>
    repo.garantirUsuario(
      { id: de.id, chat, perfil: perfilDe(de), idioma: de.language_code && idiomaDe(de.language_code) },
      agora(),
    );

  /** Todo pedido ao Telegram pode ser interrompido quando o robô desliga. */
  const telegram = {
    ...api,
    chamar: (metodo, parametros, opcoes) => api.chamar(metodo, parametros, { sinal: envios.signal, ...opcoes }),
  };

  const r = {
    config, api: telegram, banco, cifra, registro, agora, repo,
    ritmo: new Ritmo(),
    sinal: envios.signal,
    eu: undefined,
    marca: '',
    idiomaDe,
    t: (u) => tradutor(u.idioma),
    conhecer, depois, transacao, ponto, assentar, enviar, acordarFila: () => acordarFila(), perdeuAcesso, parar,
    gerar: (pedido) => r.exportar.gerar(pedido),
    ehDono: (id) => r.painel.ehDono(id),
    avisarDono: (...x) => r.painel.avisarDono(...x),
  };
  r.guarda = criarGuarda(r);
  r.alertas = criarAlertas(r);
  r.fila = criarFila(r);
  r.telas = criarTelas(r);
  r.apoio = criarApoio(r);
  r.exportar = criarExportar(r);
  r.painel = criarPainel(r);
  r.grupos = criarGrupos(r);
  r.ligacao = criarLigacao(r);
  r.comandos = criarComandos(r);
  r.eventos = criarEventos(r);
  r.limpeza = criarLimpeza(r);

  // ------------------------------------------------------------------ trabalho contínuo

  let ultimaVolta;

  async function ouvir() {
    let folga = SEGUNDO;
    let comProblema = false;
    while (!parando.aborted) {
      ultimaVolta = agora();
      try {
        const ate = repo.lerEstado('ultima_atualizacao');
        const pedido = { limit: 100, timeout: 50, allowed_updates: OUVIR };
        if (ate && agora() - ate.em < CONTAGEM_VALE) pedido.offset = ate.id + 1;
        await r.eventos.tratarLote(await api.chamar('getUpdates', pedido, { sinal: parando, prazo: 65 * SEGUNDO }));
        if (comProblema) registro.info('Voltei a receber as novidades do Telegram');
        comProblema = false;
        folga = SEGUNDO;
      } catch (erro) {
        if (parando.aborted) return;
        if (ehTokenRecusado(erro)) {
          parar(tokenRecusado());
          return;
        }
        if (!comProblema) registro.erro('Não consegui receber as novidades do Telegram; sigo tentando', erro);
        comProblema = true;
        await dormir(Math.min(Math.max(folga, (erro.esperar ?? 0) * SEGUNDO), 2 * MINUTO), parando);
        folga = Math.min(folga * 2, MINUTO);
      }
    }
  }

  async function repetir(nome, cada, fazer, primeira = cada) {
    await dormir(primeira, parando);
    while (!parando.aborted) {
      let folga = cada;
      try {
        await fazer();
      } catch (erro) {
        // Interrompido porque o robô está desligando: a próxima vez refaz.
        if (envios.signal.aborted) return;
        registro.erro(`Deu erro em: ${nome}`, erro);
        folga = Math.max(cada, 30 * SEGUNDO);
      }
      await dormir(folga, parando);
    }
  }

  /** Trabalha até alguém mandar parar. Se parar por causa de um problema, termina com esse erro. */
  async function trabalhar() {
    filaLigada = true;
    acordarFila();
    // O que já está saindo termina; o resto continua na fila para a próxima vez.
    let corte;
    const desligar = () => {
      filaLigada = false;
      clearTimeout(relogioDaFila);
      corte = setTimeout(() => envios.abort(), TOLERANCIA_AO_PARAR);
    };
    if (parando.aborted) desligar();
    else parando.addEventListener('abort', desligar, { once: true });
    await Promise.all([
      ouvir(),
      repetir('avisos', 500, () => r.alertas.bater()),
      repetir('conferência dos grupos', SEGUNDO, () => r.grupos.conferir()),
      repetir('teste dos grupos', MINUTO, () => r.grupos.testarPendentes()),
      repetir('limpeza', HORA, () => r.limpeza.limpar(), MINUTO),
      repetir('extrato de Stars', r.apoio.INTERVALO_EXTRATO, () => r.apoio.conferirExtrato(), 5 * MINUTO),
      repetir('responsáveis pelos grupos', DIA, () => r.grupos.conferirResponsaveis(), HORA),
    ]);
    await Promise.all([r.fila.assentar(), assentar()]);
    clearTimeout(corte);
    if (motivo) throw motivo;
  }

  const saudavel = () => ultimaVolta === undefined || agora() - ultimaVolta < SEM_SINAL_DE_VIDA;

  const parouPorPedido = () => parando.aborted && !motivo;

  return { r, trabalhar, parar, parando, parouPorPedido, saudavel };
}
