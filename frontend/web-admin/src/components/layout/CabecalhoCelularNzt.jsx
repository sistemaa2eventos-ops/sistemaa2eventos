import React from 'react';
import { Box, ButtonBase } from '@mui/material';
import { Menu as MenuIcon } from '@mui/icons-material';
import { t, fonte, raio, foco, COR_EVENTO_PADRAO } from '../nzt/base';

/**
 * Parte esquerda do cabeçalho do celular no visual NZT: botão do menu e o evento em foco
 * (iniciais na cor do evento + nome, como no topo do menu lateral). Os dois abrem o menu,
 * onde fica a troca de evento. Sino e foto do operador continuam em MainLayout.
 */
const CabecalhoCelularNzt = ({ eventoNome, onAbrirMenu }) => {
    const iniciais = (eventoNome || 'E').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
    return (
        <>
            <ButtonBase onClick={onAbrirMenu} aria-label="Abrir menu"
                sx={{ width: 44, height: 44, flexShrink: 0, borderRadius: raio.controle, color: t.tinta, '&:hover': { background: t.afundado }, ...foco }}>
                <MenuIcon />
            </ButtonBase>
            <ButtonBase onClick={onAbrirMenu} aria-label={`Evento em foco: ${eventoNome}. Abrir menu`}
                sx={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'flex-start', gap: 1, px: 0.5, borderRadius: raio.controle, textAlign: 'left', ...foco }}>
                <Box aria-hidden sx={{ width: 28, height: 28, flexShrink: 0, borderRadius: '6px', background: COR_EVENTO_PADRAO, display: 'grid', placeItems: 'center', color: '#FFFFFF', fontFamily: fonte.condensada, fontWeight: 700, fontSize: '0.875rem' }}>
                    {iniciais}
                </Box>
                <Box component="span" sx={{ minWidth: 0, fontFamily: fonte.texto, fontWeight: 600, fontSize: '0.9375rem', color: t.tinta, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {eventoNome}
                </Box>
            </ButtonBase>
        </>
    );
};

export default CabecalhoCelularNzt;
