// Todas as leituras e gravações do robô. Nenhuma outra parte escreve SQL.
export const SEGUNDO = 1000;
export const MINUTO = 60 * SEGUNDO;
export const HORA = 60 * MINUTO;
export const DIA = 24 * HORA;

const AJUSTES_USUARIO = new Set([
  'avisar_apagadas',
  'avisar_editadas',
  'incluir_minhas',
  'sem_som',
  'so_escolhidas',
  'lembrar_apoio',
  'dias_guardar',
  'termos_apoio',
]);
const AJUSTES_CONVERSA = new Set(['regra', 'calada', 'sem_prazo', 'auto_apaga']);

/** No modo sem conteúdo guardamos só o aviso de que a mensagem existiu, por 7 dias. */
const DIAS_SEM_CONTEUDO = 7;
const prazo = (dias) => (dias || DIAS_SEM_CONTEUDO) * DIA;

const ctxUsuario = (id) => `usuario:${id}`;
const ctxConversa = (usuario, chat) => `conversa:${usuario}:${chat}`;
const ctxVersao = (m, numero) => `mensagem:${m.usuario_id}:${m.chat_id}:${m.mensagem_id}:${numero}`;
const ctxEnvio = (destino) => `envio:${destino}`;
const ctxEspera = (usuario) => `espera:${usuario}`;
const ctxAtendimento = (usuario) => `atendimento:${usuario}`;

export class Repositorio {
  constructor(banco, cifra) {
    this.banco = banco;
    this.cifra = cifra;
  }

  transacao(fazer) {
    return this.banco.transacao(fazer);
  }

  ponto(fazer) {
    return this.banco.ponto(fazer);
  }

  // ---------------------------------------------------------------- estado geral

  lerEstado(chave) {
    const linha = this.banco.q('SELECT valor FROM estado WHERE chave = ?').get(chave);
    return linha ? JSON.parse(linha.valor) : undefined;
  }

  gravarEstado(chave, valor) {
    this.banco
      .q('INSERT INTO estado (chave, valor) VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor')
      .run(chave, JSON.stringify(valor));
  }

  apagarEstado(chave) {
    this.banco.q('DELETE FROM estado WHERE chave = ?').run(chave);
  }

  /** Devolve falso quando a atualização já tinha sido tratada. */
  marcarAtualizacao(id, agora) {
    return (
      this.banco.q('INSERT INTO atualizacoes (id, recebida_em) VALUES (?, ?) ON CONFLICT DO NOTHING').run(id, agora)
        .changes === 1
    );
  }

  // ---------------------------------------------------------------- pessoas

