// Banco de dados (SQLite que já vem no Node). Abre, cria as tabelas e cuida das transações.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const MIGRACOES = [
  `
  CREATE TABLE estado (
    chave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
  ) STRICT, WITHOUT ROWID;

  CREATE TABLE atualizacoes (
    id INTEGER PRIMARY KEY,
    recebida_em INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX atualizacoes_data ON atualizacoes (recebida_em);

  CREATE TABLE usuarios (
    id INTEGER PRIMARY KEY,
    chat_id INTEGER NOT NULL,
    perfil BLOB NOT NULL,
    idioma TEXT NOT NULL,
    idioma_escolhido INTEGER NOT NULL DEFAULT 0 CHECK (idioma_escolhido IN (0, 1)),
    criado_em INTEGER NOT NULL,
    visto_em INTEGER NOT NULL,
    bloqueou_em INTEGER,
    avisar_apagadas INTEGER NOT NULL DEFAULT 1 CHECK (avisar_apagadas IN (0, 1)),
    avisar_editadas INTEGER NOT NULL DEFAULT 1 CHECK (avisar_editadas IN (0, 1)),
    incluir_minhas INTEGER NOT NULL DEFAULT 0 CHECK (incluir_minhas IN (0, 1)),
    sem_som INTEGER NOT NULL DEFAULT 0 CHECK (sem_som IN (0, 1)),
    so_escolhidas INTEGER NOT NULL DEFAULT 0 CHECK (so_escolhidas IN (0, 1)),
    lembrar_apoio INTEGER NOT NULL DEFAULT 1 CHECK (lembrar_apoio IN (0, 1)),
    dias_guardar INTEGER NOT NULL DEFAULT 30 CHECK (dias_guardar BETWEEN 0 AND 365),
    termos_apoio INTEGER NOT NULL DEFAULT 0,
    total_apagadas INTEGER NOT NULL DEFAULT 0,
    total_editadas INTEGER NOT NULL DEFAULT 0,
    lembrete_em INTEGER NOT NULL DEFAULT 0,
    lembrete_marco INTEGER NOT NULL DEFAULT 0
  ) STRICT;

  CREATE TABLE conexoes (
    id TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    ativa INTEGER NOT NULL CHECK (ativa IN (0, 1)),
    criada_em INTEGER NOT NULL,
    encerrada_em INTEGER
  ) STRICT;
  CREATE INDEX conexoes_usuario ON conexoes (usuario_id, ativa);

  -- Quem mandou apagar tudo e parar continua com o robô ligado na conta até tirá-lo de lá.
  -- Fica só este número, para o robô saber que deve ignorar as mensagens.
  CREATE TABLE paradas (
    conexao TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL,
    desde INTEGER NOT NULL
  ) STRICT, WITHOUT ROWID;
  CREATE INDEX paradas_usuario ON paradas (usuario_id);

  CREATE TABLE conversas (
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    chat_id INTEGER NOT NULL,
    perfil BLOB NOT NULL,
    regra TEXT NOT NULL DEFAULT 'padrao' CHECK (regra IN ('padrao', 'guardar', 'ignorar')),
    calada INTEGER NOT NULL DEFAULT 0 CHECK (calada IN (0, 1)),
    sem_prazo INTEGER NOT NULL DEFAULT 0 CHECK (sem_prazo IN (0, 1)),
    -- Segundos do relógio do Telegram que apaga sozinho as mensagens novas da conversa; 0 é desligado.
    auto_apaga INTEGER NOT NULL DEFAULT 0,
    ultima_em INTEGER NOT NULL,
    PRIMARY KEY (usuario_id, chat_id)
  ) STRICT, WITHOUT ROWID;
  CREATE INDEX conversas_recentes ON conversas (usuario_id, ultima_em DESC);

  CREATE TABLE mensagens (
    id INTEGER PRIMARY KEY,
    usuario_id INTEGER NOT NULL,
    chat_id INTEGER NOT NULL,
    mensagem_id INTEGER NOT NULL,
    minha INTEGER NOT NULL CHECK (minha IN (0, 1)),
    tipo TEXT NOT NULL,
    album TEXT,
    enviada_em INTEGER NOT NULL,
    versoes INTEGER NOT NULL DEFAULT 1,
    editada_em INTEGER,
    apagada_em INTEGER,
    exclusao_id INTEGER,
    vence_em INTEGER,
    -- Quando o próprio Telegram apaga a mensagem, se a conversa tem esse relógio ligado.
    some_em INTEGER,
    -- Só em grupos: quando perguntar de novo ao Telegram se a mensagem ainda existe.
    conferir_em INTEGER,
    conferencias INTEGER NOT NULL DEFAULT 0,
    UNIQUE (usuario_id, chat_id, mensagem_id),
    FOREIGN KEY (usuario_id, chat_id) REFERENCES conversas (usuario_id, chat_id) ON DELETE CASCADE
  ) STRICT;
  CREATE INDEX mensagens_apagadas ON mensagens (usuario_id, apagada_em DESC) WHERE apagada_em IS NOT NULL;
  CREATE INDEX mensagens_editadas ON mensagens (usuario_id, editada_em DESC) WHERE editada_em IS NOT NULL;
  CREATE INDEX mensagens_vencidas ON mensagens (vence_em) WHERE vence_em IS NOT NULL;
  CREATE INDEX mensagens_exclusao ON mensagens (exclusao_id) WHERE exclusao_id IS NOT NULL;
  CREATE INDEX mensagens_conferir ON mensagens (chat_id, conferir_em) WHERE conferir_em IS NOT NULL;

  -- Grupos em que a pessoa colocou o robô. Um grupo tem um responsável só.
  CREATE TABLE grupos (
    chat_id INTEGER PRIMARY KEY,
    usuario_id INTEGER NOT NULL,
    -- Vazio enquanto o teste não terminou; 1 percebe apagadas; 0 só edições.
    percebe_apagadas INTEGER CHECK (percebe_apagadas IN (0, 1)),
    -- Quando o grupo foi avisado da presença do robô. Antes disso, nada é guardado.
    avisado_em INTEGER,
    -- A mensagem desse aviso: serve para confirmar que o Telegram responde direito ali.
    aviso_id INTEGER,
    desde INTEGER NOT NULL,
    FOREIGN KEY (usuario_id, chat_id) REFERENCES conversas (usuario_id, chat_id) ON DELETE CASCADE
  ) STRICT;

  CREATE TABLE versoes (
    mensagem INTEGER NOT NULL REFERENCES mensagens (id) ON DELETE CASCADE,
    numero INTEGER NOT NULL,
    desde INTEGER NOT NULL,
    conteudo BLOB NOT NULL,
    PRIMARY KEY (mensagem, numero)
  ) STRICT, WITHOUT ROWID;

  -- Apagadas em sequência viram um aviso só: a exclusão fica aberta por instantes.
  CREATE TABLE exclusoes (
    id INTEGER PRIMARY KEY,
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    chat_id INTEGER NOT NULL,
    aberta_em INTEGER NOT NULL,
    fecha_em INTEGER NOT NULL,
    avisada_em INTEGER
  ) STRICT;
  CREATE INDEX exclusoes_abertas ON exclusoes (fecha_em) WHERE avisada_em IS NULL;

  -- Edições em sequência da mesma mensagem também viram um aviso só.
  CREATE TABLE edicoes (
    mensagem INTEGER PRIMARY KEY REFERENCES mensagens (id) ON DELETE CASCADE,
    de_versao INTEGER NOT NULL,
    aberta_em INTEGER NOT NULL,
    fecha_em INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX edicoes_abertas ON edicoes (fecha_em);

  CREATE TABLE envios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    destino INTEGER NOT NULL,
    prioridade INTEGER NOT NULL,
    dados BLOB NOT NULL,
    passo INTEGER NOT NULL DEFAULT 0,
    tentativas INTEGER NOT NULL DEFAULT 0,
    criado_em INTEGER NOT NULL,
    proxima_em INTEGER NOT NULL,
    lote TEXT
  ) STRICT;
  CREATE INDEX envios_fila ON envios (destino, prioridade, id);
  CREATE INDEX envios_ordem ON envios (prioridade, id);
  CREATE INDEX envios_hora ON envios (proxima_em);

  CREATE TABLE esperas (
    usuario_id INTEGER PRIMARY KEY REFERENCES usuarios (id) ON DELETE CASCADE,
    tipo TEXT NOT NULL,
    dados BLOB,
    vence_em INTEGER NOT NULL
  ) STRICT;

  CREATE TABLE pedidos_apoio (
    id TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL,
    estrelas INTEGER NOT NULL CHECK (estrelas BETWEEN 1 AND 100000),
    mensal INTEGER NOT NULL CHECK (mensal IN (0, 1)),
    criado_em INTEGER NOT NULL,
    pago_em INTEGER
  ) STRICT, WITHOUT ROWID;

  -- A cobrança do Telegram é única: o mesmo pagamento nunca entra duas vezes.
  CREATE TABLE pagamentos (
    numero INTEGER PRIMARY KEY AUTOINCREMENT,
    cobranca TEXT NOT NULL UNIQUE,
    pedido TEXT,
    usuario_id INTEGER NOT NULL,
    estrelas INTEGER NOT NULL CHECK (estrelas > 0),
    mensal INTEGER NOT NULL CHECK (mensal IN (0, 1)),
    pago_em INTEGER NOT NULL,
    vale_ate INTEGER,
    cancelado_em INTEGER,
    devolvido_em INTEGER,
    origem TEXT NOT NULL CHECK (origem IN ('aviso', 'extrato'))
  ) STRICT;
  CREATE INDEX pagamentos_usuario ON pagamentos (usuario_id, pago_em DESC);
  CREATE INDEX pagamentos_data ON pagamentos (pago_em DESC);
  CREATE INDEX pagamentos_pedido ON pagamentos (pedido, pago_em);

  CREATE TABLE atendimentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    assunto TEXT NOT NULL CHECK (assunto IN ('ajuda', 'devolucao')),
    dados BLOB NOT NULL,
    criado_em INTEGER NOT NULL,
    respondido_em INTEGER
  ) STRICT;
  CREATE INDEX atendimentos_usuario ON atendimentos (usuario_id, criado_em);
  `,
];

