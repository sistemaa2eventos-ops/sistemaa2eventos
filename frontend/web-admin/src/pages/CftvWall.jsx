import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
    Box, Typography, Grid, Stack, Button, IconButton, Chip,
    Dialog, DialogContent, DialogActions,
    Checkbox, FormControlLabel, FormGroup, Tooltip, Fade
} from '@mui/material';
import {
    Fullscreen as FullscreenIcon, FullscreenExit as FullscreenExitIcon,
    GridView as Grid2x2Icon, ViewModule as Grid3x3Icon, ViewComfy as Grid4x4Icon,
    CropSquare as Grid1x1Icon,
    VolumeUp as SoundIcon, VolumeOff as MuteIcon,
    Tune as TuneIcon, NotificationsActive as AlarmIcon,
    Close as CloseIcon, CameraAlt as SnapshotIcon,
    Shield as ShieldIcon, CheckCircle as CheckCircleIcon,
    Videocam as CameraIcon, ArrowBack as ArrowBackIcon
} from '@mui/icons-material';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import api from '../services/api';
import { urlMidiaCamera } from '../utils/cameraMedia';
import PessoaFoto from '../components/common/PessoaFoto';
import CameraVideo from '../components/cameras/CameraVideo';
import { usarConexao } from '../services/realtime';
import { useAuth } from '../contexts/AuthContext';
import { useIaConfig, useIaStatus, statusDaCamera } from '../hooks/useIaConfig';
import { tocarAlerta, useSomAlertas, criarFiltroAlertas } from '../utils/alertSound';

import { comoRotulo } from '../utils/formatadores';
import TituloModal from '../components/common/TituloModal';
import { entrarTelaCheia, sairTelaCheia, estaEmTelaCheia, ouvirTelaCheia, suportaTelaCheia } from '../utils/telaCheia';
import { cores, tom } from '../styles/tokens';
import { textoSobre } from '../utils/corLegada';

/** Relógio isolado: antes o relógio re-renderizava a parede inteira a cada segundo */
const Relogio = () => {
    const [hora, setHora] = useState(() => new Date().toLocaleTimeString());
    useEffect(() => {
        const timer = setInterval(() => setHora(new Date().toLocaleTimeString()), 1000);
        return () => clearInterval(timer);
    }, []);
    return hora;
};

