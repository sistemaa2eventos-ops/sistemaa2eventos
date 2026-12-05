import React, { useState, useEffect, useCallback } from 'react';
import {
    Grid, Typography, Box, Select, MenuItem, FormControl,
    InputLabel, Button, Chip, Table, TableBody, TableCell, TableContainer, TableHead,
    TableRow, TablePagination, IconButton, Tooltip, CircularProgress
} from '@mui/material';
import {
    TrendingUp as TrendingUpIcon,
    Warning as WarningIcon,
    CheckCircle as CheckIcon,
    Block as BlockIcon,
    AccountBalance as BankIcon,
    Download as DownloadIcon,
    DoneAll as ReconcileIcon,
    Refresh as RefreshIcon,
    FilterList as FilterIcon,
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import PageHeader from '../components/common/PageHeader';
import GlassCard from '../components/common/GlassCard';
import api from '../services/api';
import { useConfirmacao } from '../contexts/ConfirmacaoContext';

import { comoRotulo } from '../utils/formatadores';
import { cores, tom } from '../styles/tokens';
import { branco } from '../utils/corLegada';
const STATUS_COLORS = {
    confirmado: { bg: 'rgba(0,255,136,0.1)', color: cores.sucesso, label: 'Confirmado' },
    pendente: { bg: 'rgba(255,184,0,0.1)', color: cores.alerta, label: 'Pendente' },
    rejeitado: { bg: 'rgba(255,51,102,0.1)', color: cores.erro, label: 'Rejeitado' },
    cancelado: { bg: 'rgba(255,51,102,0.1)', color: cores.erro, label: 'Cancelado' },
    reconciliado: { bg: tom(cores.primaria, 0.1), color: cores.primaria, label: 'Reconciliado' },
};

const KpiCard = ({ icon, label, value, color, sub }) => (
    <GlassCard sx={{ p: 2.5, position: 'relative', overflow: 'hidden' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 1.5, background: `${color}15`, border: `1px solid ${color}25` }}>
                {React.cloneElement(icon, { sx: { color, fontSize: 28 } })}
            </Box>
            <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, letterSpacing: 1, fontSize: '0.75rem' }}>
                    {label}
                </Typography>
                <Typography variant="h4" sx={{ color, fontWeight: 700, lineHeight: 1.1, fontFamily: '"Space Grotesk", sans-serif' }}>
                    {value}
                </Typography>
                {sub && <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>{sub}</Typography>}
            </Box>
        </Box>
        <Box sx={{
            position: 'absolute', top: -20, right: -20, width: 80, height: 80,
            borderRadius: '50%', background: `${color}08`, border: `1px solid ${color}10`
        }} />
    </GlassCard>
);