export function abrirBanco(caminho) {
  if (caminho !== ':memory:') mkdirSync(dirname(caminho), { recursive: true });
  const db = new DatabaseSync(caminho, { enableForeignKeyConstraints: true, timeout: 5000 });
  try {
    // Só um processo por vez: duas cópias do robô mandariam tudo em dobro.
    db.exec('PRAGMA locking_mode = EXCLUSIVE');
    db.exec('PRAGMA journal_mode = WAL');
    // FULL: o que foi gravado não se perde nem com queda de energia.
    db.exec('PRAGMA synchronous = FULL');
    // O espaço de um dado apagado é sobrescrito, em vez de ficar no arquivo.
    db.exec('PRAGMA secure_delete = ON');
    migrar(db);
  } catch (erro) {
    db.close();
    throw erro;
  }
  return new Banco(db);
}

function migrar(db) {
  const versao = db.prepare('PRAGMA user_version').get().user_version;
  if (versao > MIGRACOES.length) {
    throw new Error('O banco de dados foi criado por uma versão mais nova do robô.');
  }
  for (let i = versao; i < MIGRACOES.length; i++) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(MIGRACOES[i]);
      db.exec(`PRAGMA user_version = ${i + 1}`);
      db.exec('COMMIT');
    } catch (erro) {
      db.exec('ROLLBACK');
      throw erro;
    }
  }
}

