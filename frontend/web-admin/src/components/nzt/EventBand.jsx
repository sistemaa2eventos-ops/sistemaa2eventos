import React from 'react';
import { Box } from '@mui/material';
import { fonte, raio, tabular, COR_EVENTO_PADRAO } from './base';

const iniciais = (nome = '') => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'E';

/**
 * Faixa do evento (guia, seção 5): fundo = capa do evento; sem capa, cor do evento com listras diagonais
 * discretas. Logo quadrado 88px em fundo branco, nome, cidade, "Dia X de Y", data. À direita: horário de
 * fechamento do turno e tempo restante. Sem logo: iniciais do evento.
 */
const EventBand = ({ nome, cidade, logoUrl, capaUrl, cor, dia, totalDias, data, fechamento, restante, altura = 200, sx }) => {
    const corEvento = cor || COR_EVENTO_PADRAO;
    const fundo = capaUrl
        ? `linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45)), url("${capaUrl}") center / cover no-repeat`
        : `repeating-linear-gradient(135deg, rgba(255,255,255,.05) 0 12px, transparent 12px 24px), ${corEvento}`;

    return (
        <Box component="section" aria-label={`Evento ${nome || ''}`}
            sx={{
                minHeight: { xs: 160, md: altura }, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
                flexWrap: 'wrap', gap: 2, p: { xs: 2.5, md: 4 }, borderRadius: raio.cartao, background: fundo, color: '#FFFFFF', ...sx
            }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2.5, minWidth: 0 }}>
                <Box sx={{ width: { xs: 64, md: 88 }, height: { xs: 64, md: 88 }, borderRadius: raio.alerta, background: '#FFFFFF', flexShrink: 0, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                    {logoUrl
                        ? <Box component="img" src={logoUrl} alt={`Logo ${nome || 'do evento'}`} sx={{ width: '100%', height: '100%', objectFit: 'contain', p: 1 }} />
                        : <Box component="span" aria-hidden sx={{ fontFamily: fonte.condensada, fontWeight: 700, fontSize: '2rem', color: corEvento }}>{iniciais(nome)}</Box>}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                    <Box component="h1" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 700, fontSize: { xs: '2rem', md: '3.25rem' }, lineHeight: 1, overflowWrap: 'anywhere' }}>{nome}</Box>
                    <Box sx={{ mt: 1, fontSize: '0.9375rem', opacity: 0.92, ...tabular }}>
                        {[cidade, dia && totalDias ? `Dia ${dia} de ${totalDias}` : null, data].filter(Boolean).join(' · ')}
                    </Box>
                </Box>
            </Box>
            {(fechamento || restante) && (
                <Box sx={{ textAlign: { xs: 'left', md: 'right' }, ...tabular }}>
                    {fechamento && <Box sx={{ fontSize: '0.875rem', opacity: 0.92 }}>Fechamento do turno {fechamento}</Box>}
                    {restante && <Box sx={{ fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.1 }}>{restante}</Box>}
                </Box>
            )}
        </Box>
    );
};

export default EventBand;
