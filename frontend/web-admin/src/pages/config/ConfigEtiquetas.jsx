import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    Box, Typography, Grid, TextField, IconButton, Paper, Stack,
    Button, Tooltip, MenuItem, FormControl, InputLabel, Select,
    Divider, Switch, Tabs, Tab, Chip,
    Dialog, DialogTitle, DialogContent, DialogActions, Card, CardActionArea, CardContent
} from '@mui/material';
import {
    Save as SaveIcon,
    Delete as DeleteIcon,
    Style as StyleIcon,
    Print as PrintIcon,
    Image as ImageIcon,
    AccountBox as FotoIcon,
    CropLandscape as ShapeIcon,
    QrCode2 as QrIcon,
    FormatColorText as TextIcon,
    CloudUpload as UploadIcon,
    GridOn as GridOnIcon,
    GridOff as GridOffIcon,
    Lock as LockIcon,
    LockOpen as LockOpenIcon,
    CenterFocusStrong as CenterIcon,
    QrCodeScanner as BarcodeIcon,
    RadioButtonUnchecked as CircleIcon,
    HorizontalRule as LineIcon,
    ContentCopy as DuplicateIcon,
    VerticalAlignTop as AlignTopIcon,
    VerticalAlignBottom as AlignBottomIcon,
    AlignHorizontalLeft as AlignLeftIcon,
    AlignHorizontalRight as AlignRightIcon,
    AlignHorizontalCenter as AlignCenterHIcon,
    AlignVerticalTop as AlignVTopIcon,
    AlignVerticalCenter as AlignCenterVIcon,
    AlignVerticalBottom as AlignVBottomIcon,
    ViewWeek as DistribuirHIcon,
    TableRows as DistribuirVIcon,
    Layers as LayersIcon,
    Visibility as VisibilityIcon,
    VisibilityOff as VisibilityOffIcon,
    ZoomIn as ZoomInIcon,
    ZoomOut as ZoomOutIcon,
    FitScreen as FitIcon,
    Tune as TuneIcon,
    AddCircleOutline as AddElementIcon,
    Keyboard as KeyboardIcon,
    FlipToFront as FrenteIcon,
    FlipToBack as TrasIcon,
    KeyboardArrowUp as AvancarIcon,
    KeyboardArrowDown as RecuarIcon,
    Link as AgruparIcon,
    LinkOff as DesagruparIcon,
    Wallpaper as ArteIcon,
    Grid4x4 as ImaIcon,
    OpenInFull as AumentarIcon,
    CloseFullscreen as DiminuirIcon,
    Straighten as RulerIcon,
    DashboardCustomize as TemplateIcon,
    BookmarkAdd as BookmarkAddIcon,
    Star as IconeShapeIcon,
    CheckCircleOutline as SafeMarginIcon,
    Undo as DesfazerIcon,
    Redo as RefazerIcon,
    RotateRight as GirarDireitaIcon,
    RotateLeft as GirarEsquerdaIcon,
    ContentPaste as ColarIcon
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import { Rnd } from 'react-rnd';
import { useSearchParams } from 'react-router-dom';
import api from '../../services/api';
import GlassCard from '../../components/common/GlassCard';
import NeonButton from '../../components/common/NeonButton';
import PageHeader from '../../components/common/PageHeader';
import { montarHtmlEtiqueta, imprimirHtml, limparCacheEtiqueta } from '../../services/etiquetaService';
import {
    ESCALA_EDITOR,
    elementosHtml,
    estiloFundoPapel,
    unidadePx,
    enriquecerDados,
    FONTES,
    FORMAS,
    ICONES
} from '../../services/etiquetaRender';
import { botaoSecundario, cores, tom } from '../../styles/tokens';
import {
    Z_BASE, ordenarPorCamada, normalizarCamadas, expandirGrupos, reordenarCamadas,
    agruparElementos, desagruparElementos, caixaDoGrupo, idsNaArea, escalarItem,
    arredondarItem, alinharEntreSi
} from './etiquetas/camadas';
import ReguaEditor from './etiquetas/ReguaEditor';
import ElementoVisual from './etiquetas/ElementoVisual';
import { doVisual, textoSobre } from '../../utils/corLegada';
import {
    PX_POR_MM, arred, mmParaPx, pxParaMm, pxParaPt, ptParaPx, lerNumero,
    LIMIAR_ARRASTE_TELA, TOLERANCIA_TELA, linhasDeEncaixe, encaixarCaixa, encaixarBordas,
    dentroDoPapel, girar90, CORES_IMPRESSAO, GRADES_MM
} from './etiquetas/precisao';
import {
    MODELOS_SISTEMA,
    lerModelosSalvos,
    salvarModeloPersonalizado,
    excluirModeloPersonalizado
} from './etiquetas/modelosPreProntos';

const ESCALA = ESCALA_EDITOR; // 1 mm = 3 px

const DADOS_EXEMPLO = {
    nome_pessoa: 'MARIA DA SILVA',
    nome_completo: 'MARIA DA SILVA SANTOS',
    empresa: 'NZT TECH EVENTS',
    funcao: 'COORDENADORA GERAL',
    cpf: '123.456.789-09',
    pulseira: '102488',
    evento: 'HISTÓRIAS CURITIBA 2026',
    data: new Date().toLocaleDateString('pt-BR'),
    qr_code: 'EXEMPLO-102488',
    qr_imagem: null,
    foto_url: null, // sem foto de exemplo externa: aparece a silhueta, igual à impressão de quem não tem foto
    exemplo: true
};

const PRESETS = [
    { label: 'Zebra TLP (100 × 150 mm)', width: 100, height: 150, value: 'zebra_tlp2844' },
    { label: 'Crachá PVC Padrão CR-80 (54 × 86 mm)', width: 54, height: 86, value: 'cr80_vertical' },
    { label: 'Crachá PVC Horizontal CR-80 (86 × 54 mm)', width: 86, height: 54, value: 'cr80_horizontal' },
    { label: 'Credencial Grande Festival (100 × 140 mm)', width: 100, height: 140, value: 'festival_100x140' },
    { label: 'Etiqueta Adesiva (100 × 50 mm)', width: 100, height: 50, value: 'adesiva_100x50' },
    { label: 'Etiqueta Pequena (60 × 40 mm)', width: 60, height: 40, value: 'pequena_60x40' },
    { label: 'Customizado...', width: 100, height: 150, value: 'custom' }
];

// Paleta rápida: cores de IMPRESSÃO, fixas (não seguem o tema do painel)
const CORES_PALETA = CORES_IMPRESSAO;

const MARGEM_PADRAO_MM = 3;

// Campos que viram o dado da pessoa na impressão (os derivados vêm de enriquecerDados)
const CAMPOS_TEXTO = [
    { tag: '{nome_pessoa}', label: 'Nome do crachá' },
    { tag: '{nome_completo}', label: 'Nome completo' },
    { tag: '{primeiro_nome}', label: 'Primeiro nome' },
    { tag: '{ultimo_nome}', label: 'Último nome' },
    { tag: '{iniciais}', label: 'Iniciais' },
    { tag: '{funcao}', label: 'Função' },
    { tag: '{empresa}', label: 'Empresa' },
    { tag: '{evento}', label: 'Evento' },
    { tag: '{cpf}', label: 'CPF' },
    { tag: '{cpf_parcial}', label: 'CPF parcial (LGPD)' },
    { tag: '{pulseira}', label: 'Nº da pulseira' },
    { tag: '{data}', label: 'Data da impressão' },
    { tag: '{hora}', label: 'Hora da impressão' }
];

const pesoNumerico = (fw) => {
    if (fw === 'bold') return 700;
    if (!fw || fw === 'normal') return 400;
    return Number(fw) || 400;
};

const TIPO_ROTULO = {
    text: 'Texto', qrcode: 'QR Code', barcode: 'Cód. barras', foto: 'Foto',
    image: 'Imagem', shape: 'Forma / Tarja', circle: 'Círculo', line: 'Linha', icone: 'Ícone'
};

const TIPO_ICONE = {
    text: TextIcon, qrcode: QrIcon, barcode: BarcodeIcon, foto: FotoIcon,
    image: ImageIcon, shape: ShapeIcon, circle: CircleIcon, line: LineIcon, icone: IconeShapeIcon
};

const nomeDoElemento = (el) => {
    if (el.nome) return el.nome;
    if (el.papel === 'arte') return 'Arte do evento';
    if (el.type === 'text' && el.content) return String(el.content).slice(0, 28);
    return TIPO_ROTULO[el.type] || el.type;
};

const ELEMENTOS_INICIAIS = normalizarCamadas([
    { id: '1', type: 'text', content: '{nome_pessoa}', x: 10, y: 15, width: 220, height: 35, fontSize: 18, fontWeight: 'bold', color: '#000000', textAlign: 'center', zIndex: 10 },
    { id: '2', type: 'text', content: '{funcao}', x: 10, y: 55, width: 220, height: 25, fontSize: 14, fontWeight: 'normal', color: '#555555', textAlign: 'center', zIndex: 9 },
    { id: '3', type: 'qrcode', content: '{qr_code}', x: 75, y: 95, width: 90, height: 90, lockAspectRatio: true, zIndex: 8 },
    { id: '4', type: 'foto', content: '{foto_url}', x: 80, y: 200, width: 80, height: 80, borderRadius: 8, borderColor: '#00D4FF', borderWidth: 2, lockAspectRatio: true, zIndex: 7 }
]);

const alcasDeRedimensionar = (cor, redondo) => {
    const canto = {
        width: 12, height: 12, background: cores.textoForte, border: `2px solid ${cor}`,
        borderRadius: redondo ? '50%' : 2, boxShadow: `0 0 6px ${cor}`, pointerEvents: 'auto', zIndex: 2
    };
    const barra = (horizontal) => ({
        pointerEvents: 'auto',
        backgroundImage: `linear-gradient(${cor}, ${cor})`,
        backgroundSize: horizontal ? '18px 4px' : '4px 18px',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center'
    });
    return {
        topLeft: { ...canto, left: -7, top: -7 },
        topRight: { ...canto, right: -7, top: -7 },
        bottomLeft: { ...canto, left: -7, bottom: -7 },
        bottomRight: { ...canto, right: -7, bottom: -7 },
        top: barra(true),
        bottom: barra(true),
        left: barra(false),
        right: barra(false)
    };
};
const ALCAS_SIMPLES = alcasDeRedimensionar(cores.primaria, false);
// Classe nas alças: o arraste ignora o clique que começa numa alça (é redimensionar)
const ALCAS_CLASSES = Object.fromEntries(['top', 'right', 'bottom', 'left', 'topRight', 'bottomRight', 'bottomLeft', 'topLeft'].map(k => [k, 'etq-alca']));
const ALCAS_GRUPO = alcasDeRedimensionar(cores.sucesso, true);

const PREFS_KEY = 'nzt_etiquetas_editor_prefs';
const lerPrefs = () => {
    try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch { return {}; }
};

const lerArquivoComoDataUrl = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(ev.target.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
});

const medirImagem = (src) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => resolve({ w: 1, h: 1 });
    img.src = src;
});

const idDoNo = (node) => {
    const classe = [...(node?.classList || [])].find(c => c.startsWith('etq-id-'));
    return classe ? classe.slice(7) : null;
};

/**
 * Campo numérico em medida real (mm, pt, %, °). Aceita vírgula, só grava ao sair do campo, com Enter
 * ou nas setinhas; enquanto digita não perde o foco nem "pula" o valor.
 */
const comVirgula = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
const CampoNumero = ({ rotulo, valor, unidade, passo = 0.1, min, max, onCommit, disabled }) => {
    const [texto, setTexto] = useState(comVirgula(valor));
    const [editando, setEditando] = useState(false);
    useEffect(() => { if (!editando) setTexto(comVirgula(valor)); }, [valor, editando]);
    const gravar = (bruto) => {
        let v = lerNumero(bruto);
        if (v === null) { setTexto(comVirgula(valor)); return; }
        if (min != null) v = Math.max(min, v);
        if (max != null) v = Math.min(max, v);
        if (v !== valor) onCommit(v);
        setTexto(comVirgula(v));
    };
    const passoDe = (e) => (e.shiftKey ? passo * 10 : passo);
    return (
        <TextField
            label={rotulo}
            size="small"
            fullWidth
            disabled={disabled}
            value={texto}
            onFocus={() => setEditando(true)}
            onChange={(e) => setTexto(e.target.value)}
            onBlur={(e) => { setEditando(false); gravar(e.target.value); }}
            onKeyDown={(e) => {
                if (e.key === 'Enter') { e.target.blur(); return; }
                if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    const base = lerNumero(texto) ?? valor ?? 0;
                    const prox = Math.round((base + (e.key === 'ArrowUp' ? 1 : -1) * passoDe(e)) * 100) / 100;
                    setTexto(comVirgula(prox));
                    gravar(prox);
                }
            }}
            inputProps={{ inputMode: 'decimal', style: { fontVariantNumeric: 'tabular-nums' } }}
            InputProps={unidade ? { endAdornment: <Typography component="span" sx={{ fontSize: '0.75rem', color: cores.textoSecundario, ml: 0.5 }}>{unidade}</Typography> } : undefined}
        />
    );
};

/** Miniatura do modelo, desenhada com o mesmo código da impressão (cabe em 140 × 140 px). */
const MiniaturaModelo = ({ modelo, dados }) => {
    const w = (Number(modelo.papel_config?.width) || 100) * ESCALA_EDITOR;
    const h = (Number(modelo.papel_config?.height) || 150) * ESCALA_EDITOR;
    const fator = Math.min(140 / w, 140 / h);
    const html = useMemo(
        () => `<div style="position:absolute;inset:0;${estiloFundoPapel(modelo.papel_config)}">${elementosHtml(modelo, dados, unidadePx(fator))}</div>`,
        [modelo, dados, fator]
    );
    return (
        <Box sx={{ height: 156, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'rgba(127, 127, 127, 0.12)', borderRadius: '6px', mb: 1.5 }}>
            <Box
                aria-hidden
                sx={{ position: 'relative', width: w * fator, height: h * fator, overflow: 'hidden', borderRadius: '3px', boxShadow: '0 1px 6px rgba(0,0,0,0.35)' }}
                dangerouslySetInnerHTML={{ __html: html }}
            />
        </Box>
    );
};