const CftvWall = () => {
    const { enqueueSnackbar } = useSnackbar();
    const { user } = useAuth();
    // Alertas da watchlist (sigilosos): só Admin Master, como no Monitor
    const isAdminMaster = user?.nivel_acesso === 'admin_master';
    const { config: iaConfig } = useIaConfig();
    const { status: iaStatus } = useIaStatus(true);
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const eventoId = searchParams.get('evento_id') || localStorage.getItem('active_evento_id');

    const handleExitCftv = useCallback(() => {
        if (window.opener && !window.opener.closed) {
            window.close();
        } else {
            navigate('/monitor');
        }
    }, [navigate]);

    // Layout do Mosaico: '1x1', '2x2', '3x3', '4x4', '1+5'
    const [layout, setLayout] = useState(() => {
        return localStorage.getItem('cftv_wall_layout') || '2x2';
    });

    const [cameras, setCameras] = useState([]);
    const [selectedCameraIds, setSelectedCameraIds] = useState(() => {
        try {
            const saved = localStorage.getItem('cftv_selected_cameras_ids');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });

    const [isFullscreen, setIsFullscreen] = useState(false);
    const [soundEnabled, setSoundEnabled] = useSomAlertas();
    const [openSelectModal, setOpenSelectModal] = useState(false);
    const [focusedCamId, setFocusedCamId] = useState(null);

    // Alertas em tempo real (vigilância do motor de IA do evento → servidor → socket)
    const [activeAlert, setActiveAlert] = useState(null);
    const [alertCameras, setAlertCameras] = useState({}); // { [camId]: timestamp }
    const filtroAlertasRef = useRef(criarFiltroAlertas());
    const painelRef = useRef(iaConfig.painel);
    painelRef.current = iaConfig.painel;

    // Carregar Câmeras do Evento
    const fetchCameras = useCallback(async () => {
        if (!eventoId) return;
        try {
            const resp = await api.get('/cameras', { params: { evento_id: eventoId }, timeout: 8000, hideDefaultError: true });
            const camList = resp.data.data || [];
            setCameras(camList);

            // Se ainda não houver seleção salva, selecionar todas as disponíveis
            // (forma funcional: a seleção não é dependência, senão cada clique baixava a lista de novo)
            if (camList.length > 0) {
                setSelectedCameraIds(prev => {
                    if (prev.length > 0) return prev;
                    const allIds = camList.map(c => c.id);
                    localStorage.setItem('cftv_selected_cameras_ids', JSON.stringify(allIds));
                    return allIds;
                });
            }
        } catch (err) {
            console.error('Erro ao buscar câmeras do CFTV:', err);
        }
    }, [eventoId]);

    useEffect(() => {
        fetchCameras();
        // Status das câmeras (online/desativada) atualizado a cada minuto, como no Monitor; nada com a aba escondida
        const t = setInterval(() => { if (!document.hidden) fetchCameras(); }, 60000);
        return () => clearInterval(t);
    }, [fetchCameras]);

    // Salvar Layout
    const handleLayoutChange = (newLayout) => {
        setLayout(newLayout);
        localStorage.setItem('cftv_wall_layout', newLayout);
    };

    // Alternar Seleção de Câmera
    const toggleCameraSelection = (camId) => {
        setSelectedCameraIds(prev => {
            const updated = prev.includes(camId)
                ? prev.filter(id => id !== camId)
                : [...prev, camId];
            localStorage.setItem('cftv_selected_cameras_ids', JSON.stringify(updated));
            return updated;
        });
    };

    const selectAllCameras = () => {
        const allIds = cameras.map(c => c.id);
        setSelectedCameraIds(allIds);
        localStorage.setItem('cftv_selected_cameras_ids', JSON.stringify(allIds));
    };

    const clearAllCameras = () => {
        setSelectedCameraIds([]);
        localStorage.setItem('cftv_selected_cameras_ids', JSON.stringify([]));
    };

    // Sirene (respeita "silenciar" e o som desligado em Configurações > IA facial)
    const playAlarmSound = useCallback(() => {
        if (painelRef.current?.som_alerta === false) return;
        tocarAlerta('sirene');
    }, []);

    // Alternar Tela Cheia
    // O ícone acompanha o navegador (Esc e gesto de voltar também saem da tela cheia)
    useEffect(() => ouvirTelaCheia(setIsFullscreen), []);
    const toggleFullscreen = () => {
        if (estaEmTelaCheia()) sairTelaCheia();
        else entrarTelaCheia();
    };

    // Concluir Rastreamento
    const handleConcluirRastreamento = async (cpf) => {
        if (!eventoId || !cpf) return;
        try {
            const cpfLimpo = String(cpf).replace(/\D/g, '');
            filtroAlertasRef.current.esquecer(`wl:${cpfLimpo}`); // se aparecer de novo, alerta na hora
            await api.post('/watchlist/concluir-rastreamento', {
                evento_id: eventoId,
                cpf: cpfLimpo,
                motivo: 'Alvo localizado / abordado pela equipe de segurança'
            });
            setActiveAlert(null);
            enqueueSnackbar('Rastreamento concluído com sucesso!', { variant: 'success' });
        } catch (err) {
            console.error('Erro ao concluir rastreamento:', err);
            enqueueSnackbar('Erro ao concluir rastreamento', { variant: 'error' });
        }
    };

    // WebSocket para Alertas Globais da Watchlist
    useEffect(() => {
        if (!eventoId) return;

        // Conexão compartilhada da aba (services/realtime.js)
        const socket = usarConexao();
        socket.entrarEvento(eventoId);

        socket.on('watchlist_alert', (alert) => {
            if (!isAdminMaster) return; // só chega à sala do Admin Master; proteção extra
            const pessoa = alert.pessoa || {};
            const cpf = String(pessoa.cpf || alert.cpf || '').replace(/\D/g, '');
            // Mesmo alvo de novo dentro do intervalo: atualiza a tela sem tocar a sirene outra vez
            if (filtroAlertasRef.current.novo(`wl:${cpf || alert.alerta_id}`, painelRef.current?.alerta_repetir_s || 30)) playAlarmSound();
            if (alert.dispositivo?.id) setAlertCameras(prev => ({ ...prev, [alert.dispositivo.id]: Date.now() }));
            setActiveAlert({
                id: alert.alerta_id || Math.random().toString(36),
                target_name: pessoa.nome || alert.target_name || 'Alvo em Monitoramento',
                pessoa: {
                    nome: pessoa.nome || alert.target_name || 'Alvo Detectado',
                    cpf: pessoa.cpf || '—',
                    id: pessoa.id,
                    foto_url: pessoa.foto_url,
                    funcao: pessoa.funcao,
                    numero_pulseira: pessoa.numero_pulseira
                },
                foto_capturada: alert.foto_capturada || null,
                face_crop: alert.face_crop || null,
                dispositivo: alert.dispositivo || {
                    nome: alert.camera_nome || 'Câmera IP',
                    ip: alert.dispositivo_ip,
                    fabricante: alert.dispositivo_fabricante
                },
                location: alert.localizacao || alert.area || 'Câmera de Monitoramento',
                localizacao: alert.localizacao || alert.area || 'Área do Evento',
                localizacao_detalhe: alert.localizacao_detalhe || alert.localizacao || alert.area,
                timestamp: alert.timestamp || new Date().toISOString(),
                watchlist: alert.watchlist || { motivo: 'Alvo procurado na Watchlist', nivel_alerta: 'alto' }
            });
        });

        socket.on('watchlist_alert_concluido', (data) => {
            setActiveAlert(prev => {
                if (prev) {
                    const alertCpf = (prev.pessoa?.cpf || '').replace(/\D/g, '');
                    const doneCpf = (data?.cpf || '').replace(/\D/g, '');
                    if (!doneCpf || alertCpf === doneCpf) return null;
                }
                return prev;
            });
        });

        return () => socket.liberar();
    }, [eventoId, playAlarmSound, isAdminMaster]);

    // Filtrar Câmeras Ativas para o Mosaico
    const displayedCameras = useMemo(() => {
        if (focusedCamId) {
            const cam = cameras.find(c => c.id === focusedCamId);
            return cam ? [cam] : [];
        }
        return cameras.filter(c => selectedCameraIds.includes(c.id));
    }, [cameras, selectedCameraIds, focusedCamId]);

    // Calcular Colunas de Grade pelo Layout
    const getGridConfig = () => {
        if (focusedCamId || layout === '1x1') return { xs: 12, sm: 12, md: 12, lg: 12, height: 'calc(100dvh - 70px)' };
        if (layout === '2x2') return { xs: 6, sm: 6, md: 6, lg: 6, height: 'calc(50dvh - 40px)' };
        if (layout === '3x3') return { xs: 6, sm: 6, md: 4, lg: 4, height: 'calc(33.3dvh - 28px)' };
        if (layout === '4x4') return { xs: 6, sm: 4, md: 3, lg: 3, height: 'calc(25dvh - 22px)' };
        return { xs: 12, sm: 6, md: 6, lg: 6, height: 'calc(50dvh - 40px)' };
    };

    const gridConfig = getGridConfig();

    return (
        <Box sx={{
            width: '100%',
            height: '100dvh',
            bgcolor: cores.fundo,
            color: cores.textoForte,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            userSelect: 'none'
        }}>
            {/* HEADER DO CFTV / VIDEO WALL */}
            <Box sx={{
                minHeight: { xs: 48, md: 52 },
                py: { xs: 0.75, md: 0 },
                px: { xs: 1.25, md: 2 },
                bgcolor: cores.superficie,
                borderBottom: '1px solid rgba(0, 212, 255, 0.2)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1,
                alignItems: 'center',
                justifyContent: 'space-between',
                zIndex: 100
            }}>
                {/* Lado Esquerdo: Voltar + Identificação e Status */}
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}
                        onClick={handleExitCftv}
                        sx={{
                            color: cores.primaria,
                            borderColor: tom(cores.primaria, 0.4),
                            fontWeight: 700,
                            fontSize: { xs: '0.72rem', sm: '0.78rem' },
                            height: 28,
                            px: 1.25,
                            textTransform: 'none',
                            bgcolor: tom(cores.primaria, 0.08),
                            borderRadius: 1.5,
                            whiteSpace: 'nowrap',
                            '&:hover': { bgcolor: tom(cores.primaria, 0.2), borderColor: cores.primaria }
                        }}
                    >
                        Voltar
                    </Button>

                    <Stack direction="row" spacing={1} alignItems="center">
                        <Box sx={{
                            width: 9, height: 9, borderRadius: '50%', bgcolor: cores.sucesso, flexShrink: 0,
                            boxShadow: '0 0 10px #00FF88', animation: 'cftvPulse 1.5s infinite alternate',
                            '@keyframes cftvPulse': { '0%': { opacity: 0.4 }, '100%': { opacity: 1 } }
                        }} />
                        <Typography variant="subtitle2" fontWeight={700} noWrap letterSpacing={0.5} sx={{ color: cores.primaria, fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                            A2 CFTV Wall
                        </Typography>
                    </Stack>

                    <Chip
                        label={`${displayedCameras.length} câmeras`}
                        size="small"
                        sx={{ bgcolor: tom(cores.primaria, 0.1), color: cores.primaria, fontWeight: 700, fontSize: '0.75rem', height: 22 }}
                    />

                    {focusedCamId && (
                        <Chip
                            label="Foco (1x1)"
                            size="small"
                            onDelete={() => setFocusedCamId(null)}
                            color="warning"
                            sx={{ fontWeight: 700, fontSize: '0.75rem', height: 22 }}
                        />
                    )}
                </Stack>

                {/* Centro: Relógio OSD de Alta Precisão (oculto em xs para economizar espaço) */}
                <Box sx={{
                    display: { xs: 'none', md: 'block' },
                    px: 2, py: 0.4, borderRadius: 1.5,
                    bgcolor: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.1)',
                    fontFamily: '"Inter", sans-serif', fontWeight: 700, fontSize: '1rem', color: cores.sucesso, letterSpacing: 2
                }}>
                    <Relogio />
                </Box>

                {/* Lado Direito: Controles do Mosaico */}
                <Stack direction="row" spacing={0.5} alignItems="center" sx={{ ml: 'auto' }}>
                    {/* Botões de Layout */}
                    <Tooltip title="Layout 1x1 (foco único)">
                        <IconButton
                            size="small"
                            onClick={() => { setFocusedCamId(null); handleLayoutChange('1x1'); }}
                            sx={{ color: layout === '1x1' ? cores.primaria : 'rgba(255,255,255,0.6)', bgcolor: layout === '1x1' ? tom(cores.primaria, 0.15) : 'transparent' }}
                        >
                            <Grid1x1Icon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    <Tooltip title="Layout 2x2 (2 colunas)">
                        <IconButton
                            size="small"
                            onClick={() => { setFocusedCamId(null); handleLayoutChange('2x2'); }}
                            sx={{ color: layout === '2x2' ? cores.primaria : 'rgba(255,255,255,0.6)', bgcolor: layout === '2x2' ? tom(cores.primaria, 0.15) : 'transparent' }}
                        >
                            <Grid2x2Icon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    <Tooltip title="Layout 3x3 (9 câmeras)">
                        <IconButton
                            size="small"
                            onClick={() => { setFocusedCamId(null); handleLayoutChange('3x3'); }}
                            sx={{ display: { xs: 'none', sm: 'inline-flex' }, color: layout === '3x3' ? cores.primaria : 'rgba(255,255,255,0.6)', bgcolor: layout === '3x3' ? tom(cores.primaria, 0.15) : 'transparent' }}
                        >
                            <Grid3x3Icon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    <Tooltip title="Layout 4x4 (16 câmeras)">
                        <IconButton
                            size="small"
                            onClick={() => { setFocusedCamId(null); handleLayoutChange('4x4'); }}
                            sx={{ display: { xs: 'none', sm: 'inline-flex' }, color: layout === '4x4' ? cores.primaria : 'rgba(255,255,255,0.6)', bgcolor: layout === '4x4' ? tom(cores.primaria, 0.15) : 'transparent' }}
                        >
                            <Grid4x4Icon fontSize="small" />
                        </IconButton>
                    </Tooltip>

                    {/* Botão Selecionar Câmeras */}
                    <Button
                        variant="outlined"
                        size="small"
                        startIcon={<TuneIcon sx={{ fontSize: 16 }} />}
                        onClick={() => setOpenSelectModal(true)}
                        sx={{ borderColor: 'rgba(255,255,255,0.2)', color: cores.textoForte, fontSize: '0.75rem', fontWeight: 700, px: 1, height: 28, minHeight: 28 }}
                    >
                        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Selecionar </Box>Câmeras
                    </Button>

                    {/* Silenciar / Ativar Áudio */}
                    <Tooltip title={soundEnabled ? 'Silenciar Sirenes' : 'Ativar Sirenes'}>
                        <IconButton
                            size="small"
                            onClick={() => setSoundEnabled(!soundEnabled)}
                            sx={{ color: soundEnabled ? cores.sucesso : cores.erro }}
                        >
                            {soundEnabled ? <SoundIcon fontSize="small" /> : <MuteIcon fontSize="small" />}
                        </IconButton>
                    </Tooltip>

                    {/* Tela Cheia (não existe no iPhone: lá o botão some) */}
                    {suportaTelaCheia() && (
                        <Tooltip title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}>
                            <IconButton
                                size="small"
                                onClick={toggleFullscreen}
                                aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
                                sx={{ color: cores.primaria }}
                            >
                                {isFullscreen ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
                            </IconButton>
                        </Tooltip>
                    )}
                </Stack>
            </Box>

            {/* ÁREA PRINCIPAL DO MOSAICO DE VÍDEO (CFTV GRID) */}
            <Box sx={{ flex: 1, p: 0.8, overflow: 'auto', bgcolor: '#000000' }}>
                {displayedCameras.length === 0 ? (
                    <Box sx={{
                        height: '100%', display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center', textAlign: 'center', p: 2
                    }}>
                        <CameraIcon sx={{ fontSize: 64, color: 'rgba(255,255,255,0.15)', mb: 2 }} />
                        <Typography variant="h6" fontWeight={700} color="text.secondary">
                            Nenhuma câmera selecionada no mosaico
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                            Abra o seletor para escolher quais câmeras exibir neste monitor.
                        </Typography>
                        <Button
                            variant="contained"
                            startIcon={<TuneIcon />}
                            onClick={() => setOpenSelectModal(true)}
                            sx={{ bgcolor: cores.primaria, color: textoSobre(cores.primaria), fontWeight: 700 }}
                        >
                            Selecionar câmeras agora
                        </Button>
                    </Box>
                ) : (
                    <Grid container spacing={0.8} sx={{ height: { xs: 'auto', md: '100%' } }}>
                        {displayedCameras.map((cam, indice) => {
                            const isDesativada = cam.status === 'desativada' || cam.status === 'inativa';
                            const isAlarming = !isDesativada && alertCameras[cam.id] && (Date.now() - alertCameras[cam.id] < 12000);
                            const sozinha = !!focusedCamId || layout === '1x1';
                            const aoVivo = !isDesativada && (sozinha || indice < (iaConfig.painel?.max_streams_ao_vivo || 9));
                            const stCam = isDesativada ? null : statusDaCamera(iaStatus, cam.id);
                            return (
                                <Grid item key={cam.id} xs={gridConfig.xs} sm={gridConfig.sm} md={gridConfig.md} lg={gridConfig.lg}>
                                    <Box
                                        onClick={() => {
                                            if (window.innerWidth < 900) {
                                                setFocusedCamId(focusedCamId === cam.id ? null : cam.id);
                                            }
                                        }}
                                        sx={{
                                            position: 'relative',
                                            width: '100%',
                                            aspectRatio: { xs: '16/9', md: 'unset' },
                                            height: { xs: 'auto', md: gridConfig.height },
                                            bgcolor: cores.fundo,
                                            borderRadius: 1.5,
                                            overflow: 'hidden',
                                            border: isAlarming ? '3px solid #FF3366' : '1px solid rgba(255,255,255,0.08)',
                                            boxShadow: isAlarming ? '0 0 25px rgba(255, 0, 85, 0.8)' : 'none',
                                            transition: 'background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, opacity 0.2s ease, transform 0.2s ease',
                                            '&:hover .cftv-overlay-controls': { opacity: 1 }
                                        }}
                                    >
                                        {/* VÍDEO AO VIVO COM IA: pausa fora da tela/aba escondida e reconecta sozinho */}
                                        <CameraVideo
                                            camId={cam.id}
                                            alt={cam.nome}
                                            modo={aoVivo ? 'stream' : 'snapshot'}
                                            qualidade={sozinha ? 'foco' : 'mini'}
                                            pausado={isDesativada}
                                            textoPausado="Câmera desativada"
                                        />

                                        {/* OSD SUPERIOR: NOME DA CÂMERA, REC/LIVE E ÁREA */}
                                        <Box sx={{
                                            position: 'absolute', top: 0, left: 0, right: 0,
                                            p: { xs: 0.6, sm: 1 }, background: 'linear-gradient(180deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 100%)',
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5
                                        }}>
                                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                                                <Box sx={{
                                                    display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0,
                                                    bgcolor: 'rgba(0,0,0,0.7)', px: 0.6, py: 0.2, borderRadius: 1,
                                                    border: '1px solid rgba(255,255,255,0.1)'
                                                }}>
                                                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: cores.erro }} />
                                                    <Typography variant="caption" fontWeight={700} sx={{ fontSize: '0.75rem', color: cores.erro }}>
                                                        REC
                                                    </Typography>
                                                </Box>

                                                <Typography variant="body2" fontWeight={700} noWrap sx={{
                                                    color: cores.textoForte, fontSize: { xs: '0.72rem', sm: '0.8125rem' }, textShadow: '0 1px 3px rgba(0,0,0,0.9)'
                                                }}>
                                                    {cam.nome}
                                                </Typography>
                                            </Stack>

                                            <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                                                {cam.area?.nome_area && (
                                                    <Chip
                                                        icon={<ShieldIcon sx={{ fontSize: 10, color: '#FFFFFF !important' }} />}
                                                        label={cam.area.nome_area}
                                                        size="small"
                                                        sx={{ display: { xs: 'none', sm: 'inline-flex' }, bgcolor: tom(cores.primaria, 0.25), color: cores.textoForte, fontWeight: 700, fontSize: '0.75rem', height: 20 }}
                                                    />
                                                )}
                                                {isAlarming && (
                                                    <Chip
                                                        label="Alvo!"
                                                        size="small"
                                                        color="error"
                                                        sx={{ fontWeight: 700, fontSize: '0.75rem', height: 20, animation: 'blink 0.8s infinite' }}
                                                    />
                                                )}
                                            </Stack>
                                        </Box>

                                        {/* OSD INFERIOR: IP, FPS E RELÓGIO DA CÂMERA */}
                                        <Box sx={{
                                            position: 'absolute', bottom: 0, left: 0, right: 0,
                                            p: { xs: 0.6, sm: 0.8 }, background: 'linear-gradient(0deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 100%)',
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                                        }}>
                                            <Typography variant="caption" noWrap sx={{
                                                fontFamily: '"Inter", sans-serif', fontSize: { xs: '0.65rem', sm: '0.75rem' }, color: 'rgba(255,255,255,0.7)', mr: 1
                                            }}>
                                                {cam.ip_address}:{cam.porta}
                                            </Typography>

                                            <Typography variant="caption" noWrap sx={{
                                                fontFamily: '"Inter", sans-serif', fontSize: { xs: '0.65rem', sm: '0.75rem' }, color: cores.sucesso, fontWeight: 700, flexShrink: 0
                                            }}>
                                                {stCam?.conectada ? `${Math.round(stCam.video_fps)} fps` : (aoVivo ? 'AO VIVO' : 'SNAP')}
                                                {stCam?.rostos ? ` • ${stCam.rostos}` : ''}
                                            </Typography>
                                        </Box>

                                        {/* CONTROLES OVERLAY AO PASSAR O MOUSE */}
                                        <Box className="cftv-overlay-controls" sx={{
                                            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                                            opacity: 0, transition: 'opacity 0.2s ease', display: { xs: 'none', md: 'flex' }, gap: 1,
                                            bgcolor: 'rgba(0,0,0,0.6)', p: 1, borderRadius: 1.5, backdropFilter: 'blur(4px)'
                                        }}>
                                            <Tooltip title="Focar nesta câmera (1x1)">
                                                <IconButton
                                                    size="small"
                                                    onClick={(e) => { e.stopPropagation(); setFocusedCamId(focusedCamId === cam.id ? null : cam.id); }}
                                                    sx={{ color: cores.primaria, bgcolor: tom(cores.primaria, 0.2) }}
                                                >
                                                    <Grid1x1Icon />
                                                </IconButton>
                                            </Tooltip>
                                            <Tooltip title="Capturar snapshot">
                                                <IconButton
                                                    size="small"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        // Aba aberta já no clique (o navegador bloqueia janela aberta depois de esperar a rede)
                                                        const aba = window.open('', '_blank');
                                                        urlMidiaCamera(cam.id, 'snapshot', { qualidade: 'foco' })
                                                            .then((url) => { if (aba) aba.location.href = url; })
                                                            .catch(() => { if (aba) aba.close(); });
                                                    }}
                                                    sx={{ color: cores.textoForte, bgcolor: 'rgba(255,255,255,0.2)' }}
                                                >
                                                    <SnapshotIcon />
                                                </IconButton>
                                            </Tooltip>
                                        </Box>
                                    </Box>
                                </Grid>
                            );
                        })}
                    </Grid>
                )}
            </Box>

            {/* MODAL DE SELEÇÃO DE CÂMERAS NO MOSAICO */}
            <Dialog
                open={openSelectModal}
                onClose={() => setOpenSelectModal(false)}
                fullWidth
                maxWidth="sm"
            >
                <TituloModal titulo="Selecionar câmeras no mosaico" onFechar={() => setOpenSelectModal(false)} />
                <DialogContent>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        Marque quais câmeras você deseja exibir na tela deste monitor.
                    </Typography>

                    <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
                        <Button size="small" variant="outlined" onClick={selectAllCameras}>
                            Selecionar todas
                        </Button>
                        <Button size="small" variant="outlined" color="error" onClick={clearAllCameras}>
                            Desmarcar todas
                        </Button>
                    </Stack>

                    <FormGroup>
                        {cameras.map((c) => (
                            <FormControlLabel
                                key={c.id}
                                control={
                                    <Checkbox
                                        checked={selectedCameraIds.includes(c.id)}
                                        onChange={() => toggleCameraSelection(c.id)}
                                        sx={{ color: cores.primaria, '&.Mui-checked': { color: cores.primaria } }}
                                    />
                                }
                                label={
                                    <Box sx={{ py: 0.5 }}>
                                        <Typography variant="body2" fontWeight={700}>
                                            {c.nome}
                                        </Typography>
                                        <Typography variant="caption" color="text.secondary">
                                            {c.ip_address}:{c.porta} • {c.area?.nome_area ? `Área: ${c.area.nome_area}` : 'Área Geral'}
                                        </Typography>
                                    </Box>
                                }
                            />
                        ))}
                    </FormGroup>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                    <Button onClick={() => setOpenSelectModal(false)} variant="contained" fullWidth sx={{ bgcolor: cores.primaria, color: textoSobre(cores.primaria), fontWeight: 700 }}>
                        Aplicar ao mosaico
                    </Button>
                </DialogActions>
            </Dialog>

            {/* OVERLAY DE ALERTA RICO DA WATCHLIST (COMPARATIVO COM FOTO CAPTURADA PELA CÂMERA) */}
            {activeAlert && (
                <Fade in={!!activeAlert}>
                    <Box sx={{
                        position: 'fixed',
                        top: { xs: 12, sm: 32 },
                        right: { xs: 12, sm: 32 },
                        width: { xs: 'calc(100vw - 24px)', sm: 520 },
                        maxHeight: 'calc(100dvh - 24px)',
                        overflowY: 'auto',
                        zIndex: 999999,
                        background: 'linear-gradient(135deg, rgba(220, 20, 60, 0.98) 0%, rgba(139, 0, 0, 0.98) 100%)',
                        color: cores.textoForte, borderRadius: 1.5, p: { xs: 2, sm: 3 },
                        boxShadow: '0 0 60px rgba(255, 30, 86, 0.9), 0 25px 50px rgba(0,0,0,0.9)',
                        border: '2px solid #FF3366',
                        animation: 'cftvAlertPulse 1.2s infinite alternate',
                        '@keyframes cftvAlertPulse': {
                            '0%': { borderColor: cores.textoForte, boxShadow: '0 0 30px rgba(255, 51, 102, 0.8)' },
                            '100%': { borderColor: cores.erro, boxShadow: '0 0 70px rgba(255, 0, 80, 1)' }
                        }
                    }}>
                        <Stack direction="row" spacing={1.5} justifyContent="space-between" alignItems="center">
                            <Stack direction="row" spacing={1.2} alignItems="center" sx={{ minWidth: 0 }}>
                                <AlarmIcon sx={{ fontSize: { xs: 28, sm: 36 }, color: cores.textoForte, flexShrink: 0 }} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Typography variant="h6" fontWeight={700} letterSpacing={0.5} sx={{ color: cores.textoForte, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                                        Alvo identificado na watchlist!
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)', fontWeight: 700 }}>
                                        CFTV • alerta de segurança e vigilância IA
                                    </Typography>
                                </Box>
                            </Stack>
                            <IconButton onClick={() => setActiveAlert(null)} size="small" sx={{ color: cores.textoForte, bgcolor: 'rgba(0,0,0,0.3)' }}>
                                <CloseIcon />
                            </IconButton>
                        </Stack>

                        {/* COMPARATIVO VISUAL: FOTO CADASTRADA VS FOTO CAPTURADA PELA CÂMERA */}
                        <Box sx={{ mt: 2, p: 1.5, borderRadius: 1.5, bgcolor: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.15)' }}>
                            <Typography variant="caption" fontWeight={700} sx={{ color: cores.primaria, letterSpacing: 1, display: 'block', mb: 1 }}>
                                Comparativo biométrico facial
                            </Typography>
                            <Grid container spacing={1.5} alignItems="center">
                                {/* Foto Cadastrada */}
                                <Grid item xs={6} sx={{ textAlign: 'center' }}>
                                    <Typography variant="caption" sx={{ display: 'block', mb: 0.5, fontWeight: 700, color: 'rgba(255,255,255,0.8)' }}>
                                        Foto cadastrada
                                    </Typography>
                                    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                                        <PessoaFoto
                                            src={activeAlert?.pessoa?.foto_url}
                                            pessoaId={activeAlert?.pessoa?.id}
                                            nome={activeAlert?.pessoa?.nome}
                                            width={96}
                                            borderRadius="10px"
                                            accentColor={cores.primaria}
                                            borderWidth="2px"
                                        />
                                    </Box>
                                </Grid>

                                {/* Foto Capturada no Local */}
                                <Grid item xs={6} sx={{ textAlign: 'center' }}>
                                    <Typography variant="caption" sx={{ display: 'block', mb: 0.5, fontWeight: 700, color: cores.erro }}>
                                        Foto capturada
                                    </Typography>
                                    <Box sx={{
                                        width: 96, height: 96, mx: 'auto', borderRadius: '8px',
                                        overflow: 'hidden', bgcolor: '#000000', border: '2px solid #FF3366',
                                        display: 'flex', alignItems: 'center', justifyContent: 'center'
                                    }}>
                                        {activeAlert?.face_crop || activeAlert?.foto_capturada ? (
                                            <img
                                                src={activeAlert.face_crop || activeAlert.foto_capturada}
                                                alt="Captura"
                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                            />
                                        ) : (
                                            <CameraIcon sx={{ fontSize: 36, color: 'rgba(255,255,255,0.3)' }} />
                                        )}
                                    </Box>
                                </Grid>
                            </Grid>
                        </Box>

                        {/* DADOS DA PESSOA */}
                        <Box sx={{ mt: 1.5 }}>
                            <Typography variant="h6" fontWeight={700} sx={{ color: cores.textoForte, fontSize: { xs: '1.1rem', sm: '1.35rem' } }}>
                                {activeAlert?.target_name || activeAlert?.pessoa?.nome}
                            </Typography>
                            <Typography variant="body2" sx={{ fontFamily: '"Inter", sans-serif', fontWeight: 700 }}>
                                CPF: {activeAlert?.pessoa?.cpf || '—'}
                            </Typography>
                            <Chip
                                label={comoRotulo(activeAlert?.watchlist?.nivel_alerta) || 'Crítico / alto risco'}
                                size="small"
                                sx={{ mt: 0.75, bgcolor: cores.textoForte, color: cores.erro, fontWeight: 700, fontSize: '0.75rem' }}
                            />
                        </Box>

                        {/* DISPOSITIVO QUE IDENTIFICOU & LOCALIZAÇÃO DENTRO DO EVENTO */}
                        <Box sx={{ mt: 1.5, p: 1.25, borderRadius: 1.5, bgcolor: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.1)' }}>
                            <Typography variant="body2" sx={{ fontSize: '0.8rem' }}>
                                <b>Dispositivo:</b> {activeAlert?.dispositivo?.nome || activeAlert?.location || 'Câmera IP'} ({activeAlert?.dispositivo?.ip || 'Rede'})
                            </Typography>
                            <Typography variant="body2" sx={{ fontSize: '0.8rem', mt: 0.3 }}>
                                <b>Local no evento:</b> {activeAlert?.localizacao || activeAlert?.location || 'Área Principal'}
                            </Typography>
                            <Typography variant="body2" sx={{ fontSize: '0.8rem', mt: 0.3 }}>
                                <b>Motivo:</b> {activeAlert?.watchlist?.motivo || 'Alvo em monitoramento de segurança.'}
                            </Typography>
                            <Typography variant="caption" sx={{ mt: 0.6, display: 'block', opacity: 0.8 }}>
                                Horário: {activeAlert?.timestamp ? new Date(activeAlert.timestamp).toLocaleTimeString() : 'Agora'} • IA ArcFace 512-D
                            </Typography>
                        </Box>

                        {/* AÇÃO PRINCIPAL: ALVO LOCALIZADO */}
                        <Box sx={{ mt: 2 }}>
                            <Button
                                variant="contained"
                                color="success"
                                fullWidth
                                size="large"
                                startIcon={<CheckCircleIcon />}
                                onClick={() => handleConcluirRastreamento(activeAlert?.pessoa?.cpf)}
                                sx={{
                                    bgcolor: cores.sucesso,
                                    color: textoSobre(cores.sucesso),
                                    fontWeight: 700,
                                    fontSize: '0.82rem',
                                    letterSpacing: '0.5px',
                                    py: 1.1,
                                    boxShadow: '0 4px 20px rgba(0, 230, 118, 0.5)',
                                    '&:hover': { bgcolor: cores.sucesso, color: textoSobre(cores.sucesso) }
                                }}
                            >
                                Alvo localizado (concluir)
                            </Button>
                        </Box>

                        <Stack direction="row" spacing={1.5} mt={1.25}>
                            <Button
                                variant="contained"
                                size="small"
                                fullWidth
                                startIcon={<SoundIcon />}
                                onClick={() => tocarAlerta('sirene', true)}
                                sx={{ bgcolor: cores.textoForte, color: cores.erro, fontWeight: 700, fontSize: '0.75rem' }}
                            >
                                Sirene
                            </Button>
                            <Button
                                variant="contained"
                                size="small"
                                fullWidth
                                onClick={() => setActiveAlert(null)}
                                sx={{ bgcolor: 'rgba(0,0,0,0.6)', color: cores.textoForte, fontWeight: 700, fontSize: '0.75rem' }}
                            >
                                Minimizar
                            </Button>
                        </Stack>
                    </Box>
                </Fade>
            )}
        </Box>
    );
};

export default CftvWall;
