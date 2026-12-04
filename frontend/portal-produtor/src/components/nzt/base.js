/**
 * Valores comuns dos componentes do guia visual NZT (docs/design/DESIGN_NZT.md).
 * Tudo vem dos tokens: com o visual NZT ligado (?direcao=nzt ou VITE_VISUAL_NZT=true) os componentes
 * seguem o tema claro/escuro do operador.
 */
import { cores, fontes } from '../../styles/tokens';

// Tokens do guia, com recuo para os antigos quando o visual NZT não está ligado (ex.: /design sem ?direcao=nzt)
export const t = {
    bg: cores.fundo,
    lateral: cores.lateral || cores.fundo,
    superficie: cores.superficie,
    afundado: cores.afundado || cores.superficieElevada,
    regra: cores.borda,
    divisoria: cores.divisoria || cores.borda,
    tinta: cores.texto,
    apagado: cores.textoSecundario,
    bordaBotao: cores.bordaBotao || cores.borda,
    bordaCampo: cores.bordaCampo || cores.bordaDestaque,
    entrada: cores.sucesso,
    entradaForte: cores.entradaForte || cores.sucesso,
    saida: cores.saida,
    barraSaida: cores.barraSaida || cores.saida,
    negado: cores.erro,
    primaria: cores.primaria,
    sobrePrimaria: cores.textoSobrePrimaria,
    link: cores.link || cores.primaria,
    foco: cores.foco || cores.primaria
};

export const fonte = {
    texto: fontes.texto,
    condensada: fontes.titulo
};

// Cor padrão do evento (guia, seção 2). Faixa do evento e logo usam a cor DO EVENTO nos dois temas;
// a 'primaria' do tema escuro (#9DB8E6) é só para botão e link.
export const COR_EVENTO_PADRAO = '#2D4B7C';

// Guia, seção 4
export const raio = { controle: '8px', alerta: '12px', cartao: '14px', chip: '20px' };

/** Contorno de foco do guia: 2px, afastado 2px */
export const foco = {
    '&:focus-visible': { outline: `2px solid ${t.foco}`, outlineOffset: '2px' }
};

/** Números e horários alinhados */
export const tabular = { fontVariantNumeric: 'tabular-nums' };

/** Cor de cada gravidade/estado (cor só com significado) */
export const corDoEstado = {
    entrada: t.entrada,
    ok: t.entrada,
    saida: t.saida,
    pendente: t.saida,
    atencao: t.saida,
    negado: t.negado,
    erro: t.negado,
    neutro: t.apagado
};
