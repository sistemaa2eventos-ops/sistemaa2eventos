import React from 'react';
import { Box, Chip, Skeleton, Stack, Typography } from '@mui/material';
import { Place as AreaIcon } from '@mui/icons-material';
import api from '../../services/api';
import { cores, raios, tamanhos, tom } from '../../styles/tokens';

/**
 * Áreas que o participante vai acessar com a função digitada (ou pela pulseira, se já tiver uma).
 * Só leitura: as áreas se configuram em Configurações > Áreas (por função) e > Pulseiras (por tipo).
 * Mesma regra do backend (GET /config/areas/previa).
 */
const AreasPrevistas = ({ funcao, tipoPulseiraId }) => {
    const [estado, setEstado] = React.useState({ carregando: true, erro: false, dados: null });

    React.useEffect(() => {
        let ativo = true;
        setEstado(e => ({ ...e, carregando: true }));
        const t = setTimeout(() => {
            api.get('/config/areas/previa', { params: { funcao: funcao || '', tipo_pulseira_id: tipoPulseiraId || '' } })
                .then(r => ativo && setEstado({ carregando: false, erro: false, dados: r.data?.data || null }))
                .catch(() => ativo && setEstado({ carregando: false, erro: true, dados: null }));
        }, 400);
        return () => { ativo = false; clearTimeout(t); };
    }, [funcao, tipoPulseiraId]);

    const { carregando, erro, dados } = estado;
    const areas = dados?.areas || [];
    const pelaPulseira = dados?.origem === 'pulseira';

    let explicacao;
    if (erro) explicacao = 'Não foi possível conferir as áreas agora.';
    else if (pelaPulseira) explicacao = `Pela pulseira ${dados.fonte}. Com pulseira valem só as áreas do tipo de pulseira (Configurações > Pulseiras).`;
    else if (!dados?.fonte) explicacao = 'Sem função: só as áreas de "todas as funções" e a área geral.';
    else explicacao = `Pela função ${dados.fonte}, liberadas pelo rosto. Ao receber pulseira, passam a valer as áreas da pulseira.`;

    return (
        <Box
            role="status"
            aria-live="polite"
            sx={{
                p: 1.5,
                borderRadius: raios.controle,
                border: `1px solid ${cores.borda}`,
                bgcolor: tom(cores.primaria, 0.04)
            }}
        >
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <AreaIcon sx={{ fontSize: 18, color: cores.primaria }} aria-hidden />
                <Typography sx={{ fontSize: tamanhos.sm, fontWeight: 600, color: cores.texto }}>
                    Áreas de acesso
                </Typography>
            </Stack>

            {carregando ? (
                <Stack direction="row" spacing={1}>
                    <Skeleton variant="rounded" width={88} height={24} />
                    <Skeleton variant="rounded" width={120} height={24} />
                </Stack>
            ) : (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                    {areas.length > 0 ? areas.map(a => (
                        <Chip
                            key={a.id}
                            label={a.nome_area}
                            size="small"
                            sx={{ borderRadius: raios.controle, bgcolor: tom(cores.sucesso, 0.12), color: cores.sucesso, border: `1px solid ${cores.sucesso}40`, fontWeight: 600 }}
                        />
                    )) : !erro && (
                        <Typography sx={{ fontSize: tamanhos.sm, color: cores.textoSecundario }}>
                            Nenhuma área restrita: só a área geral.
                        </Typography>
                    )}
                </Box>
            )}

            <Typography sx={{ mt: 1, fontSize: tamanhos.xs, color: erro ? cores.alerta : cores.textoSecundario, lineHeight: 1.4 }}>
                {explicacao}
            </Typography>
        </Box>
    );
};

export default AreasPrevistas;