// UI Helpers
const Secao = ({ children, sx }) => (
    <Typography
        variant="caption"
        sx={{ color: cores.primaria, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', display: 'block', fontSize: '0.75rem', ...sx }}
    >
        {children}
    </Typography>
);

const BotaoFerramenta = ({ titulo, onClick, disabled, ativo, cor, children }) => (
    <Tooltip title={titulo}>
        <span>
            <IconButton
                size="small"
                onClick={onClick}
                disabled={disabled}
                aria-label={titulo}
                aria-pressed={ativo === undefined ? undefined : Boolean(ativo)}
                sx={{
                    width: 34,
                    height: 34,
                    borderRadius: '8px',
                    color: ativo ? (cor || cores.primaria) : cores.textoSuave,
                    bgcolor: ativo ? tom(cores.primaria, 0.12) : 'transparent',
                    border: `1px solid ${ativo ? tom(cores.primaria, 0.45) : 'rgba(148, 163, 184, 0.18)'}`,
                    '&:hover': { color: cor || cores.primaria, borderColor: tom(cores.primaria, 0.45), bgcolor: tom(cores.primaria, 0.08) },
                    '&.Mui-disabled': { color: 'rgba(148, 163, 184, 0.3)', borderColor: 'rgba(148, 163, 184, 0.08)' }
                }}
            >
                {children}
            </IconButton>
        </span>
    </Tooltip>
);

const BotaoAdicionar = ({ icone: Icone, rotulo, onClick }) => (
    <Button
        fullWidth
        variant="outlined"
        onClick={onClick}
        sx={{
            ...botaoSecundario,
            flexDirection: 'column',
            gap: 0.5,
            py: 1.25,
            minHeight: 72,
            fontSize: '0.75rem',
            textTransform: 'none',
            borderRadius: '8px',
            whiteSpace: 'normal',
            lineHeight: 1.2
        }}
    >
        <Icone sx={{ fontSize: 22, color: cores.primaria }} />
        {rotulo}
    </Button>
);

const ConfigEtiquetas = () => {
    const [searchParams] = useSearchParams();
    const eventoId = searchParams.get('evento_id') || localStorage.getItem('active_evento_id');
    const { enqueueSnackbar } = useSnackbar();

    const fileArteInputRef = useRef(null);
    const fileElementInputRef = useRef(null);
    const workspaceRef = useRef(null);
    const paperRef = useRef(null);
    const dragRef = useRef(null);
    const grupoResizeRef = useRef(null);
    const elementsRef = useRef([]);

    const [sidebarTab, setSidebarTab] = useState(0);

    const [config, setConfig] = useState({
        layout: 'zebra_tlp2844',
        width: 100,
        height: 150,
        corFundo: '#FFFFFF', // cor do papel impresso: fixa, não segue o tema do painel
        background_url: '',
        fundo_como_referencia: false,
        imprimir_fundo: true,
        opacidade_referencia: 0.5,
        travar_referencia: true
    });

    const [elements, setElements] = useState(ELEMENTOS_INICIAIS);
    const [selectedIds, setSelectedIds] = useState([]);
    const [saving, setSaving] = useState(false);

    // Diálogos de modelos
    const [modalModelosAberto, setModalModelosAberto] = useState(false);
    const [modalSalvarModeloAberto, setModalSalvarModeloAberto] = useState(false);
    const [nomeNovoModelo, setNomeNovoModelo] = useState('');
    const [descNovoModelo, setDescNovoModelo] = useState('');
    const [modelosCustomizados, setModelosCustomizados] = useState(lerModelosSalvos());

    // Preferências gráficas
    const prefs = useMemo(lerPrefs, []);
    const [showGrid, setShowGrid] = useState(prefs.showGrid ?? true);
    // Grade em milímetros reais (antes: 10 px = 3,33 mm). Preferência antiga em px é convertida.
    const [gridMm, setGridMm] = useState(prefs.gridMm ?? (prefs.gridSize ? Math.max(0.5, Math.round(prefs.gridSize / PX_POR_MM)) : 1));
    const gridSize = mmParaPx(gridMm);
    const [encaixeAtivo, setEncaixeAtivo] = useState(prefs.encaixeAtivo ?? true);
    const [gridColor, _setGridColor] = useState(prefs.gridColor ?? '#0080FF');
    const [gridIntensity, _setGridIntensity] = useState(prefs.gridIntensity ?? 0.35);
    const [snapToGrid, setSnapToGrid] = useState(prefs.snapToGrid ?? false);
    const [showRulers, setShowRulers] = useState(prefs.showRulers ?? true);
    const [showGuides, setShowGuides] = useState(prefs.showGuides ?? true);
    const [escalaProporcional, setEscalaProporcional] = useState(true);

    const [smartGuides, setSmartGuides] = useState({ vertical: null, horizontal: null });
    const smartGuidesTimerRef = useRef(null);
    const [zoom, setZoom] = useState(1);
    const [marquee, setMarquee] = useState(null);

    // Cursor em tempo real para réguas
    const [cursorCoords, setCursorCoords] = useState({ x: null, y: null });

    const canvasWidth = (Number(config.width) || 100) * ESCALA;
    const canvasHeight = (Number(config.height) || 150) * ESCALA;

    useEffect(() => { elementsRef.current = elements; }, [elements]);

    useEffect(() => {
        localStorage.setItem(PREFS_KEY, JSON.stringify({
            showGrid, gridMm, gridColor, gridIntensity, snapToGrid, showRulers, showGuides, encaixeAtivo
        }));
    }, [showGrid, gridMm, gridColor, gridIntensity, snapToGrid, showRulers, showGuides, encaixeAtivo]);

    // ---------- Desfazer / refazer ----------
    // Guarda "fotos" do layout (elementos + papel) quando a edição assenta (300 ms sem mudança, ou ao soltar o arraste).
    const historicoRef = useRef({ passado: [], futuro: [], atual: null, aplicando: false });
    const configRef = useRef(config);
    const [versaoHistorico, setVersaoHistorico] = useState(0);
    const [fimArraste, setFimArraste] = useState(0);
    useEffect(() => { configRef.current = config; }, [config]);

    const registrarFoto = useCallback(() => {
        const h = historicoRef.current;
        const foto = { elements: elementsRef.current, config: configRef.current };
        if (!h.atual) { h.atual = foto; return; }
        if (h.atual.elements === foto.elements && h.atual.config === foto.config) return;
        h.passado.push(h.atual);
        if (h.passado.length > 100) h.passado.shift();
        h.futuro = [];
        h.atual = foto;
        setVersaoHistorico(v => v + 1);
    }, []);

    useEffect(() => {
        const h = historicoRef.current;
        if (h.aplicando) {
            h.aplicando = false;
            h.atual = { elements, config };
            return undefined;
        }
        if (dragRef.current) return undefined; // arraste em andamento: grava ao soltar
        const t = setTimeout(registrarFoto, 300);
        return () => clearTimeout(t);
    }, [elements, config, fimArraste, registrarFoto]);

    const voltarPara = (foto) => {
        historicoRef.current.aplicando = true;
        setElements(foto.elements);
        setConfig(foto.config);
        setSelectedIds(ids => ids.filter(id => foto.elements.some(el => el.id === id)));
        setVersaoHistorico(v => v + 1);
    };
    const desfazer = () => {
        registrarFoto(); // edição ainda não gravada entra no histórico antes de voltar
        const h = historicoRef.current;
        if (!h.passado.length) return;
        h.futuro.push(h.atual);
        h.atual = h.passado.pop();
        voltarPara(h.atual);
    };
    const refazer = () => {
        const h = historicoRef.current;
        if (!h.futuro.length) return;
        h.passado.push(h.atual);
        h.atual = h.futuro.pop();
        voltarPara(h.atual);
    };
    void versaoHistorico;
    const podeDesfazer = historicoRef.current.passado.length > 0 || (historicoRef.current.atual && historicoRef.current.atual.elements !== elements);
    const podeRefazer = historicoRef.current.futuro.length > 0;

    useEffect(() => {
        if (!eventoId) return;
        (async () => {
            try {
                const response = await api.get('/config/etiquetas', { params: { evento_id: eventoId } });
                const dados = response.data.data;
                // O layout salvo é o ponto de partida do desfazer (não volta para o exemplo inicial)
                historicoRef.current = { passado: [], futuro: [], atual: null, aplicando: true };
                if (dados?.papel_config) setConfig(prev => ({ ...prev, ...dados.papel_config }));
                if (Array.isArray(dados?.elementos)) setElements(normalizarCamadas(dados.elementos));
            } catch {
                enqueueSnackbar('Falha ao carregar layout de etiqueta.', { variant: 'error' });
            }
        })();
    }, [eventoId, enqueueSnackbar]);

    const ajustarATela = useCallback(() => {
        const ws = workspaceRef.current;
        if (!ws) return;
        const extraRuler = showRulers ? 30 : 0;
        const fit = Math.min((ws.clientWidth - 80 - extraRuler) / canvasWidth, (ws.clientHeight - 80 - extraRuler) / canvasHeight);
        setZoom(Math.max(0.25, Math.min(3, Math.floor(fit * 20) / 20)));
    }, [canvasWidth, canvasHeight, showRulers]);

    useEffect(() => {
        const id = requestAnimationFrame(ajustarATela);
        return () => cancelAnimationFrame(id);
    }, [ajustarATela]);

    const mudarZoom = (delta) => setZoom(z => Math.max(0.25, Math.min(3, Math.round((z + delta) * 100) / 100)));

    useEffect(() => {
        const ws = workspaceRef.current;
        if (!ws) return undefined;
        const onWheel = (e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            setZoom(z => Math.max(0.25, Math.min(3, Math.round((z + (e.deltaY < 0 ? 0.1 : -0.1)) * 100) / 100)));
        };
        ws.addEventListener('wheel', onWheel, { passive: false });
        return () => ws.removeEventListener('wheel', onWheel);
    }, []);

    const handleWorkspaceMouseMove = (e) => {
        if (!paperRef.current || !showRulers) return;
        const pr = paperRef.current.getBoundingClientRect();
        const curX = (e.clientX - pr.left) / zoom;
        const curY = (e.clientY - pr.top) / zoom;
        if (curX >= 0 && curX <= canvasWidth && curY >= 0 && curY <= canvasHeight) {
            setCursorCoords({ x: Math.round(curX), y: Math.round(curY) });
        } else {
            setCursorCoords({ x: null, y: null });
        }
    };

    // Seleção derivada
    const selecionados = useMemo(() => elements.filter(el => selectedIds.includes(el.id)), [elements, selectedIds]);
    const moveis = useMemo(() => selecionados.filter(el => !el.locked && !el.oculto), [selecionados]);
    const caixaSelecao = useMemo(() => (moveis.length > 1 ? caixaDoGrupo(moveis) : null), [moveis]);
    const selectedElement = selecionados.length === 1 ? selecionados[0] : null;
    const temGrupoNaSelecao = selecionados.some(el => el.groupId);
    const todosTravados = selecionados.length > 0 && selecionados.every(el => el.locked);
    const elementosOrdenados = useMemo(() => [...ordenarPorCamada(elements)].reverse(), [elements]);
    const camadasDeArte = elements.filter(el => el.papel === 'arte');

    const handleChangePreset = (presetValue) => {
        const found = PRESETS.find(p => p.value === presetValue);
        setConfig(prev => (found ? { ...prev, layout: presetValue, width: found.width, height: found.height } : { ...prev, layout: presetValue }));
    };

    const handleChangeConfig = (field, value) => setConfig(prev => ({ ...prev, [field]: value }));

    const maiorZ = (lista) => lista.reduce((max, el) => Math.max(max, el.zIndex || 0), Z_BASE - 1);

    const inserir = (novo) => {
        setElements(prev => [...prev, { ...novo, zIndex: maiorZ(prev) + 1 }]);
        setSelectedIds([novo.id]);
    };

    const addElement = (type, extra = {}) => {
        if (type === 'image') {
            fileElementInputRef.current?.click();
            return;
        }
        // Entra no canto de dentro da margem de segurança, com largura que cabe no papel
        const m = mmParaPx(config.margem_mm ?? MARGEM_PADRAO_MM);
        const base = { id: Date.now().toString(), type, x: m, y: m, width: Math.min(150, canvasWidth - m * 2), height: 35, lockAspectRatio: false };
        const porTipo = {
            text: { content: '{nome_pessoa}', fontSize: ptParaPx(14), fontWeight: 'bold', color: '#000000', textAlign: 'left', autoAjuste: true },
            qrcode: { content: '{qr_code}', width: 80, height: 80, lockAspectRatio: true, color: '#000000' },
            barcode: { content: '{pulseira}', width: 160, height: 55, exibirTexto: true, color: '#000000' },
            foto: { content: '{foto_url}', width: 80, height: 80, borderRadius: 8, borderColor: '#00D4FF', borderWidth: 2, lockAspectRatio: true },
            shape: { width: 200, height: 35, backgroundColor: '#00D4FF', semPreenchimento: false, forma: 'retangulo', borderColor: '#000000', borderWidth: 0, borderRadius: 4, opacity: 1 },
            circle: { width: 60, height: 60, backgroundColor: '#00FF88', semPreenchimento: false, forma: 'elipse', borderColor: '#000000', borderWidth: 0, opacity: 1, lockAspectRatio: true },
            line: { width: 200, height: 4, borderColor: '#000000', borderWidth: 2, opacity: 1 },
            icone: { width: 40, height: 40, icone: 'estrela', color: '#000000', lockAspectRatio: true }
        };
        inserir({ ...base, ...(porTipo[type] || {}), ...extra });
    };

    // Blocos prontos, já no tamanho do papel e dentro da margem de segurança
    const addPronto = (qual) => {
        const m = mmParaPx(config.margem_mm ?? MARGEM_PADRAO_MM);
        const largura = arred(canvasWidth - m * 2);
        const textoCentro = { type: 'text', x: m, width: largura, textAlign: 'center', verticalAlign: 'middle', color: '#000000', autoAjuste: true };
        const prontos = {
            nome: { ...textoCentro, nome: 'Nome', content: '{nome_pessoa}', y: arred(canvasHeight * 0.45), height: mmParaPx(10), fontSize: ptParaPx(22), fontWeight: 'bold', textTransform: 'uppercase' },
            funcao: { ...textoCentro, nome: 'Função', content: '{funcao}', y: arred(canvasHeight * 0.45 + mmParaPx(11)), height: mmParaPx(6), fontSize: ptParaPx(11), fontWeight: 600, textTransform: 'uppercase', color: '#374151' },
            empresa: { ...textoCentro, nome: 'Empresa', content: '{empresa}', y: arred(canvasHeight * 0.45 + mmParaPx(18)), height: mmParaPx(5), fontSize: ptParaPx(9), color: '#374151' },
            faixa: { type: 'shape', nome: 'Faixa do topo', forma: 'retangulo', x: 0, y: 0, width: canvasWidth, height: mmParaPx(14), backgroundColor: '#1E3A8A', borderWidth: 0 },
            selo: { ...textoCentro, nome: 'Selo da função', content: '{funcao}', x: arred(canvasWidth * 0.15), width: arred(canvasWidth * 0.7), y: arred(canvasHeight - m - mmParaPx(9)), height: mmParaPx(8), fontSize: ptParaPx(11), fontWeight: 'bold', textTransform: 'uppercase', color: '#FFFFFF', backgroundColor: '#111827', borderRadius: mmParaPx(4) },
            moldura: { type: 'shape', nome: 'Moldura', forma: 'retangulo', x: m, y: m, width: largura, height: arred(canvasHeight - m * 2), semPreenchimento: true, borderWidth: mmParaPx(0.5), borderColor: '#111827', borderRadius: mmParaPx(2) }
        };
        if (!prontos[qual]) return;
        inserir({ id: Date.now().toString(), lockAspectRatio: false, ...prontos[qual] });
    };

    const handleUploadElementImage = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        const src = await lerArquivoComoDataUrl(file);
        const { w, h } = await medirImagem(src);
        const lado = 120;
        const fator = Math.min(lado / w, lado / h);
        inserir({
            id: Date.now().toString(), type: 'image', content: src, x: 20, y: 20,
            width: Math.round(w * fator), height: Math.round(h * fator),
            borderRadius: 0, opacity: 1, lockAspectRatio: true, objectFit: 'contain'
        });
        enqueueSnackbar('Imagem adicionada ao crachá!', { variant: 'success' });
    };

    const novaCamadaDeArte = (src, extra = {}) => ({
        id: `arte_${Date.now()}`,
        type: 'image',
        papel: 'arte',
        nome: 'Arte do evento',
        content: src,
        x: 0,
        y: 0,
        width: canvasWidth,
        height: canvasHeight,
        objectFit: 'fill',
        lockAspectRatio: false,
        locked: true,
        opacity: 1,
        apenasReferencia: false,
        ...extra
    });

    const colocarArteNoFundo = (camada) => {
        setElements(prev => reordenarCamadas([...prev, { ...camada, zIndex: maiorZ(prev) + 1 }], [camada.id], 'tras'));
        setSelectedIds([camada.id]);
    };

    const handleUploadArte = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        const src = await lerArquivoComoDataUrl(file);
        colocarArteNoFundo(novaCamadaDeArte(src));
        enqueueSnackbar('Arte do evento inserida como camada no fundo.', { variant: 'success' });
    };

    const updateElement = (id, newProps) => {
        setElements(prev => prev.map(el => (el.id === id ? { ...el, ...newProps } : el)));
    };

    const atualizarSelecionados = (fn) => {
        setElements(prev => prev.map(el => (selectedIds.includes(el.id) ? { ...el, ...fn(el) } : el)));
    };

    const excluirSelecionados = () => {
        if (!selecionados.length) return;
        const apagar = selecionados.filter(el => !el.locked).map(el => el.id);
        if (!apagar.length) {
            enqueueSnackbar('Elemento travado: destrave para excluir.', { variant: 'warning' });
            return;
        }
        setElements(prev => prev.filter(el => !apagar.includes(el.id)));
        setSelectedIds(prev => prev.filter(id => !apagar.includes(id)));
        enqueueSnackbar(`${apagar.length} excluído(s).`, { variant: 'info', autoHideDuration: 1500 });
    };

    const excluirElemento = (id) => {
        setElements(prev => prev.filter(el => el.id !== id));
        setSelectedIds(prev => prev.filter(item => item !== id));
    };

    // Cópias novas (duplicar e colar): ids e grupos próprios, 2 mm para baixo e para a direita, no topo
    const inserirCopias = (lista) => {
        const base = Date.now();
        const mapaGrupo = {};
        const topo = maiorZ(elementsRef.current);
        const desloc = mmParaPx(2);
        const novos = ordenarPorCamada(lista).map((el, i) => {
            const copia = { ...el, id: `${base}_${i}`, zIndex: topo + 1 + i, locked: false, papel: el.papel === 'arte' ? undefined : el.papel };
            Object.assign(copia, dentroDoPapel({ ...copia, x: el.x + desloc, y: el.y + desloc }, canvasWidth, canvasHeight));
            if (el.groupId) {
                mapaGrupo[el.groupId] = mapaGrupo[el.groupId] || `g_${base}_${i}`;
                copia.groupId = mapaGrupo[el.groupId];
            }
            return copia;
        });
        setElements(prev => [...prev, ...novos]);
        setSelectedIds(novos.map(n => n.id));
        return novos;
    };

    const duplicarSelecionados = () => {
        if (selecionados.length) inserirCopias(selecionados);
    };

    // Copiar / colar (Ctrl+C, Ctrl+V, Ctrl+X): cada colagem desce mais 2 mm
    const areaTransferenciaRef = useRef(null);
    const copiarSelecionados = () => {
        if (!selecionados.length) return;
        areaTransferenciaRef.current = selecionados.map(el => ({ ...el }));
        enqueueSnackbar(`${selecionados.length} copiado(s). Ctrl+V cola.`, { variant: 'info', autoHideDuration: 1200 });
    };
    const colar = () => {
        if (!areaTransferenciaRef.current?.length) return;
        const novos = inserirCopias(areaTransferenciaRef.current);
        areaTransferenciaRef.current = novos.map(el => ({ ...el }));
    };
    const recortarSelecionados = () => {
        if (!selecionados.length) return;
        copiarSelecionados();
        excluirSelecionados();
    };

    // Setas do teclado: 0,1 mm (Shift: 1 mm). Mostra a guia quando uma borda ou centro coincide.
    const moverSelecionados = (dx, dy) => {
        const lista = elementsRef.current;
        const ids = lista.filter(el => selectedIds.includes(el.id) && !el.locked).map(el => el.id);
        const caixa = caixaDoGrupo(lista.filter(el => ids.includes(el.id)));
        if (!caixa) return;
        const nova = dentroDoPapel({ ...caixa, x: caixa.x + dx, y: caixa.y + dy }, canvasWidth, canvasHeight);
        const ddx = arred(nova.x - caixa.x);
        const ddy = arred(nova.y - caixa.y);
        const r = encaixarCaixa(nova, linhasPara(ids, lista), 0.05);
        mostrarGuias(r.guiaV, r.guiaH);
        setElements(prev => prev.map(el => (ids.includes(el.id) ? { ...el, x: arred(el.x + ddx), y: arred(el.y + ddy) } : el)));
    };

    const selecionarTodos = () => {
        setSelectedIds(elements.filter(el => !el.locked && !el.oculto).map(el => el.id));
    };

    const agrupar = () => {
        if (selectedIds.length < 2) return;
        setElements(prev => agruparElementos(prev, selectedIds));
        enqueueSnackbar('Elementos agrupados com sucesso!', { variant: 'success' });
    };

    const desagrupar = () => {
        setElements(prev => desagruparElementos(prev, selectedIds));
        enqueueSnackbar('Grupo desfeito.', { variant: 'info', autoHideDuration: 1500 });
    };

    const reordenar = (acao, ids = selectedIds) => {
        if (!ids.length) return;
        setElements(prev => reordenarCamadas(prev, expandirGrupos(ids, prev), acao));
    };

    // Girar 90°: troca largura e altura em volta do centro (a impressão gira o conteúdo junto)
    const girarSelecionados = (sentido) => {
        atualizarSelecionados(el => (el.locked ? {} : dentroDoPapel({ ...el, ...girar90(el, sentido) }, canvasWidth, canvasHeight)));
    };

    const alternarTrava = () => {
        const travar = selecionados.some(el => !el.locked);
        atualizarSelecionados(() => ({ locked: travar }));
    };

    const mostrarGuias = (vertical, horizontal) => {
        setSmartGuides({ vertical, horizontal });
        if (smartGuidesTimerRef.current) clearTimeout(smartGuidesTimerRef.current);
        smartGuidesTimerRef.current = setTimeout(() => setSmartGuides({ vertical: null, horizontal: null }), 1200);
    };

    const alinharNaPrancheta = (posicao) => {
        const caixa = caixaDoGrupo(moveis);
        if (!caixa) return;
        let dx = 0;
        let dy = 0;
        if (posicao === 'centro-x' || posicao === 'centro-total') dx = Math.round((canvasWidth - caixa.width) / 2) - caixa.x;
        if (posicao === 'centro-y' || posicao === 'centro-total') dy = Math.round((canvasHeight - caixa.height) / 2) - caixa.y;
        if (posicao === 'esquerda') dx = -caixa.x;
        if (posicao === 'direita') dx = canvasWidth - caixa.width - caixa.x;
        if (posicao === 'topo') dy = -caixa.y;
        if (posicao === 'base') dy = canvasHeight - caixa.height - caixa.y;
        const ids = moveis.map(el => el.id);
        setElements(prev => prev.map(el => (ids.includes(el.id) ? { ...el, x: Math.round(el.x + dx), y: Math.round(el.y + dy) } : el)));
        mostrarGuias(
            posicao === 'centro-x' || posicao === 'centro-total' ? canvasWidth / 2 : null,
            posicao === 'centro-y' || posicao === 'centro-total' ? canvasHeight / 2 : null
        );
    };

    const alinharEntre = (modo) => {
        const mapa = alinharEntreSi(moveis, modo);
        setElements(prev => prev.map(el => (mapa[el.id] ? { ...el, ...mapa[el.id] } : el)));
    };

    const escalarSelecao = (fator) => {
        const caixa = caixaDoGrupo(moveis);
        if (!caixa) return;
        const nova = {
            width: caixa.width * fator,
            height: caixa.height * fator,
            x: caixa.x + (caixa.width - caixa.width * fator) / 2,
            y: caixa.y + (caixa.height - caixa.height * fator) / 2
        };
        const mapa = Object.fromEntries(moveis.map(el => [el.id, el]));
        setElements(prev => prev.map(el => (mapa[el.id] ? arredondarItem({ ...el, ...escalarItem(mapa[el.id], caixa, nova) }) : el)));
    };

    // Atalhos de teclado
    const actionsRef = useRef({});
    actionsRef.current = {
        selecionarTodos,
        setSelectedIds,
        excluirSelecionados,
        duplicarSelecionados,
        desagrupar,
        agrupar,
        reordenar,
        moverSelecionados,
        selectedIds,
        desfazer,
        refazer,
        copiarSelecionados,
        colar,
        recortarSelecionados
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            const tag = e.target?.tagName?.toLowerCase();
            if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
            const ctrl = e.ctrlKey || e.metaKey;
            const tecla = e.key.toLowerCase();
            const act = actionsRef.current;

            if (ctrl && tecla === 'z' && !e.shiftKey) { e.preventDefault(); act.desfazer(); return; }
            if (ctrl && (tecla === 'y' || (tecla === 'z' && e.shiftKey))) { e.preventDefault(); act.refazer(); return; }
            if (ctrl && tecla === 'a') { e.preventDefault(); act.selecionarTodos(); return; }
            if (ctrl && tecla === 'v') { e.preventDefault(); act.colar(); return; }
            if (e.key === 'Escape') { act.setSelectedIds([]); return; }
            if (!act.selectedIds?.length) return;
            if (ctrl && tecla === 'c') { e.preventDefault(); act.copiarSelecionados(); return; }
            if (ctrl && tecla === 'x') { e.preventDefault(); act.recortarSelecionados(); return; }

            if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act.excluirSelecionados(); return; }
            if (ctrl && tecla === 'd') { e.preventDefault(); act.duplicarSelecionados(); return; }
            if (ctrl && tecla === 'g') { e.preventDefault(); if (e.shiftKey) act.desagrupar(); else act.agrupar(); return; }
            if (ctrl && (e.key === ']' || e.key === '}')) { e.preventDefault(); act.reordenar(e.shiftKey ? 'frente' : 'avancar'); return; }
            if (ctrl && (e.key === '[' || e.key === '{')) { e.preventDefault(); act.reordenar(e.shiftKey ? 'tras' : 'recuar'); return; }

            const setas = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
            if (setas[e.key]) {
                e.preventDefault();
                // 0,1 mm por toque; Shift: 1 mm (medida real, não pixel)
                const passo = mmParaPx(e.shiftKey ? 1 : 0.1);
                act.moverSelecionados(setas[e.key][0] * passo, setas[e.key][1] * passo);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Seleção por área
    const marqueeCleanupRef = useRef(null);
    useEffect(() => () => { if (marqueeCleanupRef.current) marqueeCleanupRef.current(); }, []);

    const handleWorkspaceMouseDown = (e) => {
        if (e.button !== 0) return;
        const alvo = e.target;
        if (alvo.closest?.('.etq-group')) return;
        const noElemento = alvo.closest?.('.etq-el');
        if (noElemento && !noElemento.classList.contains('etq-locked')) return;
        e.preventDefault();

        const ws = workspaceRef.current;
        const aditivo = e.shiftKey || e.ctrlKey || e.metaKey;
        const estado = {
            x0: e.clientX,
            y0: e.clientY,
            base: aditivo ? selectedIds : [],
            travado: noElemento ? idDoNo(noElemento) : null,
            moveu: false
        };
        if (!aditivo) setSelectedIds([]);

        const onMove = (ev) => {
            if (Math.abs(ev.clientX - estado.x0) + Math.abs(ev.clientY - estado.y0) > 4) estado.moveu = true;
            if (!estado.moveu || !ws) return;
            const r = ws.getBoundingClientRect();
            setMarquee({
                left: Math.min(estado.x0, ev.clientX) - r.left + ws.scrollLeft,
                top: Math.min(estado.y0, ev.clientY) - r.top + ws.scrollTop,
                width: Math.abs(ev.clientX - estado.x0),
                height: Math.abs(ev.clientY - estado.y0)
            });
        };

        const cleanup = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            marqueeCleanupRef.current = null;
        };

        const onUp = (ev) => {
            cleanup();
            setMarquee(null);
            const lista = elementsRef.current;
            if (!estado.moveu) {
                if (estado.travado) setSelectedIds(expandirGrupos([...estado.base, estado.travado], lista));
                return;
            }
            const pr = paperRef.current?.getBoundingClientRect();
            if (!pr) return;
            const z = pr.width / canvasWidth;
            const area = {
                x: (Math.min(estado.x0, ev.clientX) - pr.left) / z,
                y: (Math.min(estado.y0, ev.clientY) - pr.top) / z,
                width: Math.abs(ev.clientX - estado.x0) / z,
                height: Math.abs(ev.clientY - estado.y0) / z
            };
            setSelectedIds(expandirGrupos([...estado.base, ...idsNaArea(lista, area)], lista));
        };

        marqueeCleanupRef.current = cleanup;
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    };

    const handleWorkspaceDoubleClick = (e) => {
        const id = idDoNo(e.target.closest?.('.etq-el'));
        if (id) setSelectedIds([id]);
    };

    // ---------- Arraste preciso ----------
    // Só começa a mover depois de LIMIAR_ARRASTE_TELA px de tela (clique não desloca o elemento);
    // encaixa nas guias DURANTE o movimento (não só ao soltar); grade em mm; Shift trava a direção;
    // Alt solta o encaixe. A tolerância é em px de tela, igual em qualquer zoom.
    const margemPx = mmParaPx(config.margem_mm ?? MARGEM_PADRAO_MM);
    const tolerancia = TOLERANCIA_TELA / zoom;

    const linhasPara = (idsMovendo, lista) => linhasDeEncaixe({
        largura: canvasWidth,
        altura: canvasHeight,
        margem: margemPx,
        outros: lista.filter(o => !idsMovendo.includes(o.id) && !o.oculto && o.papel !== 'arte')
    });

    const iniciarArraste = (e, el) => {
        if (e.button !== 0 || el.locked) return;
        if (e.target.closest?.('.etq-alca')) return; // alça de redimensionar: o Rnd cuida
        e.stopPropagation();
        e.preventDefault();

        const aditivo = e.shiftKey || e.ctrlKey || e.metaKey;
        const doGrupo = expandirGrupos([el.id], elements);
        let atual = selectedIds;
        const interacao = { desmarcar: null, soEle: null };
        if (aditivo) {
            if (selectedIds.includes(el.id)) interacao.desmarcar = doGrupo;
            else atual = [...new Set([...selectedIds, ...doGrupo])];
        } else if (!selectedIds.includes(el.id)) {
            atual = doGrupo;
        } else if (atual.length > doGrupo.length) {
            interacao.soEle = doGrupo;
        }
        if (atual !== selectedIds) setSelectedIds(atual);

        const iniciais = {};
        elements.forEach(item => {
            if (atual.includes(item.id) && !item.locked) iniciais[item.id] = { x: item.x, y: item.y, width: item.width, height: item.height };
        });
        const ids = Object.keys(iniciais);
        const caixa = caixaDoGrupo(Object.values(iniciais));
        if (!caixa) return;
        const linhas = linhasPara(ids, elements);
        const estado = { x0: e.clientX, y0: e.clientY, moveu: false, quadro: null, ultimo: null };
        dragRef.current = estado;

        const aplicar = (ev) => {
            estado.quadro = null;
            let dx = (ev.clientX - estado.x0) / zoom;
            let dy = (ev.clientY - estado.y0) / zoom;
            const eixos = { x: true, y: true };
            if (ev.shiftKey) {
                if (Math.abs(dx) >= Math.abs(dy)) { dy = 0; eixos.y = false; } else { dx = 0; eixos.x = false; }
            }
            let nova = dentroDoPapel({ ...caixa, x: caixa.x + dx, y: caixa.y + dy }, canvasWidth, canvasHeight);
            let guias = { vertical: null, horizontal: null };
            if (!ev.altKey && (encaixeAtivo || snapToGrid)) {
                const r = encaixarCaixa(nova, encaixeAtivo ? linhas : { v: [], h: [] }, tolerancia, { grade: snapToGrid ? gridSize : 0, eixos });
                nova = dentroDoPapel({ ...nova, x: r.x, y: r.y }, canvasWidth, canvasHeight);
                guias = { vertical: r.guiaV, horizontal: r.guiaH };
            }
            const ddx = arred(nova.x - caixa.x);
            const ddy = arred(nova.y - caixa.y);
            if (estado.ultimo && estado.ultimo[0] === ddx && estado.ultimo[1] === ddy) return;
            estado.ultimo = [ddx, ddy];
            setSmartGuides(guias);
            setElements(prev => prev.map(item => (iniciais[item.id]
                ? { ...item, x: arred(iniciais[item.id].x + ddx), y: arred(iniciais[item.id].y + ddy) }
                : item)));
        };

        const onMove = (ev) => {
            if (!estado.moveu) {
                if (Math.hypot(ev.clientX - estado.x0, ev.clientY - estado.y0) < LIMIAR_ARRASTE_TELA) return;
                estado.moveu = true;
            }
            // Um passo por quadro de tela: arraste fluido mesmo com muitos elementos
            estado.evento = ev;
            if (!estado.quadro) estado.quadro = requestAnimationFrame(() => aplicar(estado.evento));
        };

        const onUp = () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
            if (estado.quadro) { cancelAnimationFrame(estado.quadro); aplicar(estado.evento); }
            dragRef.current = null;
            setSmartGuides({ vertical: null, horizontal: null });
            if (!estado.moveu) {
                if (interacao.desmarcar) setSelectedIds(prev => prev.filter(id => !interacao.desmarcar.includes(id)));
                else if (interacao.soEle) setSelectedIds(interacao.soEle);
                return;
            }
            setFimArraste(v => v + 1); // grava no histórico
        };

        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
    };

    // Redimensionar: guias aparecem enquanto puxa; ao soltar, a borda puxada encaixa na guia ou na grade
    const redimensionarAoVivo = (el, dir, ref, pos) => {
        if (!encaixeAtivo) return;
        const caixa = { x: pos.x, y: pos.y, width: parseFloat(ref.style.width), height: parseFloat(ref.style.height) };
        const r = encaixarBordas(caixa, dir, linhasPara([el.id], elementsRef.current), tolerancia, { proporcao: el.lockAspectRatio ? el.height / el.width : null });
        setSmartGuides({ vertical: r.guiaV, horizontal: r.guiaH });
    };

    const terminarRedimensionar = (el, dir, ref, pos, ev) => {
        setSmartGuides({ vertical: null, horizontal: null });
        let caixa = { x: pos.x, y: pos.y, width: parseFloat(ref.style.width), height: parseFloat(ref.style.height) };
        if (!ev?.altKey && (encaixeAtivo || snapToGrid)) {
            const r = encaixarBordas(caixa, dir, encaixeAtivo ? linhasPara([el.id], elementsRef.current) : { v: [], h: [] }, tolerancia, {
                grade: snapToGrid ? gridSize : 0,
                proporcao: el.lockAspectRatio ? el.height / el.width : null
            });
            caixa = { x: r.x, y: r.y, width: r.width, height: r.height };
        }
        updateElement(el.id, { x: arred(caixa.x), y: arred(caixa.y), width: arred(caixa.width), height: arred(caixa.height) });
    };

    const handleGrupoResizeStart = () => {
        grupoResizeRef.current = { caixa: caixaSelecao, itens: Object.fromEntries(moveis.map(el => [el.id, { ...el }])) };
    };

    const aplicarEscalaGrupo = (ref, pos, final) => {
        const snap = grupoResizeRef.current;
        if (!snap?.caixa) return;
        const nova = { x: pos.x, y: pos.y, width: parseFloat(ref.style.width), height: parseFloat(ref.style.height) };
        setElements(prev => prev.map(el => {
            const orig = snap.itens[el.id];
            if (!orig) return el;
            const novo = { ...el, ...escalarItem(orig, snap.caixa, nova) };
            return final ? arredondarItem(novo) : novo;
        }));
        if (final) grupoResizeRef.current = null;
    };

    const handleSave = async () => {
        if (!eventoId) {
            enqueueSnackbar('Selecione primeiro um evento ativo no menu superior.', { variant: 'warning' });
            return;
        }
        try {
            setSaving(true);
            await api.post('/config/etiquetas', { evento_id: eventoId, papel_config: config, elementos: elements });
            limparCacheEtiqueta(eventoId);
            enqueueSnackbar('Layout profissional salvo com sucesso!', { variant: 'success' });
        } catch (error) {
            enqueueSnackbar('Falha ao salvar layout: ' + (error.response?.data?.details || ''), { variant: 'error' });
        } finally {
            setSaving(false);
        }
    };

    const handleImprimirTeste = () => {
        imprimirHtml(montarHtmlEtiqueta({ papel_config: config, elementos: elements }, DADOS_EXEMPLO));
    };

    const aplicarModelo = (modelo) => {
        setConfig(prev => ({ ...prev, ...modelo.papel_config }));
        setElements(normalizarCamadas(modelo.elementos));
        setSelectedIds([]);
        setModalModelosAberto(false);
        enqueueSnackbar(`Modelo "${modelo.nome}" aplicado. Ctrl+Z volta ao layout anterior.`, { variant: 'success' });
    };

    const handleSalvarComoModelo = () => {
        if (!nomeNovoModelo.trim()) {
            enqueueSnackbar('Informe um nome para o modelo.', { variant: 'warning' });
            return;
        }
        salvarModeloPersonalizado(nomeNovoModelo, descNovoModelo, config, elements);
        setModelosCustomizados(lerModelosSalvos());
        setNomeNovoModelo('');
        setDescNovoModelo('');
        setModalSalvarModeloAberto(false);
        enqueueSnackbar('Modelo salvo na sua galeria personalizada!', { variant: 'success' });
    };

    const handleExcluirModeloCustom = (id, e) => {
        e.stopPropagation();
        const atualizados = excluirModeloPersonalizado(id);
        setModelosCustomizados(atualizados);
        enqueueSnackbar('Modelo personalizado removido.', { variant: 'info' });
    };

    // Posição e tamanho em mm reais (o layout continua em px do editor por baixo)
    const gravarMedida = (el, campo, mm) => {
        const px = mmParaPx(mm);
        const extra = {};
        if (el.lockAspectRatio && campo === 'width' && el.width) extra.height = arred(px * (el.height / el.width));
        if (el.lockAspectRatio && campo === 'height' && el.height) extra.width = arred(px * (el.width / el.height));
        updateElement(el.id, { [campo]: Math.max(campo === 'x' || campo === 'y' ? 0 : mmParaPx(0.5), px), ...extra });
    };
    // Funções (não componentes): o CampoNumero devolvido é estável e não perde o foco ao digitar
    const campoMm = ({ rotulo, campo, el }) => (
        <CampoNumero rotulo={rotulo} unidade="mm" valor={pxParaMm(el[campo])} passo={0.1} min={campo === 'x' || campo === 'y' ? 0 : 0.5} onCommit={(mm) => gravarMedida(el, campo, mm)} />
    );
    // Espessuras e cantos em mm (guardados em px do editor)
    const campoEspessura = ({ rotulo, el, campo, padrao = 0, passo = 0.1 }) => (
        <CampoNumero rotulo={rotulo} unidade="mm" valor={pxParaMm(el[campo] ?? padrao)} passo={passo} min={0} onCommit={(mm) => updateElement(el.id, { [campo]: mmParaPx(mm) })} />
    );

    const Paleta = ({ onEscolher }) => (
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {CORES_PALETA.map(c => (
                <Box
                    key={c.hex}
                    title={c.label}
                    onClick={() => onEscolher(c.hex)}
                    sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: c.hex, cursor: 'pointer', border: '1px solid rgba(255,255,255,0.3)', '&:hover': { transform: 'scale(1.15)' } }}
                />
            ))}
        </Stack>
    );

    const BlocoAlinhamentoPrancheta = () => (
        <Box>
            <Secao sx={{ mb: 1 }}>Alinhar na prancheta</Secao>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                <BotaoFerramenta titulo="Encostar à esquerda" onClick={() => alinharNaPrancheta('esquerda')}><AlignLeftIcon fontSize="small" /></BotaoFerramenta>
                <BotaoFerramenta titulo="Centralizar na horizontal" onClick={() => alinharNaPrancheta('centro-x')}><AlignCenterHIcon fontSize="small" /></BotaoFerramenta>
                <BotaoFerramenta titulo="Encostar à direita" onClick={() => alinharNaPrancheta('direita')}><AlignRightIcon fontSize="small" /></BotaoFerramenta>
                <BotaoFerramenta titulo="Encostar no topo" onClick={() => alinharNaPrancheta('topo')}><AlignTopIcon fontSize="small" /></BotaoFerramenta>
                <BotaoFerramenta titulo="Centralizar na vertical" onClick={() => alinharNaPrancheta('centro-y')}><AlignCenterVIcon fontSize="small" /></BotaoFerramenta>
                <BotaoFerramenta titulo="Encostar na base" onClick={() => alinharNaPrancheta('base')}><AlignBottomIcon fontSize="small" /></BotaoFerramenta>
                <BotaoFerramenta titulo="Centro total" onClick={() => alinharNaPrancheta('centro-total')} ativo><CenterIcon fontSize="small" /></BotaoFerramenta>
            </Stack>
        </Box>
    );

    const BlocoCamada = () => (
        <Box>
            <Secao sx={{ mb: 1 }}>Ordem da camada</Secao>
            <Grid container spacing={1}>
                {[
                    ['frente', 'Trazer para frente', FrenteIcon],
                    ['avancar', 'Avançar uma', AvancarIcon],
                    ['recuar', 'Recuar uma', RecuarIcon],
                    ['tras', 'Enviar para trás', TrasIcon]
                ].map(([acao, rotulo, Icone]) => (
                    <Grid item xs={6} key={acao}>
                        <Button
                            fullWidth size="small" variant="outlined" startIcon={<Icone fontSize="small" />}
                            onClick={() => reordenar(acao)}
                            sx={{ ...botaoSecundario, minHeight: 34, fontSize: '0.75rem', textTransform: 'none', justifyContent: 'flex-start' }}
                        >
                            {rotulo}
                        </Button>
                    </Grid>
                ))}
            </Grid>
        </Box>
    );

    const SwitchLinha = ({ checked, onChange, rotulo, ajuda, cor }) => (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Box>
                <Typography sx={{ fontSize: '0.8125rem', color: cor || cores.texto, fontWeight: 600, lineHeight: 1.3 }}>{rotulo}</Typography>
                {ajuda && <Typography sx={{ fontSize: '0.75rem', color: cores.textoSecundario, lineHeight: 1.3 }}>{ajuda}</Typography>}
            </Box>
            <Switch size="small" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        </Box>
    );

    // Render do Painel Direito
    const renderPropriedades = () => {
        if (selecionados.length > 1) {
            return (
                <Stack spacing={2.25}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Chip size="small" label={`${selecionados.length} itens selecionados`} sx={{ bgcolor: 'rgba(0, 255, 136, 0.15)', color: cores.sucesso, fontWeight: 700, fontSize: '0.75rem' }} />
                        <Button size="small" onClick={() => setSelectedIds([])} sx={{ fontSize: '0.75rem', color: cores.textoSecundario, textTransform: 'none' }}>Desmarcar</Button>
                    </Box>

                    <Stack direction="row" spacing={1}>
                        {temGrupoNaSelecao ? (
                            <Button fullWidth size="small" variant="outlined" startIcon={<DesagruparIcon />} onClick={desagrupar} sx={{ ...botaoSecundario, minHeight: 36, fontSize: '0.75rem', textTransform: 'none' }}>
                                Desagrupar
                            </Button>
                        ) : (
                            <Button fullWidth size="small" variant="outlined" startIcon={<AgruparIcon />} onClick={agrupar} sx={{ ...botaoSecundario, minHeight: 36, fontSize: '0.75rem', textTransform: 'none', color: cores.sucesso, borderColor: 'rgba(0,255,136,0.4)' }}>
                                Agrupar
                            </Button>
                        )}
                        <Button fullWidth size="small" variant="outlined" startIcon={<DuplicateIcon />} onClick={duplicarSelecionados} sx={{ ...botaoSecundario, minHeight: 36, fontSize: '0.75rem', textTransform: 'none' }}>
                            Duplicar
                        </Button>
                    </Stack>

                    <Box>
                        <Secao sx={{ mb: 1 }}>Escala do conjunto</Secao>
                        <SwitchLinha
                            checked={escalaProporcional}
                            onChange={setEscalaProporcional}
                            rotulo={escalaProporcional ? 'Proporcional' : 'Livre (esticar)'}
                            ajuda="Puxe as alças verdes ao redor da seleção"
                        />
                        <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                            <Button fullWidth size="small" variant="outlined" startIcon={<DiminuirIcon fontSize="small" />} onClick={() => escalarSelecao(0.9)} sx={{ ...botaoSecundario, minHeight: 34, fontSize: '0.75rem' }}>−10%</Button>
                            <Button fullWidth size="small" variant="outlined" startIcon={<AumentarIcon fontSize="small" />} onClick={() => escalarSelecao(1.1)} sx={{ ...botaoSecundario, minHeight: 34, fontSize: '0.75rem' }}>+10%</Button>
                        </Stack>
                    </Box>

                    <Box>
                        <Secao sx={{ mb: 1 }}>Alinhar entre si</Secao>
                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                            <BotaoFerramenta titulo="Alinhar pelas esquerdas" onClick={() => alinharEntre('esquerda')}><AlignLeftIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Alinhar pelos centros (horizontal)" onClick={() => alinharEntre('centro-h')}><AlignCenterHIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Alinhar pelas direitas" onClick={() => alinharEntre('direita')}><AlignRightIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Alinhar pelos topos" onClick={() => alinharEntre('topo')}><AlignVTopIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Alinhar pelos meios (vertical)" onClick={() => alinharEntre('meio')}><AlignCenterVIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Alinhar pelas bases" onClick={() => alinharEntre('base')}><AlignVBottomIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Distribuir na horizontal (3+ itens)" onClick={() => alinharEntre('distribuir-h')} disabled={moveis.length < 3}><DistribuirHIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Distribuir na vertical (3+ itens)" onClick={() => alinharEntre('distribuir-v')} disabled={moveis.length < 3}><DistribuirVIcon fontSize="small" /></BotaoFerramenta>
                        </Stack>
                    </Box>

                    <BlocoAlinhamentoPrancheta />
                    <BlocoCamada />

                    <Button fullWidth variant="outlined" startIcon={<DeleteIcon />} onClick={excluirSelecionados} sx={{ minHeight: 38, fontSize: '0.8125rem', textTransform: 'none', color: cores.erro, borderColor: 'rgba(255, 51, 102, 0.35)' }}>
                        Excluir selecionados
                    </Button>
                </Stack>
            );
        }

        if (selectedElement) {
            const el = selectedElement;
            return (
                <Stack spacing={2.25}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip size="small" label={TIPO_ROTULO[el.type] || el.type} sx={{ bgcolor: tom(cores.primaria, 0.15), color: cores.primaria, fontWeight: 700, fontSize: '0.75rem' }} />
                        {el.groupId && <Chip size="small" icon={<AgruparIcon sx={{ fontSize: 14 }} />} label="Em grupo" sx={{ bgcolor: 'rgba(0,255,136,0.12)', color: cores.sucesso, fontSize: '0.75rem' }} />}
                        <Box sx={{ flex: 1 }} />
                        <BotaoFerramenta titulo="Duplicar (Ctrl+D)" onClick={duplicarSelecionados}><DuplicateIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Excluir (Delete)" onClick={excluirSelecionados} cor={cores.erro}><DeleteIcon fontSize="small" /></BotaoFerramenta>
                    </Box>

                    <TextField
                        label="Nome da camada"
                        size="small"
                        fullWidth
                        value={el.nome || ''}
                        placeholder={nomeDoElemento({ ...el, nome: '' })}
                        onChange={e => updateElement(el.id, { nome: e.target.value })}
                    />

                    <Box>
                        <Secao sx={{ mb: 1 }}>Posição e tamanho (mm)</Secao>
                        <Grid container spacing={1}>
                            <Grid item xs={6}>{campoMm({ rotulo: 'X', campo: 'x', el })}</Grid>
                            <Grid item xs={6}>{campoMm({ rotulo: 'Y', campo: 'y', el })}</Grid>
                            <Grid item xs={6}>{campoMm({ rotulo: 'Largura', campo: 'width', el })}</Grid>
                            <Grid item xs={6}>{campoMm({ rotulo: 'Altura', campo: 'height', el })}</Grid>
                        </Grid>
                    </Box>

                    <Box>
                        <Secao sx={{ mb: 1 }}>Girar e transparência</Secao>
                        <Stack direction="row" spacing={1} alignItems="center">
                            <BotaoFerramenta titulo="Girar 90° para a esquerda" onClick={() => girarSelecionados(-1)} disabled={el.locked}><GirarEsquerdaIcon fontSize="small" /></BotaoFerramenta>
                            <BotaoFerramenta titulo="Girar 90° para a direita" onClick={() => girarSelecionados(1)} disabled={el.locked}><GirarDireitaIcon fontSize="small" /></BotaoFerramenta>
                            <Typography sx={{ fontSize: '0.8125rem', color: cores.textoSecundario, minWidth: 34 }}>{Number(el.rotacao) || 0}°</Typography>
                            <Box sx={{ flex: 1 }} />
                            <Box sx={{ width: 120 }}>
                                <CampoNumero rotulo="Opacidade" unidade="%" valor={Math.round((el.opacity ?? 1) * 100)} passo={5} min={5} max={100} onCommit={(v) => updateElement(el.id, { opacity: v / 100 })} />
                            </Box>
                        </Stack>
                    </Box>

                    <Stack spacing={1.25} sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'rgba(0,0,0,0.25)', border: `1px solid ${cores.borda}` }}>
                        <SwitchLinha
                            checked={Boolean(el.lockAspectRatio)}
                            onChange={v => updateElement(el.id, { lockAspectRatio: v })}
                            rotulo="Manter proporção"
                            ajuda={el.lockAspectRatio ? 'Cantos mantêm o formato real' : 'Esticar livre para cima ou para o lado'}
                        />
                        <SwitchLinha
                            checked={Boolean(el.locked)}
                            onChange={v => updateElement(el.id, { locked: v })}
                            rotulo="Travar posição"
                            ajuda="Não move nem redimensiona por engano"
                        />
                        <SwitchLinha
                            checked={Boolean(el.apenasReferencia)}
                            onChange={v => updateElement(el.id, { apenasReferencia: v, ...(v && (el.opacity == null || el.opacity === 1) ? { opacity: 0.5 } : {}), ...(!v ? { opacity: 1 } : {}) })}
                            rotulo="Só referência (não imprime)"
                            ajuda="Aparece na tela como guia, fica fora da impressão"
                            cor={el.apenasReferencia ? '#FF5FA2' : undefined}
                        />
                    </Stack>

                    {/* Propriedades Específicas */}
                    {(el.type === 'shape' || el.type === 'circle') && (
                        <Stack spacing={1.25} sx={{ p: 1.25, borderRadius: '8px', bgcolor: 'rgba(0,0,0,0.25)', border: `1px solid ${cores.borda}` }} useFlexGap>
                            <Secao>Estilo do Elemento / Contorno</Secao>
                            <FormControl fullWidth size="small">
                                <InputLabel id="forma-label">Forma</InputLabel>
                                <Select labelId="forma-label" label="Forma" value={el.forma || (el.type === 'circle' ? 'elipse' : 'retangulo')} onChange={e => updateElement(el.id, { forma: e.target.value })}>
                                    {Object.entries(FORMAS).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
                                </Select>
                            </FormControl>

                            <SwitchLinha
                                checked={Boolean(el.semPreenchimento)}
                                onChange={v => updateElement(el.id, { semPreenchimento: v })}
                                rotulo="Sem preenchimento (Só contorno)"
                                ajuda="Fundo vazado/transparente com apenas a borda visível"
                            />

                            {!el.semPreenchimento && (
                                <>
                                    <TextField label="Cor do Fundo" type="color" fullWidth size="small" value={el.backgroundColor || '#00D4FF'} onChange={e => updateElement(el.id, { backgroundColor: e.target.value })} />
                                    <Paleta onEscolher={hex => updateElement(el.id, { backgroundColor: hex })} />
                                </>
                            )}

                            <Divider sx={{ borderColor: cores.borda }} />
                            <Secao>Borda / Contorno</Secao>
                            <Grid container spacing={1}>
                                <Grid item xs={6}>
                                    {campoEspessura({ rotulo: 'Espessura', el, campo: 'borderWidth', padrao: el.semPreenchimento ? 2 : 0 })}
                                </Grid>
                                <Grid item xs={6}>
                                    <TextField label="Cor da borda" type="color" fullWidth size="small" value={el.borderColor || '#000000'} onChange={e => updateElement(el.id, { borderColor: e.target.value })} />
                                </Grid>
                                <Grid item xs={6}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="traco-forma">Traço</InputLabel>
                                        <Select labelId="traco-forma" label="Traço" value={el.strokeStyle || 'solid'} onChange={e => updateElement(el.id, { strokeStyle: e.target.value })}>
                                            <MenuItem value="solid">Contínuo</MenuItem>
                                            <MenuItem value="dashed">Tracejado</MenuItem>
                                            <MenuItem value="dotted">Pontilhado</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                {(el.forma || 'retangulo') === 'retangulo' && el.type !== 'circle' && (
                                    <Grid item xs={6}>{campoEspessura({ rotulo: 'Cantos', el, campo: 'borderRadius', passo: 0.5 })}</Grid>
                                )}
                            </Grid>
                            <Paleta onEscolher={hex => updateElement(el.id, { borderColor: hex })} />
                        </Stack>
                    )}

                    {el.type === 'text' && (
                        <Stack spacing={1.5} useFlexGap>
                            <Secao>Conteúdo do texto</Secao>
                            <TextField
                                label="Texto ou campo"
                                fullWidth
                                size="small"
                                multiline
                                minRows={1}
                                maxRows={4}
                                value={el.content}
                                onChange={e => updateElement(el.id, { content: e.target.value })}
                                helperText="Enter quebra a linha. Campos entre chaves trocam pelo dado da pessoa."
                            />

                            <Secao>Campos do participante</Secao>
                            <Typography sx={{ fontSize: '0.75rem', color: cores.textoSecundario, mt: -1 }}>Clique troca o texto; Ctrl + clique acrescenta ao que já está.</Typography>
                            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                                {CAMPOS_TEXTO.map(item => (
                                    <Chip
                                        key={item.tag}
                                        label={item.label}
                                        size="small"
                                        onClick={(e) => updateElement(el.id, { content: (e.ctrlKey || e.metaKey) && el.content ? `${el.content} ${item.tag}` : item.tag })}
                                        sx={{ fontSize: '0.75rem', bgcolor: tom(cores.primaria, 0.08), color: cores.primaria, cursor: 'pointer', border: `1px solid ${tom(cores.primaria, 0.25)}` }}
                                    />
                                ))}
                            </Stack>

                            <Secao>Letra</Secao>
                            <FormControl fullWidth size="small">
                                <InputLabel id="fonte-label">Fonte</InputLabel>
                                <Select labelId="fonte-label" label="Fonte" value={el.fontFamily || 'arial'} onChange={e => updateElement(el.id, { fontFamily: e.target.value })}>
                                    {FONTES.map(f => <MenuItem key={f.valor} value={f.valor}>{f.rotulo}</MenuItem>)}
                                </Select>
                            </FormControl>
                            <Grid container spacing={1}>
                                <Grid item xs={6}>
                                    <CampoNumero rotulo="Tamanho" unidade="pt" valor={pxParaPt(el.fontSize || 14)} passo={0.5} min={3} max={200} onCommit={(pt) => updateElement(el.id, { fontSize: ptParaPx(pt) })} />
                                </Grid>
                                <Grid item xs={6}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="weight-label">Peso</InputLabel>
                                        <Select labelId="weight-label" label="Peso" value={pesoNumerico(el.fontWeight)} onChange={e => updateElement(el.id, { fontWeight: e.target.value === 700 ? 'bold' : (e.target.value === 400 ? 'normal' : e.target.value) })}>
                                            <MenuItem value={400}>Normal</MenuItem>
                                            <MenuItem value={500}>Médio</MenuItem>
                                            <MenuItem value={600}>Seminegrito</MenuItem>
                                            <MenuItem value={700}>Negrito</MenuItem>
                                            <MenuItem value={800}>Extranegrito</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={6}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="align-label">Horizontal</InputLabel>
                                        <Select labelId="align-label" label="Horizontal" value={el.textAlign || 'left'} onChange={e => updateElement(el.id, { textAlign: e.target.value })}>
                                            <MenuItem value="left">Esquerda</MenuItem>
                                            <MenuItem value="center">Centro</MenuItem>
                                            <MenuItem value="right">Direita</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid item xs={6}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="valign-label">Vertical</InputLabel>
                                        <Select labelId="valign-label" label="Vertical" value={el.verticalAlign || 'top'} onChange={e => updateElement(el.id, { verticalAlign: e.target.value })}>
                                            <MenuItem value="top">Topo</MenuItem>
                                            <MenuItem value="middle">Meio</MenuItem>
                                            <MenuItem value="bottom">Base</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                            </Grid>
                            <Stack direction="row" spacing={0.75}>
                                {[
                                    ['Maiúsculas', el.textTransform === 'uppercase', () => updateElement(el.id, { textTransform: el.textTransform === 'uppercase' ? 'none' : 'uppercase' })],
                                    ['Itálico', Boolean(el.italic), () => updateElement(el.id, { italic: !el.italic })],
                                    ['Sublinhado', Boolean(el.sublinhado), () => updateElement(el.id, { sublinhado: !el.sublinhado })]
                                ].map(([rotulo, ativo, acao]) => (
                                    <Chip key={rotulo} label={rotulo} size="small" onClick={acao} variant={ativo ? 'filled' : 'outlined'}
                                        sx={{ fontSize: '0.75rem', ...(ativo ? { bgcolor: tom(cores.primaria, 0.18), color: cores.primaria } : {}) }} />
                                ))}
                            </Stack>
                            <TextField label="Cor da letra" type="color" fullWidth size="small" value={el.color || '#000000'} onChange={e => updateElement(el.id, { color: e.target.value })} />
                            <Paleta onEscolher={hex => updateElement(el.id, { color: hex })} />

                            <Secao>Espaçamento</Secao>
                            <Grid container spacing={1}>
                                <Grid item xs={4}>
                                    <CampoNumero rotulo="Entrelinha" unidade="×" valor={Number(el.lineHeight) || 1.15} passo={0.05} min={0.6} max={3} onCommit={(v) => updateElement(el.id, { lineHeight: v })} />
                                </Grid>
                                <Grid item xs={4}>
                                    <CampoNumero rotulo="Entre letras" unidade="mm" valor={pxParaMm(el.letterSpacing || 0)} passo={0.1} min={-1} max={10} onCommit={(mm) => updateElement(el.id, { letterSpacing: mmParaPx(mm) })} />
                                </Grid>
                                <Grid item xs={4}>{campoEspessura({ rotulo: 'Recuo', el, campo: 'padding', passo: 0.5 })}</Grid>
                            </Grid>
                            <SwitchLinha
                                checked={Boolean(el.autoAjuste)}
                                onChange={v => updateElement(el.id, { autoAjuste: v })}
                                rotulo="Reduzir para caber"
                                ajuda="Nome comprido diminui a letra até caber na caixa (uma linha)"
                            />

                            <Secao>Fundo e borda do texto</Secao>
                            <SwitchLinha
                                checked={Boolean(el.backgroundColor) && el.backgroundColor !== 'transparent'}
                                onChange={v => updateElement(el.id, { backgroundColor: v ? '#000000' : 'transparent', ...(v && (!el.color || el.color === '#000000') ? { color: '#FFFFFF' } : {}) })}
                                rotulo="Fundo colorido"
                                ajuda="Tarja atrás do texto (ex.: função em branco sobre faixa)"
                            />
                            {Boolean(el.backgroundColor) && el.backgroundColor !== 'transparent' && (
                                <>
                                    <TextField label="Cor do fundo" type="color" fullWidth size="small" value={el.backgroundColor} onChange={e => updateElement(el.id, { backgroundColor: e.target.value })} />
                                    <Paleta onEscolher={hex => updateElement(el.id, { backgroundColor: hex })} />
                                </>
                            )}
                            <Grid container spacing={1}>
                                <Grid item xs={4}>{campoEspessura({ rotulo: 'Borda', el, campo: 'borderWidth' })}</Grid>
                                <Grid item xs={4}>
                                    <TextField label="Cor" type="color" fullWidth size="small" value={el.borderColor || '#000000'} onChange={e => updateElement(el.id, { borderColor: e.target.value })} />
                                </Grid>
                                <Grid item xs={4}>{campoEspessura({ rotulo: 'Cantos', el, campo: 'borderRadius', passo: 0.5 })}</Grid>
                            </Grid>
                        </Stack>
                    )}

                    {el.type === 'line' && (
                        <Stack spacing={1.25} useFlexGap>
                            <Secao>Linha</Secao>
                            <Grid container spacing={1}>
                                <Grid item xs={6}>{campoEspessura({ rotulo: 'Espessura', el, campo: 'borderWidth', padrao: 2 })}</Grid>
                                <Grid item xs={6}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="traco-linha">Traço</InputLabel>
                                        <Select labelId="traco-linha" label="Traço" value={el.strokeStyle || 'solid'} onChange={e => updateElement(el.id, { strokeStyle: e.target.value })}>
                                            <MenuItem value="solid">Contínuo</MenuItem>
                                            <MenuItem value="dashed">Tracejado</MenuItem>
                                            <MenuItem value="dotted">Pontilhado</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                            </Grid>
                            <TextField label="Cor da linha" type="color" fullWidth size="small" value={el.borderColor || '#000000'} onChange={e => updateElement(el.id, { borderColor: e.target.value })} />
                            <Paleta onEscolher={hex => updateElement(el.id, { borderColor: hex })} />
                            <Typography sx={{ fontSize: '0.75rem', color: cores.textoSecundario }}>Mais alta que larga vira linha vertical. Gire 90° para trocar.</Typography>
                        </Stack>
                    )}

                    {el.type === 'image' && el.papel !== 'arte' && (
                        <Stack spacing={1.25} useFlexGap>
                            <Secao>Imagem</Secao>
                            <FormControl fullWidth size="small">
                                <InputLabel id="encaixe-img">Encaixe na caixa</InputLabel>
                                <Select labelId="encaixe-img" label="Encaixe na caixa" value={el.objectFit || 'contain'} onChange={e => updateElement(el.id, { objectFit: e.target.value })}>
                                    <MenuItem value="contain">Inteira (sem cortar)</MenuItem>
                                    <MenuItem value="cover">Preencher (corta as sobras)</MenuItem>
                                    <MenuItem value="fill">Esticar</MenuItem>
                                </Select>
                            </FormControl>
                            {campoEspessura({ rotulo: 'Cantos', el, campo: 'borderRadius', passo: 0.5 })}
                        </Stack>
                    )}

                    {el.type === 'foto' && (
                        <Stack spacing={1.25} useFlexGap>
                            <Secao>Formato da Foto</Secao>
                            <SwitchLinha
                                checked={Boolean(el.circular)}
                                onChange={v => updateElement(el.id, { circular: v })}
                                rotulo="Foto Circular / Redonda"
                                ajuda="Aplica máscara de corte redonda perfeita"
                            />
                            {!el.circular && campoEspessura({ rotulo: 'Cantos arredondados', el, campo: 'borderRadius', passo: 0.5 })}
                            <Grid container spacing={1}>
                                <Grid item xs={6}>{campoEspessura({ rotulo: 'Borda', el, campo: 'borderWidth', padrao: 1 })}</Grid>
                                <Grid item xs={6}>
                                    <TextField label="Cor da borda" type="color" fullWidth size="small" value={el.borderColor || '#000000'} onChange={e => updateElement(el.id, { borderColor: e.target.value })} />
                                </Grid>
                            </Grid>
                            <FormControl fullWidth size="small">
                                <InputLabel id="encaixe-foto">Enquadramento</InputLabel>
                                <Select labelId="encaixe-foto" label="Enquadramento" value={el.objectFit || 'cover'} onChange={e => updateElement(el.id, { objectFit: e.target.value })}>
                                    <MenuItem value="cover">Preencher (corta as sobras)</MenuItem>
                                    <MenuItem value="contain">Foto inteira</MenuItem>
                                </Select>
                            </FormControl>
                        </Stack>
                    )}

                    {el.type === 'qrcode' && (
                        <Stack spacing={1.25}>
                            <TextField label="Conteúdo do QR Code" fullWidth size="small" value={el.content} onChange={e => updateElement(el.id, { content: e.target.value })} helperText="{qr_code} é o código de acesso da pessoa (o que a portaria lê)" />
                            <TextField label="Cor" type="color" fullWidth size="small" value={el.color || '#000000'} onChange={e => updateElement(el.id, { color: e.target.value })} />
                            <Typography sx={{ fontSize: '0.75rem', color: cores.textoSecundario }}>Para ler bem: no mínimo 15 × 15 mm e cor escura sobre fundo claro.</Typography>
                        </Stack>
                    )}

                    {el.type === 'barcode' && (
                        <Stack spacing={1}>
                            <TextField label="Conteúdo do código de barras" fullWidth size="small" value={el.content} onChange={e => updateElement(el.id, { content: e.target.value })} helperText="Tags: {pulseira}, {cpf} ou número" />
                            <SwitchLinha checked={el.exibirTexto !== false} onChange={v => updateElement(el.id, { exibirTexto: v })} rotulo="Número legível abaixo das barras" />
                            <TextField label="Cor" type="color" fullWidth size="small" value={el.color || '#000000'} onChange={e => updateElement(el.id, { color: e.target.value })} />
                            <Typography sx={{ fontSize: '0.75rem', color: cores.textoSecundario }}>Para ler bem: no mínimo 35 mm de largura e barras pretas.</Typography>
                        </Stack>
                    )}

                    {el.type === 'icone' && (
                        <Stack spacing={1.25}>
                            <Secao>Escolher Ícone</Secao>
                            <FormControl fullWidth size="small">
                                <InputLabel id="icone-label">Ícone</InputLabel>
                                <Select labelId="icone-label" label="Ícone" value={el.icone || 'estrela'} onChange={e => updateElement(el.id, { icone: e.target.value })}>
                                    {Object.entries(ICONES).map(([k, v]) => <MenuItem key={k} value={k}>{v.rotulo}</MenuItem>)}
                                </Select>
                            </FormControl>
                            <TextField label="Cor do Ícone" type="color" fullWidth size="small" value={el.color || '#000000'} onChange={e => updateElement(el.id, { color: e.target.value })} />
                            <Paleta onEscolher={hex => updateElement(el.id, { color: hex })} />
                        </Stack>
                    )}

                    <BlocoAlinhamentoPrancheta />
                    <BlocoCamada />
                </Stack>
            );
        }

        return (
            <Stack spacing={2}>
                <Box sx={{ textAlign: 'center', py: 2 }}>
                    <TuneIcon sx={{ fontSize: 36, color: 'rgba(255,255,255,0.2)', mb: 1 }} />
                    <Typography sx={{ fontSize: '0.875rem', color: cores.textoSecundario }}>
                        Selecione um elemento para editar ou use os botões da barra superior.
                    </Typography>
                </Box>
                <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: tom(cores.primaria, 0.05), border: '1px dashed rgba(0, 212, 255, 0.25)' }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                        <KeyboardIcon sx={{ fontSize: 18, color: cores.primaria }} />
                        <Secao>Atalhos Profissionais</Secao>
                    </Stack>
                    {[
                        ['Arrastar no vazio', 'seleção em área'],
                        ['Shift + arrastar', 'só na horizontal ou vertical'],
                        ['Alt + arrastar', 'sem encaixe (livre)'],
                        ['Setas', 'move 0,1 mm'],
                        ['Shift + setas', 'move 1 mm'],
                        ['Ctrl + Z / Ctrl + Y', 'desfazer / refazer'],
                        ['Ctrl + C / V / X', 'copiar / colar / recortar'],
                        ['Ctrl + D', 'duplicar'],
                        ['Ctrl + G', 'agrupar (Shift: desagrupar)'],
                        ['Delete', 'excluir selecionados'],
                        ['Ctrl + roda do mouse', 'zoom']
                    ].map(([tecla, acao]) => (
                        <Box key={tecla} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, py: 0.35 }}>
                            <Typography sx={{ fontSize: '0.75rem', color: cores.texto, fontWeight: 600 }}>{tecla}</Typography>
                            <Typography sx={{ fontSize: '0.75rem', color: cores.textoSecundario, textAlign: 'right' }}>{acao}</Typography>
                        </Box>
                    ))}
                </Box>
            </Stack>
        );
    };

    const corGrade = (alfa) => {
        const n = parseInt(gridColor.replace('#', ''), 16);
        return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.min(1, alfa)})`;
    };
    // Linha forte a cada 10 mm (ou 2 passos, em grades de 5 mm ou mais)
    const passoMaior = gridMm >= 5 ? gridSize * 2 : mmParaPx(10);
    const alturaPainel = { lg: 'calc(100vh - 230px)' };
    const isMulti = selecionados.length > 1;

    const dadosVisualizacao = useMemo(() => enriquecerDados(DADOS_EXEMPLO), []);

    return (
        <Box sx={{ p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1600, mx: 'auto', width: '100%' }}>
            <PageHeader
                title="Etiquetas e crachás"
                subtitle="Medidas reais em milímetros e pontos. O que aparece aqui é o que sai na impressora."
                breadcrumbs={[{ text: 'Configurações' }, { text: 'Credenciais físicas' }, { text: 'Etiquetas e crachás' }]}
                action={
                    <Stack
                        direction="row"
                        spacing={1}
                        flexWrap="wrap"
                        useFlexGap
                        sx={{
                            width: { xs: '100%', sm: 'auto' },
                            '& > *': {
                                flex: { xs: '1 1 calc(50% - 8px)', sm: 'initial' },
                                minHeight: { xs: 36, sm: 40 },
                                fontSize: { xs: '0.75rem', sm: '0.8125rem' },
                                px: { xs: 1, sm: 1.75 }
                            }
                        }}
                    >
                        <Button
                            variant="outlined"
                            startIcon={<BookmarkAddIcon sx={{ fontSize: { xs: 16, sm: 18 } }} />}
                            onClick={() => setModalSalvarModeloAberto(true)}
                            sx={{ ...botaoSecundario, color: cores.sucesso, borderColor: 'rgba(0, 255, 136, 0.45)' }}
                        >
                            Salvar como modelo
                        </Button>
                        <Button
                            variant="outlined"
                            startIcon={<TemplateIcon sx={{ fontSize: { xs: 16, sm: 18 } }} />}
                            onClick={() => setModalModelosAberto(true)}
                            sx={{ ...botaoSecundario, color: cores.primaria, borderColor: tom(cores.primaria, 0.45) }}
                        >
                            Modelos prontos
                        </Button>
                        <NeonButton
                            startIcon={<PrintIcon sx={{ fontSize: { xs: 16, sm: 18 } }} />}
                            variant="outlined"
                            onClick={handleImprimirTeste}
                        >
                            Imprimir teste
                        </NeonButton>
                        <NeonButton
                            startIcon={<SaveIcon sx={{ fontSize: { xs: 16, sm: 18 } }} />}
                            onClick={handleSave}
                            loading={saving}
                            neonColor={cores.sucesso}
                        >
                            Salvar layout
                        </NeonButton>
                    </Stack>
                }
            />

            <input type="file" ref={fileArteInputRef} style={{ display: 'none' }} accept="image/png, image/jpeg, image/jpg, image/webp" onChange={handleUploadArte} />
            <input type="file" ref={fileElementInputRef} style={{ display: 'none' }} accept="image/png, image/jpeg, image/jpg, image/svg+xml, image/webp" onChange={handleUploadElementImage} />

            <Box sx={{
                display: 'grid',
                gap: 2.5,
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '290px minmax(0, 1fr) 310px' },
                alignItems: 'stretch'
            }}>
                {/* ===== COLUNA ESQUERDA: FORMATO, ELEMENTOS E CAMADAS ===== */}
                <GlassCard sx={{ display: 'flex', flexDirection: 'column', height: alturaPainel, minHeight: { lg: 560 } }}>
                    <Tabs
                        value={sidebarTab}
                        onChange={(_, val) => setSidebarTab(val)}
                        variant="fullWidth"
                        sx={{
                            px: 1,
                            borderBottom: `1px solid ${cores.borda}`,
                            minHeight: 48,
                            '& .MuiTab-root': { minHeight: 48, fontSize: '0.8125rem', fontWeight: 600, textTransform: 'none', color: cores.textoSecundario, px: 0.5 },
                            '& .Mui-selected': { color: `${cores.primaria} !important` },
                            '& .MuiTabs-indicator': { backgroundColor: cores.primaria, height: 3 }
                        }}
                    >
                        <Tab icon={<StyleIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Formato" />
                        <Tab icon={<AddElementIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Elementos" />
                        <Tab icon={<LayersIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Camadas" />
                    </Tabs>

                    <Box sx={{ p: 2, overflowY: 'auto', flex: 1 }}>
                        {sidebarTab === 0 && (
                            <Stack spacing={2.5}>
                                <Stack spacing={1.5} useFlexGap>
                                    <Secao>Papel / crachá</Secao>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="preset-label">Padrão / impressora</InputLabel>
                                        <Select labelId="preset-label" label="Padrão / impressora" value={config.layout || 'zebra_tlp2844'} onChange={(e) => handleChangePreset(e.target.value)}>
                                            {PRESETS.map(p => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}
                                        </Select>
                                    </FormControl>
                                    <Grid container spacing={1.5}>
                                        <Grid item xs={6}>
                                            <CampoNumero rotulo="Largura" unidade="mm" valor={Number(config.width) || 100} passo={1} min={20} max={300} onCommit={(v) => setConfig(prev => ({ ...prev, width: v, layout: 'custom' }))} />
                                        </Grid>
                                        <Grid item xs={6}>
                                            <CampoNumero rotulo="Altura" unidade="mm" valor={Number(config.height) || 150} passo={1} min={20} max={300} onCommit={(v) => setConfig(prev => ({ ...prev, height: v, layout: 'custom' }))} />
                                        </Grid>
                                        <Grid item xs={12}>
                                            <CampoNumero rotulo="Margem de segurança" unidade="mm" valor={config.margem_mm ?? MARGEM_PADRAO_MM} passo={0.5} min={0} max={20} onCommit={(v) => handleChangeConfig('margem_mm', v)} />
                                            <Typography sx={{ fontSize: '0.75rem', color: cores.textoSecundario, mt: 0.5, lineHeight: 1.4 }}>
                                                Moldura tracejada: mantenha textos e códigos dentro dela (corte e impressora variam 1 a 2 mm). Também é linha de encaixe.
                                            </Typography>
                                        </Grid>
                                    </Grid>
                                    <TextField label="Cor de Fundo da Base" type="color" fullWidth size="small" value={config.corFundo || '#FFFFFF'} onChange={(e) => handleChangeConfig('corFundo', e.target.value)} />
                                </Stack>

                                <Divider sx={{ borderColor: cores.borda }} />

                                <Stack spacing={1.5}>
                                    <Secao>Arte do evento</Secao>
                                    <Typography sx={{ fontSize: '0.8125rem', color: cores.textoSecundario, lineHeight: 1.45 }}>
                                        A arte entra como uma <strong>camada</strong>: ocupa o crachá inteiro, fica no fundo e pode ser ocultada ou virar só gabarito de referência.
                                    </Typography>
                                    <Button
                                        variant="outlined"
                                        startIcon={<UploadIcon />}
                                        onClick={() => fileArteInputRef.current?.click()}
                                        sx={{ ...botaoSecundario, color: cores.primaria, borderColor: tom(cores.primaria, 0.45), textTransform: 'none', borderRadius: '8px' }}
                                    >
                                        Subir arte (PNG/JPG)
                                    </Button>

                                    {camadasDeArte.map(arte => (
                                        <Box key={arte.id} sx={{ p: 1.25, borderRadius: '8px', border: `1px solid ${selectedIds.includes(arte.id) ? tom(cores.primaria, 0.5) : cores.borda}`, bgcolor: 'rgba(0,0,0,0.25)' }}>
                                            <Stack direction="row" spacing={1.25} alignItems="center">
                                                <Box component="img" src={arte.content} alt="" sx={{ width: 40, height: 52, objectFit: 'cover', borderRadius: '4px', border: `1px solid ${cores.borda}`, opacity: arte.oculto ? 0.3 : 1 }} />
                                                <Box sx={{ flex: 1, minWidth: 0 }}>
                                                    <Typography noWrap sx={{ fontSize: '0.8125rem', fontWeight: 600, color: cores.texto }}>{nomeDoElemento(arte)}</Typography>
                                                    <Typography sx={{ fontSize: '0.75rem', color: arte.apenasReferencia ? '#FF5FA2' : cores.sucesso }}>
                                                        {arte.apenasReferencia ? 'Só referência — não imprime' : 'Imprime com o crachá'}
                                                    </Typography>
                                                </Box>
                                                <Button size="small" onClick={() => setSelectedIds([arte.id])} sx={{ fontSize: '0.75rem', textTransform: 'none', minWidth: 0 }}>Editar</Button>
                                            </Stack>
                                        </Box>
                                    ))}
                                </Stack>
                            </Stack>
                        )}

                        {sidebarTab === 1 && (
                            <Stack spacing={2} useFlexGap>
                                <Secao>Prontos para usar</Secao>
                                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: '-4px !important' }}>
                                    {[['nome', 'Nome em destaque'], ['funcao', 'Função'], ['empresa', 'Empresa'], ['faixa', 'Faixa no topo'], ['selo', 'Selo da função'], ['moldura', 'Moldura']].map(([k, rotulo]) => (
                                        <Chip key={k} label={rotulo} onClick={() => addPronto(k)} size="small" variant="outlined" sx={{ fontSize: '0.75rem' }} />
                                    ))}
                                </Stack>
                                <Secao>Dados do participante</Secao>
                                <Grid container spacing={1}>
                                    <Grid item xs={6}><BotaoAdicionar icone={TextIcon} rotulo="Texto / dado" onClick={() => addElement('text')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={FotoIcon} rotulo="Foto da pessoa" onClick={() => addElement('foto')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={QrIcon} rotulo="QR Code" onClick={() => addElement('qrcode')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={BarcodeIcon} rotulo="Código de barras" onClick={() => addElement('barcode')} /></Grid>
                                </Grid>
                                <Secao>Gráficos, Formas e Contornos</Secao>
                                <Grid container spacing={1}>
                                    <Grid item xs={6}><BotaoAdicionar icone={ShapeIcon} rotulo="Formas / Tarjas" onClick={() => addElement('shape')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={CircleIcon} rotulo="Círculo / Selo" onClick={() => addElement('circle')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={LineIcon} rotulo="Linha divisória" onClick={() => addElement('line')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={IconeShapeIcon} rotulo="Ícones / Símbolos" onClick={() => addElement('icone')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={ImageIcon} rotulo="Logo / Imagem" onClick={() => addElement('image')} /></Grid>
                                    <Grid item xs={6}><BotaoAdicionar icone={ArteIcon} rotulo="Arte do evento" onClick={() => fileArteInputRef.current?.click()} /></Grid>
                                </Grid>
                            </Stack>
                        )}

                        {sidebarTab === 2 && (
                            <Stack spacing={0.75}>
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                                    <Secao>Camadas ({elements.length}) — frente no topo</Secao>
                                    <Stack direction="row">
                                        <Button size="small" onClick={selecionarTodos} sx={{ fontSize: '0.75rem', px: 1, minWidth: 0, color: cores.sucesso, textTransform: 'none' }}>Todas</Button>
                                        {selectedIds.length > 0 && (
                                            <Button size="small" onClick={() => setSelectedIds([])} sx={{ fontSize: '0.75rem', px: 1, minWidth: 0, color: cores.textoSecundario, textTransform: 'none' }}>Limpar</Button>
                                        )}
                                    </Stack>
                                </Box>

                                {elementosOrdenados.map((el, idx) => {
                                    const Icone = TIPO_ICONE[el.type] || ImageIcon;
                                    const sel = selectedIds.includes(el.id);
                                    const anterior = elementosOrdenados[idx - 1];
                                    const mesmoGrupoAcima = el.groupId && anterior?.groupId === el.groupId;
                                    return (
                                        <Box
                                            key={el.id}
                                            onClick={(e) => {
                                                if (e.shiftKey || e.ctrlKey || e.metaKey) {
                                                    setSelectedIds(prev => (prev.includes(el.id) ? prev.filter(i => i !== el.id) : [...prev, el.id]));
                                                } else {
                                                    setSelectedIds([el.id]);
                                                }
                                            }}
                                            sx={{
                                                pl: el.groupId ? 1.25 : 1,
                                                pr: 0.5,
                                                py: 0.5,
                                                mt: mesmoGrupoAcima ? '-2px !important' : undefined,
                                                borderRadius: '8px',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1,
                                                cursor: 'pointer',
                                                bgcolor: sel ? (isMulti ? 'rgba(0, 255, 136, 0.12)' : tom(cores.primaria, 0.12)) : 'rgba(0,0,0,0.2)',
                                                border: `1px solid ${sel ? (isMulti ? 'rgba(0,255,136,0.6)' : tom(cores.primaria, 0.6)) : cores.borda}`,
                                                borderLeft: el.groupId ? `3px solid ${cores.sucesso}` : undefined,
                                                opacity: el.oculto ? 0.5 : 1,
                                                '&:hover': { bgcolor: tom(cores.primaria, 0.08) }
                                            }}
                                        >
                                            <Icone sx={{ fontSize: 18, color: el.apenasReferencia ? '#FF5FA2' : cores.primaria, flexShrink: 0 }} />
                                            <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.8125rem', color: cores.texto, fontWeight: sel ? 700 : 400 }}>
                                                {nomeDoElemento(el)}
                                            </Typography>
                                            {[
                                                ['Avançar', AvancarIcon, () => reordenar('avancar', [el.id])],
                                                ['Recuar', RecuarIcon, () => reordenar('recuar', [el.id])],
                                                [el.oculto ? 'Mostrar' : 'Ocultar', el.oculto ? VisibilityOffIcon : VisibilityIcon, () => updateElement(el.id, { oculto: !el.oculto })],
                                                [el.locked ? 'Destravar' : 'Travar', el.locked ? LockIcon : LockOpenIcon, () => updateElement(el.id, { locked: !el.locked })]
                                            ].map(([titulo, Ic, acao]) => (
                                                <Tooltip key={titulo} title={titulo}>
                                                    <IconButton
                                                        size="small"
                                                        onClick={(e) => { e.stopPropagation(); acao(); }}
                                                        sx={{ p: 0.4, color: (titulo === 'Destravar' ? cores.alerta : null) || (titulo === 'Mostrar' ? cores.erro : cores.textoSecundario) }}
                                                    >
                                                        <Ic sx={{ fontSize: 16 }} />
                                                    </IconButton>
                                                </Tooltip>
                                            ))}
                                            <Tooltip title="Excluir">
                                                <IconButton size="small" onClick={(e) => { e.stopPropagation(); excluirElemento(el.id); }} sx={{ p: 0.4, color: cores.erro }}>
                                                    <DeleteIcon sx={{ fontSize: 16 }} />
                                                </IconButton>
                                            </Tooltip>
                                        </Box>
                                    );
                                })}
                            </Stack>
                        )}
                    </Box>
                </GlassCard>

                {/* ===== CENTRO: BARRA DE FERRAMENTAS + PRANCHETA GRÁFICA ===== */}
                <GlassCard sx={{ display: 'flex', flexDirection: 'column', height: alturaPainel, minHeight: { xs: 620, lg: 560 } }}>
                    {/* Linha 1: ferramentas gráficas */}
                    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, px: 2, py: 1.25, borderBottom: `1px solid ${cores.borda}` }}>
                        <BotaoFerramenta titulo="Desfazer (Ctrl+Z)" onClick={desfazer} disabled={!podeDesfazer}><DesfazerIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Refazer (Ctrl+Y)" onClick={refazer} disabled={!podeRefazer}><RefazerIcon fontSize="small" /></BotaoFerramenta>
                        <Divider orientation="vertical" flexItem sx={{ borderColor: cores.borda, mx: 0.25 }} />
                        <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: cores.textoForte, mx: 0.5, fontVariantNumeric: 'tabular-nums' }}>
                            {config.width} × {config.height} mm
                        </Typography>
                        
                        <BotaoFerramenta titulo={showRulers ? 'Ocultar réguas milimétricas' : 'Mostrar réguas milimétricas'} onClick={() => setShowRulers(v => !v)} ativo={showRulers}>
                            <RulerIcon fontSize="small" />
                        </BotaoFerramenta>
                        <BotaoFerramenta titulo={showGuides ? 'Ocultar linhas guias de proporção' : 'Mostrar linhas guias de proporção'} onClick={() => setShowGuides(v => !v)} ativo={showGuides}>
                            <SafeMarginIcon fontSize="small" />
                        </BotaoFerramenta>
                        <BotaoFerramenta titulo={showGrid ? 'Esconder grade' : 'Mostrar grade'} onClick={() => setShowGrid(v => !v)} ativo={showGrid}>
                            {showGrid ? <GridOnIcon fontSize="small" /> : <GridOffIcon fontSize="small" />}
                        </BotaoFerramenta>
                        <BotaoFerramenta titulo={encaixeAtivo ? 'Encaixe nas guias ligado: borda e centro grudam no papel, na margem e nos outros elementos (Alt solta)' : 'Encaixe nas guias desligado'} onClick={() => setEncaixeAtivo(v => !v)} ativo={encaixeAtivo} cor={cores.sucesso}>
                            <CenterIcon fontSize="small" />
                        </BotaoFerramenta>
                        <BotaoFerramenta titulo={snapToGrid ? `Ímã na grade de ${String(gridMm).replace('.', ',')} mm ligado` : 'Ímã na grade desligado'} onClick={() => setSnapToGrid(v => !v)} ativo={snapToGrid} cor={cores.sucesso}>
                            <ImaIcon fontSize="small" />
                        </BotaoFerramenta>
                        <Select
                            size="small"
                            value={gridMm}
                            onChange={(e) => setGridMm(Number(e.target.value))}
                            title="Tamanho da grade"
                            sx={{ height: 34, fontSize: '0.8125rem', '& .MuiSelect-select': { py: 0.5, pr: '28px !important', pl: 1 } }}
                        >
                            {GRADES_MM.map(g => <MenuItem key={g} value={g}>Grade {String(g).replace('.', ',')} mm</MenuItem>)}
                        </Select>

                        <Box sx={{ flex: 1 }} />

                        <BotaoFerramenta titulo="Diminuir zoom" onClick={() => mudarZoom(-0.1)}><ZoomOutIcon fontSize="small" /></BotaoFerramenta>
                        <Typography sx={{ fontSize: '0.8125rem', color: cores.primaria, fontWeight: 700, minWidth: 44, textAlign: 'center' }}>
                            {Math.round(zoom * 100)}%
                        </Typography>
                        <BotaoFerramenta titulo="Aumentar zoom" onClick={() => mudarZoom(0.1)}><ZoomInIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Ajustar à tela" onClick={ajustarATela}><FitIcon fontSize="small" /></BotaoFerramenta>
                    </Box>

                    {/* Linha 2: ações de contexto da seleção */}
                    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, px: 2, py: 1, borderBottom: `1px solid ${cores.borda}`, bgcolor: 'rgba(0,0,0,0.15)' }}>
                        <Typography sx={{ fontSize: '0.75rem', color: isMulti ? cores.sucesso : cores.textoSecundario, fontWeight: 600, minWidth: 110 }}>
                            {selecionados.length === 0 ? 'Nada selecionado' : isMulti ? `${selecionados.length} selecionados` : nomeDoElemento(selecionados[0])}
                        </Typography>
                        <BotaoFerramenta titulo="Duplicar (Ctrl+D)" onClick={duplicarSelecionados} disabled={!selecionados.length}><DuplicateIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Colar (Ctrl+V) — copie com Ctrl+C" onClick={colar}><ColarIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Girar 90° para a esquerda" onClick={() => girarSelecionados(-1)} disabled={!moveis.length}><GirarEsquerdaIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Girar 90° para a direita" onClick={() => girarSelecionados(1)} disabled={!moveis.length}><GirarDireitaIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Agrupar (Ctrl+G)" onClick={agrupar} disabled={selectedIds.length < 2} cor={cores.sucesso}><AgruparIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Desagrupar (Ctrl+Shift+G)" onClick={desagrupar} disabled={!temGrupoNaSelecao}><DesagruparIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo={todosTravados ? 'Destravar' : 'Travar posição'} onClick={alternarTrava} disabled={!selecionados.length} ativo={todosTravados} cor={cores.alerta}>
                            {todosTravados ? <LockIcon fontSize="small" /> : <LockOpenIcon fontSize="small" />}
                        </BotaoFerramenta>
                        <Divider orientation="vertical" flexItem sx={{ borderColor: cores.borda, mx: 0.5 }} />
                        <BotaoFerramenta titulo="Trazer para frente" onClick={() => reordenar('frente')} disabled={!selecionados.length}><FrenteIcon fontSize="small" /></BotaoFerramenta>
                        <BotaoFerramenta titulo="Enviar para trás" onClick={() => reordenar('tras')} disabled={!selecionados.length}><TrasIcon fontSize="small" /></BotaoFerramenta>
                        <Divider orientation="vertical" flexItem sx={{ borderColor: cores.borda, mx: 0.5 }} />
                        <BotaoFerramenta titulo="Excluir (Delete)" onClick={excluirSelecionados} disabled={!selecionados.length} cor={cores.erro}><DeleteIcon fontSize="small" /></BotaoFerramenta>
                    </Box>

                    {/* Mesa de trabalho / Prancheta */}
                    <Box
                        ref={workspaceRef}
                        onMouseDown={handleWorkspaceMouseDown}
                        onDoubleClick={handleWorkspaceDoubleClick}
                        onMouseMove={handleWorkspaceMouseMove}
                        sx={{
                            flex: 1,
                            minHeight: 0,
                            overflow: 'auto',
                            position: 'relative',
                            display: 'flex',
                            bgcolor: cores.fundo,
                            backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
                            backgroundSize: '18px 18px',
                            userSelect: 'none'
                        }}
                    >
                        <Box sx={{ m: 'auto', p: showRulers ? 6 : 4, flexShrink: 0, position: 'relative' }}>
                            <Box sx={{ position: 'relative', pt: showRulers ? '24px' : 0, pl: showRulers ? '24px' : 0 }}>
                                {showRulers && (
                                    <ReguaEditor
                                        larguraMm={Number(config.width) || 100}
                                        alturaMm={Number(config.height) || 150}
                                        escala={ESCALA}
                                        zoom={zoom}
                                        cursorX={cursorCoords.x}
                                        cursorY={cursorCoords.y}
                                        tamanhoRegua={22}
                                    />
                                )}

                                <Box sx={{ width: canvasWidth * zoom, height: canvasHeight * zoom, position: 'relative' }}>
                                    <Box sx={{ position: 'absolute', top: 0, left: 0, width: canvasWidth, height: canvasHeight, transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
                                        <Paper
                                            ref={paperRef}
                                            elevation={0}
                                            sx={{
                                                width: canvasWidth,
                                                height: canvasHeight,
                                                backgroundColor: config.corFundo || '#FFFFFF',
                                                backgroundImage: 'none',
                                                // Sem borda: com 1 px de borda o papel útil ficava 2 px menor e tudo 1 px torto
                                                // em relação à impressão (o contorno vem da sombra)
                                                border: 'none',
                                                boxSizing: 'content-box',
                                                position: 'relative',
                                                borderRadius: config.layout?.includes('cr80') ? '12px' : '4px',
                                                boxShadow: '0 12px 40px rgba(0,0,0,0.8), 0 0 0 1px rgba(0, 212, 255, 0.25)',
                                                '& .etq-el:hover': { outline: '1px solid rgba(0, 212, 255, 0.8)' }
                                            }}
                                        >
                                            {elements.filter(el => !el.oculto).map(el => {
                                                const isSel = selectedIds.includes(el.id);
                                                const podeRedimensionar = isSel && !isMulti && !el.locked;
                                                let outline;
                                                if (isSel) outline = el.locked ? `2px solid ${cores.alerta}` : (isMulti ? '1px dashed #00FF88' : '2px solid #00D4FF');
                                                else if (el.apenasReferencia) outline = '1px dashed #FF0077';

                                                return (
                                                    <Rnd
                                                        key={el.id}
                                                        className={`etq-el etq-id-${el.id}${el.locked ? ' etq-locked' : ''}`}
                                                        scale={zoom}
                                                        size={{ width: el.width, height: el.height }}
                                                        position={{ x: el.x, y: el.y }}
                                                        lockAspectRatio={Boolean(el.lockAspectRatio)}
                                                        disableDragging // o arraste é o nosso (iniciarArraste): limiar, encaixe ao vivo e mm
                                                        onMouseDown={(e) => iniciarArraste(e, el)}
                                                        enableResizing={podeRedimensionar}
                                                        resizeHandleStyles={podeRedimensionar ? ALCAS_SIMPLES : undefined}
                                                        resizeHandleClasses={ALCAS_CLASSES}
                                                        bounds="parent"
                                                        onResize={(e, dir, ref, _delta, position) => redimensionarAoVivo(el, dir, ref, position)}
                                                        onResizeStop={(e, dir, ref, _delta, position) => terminarRedimensionar(el, dir, ref, position, e)}
                                                        style={{
                                                            // ordem real das camadas também com o elemento selecionado (o que se vê é o que imprime)
                                                            zIndex: el.zIndex || Z_BASE,
                                                            outline,
                                                            outlineOffset: isSel ? 0 : undefined,
                                                            cursor: el.locked ? 'default' : 'move'
                                                        }}
                                                    >
                                                        {/* Mesmo invólucro da impressão: corta o que passa da caixa e aplica a opacidade */}
                                                        <Box sx={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none', opacity: el.opacity ?? 1 }}>
                                                            <ElementoVisual el={el} dados={dadosVisualizacao} />
                                                        </Box>
                                                    </Rnd>
                                                );
                                            })}
                                        </Paper>

                                        {/* Sobreposição: Grade e Linhas Guias de Proporções Reais */}
                                        <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 5000 }}>
                                            {showGrid && (
                                                <Box sx={{
                                                    position: 'absolute', inset: 0,
                                                    pointerEvents: 'none',
                                                    backgroundImage: `
                                                        linear-gradient(to right, ${corGrade(gridIntensity)} 1px, transparent 1px),
                                                        linear-gradient(to bottom, ${corGrade(gridIntensity)} 1px, transparent 1px),
                                                        linear-gradient(to right, ${corGrade(gridIntensity * 0.45)} 1px, transparent 1px),
                                                        linear-gradient(to bottom, ${corGrade(gridIntensity * 0.45)} 1px, transparent 1px)
                                                    `,
                                                    // Linhas finas só quando ficam a 6 px ou mais na tela (senão viram um borrão)
                                                    backgroundSize: gridSize * zoom >= 6
                                                        ? `${passoMaior}px ${passoMaior}px, ${passoMaior}px ${passoMaior}px, ${gridSize}px ${gridSize}px, ${gridSize}px ${gridSize}px`
                                                        : `${passoMaior}px ${passoMaior}px, ${passoMaior}px ${passoMaior}px, 0 0, 0 0`
                                                }} />
                                            )}

                                            {/* Linhas guias gráficas de proporção e margem de segurança */}
                                            {showGuides && (
                                                <>
                                                    {margemPx > 0 && (
                                                        <Box sx={{
                                                            position: 'absolute',
                                                            top: margemPx, left: margemPx, right: margemPx, bottom: margemPx,
                                                            border: '1px dashed rgba(0, 128, 255, 0.55)',
                                                            pointerEvents: 'none'
                                                        }} />
                                                    )}
                                                    <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: canvasWidth / 2, borderLeft: '1px dashed rgba(255, 0, 119, 0.45)' }} />
                                                    <Box sx={{ position: 'absolute', left: 0, right: 0, top: canvasHeight / 2, borderTop: '1px dashed rgba(255, 0, 119, 0.45)' }} />
                                                </>
                                            )}

                                            {smartGuides.vertical !== null && (
                                                <Box sx={{ position: 'absolute', top: -2000, bottom: -2000, left: smartGuides.vertical, width: '1.5px', bgcolor: '#FF0077', boxShadow: '0 0 6px #FF0077' }} />
                                            )}
                                            {smartGuides.horizontal !== null && (
                                                <Box sx={{ position: 'absolute', left: -2000, right: -2000, top: smartGuides.horizontal, height: '1.5px', bgcolor: '#FF0077', boxShadow: '0 0 6px #FF0077' }} />
                                            )}

                                            {caixaSelecao && (
                                                <Rnd
                                                    className="etq-group"
                                                    scale={zoom}
                                                    position={{ x: caixaSelecao.x, y: caixaSelecao.y }}
                                                    size={{ width: caixaSelecao.width, height: caixaSelecao.height }}
                                                    disableDragging
                                                    lockAspectRatio={escalaProporcional}
                                                    resizeHandleStyles={ALCAS_GRUPO}
                                                    onResizeStart={handleGrupoResizeStart}
                                                    onResize={(_e, _d, ref, _delta, pos) => aplicarEscalaGrupo(ref, pos, false)}
                                                    onResizeStop={(_e, _d, ref, _delta, pos) => aplicarEscalaGrupo(ref, pos, true)}
                                                    style={{ pointerEvents: 'none', outline: '1.5px solid #00FF88', boxShadow: '0 0 12px rgba(0, 255, 136, 0.35)' }}
                                                />
                                            )}
                                        </Box>
                                    </Box>
                                </Box>
                            </Box>
                        </Box>

                        {marquee && (
                            <Box sx={{
                                position: 'absolute',
                                left: marquee.left,
                                top: marquee.top,
                                width: marquee.width,
                                height: marquee.height,
                                border: '1px solid #00D4FF',
                                bgcolor: tom(cores.primaria, 0.12),
                                pointerEvents: 'none',
                                zIndex: 9999
                            }} />
                        )}
                    </Box>
                </GlassCard>

                {/* ===== COLUNA DIREITA: PROPRIEDADES ===== */}
                <GlassCard sx={{ display: 'flex', flexDirection: 'column', height: alturaPainel, minHeight: { lg: 560 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 2, minHeight: 48, borderBottom: `1px solid ${cores.borda}` }}>
                        <TuneIcon sx={{ fontSize: 18, color: cores.primaria }} />
                        <Typography sx={{ fontSize: '0.875rem', fontWeight: 700, color: cores.textoForte, fontFamily: '"Space Grotesk", sans-serif' }}>
                            Propriedades
                        </Typography>
                    </Box>
                    <Box sx={{ p: 2, overflowY: 'auto', flex: 1 }}>
                        {renderPropriedades()}
                    </Box>
                </GlassCard>
            </Box>

            {/* Modal de Modelos Pré-Prontos */}
            <Dialog
                open={modalModelosAberto}
                onClose={() => setModalModelosAberto(false)}
                maxWidth="md"
                fullWidth
                PaperProps={{
                    sx: {
                        bgcolor: cores.superficie,
                        border: '1px solid rgba(0, 212, 255, 0.3)',
                        borderRadius: 1.5
                    }
                }}
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, borderBottom: `1px solid ${cores.borda}` }}>
                    <TemplateIcon sx={{ color: cores.primaria }} />
                    <Box>
                        <Typography variant="h6" fontWeight={700} color={cores.textoForte}>
                            Galeria de Modelos de Crachás e Credenciais
                        </Typography>
                        <Typography variant="caption" color={cores.textoSecundario}>
                            Escolha um modelo do sistema ou carregue um de seus layouts salvos.
                        </Typography>
                    </Box>
                </DialogTitle>
                <DialogContent sx={{ py: 3 }}>
                    {/* Seção Modelos Personalizados */}
                    {modelosCustomizados.length > 0 && (
                        <Box sx={{ mb: 3 }}>
                            <Secao sx={{ mb: 1.5 }}>Meus Modelos Salvos ({modelosCustomizados.length})</Secao>
                            <Grid container spacing={2}>
                                {modelosCustomizados.map(m => (
                                    <Grid item xs={12} sm={6} md={4} key={m.id}>
                                        <Card sx={{
                                            bgcolor: 'rgba(0, 255, 136, 0.05)',
                                            border: '1px solid rgba(0, 255, 136, 0.3)',
                                            borderRadius: '8px',
                                            transition: '0.2s',
                                            position: 'relative',
                                            '&:hover': { borderColor: cores.sucesso, transform: 'translateY(-2px)' }
                                        }}>
                                            <CardActionArea onClick={() => aplicarModelo(m)} sx={{ p: 2 }}>
                                                <CardContent sx={{ p: 0 }}>
                                                    <MiniaturaModelo modelo={m} dados={dadosVisualizacao} />
                                                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                                                        <Chip size="small" label="Personalizado" sx={{ bgcolor: 'rgba(0, 255, 136, 0.15)', color: cores.sucesso, fontWeight: 700 }} />
                                                        <Tooltip title="Excluir modelo">
                                                            <IconButton size="small" onClick={(e) => handleExcluirModeloCustom(m.id, e)} sx={{ color: cores.erro, p: 0.5 }}>
                                                                <DeleteIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    </Stack>
                                                    <Typography variant="subtitle1" fontWeight={700} color={cores.textoForte}>
                                                        {m.nome}
                                                    </Typography>
                                                    <Typography variant="body2" color={cores.textoSecundario} sx={{ fontSize: '0.8rem', mt: 0.5 }}>
                                                        {m.descricao || `${m.papel_config.width} × ${m.papel_config.height} mm`}
                                                    </Typography>
                                                </CardContent>
                                            </CardActionArea>
                                        </Card>
                                    </Grid>
                                ))}
                            </Grid>
                            <Divider sx={{ my: 3, borderColor: cores.borda }} />
                        </Box>
                    )}

                    {/* Modelos Padrão do Sistema */}
                    <Secao sx={{ mb: 1.5 }}>Modelos Padrão do Sistema</Secao>
                    <Grid container spacing={2}>
                        {MODELOS_SISTEMA.map(m => (
                            <Grid item xs={12} sm={6} md={4} key={m.id}>
                                <Card sx={{
                                    bgcolor: 'rgba(0,0,0,0.3)',
                                    border: `1px solid ${cores.borda}`,
                                    borderRadius: '8px',
                                    transition: '0.2s',
                                    '&:hover': { borderColor: cores.primaria, transform: 'translateY(-2px)' }
                                }}>
                                    <CardActionArea onClick={() => aplicarModelo(m)} sx={{ p: 2 }}>
                                        <CardContent sx={{ p: 0 }}>
                                            <MiniaturaModelo modelo={m} dados={dadosVisualizacao} />
                                            <Chip size="small" label={`${m.papel_config.width} × ${m.papel_config.height} mm`} sx={{ bgcolor: tom(cores.primaria, 0.15), color: cores.primaria, fontWeight: 700, mb: 1.5 }} />
                                            <Typography variant="subtitle1" fontWeight={700} color={cores.textoForte} gutterBottom>
                                                {m.nome}
                                            </Typography>
                                            <Typography variant="body2" color={cores.textoSecundario} sx={{ fontSize: '0.8rem', lineHeight: 1.4 }}>
                                                {m.descricao}
                                            </Typography>
                                        </CardContent>
                                    </CardActionArea>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                </DialogContent>
                <DialogActions sx={{ p: 2, borderTop: `1px solid ${cores.borda}` }}>
                    <Button onClick={() => setModalModelosAberto(false)} sx={{ color: cores.textoSecundario }}>
                        Fechar
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Modal Salvar como Modelo Personalizado */}
            <Dialog
                open={modalSalvarModeloAberto}
                onClose={() => setModalSalvarModeloAberto(false)}
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        bgcolor: cores.superficie,
                        border: '1px solid rgba(0, 255, 136, 0.4)',
                        borderRadius: 1.5
                    }
                }}
            >
                <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, borderBottom: `1px solid ${cores.borda}` }}>
                    <BookmarkAddIcon sx={{ color: cores.sucesso }} />
                    <Typography variant="h6" fontWeight={700} color={cores.textoForte}>
                        Salvar como Modelo Pronto
                    </Typography>
                </DialogTitle>
                <DialogContent sx={{ py: 2.5 }}>
                    <Stack spacing={2}>
                        <Typography variant="body2" color={cores.textoSecundario}>
                            Este modelo ficará disponível na sua galeria para você criar crachás e etiquetas rapidamente a qualquer momento.
                        </Typography>
                        <TextField
                            label="Nome do Modelo"
                            fullWidth
                            size="small"
                            placeholder="Ex: Meu Crachá Padrão Empresa"
                            value={nomeNovoModelo}
                            onChange={(e) => setNomeNovoModelo(e.target.value)}
                            autoFocus
                        />
                        <TextField
                            label="Descrição (opcional)"
                            fullWidth
                            size="small"
                            placeholder="Ex: Modelo com tarja superior e QR code para eventos 2026"
                            value={descNovoModelo}
                            onChange={(e) => setDescNovoModelo(e.target.value)}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions sx={{ p: 2, borderTop: `1px solid ${cores.borda}`, gap: 1 }}>
                    <Button onClick={() => setModalSalvarModeloAberto(false)} sx={{ color: cores.textoSecundario }}>
                        Cancelar
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSalvarComoModelo}
                        sx={{ bgcolor: cores.sucesso, color: textoSobre(cores.sucesso), fontWeight: 700, '&:hover': { bgcolor: doVisual('#00cc6a', cores.sucesso) } }}
                    >
                        Salvar Modelo
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default ConfigEtiquetas;
