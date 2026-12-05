import React from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Tabs,
    Tab,
    Box,
    TextField,
    Grid,
    Divider,
    Typography,
    FormControlLabel,
    Switch,
    FormGroup,
    Checkbox,
    Alert,
    Stack,
    Button
} from '@mui/material';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import NeonButton from '../common/NeonButton';
import CampoImagemEvento from './identidade/CampoImagemEvento';

import { botaoSecundario, cores, tom } from '../../styles/tokens';
import { branco, preto } from '../../utils/corLegada';
const COR_VALIDA = /^#[0-9a-f]{6}$/i;

/** Cor com amostra clicável e código #RRGGBB digitável; vazio = cor padrão do sistema. */
const CampoCor = ({ rotulo, ajuda, valor, padrao, onChange }) => {
    const [texto, setTexto] = React.useState(valor || '');
    React.useEffect(() => { setTexto(valor || ''); }, [valor]);
    const efetiva = COR_VALIDA.test(valor || '') ? valor : padrao;
    return (
        <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.75 }}>{rotulo}</Typography>
            <Stack direction="row" spacing={1} alignItems="center">
                <Box
                    component="label"
                    title="Escolher cor"
                    sx={{ position: 'relative', width: 44, height: 40, flexShrink: 0, borderRadius: 1, cursor: 'pointer', bgcolor: efetiva, border: `1px solid ${branco(0.3)}` }}
                >
                    <input
                        type="color"
                        value={efetiva}
                        onChange={(e) => onChange(e.target.value)}
                        aria-label={rotulo}
                        style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                    />
                </Box>
                <TextField
                    size="small"
                    value={texto}
                    placeholder={padrao}
                    onChange={(e) => {
                        const v = e.target.value.trim();
                        setTexto(v);
                        const comHash = v && !v.startsWith('#') ? `#${v}` : v;
                        if (!v) onChange('');
                        else if (COR_VALIDA.test(comHash)) onChange(comHash.toLowerCase());
                    }}
                    error={!!texto && !COR_VALIDA.test(texto.startsWith('#') ? texto : `#${texto}`)}
                    inputProps={{ 'aria-label': `${rotulo} (código)`, maxLength: 7, spellCheck: false }}
                    sx={{ flex: 1, minWidth: 0 }}
                />
                {valor && (
                    <Button size="small" onClick={() => onChange('')} sx={{ flexShrink: 0 }}>Padrão</Button>
                )}
            </Stack>
            {ajuda && <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', mt: 0.5 }}>{ajuda}</Typography>}
        </Box>
    );
};

