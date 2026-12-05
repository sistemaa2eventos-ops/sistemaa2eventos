import React, { useState } from 'react';
import {
    Box, Typography, Grid, TextField, MenuItem,
    Select, FormControl, InputLabel, CircularProgress,
    Stack, Alert, Chip, LinearProgress, Tooltip
} from '@mui/material';
import {
    Schedule as CronIcon,
    Assessment as ReportIcon,
    Sync as SyncIcon,
    DeleteSweep as CleanupIcon,
    GetApp as DownloadIcon,
    PlayArrow as PlayIcon,
    Timer as FixedIcon,
    RotateRight as TriggerIcon
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import { useSystemSettings } from '../../hooks/useSystemSettings';
import GlassCard from '../../components/common/GlassCard';
import NeonButton from '../../components/common/NeonButton';
import PageHeader from '../../components/common/PageHeader';
import api from '../../services/api';
import { useConfirmacao } from '../../contexts/ConfirmacaoContext';
import { cores, tom } from '../../styles/tokens';
import { branco } from '../../utils/corLegada';

// Todas as horas do dia em intervalos de 30 min
const HORAS = Array.from({ length: 48 }, (_, i) => {
    const h = String(Math.floor(i / 2)).padStart(2, '0');
    const m = i % 2 === 0 ? '00' : '30';
    return `${h}:${m}`;
});

// Jobs com schedule fixo (não configuráveis pelo usuário)
const JOBS_FIXOS = [
    { label: 'Auto-checkout de trava',   schedule: 'A cada 5 min',  desc: 'Detecta pessoas presas em check-in e força checkout.' },
    { label: 'Saúde dos dispositivos',   schedule: 'A cada 5 min',  desc: 'Ping em terminais biométricos e atualiza status online/offline.' },
    { label: 'Fila de sincronização',    schedule: 'A cada 1 min',  desc: 'Processa comandos enfileirados para terminais offline.' },
    { label: 'Saúde do sistema',         schedule: 'A cada 30 seg', desc: 'Verifica memória, conexões e integridade geral do servidor.' },
    { label: 'Sync noturno inteligente', schedule: 'Diário às 01:00', desc: 'Sincroniza acessos e limpa cache de faces desatualizadas.' },
    { label: 'Revogação de documentos',  schedule: 'Diário às 04:00', desc: 'Invalida NRs e ASOs vencidos no ECM.' },
];

const ConfigCron = () => {
    const confirmar = useConfirmacao();
    const { settings, setSettings, loading, saving, handleSave, downloadDailyReport } = useSystemSettings();
    const { enqueueSnackbar } = useSnackbar();
    const [runningReset,  setRunningReset]  = useState(false);
    const [runningSync,   setRunningSync]   = useState(false);
    const [downloading,   setDownloading]   = useState(false);

    const retencao = parseInt(settings.log_retention_days) || 90;
    const retencaoInvalida = retencao < 7 || retencao > 365;

    const handleDownload = async () => {
        const eid = localStorage.getItem('active_evento_id');
        if (!eid) {
            enqueueSnackbar('Selecione um evento ativo no Dashboard antes de gerar o relatório.', { variant: 'warning' });
            return;
        }
        try {
            setDownloading(true);
            await downloadDailyReport(eid);
            enqueueSnackbar('Relatório gerado e download iniciado!', { variant: 'success' });
        } catch {
            enqueueSnackbar('Erro ao gerar relatório.', { variant: 'error' });
        } finally {
            setDownloading(false);
        }
    };

    const handleManualReset = async () => {
        const eid = localStorage.getItem('active_evento_id');
        if (!eid) {
            enqueueSnackbar('Selecione um evento ativo no Dashboard antes de fechar o turno.', { variant: 'warning' });
            return;
        }
        if (!(await confirmar({ titulo: 'Fechar turno agora', mensagem: 'Zera o turno. Quem estiver dentro recebe saída automática marcada como \'a conferir\'. As pulseiras continuam com a pessoa até a devolução ou o descredenciamento.', textoConfirmar: 'Fechar turno' }))) return;
        try {
            setRunningReset(true);
            await api.post(`/eventos/${eid}/reset-manual`);
            enqueueSnackbar('Reset de turnos executado com sucesso!', { variant: 'success' });
        } catch (err) {
            enqueueSnackbar(err.response?.data?.error || 'Erro ao executar reset.', { variant: 'error' });
        } finally {
            setRunningReset(false);
        }
    };

    const handleManualSync = async () => {
        if (!(await confirmar({ titulo: 'Sincronizar agora', mensagem: 'Envia agora os dados pendentes para os leitores e para a nuvem. Pode levar alguns minutos.', textoConfirmar: 'Sincronizar' }))) return;
        try {
            setRunningSync(true);
            await api.post('/sync/run');
            enqueueSnackbar('Sincronização iniciada. Ela continua em segundo plano.', { variant: 'success' });
        } catch (err) {
            enqueueSnackbar(err.response?.data?.error || 'Erro ao executar sync.', { variant: 'error' });
        } finally {
            setRunningSync(false);
        }
    };

    const handleSalvar = async () => {
        if (retencaoInvalida) {
            enqueueSnackbar('Retenção de logs deve ser entre 7 e 365 dias.', { variant: 'warning' });
            return;
        }
        if (settings.cron_relatorio_hora <= settings.cron_reset_hora) {
            enqueueSnackbar('O Relatório deve ser agendado APÓS o Reset de Turno.', { variant: 'warning' });
            return;
        }
        await handleSave();
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1600, mx: 'auto', width: '100%' }}>
            <PageHeader
                title="Rotinas automáticas"
                subtitle="Horários das rotinas automáticas e ações manuais de manutenção."
                breadcrumbs={[{ text: 'Configurações' }, { text: 'Automação' }]}
            />

            {/* Aviso: mudanças de horário são aplicadas em tempo real */}
            <Alert severity="info" sx={{ mb: 3, bgcolor: tom(cores.primaria, 0.05), color: cores.texto, border: '1px solid rgba(0,212,255,0.2)' }}>
                Alterações nos horários configuráveis são aplicadas <b>imediatamente</b> sem reiniciar o servidor.
                Os jobs com horário fixo abaixo não são configuráveis pela interface.
            </Alert>

            <Grid container spacing={3}>

                {/* ── JOBS CONFIGURÁVEIS ── */}
                <Grid item xs={12}>
                    <Typography variant="subtitle1" sx={{ color: cores.textoForte, fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CronIcon sx={{ color: cores.primaria }} fontSize="small" /> Jobs Configuráveis
                    </Typography>
                </Grid>

                {/* Reset Diário */}
                <Grid item xs={12} md={6} lg={4}>
                    <GlassCard glowColor={tom(cores.primaria, 0.3)} sx={{ p: 3, height: '100%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                            <CronIcon sx={{ color: cores.primaria }} fontSize="small" />
                            <Typography variant="subtitle1" sx={{ color: cores.textoForte, fontWeight: 700 }}>
                                Reset de turno diário
                            </Typography>
                        </Box>
                        <FormControl fullWidth size="small">
                            <InputLabel>Horário de execução</InputLabel>
                            <Select
                                value={settings.cron_reset_hora || '03:00'}
                                label="Horário de execução"
                                onChange={(e) => setSettings(prev => ({ ...prev, cron_reset_hora: e.target.value }))}
                            >
                                {HORAS.map(h => <MenuItem key={h} value={h}>{h}</MenuItem>)}
                            </Select>
                        </FormControl>
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
                            Força checkout em todas as pessoas ainda em check-in e gera relatório noturno.
                        </Typography>
                    </GlassCard>
                </Grid>

                {/* Relatório Diário */}
                <Grid item xs={12} md={6} lg={4}>
                    <GlassCard glowColor="rgba(0,255,136,0.3)" sx={{ p: 3, height: '100%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                            <ReportIcon sx={{ color: cores.sucesso }} fontSize="small" />
                            <Typography variant="subtitle1" sx={{ color: cores.textoForte, fontWeight: 700 }}>
                                Relatório diário
                            </Typography>
                        </Box>
                        <FormControl fullWidth size="small">
                            <InputLabel>Horário de execução</InputLabel>
                            <Select
                                value={settings.cron_relatorio_hora || '03:30'}
                                label="Horário de execução"
                                onChange={(e) => setSettings(prev => ({ ...prev, cron_relatorio_hora: e.target.value }))}
                            >
                                {HORAS.map(h => <MenuItem key={h} value={h}>{h}</MenuItem>)}
                            </Select>
                        </FormControl>
                        <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
                            Envia relatório consolidado (Excel/PDF) para os emails cadastrados. Deve ser agendado após o Reset.
                        </Typography>
                    </GlassCard>
                </Grid>

                {/* Retenção de Logs */}
                <Grid item xs={12} md={6} lg={4}>
                    <GlassCard glowColor="rgba(255,51,102,0.3)" sx={{ p: 3, height: '100%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                            <CleanupIcon sx={{ color: cores.erro }} fontSize="small" />
                            <Typography variant="subtitle1" sx={{ color: cores.textoForte, fontWeight: 700 }}>
                                Retenção de logs
                            </Typography>
                        </Box>
                        <TextField
                            label="Dias de retenção"
                            type="number"
                            fullWidth
                            size="small"
                            value={retencao}
                            onChange={(e) => setSettings(prev => ({ ...prev, log_retention_days: parseInt(e.target.value, 10) }))}
                            inputProps={{ min: 7, max: 365 }}
                            error={retencaoInvalida}
                            helperText={retencaoInvalida ? 'Entre 7 e 365 dias.' : 'Logs com mais de X dias são removidos automaticamente.'}
                        />
                        {retencao < 30 && !retencaoInvalida && (
                            <Alert severity="warning" sx={{ mt: 1.5, py: 0.5, fontSize: '0.75rem' }}>
                                Retenção abaixo de 30 dias pode apagar logs recentes em uso.
                            </Alert>
                        )}
                    </GlassCard>
                </Grid>

                {/* ── JOBS FIXOS (informativos) ── */}
                <Grid item xs={12} sx={{ mt: 1 }}>
                    <Typography variant="subtitle1" sx={{ color: cores.textoForte, fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <FixedIcon sx={{ color: cores.alerta }} fontSize="small" /> Jobs de Sistema (Fixos, não configuráveis)
                    </Typography>
                </Grid>

                <Grid item xs={12}>
                    <GlassCard sx={{ p: 3 }}>
                        <Grid container spacing={2}>
                            {JOBS_FIXOS.map((job, i) => (
                                <Grid item xs={12} sm={6} md={4} key={i}>
                                    <Box sx={{ p: 1.5, bgcolor: branco(0.03), borderRadius: 1.5, border: `1px solid ${branco(0.06)}`, height: '100%' }}>
                                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                                            <SyncIcon sx={{ fontSize: 14, color: cores.alerta }} />
                                            <Typography variant="body2" fontWeight={700} color={cores.textoForte} sx={{ fontSize: '0.8125rem' }}>
                                                {job.label}
                                            </Typography>
                                        </Stack>
                                        <Chip label={job.schedule} size="small" sx={{ mb: 0.75, fontSize: '0.75rem', fontWeight: 700, bgcolor: 'rgba(255,170,0,0.1)', color: cores.alerta }} />
                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.75rem' }}>
                                            {job.desc}
                                        </Typography>
                                    </Box>
                                </Grid>
                            ))}
                        </Grid>
                    </GlassCard>
                </Grid>

                {/* ── AÇÕES MANUAIS ── */}
                <Grid item xs={12}>
                    <GlassCard sx={{ p: 3, border: '1px solid rgba(0,212,255,0.1)' }}>
                        <Typography variant="subtitle1" sx={{ color: cores.textoForte, fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                            <TriggerIcon sx={{ color: cores.primaria }} fontSize="small" /> Ações Manuais
                        </Typography>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                            <Tooltip title="Gera e faz download do relatório Excel do evento ativo">
                                <span>
                                    <NeonButton
                                        startIcon={downloading ? <CircularProgress size={16} /> : <DownloadIcon />}
                                        disabled={downloading}
                                        onClick={handleDownload}
                                    >
                                        {downloading ? 'Gerando...' : 'Baixar Relatório Excel'}
                                    </NeonButton>
                                </span>
                            </Tooltip>
                            <Tooltip title="Força checkout de pessoas presas e limpa turnos do dia">
                                <span>
                                    <NeonButton
                                        neonColor={cores.alerta}
                                        startIcon={runningReset ? <CircularProgress size={16} /> : <PlayIcon />}
                                        disabled={runningReset}
                                        onClick={handleManualReset}
                                    >
                                        {runningReset ? 'Executando...' : 'Reset de Turno Agora'}
                                    </NeonButton>
                                </span>
                            </Tooltip>
                            <Tooltip title="Executa sincronização de dispositivos imediatamente">
                                <span>
                                    <NeonButton
                                        neonColor={cores.sucesso}
                                        startIcon={runningSync ? <CircularProgress size={16} /> : <SyncIcon />}
                                        disabled={runningSync}
                                        onClick={handleManualSync}
                                    >
                                        {runningSync ? 'Sincronizando...' : 'Sync Manual de Dispositivos'}
                                    </NeonButton>
                                </span>
                            </Tooltip>
                        </Stack>
                    </GlassCard>
                </Grid>

                {/* ── SALVAR ── */}
                <Grid item xs={12}>
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                        {saving && <LinearProgress sx={{ width: 200, mr: 2, alignSelf: 'center' }} />}
                        <NeonButton onClick={handleSalvar} disabled={saving || retencaoInvalida}>
                            {saving ? 'Salvando...' : 'Salvar Alterações'}
                        </NeonButton>
                    </Box>
                </Grid>
            </Grid>
        </Box>
    );
};

export default ConfigCron;
