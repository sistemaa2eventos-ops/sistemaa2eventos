import React from 'react';
import { Box, Typography, Stack, Avatar, IconButton, Tooltip, Switch, FormControlLabel } from '@mui/material';
import {
    Event as EventIcon,
    LocationOn as LocationIcon,
    CalendarToday as CalendarIcon,
    History as ResetIcon,
    PlayArrow as StartIcon,
    Edit as EditIcon,
    Delete as DeleteIcon
} from '@mui/icons-material';
import { styled } from '@mui/material/styles';
import { format } from 'date-fns';
import GlassCard from '../common/GlassCard';
import NeonButton from '../common/NeonButton';
import { cores, tom } from '../../styles/tokens';
import { branco, preto } from '../../utils/corLegada';

const EventBadge = styled(Box)(({ status }) => ({
    fontWeight: 700,
    fontSize: '0.75rem',
    height: 24,
    padding: '0 10px',
    borderRadius: 12,
    display: 'flex',
    alignItems: 'center',
    background: status === 'ativo' ? 'rgba(0, 255, 136, 0.1)' : 'rgba(255, 184, 0, 0.1)',
    color: status === 'ativo' ? cores.sucesso : cores.alerta,
    border: `1px solid ${status === 'ativo' ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 184, 0, 0.2)'}`,
    letterSpacing: '1px'
}));

const EventCard = ({ evento, toggleStatus, handleGerenciar, handleOpenDialog, handleDelete }) => {
    return (
        <GlassCard glowColor={cores.primaria}>
            <Box sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Avatar sx={{ bgcolor: tom(cores.primaria, 0.1), color: cores.primaria, width: 56, height: 56 }}>
                        <EventIcon fontSize="large" />
                    </Avatar>
                    <Stack alignItems="flex-end">
                        {/* Status em texto só quando não for o da chave (ativo/inativo) */}
                        {!['ativo', 'inativo'].includes(evento.status) && <EventBadge status={evento.status}>{evento.status}</EventBadge>}
                        <FormControlLabel
                            control={
                                <Switch
                                    size="small"
                                    checked={evento.status === 'ativo'}
                                    onChange={() => toggleStatus(evento)}
                                    color="success"
                                />
                            }
                            label={<Typography variant="caption" sx={{ color: 'text.secondary' }}>{evento.status === 'ativo' ? 'Ativo' : 'Inativo'}</Typography>}
                            labelPlacement="start"
                        />
                    </Stack>
                </Box>

                <Typography variant="h5" sx={{ fontWeight: 700, color: cores.textoForte, mb: 1, letterSpacing: '1px' }}>
                    {evento.nome}
                </Typography>

                <Stack spacing={1} sx={{ mb: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                        <LocationIcon sx={{ fontSize: 16 }} />
                        <Typography variant="body2">{evento.local || 'Local não definido'}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                        <CalendarIcon sx={{ fontSize: 16 }} />
                        <Typography variant="body2">
                            {evento.data_inicio && !isNaN(new Date(evento.data_inicio).getTime()) ? format(new Date(evento.data_inicio), "dd/MM/yy") : '??'} 
                            {' '}até{' '} 
                            {evento.data_fim && !isNaN(new Date(evento.data_fim).getTime()) ? format(new Date(evento.data_fim), "dd/MM/yy") : '??'}
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: cores.sucesso }}>
                        <ResetIcon sx={{ fontSize: 16 }} />
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>Fechamento do turno: {String(evento.horario_reset || '00:00').slice(0, 5)}</Typography>
                    </Box>
                </Stack>

                <Box
                    sx={{
                        display: 'flex',
                        gap: 1.5,
                        p: 2,
                        background: preto(0.2),
                        borderRadius: 1.5,
                        border: '1px solid rgba(0,212,255,0.05)',
                        mb: 3
                    }}
                >
                    <Box sx={{ flex: 1, textAlign: 'center' }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Empresas</Typography>
                        <Typography variant="h6" sx={{ color: cores.primaria, fontWeight: 700 }}>
                            {String(evento.total_empresas || 0).padStart(2, '0')}
                        </Typography>
                    </Box>
                    <Box sx={{ width: '1px', background: branco(0.05) }} />
                    <Box sx={{ flex: 1, textAlign: 'center' }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>Pessoas</Typography>
                        <Typography variant="h6" sx={{ color: cores.secundaria, fontWeight: 700 }}>
                            {evento.total_pessoas > 1000
                                ? `${(evento.total_pessoas / 1000).toFixed(1)}k`
                                : evento.total_pessoas || 0}
                        </Typography>
                    </Box>
                </Box>

                <Box sx={{ display: 'flex', gap: 1 }}>
                    <NeonButton
                        fullWidth
                        variant="outlined"
                        size="small"
                        startIcon={<StartIcon />}
                        onClick={() => handleGerenciar(evento)}
                    >
                        Abrir evento
                    </NeonButton>
                    <Tooltip title="Editar">
                        <IconButton
                            onClick={() => handleOpenDialog(evento)}
                            sx={{ border: '1px solid rgba(0,212,255,0.1)', borderRadius: 1.5 }}
                        >
                            <EditIcon fontSize="small" sx={{ color: cores.primaria }} />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Excluir">
                        <IconButton
                            onClick={() => handleDelete(evento.id)}
                            sx={{ border: '1px solid rgba(255, 51, 102, 0.1)', borderRadius: 1.5 }}
                        >
                            <DeleteIcon fontSize="small" sx={{ color: cores.erro }} />
                        </IconButton>
                    </Tooltip>
                </Box>
            </Box>
        </GlassCard>
    );
};

export default EventCard;