const EventFormDialog = ({
    open,
    onClose,
    selectedEvento,
    tabValue,
    setTabValue,
    formData,
    setFormData,
    handleSave,
    saving,
    generateDateRange,
    handleSelectAll,
    handleClearAll,
    handleDateToggle
}) => {
    const isNew = !selectedEvento;

    return (
        <Dialog 
            open={open} 
            onClose={onClose} 
            maxWidth="md" 
            fullWidth
            PaperProps={{
                sx: {
                    minHeight: { md: '80dvh' },
                    maxHeight: { sm: 'calc(100dvh - 24px)', md: '90dvh' },
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                    }
            }}
        >
            <DialogTitle sx={{ 
                fontFamily: '"Space Grotesk", sans-serif', 
                fontWeight: 700,
                borderBottom: `1px solid ${branco(0.05)}`, 
                py: 2.5, 
                px: { xs: 2.5, md: 4 } 
            }}>
                {isNew ? 'Novo evento' : 'Modificar evento'}
            </DialogTitle>
            <DialogContent sx={{ 
                p: { xs: 2, md: 5 }, 
                pr: { xs: 2, md: 2 }, 
                pb: 8,
                overflowY: 'auto', 
                display: 'flex', 
                flexDirection: 'column', 
                minHeight: 0, 
                flex: '1 1 auto', 
                '&::-webkit-scrollbar': { width: '8px' }, 
                '&::-webkit-scrollbar-thumb': { background: tom(cores.primaria, 0.4), borderRadius: '8px' }, 
                '&::-webkit-scrollbar-track': { background: branco(0.02) } 
            }}>
                <Box sx={{ pr: { xs: 0, md: 1 }, pb: 6, flex: 1 }}>
                <Tabs
                    value={tabValue}
                    onChange={(e, v) => setTabValue(v)}
                    sx={{ borderBottom: `1px solid ${branco(0.1)}`, mb: 3 }}
                >
                    <Tab label="Informações" sx={{ fontWeight: 700 }} />
                    <Tab label="Fases e datas" sx={{ fontWeight: 700 }} />
                </Tabs>

                {tabValue === 0 ? (
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <TextField
                            label="Nome do evento"
                            fullWidth
                            value={formData.nome}
                            onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                        />
                        <TextField
                            label="Localização"
                            fullWidth
                            value={formData.local}
                            onChange={(e) => setFormData({ ...formData, local: e.target.value })}
                        />
                        <Grid container spacing={2}>
                            <Grid item xs={6}>
                                <TextField
                                    label="Data início"
                                    type="date"
                                    fullWidth
                                    InputLabelProps={{ shrink: true }}
                                    value={formData.data_inicio}
                                    onChange={(e) => setFormData({ ...formData, data_inicio: e.target.value })}
                                />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField
                                    label="Data fim"
                                    type="date"
                                    fullWidth
                                    InputLabelProps={{ shrink: true }}
                                    value={formData.data_fim}
                                    onChange={(e) => setFormData({ ...formData, data_fim: e.target.value })}
                                />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField
                                    label="Horário reset diário"
                                    type="time"
                                    fullWidth
                                    InputLabelProps={{ shrink: true }}
                                    value={formData.horario_reset}
                                    onChange={(e) => setFormData({ ...formData, horario_reset: e.target.value })}
                                    helperText="Horário que os logs expiram para novo check-in"
                                />
                            </Grid>
                            <Grid item xs={6}>
                                <TextField
                                    label="Capacidade"
                                    type="number"
                                    fullWidth
                                    value={formData.capacidade_total}
                                    onChange={(e) => setFormData({ ...formData, capacidade_total: e.target.value })}
                                />
                            </Grid>
                        </Grid>

                        <Divider sx={{ my: 1, borderColor: branco(0.05) }} />

                        <Typography variant="subtitle2" sx={{ color: cores.primaria, fontWeight: 700, mb: 1 }}>
                            Configurações de fluxo
                        </Typography>

                        <Box sx={{ p: 2, background: preto(0.2), borderRadius: 1.5, border: '1px solid rgba(0,212,255,0.1)' }}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        checked={formData.impressao_etiquetas}
                                        onChange={(e) => setFormData({ ...formData, impressao_etiquetas: e.target.checked })}
                                        color="primary"
                                    />
                                }
                                label={<Typography variant="body2">Habilitar impressão de etiquetas</Typography>}
                            />
                            <Typography variant="caption" display="block" sx={{ color: 'text.secondary', mb: 2, ml: 1 }}>
                                Ditará se o check-in dispara comando de impressão térmica.
                            </Typography>

                            <Typography variant="caption" sx={{ color: cores.textoForte, fontWeight: 700, display: 'block', mb: 1, ml: 1 }}>
                                Métodos de check-in permitidos
                            </Typography>
                            <FormGroup row sx={{ ml: 1, mb: 2 }}>
                                {[
                                    { id: 'facial', label: 'Reconhecimento facial' },
                                    { id: 'pulseira', label: 'Pulseira/barcode' }
                                ].map(method => (
                                    <FormControlLabel
                                        key={method.id}
                                        control={
                                            <Checkbox
                                                size="small"
                                                checked={formData.tipos_checkin?.includes(method.id)}
                                                onChange={(e) => {
                                                    const current = [...(formData.tipos_checkin || [])];
                                                    if (e.target.checked) {
                                                        if (!current.includes(method.id)) current.push(method.id);
                                                    } else {
                                                        const idx = current.indexOf(method.id);
                                                        if (idx > -1) current.splice(idx, 1);
                                                    }
                                                    setFormData({ ...formData, tipos_checkin: current });
                                                }}
                                            />
                                        }
                                        label={<Typography variant="caption" sx={{ }}>{method.label}</Typography>}
                                    />
                                ))}
                            </FormGroup>

                            <Typography variant="caption" sx={{ color: cores.textoForte, fontWeight: 700, display: 'block', mb: 1, ml: 1 }}>
                                Métodos de check-out permitidos
                            </Typography>
                            <FormGroup row sx={{ ml: 1 }}>
                                {[
                                    { id: 'facial', label: 'Reconhecimento facial' },
                                    { id: 'pulseira', label: 'Pulseira/barcode' }
                                ].map(method => (
                                    <FormControlLabel
                                        key={method.id}
                                        control={
                                            <Checkbox
                                                size="small"
                                                checked={formData.tipos_checkout?.includes(method.id)}
                                                onChange={(e) => {
                                                    const current = [...(formData.tipos_checkout || [])];
                                                    if (e.target.checked) {
                                                        if (!current.includes(method.id)) current.push(method.id);
                                                    } else {
                                                        const idx = current.indexOf(method.id);
                                                        if (idx > -1) current.splice(idx, 1);
                                                    }
                                                    setFormData({ ...formData, tipos_checkout: current });
                                                }}
                                            />
                                        }
                                        label={<Typography variant="caption" sx={{ }}>{method.label}</Typography>}
                                    />
                                ))}
                            </FormGroup>
                        </Box>

                        <Divider sx={{ my: 2, borderColor: branco(0.05) }} />

                        <Typography variant="subtitle2" sx={{ color: cores.secundaria, fontWeight: 700, mb: 1 }}>
                            Identidade visual do evento
                        </Typography>

                        <Box sx={{ p: { xs: 1.5, sm: 2 }, background: preto(0.2), borderRadius: 1.5, border: '1px solid rgba(123,47,190,0.1)' }}>
                            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                                <CampoCor
                                    rotulo="Cor primária"
                                    ajuda="Cor principal do evento"
                                    valor={formData.cor_primaria || ''}
                                    padrao="#00d4ff"
                                    onChange={(v) => setFormData(f => ({ ...f, cor_primaria: v }))}
                                />
                                <CampoCor
                                    rotulo="Cor secundária"
                                    ajuda="Cor de destaque"
                                    valor={formData.cor_secundaria || ''}
                                    padrao="#7b2fbe"
                                    onChange={(v) => setFormData(f => ({ ...f, cor_secundaria: v }))}
                                />
                            </Box>
                            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 2fr' }, gap: 2.5, mt: 2.5 }}>
                                <CampoImagemEvento
                                    tipo="logo"
                                    rotulo="Logo"
                                    ajuda="Aparece no site público, no portal da empresa e nos crachás"
                                    valor={formData.logo_url || ''}
                                    original={formData.logo_original_url || ''}
                                    onChange={({ url, original }) => setFormData(f => ({ ...f, logo_url: url, logo_original_url: original }))}
                                />
                                <CampoImagemEvento
                                    tipo="banner"
                                    rotulo="Capa (banner)"
                                    ajuda="Faixa no topo do formulário público e do portal. Recomendado 3:1"
                                    valor={formData.banner_url || ''}
                                    original={formData.banner_original_url || ''}
                                    onChange={({ url, original }) => setFormData(f => ({ ...f, banner_url: url, banner_original_url: original }))}
                                />
                            </Box>
                        </Box>

                        <Divider sx={{ my: 2, borderColor: branco(0.05) }} />

                        {/* Os campos do formulário de pré-cadastro ficam em Configurações → Credenciamento (lugar único) */}
                        <Alert severity="info" sx={{ mt: 1 }}>
                            Os campos do formulário de pré-cadastro e os documentos pedidos ficam em <b>Configurações → Credenciamento</b> e <b>Documentos</b>.
                        </Alert>
                    </Box>
                ) : (
                    <Box>
                        {!formData.data_inicio || !formData.data_fim ? (
                            <Alert severity="info">Defina as datas de início e fim na aba Informações para configurar as fases.</Alert>
                        ) : (
                            <Stack spacing={4} sx={{ mb: 4 }}>
                                {[
                                    { id: 'montagem', label: 'Montagem', color: cores.primaria, bg: tom(cores.primaria, 0.04), border: tom(cores.primaria, 0.15) },
                                    { id: 'evento', label: 'Evento', color: cores.sucesso, bg: 'rgba(0,255,136,0.04)', border: 'rgba(0,255,136,0.15)' },
                                    { id: 'desmontagem', label: 'Desmontagem', color: cores.alerta, bg: 'rgba(255,184,0,0.05)', border: 'rgba(255,184,0,0.25)' }
                                ].map(phase => {
                                    const selectedCount = (formData[`datas_${phase.id}`] || []).length;
                                    const allDates = generateDateRange();

                                    return (
                                        <Box 
                                            key={phase.id} 
                                            sx={{ 
                                                p: { xs: 1.5, sm: 2.5 }, 
                                                borderRadius: 1.5, 
                                                bgcolor: phase.bg, 
                                                border: `1px solid ${phase.border}` 
                                            }}
                                        >
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                                    <Typography variant="subtitle2" sx={{ color: phase.color, fontWeight: 700, letterSpacing: '1px' }}>
                                                        {phase.label}
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ color: branco(0.5), fontSize: '0.75rem' }}>
                                                        ({selectedCount}/{allDates.length} dias selecionados)
                                                    </Typography>
                                                </Box>
                                                <Stack direction="row" spacing={1}>
                                                    <Button 
                                                        size="small" 
                                                        onClick={() => handleSelectAll(phase.id)} 
                                                        sx={{ fontSize: '0.75rem', color: phase.color, border: `1px solid ${phase.border}`, py: 0.2 }}
                                                    >
                                                        Tudo
                                                    </Button>
                                                    <Button 
                                                        size="small" 
                                                        onClick={() => handleClearAll(phase.id)} 
                                                        color="error" 
                                                        sx={{ fontSize: '0.75rem', py: 0.2 }}
                                                    >
                                                        Limpar
                                                    </Button>
                                                </Stack>
                                            </Box>
                                            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 1 }}>
                                                {allDates.map(date => {
                                                    const isChecked = formData[`datas_${phase.id}`]?.includes(date);
                                                    return (
                                                        <FormControlLabel
                                                            key={date}
                                                            control={
                                                                <Checkbox
                                                                    size="small"
                                                                    checked={!!isChecked}
                                                                    onChange={() => handleDateToggle(date, phase.id)}
                                                                    sx={{ color: branco(0.2), '&.Mui-checked': { color: phase.color } }}
                                                                />
                                                            }
                                                            label={
                                                                <Box sx={{ lineHeight: 1 }}>
                                                                    <Typography variant="caption" sx={{ fontWeight: isChecked ? 800 : 600, display: 'block', color: isChecked ? cores.textoForte : branco(0.7) }}>
                                                                        {format(new Date(date + 'T00:00:00'), "dd/MM")}
                                                                    </Typography>
                                                                    <Typography variant="caption" sx={{ fontSize: '0.75rem', color: isChecked ? phase.color : 'text.secondary' }}>
                                                                        {format(new Date(date + 'T00:00:00'), "EEE", { locale: ptBR })}
                                                                    </Typography>
                                                                </Box>
                                                            }
                                                            sx={{
                                                                m: 0,
                                                                minWidth: 0,
                                                                p: 0.75,
                                                                pr: 1,
                                                                boxSizing: 'border-box',
                                                                borderRadius: 1.5,
                                                                border: `1px solid ${isChecked ? phase.color : branco(0.06)}`,
                                                                bgcolor: isChecked ? phase.bg : branco(0.02),
                                                                transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
                                                                '&:hover': { background: branco(0.05) }
                                                            }}
                                                        />
                                                    );
                                                })}
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Stack>
                        )}
                    </Box>
                )}
                </Box>
            </DialogContent>
            <DialogActions sx={{ p: { xs: 2, md: 3 }, px: { xs: 2, md: 6 }, justifyContent: 'space-between', borderTop: `1px solid ${branco(0.05)}`, bgcolor: 'rgba(10, 25, 41, 0.5)' }}>
                <Button variant="outlined" onClick={onClose} disabled={saving} sx={botaoSecundario}>
                    Cancelar
                </Button>
                <NeonButton onClick={handleSave} loading={saving}>Salvar e ativar</NeonButton>
            </DialogActions>
        </Dialog>
    );
};

export default EventFormDialog;
