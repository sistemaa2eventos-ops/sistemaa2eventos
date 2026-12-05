import React, { useRef, useState } from 'react';
import { Box, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import EditIcon from '@mui/icons-material/Edit';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import LinkIcon from '@mui/icons-material/Link';
import { useSnackbar } from 'notistack';
import api from '../../../services/api';
import { cores, tom } from '../../../styles/tokens';
import { branco } from '../../../utils/corLegada';
import EditorImagemDialog from './EditorImagemDialog';
import { carregarImagem, lerArquivo, reduzirOriginal } from './desenhoImagem';

const TIPOS_ACEITOS = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_ARQUIVO_MB = 15;
const xadrez = 'repeating-conic-gradient(#d9d9d9 0% 25%, #ffffff 0% 50%) 50% / 14px 14px';

/** Envia uma imagem (data URL) e devolve o link público. */
async function enviar(tipo, dataUrl) {
    const { data } = await api.post('/eventos/identidade/imagem', { tipo, imagem_base64: dataUrl }, { timeout: 60000 });
    const url = data?.data?.url;
    if (!url) throw new Error('O servidor não devolveu o link da imagem.');
    return url;
}

/**
 * Logo ou capa do evento: arrastar o arquivo para dentro, clicar para escolher, colar (Ctrl+V)
 * ou informar um link. Toda imagem enviada passa pelo editor (recortar, mover, zoom, girar...).
 * O original fica guardado para editar de novo sem perder qualidade.
 */
const CampoImagemEvento = ({ tipo = 'logo', rotulo, ajuda, valor, original, onChange }) => {
    const { enqueueSnackbar } = useSnackbar();
    const inputRef = useRef(null);
    const [arrastando, setArrastando] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [editor, setEditor] = useState(null); // { src, originalNovo: {dataUrl} | null }
    const [mostrarLink, setMostrarLink] = useState(false);

    const abrirArquivo = async (arquivo) => {
        if (!arquivo) return;
        if (!TIPOS_ACEITOS.includes(arquivo.type)) {
            enqueueSnackbar('Use uma imagem PNG, JPG ou WEBP.', { variant: 'warning' });
            return;
        }
        if (arquivo.size > MAX_ARQUIVO_MB * 1024 * 1024) {
            enqueueSnackbar(`A imagem tem mais de ${MAX_ARQUIVO_MB} MB. Reduza e tente de novo.`, { variant: 'warning' });
            return;
        }
        try {
            const dataUrl = await lerArquivo(arquivo);
            const img = await carregarImagem(dataUrl);
            // Original reduzido (até 2400 px) para poder editar de novo depois
            setEditor({ src: dataUrl, originalNovo: reduzirOriginal(img, 2400, arquivo.type) });
        } catch (e) {
            enqueueSnackbar(e.message || 'Não foi possível abrir a imagem.', { variant: 'error' });
        }
    };

    const aplicar = async ({ dataUrl }) => {
        setEnviando(true);
        try {
            const url = await enviar(tipo, dataUrl);
            let urlOriginal = original || null;
            if (editor?.originalNovo) {
                urlOriginal = await enviar(`${tipo}_original`, editor.originalNovo).catch(() => null);
            }
            onChange?.({ url, original: urlOriginal });
            setEditor(null);
            enqueueSnackbar(tipo === 'logo' ? 'Logo pronto. Clique em "Salvar" para gravar no evento.' : 'Capa pronta. Clique em "Salvar" para gravar no evento.', { variant: 'success' });
        } catch (e) {
            enqueueSnackbar(e.response?.data?.error || e.message || 'Falha ao enviar a imagem.', { variant: 'error' });
            throw e;
        } finally {
            setEnviando(false);
        }
    };

    const aoSoltar = (e) => {
        e.preventDefault();
        setArrastando(false);
        const arquivo = [...(e.dataTransfer?.files || [])].find(f => f.type.startsWith('image/'));
        if (arquivo) abrirArquivo(arquivo);
        else enqueueSnackbar('Solte um arquivo de imagem (PNG, JPG ou WEBP).', { variant: 'info' });
    };

    const aoColar = (e) => {
        const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith('image/'));
        if (item) {
            e.preventDefault();
            abrirArquivo(item.getAsFile());
        }
    };

    const capa = tipo === 'banner';

    return (
        <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>{rotulo}</Typography>
            <Box
                role="button"
                tabIndex={0}
                aria-label={valor ? `${rotulo}: clique para trocar a imagem` : `${rotulo}: clique ou arraste uma imagem`}
                onClick={() => !enviando && inputRef.current?.click()}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inputRef.current?.click(); } }}
                onDragOver={(e) => { e.preventDefault(); setArrastando(true); }}
                onDragEnter={(e) => { e.preventDefault(); setArrastando(true); }}
                onDragLeave={() => setArrastando(false)}
                onDrop={aoSoltar}
                onPaste={aoColar}
                sx={{
                    position: 'relative',
                    borderRadius: 1.5,
                    border: `2px dashed ${arrastando ? cores.primaria : branco(0.2)}`,
                    bgcolor: arrastando ? tom(cores.primaria, 0.1) : branco(0.02),
                    cursor: enviando ? 'progress' : 'pointer',
                    overflow: 'hidden',
                    transition: 'border-color .15s ease, background-color .15s ease',
                    aspectRatio: capa ? '3 / 1' : undefined,
                    minHeight: capa ? 96 : 140,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    '&:hover, &:focus-visible': { borderColor: cores.primaria, outline: 'none' }
                }}
            >
                {valor ? (
                    capa ? (
                        <Box component="img" src={valor} alt="Capa do evento" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                        <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                            <Box sx={{ background: xadrez, borderRadius: 1, p: 1, display: 'inline-flex' }}>
                                <Box component="img" src={valor} alt="Logo do evento" sx={{ maxHeight: 110, maxWidth: '100%', display: 'block' }} />
                            </Box>
                        </Box>
                    )
                ) : (
                    <Stack alignItems="center" spacing={0.5} sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
                        <CloudUploadIcon sx={{ fontSize: 32, color: arrastando ? cores.primaria : 'inherit' }} />
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {arrastando ? 'Solte a imagem aqui' : 'Arraste a imagem para cá ou clique para escolher'}
                        </Typography>
                        <Typography variant="caption">PNG, JPG ou WEBP · também aceita Ctrl+V</Typography>
                    </Stack>
                )}
                {enviando && (
                    <Box sx={{ position: 'absolute', inset: 0, bgcolor: 'rgba(0,0,0,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <CircularProgress size={28} />
                    </Box>
                )}
            </Box>
            <input
                ref={inputRef}
                type="file"
                accept={TIPOS_ACEITOS.join(',')}
                hidden
                onChange={(e) => { abrirArquivo(e.target.files?.[0]); e.target.value = ''; }}
            />
            {ajuda && <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', mt: 0.5 }}>{ajuda}</Typography>}
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} sx={{ mt: 1 }}>
                <Button size="small" variant="outlined" startIcon={<CloudUploadIcon />} onClick={() => inputRef.current?.click()} disabled={enviando}>
                    {valor ? 'Trocar' : 'Enviar arquivo'}
                </Button>
                {valor && (
                    <Button size="small" variant="outlined" startIcon={<EditIcon />} disabled={enviando}
                        onClick={() => setEditor({ src: original || valor, originalNovo: null })}>
                        Editar
                    </Button>
                )}
                <Button size="small" variant={mostrarLink ? 'contained' : 'text'} startIcon={<LinkIcon />} onClick={() => setMostrarLink(v => !v)} aria-pressed={mostrarLink}>
                    Usar link
                </Button>
                {valor && (
                    <Button size="small" color="error" startIcon={<DeleteOutlineIcon />} disabled={enviando}
                        onClick={() => onChange?.({ url: '', original: '' })}>
                        Remover
                    </Button>
                )}
            </Stack>
            {mostrarLink && (
                <TextField
                    size="small"
                    fullWidth
                    sx={{ mt: 1 }}
                    label="Link da imagem (https)"
                    value={valor || ''}
                    onChange={(e) => onChange?.({ url: e.target.value, original: '' })}
                    placeholder="https://..."
                />
            )}
            <EditorImagemDialog
                open={!!editor}
                src={editor?.src}
                tipo={tipo}
                onClose={() => !enviando && setEditor(null)}
                onAplicar={aplicar}
            />
        </Box>
    );
};

export default CampoImagemEvento;
