import React from 'react';
import {
    Box,
    Typography,
    Grid,
    TextField,
    MenuItem,
    Chip,
    IconButton,
    Tooltip,
    LinearProgress,
    Stack,
    Pagination,
    Avatar
} from '@mui/material';
import {
    History as HistoryIcon,
    Refresh as RefreshIcon,
    Security as SecurityIcon
} from '@mui/icons-material';
import { DataGrid, GridToolbarContainer, GridToolbarExport } from '@mui/x-data-grid';
import { useAudit } from '../hooks/useAudit';
import { format } from 'date-fns';
import GlassCard from '../components/common/GlassCard';
import PageHeader from '../components/common/PageHeader';
import { styled } from '@mui/material/styles';
import { cores, tom } from '../styles/tokens';
import { branco, doVisual, neon, textoSobre } from '../utils/corLegada';

const StyledDataGrid = styled(DataGrid)(() => ({
    border: 'none',
    color: cores.textoSuave,
    '& .MuiDataGrid-columnHeaders': {
        background: tom(cores.primaria, 0.05),
        borderBottom: '1px solid rgba(0, 212, 255, 0.2)',
        fontWeight: 700,
    },
    '& .MuiDataGrid-row': {
        borderBottom: `1px solid ${branco(0.05)}`,
        '&:hover': {
            background: tom(cores.primaria, 0.03),
        },
    },
    '& .MuiDataGrid-cell': {
        borderBottom: 'none',
    },
    '& .MuiDataGrid-footerContainer': {
        borderTop: `1px solid ${doVisual('rgba(0, 212, 255, 0.2)', cores.borda)}`,
        background: doVisual('rgba(5, 11, 24, 0.8)', cores.superficie),
    },
}));

