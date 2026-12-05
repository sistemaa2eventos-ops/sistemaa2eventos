import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Stack,
    IconButton,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    TextField,
    Button,
    Grid,
    Select,
    MenuItem,
    InputLabel,
    FormControl,
    OutlinedInput,
    Chip,
    Switch,
    FormControlLabel
} from '@mui/material';
import { useSnackbar } from 'notistack';
import {
    Add as AddIcon,
    Delete as DeleteIcon,
    Edit as EditIcon,
    Circle as CircleIcon
} from '@mui/icons-material';
import api from '../../services/api';
import GlassCard from '../../components/common/GlassCard';
import PageHeader from '../../components/common/PageHeader';
import NeonButton from '../../components/common/NeonButton';
import DataTable from '../../components/common/DataTable';

import { botaoSecundario, cores, tom } from '../../styles/tokens';
import { branco } from '../../utils/corLegada';
const MenuProps = {
    PaperProps: {
        sx: {
            background: cores.superficie,
            border: '1px solid rgba(0, 212, 255, 0.2)',
        },
    },
};

const ConfigPulseiras = ({ embedded = false }) => {
    const [pulseiras, setPulseiras] = useState([]);
    const [areas, setAreas] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [openDialog, setOpenDialog] = useState(false);
    const [openDeleteConfirm, setOpenDeleteConfirm] = useState(false);
    const [itemToDelete, setItemToDelete] = useState(null);
    const { enqueueSnackbar } = useSnackbar();

    const [formData, setFormData] = useState({
        nome_tipo: '',
        cor_hex: cores.primaria,
        fase: 'todas',
        data_especifica: '',
        hora_inicio: '',
        hora_fim: '',
        numero_inicial: '',
        numero_final: '',
        tipo_leitura: 'qr_code',
        areas_permitidas: [],
        prefixo_codigo: '',
        alerta_duplicidade: true,
        tempo_confirmacao_checkout: 3
    });

    const [editingId, setEditingId] = useState(null);

    const columns = [
        {
            id: 'cor_hex',
            label: 'COR',
            minWidth: 80,
            format: (val) => (
                <CircleIcon sx={{ color: val, border: `1px solid ${branco(0.2)}`, borderRadius: '50%' }} />
            )
        },
        {
            id: 'nome_tipo',
            label: 'Código social',
            minWidth: 150,
            format: (val) => (
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{val?.toUpperCase()}</Typography>
            )
        },
        {
            id: 'tipo_leitura',
            label: 'Método de leitura',
            minWidth: 150,
            format: (val) => {
                const map = {
                    'qr_code': 'QR CODE',
                    'barcode_ean13': 'EAN-13',
                    'barcode_128': 'CODE 128',
                    'barcode_39': 'CODE 39',
                    'number_only': 'SOMENTE NÚMERO'
                };
                return (
                    <Chip
                        label={map[val] || 'QR CODE'}
                        size="small"
                        variant="outlined"
                        sx={{ borderColor: branco(0.2), color: 'text.secondary', fontSize: '0.75rem' }}
                    />
                );
            }
        },
        {
            id: 'fase',
            label: 'Etapa / Fase',
            minWidth: 140,
            format: (val, row) => {
                const mapFase = {
                    'todas': { label: 'Todas as fases', color: cores.primaria, bg: tom(cores.primaria, 0.1) },
                    'montagem': { label: 'Montagem', color: cores.alerta, bg: 'rgba(255, 184, 0, 0.1)' },
                    'evento': { label: 'Evento (Show)', color: cores.sucesso, bg: 'rgba(0, 255, 136, 0.1)' },
                    'desmontagem': { label: 'Desmontagem', color: '#FF0055', bg: 'rgba(255, 0, 85, 0.1)' }
                };
                const config = mapFase[val || 'todas'] || mapFase.todas;
                return (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        <Chip
                            label={config.label}
                            size="small"
                            sx={{
                                background: config.bg,
                                color: config.color,
                                border: `1px solid ${config.color}33`,
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                width: 'fit-content'
                            }}
                        />
                        {(row.data_especifica || (row.hora_inicio && row.hora_fim)) && (
                            <Typography variant="caption" sx={{ color: branco(0.6), fontSize: '0.75rem' }}>
                                {row.data_especifica && `📅 ${row.data_especifica} `}
                                {row.hora_inicio && row.hora_fim && `⏰ ${row.hora_inicio.slice(0, 5)} - ${row.hora_fim.slice(0, 5)}`}
                            </Typography>
                        )}
                    </Box>
                );
            }
        },
        {
            id: 'lote',
            label: 'Lote numérico',
            minWidth: 150,
            format: (_, row) => (
                <Typography variant="body2" sx={{ fontFamily: '"Inter", sans-serif', letterSpacing: '1px' }}>
                    {row.numero_inicial} — {row.numero_final}
                </Typography>
            )
        },
        {
            id: 'pulseira_areas_permitidas',
            label: 'Permissões de zona',
            minWidth: 200,
            format: (permits) => (
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                    {permits?.map((p, i) => (
                        <Chip
                            key={i}
                            label={p.evento_areas?.nome_area}
                            size="small"
                            sx={{ background: tom(cores.primaria, 0.1), color: cores.primaria, fontSize: '0.75rem', fontWeight: 700 }}
                        />
                    ))}
                    {!permits?.length && <Typography variant="caption" color="error">Sem acesso</Typography>}
                </Box>
            )
        },
        {
            id: 'acoes',
            label: 'Ações',
            minWidth: 120,
            align: 'center',
            format: (value, row) => (
                <Stack direction="row" spacing={1} justifyContent="center">
                    <IconButton
                        size="small"
                        onClick={() => handleOpenDialog(row)}
                        sx={{ color: cores.primaria, background: tom(cores.primaria, 0.05) }}
                        title="Editar"
                    >
                        <EditIcon fontSize="small" />
                    </IconButton>
                    <IconButton
                        size="small"
                        onClick={() => handleDelete(row.id)}
                        sx={{ color: cores.erro, background: 'rgba(255,51,102,0.05)' }}
                        title="Excluir"
                    >
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </Stack>
            ),
        },
    ];

    const loadData = useCallback(async () => {
        try {
            const eventoId = sessionStorage.getItem("active_evento_id") || localStorage.getItem("active_evento_id");
            setLoading(true);
            const [respPulseiras, respAreas] = await Promise.all([
                api.get('/config/pulseiras', { params: { evento_id: eventoId } }),
                api.get('/config/areas', { params: { evento_id: eventoId } })
            ]);
            setPulseiras(respPulseiras.data.data || []);
            setAreas(respAreas.data.data || []);
        } catch (error) {
            enqueueSnackbar('Erro ao carregar dados das pulseiras e áreas.', { variant: 'error' });
        } finally {
            setLoading(false);
        }
    }, [enqueueSnackbar]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleOpenDialog = (pulseira = null) => {
        if (pulseira) {
            setEditingId(pulseira.id);
            setFormData({
                nome_tipo: pulseira.nome_tipo || '',
                cor_hex: pulseira.cor_hex || cores.primaria,
                fase: pulseira.fase || 'todas',
                data_especifica: pulseira.data_especifica || '',
                hora_inicio: pulseira.hora_inicio ? pulseira.hora_inicio.slice(0, 5) : '',
                hora_fim: pulseira.hora_fim ? pulseira.hora_fim.slice(0, 5) : '',
                numero_inicial: pulseira.numero_inicial || '',
                numero_final: pulseira.numero_final || '',
                tipo_leitura: pulseira.tipo_leitura || 'qr_code',
                areas_permitidas: pulseira.pulseira_areas_permitidas?.map(p => p.area_id) || [],
                prefixo_codigo: pulseira.prefixo_codigo || '',
                alerta_duplicidade: pulseira.alerta_duplicidade !== false,
                tempo_confirmacao_checkout: pulseira.tempo_confirmacao_checkout || 3
            });
        } else {
            setEditingId(null);
            setFormData({
                nome_tipo: '',
                cor_hex: cores.primaria,
                fase: 'todas',
                data_especifica: '',
                hora_inicio: '',
                hora_fim: '',
                numero_inicial: '',
                numero_final: '',
                tipo_leitura: 'qr_code',
                areas_permitidas: [],
                prefixo_codigo: '',
                alerta_duplicidade: true,
                tempo_confirmacao_checkout: 3
            });
        }
        setOpenDialog(true);
    };

    const handleCloseDialog = () => {
        setOpenDialog(false);
    };

    const handleAreaChange = (event) => {
        const { target: { value } } = event;
        setFormData({
            ...formData,
            areas_permitidas: typeof value === 'string' ? value.split(',') : value,
        });
    };

    const handleSave = async () => {
        const { nome_tipo, numero_inicial, numero_final } = formData;
        const nInicial = parseInt(numero_inicial);
        const nFinal = parseInt(numero_final);
        if (!nome_tipo || isNaN(nInicial) || isNaN(nFinal)) {
            enqueueSnackbar('Preencha o nome e os números inicial/final com valores válidos.', { variant: 'warning' });
            return;
        }
        if (nFinal < nInicial) {
            enqueueSnackbar('O número final deve ser maior ou igual ao número inicial.', { variant: 'warning' });
            return;
        }

        try {
            setSaving(true);
            const payload = {
                ...formData,
                fase: formData.fase || 'todas',
                data_especifica: formData.data_especifica ? formData.data_especifica : null,
                hora_inicio: formData.hora_inicio ? formData.hora_inicio : null,
                hora_fim: formData.hora_fim ? formData.hora_fim : null,
                numero_inicial: nInicial,
                numero_final: nFinal,
                tempo_confirmacao_checkout: parseInt(formData.tempo_confirmacao_checkout) || 3
            };

            if (editingId) {
                await api.put(`/config/pulseiras/${editingId}`, payload);
                enqueueSnackbar('Pulseira atualizada com sucesso!', { variant: 'success' });
            } else {
                await api.post('/config/pulseiras', payload);
                enqueueSnackbar('Lote de pulseira provisionado com sucesso!', { variant: 'success' });
            }
            handleCloseDialog();
            loadData();
        } catch (error) {
            enqueueSnackbar(error.response?.data?.error || 'Erro crítico no provisionamento.', { variant: 'error' });
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = (id) => {
        setItemToDelete(id);
        setOpenDeleteConfirm(true);
    };

    const confirmDelete = async () => {
        try {
            await api.delete(`/config/pulseiras/${itemToDelete}`);
            enqueueSnackbar('Lote destruído com sucesso.', { variant: 'success' });
            setOpenDeleteConfirm(false);
            setItemToDelete(null);
            loadData();
        } catch (error) {
            enqueueSnackbar('Falha ao remover lote. Verifique se existem pessoas atreladas a este lote.', { variant: 'error' });
        }
    };

    return (
        <Box sx={{ p: embedded ? 0 : { xs: 2, sm: 3, md: 4 }, maxWidth: embedded ? 'none' : 1600, mx: 'auto', width: '100%' }}>
            {!embedded && (
                <PageHeader
                    title="Pulseiras"
                    subtitle="Lotes de pulseiras, suas cores e as áreas que cada uma libera."
                    action={
                        <NeonButton startIcon={<AddIcon />} onClick={handleOpenDialog}>
                            Provisionar lote
                        </NeonButton>
                    }
                />
            )}

            {embedded && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
                    <NeonButton
                        startIcon={<AddIcon />}
                        onClick={handleOpenDialog}
                        size="small"
                    >
                        Provisionar novo lote
                    </NeonButton>
                </Box>
            )}

            <GlassCard glowColor={cores.secundaria} sx={{ p: { xs: 2, sm: 2.5, md: 3 }, mb: 3 }}>
                <DataTable
                    columns={columns}
                    data={pulseiras}
                    loading={loading}
                    sx={{
                        '& .MuiTableHead-root': { background: 'rgba(123,47,190,0.05)' },
                        border: '1px solid rgba(123,47,190,0.05)'
                    }}
                />
            </GlassCard>

            <Dialog 
                open={openDialog} 
                onClose={handleCloseDialog} 
                maxWidth="md" 
                fullWidth 
                disableRestoreFocus
                PaperProps={{
                    sx: {
                        background: cores.superficie,
                        border: '1px solid rgba(0, 212, 255, 0.2)',
                        borderRadius: 1.5,
                        maxHeight: '90vh'
                    }
                }}
            >
                <DialogTitle sx={{ fontFamily: '"Space Grotesk", sans-serif', fontWeight: 700 }}>
                    {editingId ? 'Editar pulseira' : 'Provisionamento de pulseira'}
                </DialogTitle>
                <DialogContent>
                    <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <Grid container spacing={2}>
                            <Grid item xs={8}>
                                <TextField
                                    label="Classificação / Código (Ex: VIP DIAMANTE)"
                                    fullWidth
                                    value={formData.nome_tipo}
                                    onChange={(e) => setFormData({ ...formData, nome_tipo: e.target.value })}
                                />
                            </Grid>
                            <Grid item xs={4}>
                                <TextField
                                    label="Cor (HEX)"
                                    type="color"
                                    fullWidth
                                    value={formData.cor_hex}
                                    onChange={(e) => setFormData({ ...formData, cor_hex: e.target.value })}
                                />
                            </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={4}>
                                <FormControl fullWidth size="small">
                                    <InputLabel>Etapa / Fase de Validade</InputLabel>
                                    <Select
                                        value={formData.fase || 'todas'}
                                        onChange={(e) => setFormData({ ...formData, fase: e.target.value })}
                                        input={<OutlinedInput label="Etapa / Fase de Validade" />}
                                        MenuProps={MenuProps}
                                    >
                                        <MenuItem value="todas">Todas as Fases</MenuItem>
                                        <MenuItem value="montagem">Montagem</MenuItem>
                                        <MenuItem value="evento">Evento (Showday)</MenuItem>
                                        <MenuItem value="desmontagem">Desmontagem</MenuItem>
                                    </Select>
                                </FormControl>
                            </Grid>
                            <Grid item xs={12} sm={4}>
                                <TextField
                                    label="Data específica (opcional)"
                                    type="date"
                                    fullWidth
                                    size="small"
                                    value={formData.data_especifica || ''}
                                    onChange={(e) => setFormData({ ...formData, data_especifica: e.target.value })}
                                    InputLabelProps={{ shrink: true }}
                                    helperText="Válida em todo o dia ou período"
                                />
                            </Grid>
                            <Grid item xs={12} sm={4}>
                                <Box sx={{ display: 'flex', gap: 1 }}>
                                    <TextField
                                        label="Início uso"
                                        type="time"
                                        fullWidth
                                        size="small"
                                        value={formData.hora_inicio || ''}
                                        onChange={(e) => setFormData({ ...formData, hora_inicio: e.target.value })}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                    <TextField
                                        label="Fim uso"
                                        type="time"
                                        fullWidth
                                        size="small"
                                        value={formData.hora_fim || ''}
                                        onChange={(e) => setFormData({ ...formData, hora_fim: e.target.value })}
                                        InputLabelProps={{ shrink: true }}
                                    />
                                </Box>
                            </Grid>
                        </Grid>

                        <Grid container spacing={2}>
                            <Grid item xs={6}>
                                <TextField
                                    label="Corda numérica inicial"
                                    type="number"
                                    fullWidth
                                    value={formData.numero_inicial}
                                    onChange={(e) => setFormData({ ...formData, numero_inicial: e.target.value })}
                                />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField
                                    label="Corda numérica final"
                                    type="number"
                                    fullWidth
                                    value={formData.numero_final}
                                    onChange={(e) => setFormData({ ...formData, numero_final: e.target.value })}
                                />
                            </Grid>
                        </Grid>

                        <TextField
                            label="Prefixo do código (opcional)"
                            fullWidth
                            placeholder="Ex: A2"
                            value={formData.prefixo_codigo}
                            onChange={(e) => setFormData({ ...formData, prefixo_codigo: e.target.value })}
                        />

                        <FormControl fullWidth size="small">
                            <InputLabel>Método de leitura principal</InputLabel>
                            <Select
                                value={formData.tipo_leitura}
                                onChange={(e) => setFormData({ ...formData, tipo_leitura: e.target.value })}
                                input={<OutlinedInput label="Método de leitura principal" />}
                                MenuProps={MenuProps}
                            >
                                <MenuItem value="number_only">Somente número</MenuItem>
                                <MenuItem value="qr_code">QR Code</MenuItem>
                                <MenuItem value="barcode_ean13">EAN-13</MenuItem>
                                <MenuItem value="barcode_128">CODE 128</MenuItem>
                                <MenuItem value="barcode_39">CODE 39</MenuItem>
                            </Select>
                        </FormControl>

                        <FormControl fullWidth size="small">
                            <InputLabel id="areas-label">Zonas de acesso permitidas</InputLabel>
                            <Select
                                labelId="areas-label"
                                multiple
                                value={formData.areas_permitidas}
                                onChange={handleAreaChange}
                                input={<OutlinedInput label="Zonas de acesso permitidas" />}
                                renderValue={(selected) => (
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                        {selected.map((value) => {
                                            const areaObj = areas.find(a => a.id === value);
                                            return <Chip key={value} label={areaObj?.nome_area} size="small" />;
                                        })}
                                    </Box>
                                )}
                                MenuProps={MenuProps}
                            >
                                {areas.map((area) => (
                                    <MenuItem key={area.id} value={area.id}>
                                        {area.nome_area}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <Grid container spacing={2}>
                            <Grid item xs={6}>
                                <TextField
                                    label="Tempo confirmação checkout (seg)"
                                    type="number"
                                    fullWidth
                                    value={formData.tempo_confirmacao_checkout}
                                    onChange={(e) => setFormData({ ...formData, tempo_confirmacao_checkout: e.target.value })}
                                    helperText="Tempo de espera após bipar"
                                />
                            </Grid>
                            <Grid item xs={6} sx={{ display: 'flex', alignItems: 'center' }}>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={formData.alerta_duplicidade}
                                            onChange={(e) => setFormData({ ...formData, alerta_duplicidade: e.target.checked })}
                                        />
                                    }
                                    label="Alerta de duplicidade"
                                />
                            </Grid>
                        </Grid>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button variant="outlined" onClick={handleCloseDialog} disabled={saving} sx={botaoSecundario}>Cancelar</Button>
                    <NeonButton onClick={handleSave} loading={saving} autoFocus>
                        {editingId ? 'Salvar alterações' : 'Criar lote'}
                    </NeonButton>
                </DialogActions>
            </Dialog>

            {/* Confirm Delete Dialog */}
            <Dialog open={openDeleteConfirm} onClose={() => setOpenDeleteConfirm(false)}>
                <DialogTitle>Confirmar exclusão</DialogTitle>
                <DialogContent>
                    <Typography>Tem certeza que deseja destruir este lote de pulseiras? Esta ação é irreversível.</Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenDeleteConfirm(false)}>Não, manter</Button>
                    <Button onClick={confirmDelete} color="error" variant="contained">Sim, destruir</Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default ConfigPulseiras;
