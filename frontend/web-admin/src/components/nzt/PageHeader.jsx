import React from 'react';
import { Box } from '@mui/material';
import { t, fonte } from './base';

/**
 * Cabeçalho de página (guia, seção 5): título condensado 44px + uma linha de contexto + ações à direita
 * (secundárias primeiro, a principal por último).
 */
const PageHeader = ({ titulo, contexto, acoes, sx }) => (
    <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, mb: 3, ...sx }}>
        <Box sx={{ minWidth: 0 }}>
            <Box component="h1" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 700, fontSize: { xs: '2rem', md: '2.75rem' }, lineHeight: 1.05, color: t.tinta }}>
                {titulo}
            </Box>
            {contexto && (
                <Box component="p" sx={{ m: 0, mt: 1, fontSize: '0.9375rem', color: t.apagado, maxWidth: 720 }}>
                    {contexto}
                </Box>
            )}
        </Box>
        {acoes && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>{acoes}</Box>}
    </Box>
);

export default PageHeader;
