/**
 * Design tokens do NZT Intelligent Control System.
 * Fonte única de cores, tipografia, raios e sombras — use estes valores em vez de
 * escrever cores/tamanhos à mão nas telas.
 *
 * DIREÇÕES DE PRÉVIA: a direção visual pode ser trocada para comparar propostas.
 *   ?direcao=atual | a | b | c   (fica guardada no navegador até trocar de novo)
 *   atual — visual em produção (padrão)
 *   a     — Sala de controle editorial (escuro, grafite e ciano)
 *   b     — Swiss industrial (claro, grade rígida e azul-cobalto)
 *   c     — Papel e tinta (claro, quente, serifa nos títulos)
 *   nzt   — Guia visual NZT (docs/design/DESIGN_NZT.md), temas claro e escuro
 *
 * VISUAL NZT (guia aprovado em 01/12/2026):
 *   - Vira o padrão só quando o build tem VITE_VISUAL_NZT=true; antes disso, só com ?direcao=nzt.
 *   - Tema claro ou escuro: escolhido pelo operador (menu do operador), guardado por operador neste
 *     navegador; padrão escuro. ?tema=claro|escuro também troca. Trocar recarrega a página
 *     (os tokens são lidos uma vez, ao carregar: assim as telas antigas continuam funcionando).
 *   - Os NOMES dos tokens continuam os mesmos (cores.primaria, cores.fundo...): só os valores mudam.
 */

const CORES_ATUAL = {
    // Identidade
    primaria: '#00D4FF',
    primariaHover: '#33DDFF',
    primariaEscura: '#0099BB',
    secundaria: '#7B2FBE',
    secundariaClara: '#A855F7',

    // Estados (a cor indica significado, não enfeite)
    sucesso: '#00FF88',
    alerta: '#FFB800',
    erro: '#FF3366',
    saida: '#FF8800', // check-out / saída

    // Superfícies (do fundo para cima)
    fundo: '#050B18',
    superficie: '#0A1628',
    superficieElevada: '#0F1E37',
    borda: 'rgba(148, 163, 184, 0.16)',
    bordaDestaque: 'rgba(0, 212, 255, 0.35)',

    // Texto
    texto: '#E8F4FD',
    textoForte: '#FFFFFF',
    textoSuave: '#CBD5E1',
    textoSecundario: '#94A3B8',
    textoFraco: '#7A8BA3', // antes #64748B, que reprovava contraste AA sobre o fundo
    textoSobrePrimaria: '#000000',

    // Marcas de terceiros
    whatsapp: '#25D366'
};

const FONTES_ATUAL = {
    texto: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    titulo: '"Space Grotesk", "Inter", sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
};

// Guia visual NZT, seção 2. Os nomes antigos apontam para o significado novo:
// primaria = cor do evento (ação principal); sucesso = entrada/liberado; saida e alerta = saída/pendente;
// erro = negado. Roxo (secundaria) deixa de existir: vira a cor de ação.
const NZT_BASE = {
    claro: {
        bg: '#EDEFEA', side: '#F7F8F5', surface: '#FFFFFF', sunk: '#E3E7E0', rule: '#D3D8D1', rule2: '#E3E7E0',
        ink: '#18211E', muted: '#5B6661', btnBorder: '#B9C0B7', fieldBorder: '#8E978F',
        in: '#2F7A4B', inStrong: '#1F5C37', out: '#9A5512', outBar: '#C98A4B', deny: '#B3261E',
        primary: '#2D4B7C', primaryHover: '#243D66', primaryDark: '#1C3050', onPrimary: '#FFFFFF', link: '#2D4B7C', focus: '#6F8FC4',
        resultado: {
            entrada: { fundo: '#2F7A4B', texto: '#FFFFFF' },
            saida: { fundo: '#9A5512', texto: '#FFFFFF' },
            negado: { fundo: '#B3261E', texto: '#FFFFFF' }
        }
    },
    escuro: {
        bg: '#161B19', side: '#1A201E', surface: '#1F2523', sunk: '#2B3330', rule: '#333C38', rule2: '#2A322F',
        ink: '#E8ECE7', muted: '#A3ADA7', btnBorder: '#46504B', fieldBorder: '#56615B',
        in: '#6CC592', inStrong: '#7BD7A1', out: '#E7A867', outBar: '#C98A4B', deny: '#F08A80',
        primary: '#9DB8E6', primaryHover: '#B4C9EC', primaryDark: '#7E9FD6', onPrimary: '#14202F', link: '#9DB8E6', focus: '#6F8FC4',
        resultado: {
            entrada: { fundo: '#6CC592', texto: '#0F1A14' },
            saida: { fundo: '#E7A867', texto: '#1E1407' },
            negado: { fundo: '#F08A80', texto: '#2A0B08' }
        }
    }
};

