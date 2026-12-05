import React, { useState, useEffect, useCallback } from 'react';
import {
    Box, Typography, Grid, TextField, Button, Alert,
    CircularProgress, Dialog, DialogTitle, DialogContent, Table,
    TableBody, TableCell, TableHead, TableRow, IconButton, Tooltip
} from '@mui/material';
import {
    Storage as DatabaseIcon, CloudSync as SyncIcon,
    History as HistoryIcon, Close as CloseIcon, CheckCircle as SuccessIcon,
    Error as ErrorIcon
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import GlassCard from '../../components/common/GlassCard';
import NeonButton from '../../components/common/NeonButton';
import PageHeader from '../../components/common/PageHeader';

import { botaoSecundario, cores } from '../../styles/tokens';
import { branco } from '../../utils/corLegada';
const ConfigBancoDados = () => {
    const { enqueueSnackbar } = useSnackbar();
    const [syncing, setSyncing] = useState(false);
    const [testing, setTesting] = useState(false);
    const [metrics, setMetrics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [historyOpen, setHistoryOpen] = useState(false);
    const [syncHistory, setSyncHistory] = useState([]);
    // Última sincronização registrada (o histórico real; sem registro, a tela diz isso)
    const [ultimaSync, setUltimaSync] = useState(undefined);

    const fetchMetrics = useCallback(async () => {
        try {
            const res = await api.get('/settings/metrics');
            setMetrics(res.data.data);
        } catch (error) {
            enqueueSnackbar('Erro ao buscar métricas.', { variant: 'error' });
        } finally {
            setLoading(false);
        }
    }, [enqueueSnackbar]);

    const fetchUltimaSync = useCallback(async () => {
        try {
            const { data } = await api.get('/settings/sync-history');
            const ultimo = (data?.data || [])[0];
            setUltimaSync(ultimo ? (ultimo.timestamp || ultimo.created_at || null) : null);
        } catch {
            setUltimaSync(null);
        }
    }, []);

    useEffect(() => {
        fetchMetrics();
        fetchUltimaSync();
    }, [fetchMetrics, fetchUltimaSync]);

    const formatarDataHora = (valor) => {
        const d = new Date(valor);
        return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };
    const sqlServerLegado = String(metrics?.service || '').includes('SQL Server');

    const handleTestConnection = async () => {
        setTesting(true);
        try {
            const { data } = await api.get('/settings/test-connection');
            if (data.success) {
                enqueueSnackbar(data.message, { variant: 'success' });
            }
        } catch (error) {
            enqueueSnackbar(error.response?.data?.error || 'Falha ao conectar no banco de dados', { variant: 'error' });
        } finally {
            setTesting(false);
        }
    };

    const handleSync = async () => {
        setSyncing(true);
        try {
            const { data } = await api.post('/sync/force');
            enqueueSnackbar(data?.message || 'Sincronização dos leitores iniciada.', { variant: 'success' });
        } catch (error) {
            enqueueSnackbar(error.response?.data?.error || 'Não foi possível iniciar a sincronização dos leitores.', { variant: 'error' });
        } finally {
            setTimeout(() => setSyncing(false), 2000);
        }
    };

    const handleViewLogs = async () => {
        try {
            const { data } = await api.get('/settings/sync-history');
            if (data.success) {
                setSyncHistory(data.data);
                setHistoryOpen(true);
            }
        } catch (error) {
            enqueueSnackbar('Não foi possível carregar os logs de sincronização.', { variant: 'error' });
        }
    };

    return (
        <Box sx={{ p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1600, mx: 'auto', width: '100%' }}>
            <PageHeader
                title="Banco de dados"
                subtitle="Conexão com o banco de dados e sincronização."
                breadcrumbs={[{ text: 'Sistema' }, { text: 'Configurações' }, { text: 'Banco de dados' }]}
            />
            <Grid container spacing={3} sx={{ mt: 1 }}>
                <Grid item xs={12} md={6}>
                    <GlassCard sx={{ p: { xs: 2.5, md: 3 }, height: '100%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, gap: 2 }}>
                            <DatabaseIcon sx={{ color: cores.primaria }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, color: cores.textoForte }}>
                                Conexão com o banco
                            </Typography>
                        </Box>

                        <TextField
                            label="Host / endpoint"
                            fullWidth
                            disabled
                            value={import.meta.env.VITE_API_URL || "Local / Nuvem"}
                            sx={{ mb: 2 }}
                        />
                        <TextField
                            label="Ambiente (Node version)"
                            fullWidth
                            disabled
                            value={metrics?.nodeVersion || 'Desconhecido'}
                            sx={{ mb: 2 }}
                        />

                        <TextField
                            label="Banco principal"
                            fullWidth
                            disabled
                            value="Supabase (PostgreSQL)"
                            sx={{ mb: 1 }}
                        />
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mb: 2 }}>
                            Integração SQL Server (legado): {loading ? '…' : sqlServerLegado ? 'configurada nesta instalação.' : 'não configurada.'}
                        </Typography>

                        {loading ? (
                            <CircularProgress size={24} />
                        ) : metrics?.status === 'online' ? (
                            <Alert severity="success" sx={{ bgcolor: 'rgba(0, 255, 136, 0.1)', color: cores.sucesso, border: '1px solid rgba(0, 255, 136, 0.2)' }}>
                                Conexão ativa ({metrics.service}). Latência real: {metrics.latency}ms.
                            </Alert>
                        ) : (
                            <Alert severity="error" sx={{ bgcolor: 'rgba(255, 51, 102, 0.1)', color: cores.erro, border: '1px solid rgba(255, 51, 102, 0.2)' }}>
                                Sem conexão com o banco de dados mestre.
                            </Alert>
                        )}

                        <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
                            <Button
                                variant="outlined"
                                onClick={handleTestConnection}
                                disabled={testing}
                                sx={botaoSecundario}
                            >
                                {testing ? "Testando..." : "Testar conexão"}
                            </Button>
                            {/* Campos só de leitura: o "Salvar" que havia aqui não gravava nada */}
                        </Box>
                    </GlassCard>
                </Grid>

                <Grid item xs={12} md={6}>
                    <GlassCard sx={{ p: { xs: 2.5, md: 3 }, height: '100%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, gap: 2 }}>
                            <SyncIcon sx={{ color: cores.secundaria }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, color: cores.textoForte }}>
                                Sincronização dos leitores
                            </Typography>
                        </Box>

                        <Box sx={{ mb: 4 }}>
                            <Typography variant="body2" sx={{ color: cores.textoForte }}>
                                {ultimaSync === undefined
                                    ? 'Buscando a última sincronização…'
                                    : ultimaSync
                                        ? `Última sincronização registrada: ${formatarDataHora(ultimaSync)}.`
                                        : 'Nenhuma sincronização registrada no histórico.'}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>
                                O andamento de cada leitor aparece em Configurações &gt; Leitores e dispositivos.
                            </Typography>
                        </Box>

                        <Typography variant="subtitle2" sx={{ color: 'text.secondary', mb: 2 }}>Ações manuais</Typography>
                        <NeonButton
                            fullWidth
                            startIcon={<SyncIcon />}
                            onClick={handleSync}
                            disabled={syncing}
                        >
                            {syncing ? 'Iniciando...' : 'Sincronizar leitores agora'}
                        </NeonButton>
                        <Button
                            fullWidth
                            variant="outlined"
                            startIcon={<HistoryIcon />}
                            onClick={handleViewLogs}
                            sx={{ mt: 2, borderColor: branco(0.2), color: 'text.secondary' }}
                        >
                            Ver logs de execução
                        </Button>
                    </GlassCard>
                </Grid>
            </Grid>

            {/* Dialog de Logs */}
            <Dialog
                open={historyOpen}
                onClose={() => setHistoryOpen(false)}
                maxWidth="md"
                fullWidth
                PaperProps={{
                    sx: {
                        color: cores.textoForte
                    }
                }}
            >
                <DialogTitle sx={{ m: 0, p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    Histórico de sincronização
                    <IconButton onClick={() => setHistoryOpen(false)} sx={{ color: 'text.secondary' }}>
                        <CloseIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent dividers sx={{ borderColor: branco(0.1) }}>
                    {syncHistory.length > 0 ? (
                        <Box sx={{ overflowX: 'auto' }}>
                        <Table size="small" sx={{ minWidth: 520 }}>
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ color: 'text.secondary', fontWeight: 700 }}>Data/hora</TableCell>
                                    <TableCell sx={{ color: 'text.secondary', fontWeight: 700 }}>Duração</TableCell>
                                    <TableCell sx={{ color: 'text.secondary', fontWeight: 700 }}>Sincronizados</TableCell>
                                    <TableCell sx={{ color: 'text.secondary', fontWeight: 700 }}>Falhas</TableCell>
                                    <TableCell sx={{ color: 'text.secondary', fontWeight: 700 }}>Status</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {syncHistory.map((log, index) => (
                                    <TableRow key={index} sx={{ '&:last-child td, &:last-child th': { border: 0 } }}>
                                        <TableCell sx={{ color: cores.textoForte }}>{formatarDataHora(log.timestamp || log.created_at)}</TableCell>
                                        <TableCell sx={{ color: cores.textoForte }}>{log.duration}s</TableCell>
                                        <TableCell sx={{ color: cores.sucesso }}>{log.synced}</TableCell>
                                        <TableCell sx={{ color: cores.erro }}>{log.failed}</TableCell>
                                        <TableCell>
                                            {log.failed === 0 ? (
                                                <Tooltip title="Sucesso total">
                                                    <SuccessIcon sx={{ color: cores.sucesso, fontSize: 18 }} />
                                                </Tooltip>
                                            ) : (
                                                <Tooltip title="Possui falhas residuais">
                                                    <ErrorIcon sx={{ color: cores.alerta, fontSize: 18 }} />
                                                </Tooltip>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        </Box>
                    ) : (
                        <Box sx={{ py: 4, textAlign: 'center' }}>
                            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                                Nenhum log de sincronização encontrado.
                            </Typography>
                        </Box>
                    )}
                </DialogContent>
            </Dialog>
        </Box>
    );
};

export default ConfigBancoDados;
