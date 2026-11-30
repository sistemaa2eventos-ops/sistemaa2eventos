import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Box, Button, CircularProgress, Dialog, DialogContent, Typography, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Cameraswitch as TrocarIcon } from '@mui/icons-material';
import TituloModal from './TituloModal';
import useFecharComVoltar from '../../hooks/useFecharComVoltar';

// Formatos suportados para leitura de pulseiras, crachás e ingressos (QR Code e Códigos de Barras)
// Só QR e os códigos de barras usados nas pulseiras. EAN/UPC/ITF geram leituras falsas em texturas.
const FORMATOS_SUPORTADOS = [
    Html5QrcodeSupportedFormats?.QR_CODE,
    Html5QrcodeSupportedFormats?.CODE_128,
    Html5QrcodeSupportedFormats?.CODE_39
].filter((f) => f !== undefined);

// Leitura mais curta que isso é tratada como ruído (código lido pela metade)
const TAMANHO_MINIMO_CODIGO = 4;

// Mensagem que a pessoa entende para cada falha do getUserMedia
const mensagemErro = (err) => {
    const nome = err?.name || '';
    const texto = String(err?.message || err || '');
    if (nome === 'NotAllowedError' || /permission|denied/i.test(texto)) {
        return 'Acesso à câmera bloqueado. Libere a permissão de câmera para este site nas configurações do navegador ou aparelho e tente novamente.';
    }
    if (nome === 'NotFoundError' || /not found|no camera|requested device/i.test(texto)) {
        return 'Nenhuma câmera encontrada neste aparelho.';
    }
    if (nome === 'NotReadableError' || /in use|could not start/i.test(texto)) {
        return 'A câmera está em uso por outro aplicativo ou falhou ao inicializar. Feche outros apps e tente novamente.';
    }
    if (nome === 'OverconstrainedError' || /overconstrained/i.test(texto)) {
        return 'A câmera selecionada não suporta a resolução configurada. Tente alternar para a outra câmera.';
    }
    if (typeof window !== 'undefined' && !window.isSecureContext) {
        return 'A câmera só funciona em conexão segura (HTTPS ou localhost).';
    }
    return `Não foi possível abrir a câmera (${texto || 'erro desconhecido'}).`;
};

/**
 * Quadro da câmera: só existe enquanto o modal está aberto, então o <div> já está na
 * página quando o leitor começa (o html5-qrcode procura o elemento pelo id).
 */
const AreaLeitura = ({ frontal, onLeitura, onErro }) => {
    const idBruto = useId();
    const id = `leitor-qr-${idBruto.replace(/[^a-zA-Z0-9]/g, '')}`;
    const [abrindo, setAbrindo] = useState(true);
    const leituraRef = useRef(onLeitura);
    const erroRef = useRef(onErro);
    leituraRef.current = onLeitura;
    erroRef.current = onErro;

    useEffect(() => {
        const configLeitor = {
            experimentalFeatures: { useBarCodeDetectorIfSupported: true },
            verbose: false
        };
        if (FORMATOS_SUPORTADOS.length > 0) {
            configLeitor.formatsToSupport = FORMATOS_SUPORTADOS;
        }
        const leitor = new Html5Qrcode(id, configLeitor);
        let lido = false;
        let ativo = true;
        let falhou = false;

        const qrBoxConfig = (largura, altura) => {
            const w = Math.max(180, Math.floor(largura * 0.82));
            const h = Math.max(140, Math.floor(Math.min(largura, altura) * 0.6));
            return { width: w, height: h };
        };

        const aoDetectar = (texto) => {
            if (lido) return;
            const limpo = String(texto || '').trim();
            if (limpo.length < TAMANHO_MINIMO_CODIGO) return;
            lido = true;
            leituraRef.current(limpo);
        };

        const inicio = (async () => {
            try {
                await leitor.start(
                    { facingMode: frontal ? 'user' : 'environment' },
                    { fps: 15, qrbox: qrBoxConfig },
                    aoDetectar,
                    () => {}
                );
                if (ativo) setAbrindo(false);
            } catch (errInicial) {
                // Fallback: enumera câmeras físicas e conecta diretamente pelo deviceId
                try {
                    const cameras = await Html5Qrcode.getCameras();
                    if (cameras && cameras.length > 0) {
                        const camAlvo = frontal
                            ? (cameras.find(c => /front|frontal|user/i.test(c.label)) || cameras[0])
                            : (cameras.find(c => /back|traseira|environment/i.test(c.label)) || cameras[0]);
                        await leitor.start(
                            camAlvo.id,
                            { fps: 15, qrbox: qrBoxConfig },
                            aoDetectar,
                            () => {}
                        );
                        if (ativo) setAbrindo(false);
                        return;
                    }
                } catch {
                    // Mantém erro inicial
                }
                falhou = true;
                if (ativo) erroRef.current(mensagemErro(errInicial));
            }
        })();

        return () => {
            ativo = false;
            inicio
                .then(() => (falhou ? null : leitor.stop()))
                .catch(() => {})
                .finally(() => { try { leitor.clear(); } catch { /* já limpo */ } });
        };
    }, [id, frontal]);

    return (
        <Box sx={{ position: 'relative', width: '100%', maxWidth: 480, mx: 'auto', borderRadius: 1.5, overflow: 'hidden', bgcolor: '#000', minHeight: 240 }}>
            <div id={id} style={{ width: '100%' }} />
            {abrindo && (
                <Box sx={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5, color: 'rgba(255,255,255,0.75)' }}>
                    <CircularProgress size={28} color="inherit" />
                    <Typography variant="body2">Abrindo a câmera…</Typography>
                </Box>
            )}
        </Box>
    );
};