/** Cores NZT no formato dos tokens antigos + os tokens novos do guia (cores.lateral, cores.afundado...) */
const coresNzt = (t) => ({
    ...CORES_ATUAL,
    primaria: t.primary, primariaHover: t.primaryHover, primariaEscura: t.primaryDark,
    secundaria: t.primary, secundariaClara: t.primary,
    sucesso: t.in, alerta: t.out, erro: t.deny, saida: t.out,
    fundo: t.bg, superficie: t.surface, superficieElevada: t.sunk,
    borda: t.rule, bordaDestaque: t.fieldBorder,
    texto: t.ink, textoForte: t.ink, textoSuave: t.ink, textoSecundario: t.muted, textoFraco: t.muted,
    textoSobrePrimaria: t.onPrimary,
    // Tokens novos (só existem no visual NZT; telas novas usam estes)
    lateral: t.side, afundado: t.sunk, divisoria: t.rule2,
    bordaBotao: t.btnBorder, bordaCampo: t.fieldBorder,
    entradaForte: t.inStrong, barraSaida: t.outBar, link: t.link, foco: t.focus
});

const FONTES_NZT = {
    texto: '"Barlow", system-ui, -apple-system, "Segoe UI", sans-serif',
    titulo: '"Barlow Condensed", "Barlow", system-ui, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
};

function lerTema() {
    if (typeof window === 'undefined') return 'escuro';
    try {
        const pela_url = new URLSearchParams(window.location.search).get('tema');
        if (pela_url === 'claro' || pela_url === 'escuro') {
            window.localStorage.setItem('nzt_tema', pela_url);
            return pela_url;
        }
        const guardado = window.localStorage.getItem('nzt_tema');
        if (guardado === 'claro' || guardado === 'escuro') return guardado;
    } catch {
        // sem armazenamento: padrão
    }
    return 'escuro';
}

const TEMA_NZT = lerTema();

