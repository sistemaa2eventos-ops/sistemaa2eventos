import React from 'react';
import {
    Grid, Typography, Box, CircularProgress, Stack, IconButton, Chip
} from '@mui/material';
import {
    Business as BusinessIcon, People as PeopleIcon, Login as LoginIcon,
    Logout as LogoutIcon, Refresh as RefreshIcon,
    Event as EventIcon, Autorenew as AutorenewIcon,
    Devices as DevicesIcon, Groups as GroupsIcon, Block as BlockIcon,
    Security as SecurityIcon
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';

import GlassCard from '../components/common/GlassCard';
import FaixaIndicadores from '../components/dashboard/FaixaIndicadores';
import { cores, direcao, fontes, funcao, tom } from '../styles/tokens';
import PageHeader from '../components/common/PageHeader';
import RecentAdditions from '../components/dashboard/RecentAdditions';
import IndicadoresEditoriais from '../components/dashboard/IndicadoresEditoriais';
import Secao from '../components/dashboard/editorial/Secao';
import AlertasEditorial from '../components/dashboard/editorial/AlertasEditorial';
import LotacaoEditorial from '../components/dashboard/editorial/LotacaoEditorial';
import EmpresasEditorial from '../components/dashboard/editorial/EmpresasEditorial';
import TerminaisEditorial from '../components/dashboard/editorial/TerminaisEditorial';
import EmpresasMetricasCard from '../components/dashboard/EmpresasMetricasCard';
import TerminaisListaCard from '../components/dashboard/TerminaisListaCard';
import FluxoHorarioCard from '../components/dashboard/FluxoHorarioCard';
import LotacaoAreasCard from '../components/dashboard/LotacaoAreasCard';
import AlertasOperacaoCard from '../components/dashboard/AlertasOperacaoCard';
import NeonButton from '../components/common/NeonButton';
import { useDashboard } from '../hooks/useDashboard';
import { useConfirmacao } from '../contexts/ConfirmacaoContext';
import { useTranslation } from 'react-i18next';
import VisaoEventoNzt from '../components/dashboard/nzt/VisaoEventoNzt';

/**
 * Dashboard: Painel Central de Controle Operacional & Telemetria A2 Eventos.
 * Estrutura Harmônica:
 * 1. Topo: Header Limpo com Leitores Online e Ações Rápidas Padronizadas.
 * 2. Telemetria Operacional em Tempo Real: 5 mini-cards compactos responsivos.
 * 2b. Operação de hoje: alertas que pedem ação, fluxo por hora e lotação por área.
 * 3. Base Estrutural: 2 Cards integrados de Empresas e Participantes cadastrados.
 * 4. Bloco Central: Empresas & Fluxo ao lado de Terminais e equipamentos.
 * 5. Base: Últimos participantes cadastrados.
 */
const Dashboard = () => {
    const { t } = useTranslation();
    const [, forceUpdate] = React.useState({});

    React.useEffect(() => {
        const handleLangChange = () => forceUpdate({});
        window.addEventListener('languagechange', handleLangChange);
        return () => window.removeEventListener('languagechange', handleLangChange);
    }, []);

    const confirmar = useConfirmacao();
    const navigate = useNavigate();
    const {
        stats, empresasMetricas, terminaisLista, recentPessoas, operacao,
        loading, refreshing, resetting, eventoId, refresh, handleDailyReset
    } = useDashboard();

    const confirmDailyReset = async () => {
        const ok = await confirmar({
            titulo: t('dashboard.reset_confirm_title', { defaultValue: 'Reset diário' }),
            mensagem: t('dashboard.reset_confirm_msg', { defaultValue: 'Quem não estiver no evento passa a "ausente" e começa um novo dia de operação. Continuar?' }),
            textoConfirmar: t('dashboard.reset_confirm_btn', { defaultValue: 'Fazer reset' })
        });
        if (ok) handleDailyReset();
    };

    if (!eventoId) {
        return (
            <Box sx={{ p: { xs: 2, md: 3 }, textAlign: 'center', mt: 10 }}>
                <EventIcon sx={{ fontSize: 60, opacity: 0.2, mb: 2 }} />
                <Typography variant="h5" fontWeight={700}>
                    {t('dashboard.no_active_event', { defaultValue: 'Nenhum evento ativo selecionado' })}
                </Typography>
                <Typography variant="body2" sx={{ mb: 3 }} color="text.secondary">
                    {t('dashboard.no_active_event_sub', { defaultValue: 'Selecione um Evento no menu lateral para visualizar a telemetria.' })}
                </Typography>
                <NeonButton onClick={() => navigate('/eventos')}>
                    {t('dashboard.go_to_events', { defaultValue: 'Ir para eventos' })}
                </NeonButton>
            </Box>
        );
    }

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60dvh' }}>
                <CircularProgress sx={{ color: cores.primaria }} />
            </Box>
        );
    }

    // Visual NZT (?direcao=nzt ou VITE_VISUAL_NZT=true): Visão do evento do guia, mesmos dados e ações
    if (direcao.nzt) {
        return (
            <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 }, maxWidth: '100%', overflowX: 'hidden' }}>
                <VisaoEventoNzt
                    eventoId={eventoId}
                    stats={stats}
                    empresasMetricas={empresasMetricas}
                    terminaisLista={terminaisLista}
                    recentPessoas={recentPessoas}
                    operacao={operacao}
                    refresh={refresh}
                    refreshing={refreshing}
                    onReset={confirmDailyReset}
                    resetting={resetting}
                />
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 1.5, sm: 2.5, md: 3 }, maxWidth: '100%', overflowX: 'hidden' }}>
            {/* Header da Página com Ações Rápidas Padronizadas */}
            <Box sx={{
                display: 'flex',
                flexDirection: { xs: 'column', md: 'row' },
                gap: { xs: 1.5, md: 2 },
                justifyContent: 'space-between',
                alignItems: { xs: 'flex-start', md: 'center' },
                mb: { xs: 2, sm: 2.5, md: 3 }
            }}>
                <PageHeader 
                    title={t('dashboard.title', { defaultValue: 'Painel operacional' })} 
                    subtitle={t('dashboard.subtitle', { defaultValue: 'Monitoramento em tempo real de ocupação, participantes, empresas e equipamentos do evento.' })} 
                    sx={{ mb: 0 }}
                />

                <Stack 
                    direction="row" 
                    spacing={1.5} 
                    alignItems="center" 
                    flexWrap="wrap" 
                    sx={{ 
                        width: { xs: '100%', sm: 'auto' },
                        justifyContent: { xs: 'flex-start', sm: 'flex-end' }
                    }}
                >
                    {/* Leitores Online */}
                    <Chip 
                        icon={<DevicesIcon sx={{ fontSize: 16, color: `${cores.sucesso} !important` }} />}
                        label={`${stats.dispositivos_online || 0} ${(stats.dispositivos_online || 0) === 1 ? t('dashboard.reader_online', { defaultValue: 'leitor online' }) : t('dashboard.readers_online', { defaultValue: 'leitores online' })}`}
                        sx={{
                            fontFamily: '"Inter", sans-serif',
                            fontWeight: 700,
                            height: 38,
                            borderRadius: '8px',
                            bgcolor: tom(cores.sucesso, 0.1),
                            color: cores.sucesso,
                            border: `1px solid ${tom(cores.sucesso, 0.3)}`,
                            fontSize: '0.75rem'
                        }} 
                    />

                    {/* Reset Diário */}
                    <NeonButton 
                        startIcon={<AutorenewIcon sx={{ fontSize: 17 }} />} 
                        onClick={confirmDailyReset} 
                        disabled={resetting}
                        neonColor={funcao.alerta}
                    >
                        {resetting ? t('dashboard.resetting_day', { defaultValue: 'Zerando o dia...' }) : t('dashboard.daily_reset', { defaultValue: 'Reset diário' })}
                    </NeonButton>

                    {/* Refresh */}
                    <IconButton
                        onClick={refresh}
                        disabled={refreshing}
                        title={t('dashboard.refresh_data', { defaultValue: 'Atualizar dados' })}
                        aria-label={t('dashboard.refresh_data', { defaultValue: 'Atualizar dados' })}
                        sx={{
                            color: cores.primaria,
                            bgcolor: tom(cores.primaria, 0.08),
                            border: `1px solid ${tom(cores.primaria, 0.25)}`,
                            borderRadius: '8px',
                            height: 38,
                            width: 38,
                            transition: 'background-color 150ms cubic-bezier(0.4, 0, 0.2, 1), border-color 150ms cubic-bezier(0.4, 0, 0.2, 1)',
                            '&:hover': {
                                bgcolor: tom(cores.primaria, 0.18),
                                borderColor: cores.primaria
                            },
                            '&:focus-visible': { outline: `2px solid ${cores.primaria}`, outlineOffset: 2 },
                            '&.Mui-disabled': { color: cores.primaria, opacity: 0.7 },
                            // Gira só enquanto atualiza (estado ao vivo); sem giro para quem pede menos movimento
                            animation: refreshing ? 'spin 1.5s linear infinite' : 'none',
                            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                            '@keyframes spin': {
                                '0%': { transform: 'rotate(0deg)' },
                                '100%': { transform: 'rotate(360deg)' }
                            }
                        }}
                    >
                        <RefreshIcon fontSize="small" />
                    </IconButton>
                </Stack>
            </Box>

            {/* 1. INDICADORES DO DIA + BASE CADASTRAL (prévia editorial: direção A, B ou C) */}
            {direcao.editorial ? (
                <IndicadoresEditoriais
                    stats={stats}
                    totalEmpresas={stats.total_empresas}
                    empresasAtivas={empresasMetricas.length}
                />
            ) : (
            /* 7 indicadores numa faixa única, sempre em uma linha (rola na horizontal quando não cabe) */
            <FaixaIndicadores
                rotulo={t('dashboard.indicadores', { defaultValue: 'Indicadores do evento' })}
                itens={[
                    {
                        chave: 'presentes',
                        titulo: t('dashboard.present_now', { defaultValue: 'Presentes agora' }),
                        valor: stats.presentes || 0,
                        icone: <GroupsIcon />,
                        cor: cores.primaria,
                        progresso: stats.capacidade ? ((stats.presentes || 0) / stats.capacidade) * 100 : undefined,
                        rodape: stats.capacidade
                            ? `${Math.round(((stats.presentes || 0) / stats.capacidade) * 100)}% de ${stats.capacidade}`
                            : t('dashboard.capacity_undefined', { defaultValue: 'Capacidade não definida' })
                    },
                    { chave: 'entradas', titulo: t('dashboard.entries_today', { defaultValue: 'Entradas hoje' }), valor: stats.checkins_hoje || 0, icone: <LoginIcon />, cor: cores.sucesso },
                    { chave: 'saidas', titulo: t('dashboard.exits_today', { defaultValue: 'Saídas hoje' }), valor: stats.checkouts_hoje || 0, icone: <LogoutIcon />, cor: cores.saida },
                    { chave: 'negados', titulo: t('dashboard.negados_today', { defaultValue: 'Negados hoje' }), valor: stats.negados_hoje || 0, icone: <BlockIcon />, cor: cores.erro },
                    { chave: 'fiscalizacoes', titulo: t('dashboard.inspections_today', { defaultValue: 'Fiscalizações hoje' }), valor: stats.fiscalizacoes_hoje || 0, icone: <SecurityIcon />, cor: cores.secundariaClara },
                    {
                        chave: 'empresas',
                        titulo: t('dashboard.kpi_empresas', { defaultValue: 'Empresas' }),
                        valor: stats.total_empresas || 0,
                        icone: <BusinessIcon />,
                        rodape: t('dashboard.kpi_empresas_rodape', { defaultValue: 'credenciadas · {{ativas}} ativas', ativas: empresasMetricas.length })
                    },
                    {
                        chave: 'participantes',
                        titulo: t('dashboard.kpi_participantes', { defaultValue: 'Participantes' }),
                        valor: stats.total_pessoas || 0,
                        icone: <PeopleIcon />,
                        rodape: t('dashboard.kpi_participantes_rodape', { defaultValue: 'cadastrados no evento' })
                    }
                ]}
            />
            )}

            {/* 2–4 na direção editorial (A, B, C): seções abertas com divisória, mesma anatomia em todas */}
            {direcao.editorial ? (
                <Box sx={{ display: 'grid', gap: { xs: 3, md: 4 } }}>
                    {operacao && <AlertasEditorial operacao={operacao} />}

                    {operacao && (
                        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }, gap: { xs: 3, md: 4 } }}>
                            <FluxoHorarioCard operacao={operacao} editorial />
                            <LotacaoEditorial operacao={operacao} />
                        </Box>
                    )}

                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: { xs: 3, md: 4 } }}>
                        <EmpresasEditorial empresas={empresasMetricas} />
                        <TerminaisEditorial terminais={terminaisLista} />
                    </Box>

                    <Secao
                        id="secao-recentes" cartao
                        rotulo="Cadastro"
                        titulo={t('dashboard.recent_participants', { defaultValue: 'Últimos participantes cadastrados' })}
                        subtitulo={t('dashboard.recent_participants_sub', { defaultValue: 'Conferência imediata dos colaboradores recém-adicionados com foto e empresa' })}
                    >
                        <RecentAdditions pessoas={recentPessoas} />
                    </Secao>
                </Box>
            ) : (
            <>
            {/* 2. OPERAÇÃO DE HOJE: alertas, fluxo por hora e lotação por área */}
            {operacao && (
                <Grid container spacing={{ xs: 2, md: 3 }} sx={{ mb: { xs: 2, md: 3 } }}>
                    <Grid item xs={12}>
                        <AlertasOperacaoCard operacao={operacao} />
                    </Grid>
                    <Grid item xs={12} lg={8}>
                        <FluxoHorarioCard operacao={operacao} />
                    </Grid>
                    <Grid item xs={12} lg={4}>
                        <LotacaoAreasCard operacao={operacao} />
                    </Grid>
                </Grid>
            )}

            {/* 3. BLOCO CENTRAL: EMPRESAS & TERMINAIS */}
            <Grid container spacing={{ xs: 2, md: 3 }} sx={{ mb: { xs: 2, md: 3 } }}>
                <Grid item xs={12} lg={7.5}>
                    <EmpresasMetricasCard empresas={empresasMetricas} />
                </Grid>

                <Grid item xs={12} lg={4.5}>
                    <TerminaisListaCard terminais={terminaisLista} />
                </Grid>
            </Grid>

            {/* 4. BLOCO INFERIOR: ÚLTIMOS PARTICIPANTES CADASTRADOS */}
            <Grid container spacing={{ xs: 2, md: 3 }}>
                <Grid item xs={12}>
                    <GlassCard sx={{ p: { xs: 2, sm: 3 } }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                            <Box>
                                <Typography variant="h6" component="h2" sx={{
                                    fontWeight: 700,
                                    color: cores.textoForte,
                                    fontFamily: fontes.titulo
                                }}>
                                    {t('dashboard.recent_participants', { defaultValue: 'Últimos participantes cadastrados' })}
                                </Typography>
                                <Typography variant="caption" sx={{ color: cores.textoSecundario }}>
                                    {t('dashboard.recent_participants_sub', { defaultValue: 'Conferência imediata dos colaboradores recém-adicionados com foto e empresa' })}
                                </Typography>
                            </Box>
                        </Box>
                        <RecentAdditions pessoas={recentPessoas} />
                    </GlassCard>
                </Grid>
            </Grid>
            </>
            )}
        </Box>
    );
};

export default Dashboard;