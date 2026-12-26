// De hora em hora: apaga o que passou do prazo e deixa o banco em ordem.
import { DIA } from '../dados/repositorio.js';

/** Um dia antes dos 30 prometidos, para a promessa valer mesmo se o computador ficar um tempo desligado. */
const ESQUECER_DEPOIS_DE = 29 * DIA;
const POR_VEZ = 500;
const CONFERENCIAS_POR_GRUPO = 300;

const respirar = () => new Promise((pronto) => setImmediate(pronto));

export function criarLimpeza(r) {
  const { repo } = r;

  async function limpar() {
    const agora = r.agora();
    // Aos poucos, para não travar quem está usando o robô.
    while (repo.apagarVencidas(agora, POR_VEZ) === POR_VEZ) await respirar();
    for (const id of repo.pessoasParaEsquecer(agora - ESQUECER_DEPOIS_DE)) {
      r.transacao(() => r.ligacao.apagarTudo(repo.usuario(id)));
      await respirar();
    }
    repo.transacao(() => {
      repo.apagarConversasDeDesligados(agora - ESQUECER_DEPOIS_DE);
      repo.limparRestos(agora);
      repo.limitarConferencias(CONFERENCIAS_POR_GRUPO);
    });
    r.ritmo.limpar(agora);
    r.comandos.limpar(agora);
    r.grupos.limpar(agora);
    r.eventos.limpar(agora);
    r.banco.manutencao();
  }

  return { limpar };
}