export default function Financeiro() {
    const confirmar = useConfirmacao();
    const { enqueueSnackbar } = useSnackbar();
    const [loading, setLoading] = useState(true);
    const [transactions, setTransactions] = useState([]);
    const [kpis, setKpis] = useState({});
    const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 0 });
    const [eventos, setEventos] = useState([]);

    // Filtros
    const [filters, setFilters] = useState({ evento_id: '', status: '', provider: '' });

    const fetchEvents = useCallback(async () => {
        try {
            const { data } = await api.get('/eventos');
            const lista = data.eventos || data.data || data || [];
            setEventos(Array.isArray(lista) ? lista : []);
        } catch { /* ignora */ }
    }, []);

    const fetchTransactions = useCallback(async (page = 1) => {
        setLoading(true);
        try {
            const params = new URLSearchParams({ page, limit: pagination.limit });
            if (filters.evento_id) params.append('evento_id', filters.evento_id);
            if (filters.status) params.append('status', filters.status);
            if (filters.provider) params.append('provider', filters.provider);

            const { data } = await api.get(`/payments/transactions?${params}`);
            const txList = data.transactions || data.data || [];
            setTransactions(Array.isArray(txList) ? txList : []);
            setKpis(data.kpis || {});
            setPagination(data.pagination || {});
        } catch (err) {
            enqueueSnackbar('Erro ao carregar transações.', { variant: 'error' });
        } finally {
            setLoading(false);
        }
    }, [filters, pagination.limit, enqueueSnackbar]);

    useEffect(() => { fetchEvents(); }, [fetchEvents]);
    useEffect(() => { fetchTransactions(1); }, [fetchTransactions]);

    const handleReconcile = async (id) => {
        if (!(await confirmar({ titulo: 'Reconciliar transação', mensagem: 'Confirmar a reconciliação manual desta transação?', textoConfirmar: 'Reconciliar', perigo: false }))) return;
        try {
            await api.put(`/payments/transactions/${id}/reconcile`);
            enqueueSnackbar('Transação reconciliada com sucesso!', { variant: 'success' });
            fetchTransactions(pagination.page);
        } catch {
            enqueueSnackbar('Erro ao reconciliar transação.', { variant: 'error' });
        }
    };

    const handleExportCSV = () => {
        if (transactions.length === 0) return;
        const headers = ['Data', 'Nome', 'CPF', 'Valor', 'Provider', 'Status', 'ID Externo'];
        const rows = transactions.map(t => [
            t.webhook_received_at ? new Date(t.webhook_received_at).toLocaleString('pt-BR') : '-',
            t.pessoas?.nome || '-',
            t.pessoas?.cpf || '-',
            `R$ ${(parseFloat(t.valor) || 0).toFixed(2)}`,
            t.provider,
            t.status,
            t.external_id || '-'
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `transacoes_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const formatCurrency = (val) => `R$ ${(parseFloat(val) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    return (
        <Box sx={{ p: { xs: 2, md: 3 } }}>
            <PageHeader title="Financeiro" subtitle="Acompanhe e reconcilie as transações." icon={<BankIcon />} />

            {/* KPI Cards */}
            <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid item xs={6} md={3}>
                    <KpiCard icon={<TrendingUpIcon />} label="Total recebido" value={formatCurrency(kpis.total_recebido)} color={cores.sucesso} sub={`${kpis.total || 0} transações`} />
                </Grid>
                <Grid item xs={6} md={3}>
                    <KpiCard icon={<WarningIcon />} label="Pendentes" value={kpis.pendentes || 0} color={cores.alerta} sub="Aguardando confirmação" />
                </Grid>
                <Grid item xs={6} md={3}>
                    <KpiCard icon={<BlockIcon />} label="Rejeitados" value={kpis.rejeitados || 0} color={cores.erro} sub="Falha ou cancelamento" />
                </Grid>
                <Grid item xs={6} md={3}>
                    <KpiCard icon={<CheckIcon />} label="Taxa de sucesso" value={`${kpis.taxa_sucesso || 0}%`} color={cores.primaria} sub="Confirmados / Total" />
                </Grid>
            </Grid>

            {/* Filtros */}
            <GlassCard sx={{ p: 2, mb: 3 }}>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                    <FilterIcon sx={{ color: 'text.secondary' }} />
                    <FormControl size="small" sx={{ minWidth: 200 }}>
                        <InputLabel>Evento</InputLabel>
                        <Select value={filters.evento_id} label="Evento" onChange={(e) => setFilters({ ...filters, evento_id: e.target.value })}>
                            <MenuItem value="">Todos</MenuItem>
                            {(Array.isArray(eventos) ? eventos : []).map(ev => <MenuItem key={ev.id} value={ev.id}>{ev.nome}</MenuItem>)}
                        </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 140 }}>
                        <InputLabel>Status</InputLabel>
                        <Select value={filters.status} label="Status" onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                            <MenuItem value="">Todos</MenuItem>
                            <MenuItem value="confirmado">Confirmado</MenuItem>
                            <MenuItem value="pendente">Pendente</MenuItem>
                            <MenuItem value="rejeitado">Rejeitado</MenuItem>
                            <MenuItem value="reconciliado">Reconciliado</MenuItem>
                        </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 140 }}>
                        <InputLabel>Gateway</InputLabel>
                        <Select value={filters.provider} label="Gateway" onChange={(e) => setFilters({ ...filters, provider: e.target.value })}>
                            <MenuItem value="">Todos</MenuItem>
                            <MenuItem value="asaas">Asaas</MenuItem>
                            <MenuItem value="stripe">Stripe</MenuItem>
                        </Select>
                    </FormControl>
                    <Box sx={{ flex: 1 }} />
                    <Tooltip title="Atualizar"><IconButton onClick={() => fetchTransactions(pagination.page)} color="primary"><RefreshIcon /></IconButton></Tooltip>
                    <Button variant="outlined" size="small" startIcon={<DownloadIcon />} onClick={handleExportCSV}
                        sx={{ color: cores.primaria, borderColor: tom(cores.primaria, 0.3), fontWeight: 700, fontSize: '0.75rem' }}>
                        CSV
                    </Button>
                </Box>
            </GlassCard>

            {/* Tabela */}
            <GlassCard sx={{ overflow: 'hidden' }}>
                {loading ? (
                    <Box sx={{ p: 6, display: 'flex', justifyContent: 'center' }}><CircularProgress /></Box>
                ) : transactions.length === 0 ? (
                    <Box sx={{ p: 6, textAlign: 'center' }}>
                        <BankIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 2 }} />
                        <Typography color="text.secondary">Nenhuma transação encontrada com os filtros atuais.</Typography>
                    </Box>
                ) : (
                    <>
                        <TableContainer>
                            <Table size="small">
                                <TableHead>
                                    <TableRow sx={{ '& th': { fontWeight: 700, color: 'text.secondary', fontSize: '0.75rem', letterSpacing: 1, borderBottom: `1px solid ${branco(0.05)}` } }}>
                                        <TableCell>Data/hora</TableCell>
                                        <TableCell>Nome</TableCell>
                                        <TableCell>CPF</TableCell>
                                        <TableCell align="right">Valor</TableCell>
                                        <TableCell>Gateway</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>ID externo</TableCell>
                                        <TableCell align="center">Ações</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {transactions.map((tx) => {
                                        const st = STATUS_COLORS[tx.status] || STATUS_COLORS.pendente;
                                        return (
                                            <TableRow key={tx.id} sx={{ '&:hover': { bgcolor: branco(0.02) }, '& td': { borderBottom: `1px solid ${branco(0.03)}`, py: 1.2 } }}>
                                                <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                                    {tx.webhook_received_at ? new Date(tx.webhook_received_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'}
                                                </TableCell>
                                                <TableCell sx={{ fontWeight: 600, color: cores.textoForte, fontSize: '0.8125rem' }}>{tx.pessoas?.nome || '-'}</TableCell>
                                                <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: '"Inter", sans-serif' }}>{tx.pessoas?.cpf || '-'}</TableCell>
                                                <TableCell align="right" sx={{ fontWeight: 700, color: cores.sucesso, fontSize: '0.875rem' }}>{formatCurrency(tx.valor)}</TableCell>
                                                <TableCell>
                                                    <Chip label={comoRotulo(tx.provider || '-')} size="small"
                                                        sx={{ fontWeight: 700, fontSize: '0.75rem', height: 22, bgcolor: tx.provider === 'stripe' ? 'rgba(123,47,190,0.1)' : tom(cores.primaria, 0.1), color: tx.provider === 'stripe' ? cores.secundaria : cores.primaria }} />
                                                </TableCell>
                                                <TableCell>
                                                    <Chip label={st.label} size="small"
                                                        sx={{ fontWeight: 700, fontSize: '0.75rem', height: 22, bgcolor: st.bg, color: st.color }} />
                                                </TableCell>
                                                <TableCell sx={{ fontSize: '0.75rem', color: 'text.secondary', fontFamily: '"Inter", sans-serif', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                    {tx.external_id || '-'}
                                                </TableCell>
                                                <TableCell align="center">
                                                    {tx.status === 'pendente' && (
                                                        <Tooltip title="Reconciliar manualmente">
                                                            <IconButton size="small" onClick={() => handleReconcile(tx.id)} sx={{ color: cores.primaria }}>
                                                                <ReconcileIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </TableContainer>
                        <TablePagination
                            component="div"
                            count={pagination.total}
                            page={pagination.page - 1}
                            rowsPerPage={pagination.limit}
                            onPageChange={(_, p) => fetchTransactions(p + 1)}
                            rowsPerPageOptions={[10, 15, 25, 50, 100]}
                            sx={{ borderTop: `1px solid ${branco(0.05)}`, color: 'text.secondary' }}
                        />
                    </>
                )}
            </GlassCard>
        </Box>
    );
}
