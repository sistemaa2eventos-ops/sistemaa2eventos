/**
 * Medidas reais e encaixe do editor de etiquetas.
 *
 * O layout continua guardado em "px do editor" (3 px = 1 mm, ver ESCALA_EDITOR): os layouts já
 * salvos não mudam. Na tela, tudo é mostrado e digitado em milímetros e pontos tipográficos.
 *
 * Encaixe: ao arrastar ou redimensionar, a borda, o centro ou o fim da caixa "gruda" na linha mais
 * próxima (papel, centro, margem de segurança e outros elementos) se estiver a menos da tolerância.
 * Sem linha perto e com o ímã ligado, vai para a grade (em mm).
 */
import { ESCALA_EDITOR } from '../../../services/etiquetaRender.js';

export const PX_POR_MM = ESCALA_EDITOR;
const PT_POR_MM = 72 / 25.4;

/** Arredonda para 0,01 px (bem abaixo de 0,01 mm): evita 12.000000001 no layout salvo. */
export const arred = (v) => Math.round((Number(v) || 0) * 100) / 100;

export const mmParaPx = (mm) => arred((Number(mm) || 0) * PX_POR_MM);
export const pxParaMm = (px, casas = 2) => {
    const f = 10 ** casas;
    return Math.round(((Number(px) || 0) / PX_POR_MM) * f) / f;
};
/** Tamanho de letra: px do editor ↔ pontos tipográficos (o que a gráfica e o Word usam). */
export const pxParaPt = (px) => Math.round(((Number(px) || 0) / PX_POR_MM) * PT_POR_MM * 10) / 10;
export const ptParaPx = (pt) => arred(((Number(pt) || 0) / PT_POR_MM) * PX_POR_MM);

/** Aceita "12,5" e "12.5"; devolve null se não for número. */
export const lerNumero = (texto) => {
    const v = parseFloat(String(texto ?? '').trim().replace(',', '.'));
    return Number.isFinite(v) ? v : null;
};

/** Distância (px de tela) antes de um clique virar arraste: tremida da mão não move o elemento. */
export const LIMIAR_ARRASTE_TELA = 4;
/** Tolerância do encaixe (px de tela): igual em qualquer zoom. */
export const TOLERANCIA_TELA = 7;

/**
 * Linhas de referência (px do editor) para o encaixe.
 * `outros` são os elementos que NÃO estão sendo movidos.
 */
export function linhasDeEncaixe({ largura, altura, margem = 0, outros = [] }) {
    const v = [{ p: 0 }, { p: largura / 2 }, { p: largura }];
    const h = [{ p: 0 }, { p: altura / 2 }, { p: altura }];
    if (margem > 0) {
        v.push({ p: margem }, { p: largura - margem });
        h.push({ p: margem }, { p: altura - margem });
    }
    for (const o of outros) {
        v.push({ p: o.x }, { p: o.x + o.width / 2 }, { p: o.x + o.width });
        h.push({ p: o.y }, { p: o.y + o.height / 2 }, { p: o.y + o.height });
    }
    return { v, h };
}

const maisPerto = (pontos, linhas, tol) => {
    let melhor = null;
    for (const l of linhas) {
        for (const ponto of pontos) {
            const d = l.p - ponto;
            if (Math.abs(d) <= tol && (!melhor || Math.abs(d) < Math.abs(melhor.d))) melhor = { d, linha: l.p };
        }
    }
    return melhor;
};

const naGrade = (v, grade) => (grade > 0 ? Math.round(v / grade) * grade : v);

/**
 * Encaixa uma caixa que está sendo movida. Testa início, centro e fim de cada eixo.
 * `eixos` desliga um eixo (Shift trava a direção). Devolve a posição e as guias para desenhar.
 */