/**
 * Leitura de QR code / código de barras pela câmera do aparelho.
 * No celular abre em tela cheia com a câmera traseira; lê um código, chama onLeitura e fecha.
 */
const LeitorQrCamera = ({
    open,
    onClose,
    onLeitura,
    titulo = 'Ler pela câmera',
    instrucao = 'Aponte a câmera para o QR code ou código de barras da pulseira ou do crachá.'
}) => {
    const theme = useTheme();
    const celular = useMediaQuery(theme.breakpoints.down('md'));
    const [frontal, setFrontal] = useState(false);
    const [erro, setErro] = useState('');
    useFecharComVoltar(open, onClose);

    useEffect(() => {
        if (open) setErro('');
    }, [open]);

    const aoLer = (texto) => {
        if (!texto) return;
        onClose();
        onLeitura(texto);
    };

    return (
        <Dialog open={open} onClose={onClose} fullScreen={celular} fullWidth maxWidth="sm">
            <TituloModal titulo={titulo} subtitulo={instrucao} onFechar={onClose} />
            <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '16px !important' }}>
                {erro ? (
                    <Box sx={{ p: 2, borderRadius: 1.5, border: '1px solid rgba(255,51,102,0.4)', bgcolor: 'rgba(255,51,102,0.08)' }}>
                        <Typography variant="body2" sx={{ color: '#FF8FA8' }}>{erro}</Typography>
                    </Box>
                ) : (
                    open && <AreaLeitura key={frontal ? 'frontal' : 'traseira'} frontal={frontal} onLeitura={aoLer} onErro={setErro} />
                )}
                <Box sx={{ display: 'flex', gap: 1.5, justifyContent: 'center', flexWrap: 'wrap', mt: 'auto' }}>
                    {erro ? (
                        <Button variant="outlined" onClick={() => setErro('')} sx={{ minHeight: 44, textTransform: 'none' }}>
                            Tentar de novo
                        </Button>
                    ) : (
                        <Button variant="outlined" startIcon={<TrocarIcon />} onClick={() => setFrontal(f => !f)} sx={{ minHeight: 44, textTransform: 'none' }}>
                            {frontal ? 'Usar câmera traseira' : 'Usar câmera frontal'}
                        </Button>
                    )}
                    <Button onClick={onClose} sx={{ minHeight: 44, textTransform: 'none', color: 'text.secondary' }}>
                        Cancelar
                    </Button>
                </Box>
            </DialogContent>
        </Dialog>
    );
};

export default LeitorQrCamera;
