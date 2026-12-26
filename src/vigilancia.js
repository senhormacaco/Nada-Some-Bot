// Acompanha o processo do robô: liga de novo se ele cair ou travar, e desliga em ordem quando pedem.

const SEGUNDO = 1000;

/** Como o robô termina: 0 é em ordem e 78 é o que só o dono resolve. Outro número pede para ligar de novo. */
export const PRECISA_DO_DONO = 78;
/** De quanto em quanto tempo o robô diz que está bem. */
export const BATIDA = 30 * SEGUNDO;
/** Avisos do sistema para encerrar: Ctrl+C, janela fechada, sessão encerrada. */
export const SINAIS_DE_PARAR = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'];

/** Batidas sem notícia até concluir que travou. Ao ligar são mais: conferir um banco grande demora. */
const PACIENCIA_LIGANDO = 30;
const PACIENCIA = 8;
/** Depois de tantas batidas de pé, a próxima queda não conta como repetida. */
const FIRME = 20;
const PAUSA_MINIMA = 2 * SEGUNDO;
const PAUSA_MAXIMA = 5 * 60 * SEGUNDO;
const TOLERANCIA_AO_PARAR = 30 * SEGUNDO;

/** Espera o tempo passar ou mandarem parar. */
function dormir(ms, parando) {
  return new Promise((pronto) => {
    const acordar = () => {
      clearTimeout(relogio);
      parando.removeEventListener('abort', acordar);
      pronto();
    };
    const relogio = setTimeout(acordar, ms);
    parando.addEventListener('abort', acordar);
    if (parando.aborted) acordar();
  });
}

/**
 * Uma vida do robô, de ligar até terminar.
 * O tempo é contado em batidas, não no relógio: se o computador dormir, o robô não parece travado.
 */
function acompanhar({ iniciar, registro, parando, estado }) {
  return new Promise((fim) => {
    let batidas = 0;
    let calado = 0;
    let paciencia = PACIENCIA_LIGANDO;
    let corte;
    const filho = iniciar();
    estado.processo = filho.pid;

    const relogio = setInterval(() => {
      batidas += 1;
      calado += 1;
      if (calado < paciencia) return;
      registro.erro('O robô travou; vou ligar de novo');
      filho.kill('SIGKILL');
    }, BATIDA);

    const parar = () => {
      if (filho.connected) filho.send('parar');
      corte = setTimeout(() => filho.kill('SIGKILL'), TOLERANCIA_AO_PARAR);
    };

    const terminar = (como) => {
      clearInterval(relogio);
      clearTimeout(corte);
      parando.removeEventListener('abort', parar);
      delete estado.processo;
      delete estado.robo;
      fim({ como, batidas });
    };

    filho.on('message', ({ noAr }) => {
      calado = 0;
      paciencia = PACIENCIA;
      if (noAr) Object.assign(estado, { robo: noAr, desde: Date.now() });
    });
    filho.on('exit', (codigo, sinal) => terminar(codigo ?? sinal));
    filho.on('error', (erro) => {
      // Sem número de processo, ele nem chegou a abrir. Os outros erros sempre acabam em "exit".
      if (filho.pid === undefined) terminar(erro.code);
    });

    parando.addEventListener('abort', parar);
    if (parando.aborted) parar();
  });
}

/**
 * Mantém o robô ligado até mandarem parar ou até acontecer algo que só o dono resolve.
 * `iniciar` abre o processo; `estado` é preenchido para quem quiser saber como ele está.
 */
export async function vigiar({ iniciar, registro, parando, estado = {} }) {
  let pausa = PAUSA_MINIMA;
  while (!parando.aborted) {
    const { como, batidas } = await acompanhar({ iniciar, registro, parando, estado });
    if (como === 0 || parando.aborted) return 0;
    if (como === PRECISA_DO_DONO) return PRECISA_DO_DONO;
    if (batidas >= FIRME) pausa = PAUSA_MINIMA;
    registro.aviso(`O robô parou sozinho (${como}); ligo de novo em ${pausa / SEGUNDO} s`);
    await dormir(pausa, parando);
    pausa = Math.min(pausa * 2, PAUSA_MAXIMA);
  }
  return 0;
}
