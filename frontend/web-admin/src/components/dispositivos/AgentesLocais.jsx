import React, { useState } from 'react';
import {
    Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
    Stack, TextField, Tooltip, Typography
} from '@mui/material';
import {
    Add as AddIcon, ContentCopy as CopyIcon, Delete as DeleteIcon, Hub as AgentIcon, Monitor as CentralIcon,
    RestartAlt as ReiniciarIcon, PauseCircleOutline as PausarIcon, PlayCircleOutline as RetomarIcon, MenuBook as ManualIcon
} from '@mui/icons-material';
import CentralAcesso from './CentralAcesso';
import { useSnackbar } from 'notistack';
import { Link as RouterLink } from 'react-router-dom';
import api from '../../services/api';
import { useConfirmacao } from '../../contexts/ConfirmacaoContext';

import { botaoSecundario, cores, tom } from '../../styles/tokens';
import { branco, preto, textoSobre } from '../../utils/corLegada';
const CYAN = cores.primaria;

/**
 * Agentes locais: programa instalado num computador da rede do evento que liga
 * os leitores faciais ao servidor na nuvem (cadastro de faces, configuração, snapshot) e repassa
 * as chamadas das câmeras ao motor de IA facial local.
 * @param {{ agentes: Array, onChange: () => void }} props
 */
