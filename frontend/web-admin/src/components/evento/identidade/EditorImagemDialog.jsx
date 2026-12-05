import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Slider, Stack,
    ToggleButton, ToggleButtonGroup, Tooltip, Typography, useMediaQuery, useTheme
} from '@mui/material';
import RotateLeftIcon from '@mui/icons-material/RotateLeft';
import RotateRightIcon from '@mui/icons-material/RotateRight';
import FlipIcon from '@mui/icons-material/Flip';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import GridOnIcon from '@mui/icons-material/GridOn';
import NeonButton from '../../common/NeonButton';
import { botaoSecundario } from '../../../styles/tokens';
import { branco } from '../../../utils/corLegada';
import {
    AJUSTE_PADRAO, ZOOM_MAX, ZOOM_MIN, caixaGirada, carregarImagem, desenhar, limitar, suportaFiltro, tamanhoSaida
} from './desenhoImagem';

/** Proporções de cada imagem. A capa aparece no topo do cadastro público e do portal. */
const PROPORCOES = {
    logo: [
        { id: 'livre', rotulo: 'Original', valor: null },
        { id: '1:1', rotulo: 'Quadrado 1:1', valor: 1 },
        { id: '3:2', rotulo: '3:2', valor: 3 / 2 },
        { id: '3:1', rotulo: 'Faixa 3:1', valor: 3 }
    ],
    banner: [
        { id: '3:1', rotulo: '3:1 (recomendado)', valor: 3 },
        { id: '4:1', rotulo: '4:1', valor: 4 },
        { id: '16:9', rotulo: '16:9', valor: 16 / 9 },
        { id: '2:1', rotulo: '2:1', valor: 2 }
    ]
};

const FUNDOS = {
    logo: [
        { id: 'transparente', rotulo: 'Transparente' },
        { id: '#ffffff', rotulo: 'Branco' },
        { id: '#000000', rotulo: 'Preto' }
    ],
    banner: [
        { id: 'desfocado', rotulo: 'Imagem desfocada' },
        { id: '#ffffff', rotulo: 'Branco' },
        { id: '#000000', rotulo: 'Preto' }
    ]
};

const LADO_SAIDA = { logo: 1000, banner: 2000 };
const IMANTE = 0.015; // 1,5% do quadro: perto do centro, gruda no centro

const ehCor = (v) => /^#[0-9a-f]{6}$/i.test(v);

/**
 * Editor de imagem do evento: recortar (proporção), reposicionar (arrastar), redimensionar (zoom,
 * roda do mouse ou pinça), girar, espelhar, estender (encaixar inteira + fundo) e ajustar cor.
 */