export function encaixarCaixa(caixa, linhas, tol, { grade = 0, eixos = { x: true, y: true } } = {}) {
    let { x, y } = caixa;
    let guiaV = null;
    let guiaH = null;
    if (eixos.x !== false) {
        const m = maisPerto([x, x + caixa.width / 2, x + caixa.width], linhas.v, tol);
        if (m) { x += m.d; guiaV = m.linha; } else x = naGrade(x, grade);
    }
    if (eixos.y !== false) {
        const m = maisPerto([y, y + caixa.height / 2, y + caixa.height], linhas.h, tol);
        if (m) { y += m.d; guiaH = m.linha; } else y = naGrade(y, grade);
    }
    return { x: arred(x), y: arred(y), guiaV, guiaH };
}

/**
 * Encaixa só as bordas puxadas no redimensionamento (`direcao` vem do react-rnd: right, bottomLeft…).
 * Com proporção travada, a outra medida acompanha a que encaixou.
 */
export function encaixarBordas(caixa, direcao, linhas, tol, { grade = 0, proporcao = null } = {}) {
    const dir = String(direcao || '').toLowerCase();
    let { x, y, width, height } = caixa;
    let guiaV = null;
    let guiaH = null;
    const borda = (valor, lista) => {
        const m = maisPerto([valor], lista, tol);
        return m ? { v: valor + m.d, linha: m.linha } : { v: naGrade(valor, grade), linha: null };
    };
    if (dir.includes('right')) {
        const b = borda(x + width, linhas.v);
        width = b.v - x; guiaV = b.linha;
    } else if (dir.includes('left')) {
        const b = borda(x, linhas.v);
        width += x - b.v; x = b.v; guiaV = b.linha;
    }
    if (dir.includes('bottom')) {
        const b = borda(y + height, linhas.h);
        height = b.v - y; guiaH = b.linha;
    } else if (dir.includes('top')) {
        const b = borda(y, linhas.h);
        height += y - b.v; y = b.v; guiaH = b.linha;
    }
    if (proporcao) {
        const base = y + height;
        if (dir.includes('left') || dir.includes('right')) {
            height = width * proporcao;
            if (dir.includes('top')) y = base - height;
            guiaH = null;
        } else {
            const direita = x + width;
            width = height / proporcao;
            if (dir.includes('left')) x = direita - width;
            guiaV = null;
        }
    }
    return { x: arred(x), y: arred(y), width: arred(Math.max(1, width)), height: arred(Math.max(1, height)), guiaV, guiaH };
}

/** Mantém a caixa dentro do papel. */
export const dentroDoPapel = (caixa, largura, altura) => ({
    ...caixa,
    x: arred(Math.max(0, Math.min(largura - caixa.width, caixa.x))),
    y: arred(Math.max(0, Math.min(altura - caixa.height, caixa.y)))
});

/** Gira 90° no lugar: troca largura e altura em volta do centro (a impressão gira o conteúdo). */
export const girar90 = (el, sentido = 1) => {
    const cx = el.x + el.width / 2;
    const cy = el.y + el.height / 2;
    const rot = ((((Number(el.rotacao) || 0) + 90 * sentido) % 360) + 360) % 360;
    return { rotacao: rot, width: el.height, height: el.width, x: arred(cx - el.height / 2), y: arred(cy - el.width / 2) };
};

/** Cores de impressão: fixas, não seguem o tema do painel. */
export const CORES_IMPRESSAO = [
    { label: 'Preto', hex: '#000000' },
    { label: 'Grafite', hex: '#374151' },
    { label: 'Cinza', hex: '#9CA3AF' },
    { label: 'Branco', hex: '#FFFFFF' },
    { label: 'Azul-marinho', hex: '#1E3A8A' },
    { label: 'Azul', hex: '#2563EB' },
    { label: 'Verde', hex: '#15803D' },
    { label: 'Vermelho', hex: '#B91C1C' },
    { label: 'Laranja', hex: '#EA580C' },
    { label: 'Amarelo', hex: '#FACC15' },
    { label: 'Roxo', hex: '#6D28D9' },
    { label: 'Vinho', hex: '#7F1D1D' }
];

export const GRADES_MM = [0.5, 1, 2, 2.5, 5, 10];