const DIRECOES = {
    atual: {
        nome: 'Atual (produção)',
        modo: 'dark',
        pesoTitulo: 700,
        cores: CORES_ATUAL,
        fontes: FONTES_ATUAL
    },
    a: {
        nome: 'A · Sala de controle editorial',
        modo: 'dark',
        pesoTitulo: 600,
        cores: {
            ...CORES_ATUAL,
            primaria: '#7CE7FF', primariaHover: '#A4F0FF', primariaEscura: '#3CC7E8',
            secundaria: '#6B4FA0', secundariaClara: '#A99BD6',
            sucesso: '#3DDC97', alerta: '#F5B942', erro: '#FF5470', saida: '#FF9A3D',
            fundo: '#0B0D12', superficie: '#11141B', superficieElevada: '#171B24',
            borda: 'rgba(233, 236, 241, 0.09)', bordaDestaque: 'rgba(124, 231, 255, 0.35)',
            texto: '#E9ECF1', textoForte: '#FFFFFF', textoSuave: '#C9CED8',
            textoSecundario: '#8A93A3', textoFraco: '#5C6575', textoSobrePrimaria: '#05161C'
        },
        fontes: {
            texto: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
            titulo: '"Space Grotesk", "Inter", sans-serif',
            mono: '"JetBrains Mono", ui-monospace, Consolas, monospace'
        }
    },
    b: {
        nome: 'B · Swiss industrial',
        modo: 'light',
        pesoTitulo: 800,
        cores: {
            ...CORES_ATUAL,
            primaria: '#1D4ED8', primariaHover: '#2563EB', primariaEscura: '#1E3A8A',
            secundaria: '#3F3F46', secundariaClara: '#52525B',
            sucesso: '#15803D', alerta: '#B45309', erro: '#B91C1C', saida: '#C2410C',
            fundo: '#ECECE7', superficie: '#FFFFFF', superficieElevada: '#F5F5F2',
            borda: 'rgba(17, 17, 20, 0.14)', bordaDestaque: 'rgba(29, 78, 216, 0.45)',
            texto: '#111114', textoForte: '#000000', textoSuave: '#2A2A30',
            textoSecundario: '#5B5F69', textoFraco: '#8A8F9A', textoSobrePrimaria: '#FFFFFF'
        },
        fontes: {
            texto: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
            titulo: '"Archivo", "Inter", sans-serif',
            mono: '"JetBrains Mono", ui-monospace, Consolas, monospace'
        }
    },
    c: {
        nome: 'C · Papel e tinta',
        modo: 'light',
        pesoTitulo: 500,
        cores: {
            ...CORES_ATUAL,
            primaria: '#1F4D3A', primariaHover: '#2A6249', primariaEscura: '#163A2B',
            secundaria: '#7A5C3E', secundariaClara: '#9C7A55',
            sucesso: '#2F7D4F', alerta: '#A86A12', erro: '#A8322A', saida: '#B4531F',
            fundo: '#F4EFE6', superficie: '#FBF8F2', superficieElevada: '#EFE9DD',
            borda: 'rgba(30, 27, 22, 0.14)', bordaDestaque: 'rgba(31, 77, 58, 0.4)',
            texto: '#1E1B16', textoForte: '#000000', textoSuave: '#3A352C',
            textoSecundario: '#6B6356', textoFraco: '#948B7B', textoSobrePrimaria: '#FBF8F2'
        },
        fontes: {
            texto: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
            titulo: '"Newsreader", Georgia, "Times New Roman", serif',
            mono: '"JetBrains Mono", ui-monospace, Consolas, monospace'
        }
    },
    nzt: {
        nome: 'NZT · guia visual',
        modo: TEMA_NZT === 'claro' ? 'light' : 'dark',
        pesoTitulo: 700,
        cores: coresNzt(NZT_BASE[TEMA_NZT]),
        fontes: FONTES_NZT
    }
};

// Build com VITE_VISUAL_NZT=true: o visual NZT vira o padrão (sem ?direcao=)
const DIRECAO_PADRAO = import.meta.env?.VITE_VISUAL_NZT === 'true' ? 'nzt' : 'atual';

function lerDirecao() {
    if (typeof window === 'undefined') return 'atual';
    try {
        const pela_url = new URLSearchParams(window.location.search).get('direcao');
        if (pela_url && DIRECOES[pela_url]) {
            window.localStorage.setItem('nzt_direcao', pela_url);
            return pela_url;
        }
        const guardada = window.localStorage.getItem('nzt_direcao');
        if (guardada && DIRECOES[guardada]) return guardada;
    } catch {
        // navegador sem acesso ao armazenamento: segue com o visual padrão
    }
    return DIRECAO_PADRAO;
}

const ativa = lerDirecao();
const direcaoEscolhida = DIRECOES[ativa];

