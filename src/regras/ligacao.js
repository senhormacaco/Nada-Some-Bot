// Liga e desliga o robô da conta da pessoa, e apaga tudo quando ela pede.
import { ErroTelegram } from '../telegram/api.js';
import { botao, mensagem, teclado } from './avisos.js';

export function criarLigacao(r) {
  const { repo, api } = r;
  const mandar = (u, tela, opcoes) => r.enviar(u.chat_id, [mensagem(tela.texto, { teclado: tela.teclado })], opcoes);

  function boasVindas(u) {
    const t = r.t(u);
    const nome = u.perfil.n;
    return {
      texto: u.dias_guardar === 0 ? t('ligado_agora_sem_conteudo', { nome }) : t('ligado_agora', { nome, dias: u.dias_guardar }),
      teclado: teclado([[botao(t.s('b_inicio'), 'i')]]),
    };
  }

  /** O Telegram contou que o robô está ligado à conta. `mostrar` serve para trocar a tela em vez de mandar outra. */
  function ligar(c, mostrar) {
    if (repo.conexaoParada(c.id)) {
      // A pessoa apagou tudo e só mexeu na ligação antiga: continua parado até ela pedir.
      const u = r.conhecer(c.user, c.user_chat_id);
      mandar(u, r.telas.inicio(u));
      return;
    }
    const nova = repo.conexao(c.id)?.ativa !== 1;
    let u = r.conhecer(c.user, c.user_chat_id);
    if (u.bloqueou_em) {
      repo.marcarBloqueio(u.id, null);
      u = repo.usuario(u.id);
    }
    repo.gravarConexao({ id: c.id, usuario: u.id, ativa: true, criada: c.date * 1000 }, r.agora());
    repo.tirarParadas(u.id);
    if (!nova) return;
    if (mostrar) mostrar(boasVindas(u));
    else mandar(u, boasVindas(u), { prioridade: 1 });
  }

  function desligar(c) {
    repo.tirarParadas(c.user.id);
    const estava = repo.conexao(c.id);
    if (!estava) return;
    repo.gravarConexao({ id: c.id, usuario: estava.usuario_id, ativa: false, criada: estava.criada_em }, r.agora());
    // Trocou a ligação por outra: continua funcionando, não há o que avisar.
    if (estava.ativa !== 1 || repo.conexaoAtiva(estava.usuario_id)) return;
    const u = repo.usuario(estava.usuario_id);
    const t = r.t(u);
    mandar(u, {
      texto: t('desligado_agora'),
      teclado: teclado([[botao(t.s('b_ligar_de_novo'), 'li')], [botao(t.s('dados_apagar'), 'dx')]]),
    });
  }

  const mudou = (c) => (c.is_enabled ? ligar(c) : desligar(c));

  /** Quem tinha apagado tudo quer voltar: confere com o Telegram se o robô ainda está na conta. */
  function voltarAGuardar(u, mostrar) {
    const parada = repo.paradaDe(u.id);
    if (!parada) {
      mostrar(repo.conexaoAtiva(u.id) ? r.telas.inicio(u) : r.telas.ligar(u));
      return;
    }
    r.depois(async () => {
      let c;
      try {
        c = await api.chamar('getBusinessConnection', { business_connection_id: parada.conexao });
      } catch (erro) {
        if (!(erro instanceof ErroTelegram && erro.codigo === 400)) {
          r.registro.erro('Não consegui conferir uma ligação', erro);
          const t = r.t(u);
          r.transacao(() =>
            mostrar({ texto: t('algo_falhou'), teclado: teclado([[botao(t.s('b_voltar_a_guardar'), 'vg')]]) }),
          );
          return;
        }
      }
      r.transacao(() => {
        repo.tirarParadas(u.id);
        if (c?.is_enabled) ligar(c, mostrar);
        else mostrar(r.telas.ligar(repo.usuario(u.id) ?? u));
      });
    });
  }

  /** Apaga a pessoa inteira. Os recibos de Stars ficam, por obrigação. */
  function apagarTudo(u) {
    for (const g of repo.gruposDe(u.id)) r.grupos.deixar(g.chat_id);
    repo.pararConexoesDe(u.id, r.agora());
    repo.apagarUsuario(u.id);
  }

  return { mudou, voltarAGuardar, apagarTudo };
}
