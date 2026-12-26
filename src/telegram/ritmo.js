// Respeita a velocidade que o Telegram aceita: cerca de 1 mensagem por segundo em cada conversa
// (3 seguidas de vez em quando) e 30 por segundo no total. No total saem no máximo 5 de uma vez
// e 25 por segundo, para nunca passar de 30 em nenhum segundo.

const POR_CONVERSA = { capacidade: 3, intervalo: 1050 };
const NO_TOTAL = { capacidade: 5, intervalo: 40 };

export class Ritmo {
  #conversas = new Map();
  #total = { fichas: NO_TOTAL.capacidade, em: 0 };
  #parado = 0;

  #repor(balde, regra, agora) {
    if (agora > balde.em) {
      balde.fichas = Math.min(regra.capacidade, balde.fichas + (agora - balde.em) / regra.intervalo);
      balde.em = agora;
    }
  }

  #daConversa(chat, agora) {
    let balde = this.#conversas.get(chat);
    if (!balde) {
      balde = { fichas: POR_CONVERSA.capacidade, em: agora, parado: 0 };
      this.#conversas.set(chat, balde);
    }
    this.#repor(balde, POR_CONVERSA, agora);
    return balde;
  }

  /** Quantos milissegundos faltam para poder mandar algo a esta conversa (0 = pode agora). */
  espera(chat, agora) {
    this.#repor(this.#total, NO_TOTAL, agora);
    const balde = this.#daConversa(chat, agora);
    const falta = (b, regra) => (b.fichas >= 1 ? 0 : Math.ceil((1 - b.fichas) * regra.intervalo));
    return Math.max(
      falta(this.#total, NO_TOTAL),
      falta(balde, POR_CONVERSA),
      balde.parado - agora,
      this.#parado - agora,
      0,
    );
  }

  gastar(chat, agora, quantas = 1) {
    this.#repor(this.#total, NO_TOTAL, agora);
    this.#total.fichas -= quantas;
    this.#daConversa(chat, agora).fichas -= quantas;
  }

  /** O Telegram mandou esperar. */
  pausar(chat, agora, ms) {
    const balde = this.#daConversa(chat, agora);
    balde.parado = Math.max(balde.parado, agora + ms);
  }

  pausarTudo(agora, ms) {
    this.#parado = Math.max(this.#parado, agora + ms);
  }

  /** Esquece conversas paradas para não ocupar memória. */
  limpar(agora) {
    for (const [chat, balde] of this.#conversas) {
      if (balde.parado <= agora && agora - balde.em > 60_000) this.#conversas.delete(chat);
    }
  }
}
