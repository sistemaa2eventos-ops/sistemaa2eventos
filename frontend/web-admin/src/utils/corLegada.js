/**
 * Cores fixas do visual antigo (feitas para o fundo escuro) com equivalente no tema NZT.
 * Sem o visual NZT, cada função devolve a mesma cor de antes; com ele, a cor do tema claro/escuro:
 *   branco(a): texto forte (a ≥ 0,85), texto apagado (a ≥ 0,3), borda (a ≥ 0,1) ou fundo afundado
 *   preto(a):  fundo afundado (campos, caixas)
 *   neon(cor): verde/ciano/vermelho/laranja neon → entrada/primária/negado/saída do guia
 * Usado na limpeza das cores fixas (Fase 2): troca o literal pela chamada, sem mudar o visual atual.
 */
import { cores, direcao, resultado } from '../styles/tokens';
import { t } from '../components/nzt/base';

const NZT = direcao.nzt;

export const branco = (a = 1) => {
    if (!NZT) return a >= 1 ? '#FFFFFF' : `rgba(255,255,255,${a})`;
    if (a >= 0.85) return t.tinta;
    if (a >= 0.3) return t.apagado;
    if (a >= 0.1) return t.regra;
    return t.afundado;
};

export const preto = (a = 1) => {
    if (!NZT) return a >= 1 ? '#000000' : `rgba(0,0,0,${a})`;
    return a >= 0.6 ? t.bg : t.afundado;
};

const NEON = {
    '#00FF88': () => t.entrada,
    '#00D4FF': () => t.primaria,
    '#FF3366': () => t.negado,
    '#FF8A00': () => t.saida
};

export const neon = (cor) => (NZT && NEON[String(cor).toUpperCase()] ? NEON[String(cor).toUpperCase()]() : cor);

/**
 * Texto sobre um fundo colorido (botão cheio, chip). Visual atual: preto, como sempre foi.
 * NZT: a cor de texto do guia para aquele fundo (no escuro os fundos são claros, no claro são escuros).
 */
export const textoSobre = (fundo) => {
    if (!NZT) return '#000000';
    if (fundo === cores.sucesso) return resultado.entrada.texto;
    if (fundo === cores.erro) return resultado.negado.texto;
    if (fundo === cores.alerta || fundo === cores.saida) return resultado.saida.texto;
    if (fundo === cores.superficie || fundo === cores.superficieElevada || fundo === cores.fundo) return cores.textoForte;
    return cores.textoSobrePrimaria;
};

/** Valor só do visual antigo com o equivalente no NZT (ex.: cor de hover fixa). */
export const doVisual = (atual, nzt) => (NZT ? nzt : atual);

/** Texto sobre a cor principal (mantido para quem já usa). */
export const sobreCor = () => textoSobre(cores.primaria);
