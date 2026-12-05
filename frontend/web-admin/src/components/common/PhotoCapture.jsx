import React, { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import { useSnackbar } from 'notistack';
import {
    Box,
    Button,
    Typography,
    IconButton,
    Stack,
    CircularProgress,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Tooltip,
    Grid,
    Select,
    MenuItem
} from '@mui/material';
import {
    CameraAlt as CameraIcon,
    Videocam as VideoIcon,
    CloudUpload as UploadIcon,
    Delete as DeleteIcon,
    CheckCircle as CheckIcon,
    RadioButtonUnchecked as UncheckedIcon,
    ReplayRounded as RetryIcon,
    SaveAlt as SaveIcon,
    Cameraswitch as SwitchCameraIcon,
    AddAPhoto as AddAPhotoIcon,
} from '@mui/icons-material';
import { FaceValidator } from '../../utils/FaceValidator';
import FaceCropper from './FaceCropper';
import { keyframes } from '@mui/material/styles';
import { cores, direcao, tom } from '../../styles/tokens';
import { branco, preto, textoSobre } from '../../utils/corLegada';

// Visual NZT (guia): moldura lisa nas cores do tema, sem cantos de mira nem sombra pesada
const NZT = direcao.nzt;

const traduzirErroCamera = (err) => {
    const nome = err?.name || '';
    const msg = String(err?.message || err || '');
    if (nome === 'NotAllowedError' || /permission|denied/i.test(msg)) {
        return 'Permissão da câmera bloqueada. Clique no ícone de cadeado/câmera na barra de endereço do navegador, permita o acesso e tente de novo.';
    }
    if (nome === 'NotFoundError' || /not found|no camera|requested device/i.test(msg)) {
        return 'Nenhuma câmera foi encontrada conectada a este computador.';
    }
    if (nome === 'NotReadableError' || /in use|could not start|hardware/i.test(msg)) {
        return 'A câmera está ocupada por outro programa (como OBS, Teams, Zoom ou outra aba) ou falhou ao iniciar. Feche o outro app ou troque a câmera abaixo.';
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
        return 'A câmera só pode ser aberta em conexão segura (HTTPS ou localhost).';
    }
    return 'Não foi possível iniciar o vídeo da câmera. Tente trocar de câmera abaixo ou enviar arquivo.';
};

const pulse = keyframes`
  0%, 100% { opacity: 0.5; }
  50%       { opacity: 1; }
`;

/* ────────────────────────────────────────────────
   Máscara de enquadramento facial
   ──────────────────────────────────────────────── */
const FaceMask = ({ active }) => (
    <Box
        sx={{
            position: 'absolute',
            inset: 0,
            zIndex: 3,
            pointerEvents: 'none',
        }}
    >
        {/* Sombra lateral — deixa só a oval visível */}
        <Box sx={{
            position: 'absolute',
            inset: 0,
            display: NZT && !active ? 'none' : 'block',
            background: NZT ? preto(0.35) : 'rgba(5, 11, 24, 0.55)',
            WebkitMaskImage: 'radial-gradient(ellipse 62% 72% at 50% 46%, transparent 98%, black 100%)',
            maskImage:        'radial-gradient(ellipse 62% 72% at 50% 46%, transparent 98%, black 100%)',
        }} />

        {/* Borda oval */}
        <Box sx={{
            position: 'absolute',
            left: '50%',
            top: '46%',
            transform: 'translate(-50%, -50%)',
            width: '62%',
            paddingTop: '74%',   /* aspect-ratio aproximado de rosto */
            borderRadius: '50%',
            border: NZT
                ? `2px ${active ? 'solid' : 'dashed'} ${active ? '#FFFFFF' : cores.bordaCampo}`
                : active
                    ? '2px solid rgba(0, 212, 255, 0.9)'
                    : `2px solid ${branco(0.25)}`,
            boxShadow: active && !NZT ? '0 0 12px rgba(0,212,255,0.4)' : 'none',
            transition: 'border-color 0.3s, box-shadow 0.3s',
            animation: active && !NZT ? `${pulse} 2s ease-in-out infinite` : 'none',
        }} />

        {/* Cantos de enquadramento (só no visual atual) */}
        {!NZT && [
            { top: '6%',  left: '8%',  borderTop: true,  borderLeft: true  },
            { top: '6%',  right: '8%', borderTop: true,  borderRight: true },
            { bottom: '6%', left: '8%', borderBottom: true, borderLeft: true },
            { bottom: '6%', right: '8%', borderBottom: true, borderRight: true },
        ].map((corner, i) => (
            <Box key={i} sx={{
                position: 'absolute',
                width: 18,
                height: 18,
                ...corner,
                borderTopWidth:    corner.borderTop    ? '2px' : 0,
                borderLeftWidth:   corner.borderLeft   ? '2px' : 0,
                borderRightWidth:  corner.borderRight  ? '2px' : 0,
                borderBottomWidth: corner.borderBottom ? '2px' : 0,
                borderStyle: 'solid',
                borderColor: tom(cores.primaria, 0.6),
                borderRadius: 0,
            }} />
        ))}
    </Box>
);

// Critérios conferidos pelo FaceValidator (só aparecem os que foram medidos)
const CRITERIOS = [
    ['faceDetected', 'Rosto detectado'],
    ['singleFace', 'Só uma pessoa na foto'],
    ['faceSize', 'Rosto grande o bastante'],
    ['sharpness', 'Foto nítida'],
    ['centered', 'Rosto centralizado'],
    ['contrast', 'Contraste adequado'],
    ['illumination', 'Iluminação adequada'],
];

/* ────────────────────────────────────────────────
   Item de checklist de validação
   ──────────────────────────────────────────────── */
const ChecklistItem = ({ label, passed }) => (
    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
        {passed
            ? <CheckIcon sx={{ color: cores.sucesso, fontSize: 18, flexShrink: 0 }} />
            : <UncheckedIcon sx={{ color: branco(0.2), fontSize: 18, flexShrink: 0 }} />
        }
        <Typography variant="body2" sx={{
            color: passed ? 'text.primary' : 'text.disabled',
            fontWeight: passed ? 600 : 400,
            transition: 'color 0.2s',
        }}>
            {label}
        </Typography>
    </Stack>
);

/* ────────────────────────────────────────────────
   Diálogo de verificação biométrica
   ──────────────────────────────────────────────── */
const VerificationDialog = ({ image, result, onSave, onRetry }) => (
    <Dialog
        open
        onClose={onRetry}
        maxWidth="sm"
        fullWidth
    >
        <DialogTitle sx={{
            fontFamily: '"Space Grotesk", sans-serif',
            fontWeight: 700,
            fontSize: '1rem',
            color: 'text.primary',
            pb: 1,
            borderBottom: `1px solid ${branco(0.06)}`,
        }}>
            Verificação de qualidade biométrica
        </DialogTitle>

        <DialogContent sx={{ pt: 3 }}>
            <Grid container spacing={3} alignItems="flex-start">
                {/* Foto capturada */}
                <Grid item xs={12} sm={5}>
                    <Box sx={{
                        position: 'relative',
                        borderRadius: '50%',
                        overflow: 'hidden',
                        width: '100%',
                        maxWidth: 180,
                        aspectRatio: '1 / 1',
                        mx: 'auto',
                        border: '3px solid rgba(0, 212, 255, 0.3)',
                        boxShadow: '0 0 24px rgba(0,212,255,0.15)',
                    }}>
                        <Box
                            component="img"
                            src={image}
                            alt="Foto capturada"
                            sx={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
                        />
                    </Box>
                </Grid>

                {/* Checklist */}
                <Grid item xs={12} sm={7}>
                    <Typography variant="caption" sx={{
                        color: 'text.disabled',
                        letterSpacing: '0.08em',
                        fontWeight: 600,
                        display: 'block',
                        mb: 2,
                    }}>
                        Critérios de qualidade
                    </Typography>

                    {CRITERIOS.filter(([chave]) => result?.checklist?.[chave] !== undefined).map(([chave, label]) => (
                        <ChecklistItem key={chave} label={label} passed={result.checklist[chave]} />
                    ))}

                    {result?.errors?.length > 0 && (
                        <Box sx={{ mt: 1, mb: 1 }}>
                            {result.errors.map(e => (
                                <Typography key={e} variant="caption" sx={{ display: 'block', color: '#FF8A80' }}>• {e}</Typography>
                            ))}
                        </Box>
                    )}

                    <Box sx={{
                        mt: 2, p: 1.5,
                        bgcolor: branco(0.03),
                        border: `1px solid ${branco(0.07)}`,
                        borderRadius: 1.5,
                    }}>
                        <Typography variant="caption" sx={{ color: 'text.disabled', lineHeight: 1.5 }}>
                            Foto ruim gera biometria ruim: a pessoa deixa de ser reconhecida pelas câmeras e pelos leitores.
                        </Typography>
                    </Box>
                </Grid>
            </Grid>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
            <Button
                startIcon={<RetryIcon />}
                variant="outlined"
                onClick={onRetry}
                sx={{ borderColor: branco(0.15), color: 'text.secondary' }}
            >
                Repetir
            </Button>
            <Button
                startIcon={<SaveIcon />}
                variant="contained"
                onClick={onSave}
                color="primary"
                disabled={!result?.isValid}
            >
                Usar esta foto
            </Button>
        </DialogActions>
    </Dialog>
);

/* ────────────────────────────────────────────────
   Componente principal
   ──────────────────────────────────────────────── */
const PhotoCapture = ({ onPhotoCaptured, initialPhoto, modoDocumento = false, autoOpen = false }) => {
    const webcamRef  = useRef(null);
    const [imgSrc, setImgSrc]                 = useState(initialPhoto || null);
    const [isCameraOpen, setIsCameraOpen]     = useState(Boolean(autoOpen));
    const [cameraReady, setCameraReady]       = useState(false);
    const [cameraError, setCameraError]       = useState(null);
    const [fallbackMode, setFallbackMode]     = useState(false);
    const [devices, setDevices]               = useState([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState('');
    const [loading, setLoading]               = useState(false);
    const [cropperOpen, setCropperOpen]       = useState(false);
    const [tempImage, setTempImage]           = useState(null);
    const [showVerification, setShowVerification] = useState(false);
    const [validationResult, setValidationResult] = useState(null);

    const { enqueueSnackbar } = useSnackbar();

    useEffect(() => {
        setImgSrc(initialPhoto || null);
    }, [initialPhoto]);

    const atualizarListaCameras = useCallback(async () => {
        if (!navigator.mediaDevices?.enumerateDevices) return;
        try {
            const all = await navigator.mediaDevices.enumerateDevices();
            const cams = all.filter(d => d.kind === 'videoinput');
            setDevices(cams);
            setSelectedDeviceId(prev => {
                if (prev && cams.some(c => c.deviceId === prev)) return prev;
                // Descarta câmeras virtuais desligadas (ex: OBS)
                const fisicas = cams.filter(c => !/obs|virtual/i.test(c.label || ''));
                const lista = fisicas.length > 0 ? fisicas : cams;
                if (modoDocumento) {
                    const traseira = lista.find(c => /back|traseira|environment/i.test(c.label || ''));
                    return (traseira || lista[0])?.deviceId || '';
                } else {
                    // Para selfie / biometria: prioriza frontal normal (evita ultra-wide que fica preta no iOS)
                    const frontalNormal = lista.find(c => /front|frontal/i.test(c.label || '') && !/ultra|wide|grande|0\.5/i.test(c.label || ''));
                    const qualquerFrontal = lista.find(c => /front|frontal/i.test(c.label || ''));
                    return (frontalNormal || qualquerFrontal || lista[0])?.deviceId || '';
                }
            });
        } catch {
            // ignorar erro de enumeração
        }
    }, [modoDocumento]);

    useEffect(() => {
        if (autoOpen) {
            atualizarListaCameras();
        }
    }, [autoOpen, atualizarListaCameras]);

    const abrirCamera = () => {
        setCameraError(null);
        setCameraReady(false);
        setFallbackMode(false);
        setIsCameraOpen(true);
        atualizarListaCameras();
    };

    const handleUserMedia = () => {
        setCameraReady(true);
        setCameraError(null);
        atualizarListaCameras();
    };

    const handleUserMediaError = (err) => {
        console.warn('Webcam erro:', err);
        if (!fallbackMode) {
            // Fallback: remove restrições estritas de deviceId/resolução
            setFallbackMode(true);
            setSelectedDeviceId('');
            return;
        }
        setCameraReady(false);
        const msg = traduzirErroCamera(err);
        setCameraError(msg);
        enqueueSnackbar(msg, { variant: 'error' });
    };

    const trocarCamera = () => {
        if (devices.length < 2) return;
        const idx = devices.findIndex(d => d.deviceId === selectedDeviceId);
        const next = devices[(idx + 1) % devices.length];
        if (next) {
            setCameraReady(false);
            setCameraError(null);
            setFallbackMode(false);
            setSelectedDeviceId(next.deviceId);
        }
    };

    const videoConstraints = React.useMemo(() => {
        if (fallbackMode) {
            return {
                facingMode: { ideal: modoDocumento ? 'environment' : 'user' }
            };
        }
        const idealW = modoDocumento ? 1280 : 640;
        const idealH = modoDocumento ? 720 : 480;
        if (selectedDeviceId) {
            return {
                deviceId: { ideal: selectedDeviceId },
                width: { ideal: idealW },
                height: { ideal: idealH },
                facingMode: { ideal: modoDocumento ? 'environment' : 'user' }
            };
        }
        return {
            width: { ideal: idealW },
            height: { ideal: idealH },
            facingMode: { ideal: modoDocumento ? 'environment' : 'user' }
        };
    }, [fallbackMode, selectedDeviceId, modoDocumento]);

    const handleCapture = async () => {
        if (!webcamRef.current || !cameraReady) return;
        
        try {
            setLoading(true);
            const imageSrc = webcamRef.current.getScreenshot();
            if (!imageSrc) {
                enqueueSnackbar('A câmera ainda está iniciando. Aguarde a imagem aparecer e tente novamente.', { variant: 'warning' });
                return;
            }

            if (modoDocumento) {
                setImgSrc(imageSrc);
                onPhotoCaptured(imageSrc);
                setIsCameraOpen(false);
                setCameraReady(false);
                enqueueSnackbar('Foto do documento capturada com sucesso.', { variant: 'success' });
                return;
            }
            
            // Bypass manual cropper for webcam: Use Automated Smart Crop
            const validation = await FaceValidator.validate(imageSrc);
            
            if (validation.isValid && validation.croppedBase64) {
                // INSTANT SAVE FOR SELFIES: Skip cropper AND verification dialog
                setImgSrc(validation.croppedBase64);
                onPhotoCaptured(validation.croppedBase64);
                setIsCameraOpen(false);
                setCameraReady(false);
                enqueueSnackbar('Biometria capturada com sucesso.', { variant: 'success' });
            } else {
                enqueueSnackbar(validation.errors[0] || 'Falha na detecção facial. Tente novamente.', { variant: 'error' });
            }
        } catch (err) {
            console.error("Capture Error:", err);
            enqueueSnackbar('Erro ao processar a captura biométrica.', { variant: 'error' });
        } finally {
            setLoading(false);
        }
    };

    const handleFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            if (modoDocumento) {
                setImgSrc(reader.result);
                onPhotoCaptured(reader.result);
                setIsCameraOpen(false);
                return;
            }
            setTempImage(reader.result);
            setCropperOpen(true);
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const handleCropComplete = async (croppedImage) => {
        setLoading(true);
        const validation = await FaceValidator.validate(croppedImage);
        setValidationResult(validation);
        setTempImage(croppedImage);
        setCropperOpen(false);
        setShowVerification(true);
        setLoading(false);
    };

    const handleSavePhoto = () => {
        setImgSrc(tempImage);
        onPhotoCaptured(tempImage);
        setShowVerification(false);
        setIsCameraOpen(false);
    };

    const handleDelete = () => {
        setImgSrc(null);
        onPhotoCaptured(null);
        setTempImage(null);
        setIsCameraOpen(false);
        setCameraReady(false);
        setCameraError(null);
    };

    if (showVerification) {
        return (
            <VerificationDialog
                image={tempImage}
                result={validationResult}
                onSave={handleSavePhoto}
                onRetry={() => setShowVerification(false)}
            />
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 1 }}>

            {/* Container da foto / câmera */}
            <Box sx={{
                position: 'relative',
                width: '100%',
                maxWidth: modoDocumento ? 420 : 260,
                aspectRatio: modoDocumento ? '4 / 3' : '3 / 4',
                bgcolor: NZT ? cores.afundado : 'rgba(0,0,0,0.4)',
                borderRadius: NZT ? '12px' : 1.5,
                border: NZT ? `1px solid ${cores.borda}` : '1px solid rgba(0,212,255,0.15)',
                overflow: 'hidden',
                boxShadow: NZT ? 'none' : '0 4px 24px rgba(0,0,0,0.4)',
            }}>
                {/* Conteúdo */}
                {isCameraOpen ? (
                    <>
                        <Webcam
                            key={fallbackMode ? 'fallback' : (selectedDeviceId || 'default')}
                            audio={false}
                            ref={webcamRef}
                            mirrored={!modoDocumento}
                            playsInline
                            muted
                            screenshotFormat="image/jpeg"
                            screenshotQuality={0.92}
                            forceScreenshotSourceSize={true}
                            videoConstraints={videoConstraints}
                            onUserMedia={handleUserMedia}
                            onUserMediaError={handleUserMediaError}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        {!cameraReady && !cameraError && (
                            <Box sx={{
                                position: 'absolute', inset: 0, zIndex: 5,
                                bgcolor: 'rgba(5, 11, 24, 0.78)',
                                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                gap: 1.5, p: 2, textAlign: 'center'
                            }}>
                                <CircularProgress size={28} sx={{ color: cores.primaria }} />
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                                    Iniciando câmera...
                                </Typography>
                            </Box>
                        )}
                        {cameraError && (
                            <Box sx={{
                                position: 'absolute', inset: 0, zIndex: 6,
                                bgcolor: 'rgba(5, 11, 24, 0.92)',
                                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                gap: 1.5, p: 2, textAlign: 'center'
                            }}>
                                <Typography variant="caption" sx={{ color: '#FF8A80', lineHeight: 1.4 }}>
                                    {cameraError}
                                </Typography>
                                <Stack direction="row" spacing={1} flexWrap="wrap" justifyContent="center" sx={{ mt: 1, gap: 1 }}>
                                    <Button size="small" variant="outlined" onClick={abrirCamera} sx={{ color: cores.primaria, borderColor: cores.primaria, fontSize: '0.75rem' }}>
                                        Tentar novamente
                                    </Button>
                                    <Button size="small" variant="contained" component="label" sx={{ bgcolor: cores.primaria, color: textoSobre(cores.primaria), fontSize: '0.75rem', fontWeight: 700, '&:hover': { bgcolor: tom(cores.primaria, 0.85) } }}>
                                        Câmera do celular
                                        <input
                                            type="file"
                                            hidden
                                            accept="image/*"
                                            capture={modoDocumento ? 'environment' : 'user'}
                                            onChange={handleFileUpload}
                                        />
                                    </Button>
                                </Stack>
                            </Box>
                        )}
                    </>
                ) : imgSrc ? (
                    <Box
                        component="img"
                        src={imgSrc}
                        alt="Foto do participante"
                        sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                ) : (
                    <Box sx={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: NZT ? cores.textoSecundario : 'rgba(255,255,255,0.12)',
                        gap: 1,
                    }}>
                        <svg width="56" height="56" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                            <circle cx="12" cy="7" r="4" />
                        </svg>
                        <Typography variant="caption" sx={{ color: NZT ? cores.textoSecundario : 'rgba(255,255,255,0.2)', fontSize: '0.75rem' }}>
                            Sem foto
                        </Typography>
                    </Box>
                )}

                {/* Máscara oval (apenas para captura facial) */}
                {!modoDocumento && <FaceMask active={isCameraOpen && cameraReady} />}

                {/* Spinner de processamento */}
                {loading && (
                    <Box sx={{
                        position: 'absolute', inset: 0, zIndex: 10,
                        bgcolor: 'rgba(0,0,0,0.6)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                        <CircularProgress size={32} thickness={3} sx={{ color: 'primary.main' }} />
                    </Box>
                )}
            </Box>

            {/* Seletor de câmera quando houver mais de 1 câmera no PC */}
            {isCameraOpen && devices.length > 1 && (
                <Select
                    size="small"
                    value={selectedDeviceId}
                    onChange={(e) => {
                        setCameraReady(false);
                        setCameraError(null);
                        setFallbackMode(false);
                        setSelectedDeviceId(e.target.value);
                    }}
                    sx={{
                        mt: 1.5,
                        maxWidth: 260,
                        width: '100%',
                        height: 32,
                        fontSize: '0.75rem',
                        color: cores.textoForte,
                        bgcolor: 'rgba(0,0,0,0.35)',
                        '.MuiOutlinedInput-notchedOutline': { borderColor: tom(cores.primaria, 0.25) }
                    }}
                >
                    {devices.map((d, idx) => (
                        <MenuItem key={d.deviceId || idx} value={d.deviceId} sx={{ fontSize: '0.75rem' }}>
                            {d.label || `Câmera ${idx + 1}`}
                        </MenuItem>
                    ))}
                </Select>
            )}

            {/* Barra de ações */}
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                {!isCameraOpen ? (
                    <Tooltip title="Abrir câmera" placement="bottom">
                        <IconButton
                            onClick={abrirCamera}
                            size="medium"
                            sx={{
                                color: 'primary.main',
                                bgcolor: tom(cores.primaria, 0.08),
                                border: '1px solid rgba(0,212,255,0.2)',
                                '&:hover': { bgcolor: tom(cores.primaria, 0.16) },
                            }}
                        >
                            <VideoIcon />
                        </IconButton>
                    </Tooltip>
                ) : (
                    <>
                        <Tooltip title="Tirar foto" placement="bottom">
                            <span>
                                <IconButton
                                    onClick={handleCapture}
                                    disabled={!cameraReady || loading}
                                    size="medium"
                                    sx={{
                                        color: cores.sucesso,
                                        bgcolor: 'rgba(0,255,136,0.08)',
                                        border: '1px solid rgba(0,255,136,0.25)',
                                        '&:hover': { bgcolor: 'rgba(0,255,136,0.16)' },
                                        '&.Mui-disabled': { opacity: 0.35 },
                                    }}
                                >
                                    <CameraIcon />
                                </IconButton>
                            </span>
                        </Tooltip>
                        {devices.length > 1 && (
                            <Tooltip title="Trocar câmera" placement="bottom">
                                <IconButton
                                    onClick={trocarCamera}
                                    size="medium"
                                    sx={{
                                        color: cores.primaria,
                                        bgcolor: tom(cores.primaria, 0.08),
                                        border: '1px solid rgba(0,212,255,0.2)',
                                        '&:hover': { bgcolor: tom(cores.primaria, 0.16) },
                                    }}
                                >
                                    <SwitchCameraIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                    </>
                )}

                {/* Disparo direto com a câmera nativa do aparelho */}
                <Tooltip title="Tirar foto com câmera do celular ou tablet" placement="bottom">
                    <IconButton
                        component="label"
                        size="medium"
                        sx={{
                            color: cores.primaria,
                            bgcolor: tom(cores.primaria, 0.08),
                            border: '1px solid rgba(0,212,255,0.25)',
                            '&:hover': { bgcolor: tom(cores.primaria, 0.16) },
                        }}
                    >
                        <input
                            type="file"
                            hidden
                            accept="image/*"
                            capture={modoDocumento ? 'environment' : 'user'}
                            onChange={handleFileUpload}
                        />
                        <AddAPhotoIcon />
                    </IconButton>
                </Tooltip>

                <Tooltip title="Enviar arquivo" placement="bottom">
                    <IconButton
                        component="label"
                        size="medium"
                        sx={{
                            color: 'text.secondary',
                            bgcolor: 'rgba(255,255,255,0.04)',
                            border: '1px solid rgba(255,255,255,0.1)',
                            '&:hover': { bgcolor: 'rgba(255,255,255,0.08)', color: 'text.primary' },
                        }}
                    >
                        <input type="file" hidden accept="image/*" onChange={handleFileUpload} />
                        <UploadIcon />
                    </IconButton>
                </Tooltip>

                <Tooltip title="Remover foto" placement="bottom">
                    <span>
                        <IconButton
                            onClick={handleDelete}
                            disabled={!imgSrc && !isCameraOpen}
                            size="medium"
                            sx={{
                                color: 'error.main',
                                bgcolor: 'rgba(255,51,102,0.05)',
                                border: '1px solid rgba(255,51,102,0.15)',
                                '&:hover': { bgcolor: 'rgba(255,51,102,0.12)' },
                                '&.Mui-disabled': { opacity: 0.3 },
                            }}
                        >
                            <DeleteIcon />
                        </IconButton>
                    </span>
                </Tooltip>
            </Stack>

            {/* Status */}
            <Typography variant="caption" sx={{
                mt: 1.5,
                color: imgSrc ? cores.sucesso : 'text.disabled',
                fontWeight: imgSrc ? 600 : 400,
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                transition: 'color 0.3s',
            }}>
                {imgSrc
                    ? <><CheckIcon sx={{ fontSize: 14 }} /> Foto vinculada</>
                    : 'Nenhuma foto cadastrada'
                }
            </Typography>

            <FaceCropper
                open={cropperOpen}
                image={tempImage}
                onClose={() => setCropperOpen(false)}
                onCropComplete={handleCropComplete}
            />
        </Box>
    );
};

export default PhotoCapture;