const AgentesLocais = ({ agentes = [], onChange }) => {
    const confirmar = useConfirmacao();
    const { enqueueSnackbar } = useSnackbar();
    const [novoAberto, setNovoAberto] = useState(false);
    const [nome, setNome] = useState('');
    const [criado, setCriado] = useState(null);
    const [salvando, setSalvando] = useState(false);
    const [centralDe, setCentralDe] = useState(null);
    const [ocupado, setOcupado] = useState(null); // `${id}:reiniciar` | `${id}:pausa`

    // Reiniciar o PC do evento pelo painel: o mesmo que rodar ligar-ia-facial.bat no PC
    const reiniciar = async (agente) => {
        const ok = await confirmar({
            titulo: 'Reiniciar o PC do evento',
            mensagem: `Reiniciar o agente e o motor de IA de "${agente.nome}"? Câmeras, vídeo e IA param por cerca de 30 segundos e voltam com a versão que está no PC. Os leitores podem ficar alguns segundos sem resposta.`,
            textoConfirmar: 'Reiniciar'
        });
        if (!ok) return;
        setOcupado(`${agente.id}:reiniciar`);
        try {
            await api.post(`/agentes/${agente.id}/reiniciar`, {}, { hideDefaultError: true });
            enqueueSnackbar('Reiniciando o PC do evento. Ele volta a aparecer como conectado em até 30 segundos.', { variant: 'info' });
            [5000, 20000, 40000].forEach((ms) => setTimeout(() => onChange?.(), ms));
        } catch (err) {
            enqueueSnackbar(err.response?.data?.error || 'Não foi possível reiniciar o PC do evento.', { variant: 'error' });
        } finally {
            setOcupado(null);
        }
    };

    // Pausa: câmeras, vídeo, gravação, IA e Central desligados; leitores e a ligação com o painel continuam
    const alternarPausa = async (agente) => {
        const pausar = !agente.pausado;
        const ok = await confirmar(pausar ? {
            titulo: 'Pausar o PC do evento',
            mensagem: `Pausar "${agente.nome}"? Câmeras, vídeo, gravação, IA e Central ficam desligados até você retomar, mesmo se o PC reiniciar. Os leitores continuam funcionando.`,
            textoConfirmar: 'Pausar'
        } : {
            titulo: 'Retomar o PC do evento',
            mensagem: `Ligar de novo câmeras, vídeo, gravação, IA e Central de "${agente.nome}"?`,
            textoConfirmar: 'Retomar'
        });
        if (!ok) return;
        setOcupado(`${agente.id}:pausa`);
        try {
            await api.post(`/agentes/${agente.id}/pausa`, { pausado: pausar }, { hideDefaultError: true, timeout: 40000 });
            enqueueSnackbar(pausar ? 'PC do evento em pausa. Os leitores continuam funcionando.' : 'PC do evento retomado: câmeras e IA voltando.', { variant: 'success' });
            onChange?.();
        } catch (err) {
            enqueueSnackbar(err.response?.data?.error || 'Não foi possível mudar a pausa do PC do evento.', { variant: 'error' });
        } finally {
            setOcupado(null);
        }
    };

    const criar = async () => {
        if (!nome.trim()) return;
        setSalvando(true);
        try {
            const resp = await api.post('/agentes', { nome: nome.trim() });
            setCriado(resp.data?.data);
            onChange?.();
        } catch (err) {
            enqueueSnackbar(err.response?.data?.error || 'Erro ao criar agente.', { variant: 'error' });
        } finally {
            setSalvando(false);
        }
    };

    const desativar = async (agente) => {
        if (!(await confirmar({ titulo: 'Desativar agente', mensagem: `Desativar o agente "${agente.nome}"? O token dele deixa de funcionar.`, textoConfirmar: 'Desativar' }))) return;
        try {
            await api.delete(`/agentes/${agente.id}`);
            enqueueSnackbar('Agente desativado.', { variant: 'success' });
            onChange?.();
        } catch {
            enqueueSnackbar('Erro ao desativar agente.', { variant: 'error' });
        }
    };

    const fechar = () => { setNovoAberto(false); setCriado(null); setNome(''); };
    const copiar = (texto) => { navigator.clipboard.writeText(texto); enqueueSnackbar('Copiado!', { variant: 'success', autoHideDuration: 1500 }); };
    const envExemplo = criado ? `VPS_URL=${(import.meta.env.VITE_API_URL || window.location.origin).replace(/\/api$/, '')}\nAGENT_TOKEN=${criado.token}\nAGENT_NAME=${criado.nome}` : '';

    const ativos = agentes.filter(a => a.ativo !== false);

    return (
        <Box sx={{ mb: 3, p: { xs: 1.5, sm: 2 }, borderRadius: 1.5, border: `1px solid ${CYAN}33`, bgcolor: tom(cores.primaria, 0.03) }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} spacing={1} sx={{ mb: ativos.length ? 1.5 : 0 }}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <AgentIcon sx={{ color: CYAN, fontSize: { xs: 22, sm: 26 }, flexShrink: 0 }} />
                    <Box>
                        <Typography sx={{ color: cores.textoForte, fontWeight: 700, fontSize: { xs: '0.9375rem', sm: '1rem' } }}>Agentes locais</Typography>
                        <Typography variant="caption" sx={{ color: branco(0.55), display: 'block', fontSize: { xs: '0.72rem', sm: '0.75rem' } }}>
                            Necessário quando o servidor está na nuvem: liga os leitores, as câmeras e a IA facial da rede do evento ao sistema.
                        </Typography>
                    </Box>
                </Stack>
                <Stack direction="row" spacing={1} sx={{ alignSelf: { xs: 'flex-end', sm: 'center' }, flexShrink: 0 }}>
                    <Button size="small" startIcon={<ManualIcon />} component={RouterLink} to="/manual-pc-evento" sx={{ color: CYAN }}>Manual do PC</Button>
                    <Button size="small" startIcon={<AddIcon />} onClick={() => setNovoAberto(true)} sx={{ color: CYAN }}>Novo agente</Button>
                </Stack>
            </Stack>

            <Stack spacing={1}>
                {ativos.map(a => (
                    <Box key={a.id}
                        sx={{
                            p: { xs: 1.25, sm: 1.5 },
                            borderRadius: 1.5,
                            bgcolor: branco(0.03),
                            border: `1px solid ${cores.borda}`
                        }}>
                        <Box sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 1
                        }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flex: 1 }}>
                                <Chip size="small" label={!a.conectado ? 'DESCONECTADO' : a.pausado ? 'EM PAUSA' : 'CONECTADO'}
                                    sx={{
                                        fontWeight: 700,
                                        fontSize: '0.75rem',
                                        height: 22,
                                        bgcolor: tom(!a.conectado ? cores.erro : a.pausado ? cores.alerta : cores.sucesso, 0.15),
                                        color: !a.conectado ? cores.erro : a.pausado ? cores.alerta : cores.sucesso,
                                        flexShrink: 0
                                    }} />
                                <Typography sx={{ color: cores.textoForte, fontWeight: 700, fontSize: { xs: '0.8125rem', sm: '0.875rem' } }} noWrap>
                                    {a.nome}
                                </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.5, flexShrink: 0 }}>
                                {a.conectado && (
                                    <>
                                        <Tooltip title={a.controle_remoto ? 'Reinicia o agente e o motor de IA deste PC (o mesmo que rodar ligar-ia-facial.bat)' : 'Agente antigo: no PC do evento, rode ligar-ia-facial.bat uma vez para liberar este botão'}>
                                            <span>
                                                <Button size="small" disabled={!a.controle_remoto || !!ocupado} onClick={() => reiniciar(a)}
                                                    startIcon={ocupado === `${a.id}:reiniciar` ? <CircularProgress size={14} color="inherit" /> : <ReiniciarIcon sx={{ fontSize: 16 }} />}
                                                    sx={{ color: CYAN, fontSize: '0.75rem', py: 0.25, px: 1, minWidth: 0, minHeight: { xs: 44, sm: 0 } }}>
                                                    Reiniciar
                                                </Button>
                                            </span>
                                        </Tooltip>
                                        <Tooltip title={!a.controle_remoto ? 'Agente antigo: no PC do evento, rode ligar-ia-facial.bat uma vez para liberar este botão'
                                            : a.pausado ? 'Liga de novo câmeras, vídeo, gravação, IA e Central' : 'Desliga câmeras, vídeo, gravação, IA e Central; os leitores continuam'}>
                                            <span>
                                                <Button size="small" disabled={!a.controle_remoto || !!ocupado} onClick={() => alternarPausa(a)}
                                                    startIcon={ocupado === `${a.id}:pausa` ? <CircularProgress size={14} color="inherit" />
                                                        : a.pausado ? <RetomarIcon sx={{ fontSize: 16 }} /> : <PausarIcon sx={{ fontSize: 16 }} />}
                                                    sx={{ color: a.pausado ? cores.sucesso : cores.alerta, fontSize: '0.75rem', py: 0.25, px: 1, minWidth: 0, minHeight: { xs: 44, sm: 0 } }}>
                                                    {a.pausado ? 'Retomar' : 'Pausar'}
                                                </Button>
                                            </span>
                                        </Tooltip>
                                    </>
                                )}
                                {a.conectado && (
                                    <Tooltip title={a.central_pelo_painel ? 'Quem pode abrir a Central de Monitoramento deste PC' : 'Agente antigo: no PC do evento, rode ligar-ia-facial.bat para escolher aqui'}>
                                        <span>
                                            <Button size="small" startIcon={<CentralIcon sx={{ fontSize: 16 }} />} disabled={!a.central_pelo_painel}
                                                onClick={() => setCentralDe(a)} sx={{ color: CYAN, fontSize: '0.75rem', py: 0.25, px: 1, minWidth: 0 }}>
                                                Central
                                            </Button>
                                        </span>
                                    </Tooltip>
                                )}
                                <Tooltip title="Desativar agente">
                                    <IconButton size="small" onClick={() => desativar(a)} sx={{ color: cores.erro, p: 0.5 }}>
                                        <DeleteIcon sx={{ fontSize: 18 }} />
                                    </IconButton>
                                </Tooltip>
                            </Box>
                        </Box>
                        <Typography variant="caption" sx={{ color: branco(0.55), display: 'block', mt: 0.75, fontSize: '0.72rem', wordBreak: 'break-word', lineHeight: 1.4 }}>
                            {a.dispositivos?.length ? `Leitores: ${a.dispositivos.map(d => d.nome).join(', ')}` : 'Nenhum leitor vinculado'}
                            {a.versao && ` · agente ${a.versao}`}
                            {a.last_connected_at && ` · última conexão ${new Date(a.last_connected_at).toLocaleString('pt-BR')}`}
                        </Typography>
                        {!a.conectado && (
                            <Typography variant="caption" sx={{ color: cores.textoSecundario, display: 'block', mt: 0.5, lineHeight: 1.4 }}>
                                Desconectado, o painel não alcança este PC. Para ligar: no PC do evento, rode ligar-ia-facial.bat
                                (ou instale a tarefa automática, que liga tudo sozinho quando o Windows abre).
                            </Typography>
                        )}
                    </Box>
                ))}
            </Stack>

            <CentralAcesso agente={centralDe} onClose={() => setCentralDe(null)} />

            <Dialog open={novoAberto} onClose={fechar} maxWidth="sm" fullWidth>
                <DialogTitle sx={{ color: CYAN, fontWeight: 700 }}>Novo agente local</DialogTitle>
                <DialogContent>
                    {!criado ? (
                        <TextField autoFocus fullWidth size="small" label="Nome (ex.: notebook portaria)" value={nome}
                            onChange={(e) => setNome(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && criar()} sx={{ mt: 1 }} />
                    ) : (
                        <Stack spacing={2} sx={{ mt: 1 }}>
                            <Alert severity="warning">
                                Copie agora: o token é exibido <b>uma única vez</b>.
                            </Alert>
                            <Box sx={{ position: 'relative', p: 1.5, borderRadius: 1, bgcolor: preto(0.4), fontFamily: '"Inter", sans-serif', fontSize: '0.75rem', color: cores.textoForte, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                                {envExemplo}
                                <IconButton size="small" onClick={() => copiar(envExemplo)} sx={{ position: 'absolute', top: 4, right: 4, color: CYAN }}>
                                    <CopyIcon fontSize="small" />
                                </IconButton>
                            </Box>
                            <Typography variant="body2" sx={{ color: branco(0.75) }}>
                                No computador da rede do evento (com Node.js 18+): copie a pasta <code>backend/agent-local</code>,
                                salve o texto acima no arquivo <code>.env</code>, rode <code>npm install</code> e depois <code>npm start</code>.
                                Em seguida, edite cada leitor e escolha este agente em <b>Conexão</b>. As câmeras do evento usam
                                este agente automaticamente; no servidor com a IA facial, basta abrir <code>ligar-ia-facial.bat</code>.
                            </Typography>
                        </Stack>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={fechar} sx={botaoSecundario}>{criado ? 'Concluir' : 'Cancelar'}</Button>
                    {!criado && (
                        <Button onClick={criar} variant="contained" disabled={salvando || !nome.trim()} sx={{ background: CYAN, color: textoSobre(CYAN), fontWeight: 700 }}>
                            Gerar token
                        </Button>
                    )}
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default AgentesLocais;
