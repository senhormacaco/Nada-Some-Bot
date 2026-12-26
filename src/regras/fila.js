// Envia o que está na fila, em ordem para cada pessoa, no ritmo que o Telegram aceita.
// A fila fica no banco: se o robô cair, continua de onde parou.
import { Anexo, ErroRede, ErroTelegram } from '../telegram/api.js';
import { ErroDeConfiguracao } from '../config.js';
import { DIA } from '../dados/repositorio.js';

const AO_MESMO_TEMPO = 8;
const VALIDADE = 3 * DIA;
const ESPERA_MAXIMA = 60_000;

const SEM_ACESSO = /chat not found|user not found|PEER_ID_INVALID|user is deactivated|group chat was (deactivated|deleted)/i;
const SEM_MUDANCA = /message is not modified/i;

/** Erros em que não adianta seguir: o token foi trocado ou o robô foi apagado. */
export const ehTokenRecusado = (e) => e instanceof ErroTelegram && (e.codigo === 401 || e.codigo === 404);
export const tokenRecusado = () =>
  new ErroDeConfiguracao('O Telegram recusou o token do robô. Confira se ele foi trocado no @BotFather.');

export function criarFila(r) {
  const { repo, api, ritmo } = r;
  /** Quem está recebendo agora → a tarefa. Uma pessoa nunca recebe duas coisas ao mesmo tempo. */
  const ocupados = new Map();

  /** Alternativa para quando o Telegram recusa o passo por causa do conteúdo. */
  function trocarPasso(passo, descricao) {
    if (passo.cada) return passo.cada;
    const lista = passo.ou ?? [];
    const i = lista.findIndex((a) => !a.se || descricao.includes(a.se));
    if (i < 0) return undefined;
    return [{ ...lista[i], r: lista[i].r ?? passo.r, ou: lista[i].ou ?? lista.slice(i + 1) }];
  }

  function montar(envio, passo) {
    const p = { ...passo.p, chat_id: envio.destino };
    if (passo.r && envio.dados.ultima) {
      p.reply_parameters = { message_id: envio.dados.ultima, allow_sending_without_reply: true };
    }
    if (passo.arq) p[passo.arq.campo] = new Anexo(Buffer.from(passo.arq.texto, 'utf8'), passo.arq.nome, passo.arq.tipo);
    return p;
  }

  function avancar(envio, resultado) {
    const ultima = Array.isArray(resultado) ? resultado.at(-1) : resultado;
    if (Number.isInteger(ultima?.message_id)) envio.dados.ultima = ultima.message_id;
    envio.passo += 1;
    if (envio.passo >= envio.dados.passos.length) repo.concluirEnvio(envio.id);
    else repo.avancarEnvio(envio);
  }

  /** Usa a alternativa, se houver; senão, segue para o próximo passo. */
  function trocarOuAvancar(envio, passo, descricao) {
    const outros = trocarPasso(passo, descricao);
    if (!outros) {
      avancar(envio);
      return false;
    }
    envio.dados.passos.splice(envio.passo, 1, ...outros);
    repo.avancarEnvio(envio);
    return true;
  }

  async function mandar(envio) {
    let passo = envio.dados.passos[envio.passo];
    let resultado;
    try {
      // Arquivos grandes são montados só na hora, para não ocupar a fila.
      if (passo.gerar) passo = { ...passo, ...r.gerar(passo.gerar) };
      const p = montar(envio, passo);
      if (passo.anexo) p[passo.anexo.campo] = passo.anexo.dados;
      resultado = await api.chamar(passo.m, p, { sinal: r.sinal, prazo: passo.arq || passo.anexo ? 120_000 : 30_000 });
    } catch (erro) {
      tratarErro(envio, passo, erro);
      return;
    }
    avancar(envio, resultado);
  }

  function tratarErro(envio, passo, erro) {
    const agora = r.agora();
    if (erro instanceof ErroRede) {
      if (agora - envio.criado_em > VALIDADE) {
        r.registro.aviso(`Desisti de um envio depois de 3 dias sem conseguir (${passo.m})`);
        repo.concluirEnvio(envio.id);
        return;
      }
      const tentativas = envio.tentativas + 1;
      repo.adiarEnvio(envio.id, agora + Math.min(ESPERA_MAXIMA, 1000 * 2 ** Math.min(tentativas - 1, 6)), tentativas);
      return;
    }
    if (!(erro instanceof ErroTelegram)) {
      r.registro.erro(`Falha ao preparar um envio (${passo.m})`, erro);
      trocarOuAvancar(envio, passo, '');
      return;
    }
    if (ehTokenRecusado(erro)) {
      r.parar(tokenRecusado());
      return;
    }
    if (erro.codigo === 429) {
      const ms = (erro.esperar || 5) * 1000 + 250;
      ritmo.pausar(envio.destino, agora, ms);
      if (erro.esperar >= 30) ritmo.pausarTudo(agora, Math.min(ms, 5000));
      repo.adiarEnvio(envio.id, agora + ms, envio.tentativas);
      return;
    }
    if (erro.codigo === 403 || SEM_ACESSO.test(erro.descricao)) {
      repo.transacao(() => {
        repo.descartarEnviosPara(envio.destino);
        r.perdeuAcesso(envio.destino, erro.descricao);
      });
      return;
    }
    if (SEM_MUDANCA.test(erro.descricao)) {
      avancar(envio);
      return;
    }
    // Um passo que não vale a pena insistir nunca segura os seguintes.
    if (!trocarOuAvancar(envio, passo, erro.descricao) && !passo.livre) {
      r.registro.aviso(`O Telegram recusou um envio (${passo.m}: ${erro.descricao})`);
    }
  }

  /** Começa o que já pode sair, sem esperar terminar. Devolve em quantos milissegundos olhar de novo. */
  function rodada() {
    const agora = r.agora();
    let proxima = Infinity;
    for (const envio of repo.proximosEnvios(agora, 60)) {
      if (ocupados.has(envio.destino)) continue;
      // Cheio: quem terminar acorda a fila.
      if (ocupados.size >= AO_MESMO_TEMPO) return proxima;
      const falta = ritmo.espera(envio.destino, agora);
      if (falta > 0) {
        proxima = Math.min(proxima, falta);
        continue;
      }
      ritmo.gastar(envio.destino, agora, envio.dados.passos[envio.passo].peso ?? 1);
      const tarefa = mandar(envio)
        .catch((erro) => {
          // Sem conseguir anotar o que já saiu, continuar repetiria mensagens.
          r.registro.erro('Não consegui anotar um envio', erro);
          r.parar(erro);
        })
        .finally(() => {
          ocupados.delete(envio.destino);
          r.acordarFila();
        });
      ocupados.set(envio.destino, tarefa);
    }
    const marcada = repo.proximaHoraDeEnvio(agora);
    return marcada === null ? proxima : Math.min(proxima, marcada - agora);
  }

  /** Espera terminar o que está saindo agora, para desligar sem cortar nada no meio. */
  const assentar = () => Promise.all([...ocupados.values()]);

  return { rodada, assentar };
}