const EditorImagemDialog = ({ open, onClose, src, tipo = 'logo', onAplicar }) => {
    const theme = useTheme();
    const telaCheia = useMediaQuery(theme.breakpoints.down('sm'));
    const canvasRef = useRef(null);
    const areaRef = useRef(null);
    const ponteirosRef = useRef(new Map());
    const gestoRef = useRef(null);
    const [img, setImg] = useState(null);
    const [erro, setErro] = useState('');
    const [larguraArea, setLarguraArea] = useState(560);
    const [grade, setGrade] = useState(true);
    const [aplicando, setAplicando] = useState(false);
    const [proporcaoId, setProporcaoId] = useState(PROPORCOES[tipo][0].id);
    const padraoDoTipo = useMemo(() => ({
        ...AJUSTE_PADRAO,
        modo: tipo === 'logo' ? 'encaixar' : 'preencher',
        fundo: tipo === 'logo' ? 'transparente' : 'desfocado'
    }), [tipo]);
    const [ajuste, setAjuste] = useState(padraoDoTipo);
    const [giroFino, setGiroFino] = useState(0);
    const [giro90, setGiro90] = useState(0);
    const [guia, setGuia] = useState({ v: false, h: false });
    const filtroOk = useMemo(() => suportaFiltro(), []);

    // Abre a imagem e volta ao ajuste inicial
    useEffect(() => {
        if (!open || !src) return undefined;
        let vivo = true;
        setErro('');
        setImg(null);
        setAjuste(padraoDoTipo);
        setGiro90(0);
        setGiroFino(0);
        setProporcaoId(PROPORCOES[tipo][0].id);
        carregarImagem(src)
            .then((i) => { if (vivo) setImg(i); })
            .catch(() => { if (vivo) setErro('Não foi possível abrir esta imagem para editar. Se ela está em outro site, baixe e envie o arquivo.'); });
        return () => { vivo = false; };
    }, [open, src, tipo, padraoDoTipo]);

    const rotacao = giro90 + giroFino;
    const ajusteAtual = useMemo(() => ({ ...ajuste, rotacao }), [ajuste, rotacao]);

    const proporcao = useMemo(() => {
        const p = PROPORCOES[tipo].find(x => x.id === proporcaoId);
        if (p?.valor) return p.valor;
        if (!img) return 1;
        const { w, h } = caixaGirada(img.naturalWidth, img.naturalHeight, giro90);
        return w / h;
    }, [tipo, proporcaoId, img, giro90]);

    // Tamanho da prévia: cabe na largura disponível e em até 380 px de altura
    useEffect(() => {
        if (!open) return undefined;
        const el = areaRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([e]) => setLarguraArea(Math.max(200, Math.floor(e.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, [open, img]);
    const altMax = telaCheia ? 300 : 380;
    let previaW = larguraArea;
    let previaH = previaW / proporcao;
    if (previaH > altMax) { previaH = altMax; previaW = previaH * proporcao; }
    previaW = Math.round(previaW);
    previaH = Math.round(previaH);

    // Desenha a prévia com a mesma função do arquivo final
    useEffect(() => {
        const c = canvasRef.current;
        if (!c || !img) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        c.width = Math.round(previaW * dpr);
        c.height = Math.round(previaH * dpr);
        desenhar(c.getContext('2d'), c.width, c.height, img, ajusteAtual);
    }, [img, ajusteAtual, previaW, previaH]);

    const mudar = (parcial) => setAjuste(a => ({ ...a, ...parcial }));
    const mudarZoom = useCallback((fn) => setAjuste(a => ({ ...a, zoom: limitar(fn(a.zoom), ZOOM_MIN, ZOOM_MAX) })), []);

    // Arrastar (1 dedo / mouse) e pinça (2 dedos)
    const aoApertar = (e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        ponteirosRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const pts = [...ponteirosRef.current.values()];
        if (pts.length === 1) gestoRef.current = { tipo: 'mover', ultimo: pts[0] };
        if (pts.length === 2) {
            gestoRef.current = { tipo: 'pinca', dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) };
        }
    };
    const aoMover = (e) => {
        if (!ponteirosRef.current.has(e.pointerId)) return;
        ponteirosRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const g = gestoRef.current;
        if (!g) return;
        const pts = [...ponteirosRef.current.values()];
        if (g.tipo === 'mover' && pts.length === 1) {
            const dx = (pts[0].x - g.ultimo.x) / previaW;
            const dy = (pts[0].y - g.ultimo.y) / previaH;
            g.ultimo = pts[0];
            g.livre = { x: (g.livre?.x ?? ajuste.x) + dx, y: (g.livre?.y ?? ajuste.y) + dy };
            // Ímã no centro (Alt solta)
            const nx = !e.altKey && Math.abs(g.livre.x) < IMANTE ? 0 : g.livre.x;
            const ny = !e.altKey && Math.abs(g.livre.y) < IMANTE ? 0 : g.livre.y;
            setGuia({ v: nx === 0, h: ny === 0 });
            mudar({ x: limitar(nx, -2, 2), y: limitar(ny, -2, 2) });
        } else if (g.tipo === 'pinca' && pts.length === 2) {
            const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            if (g.dist > 0) mudarZoom(z => z * (d / g.dist));
            g.dist = d;
        }
    };
    const aoSoltar = (e) => {
        ponteirosRef.current.delete(e.pointerId);
        const pts = [...ponteirosRef.current.values()];
        gestoRef.current = pts.length === 1 ? { tipo: 'mover', ultimo: pts[0] } : null;
        if (!pts.length) setGuia({ v: false, h: false });
    };

    // Roda do mouse = zoom (sem rolar a página)
    useEffect(() => {
        const c = canvasRef.current;
        if (!c) return undefined;
        const roda = (e) => {
            e.preventDefault();
            mudarZoom(z => z * Math.exp(-e.deltaY * 0.0015));
        };
        c.addEventListener('wheel', roda, { passive: false });
        return () => c.removeEventListener('wheel', roda);
    }, [img, mudarZoom]);

    const aoTeclar = (e) => {
        const passo = e.shiftKey ? 0.05 : 0.005;
        const mapa = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] };
        if (mapa[e.key]) {
            e.preventDefault();
            setAjuste(a => ({ ...a, x: limitar(a.x + mapa[e.key][0], -2, 2), y: limitar(a.y + mapa[e.key][1], -2, 2) }));
        } else if (e.key === '+' || e.key === '=') mudarZoom(z => z * 1.1);
        else if (e.key === '-') mudarZoom(z => z / 1.1);
    };

    const restaurar = () => { setAjuste(padraoDoTipo); setGiro90(0); setGiroFino(0); };

    const aplicar = async () => {
        if (!img) return;
        setAplicando(true);
        try {
            const { w, h } = tamanhoSaida(proporcao, LADO_SAIDA[tipo]);
            const c = document.createElement('canvas');
            c.width = w;
            c.height = h;
            const capa = tipo === 'banner';
            desenhar(c.getContext('2d'), w, h, img, ajusteAtual, capa ? { fundoPadrao: '#ffffff' } : {});
            const dataUrl = capa ? c.toDataURL('image/jpeg', 0.88) : c.toDataURL('image/png');
            await onAplicar?.({ dataUrl, largura: w, altura: h });
        } catch (e) {
            setErro(e?.message || 'Não foi possível gerar a imagem.');
        } finally {
            setAplicando(false);
        }
    };

    const rotuloSecao = (t) => (
        <Typography variant="caption" sx={{ display: 'block', fontWeight: 700, color: 'text.secondary', mb: 0.75, mt: 1.5 }}>{t}</Typography>
    );
    const fundoAtual = ajuste.fundo;
    const xadrez = 'repeating-conic-gradient(#d9d9d9 0% 25%, #ffffff 0% 50%) 50% / 16px 16px';

    return (
        <Dialog open={open} onClose={aplicando ? undefined : onClose} maxWidth="lg" fullWidth fullScreen={telaCheia}>
            <DialogTitle sx={{ fontWeight: 700 }}>
                {tipo === 'logo' ? 'Editar logo do evento' : 'Editar capa do evento'}
            </DialogTitle>
            <DialogContent dividers sx={{ p: { xs: 2, md: 3 } }}>
                {erro && <Typography color="error" variant="body2" sx={{ mb: 2 }}>{erro}</Typography>}
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 300px' }, gap: 3, alignItems: 'start' }}>
                    <Box ref={areaRef} sx={{ minWidth: 0 }}>
                        <Box
                            sx={{
                                position: 'relative', width: previaW, height: previaH, mx: 'auto',
                                borderRadius: 1, overflow: 'hidden', outline: `1px solid ${branco(0.2)}`,
                                background: fundoAtual === 'transparente' ? xadrez : '#ffffff'
                            }}
                        >
                            <canvas
                                ref={canvasRef}
                                tabIndex={0}
                                aria-label="Prévia: arraste para reposicionar, roda do mouse ou pinça para o zoom, setas para ajuste fino"
                                onPointerDown={aoApertar}
                                onPointerMove={aoMover}
                                onPointerUp={aoSoltar}
                                onPointerCancel={aoSoltar}
                                onKeyDown={aoTeclar}
                                style={{ width: previaW, height: previaH, display: 'block', cursor: 'grab', touchAction: 'none' }}
                            />
                            {grade && (
                                <Box aria-hidden sx={{
                                    position: 'absolute', inset: 0, pointerEvents: 'none',
                                    backgroundImage: 'linear-gradient(to right, rgba(255,255,255,.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.55) 1px, transparent 1px)',
                                    backgroundSize: `${previaW / 3}px ${previaH / 3}px`,
                                    mixBlendMode: 'difference'
                                }} />
                            )}
                            {guia.v && <Box aria-hidden sx={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: '1px', bgcolor: '#ff0077', pointerEvents: 'none' }} />}
                            {guia.h && <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, top: '50%', height: '1px', bgcolor: '#ff0077', pointerEvents: 'none' }} />}
                        </Box>
                        <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', color: 'text.secondary', mt: 1 }}>
                            Arraste para reposicionar · roda do mouse ou pinça para aproximar · setas para ajuste fino (Shift = maior)
                        </Typography>
                        {img && (
                            <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', color: 'text.secondary' }}>
                                Original {img.naturalWidth} × {img.naturalHeight} px → arquivo {tamanhoSaida(proporcao, LADO_SAIDA[tipo]).w} × {tamanhoSaida(proporcao, LADO_SAIDA[tipo]).h} px
                            </Typography>
                        )}
                    </Box>

                    <Box>
                        {rotuloSecao('Recorte (proporção)')}
                        <Stack direction="row" flexWrap="wrap" useFlexGap gap={1}>
                            {PROPORCOES[tipo].map(p => (
                                <Button
                                    key={p.id}
                                    size="small"
                                    onClick={() => setProporcaoId(p.id)}
                                    variant={proporcaoId === p.id ? 'contained' : 'outlined'}
                                    aria-pressed={proporcaoId === p.id}
                                >
                                    {p.rotulo}
                                </Button>
                            ))}
                        </Stack>

                        {rotuloSecao('Encaixe')}
                        <ToggleButtonGroup
                            exclusive size="small" fullWidth value={ajuste.modo}
                            onChange={(e, v) => v && mudar({ modo: v, zoom: 1, x: 0, y: 0 })}
                        >
                            <ToggleButton value="preencher">Preencher</ToggleButton>
                            <ToggleButton value="encaixar">Imagem inteira</ToggleButton>
                        </ToggleButtonGroup>

                        {rotuloSecao(`Tamanho: ${Math.round(ajuste.zoom * 100)}%`)}
                        <Stack direction="row" alignItems="center" spacing={1}>
                            <IconButton size="small" aria-label="Diminuir" onClick={() => mudarZoom(z => z / 1.1)}><ZoomOutIcon fontSize="small" /></IconButton>
                            <Slider
                                size="small" min={ZOOM_MIN} max={ZOOM_MAX} step={0.01}
                                value={ajuste.zoom}
                                onChange={(e, v) => mudar({ zoom: v })}
                                aria-label="Tamanho da imagem"
                            />
                            <IconButton size="small" aria-label="Aumentar" onClick={() => mudarZoom(z => z * 1.1)}><ZoomInIcon fontSize="small" /></IconButton>
                        </Stack>

                        {rotuloSecao(`Girar: ${Math.round(rotacao * 10) / 10}°`)}
                        <Stack direction="row" alignItems="center" spacing={1}>
                            <Tooltip title="Girar 90° para a esquerda">
                                <IconButton size="small" aria-label="Girar 90° para a esquerda" onClick={() => setGiro90(g => (g + 270) % 360)}><RotateLeftIcon fontSize="small" /></IconButton>
                            </Tooltip>
                            <Slider
                                size="small" min={-45} max={45} step={0.5}
                                value={giroFino}
                                onChange={(e, v) => setGiroFino(v)}
                                marks={[{ value: 0 }]}
                                aria-label="Ajuste fino do giro"
                            />
                            <Tooltip title="Girar 90° para a direita">
                                <IconButton size="small" aria-label="Girar 90° para a direita" onClick={() => setGiro90(g => (g + 90) % 360)}><RotateRightIcon fontSize="small" /></IconButton>
                            </Tooltip>
                        </Stack>

                        <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} sx={{ mt: 1.5 }}>
                            <Button size="small" variant={ajuste.espelhar ? 'contained' : 'outlined'} startIcon={<FlipIcon />} onClick={() => mudar({ espelhar: !ajuste.espelhar })}>Espelhar</Button>
                            <Button size="small" variant="outlined" startIcon={<CenterFocusStrongIcon />} onClick={() => mudar({ x: 0, y: 0 })}>Centralizar</Button>
                            <Button size="small" variant={grade ? 'contained' : 'outlined'} startIcon={<GridOnIcon />} onClick={() => setGrade(g => !g)} aria-pressed={grade}>Grade</Button>
                            <Button size="small" variant="outlined" startIcon={<RestartAltIcon />} onClick={restaurar}>Restaurar</Button>
                        </Stack>

                        {rotuloSecao('Fundo (onde a imagem não cobre)')}
                        <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} alignItems="center">
                            {FUNDOS[tipo].map(f => (
                                <Button
                                    key={f.id}
                                    size="small"
                                    onClick={() => mudar({ fundo: f.id })}
                                    variant={fundoAtual === f.id ? 'contained' : 'outlined'}
                                    aria-pressed={fundoAtual === f.id}
                                >
                                    {f.rotulo}
                                </Button>
                            ))}
                            <Box component="label" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, cursor: 'pointer', fontSize: '0.8rem' }}>
                                <input
                                    type="color"
                                    value={ehCor(fundoAtual) ? fundoAtual : '#1e3a8a'}
                                    onChange={(e) => mudar({ fundo: e.target.value })}
                                    style={{ width: 32, height: 28, border: 'none', background: 'none', padding: 0, cursor: 'pointer' }}
                                    aria-label="Cor do fundo"
                                />
                                Cor
                            </Box>
                        </Stack>

                        {filtroOk && (
                            <>
                                {[
                                    ['brilho', 'Brilho'],
                                    ['contraste', 'Contraste'],
                                    ['saturacao', 'Saturação']
                                ].map(([campo, rotulo]) => (
                                    <Box key={campo}>
                                        {rotuloSecao(`${rotulo}: ${ajuste[campo]}%`)}
                                        <Slider
                                            size="small" min={0} max={200} step={1}
                                            value={ajuste[campo]}
                                            onChange={(e, v) => mudar({ [campo]: v })}
                                            marks={[{ value: 100 }]}
                                            aria-label={rotulo}
                                        />
                                    </Box>
                                ))}
                            </>
                        )}
                    </Box>
                </Box>
            </DialogContent>
            <DialogActions sx={{ p: 2, px: 3, justifyContent: 'space-between' }}>
                <Button variant="outlined" onClick={onClose} disabled={aplicando} sx={botaoSecundario}>Cancelar</Button>
                <NeonButton onClick={aplicar} loading={aplicando} disabled={!img}>Aplicar</NeonButton>
            </DialogActions>
        </Dialog>
    );
};

export default EditorImagemDialog;
