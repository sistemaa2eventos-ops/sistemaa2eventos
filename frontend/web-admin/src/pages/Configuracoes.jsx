import React, { useEffect } from 'react';
import { Box, Grid, Typography, CardActionArea } from '@mui/material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import PageHeader from '../components/common/PageHeader';
import GlassCard from '../components/common/GlassCard';
import { cores, direcao } from '../styles/tokens';
import { GRUPOS_CONFIGURACOES } from '../components/configuracoes/gruposConfiguracoes';
import ConfiguracoesNzt from '../components/configuracoes/nzt/ConfiguracoesNzt';

// Mesma organização do menu lateral: um caminho só para cada tela
const GRUPOS = GRUPOS_CONFIGURACOES;

// Links antigos da central com abas (?aba=...) levam à tela equivalente
const ABA_ANTIGA = {
    geral: '/config/geral', evento: '/eventos', checkin: '/config/checkin', credenciamento: '/config/credenciamento',
    areas: '/config/areas', terminais: '/config/dispositivos', alertas: '/config/notificacoes', webhooks: '/config/webhooks',
    seguranca: '/config/seguranca', automacao: '/config/cron', integracoes: '/config/integracoes',
    documentos: '/config/documentos', 'ia-facial': '/config/ia-facial'
};

const Configuracoes = () => {
    const navigate = useNavigate();
    const [params] = useSearchParams();

    useEffect(() => {
        const destino = ABA_ANTIGA[params.get('aba')];
        if (destino) navigate(destino, { replace: true });
    }, [params, navigate]);

    if (direcao.nzt) return <ConfiguracoesNzt />;

    return (
        <Box sx={{ p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1600, mx: 'auto', width: '100%' }}>
            <PageHeader title="Configurações" subtitle="Tudo o que se configura no sistema, nos mesmos grupos do menu lateral." />
            {GRUPOS.map(g => (
                <Box key={g.titulo} component="section" aria-labelledby={`grupo-${g.titulo}`} sx={{ mt: 3 }}>
                    <Typography id={`grupo-${g.titulo}`} variant="overline" sx={{ color: cores.textoSecundario, fontWeight: 700, letterSpacing: 1 }}>{g.titulo}</Typography>
                    <Grid container spacing={2} sx={{ mt: 0 }}>
                        {g.itens.map(({ nome, texto, rota, icone: Icone }) => (
                            <Grid item xs={12} sm={6} lg={4} key={rota}>
                                <GlassCard sx={{ p: 0, height: '100%' }}>
                                    <CardActionArea onClick={() => navigate(rota)} sx={{ p: 2, height: '100%', display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', gap: 1.5 }}>
                                        <Icone sx={{ color: cores.primaria, mt: 0.25 }} aria-hidden="true" />
                                        <Box>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: cores.textoForte }}>{nome}</Typography>
                                            <Typography variant="body2" sx={{ color: cores.textoSecundario }}>{texto}</Typography>
                                        </Box>
                                    </CardActionArea>
                                </GlassCard>
                            </Grid>
                        ))}
                    </Grid>
                </Box>
            ))}
        </Box>
    );
};

export default Configuracoes;