// embutido: aba de "Auditoria e logs" (sem cabeçalho e margem próprios)
const AuditLogs = ({ embutido = false }) => {
    const {
        logs,
        loading,
        pagination,
        filters,
        handleFilterChange,
        fetchLogs,
        eventoId
    } = useAudit();

    const getActionColor = (acao) => {
        if (acao.includes('DELETE')) return cores.erro;
        if (acao.includes('RESET') || acao.includes('BLOCK')) return cores.alerta;
        if (acao.includes('CREATE') || acao.includes('SYNC')) return cores.primaria;
        if (acao.includes('APPROVE') || acao.includes('AUDIT')) return cores.sucesso;
        return cores.textoSuave;
    };

    const columns = [
        {
            field: 'created_at',
            headerName: 'Data/Hora',
            width: 165,
            minWidth: 150,
            renderCell: (params) => (
                <Typography variant="body2" sx={{ fontWeight: 600, color: cores.primaria, fontFamily: '"Inter", sans-serif', fontSize: '0.8125rem' }}>
                    {format(new Date(params.value), 'dd/MM/yy HH:mm:ss')}
                </Typography>
            )
        },
        {
            field: 'usuario_nome',
            headerName: 'Operador',
            flex: 1,
            minWidth: 180,
            renderCell: (params) => (
                <Stack direction="row" spacing={1.5} alignItems="center">
                    <Avatar sx={{ width: 24, height: 24, fontSize: '0.75rem', bgcolor: 'secondary.main' }}>
                        {params.value?.charAt(0) || 'U'}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{params.value || 'Sistema'}</Typography>
                        <Typography variant="caption" sx={{ opacity: 0.7 }} noWrap display="block">{params.row.usuario_email}</Typography>
                    </Box>
                </Stack>
            )
        },
        {
            field: 'recurso',
            headerName: 'Módulo',
            width: 130,
            minWidth: 120,
            renderCell: (params) => (
                <Chip
                    label={params.value}
                    size="small"
                    variant="outlined"
                    sx={{ border: `1px solid ${branco(0.1)}`, fontWeight: 700, fontSize: '0.75rem' }}
                />
            )
        },
        {
            field: 'acao',
            headerName: 'Ação Executada',
            flex: 1,
            minWidth: 180,
            renderCell: (params) => (
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: getActionColor(params.value) }} noWrap>
                        {params.value?.replace(/_/g, ' ')}
                    </Typography>
                    <Typography variant="caption" sx={{ display: 'block', opacity: 0.6, fontSize: '0.75rem' }} noWrap>
                        ID Target: {params.row.recurso_id?.substring(0, 8)}...
                    </Typography>
                </Box>
            )
        },
        {
            field: 'detalhes',
            headerName: 'Detalhes',
            flex: 1,
            minWidth: 200,
            renderCell: (params) => (
                <Tooltip title={JSON.stringify(params.value, null, 2)} arrow>
                    <Typography variant="caption" noWrap sx={{ cursor: 'help', opacity: 0.8, maxWidth: 220 }}>
                        {JSON.stringify(params.value)}
                    </Typography>
                </Tooltip>
            )
        }
    ];

    if (!eventoId) {
        return (
            <Box p={4} textAlign="center">
                <SecurityIcon sx={{ fontSize: 80, color: branco(0.1), mb: 2 }} />
                <Typography variant="h5" color="textSecondary">Selecione um console A2 Eventos / NZT para acessar a auditoria.</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: embutido ? 0 : { xs: 1.5, sm: 2.5, md: 3 }, position: 'relative', overflowX: 'hidden' }}>
            {/* Header Security Label */}
            {!embutido && <Box mb={{ xs: 2, sm: 3 }} display="flex" flexDirection={{ xs: 'column', sm: 'row' }} gap={1.5} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }}>
                <PageHeader
                    title="Logs de auditoria"
                    subtitle="Trilha de transparência operacional e histórico de ações administrativas."
                    icon={<HistoryIcon sx={{ color: cores.primaria, fontSize: 32 }} />}
                    sx={{ mb: 0 }}
                />
                <Chip
                    icon={<SecurityIcon sx={{ color: `${neon('#00FF88')} !important` }} />}
                    label="Ambiente monitorado"
                    sx={{
                        background: 'rgba(0, 255, 136, 0.1)',
                        border: '1px solid rgba(0, 255, 136, 0.3)',
                        color: cores.sucesso,
                        fontWeight: 700,
                        fontSize: '0.75rem',
                        height: 32
                    }}
                />
            </Box>}

            {/* Filters Section */}
            <GlassCard sx={{ mb: 2.5, p: { xs: 2, sm: 3 } }}>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} sm={4}>
                        <TextField
                            fullWidth
                            size="small"
                            select
                            label="Filtrar por módulo"
                            value={filters.recurso}
                            onChange={(e) => handleFilterChange({ recurso: e.target.value })}
                            variant="outlined"
                        >
                            <MenuItem value="">Todos</MenuItem>
                            <MenuItem value="USUARIOS">Operadores</MenuItem>
                            <MenuItem value="PESSOAS">Participantes</MenuItem>
                            <MenuItem value="DOCUMENTOS">Documentos</MenuItem>
                            <MenuItem value="CHECKIN">Operacional</MenuItem>
                        </TextField>
                    </Grid>
                    <Grid item xs={6} sm={3.5}>
                        <TextField
                            fullWidth
                            size="small"
                            label="Data início"
                            type="date"
                            InputLabelProps={{ shrink: true }}
                            value={filters.data_inicio}
                            onChange={(e) => handleFilterChange({ data_inicio: e.target.value })}
                        />
                    </Grid>
                    <Grid item xs={6} sm={3.5}>
                        <TextField
                            fullWidth
                            size="small"
                            label="Data fim"
                            type="date"
                            InputLabelProps={{ shrink: true }}
                            value={filters.data_fim}
                            onChange={(e) => handleFilterChange({ data_fim: e.target.value })}
                        />
                    </Grid>
                    <Grid item xs={12} sm={1} sx={{ display: 'flex', justifyContent: { xs: 'flex-end', sm: 'center' } }}>
                        <IconButton
                            onClick={() => fetchLogs(1)}
                            title="Atualizar logs"
                            sx={{
                                width: 40,
                                height: 40,
                                background: doVisual(`linear-gradient(135deg, ${neon('#00D4FF')} 0%, ${neon('#00FF88')} 100%)`, cores.primaria),
                                color: textoSobre(cores.primaria),
                                boxShadow: '0 0 15px rgba(0, 212, 255, 0.3)',
                                '&:hover': { transform: 'scale(1.05)' }
                            }}
                        >
                            <RefreshIcon fontSize="small" />
                        </IconButton>
                    </Grid>
                </Grid>
            </GlassCard>

            {/* Data Grid Section */}
            <GlassCard sx={{ height: { xs: 480, sm: 600 }, position: 'relative' }}>
                {loading && <LinearProgress color="secondary" sx={{ position: 'absolute', top: 0, left: 0, right: 0 }} />}
                <StyledDataGrid
                    rows={logs}
                    columns={columns}
                    hideFooter
                    density="comfortable"
                    disableSelectionOnClick
                    components={{
                        Toolbar: () => (
                            <GridToolbarContainer sx={{ p: 1.5, justifyContent: 'flex-end' }}>
                                <GridToolbarExport
                                    sx={{
                                        color: cores.primaria,
                                        fontWeight: 700,
                                        border: '1px solid rgba(0, 212, 255, 0.3)',
                                        px: 2,
                                        '&:hover': { background: tom(cores.primaria, 0.1) }
                                    }}
                                />
                            </GridToolbarContainer>
                        )
                    }}
                />

                {/* Custom Pagination */}
                <Box p={1.5} display="flex" justifyContent="center">
                    <Stack spacing={1} alignItems="center">
                        <Pagination
                            size="small"
                            count={pagination.pages}
                            page={pagination.page}
                            onChange={(e, value) => fetchLogs(value)}
                            color="secondary"
                            showFirstButton
                            showLastButton
                        />
                        <Typography variant="caption" sx={{ opacity: 0.6 }}>
                            Mostrando {(pagination.page - 1) * pagination.limit + 1} - {Math.min(pagination.page * pagination.limit, pagination.total)} de {pagination.total} registros
                        </Typography>
                    </Stack>
                </Box>
            </GlassCard>
        </Box>
    );
};

export default AuditLogs;
