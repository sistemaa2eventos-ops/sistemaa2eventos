import React, { useState, useEffect, useCallback } from 'react';
import { Box, Typography, Grid, TextField, Button, List, ListItem, ListItemText, IconButton, CircularProgress, MenuItem, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material';
import { Code as CodeIcon, Delete as DeleteIcon, ContentCopy as CopyIcon, Add as AddIcon, Webhook as WebhookIcon } from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import NeonButton from '../../components/common/NeonButton';
import PageHeader from '../../components/common/PageHeader';
import GlassCard from '../../components/common/GlassCard';
import { useConfirmacao } from '../../contexts/ConfirmacaoContext';
import { cores, tom } from '../../styles/tokens';
import { branco, preto } from '../../utils/corLegada';

const ConfigWebhooks = () => {
    const confirmar = useConfirmacao();
    const { enqueueSnackbar } = useSnackbar();
    const [loading, setLoading] = useState(true);
    const [apiKeys, setApiKeys] = useState([]);
    const [webhooks, setWebhooks] = useState([]);

    const [newWebhookUrl, setNewWebhookUrl] = useState('');
    const [newWebhookEvent, setNewWebhookEvent] = useState('NOVO_CADASTRO');

    const loadData = useCallback(async () => {
        try {
            const [keysRes, webhooksRes] = await Promise.all([
                api.get('/settings/apikeys'),
                api.get('/settings/webhooks')
            ]);
            setApiKeys(keysRes.data.data || []);
            setWebhooks(webhooksRes.data.data || []);
        } catch (error) {
            enqueueSnackbar('Falha ao obter integrações (Placeholder Mode)', { variant: 'info' });
        } finally {
            setLoading(false);
        }
    }, [enqueueSnackbar]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const [chaveDialogo, setChaveDialogo] = useState(false);
    const [novaChaveNome, setNovaChaveNome] = useState('');
    const [salvandoChave, setSalvandoChave] = useState(false);

    const handleCreateApiKey = () => {
        setNovaChaveNome('');
        setChaveDialogo(true);
    };

    const confirmarNovaChave = async () => {
        const name = novaChaveNome.trim();
        if (!name) return;
        setSalvandoChave(true);
        try {
            await api.post('/settings/apikeys', { name });
            enqueueSnackbar('API Key gerada!', { variant: 'success' });
            setChaveDialogo(false);
            loadData();
        } catch (error) {
            enqueueSnackbar('Erro ao gerar API Key', { variant: 'error' });
        } finally {
            setSalvandoChave(false);
        }
    };

    const handleDeleteApiKey = async (id) => {
        if (!(await confirmar({ titulo: 'Revogar chave de API', mensagem: 'As aplicações que usam esta chave perdem o acesso.', textoConfirmar: 'Revogar' }))) return;
        try {
            await api.delete(`/settings/apikeys/${id}`);
            enqueueSnackbar('API Key revogada!', { variant: 'warning' });
            loadData();
        } catch (error) {
            enqueueSnackbar('Erro ao revogar', { variant: 'error' });
        }
    };

    const handleCreateWebhook = async () => {
        if (!newWebhookUrl) return enqueueSnackbar('URL é obrigatória', { variant: 'warning' });
        try {
            await api.post('/settings/webhooks', {
                trigger_event: newWebhookEvent,
                target_url: newWebhookUrl,
                is_active: 1
            });
            enqueueSnackbar('Webhook criado!', { variant: 'success' });
            setNewWebhookUrl('');
            loadData();
        } catch (error) {
            enqueueSnackbar('Erro ao criar Webhook', { variant: 'error' });
        }
    };

    const handleDeleteWebhook = async (id) => {
        if (!(await confirmar({ titulo: 'Remover webhook', mensagem: 'Os eventos deixam de ser enviados para esta URL.', textoConfirmar: 'Remover' }))) return;
        try {
            await api.delete(`/settings/webhooks/${id}`);
            enqueueSnackbar('Webhook removido!', { variant: 'warning' });
            loadData();
        } catch (error) {
            enqueueSnackbar('Erro ao remover', { variant: 'error' });
        }
    };

    const handleCopy = (text) => {
        navigator.clipboard.writeText(text);
        enqueueSnackbar('Token copiado!', { variant: 'info' });
    };

    const formatDate = (dateString) => {
        try {
            return new Date(dateString).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        } catch {
            return dateString;
        }
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50dvh' }}>
                <CircularProgress color="primary" />
            </Box>
        );
    }

    return (
        <Box sx={{ p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1600, mx: 'auto', width: '100%' }}>
            <PageHeader
                title="Webhooks e chaves de API"
                subtitle="Conecte o NZT a outros sistemas, como ERP, PowerBI ou Zapier."
                breadcrumbs={[{ text: 'Sistema' }, { text: 'Configurações' }, { text: 'Integrações externas' }]}
            />

            <Grid container spacing={3} sx={{ mt: 1 }}>
                <Grid item xs={12} lg={6}>
                    <GlassCard sx={{ p: { xs: 2.5, md: 3 }, height: '100%' }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                <CodeIcon sx={{ color: cores.primaria, fontSize: 28 }} />
                                <Typography variant="h6" sx={{ fontWeight: 700, color: cores.textoForte }}>
                                    API keys geradas (tokens)
                                </Typography>
                            </Box>
                            <Button onClick={handleCreateApiKey} startIcon={<AddIcon />} variant="outlined" sx={{ color: cores.primaria, borderColor: tom(cores.primaria, 0.3) }} size="small">
                                Gerar novo
                            </Button>
                        </Box>

                        <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                            Gerencie os Bearer Tokens de acesso longo usados para extrair dados programaticamente.
                        </Typography>

                        <List sx={{ bgcolor: preto(0.2), borderRadius: 1.5 }}>
                            {apiKeys.length === 0 ? (
                                <ListItem sx={{ borderBottom: `1px solid ${branco(0.05)}` }}>
                                    <ListItemText primary="Nenhum token gerado" secondary="Crie uma API key para começar" primaryTypographyProps={{ color: 'text.secondary' }} />
                                </ListItem>
                            ) : apiKeys.map((key) => (
                                <ListItem key={key.id} sx={{ borderBottom: `1px solid ${branco(0.05)}`, display: 'flex', gap: 2 }}>
                                    <ListItemText
                                        primary={key.name}
                                        secondary={`Gerado em: ${formatDate(key.created_at)}`}
                                        primaryTypographyProps={{ color: cores.textoForte, fontWeight: 600, fontSize: '1rem' }}
                                        secondaryTypographyProps={{ color: 'text.secondary', fontSize: '0.75rem' }}
                                    />
                                    <Box sx={{ display: 'flex', gap: 1 }}>
                                        <IconButton onClick={() => handleCopy(key.api_key)} size="small" sx={{ color: cores.primaria, bgcolor: tom(cores.primaria, 0.05) }}><CopyIcon fontSize="small" /></IconButton>
                                        <IconButton onClick={() => handleDeleteApiKey(key.id)} size="small" sx={{ color: cores.erro, bgcolor: 'rgba(255,51,102,0.05)' }}><DeleteIcon fontSize="small" /></IconButton>
                                    </Box>
                                </ListItem>
                            ))}
                        </List>
                    </GlassCard>
                </Grid>

                <Grid item xs={12} lg={6}>
                    <GlassCard sx={{ p: { xs: 2.5, md: 3 }, height: '100%' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 3, gap: 2 }}>
                            <WebhookIcon sx={{ color: cores.secundaria, fontSize: 28 }} />
                            <Typography variant="h6" sx={{ fontWeight: 700, color: cores.textoForte }}>
                                Ações reativas / webhooks
                            </Typography>
                        </Box>

                        <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                            Assine eventos para receber chamadas HTTP POST (`application/json`) com as payloads do sistema.
                        </Typography>

                        <List sx={{ bgcolor: preto(0.2), borderRadius: 1.5, mb: 4 }}>
                            {webhooks.length === 0 ? (
                                <ListItem sx={{ borderBottom: `1px solid ${branco(0.05)}` }}>
                                    <ListItemText primary="Nenhum webhook ativo" secondary="Adicione uma URL abaixo" primaryTypographyProps={{ color: 'text.secondary' }} />
                                </ListItem>
                            ) : webhooks.map((wh) => (
                                <ListItem key={wh.id} sx={{ borderBottom: `1px solid ${branco(0.05)}`, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', mb: 1 }}>
                                        <Typography variant="caption" sx={{ color: cores.primaria, fontWeight: 700 }}>
                                            {wh.trigger_event}
                                        </Typography>
                                        <IconButton onClick={() => handleDeleteWebhook(wh.id)} size="small" sx={{ color: cores.erro }}><DeleteIcon fontSize="small" /></IconButton>
                                    </Box>
                                    <Typography variant="body2" sx={{ color: cores.textoForte, wordBreak: 'break-all' }}>
                                        {wh.target_url}
                                    </Typography>
                                </ListItem>
                            ))}
                        </List>

                        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Novo webhook</Typography>
                        <Box sx={{ p: 2, border: '1px solid rgba(123, 47, 190, 0.3)', borderRadius: 1.5, bgcolor: 'rgba(123,47,190,0.05)' }}>
                            <TextField
                                select
                                fullWidth
                                label="Gatilho de evento"
                                value={newWebhookEvent}
                                onChange={(e) => setNewWebhookEvent(e.target.value)}
                                size="small"
                                sx={{ mb: 2 }}
                            >
                                <MenuItem value="NOVO_CADASTRO">Novo cadastro realizado</MenuItem>
                                <MenuItem value="ACESSO_PERMITIDO">Acesso permitido catraca/check-in</MenuItem>
                                <MenuItem value="ALERTA_SEGURANCA">Alerta de segurança (LPR / passback)</MenuItem>
                            </TextField>
                            <TextField
                                fullWidth
                                label="URL de Destino (POST)"
                                placeholder="https://api.erp.br/webhook"
                                value={newWebhookUrl}
                                onChange={(e) => setNewWebhookUrl(e.target.value)}
                                size="small"
                                sx={{ mb: 2 }}
                            />
                            <NeonButton onClick={handleCreateWebhook} fullWidth>
                                Adicionar webhook
                            </NeonButton>
                        </Box>

                    </GlassCard>
                </Grid>

            </Grid>

            <Dialog open={chaveDialogo} onClose={() => !salvandoChave && setChaveDialogo(false)} maxWidth="xs" fullWidth>
                <DialogTitle>Nova integração de API</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        fullWidth
                        margin="dense"
                        label="Nome da integração"
                        placeholder="Ex: Zapier, PowerBI"
                        value={novaChaveNome}
                        onChange={(e) => setNovaChaveNome(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') confirmarNovaChave(); }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setChaveDialogo(false)} disabled={salvandoChave}>Cancelar</Button>
                    <Button variant="contained" onClick={confirmarNovaChave} disabled={salvandoChave || !novaChaveNome.trim()}>
                        {salvandoChave ? 'Gerando...' : 'Gerar chave'}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default ConfigWebhooks;