export class Banco {
  #db;
  #consultas = new Map();
  #dentro = false;

  constructor(db) {
    this.#db = db;
  }

  /** Consulta preparada e guardada. Os valores entram sempre como parâmetros. */
  q(sql) {
    let consulta = this.#consultas.get(sql);
    if (!consulta) {
      consulta = this.#db.prepare(sql);
      this.#consultas.set(sql, consulta);
    }
    return consulta;
  }

  /** Tudo ou nada: se algo falhar no meio, nada fica gravado. */
  transacao(fazer) {
    if (this.#dentro) return fazer();
    this.#db.exec('BEGIN IMMEDIATE');
    this.#dentro = true;
    try {
      const resultado = fazer();
      if (resultado instanceof Promise) throw new Error('Transação não pode esperar por operação demorada.');
      this.#db.exec('COMMIT');
      return resultado;
    } catch (erro) {
      this.#desfazer('ROLLBACK');
      throw erro;
    } finally {
      this.#dentro = false;
    }
  }

  /** Um trecho que pode falhar sozinho, sem desfazer o resto da transação aberta. */
  ponto(fazer) {
    if (!this.#dentro) return this.transacao(fazer);
    this.#db.exec('SAVEPOINT trecho');
    try {
      const resultado = fazer();
      this.#db.exec('RELEASE trecho');
      return resultado;
    } catch (erro) {
      this.#desfazer('ROLLBACK TO trecho; RELEASE trecho');
      throw erro;
    }
  }

  #desfazer(comando) {
    try {
      this.#db.exec(comando);
    } catch {
      // Em falhas graves (disco cheio) o próprio SQLite já desfez tudo.
    }
  }

  manutencao() {
    this.#db.exec('PRAGMA optimize');
    this.#db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  }

  conferir() {
    return this.#db.prepare('PRAGMA quick_check').get().quick_check;
  }

  fechar() {
    this.#consultas.clear();
    this.#db.close();
  }
}