  #montarUsuario(linha) {
    if (!linha) return undefined;
    return { ...linha, perfil: this.cifra.abrir(linha.perfil, ctxUsuario(linha.id)) };
  }

  usuario(id) {
    return this.#montarUsuario(this.banco.q('SELECT * FROM usuarios WHERE id = ?').get(id));
  }

  /** Cria a pessoa na primeira vez e mantém nome e idioma em dia. Sem idioma informado, vale o que já se sabe. */
  garantirUsuario({ id, chat, perfil, idioma }, agora) {
    const atual = this.usuario(id);
    if (!atual) {
      this.banco
        .q('INSERT INTO usuarios (id, chat_id, perfil, idioma, criado_em, visto_em) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, chat, this.cifra.fechar(perfil, ctxUsuario(id)), idioma ?? 'en', agora, agora);
      return { ...this.usuario(id), novo: true };
    }
    if (JSON.stringify(atual.perfil) !== JSON.stringify(perfil)) {
      this.banco.q('UPDATE usuarios SET perfil = ? WHERE id = ?').run(this.cifra.fechar(perfil, ctxUsuario(id)), id);
    }
    this.banco
      .q(
        `UPDATE usuarios SET chat_id = ?, visto_em = ?,
           idioma = CASE WHEN idioma_escolhido = 1 THEN idioma ELSE COALESCE(?, idioma) END
         WHERE id = ?`,
      )
      .run(chat, agora, idioma ?? null, id);
    return this.usuario(id);
  }

  ajustarUsuario(id, campo, valor) {
    if (!AJUSTES_USUARIO.has(campo)) throw new Error(`Ajuste desconhecido: ${campo}`);
    this.banco.q(`UPDATE usuarios SET ${campo} = ? WHERE id = ?`).run(valor, id);
  }

  escolherIdioma(id, idioma) {
    this.banco.q('UPDATE usuarios SET idioma = ?, idioma_escolhido = 1 WHERE id = ?').run(idioma, id);
  }

  /** Muda o tempo de guarda e recalcula o vencimento do que já está guardado. */
  mudarGuarda(id, dias, agora) {
    this.ajustarUsuario(id, 'dias_guardar', dias);
    if (dias === 0) this.apagarConteudoDe(id);
    this.banco
      .q(
        `UPDATE mensagens SET vence_em =
           MAX(MAX(enviada_em, COALESCE(apagada_em, 0), COALESCE(editada_em, 0)) + ?, ?)
         WHERE usuario_id = ? AND vence_em IS NOT NULL`,
      )
      .run(prazo(dias), agora, id);
    this.banco.q('DELETE FROM mensagens WHERE usuario_id = ? AND vence_em <= ?').run(id, agora);
  }

  /** Quantas mensagens já guardadas sairiam se o prazo mudasse para `dias`. */
  contarForaDoPrazo(id, dias, agora) {
    if (dias === 0) {
      return this.banco
        .q(
          `SELECT COUNT(*) AS n FROM mensagens WHERE usuario_id = ? AND chat_id NOT IN
             (SELECT chat_id FROM conversas WHERE usuario_id = ? AND sem_prazo = 1)`,
        )
        .get(id, id).n;
    }
    return this.banco
      .q(
        `SELECT COUNT(*) AS n FROM mensagens WHERE usuario_id = ? AND vence_em IS NOT NULL
           AND MAX(enviada_em, COALESCE(apagada_em, 0), COALESCE(editada_em, 0)) + ? <= ?`,
      )
      .get(id, prazo(dias), agora).n;
  }

  /** Passou para o modo sem conteúdo: o que já estava guardado, fora dos arquivos sem prazo, sai. */
  apagarConteudoDe(id) {
    this.banco
      .q(
        `DELETE FROM mensagens WHERE usuario_id = ? AND chat_id NOT IN
           (SELECT chat_id FROM conversas WHERE usuario_id = ? AND sem_prazo = 1)`,
      )
      .run(id, id);
  }

  marcarBloqueio(id, quando) {
    this.banco.q('UPDATE usuarios SET bloqueou_em = ? WHERE id = ?').run(quando, id);
  }

  somarContador(id, campo, quantos) {
    if (campo !== 'total_apagadas' && campo !== 'total_editadas') throw new Error('Contador desconhecido');
    this.banco.q(`UPDATE usuarios SET ${campo} = ${campo} + ? WHERE id = ?`).run(quantos, id);
  }

  registrarLembrete(id, marco, agora) {
    this.banco.q('UPDATE usuarios SET lembrete_marco = ?, lembrete_em = ? WHERE id = ?').run(marco, agora, id);
  }

  /** Apaga a pessoa e tudo o que é dela. Só os recibos de Stars ficam, por obrigação. */
  apagarUsuario(id) {
    this.banco.q('DELETE FROM envios WHERE destino IN (SELECT chat_id FROM usuarios WHERE id = ?)').run(id);
    this.banco.q('DELETE FROM usuarios WHERE id = ?').run(id);
    this.banco.q('DELETE FROM pedidos_apoio WHERE usuario_id = ? AND pago_em IS NULL').run(id);
  }

  // ---------------------------------------------------------------- ligação com a conta

  conexao(id) {
    return this.banco.q('SELECT * FROM conexoes WHERE id = ?').get(id);
  }

  gravarConexao({ id, usuario, ativa, criada }, agora) {
    this.banco
      .q(
        `INSERT INTO conexoes (id, usuario_id, ativa, criada_em, encerrada_em) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET ativa = excluded.ativa,
           encerrada_em = CASE WHEN excluded.ativa = 1 THEN NULL
                               ELSE COALESCE(conexoes.encerrada_em, excluded.encerrada_em) END`,
      )
      .run(id, usuario, ativa ? 1 : 0, criada, ativa ? null : agora);
    // Cada conta só aceita um robô ligado: uma ligação nova encerra as antigas.
    if (ativa) {
      this.banco
        .q('UPDATE conexoes SET ativa = 0, encerrada_em = ? WHERE usuario_id = ? AND id <> ? AND ativa = 1')
        .run(agora, usuario, id);
    }
  }

  conexaoAtiva(usuario) {
    return this.banco
      .q('SELECT * FROM conexoes WHERE usuario_id = ? AND ativa = 1 ORDER BY criada_em DESC LIMIT 1')
      .get(usuario);
  }

  /** A pessoa mandou parar, mas o robô segue ligado na conta dela: passa a ignorar o que chegar. */
  pararConexoesDe(usuario, agora) {
    this.banco
      .q(
        `INSERT INTO paradas (conexao, usuario_id, desde)
         SELECT id, usuario_id, ? FROM conexoes WHERE usuario_id = ? AND ativa = 1 ON CONFLICT DO NOTHING`,
      )
      .run(agora, usuario);
  }

  conexaoParada(id) {
    return this.banco.q('SELECT * FROM paradas WHERE conexao = ?').get(id);
  }

  paradaDe(usuario) {
    return this.banco.q('SELECT * FROM paradas WHERE usuario_id = ? ORDER BY desde DESC LIMIT 1').get(usuario);
  }

  tirarParadas(usuario) {
    this.banco.q('DELETE FROM paradas WHERE usuario_id = ?').run(usuario);
  }

  // ---------------------------------------------------------------- grupos

  grupo(chat) {
    return this.banco.q('SELECT * FROM grupos WHERE chat_id = ?').get(chat);
  }

  gruposDe(usuario) {
    return this.banco
      .q('SELECT * FROM grupos WHERE usuario_id = ? ORDER BY desde DESC, chat_id LIMIT 50')
      .all(usuario)
      .map((g) => ({ ...g, conversa: this.conversa(usuario, g.chat_id) }));
  }

  todosOsGrupos() {
    return this.banco.q('SELECT * FROM grupos ORDER BY chat_id').all();
  }

  gravarGrupo(chat, usuario, agora) {
    this.banco
      .q(
        `INSERT INTO grupos (chat_id, usuario_id, desde) VALUES (?, ?, ?)
         ON CONFLICT (chat_id) DO UPDATE SET usuario_id = excluded.usuario_id, desde = excluded.desde,
           percebe_apagadas = NULL, avisado_em = NULL, aviso_id = NULL`,
      )
      .run(chat, usuario, agora);
  }

  marcarGrupoAvisado(chat, mensagem, agora) {
    this.banco.q('UPDATE grupos SET avisado_em = ?, aviso_id = ? WHERE chat_id = ?').run(agora, mensagem, chat);
  }

  /** O robô virou administrador ou mudou de permissão: descobre de novo o que consegue fazer ali. */
  testarGrupoDeNovo(chat, agora) {
    this.banco.q('UPDATE grupos SET percebe_apagadas = NULL, desde = ? WHERE chat_id = ?').run(agora, chat);
  }

  /** Grupos em que ainda falta descobrir se o robô percebe apagadas. */
  gruposParaTestar(antes) {
    return this.banco.q('SELECT * FROM grupos WHERE percebe_apagadas IS NULL AND desde <= ? LIMIT 5').all(antes);
  }

  marcarPercepcao(chat, percebe) {
    this.banco.q('UPDATE grupos SET percebe_apagadas = ? WHERE chat_id = ?').run(percebe ? 1 : 0, chat);
  }

  /** O grupo virou supergrupo e trocou de número: segue com o mesmo responsável e os mesmos ajustes. */
  levarGrupo(antigo, novo, perfil, agora) {
    const g = this.grupo(antigo);
    if (!g) return undefined;
    const c = this.conversa(g.usuario_id, antigo);
    this.garantirConversa(g.usuario_id, novo, perfil, agora);
    for (const campo of AJUSTES_CONVERSA) this.ajustarConversa(g.usuario_id, novo, campo, c[campo]);
    this.gravarGrupo(novo, g.usuario_id, agora);
    this.banco
      .q('UPDATE grupos SET percebe_apagadas = ?, avisado_em = ? WHERE chat_id = ?')
      .run(g.percebe_apagadas, g.avisado_em, novo);
    this.apagarGrupo(antigo);
    return this.grupo(novo);
  }

  apagarGrupo(chat) {
    this.banco.q('UPDATE mensagens SET conferir_em = NULL WHERE chat_id = ? AND conferir_em IS NOT NULL').run(chat);
    this.banco.q('DELETE FROM grupos WHERE chat_id = ?').run(chat);
  }

  marcarConferencia(id, quando, vezes) {
    this.banco.q('UPDATE mensagens SET conferir_em = ?, conferencias = ? WHERE id = ?').run(quando, vezes, id);
  }

  /** Grupos com alguma mensagem na hora de perguntar se ainda existe. */
  gruposParaConferir(agora) {
    return this.banco
      .q(
        `SELECT g.* FROM grupos g WHERE g.percebe_apagadas = 1 AND EXISTS (
           SELECT 1 FROM mensagens m WHERE m.chat_id = g.chat_id AND m.usuario_id = g.usuario_id AND m.conferir_em <= ?)
         ORDER BY g.chat_id`,
      )
      .all(agora);
  }

  /** A próxima desse grupo; as que foram conferidas menos vezes vêm antes. */
  mensagemParaConferir(g, agora) {
    return this.banco
      .q(
        `SELECT * FROM mensagens WHERE chat_id = ? AND usuario_id = ? AND conferir_em <= ?
         ORDER BY conferencias, conferir_em LIMIT 1`,
      )
      .get(g.chat_id, g.usuario_id, agora);
  }

  /** Outra mensagem do grupo, a mais nova, para confirmar que o Telegram está respondendo direito. */
  outraDoGrupo(m) {
    return this.banco
      .q(
        `SELECT * FROM mensagens WHERE chat_id = ? AND usuario_id = ? AND conferir_em IS NOT NULL AND id <> ?
           AND (album IS NULL OR album IS NOT ?)
         ORDER BY mensagem_id DESC LIMIT 1`,
      )
      .get(m.chat_id, m.usuario_id, m.id, m.album);
  }

  /** Uma sumiu: as vizinhas costumam sumir juntas, então são conferidas em seguida. */
  adiantarConferencia(m, agora, quantas) {
    this.banco
      .q(
        `UPDATE mensagens SET conferir_em = ? WHERE id IN (
           SELECT id FROM mensagens WHERE chat_id = ? AND usuario_id = ? AND conferir_em > ?
           ORDER BY ABS(mensagem_id - ?) LIMIT ?)`,
      )
      .run(agora, m.chat_id, m.usuario_id, agora, m.mensagem_id, quantas);
  }

  /** Só as mais novas de cada grupo continuam sendo conferidas. */
  limitarConferencias(porGrupo) {
    for (const { chat_id } of this.banco.q('SELECT chat_id FROM grupos').all()) {
      this.banco
        .q(
          `UPDATE mensagens SET conferir_em = NULL WHERE chat_id = ? AND conferir_em IS NOT NULL AND id NOT IN (
             SELECT id FROM mensagens WHERE chat_id = ? AND conferir_em IS NOT NULL ORDER BY mensagem_id DESC LIMIT ?)`,
        )
        .run(chat_id, chat_id, porGrupo);
    }
  }

  // ---------------------------------------------------------------- conversas

  #montarConversa(linha) {
    if (!linha) return undefined;
    return { ...linha, perfil: this.cifra.abrir(linha.perfil, ctxConversa(linha.usuario_id, linha.chat_id)) };
  }

  conversa(usuario, chat) {
    return this.#montarConversa(
      this.banco.q('SELECT * FROM conversas WHERE usuario_id = ? AND chat_id = ?').get(usuario, chat),
    );
  }

  garantirConversa(usuario, chat, perfil, agora) {
    const atual = this.conversa(usuario, chat);
    if (!atual) {
      this.banco
        .q('INSERT INTO conversas (usuario_id, chat_id, perfil, ultima_em) VALUES (?, ?, ?, ?)')
        .run(usuario, chat, this.cifra.fechar(perfil, ctxConversa(usuario, chat)), agora);
      return this.conversa(usuario, chat);
    }
    const mudou = JSON.stringify(atual.perfil) !== JSON.stringify(perfil);
    if (mudou) {
      this.banco
        .q('UPDATE conversas SET perfil = ?, ultima_em = ? WHERE usuario_id = ? AND chat_id = ?')
        .run(this.cifra.fechar(perfil, ctxConversa(usuario, chat)), agora, usuario, chat);
      atual.perfil = perfil;
    } else {
      this.banco.q('UPDATE conversas SET ultima_em = ? WHERE usuario_id = ? AND chat_id = ?').run(agora, usuario, chat);
    }
    atual.ultima_em = agora;
    return atual;
  }

  listarConversas(usuario, pagina, tamanho) {
    const total = this.banco.q('SELECT COUNT(*) AS n FROM conversas WHERE usuario_id = ?').get(usuario).n;
    const itens = this.banco
      .q('SELECT * FROM conversas WHERE usuario_id = ? ORDER BY ultima_em DESC, chat_id LIMIT ? OFFSET ?')
      .all(usuario, tamanho, pagina * tamanho)
      .map((l) => this.#montarConversa(l));
    return { total, itens };
  }

  ajustarConversa(usuario, chat, campo, valor) {
    if (!AJUSTES_CONVERSA.has(campo)) throw new Error(`Ajuste desconhecido: ${campo}`);
    this.banco.q(`UPDATE conversas SET ${campo} = ? WHERE usuario_id = ? AND chat_id = ?`).run(valor, usuario, chat);
  }

  /** Arquivo sem prazo. Ao desligar, a contagem recomeça agora: nada some de surpresa. */
  mudarSemPrazo(usuario, chat, ligado, dias, agora) {
    this.ajustarConversa(usuario, chat, 'sem_prazo', ligado ? 1 : 0);
    this.banco
      .q('UPDATE mensagens SET vence_em = ? WHERE usuario_id = ? AND chat_id = ?')
      .run(ligado ? null : agora + prazo(dias), usuario, chat);
  }

  apagarMensagensDaConversa(usuario, chat) {
    this.banco.q('DELETE FROM exclusoes WHERE usuario_id = ? AND chat_id = ?').run(usuario, chat);
    return Number(
      this.banco.q('DELETE FROM mensagens WHERE usuario_id = ? AND chat_id = ?').run(usuario, chat).changes,
    );
  }

  contarDaConversa(usuario, chat) {
    return this.banco
      .q(
        `SELECT COUNT(*) AS guardadas, COUNT(apagada_em) AS apagadas, COUNT(editada_em) AS editadas
         FROM mensagens WHERE usuario_id = ? AND chat_id = ?`,
      )
      .get(usuario, chat);
  }

  // ---------------------------------------------------------------- mensagens

  /** Guarda a mensagem nova. Devolve undefined se ela já estava guardada. */
  guardarMensagem({ usuario, chat, mensagem, minha, album, enviada, some, conteudo, semPrazo, dias }, agora) {
    const r = this.banco
      .q(
        `INSERT INTO mensagens (usuario_id, chat_id, mensagem_id, minha, tipo, album, enviada_em, some_em, vence_em)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      )
      .run(
        usuario,
        chat,
        mensagem,
        minha ? 1 : 0,
        conteudo.t,
        album ?? null,
        enviada,
        some ?? null,
        semPrazo ? null : Math.max(enviada, agora) + prazo(dias),
      );
    if (r.changes !== 1) return undefined;
    const id = Number(r.lastInsertRowid);
    this.#gravarVersao({ id, usuario_id: usuario, chat_id: chat, mensagem_id: mensagem }, 1, enviada, conteudo);
    return id;
  }

  #gravarVersao(m, numero, desde, conteudo) {
    this.banco
      .q('INSERT INTO versoes (mensagem, numero, desde, conteudo) VALUES (?, ?, ?, ?)')
      .run(m.id, numero, desde, this.cifra.fechar(conteudo, ctxVersao(m, numero)));
  }

  mensagem(usuario, chat, mensagem) {
    return this.banco
      .q('SELECT * FROM mensagens WHERE usuario_id = ? AND chat_id = ? AND mensagem_id = ?')
      .get(usuario, chat, mensagem);
  }

  /** Só devolve se a mensagem for mesmo desta pessoa. */
  mensagemDe(usuario, id) {
    return this.banco.q('SELECT * FROM mensagens WHERE id = ? AND usuario_id = ?').get(id, usuario);
  }

  versao(m, numero) {
    const linha = this.banco.q('SELECT * FROM versoes WHERE mensagem = ? AND numero = ?').get(m.id, numero);
    return linha && { numero, desde: linha.desde, conteudo: this.cifra.abrir(linha.conteudo, ctxVersao(m, numero)) };
  }

  versaoAtual(m) {
    return this.versao(m, m.versoes);
  }

  versoes(m) {
    return this.banco
      .q('SELECT * FROM versoes WHERE mensagem = ? ORDER BY numero')
      .all(m.id)
      .map((l) => ({
        numero: l.numero,
        desde: l.desde,
        conteudo: this.cifra.abrir(l.conteudo, ctxVersao(m, l.numero)),
      }));
  }

  novaVersao(m, conteudo, desde, dias) {
    const numero = m.versoes + 1;
    this.#gravarVersao(m, numero, desde, conteudo);
    this.banco
      .q(
        `UPDATE mensagens SET versoes = ?, editada_em = ?, tipo = ?,
           vence_em = CASE WHEN vence_em IS NULL THEN NULL ELSE MAX(vence_em, ?) END
         WHERE id = ?`,
      )
      .run(numero, desde, conteudo.t, desde + prazo(dias), m.id);
    return numero;
  }

  /** Troca o conteúdo guardado sem contar como edição (ex.: o Telegram só completou um dado). */
  trocarVersaoAtual(m, conteudo) {
    this.banco
      .q('UPDATE versoes SET conteudo = ? WHERE mensagem = ? AND numero = ?')
      .run(this.cifra.fechar(conteudo, ctxVersao(m, m.versoes)), m.id, m.versoes);
  }

  // ---------------------------------------------------------------- apagadas e editadas

  marcarApagada(m, exclusao, agora, dias) {
    return (
      this.banco
        .q(
          `UPDATE mensagens SET apagada_em = ?, exclusao_id = ?, conferir_em = NULL,
             vence_em = CASE WHEN vence_em IS NULL THEN NULL ELSE MAX(vence_em, ?) END
           WHERE id = ? AND apagada_em IS NULL`,
        )
        .run(agora, exclusao, agora + prazo(dias), m.id).changes === 1
    );
  }

  /** Apagadas em sequência na mesma conversa entram na mesma exclusão. */
  abrirExclusao(usuario, chat, agora, { juntar, maximo }) {
    const aberta = this.banco
      .q(
        `SELECT * FROM exclusoes WHERE usuario_id = ? AND chat_id = ? AND avisada_em IS NULL AND fecha_em >= ?
         ORDER BY id DESC LIMIT 1`,
      )
      .get(usuario, chat, agora);
    if (aberta) {
      this.banco
        .q('UPDATE exclusoes SET fecha_em = ? WHERE id = ?')
        .run(Math.max(aberta.fecha_em, Math.min(agora + juntar, aberta.aberta_em + maximo)), aberta.id);
      return aberta.id;
    }
    return Number(
      this.banco
        .q('INSERT INTO exclusoes (usuario_id, chat_id, aberta_em, fecha_em) VALUES (?, ?, ?, ?)')
        .run(usuario, chat, agora, agora + juntar).lastInsertRowid,
    );
  }

  exclusoesParaAvisar(agora) {
    return this.banco
      .q('SELECT * FROM exclusoes WHERE avisada_em IS NULL AND fecha_em <= ? ORDER BY id LIMIT 50')
      .all(agora);
  }

  exclusaoDe(usuario, id) {
    return this.banco.q('SELECT * FROM exclusoes WHERE id = ? AND usuario_id = ?').get(id, usuario);
  }

  fecharExclusao(id, agora) {
    this.banco.q('UPDATE exclusoes SET avisada_em = ? WHERE id = ?').run(agora, id);
  }

  /** Em ordem de envio. Se passar do limite, ficam as mais recentes. */
  mensagensDaExclusao(id, limite = 5000) {
    return this.banco
      .q('SELECT * FROM mensagens WHERE exclusao_id = ? ORDER BY enviada_em DESC, mensagem_id DESC LIMIT ?')
      .all(id, limite)
      .reverse();
  }

  /** Edições em sequência da mesma mensagem: o aviso compara a primeira com a última. */
  abrirEdicao(m, deVersao, agora, { juntar, maximo }) {
    const aberta = this.banco.q('SELECT * FROM edicoes WHERE mensagem = ?').get(m.id);
    if (aberta) {
      this.banco
        .q('UPDATE edicoes SET fecha_em = ? WHERE mensagem = ?')
        .run(Math.max(aberta.fecha_em, Math.min(agora + juntar, aberta.aberta_em + maximo)), m.id);
      return;
    }
    this.banco
      .q('INSERT INTO edicoes (mensagem, de_versao, aberta_em, fecha_em) VALUES (?, ?, ?, ?)')
      .run(m.id, deVersao, agora, agora + juntar);
  }

  edicoesParaAvisar(agora) {
    return this.banco
      .q(
        `SELECT m.*, e.de_versao FROM edicoes e JOIN mensagens m ON m.id = e.mensagem
         WHERE e.fecha_em <= ? ORDER BY e.fecha_em, m.id LIMIT 50`,
      )
      .all(agora);
  }

  edicaoAberta(m) {
    return this.banco.q('SELECT * FROM edicoes WHERE mensagem = ?').get(m.id);
  }

  fecharEdicao(idMensagem) {
    this.banco.q('DELETE FROM edicoes WHERE mensagem = ?').run(idMensagem);
  }

  // ---------------------------------------------------------------- histórico, números e cópias

  historico({ usuario, oque, chat, tipos, desde, incluirMinhas }, pagina, tamanho) {
    const data =
      oque === 'apagadas'
        ? 'apagada_em'
        : oque === 'editadas'
          ? 'editada_em'
          : 'MAX(COALESCE(apagada_em, 0), COALESCE(editada_em, 0))';
    const filtros = ['usuario_id = ?'];
    const valores = [usuario];
    if (oque === 'apagadas') filtros.push('apagada_em IS NOT NULL');
    else if (oque === 'editadas') filtros.push('editada_em IS NOT NULL');
    else filtros.push('(apagada_em IS NOT NULL OR editada_em IS NOT NULL)');
    if (chat) {
      filtros.push('chat_id = ?');
      valores.push(chat);
    }
    if (tipos?.length) {
      filtros.push(`tipo IN (${tipos.map(() => '?').join(', ')})`);
      valores.push(...tipos);
    }
    if (desde) {
      filtros.push(`${data} >= ?`);
      valores.push(desde);
    }
    if (!incluirMinhas) filtros.push('minha = 0');
    const onde = filtros.join(' AND ');
    const total = this.banco.q(`SELECT COUNT(*) AS n FROM mensagens WHERE ${onde}`).get(...valores).n;
    const itens = this.banco
      .q(`SELECT *, ${data} AS quando FROM mensagens WHERE ${onde} ORDER BY quando DESC, id DESC LIMIT ? OFFSET ?`)
      .all(...valores, tamanho, pagina * tamanho);
    return { total, itens };
  }

  numerosDe(usuario) {
    const geral = this.banco
      .q(
        `SELECT COUNT(*) AS guardadas, COUNT(apagada_em) AS apagadas, COUNT(editada_em) AS editadas
         FROM mensagens WHERE usuario_id = ?`,
      )
      .get(usuario);
    const conversas = this.banco
      .q(
        `SELECT chat_id, COUNT(apagada_em) AS apagadas, COUNT(editada_em) AS editadas
         FROM mensagens WHERE usuario_id = ? AND minha = 0
         GROUP BY chat_id HAVING apagadas + editadas > 0
         ORDER BY apagadas + editadas DESC, chat_id LIMIT 5`,
      )
      .all(usuario)
      .map((l) => ({ ...l, conversa: this.conversa(usuario, l.chat_id) }));
    const tipos = this.banco
      .q(
        `SELECT tipo, COUNT(*) AS n FROM mensagens
         WHERE usuario_id = ? AND apagada_em IS NOT NULL GROUP BY tipo ORDER BY n DESC, tipo LIMIT 6`,
      )
      .all(usuario);
    return { geral, conversas, tipos };
  }

  /** Percorre as mensagens guardadas em blocos, para exportar sem encher a memória. */
  *percorrerMensagens(usuario, chat, limite) {
    let ultimaData = -1;
    let ultimoId = -1;
    let restam = limite;
    while (restam > 0) {
      const bloco = this.banco
        .q(
          `SELECT * FROM mensagens
           WHERE usuario_id = ? AND (? IS NULL OR chat_id = ?) AND (enviada_em, id) > (?, ?)
           ORDER BY enviada_em, id LIMIT ?`,
        )
        .all(usuario, chat, chat, ultimaData, ultimoId, Math.min(500, restam));
      if (!bloco.length) return;
      for (const m of bloco) yield { ...m, lista: this.versoes(m) };
      restam -= bloco.length;
      ultimaData = bloco.at(-1).enviada_em;
      ultimoId = bloco.at(-1).id;
    }
  }

  // ---------------------------------------------------------------- fila de envio

  enfileirar(destino, passos, agora, { prioridade = 5, lote = null } = {}) {
    if (!passos.length) return undefined;
    return Number(
      this.banco
        .q('INSERT INTO envios (destino, prioridade, dados, criado_em, proxima_em, lote) VALUES (?, ?, ?, ?, ?, ?)')
        .run(destino, prioridade, this.cifra.fechar({ passos }, ctxEnvio(destino)), agora, agora, lote)
        .lastInsertRowid,
    );
  }

  /** O primeiro envio de cada destino, em ordem de prioridade. */
  proximosEnvios(agora, limite) {
    return this.banco
      .q(
        `SELECT e.* FROM envios e INDEXED BY envios_ordem
         WHERE e.proxima_em <= ? AND NOT EXISTS (
           SELECT 1 FROM envios x WHERE x.destino = e.destino
             AND (x.prioridade, x.id) < (e.prioridade, e.id))
         ORDER BY e.prioridade, e.id LIMIT ?`,
      )
      .all(agora, limite)
      .map((l) => ({ ...l, dados: this.cifra.abrir(l.dados, ctxEnvio(l.destino)) }));
  }

  /** Quando vence o próximo envio adiado (null se não houver). */
  proximaHoraDeEnvio(agora) {
    return this.banco.q('SELECT MIN(proxima_em) AS quando FROM envios WHERE proxima_em > ?').get(agora).quando;
  }

  avancarEnvio(envio) {
    this.banco
      .q('UPDATE envios SET passo = ?, tentativas = 0, dados = ? WHERE id = ?')
      .run(envio.passo, this.cifra.fechar(envio.dados, ctxEnvio(envio.destino)), envio.id);
  }

  adiarEnvio(id, quando, tentativas) {
    this.banco.q('UPDATE envios SET proxima_em = ?, tentativas = ? WHERE id = ?').run(quando, tentativas, id);
  }

  concluirEnvio(id) {
    this.banco.q('DELETE FROM envios WHERE id = ?').run(id);
  }

  descartarEnviosPara(destino) {
    this.banco.q('DELETE FROM envios WHERE destino = ?').run(destino);
  }

  descartarLote(destino, lote) {
    this.banco.q('DELETE FROM envios WHERE destino = ? AND lote = ?').run(destino, lote);
  }

  temEnvio(destino, lote) {
    return this.banco.q('SELECT 1 FROM envios WHERE destino = ? AND lote = ? LIMIT 1').get(destino, lote) !== undefined;
  }

  contarEnvios(lote) {
    return this.banco.q('SELECT COUNT(*) AS n FROM envios WHERE lote = ?').get(lote).n;
  }

  // ---------------------------------------------------------------- respostas aguardadas

  esperar(usuario, tipo, dados, vence) {
    this.banco
      .q(
        `INSERT INTO esperas (usuario_id, tipo, dados, vence_em) VALUES (?, ?, ?, ?)
         ON CONFLICT (usuario_id) DO UPDATE SET tipo = excluded.tipo, dados = excluded.dados, vence_em = excluded.vence_em`,
      )
      .run(usuario, tipo, dados === undefined ? null : this.cifra.fechar(dados, ctxEspera(usuario)), vence);
  }

  espera(usuario, agora) {
    const linha = this.banco.q('SELECT * FROM esperas WHERE usuario_id = ? AND vence_em > ?').get(usuario, agora);
    return linha && { tipo: linha.tipo, dados: linha.dados && this.cifra.abrir(linha.dados, ctxEspera(usuario)) };
  }

  pararDeEsperar(usuario) {
    return this.banco.q('DELETE FROM esperas WHERE usuario_id = ?').run(usuario).changes === 1;
  }

  // ---------------------------------------------------------------- apoio em Stars

  criarPedido({ id, usuario, estrelas, mensal }, agora) {
    this.banco
      .q('INSERT INTO pedidos_apoio (id, usuario_id, estrelas, mensal, criado_em) VALUES (?, ?, ?, ?, ?)')
      .run(id, usuario, estrelas, mensal ? 1 : 0, agora);
  }

  pedido(id) {
    return this.banco.q('SELECT * FROM pedidos_apoio WHERE id = ?').get(id);
  }

  marcarPedidoPago(id, agora) {
    this.banco.q('UPDATE pedidos_apoio SET pago_em = COALESCE(pago_em, ?) WHERE id = ?').run(agora, id);
  }

  /** Devolve falso se este pagamento já estava registrado. */
  registrarPagamento({ cobranca, pedido, usuario, estrelas, mensal, pago, vale, origem }) {
    return (
      this.banco
        .q(
          `INSERT INTO pagamentos (cobranca, pedido, usuario_id, estrelas, mensal, pago_em, vale_ate, origem)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
        )
        .run(cobranca, pedido ?? null, usuario, estrelas, mensal ? 1 : 0, pago, vale ?? null, origem).changes === 1
    );
  }

  pagamento(cobranca) {
    return this.banco.q('SELECT * FROM pagamentos WHERE cobranca = ?').get(cobranca);
  }

  pagamentoNumero(numero) {
    return this.banco.q('SELECT * FROM pagamentos WHERE numero = ?').get(numero);
  }

  /** O Telegram identifica uma assinatura pela primeira cobrança dela. */
  primeiraCobranca(pedido) {
    return this.banco
      .q('SELECT * FROM pagamentos WHERE pedido = ? ORDER BY pago_em, numero LIMIT 1')
      .get(pedido);
  }

  ultimaCobranca(pedido) {
    return this.banco
      .q('SELECT * FROM pagamentos WHERE pedido = ? ORDER BY pago_em DESC, numero DESC LIMIT 1')
      .get(pedido);
  }

  /** O extrato chegou antes do aviso: o pagamento já estava anotado, mas falta agradecer. */
  confirmarPeloAviso(cobranca) {
    return (
      this.banco.q("UPDATE pagamentos SET origem = 'aviso' WHERE cobranca = ? AND origem = 'extrato'").run(cobranca)
        .changes === 1
    );
  }

  pagamentosDe(usuario, limite = 20) {
    return this.banco
      .q('SELECT * FROM pagamentos WHERE usuario_id = ? ORDER BY pago_em DESC, numero DESC LIMIT ?')
      .all(usuario, limite);
  }

  totalApoiado(usuario) {
    return this.banco
      .q(
        `SELECT COALESCE(SUM(estrelas), 0) AS estrelas, MAX(pago_em) AS ultimo
         FROM pagamentos WHERE usuario_id = ? AND devolvido_em IS NULL`,
      )
      .get(usuario);
  }

  marcarDevolvido(cobranca, agora) {
    return (
      this.banco
        .q('UPDATE pagamentos SET devolvido_em = ? WHERE cobranca = ? AND devolvido_em IS NULL')
        .run(agora, cobranca).changes === 1
    );
  }

  /** O apoio mensal em vigor, se houver. Os que ainda renovam vêm antes dos cancelados. */
  mensalAtivo(usuario, agora) {
    return this.banco
      .q(
        `SELECT * FROM pagamentos WHERE usuario_id = ? AND mensal = 1 AND vale_ate > ? AND devolvido_em IS NULL
         ORDER BY cancelado_em IS NOT NULL, vale_ate DESC LIMIT 1`,
      )
      .get(usuario, agora);
  }

  /** `quando` vazio desfaz o cancelamento. */
  marcarMensalCancelado(pedido, quando) {
    this.banco.q('UPDATE pagamentos SET cancelado_em = ? WHERE pedido = ? AND mensal = 1').run(quando, pedido);
  }

  resumoDoApoio(desde) {
    return this.banco
      .q(
        `SELECT COUNT(*) AS pagamentos, COALESCE(SUM(estrelas), 0) AS estrelas,
           COUNT(DISTINCT usuario_id) AS pessoas,
           COALESCE(SUM(CASE WHEN devolvido_em IS NOT NULL THEN estrelas END), 0) AS devolvidas
         FROM pagamentos WHERE pago_em >= ?`,
      )
      .get(desde);
  }

  ultimosPagamentos(limite) {
    return this.banco.q('SELECT * FROM pagamentos ORDER BY pago_em DESC, numero DESC LIMIT ?').all(limite);
  }

  todosPagamentos() {
    return this.banco.q('SELECT * FROM pagamentos ORDER BY pago_em, numero').all();
  }

  // ---------------------------------------------------------------- atendimento

  abrirAtendimento(usuario, assunto, dados, agora) {
    return Number(
      this.banco
        .q('INSERT INTO atendimentos (usuario_id, assunto, dados, criado_em) VALUES (?, ?, ?, ?)')
        .run(usuario, assunto, this.cifra.fechar(dados, ctxAtendimento(usuario)), agora).lastInsertRowid,
    );
  }

  atendimento(id) {
    const linha = this.banco.q('SELECT * FROM atendimentos WHERE id = ?').get(id);
    return linha && { ...linha, dados: this.cifra.abrir(linha.dados, ctxAtendimento(linha.usuario_id)) };
  }

  atendimentosAbertos(limite = 10) {
    return this.banco
      .q('SELECT * FROM atendimentos WHERE respondido_em IS NULL ORDER BY criado_em LIMIT ?')
      .all(limite)
      .map((l) => ({ ...l, dados: this.cifra.abrir(l.dados, ctxAtendimento(l.usuario_id)) }));
  }

  atendimentosDe(usuario) {
    return this.banco
      .q('SELECT * FROM atendimentos WHERE usuario_id = ? ORDER BY criado_em')
      .all(usuario)
      .map((l) => ({ ...l, dados: this.cifra.abrir(l.dados, ctxAtendimento(l.usuario_id)) }));
  }

  contarAtendimentos(usuario, desde) {
    return this.banco
      .q("SELECT COUNT(*) AS n FROM atendimentos WHERE usuario_id = ? AND assunto = 'ajuda' AND criado_em >= ?")
      .get(usuario, desde).n;
  }

  /** O pedido de devolução ainda sem resposta para este pagamento, se houver. */
  devolucaoAberta(usuario, pagamento) {
    return this.banco
      .q("SELECT * FROM atendimentos WHERE usuario_id = ? AND assunto = 'devolucao' AND respondido_em IS NULL")
      .all(usuario)
      .map((l) => ({ ...l, dados: this.cifra.abrir(l.dados, ctxAtendimento(l.usuario_id)) }))
      .find((a) => a.dados.pagamento === pagamento);
  }

  fecharAtendimento(id, agora) {
    return (
      this.banco
        .q('UPDATE atendimentos SET respondido_em = ? WHERE id = ? AND respondido_em IS NULL')
        .run(agora, id).changes === 1
    );
  }

  // ---------------------------------------------------------------- números do dono

  numerosGerais(agora) {
    const um = (sql, ...v) => this.banco.q(sql).get(...v).n;
    return {
      pessoas: um('SELECT COUNT(*) AS n FROM usuarios'),
      ligadas: um('SELECT COUNT(DISTINCT usuario_id) AS n FROM conexoes WHERE ativa = 1'),
      bloquearam: um('SELECT COUNT(*) AS n FROM usuarios WHERE bloqueou_em IS NOT NULL'),
      novas: um('SELECT COUNT(*) AS n FROM usuarios WHERE criado_em >= ?', agora - 7 * DIA),
      apagadas: um('SELECT COALESCE(SUM(total_apagadas), 0) AS n FROM usuarios'),
      editadas: um('SELECT COALESCE(SUM(total_editadas), 0) AS n FROM usuarios'),
      naFila: um('SELECT COUNT(*) AS n FROM envios'),
      atendimentos: um('SELECT COUNT(*) AS n FROM atendimentos WHERE respondido_em IS NULL'),
    };
  }

  destinosParaAviso() {
    return this.banco.q('SELECT id, chat_id, idioma FROM usuarios WHERE bloqueou_em IS NULL ORDER BY id').all();
  }

  // ---------------------------------------------------------------- limpeza

  apagarVencidas(agora, limite) {
    return Number(
      this.banco
        .q('DELETE FROM mensagens WHERE id IN (SELECT id FROM mensagens WHERE vence_em <= ? LIMIT ?)')
        .run(agora, limite).changes,
    );
  }

  /** Quem bloqueou o robô, ou não o usa mais em lugar nenhum e não voltou, tem os dados apagados. */
  pessoasParaEsquecer(antes) {
    return this.banco
      .q(
        `SELECT u.id FROM usuarios u
         WHERE u.bloqueou_em < ?
            OR (u.visto_em < ?
              AND NOT EXISTS (SELECT 1 FROM conexoes c WHERE c.usuario_id = u.id AND (c.ativa = 1 OR c.encerrada_em >= ?))
              AND NOT EXISTS (SELECT 1 FROM grupos g WHERE g.usuario_id = u.id))
         LIMIT 100`,
      )
      .all(antes, antes, antes)
      .map((l) => l.id);
  }

  /** Desligou o robô da conta há tempo demais: as conversas particulares saem, mesmo as sem prazo. */
  apagarConversasDeDesligados(antes) {
    return Number(
      this.banco
        .q(
          `DELETE FROM conversas WHERE chat_id > 0 AND usuario_id IN (
             SELECT c.usuario_id FROM conexoes c GROUP BY c.usuario_id
             HAVING MAX(c.ativa) = 0 AND MAX(COALESCE(c.encerrada_em, 0)) < ?)`,
        )
        .run(antes).changes,
    );
  }

  limparRestos(agora) {
    this.banco.q('DELETE FROM atualizacoes WHERE recebida_em < ?').run(agora - 8 * DIA);
    this.banco.q('DELETE FROM esperas WHERE vence_em <= ?').run(agora);
    this.banco
      .q(
        `DELETE FROM exclusoes WHERE avisada_em IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.exclusao_id = exclusoes.id)`,
      )
      .run();
    // Recibos: até 5 anos.
    this.banco.q('DELETE FROM pagamentos WHERE pago_em < ?').run(agora - 5 * 365 * DIA);
    this.banco
      .q(
        `DELETE FROM pedidos_apoio WHERE criado_em < ?
           AND NOT EXISTS (SELECT 1 FROM pagamentos p WHERE p.pedido = pedidos_apoio.id)`,
      )
      .run(agora - 60 * DIA);
    this.banco
      .q('DELETE FROM atendimentos WHERE COALESCE(respondido_em, criado_em) < ?')
      .run(agora - 180 * DIA);
    this.banco
      .q(
        `DELETE FROM conversas WHERE regra = 'padrao' AND calada = 0 AND sem_prazo = 0 AND ultima_em < ?
           AND NOT EXISTS (SELECT 1 FROM mensagens m WHERE m.usuario_id = conversas.usuario_id AND m.chat_id = conversas.chat_id)
           AND NOT EXISTS (SELECT 1 FROM grupos g WHERE g.usuario_id = conversas.usuario_id AND g.chat_id = conversas.chat_id)`,
      )
      .run(agora - 90 * DIA);
  }
}
