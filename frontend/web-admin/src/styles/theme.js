import { createTheme } from '@mui/material/styles';
import { ptBR } from '@mui/material/locale';
import { cores, direcao, fontes, raios, resultado, sombras, tamanhos } from './tokens';

const pesoTitulo = direcao.pesoTitulo;

// Visual NZT (docs/design/DESIGN_NZT.md): os valores abaixo só mudam quando a direção NZT está ativa.
// Com o visual atual (padrão em produção) tudo fica exatamente como antes.
const nzt = direcao.nzt;
const so = (valorNzt, valorAtual) => (nzt ? valorNzt : valorAtual);

/**
 * Tema do NZT Intelligent Control System.
 * Valores vêm de ./tokens.js — as telas devem usar o tema/tokens, não cores e tamanhos à mão.
 */
const theme = createTheme({
    palette: {
        mode: direcao.modo,
        primary: { main: cores.primaria, light: cores.primariaHover, dark: cores.primariaEscura, contrastText: cores.textoSobrePrimaria },
        secondary: { main: cores.secundaria, light: cores.secundariaClara, dark: so(cores.primariaEscura, '#5B1F8E'), contrastText: so(cores.textoSobrePrimaria, '#FFFFFF') },
        success: { main: cores.sucesso, contrastText: so(resultado?.entrada.texto, '#000000') },
        warning: { main: cores.alerta, contrastText: so(resultado?.saida.texto, '#000000') },
        error: { main: cores.erro, contrastText: so(resultado?.negado.texto, '#FFFFFF') },
        info: { main: cores.primaria, contrastText: so(cores.textoSobrePrimaria, '#000000') },
        background: { default: cores.fundo, paper: cores.superficie },
        text: { primary: cores.texto, secondary: cores.textoSecundario, disabled: cores.textoFraco },
        divider: cores.borda,
    },
    typography: {
        fontFamily: fontes.texto,
        h1: { fontFamily: fontes.titulo, fontSize: '2.25rem', fontWeight: pesoTitulo, letterSpacing: '-0.02em', lineHeight: 1.2 },
        h2: { fontFamily: fontes.titulo, fontSize: '2rem', fontWeight: pesoTitulo, letterSpacing: '-0.015em', lineHeight: 1.25 },
        h3: { fontFamily: fontes.titulo, fontSize: '1.75rem', fontWeight: pesoTitulo, letterSpacing: '-0.01em', lineHeight: 1.3 },
        h4: { fontFamily: fontes.titulo, fontSize: '1.5rem', fontWeight: pesoTitulo, letterSpacing: '-0.01em', lineHeight: 1.3 },
        h5: { fontFamily: fontes.titulo, fontSize: tamanhos.xl, fontWeight: pesoTitulo, lineHeight: 1.35 },
        h6: { fontFamily: fontes.titulo, fontSize: '1.0625rem', fontWeight: pesoTitulo, lineHeight: 1.4 },
        subtitle1: { fontSize: tamanhos.lg, fontWeight: 600, lineHeight: 1.5 },
        subtitle2: { fontSize: tamanhos.md, fontWeight: 600, lineHeight: 1.5 },
        // Guia NZT: texto corrido 15px, line-height 1.45
        body1: { fontSize: so('0.9375rem', tamanhos.md), lineHeight: so(1.45, 1.6) },
        body2: { fontSize: tamanhos.sm, lineHeight: 1.55 },
        button: { textTransform: 'none', fontWeight: 600, letterSpacing: '0.01em' },
        caption: { fontSize: tamanhos.xs, letterSpacing: '0.01em', lineHeight: 1.45 },
        overline: { fontSize: tamanhos.xs, fontWeight: 600, letterSpacing: '0.02em', textTransform: 'none', lineHeight: 1.6 },
    },
    shape: {
        borderRadius: 8,
    },
    components: {
        MuiCssBaseline: {
            styleOverrides: {
                body: {
                    background: cores.fundo,
                    minHeight: '100dvh',
                },
                ...(nzt ? {
                    'button, input, select, textarea': { font: 'inherit' },
                    ':focus-visible': { outline: `2px solid ${cores.foco}`, outlineOffset: '2px' },
                } : {}),
                '::-webkit-scrollbar': { width: '8px', height: '8px' },
                '::-webkit-scrollbar-track': { background: 'transparent' },
                '::-webkit-scrollbar-thumb': { background: so(cores.borda, 'rgba(148, 163, 184, 0.25)'), borderRadius: '8px' },
                '::-webkit-scrollbar-thumb:hover': { background: so(cores.bordaCampo, 'rgba(0, 212, 255, 0.45)') },
            },
        },
        MuiDrawer: {
            styleOverrides: {
                paper: {
                    background: so(cores.lateral, cores.fundo),
                    borderRight: `1px solid ${cores.borda}`,
                },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none',
                    backgroundColor: cores.superficie,
                    border: `1px solid ${cores.borda}`,
                    borderRadius: so('14px', raios.cartao),
                },
            },
        },
        MuiCard: {
            styleOverrides: {
                root: {
                    backgroundImage: 'none',
                    backgroundColor: cores.superficie,
                    border: `1px solid ${cores.borda}`,
                    borderRadius: so('14px', raios.cartao),
                    boxShadow: sombras.cartao,
                },
            },
        },
        MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
                root: {
                    borderRadius: raios.controle,
                    padding: '8px 18px',
                    fontWeight: 600,
                    textTransform: 'none',
                    letterSpacing: '0.01em',
                    transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease',
                    '@media (max-width: 600px)': {
                        padding: '6px 12px',
                        fontSize: '0.8125rem',
                        minHeight: 36,
                    }
                },
                sizeSmall: {
                    padding: '4px 10px',
                    fontSize: '0.75rem',
                    minHeight: 30,
                    '@media (max-width: 600px)': {
                        padding: '3px 8px',
                        fontSize: '0.7rem',
                        minHeight: 28,
                    }
                },
                sizeLarge: {
                    padding: '11px 24px',
                    fontSize: tamanhos.lg,
                    minHeight: 44,
                    '@media (max-width: 600px)': {
                        padding: '8px 18px',
                        fontSize: '0.875rem',
                        minHeight: 40,
                    }
                },
                containedPrimary: {
                    background: cores.primaria,
                    color: cores.textoSobrePrimaria,
                    '&:hover': { background: cores.primariaHover },
                },
                containedSecondary: {
                    background: cores.secundaria,
                    '&:hover': { background: so(cores.primariaHover, cores.secundariaClara) },
                },
                outlined: {
                    borderColor: so(cores.bordaBotao, cores.bordaDestaque),
                    ...(nzt ? { color: cores.texto } : {}),
                    '&:hover': { borderColor: so(cores.bordaCampo, cores.primaria), background: so(cores.afundado, 'rgba(0, 212, 255, 0.06)') },
                },
            },
        },
        MuiIconButton: {
            styleOverrides: {
                root: { borderRadius: raios.controle },
                // Área de toque mínima de 44px (skill nzt-design-system, seção 4). O ícone continua no tamanho original.
                sizeSmall: { minWidth: 44, minHeight: 44, padding: 8 },
            },
        },
        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    background: so(cores.superficie, 'rgba(0, 0, 0, 0.22)'),
                    borderRadius: raios.controle,
                    '& fieldset': { borderColor: so(cores.bordaCampo, cores.borda) },
                    '&:hover fieldset': { borderColor: so(cores.texto, 'rgba(0, 212, 255, 0.4)') },
                    '&.Mui-focused fieldset': { borderColor: cores.primaria, boxShadow: sombras.focoPrimaria },
                    // Guia: campo com erro tem borda de 2px na cor de negado; somente leitura no fundo "afundado"
                    ...(nzt ? {
                        '&.Mui-error fieldset': { borderColor: cores.erro, borderWidth: 2 },
                        '&.Mui-disabled': { background: cores.afundado },
                    } : {}),
                },
            },
        },
        MuiInputLabel: {
            styleOverrides: {
                root: { fontSize: tamanhos.md, color: cores.textoSecundario, '&.Mui-focused': { color: cores.primaria } },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                head: {
                    backgroundColor: cores.superficie,
                    color: cores.textoSecundario,
                    fontWeight: 600,
                    fontSize: tamanhos.sm,
                    whiteSpace: 'nowrap',
                    borderBottom: `1px solid ${cores.borda}`,
                },
                body: {
                    color: cores.texto,
                    fontSize: tamanhos.sm,
                    // Algarismos de largura fixa: números, horários e CPFs alinham nas colunas
                    fontVariantNumeric: 'tabular-nums',
                    borderBottom: so(`1px solid ${cores.divisoria}`, '1px solid rgba(148, 163, 184, 0.08)'),
                },
            },
        },
        MuiTablePagination: {
            styleOverrides: {
                root: { color: cores.textoSecundario },
                selectLabel: { fontSize: tamanhos.sm },
                displayedRows: { fontSize: tamanhos.sm },
            },
        },
        MuiChip: {
            styleOverrides: {
                root: { borderRadius: so('20px', '6px'), fontWeight: 600, fontSize: tamanhos.xs },
            },
        },
        MuiDialog: {
            styleOverrides: {
                paper: ({ theme: t }) => ({
                    backgroundColor: cores.superficie,
                    border: `1px solid ${cores.borda}`,
                    borderRadius: raios.cartao,
                    boxShadow: sombras.modal,
                    [t.breakpoints.down('sm')]: {
                        margin: 12,
                        width: 'calc(100% - 24px)',
                        maxHeight: 'calc(100dvh - 24px)',
                    },
                }),
                // No celular, modais médios/grandes (formulários, detalhes) ocupam a tela toda;
                // os pequenos (confirmações) continuam como janela
                ...Object.fromEntries(['paperWidthMd', 'paperWidthLg', 'paperWidthXl'].map((chave) => [chave, ({ theme: t }) => ({
                    [t.breakpoints.down('sm')]: {
                        margin: 0,
                        width: '100%',
                        maxWidth: '100%',
                        height: '100dvh',
                        maxHeight: '100dvh',
                        borderRadius: 0,
                        border: 'none',
                    },
                })])),
                paperFullScreen: {
                    margin: '0 !important',
                    width: '100% !important',
                    maxHeight: '100dvh !important',
                    borderRadius: 0,
                },
            },
        },
        // Item de lista com controle à direita (select, switch): no celular o controle ficava
        // por cima do texto; lá ele desce para a linha de baixo
        MuiListItem: {
            styleOverrides: {
                root: ({ theme: t }) => ({
                    [t.breakpoints.down('sm')]: {
                        flexWrap: 'wrap',
                        '&.MuiListItem-secondaryAction': { paddingRight: 0 },
                    },
                }),
            },
        },
        MuiListItemSecondaryAction: {
            styleOverrides: {
                root: ({ theme: t }) => ({
                    [t.breakpoints.down('sm')]: {
                        position: 'static',
                        transform: 'none',
                        width: '100%',
                        marginTop: 4,
                        paddingBottom: 8,
                        '& .MuiInputBase-root': { width: '100%' },
                    },
                }),
            },
        },
        MuiDialogTitle: {
            styleOverrides: {
                root: ({ theme: t }) => ({
                    fontFamily: fontes.titulo,
                    fontSize: tamanhos.xl,
                    fontWeight: 700,
                    padding: '20px 24px 12px',
                    [t.breakpoints.down('sm')]: {
                        fontSize: tamanhos.lg,
                        padding: '14px 16px 10px',
                    },
                }),
            },
        },
        MuiDialogContent: {
            styleOverrides: {
                root: ({ theme: t }) => ({
                    padding: '12px 24px',
                    [t.breakpoints.down('sm')]: {
                        padding: '10px 16px',
                    },
                }),
            },
        },
        MuiDialogActions: {
            styleOverrides: {
                root: ({ theme: t }) => ({
                    padding: '12px 24px 20px',
                    gap: 8,
                    flexWrap: 'wrap',
                    [t.breakpoints.down('sm')]: {
                        padding: '10px 16px 14px',
                    },
                }),
            },
        },
        MuiTooltip: {
            styleOverrides: {
                tooltip: {
                    backgroundColor: cores.superficieElevada,
                    border: `1px solid ${cores.borda}`,
                    fontSize: tamanhos.xs,
                    fontWeight: 500,
                },
            },
        },
        // Interruptores sempre na cor de ação (antes havia roxo e ciano sem significado)
        MuiSwitch: {
            defaultProps: { color: 'primary' },
        },
        MuiTab: {
            styleOverrides: {
                root: ({ theme: t }) => ({
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: tamanhos.md,
                    minHeight: 44,
                    [t.breakpoints.down('sm')]: {
                        fontSize: tamanhos.sm,
                        minHeight: 40,
                        padding: '6px 12px',
                    },
                }),
            },
        },
        MuiTabs: {
            styleOverrides: { indicator: { backgroundColor: cores.primaria, height: 2 } },
        },
        MuiAlert: {
            styleOverrides: { root: { borderRadius: raios.controle } },
        },
        MuiListItemButton: {
            styleOverrides: {
                root: {
                    borderRadius: raios.controle,
                    marginBottom: 2,
                    transition: 'background-color 0.15s ease',
                    '&:hover': { background: so(cores.afundado, 'rgba(0, 212, 255, 0.06)') },
                    // Guia: item ativo com fundo "afundado" e peso 600, sem borda colorida do lado
                    '&.Mui-selected': nzt ? {
                        background: cores.afundado,
                        fontWeight: 600,
                        '&:hover': { background: cores.afundado },
                    } : {
                        background: 'rgba(0, 212, 255, 0.12)',
                        boxShadow: `inset 3px 0 0 ${cores.primaria}`,
                        '&:hover': { background: 'rgba(0, 212, 255, 0.16)' },
                    },
                },
            },
        },
    },
}, ptBR); // textos padrão do MUI em português (paginação "1–10 de 50", etc.)

export default theme;
