// Ao ligar: confere quem é o robô e deixa em dia o que aparece dele no Telegram (menu, textos e foto).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { ErroDeConfiguracao } from './config.js';
import { IDIOMAS, tradutor } from './idiomas/motor.js';
import { COMANDOS } from './regras/comandos.js';
import { ehTokenRecusado, tokenRecusado } from './regras/fila.js';
import { Anexo } from './telegram/api.js';

/** O idioma que o Telegram mostra para quem usa um idioma que o robô não fala. */
const GERAL = 'en';

/** Insiste até haver internet; só desiste se o Telegram recusar o token. */
async function perguntar(r, metodo, sinal) {
  for (let espera = 1000; ; espera = Math.min(espera * 2, 60_000)) {
    try {
      return await r.api.chamar(metodo, {}, { sinal });
    } catch (erro) {
      if (sinal.aborted) throw erro;
      if (ehTokenRecusado(erro)) throw tokenRecusado();
      if (espera === 1000) r.registro.erro('Ainda não consegui falar com o Telegram; sigo tentando', erro);
      await esperar(espera, undefined, { signal: sinal });
    }
  }
}

/** Descobre quem é o robô e recusa começar se isso puder atrapalhar outro programa ou misturar dados. */
export async function conhecerRobo(r, sinal) {
  const eu = await perguntar(r, 'getMe', sinal);
  const entrega = await perguntar(r, 'getWebhookInfo', sinal);
  if (entrega.url) {
    throw new ErroDeConfiguracao(`O robô @${eu.username} já está sendo usado por outro programa (webhook ligado).`);
  }
  const antes = r.repo.lerEstado('robo');
  if (antes && antes !== eu.id) {
    throw new ErroDeConfiguracao('Este token é de outro robô, diferente do que criou estes dados.');
  }
  if (!antes) r.repo.gravarEstado('robo', eu.id);
  r.eu = eu;
  r.marca = r.config.marca || eu.first_name;
}

/** Cada item só é enviado quando muda. Se algum falhar, o robô funciona do mesmo jeito. */
export async function apresentarRobo(r) {
  const { api, repo, registro } = r;
  const feitos = repo.lerEstado('apresentacao') ?? {};

  async function emDia(nome, metodo, parametros) {
    const marca = createHash('sha256').update(JSON.stringify([metodo, parametros])).digest('base64url');
    if (feitos[nome] === marca) return;
    try {
      await api.chamar(metodo, parametros);
      feitos[nome] = marca;
      repo.gravarEstado('apresentacao', feitos);
    } catch (erro) {
      registro.erro(`Não consegui atualizar no Telegram: ${nome}`, erro);
    }
  }

  await ligarFuncoes(r);
  for (const idioma of IDIOMAS) {
    const t = tradutor(idioma);
    const codigo = idioma === GERAL ? {} : { language_code: idioma };
    const commands = COMANDOS.map((c) => ({ command: c.nomes[idioma], description: t.s(`cmd_${c.acao}`) }));
    await emDia(`menu ${idioma}`, 'setMyCommands', { commands, scope: { type: 'all_private_chats' }, ...codigo });
    await emDia(`descrição ${idioma}`, 'setMyDescription', { description: t.s('perfil_descricao'), ...codigo });
    await emDia(`resumo ${idioma}`, 'setMyShortDescription', { short_description: t.s('perfil_curto'), ...codigo });
  }
  await porFoto(r);
}

/** Permite ligar o robô à conta das pessoas e usá-lo em grupos, sem passar pelo @BotFather. */
async function ligarFuncoes(r) {
  const precisa = { can_connect_to_business: true, can_join_groups: true, can_read_all_group_messages: true };
  const falta = () => Object.entries(precisa).filter(([nome, valor]) => r.eu[nome] !== valor);
  if (!falta().length) return;
  try {
    await r.api.chamar('setMySettings', Object.fromEntries(falta()));
    r.eu = await r.api.chamar('getMe');
  } catch (erro) {
    r.registro.erro('Não consegui mudar as permissões do robô', erro);
  }
  for (const [nome] of falta()) r.registro.aviso(`O robô está sem a permissão ${nome}; ligue no @BotFather`);
}

/** A foto entra uma vez só, e nunca no lugar de uma que o dono escolheu. */
async function porFoto(r) {
  const arquivo = join(r.config.raiz, 'arte', 'foto.jpg');
  if (r.repo.lerEstado('foto') || !existsSync(arquivo)) return;
  try {
    const { total_count: quantas } = await r.api.chamar('getUserProfilePhotos', { user_id: r.eu.id, limit: 1 });
    if (!quantas) {
      await r.api.chamar('setMyProfilePhoto', {
        photo: { type: 'static', photo: 'attach://foto' },
        foto: new Anexo(readFileSync(arquivo), 'foto.jpg', 'image/jpeg'),
      });
    }
    r.repo.gravarEstado('foto', true);
  } catch (erro) {
    r.registro.erro('Não consegui colocar a foto do robô', erro);
  }
}