/** Direção de visual em uso. `editorial` = true quando a prévia de layout está ligada. */
export const direcao = {
    id: ativa,
    nome: direcaoEscolhida.nome,
    modo: direcaoEscolhida.modo,
    pesoTitulo: direcaoEscolhida.pesoTitulo,
    // Prévias de layout editorial (a, b, c); o visual NZT tem telas próprias (components/nzt)
    editorial: ['a', 'b', 'c'].includes(ativa),
    nzt: ativa === 'nzt',
    tema: ativa === 'nzt' ? TEMA_NZT : null,
    todas: Object.entries(DIRECOES).map(([id, d]) => ({ id, nome: d.nome }))
};

export const cores = { ...direcaoEscolhida.cores };

export const fontes = { ...direcaoEscolhida.fontes };

/** Gradientes dos círculos de indicador (protótipo). Os outros temas usam os mesmos. */
const GRADIENTES_ATUAIS = {
    azul: 'linear-gradient(135deg, #3B82F6, #22D3EE)',
    verde: 'linear-gradient(135deg, #10B981, #34D399)',
    laranja: 'linear-gradient(135deg, #F97316, #FBBF24)',
    vermelho: 'linear-gradient(135deg, #E11D48, #F472B6)',
    violeta: 'linear-gradient(135deg, #7C3AED, #A78BFA)'
};
// O guia proíbe gradiente: no visual NZT cada "gradiente" vira a cor lisa do significado
const liso = (c) => `linear-gradient(${c}, ${c})`;
export const gradientes = ativa === 'nzt'
    ? { azul: liso(cores.primaria), verde: liso(cores.sucesso), laranja: liso(cores.saida), vermelho: liso(cores.erro), violeta: liso(cores.primaria) }
    : GRADIENTES_ATUAIS;

/** Cores da faixa de resultado da catraca (guia, seção 2). Só no visual NZT; null no visual atual. */
export const resultado = ativa === 'nzt' ? NZT_BASE[TEMA_NZT].resultado : null;

/**
 * Troca o tema do visual NZT (claro/escuro) e recarrega a página.
 * Guarda a escolha do operador (por id) e a última usada neste navegador.
 */
