// O processo que faz o trabalho. Quem liga, acompanha e liga de novo é o vigia.js.
// Uso: node src/executar.js [pasta]
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { apresentarRobo, conhecerRobo } from './apresentacao.js';
import { ErroDeConfiguracao, lerConfig, lerToken } from './config.js';
import { abrirBanco } from './dados/banco.js';
import { carregarChaveMestra, Cifra } from './dados/cifra.js';
import { criarPastas, trancarPastas } from './dados/pastas.js';
import { criarRobo } from './principal.js';
import { anotarQueda, criarRegistro } from './registro.js';
import { criarApi } from './telegram/api.js';
import { BATIDA, PRECISA_DO_DONO, SINAIS_DE_PARAR } from './vigilancia.js';

/** Conta ao vigia como estamos. Sem vigia, ou se ele acabou de cair, não faz nada. */
const contar = (dados) => process.connected && process.send(dados, () => {});

function prepararPastas(config, registro) {
  const pastas = [config.pastaDeSegredos, config.pastaDeDados];
  criarPastas(pastas);
  try {
    trancarPastas(pastas);
  } catch (erro) {
    // Acontece em disco sem controle de acesso, como um pen drive. O robô funciona do mesmo jeito.
    registro.erro('As pastas de segredos e de dados ficaram abertas para as outras contas deste computador', erro);
  }
}

function abrirDados(config) {
  const caminho = join(config.pastaDeDados, 'nada-some.db');
  let chave;
  try {
    chave = carregarChaveMestra(join(config.pastaDeSegredos, 'chave-dos-dados.bin'), { podeCriar: !existsSync(caminho) });
  } catch (erro) {
    throw new ErroDeConfiguracao(erro.message);
  }
  const banco = abrirBanco(caminho);
  if (banco.conferir() !== 'ok') throw new ErroDeConfiguracao('O banco de dados está danificado.');
  return { banco, cifra: new Cifra(chave) };
}

async function rodar(config, registro) {
  prepararPastas(config, registro);
  const api = criarApi({ token: lerToken(config), servidor: config.servidor, ambienteTeste: config.ambienteTeste });
  const { banco, cifra } = abrirDados(config);
  const robo = criarRobo({ config, api, banco, cifra, registro });
  const parar = () => robo.parar();
  process.on('message', (m) => m === 'parar' && parar());
  for (const aviso of ['disconnect', ...SINAIS_DE_PARAR]) process.on(aviso, parar);

  const vida = setInterval(() => robo.saudavel() && contar({ vivo: true }), BATIDA);
  try {
    await conhecerRobo(robo.r, robo.parando);
    robo.r.depois(() => apresentarRobo(robo.r));
    robo.r.painel.prepararCodigo();
    registro.info(`No ar como @${robo.r.eu.username}`);
    contar({ noAr: robo.r.eu.username });
    await robo.trabalhar();
  } catch (erro) {
    // Pediram para parar enquanto ainda tentava falar com o Telegram: não é defeito.
    if (!robo.parouPorPedido()) throw erro;
  } finally {
    clearInterval(vida);
    banco.fechar();
  }
}

let registro;
try {
  const config = lerConfig(process.argv[2]);
  registro = criarRegistro(config.pastaDeRegistros, { tela: true });
  anotarQueda(registro);
  await rodar(config, registro);
  registro.info('Desliguei em ordem');
  process.exitCode = 0;
} catch (erro) {
  const doDono = erro instanceof ErroDeConfiguracao;
  const texto = doDono ? erro.message : 'O robô parou por um erro';
  if (registro) registro.erro(texto, doDono ? undefined : erro);
  else console.error(texto);
  process.exitCode = doDono ? PRECISA_DO_DONO : 1;
}
// Solta o fio com o vigia; sem isso o processo não terminaria.
if (process.connected) process.disconnect();