export function trocarTema(novo, operadorId) {
    if (novo !== 'claro' && novo !== 'escuro') return;
    try {
        window.localStorage.setItem('nzt_tema', novo);
        if (operadorId) window.localStorage.setItem(`nzt_tema:${operadorId}`, novo);
    } catch {
        // sem armazenamento: vale só até recarregar
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('tema');
    window.location.replace(url.toString());
}

/**
 * Ao entrar, aplica o tema que ESTE operador escolheu antes (outro operador pode ter usado o navegador).
 * Devolve true quando precisou recarregar.
 */
export function aplicarTemaDoOperador(operadorId) {
    if (ativa !== 'nzt' || !operadorId || typeof window === 'undefined') return false;
    try {
        const doOperador = window.localStorage.getItem(`nzt_tema:${operadorId}`);
        if ((doOperador === 'claro' || doOperador === 'escuro') && doOperador !== TEMA_NZT) {
            trocarTema(doOperador, operadorId);
            return true;
        }
    } catch {
        // sem armazenamento
    }
    return false;
}

// Variáveis CSS para o que não passa pelo tema MUI (fundo e texto do corpo da página)
if (typeof document !== 'undefined') {
    const raiz = document.documentElement;
    raiz.dataset.direcao = ativa;
    if (ativa === 'nzt') raiz.dataset.tema = TEMA_NZT;
    raiz.style.setProperty('--nzt-fundo', cores.fundo);
    raiz.style.setProperty('--nzt-texto', cores.texto);
}

/**
 * Cor por FUNÇÃO — a cor diz o que a coisa é/faz, igual em todas as telas.
 * Ex.: tudo que é saída é laranja; vermelho é só para negado/erro/excluir/emergência.
 */
export const funcao = {
    acao: cores.primaria,               // ação principal, links, foco, seleção
    entrada: cores.primaria,            // check-in / credenciamento (operação de entrada)
    saida: cores.saida,                 // check-out / baixa
    liberado: cores.sucesso,            // acesso liberado, salvo, online, aprovado
    negado: cores.erro,                 // acesso negado, erro, excluir, emergência, offline
    alerta: cores.alerta,               // pendente, atenção, vencendo, aguardando
    fiscalizacao: cores.secundariaClara, // fiscalização / auditoria
    neutro: cores.textoSecundario       // informação sem estado
};

/** Cor por perfil de acesso (chips de usuário, cartão do operador). */
export const papeis = {
    admin_master: { rotulo: 'Admin master', cor: cores.alerta },
    master: { rotulo: 'Admin master', cor: cores.alerta },
    admin: { rotulo: 'Admin', cor: cores.primaria },
    supervisor: { rotulo: 'Supervisor', cor: cores.secundariaClara },
    operador: { rotulo: 'Operador', cor: cores.sucesso }
};

/** Fundo translúcido de uma cor de estado (chips, ícones, destaques) */
export const tom = (hex, alfa = 0.12) => {
    const n = parseInt(hex.replace('#', ''), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alfa})`;
};

// Escala de tamanhos (px → rem). Nada abaixo de 12 px.
export const tamanhos = {
    xs: '0.75rem',   // 12 — rótulos, legendas, chips
    sm: '0.8125rem', // 13 — texto secundário, tabelas
    md: '0.875rem',  // 14 — texto padrão de interface
    lg: '1rem',      // 16 — texto de destaque
    xl: '1.25rem',   // 20 — títulos de seção
    xxl: '1.5rem',   // 24 — título de página (mobile)
    display: '2rem'  // 32 — números de indicador / título de página
};

export const pesos = { normal: 400, medio: 500, semi: 600, negrito: 700 };

export const raios = {
    controle: '8px', // botões, campos, chips
    cartao: '12px',  // cards, modais, painéis
    pilula: '999px'
};

// Guia NZT: sem sombra (separação por borda e superfície); foco com contorno de 2px
export const sombras = ativa === 'nzt'
    ? { cartao: 'none', modal: 'none', focoPrimaria: `0 0 0 2px ${cores.foco}` }
    : {
        cartao: '0 8px 24px rgba(0, 0, 0, 0.35)',
        modal: '0 24px 64px rgba(0, 0, 0, 0.6)',
        focoPrimaria: '0 0 0 3px rgba(0, 212, 255, 0.18)'
    };

/**
 * Botão secundário (ações de apoio ao lado da ação principal): contorno neutro, texto claro.
 * Uso: <Button variant="outlined" sx={botaoSecundario}>…</Button>
 */
export const botaoSecundario = {
    minHeight: 40, // portais e painel: 40px também no celular (área de toque)
    padding: { xs: '6px 12px', sm: '8px 16px' },
    fontSize: { xs: '0.8125rem', sm: '0.875rem' },
    borderColor: ativa === 'nzt' ? cores.bordaBotao : 'rgba(148, 163, 184, 0.35)',
    color: cores.texto,
    whiteSpace: 'nowrap',
    textTransform: 'none',
    fontWeight: 600,
    borderRadius: raios.controle,
    '&:hover': { borderColor: cores.primaria, bgcolor: ativa === 'nzt' ? cores.afundado : 'rgba(0, 212, 255, 0.06)' }
};

/** Botões de ícone nas linhas de tabela: neutros (cor só no hover); excluir em vermelho. */
export const acaoTabela = {
    color: cores.textoSecundario,
    '&:hover': { color: cores.primaria, bgcolor: ativa === 'nzt' ? cores.afundado : 'rgba(0, 212, 255, 0.08)' }
};
export const acaoTabelaPerigo = {
    color: cores.erro,
    '&:hover': { bgcolor: ativa === 'nzt' ? tom(cores.erro, 0.1) : 'rgba(255, 51, 102, 0.1)' }
};
