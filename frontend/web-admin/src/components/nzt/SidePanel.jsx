import React from 'react';
import { Box, Drawer, useMediaQuery, useTheme } from '@mui/material';
import { Close as FecharIcon } from '@mui/icons-material';
import Button from './Button';
import { t, fonte, raio } from './base';

/**
 * Ficha lateral (guia, seção 5): painel à direita (320–380px) com o item selecionado de uma lista.
 * No celular vira painel inferior. secoes: [{ titulo, conteudo }]; acoes: nós no fim da ficha.
 */
const Conteudo = ({ titulo, subtitulo, avatar, secoes = [], acoes, onFechar, children }) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2.5, borderBottom: `1px solid ${t.divisoria}` }}>
            {avatar}
            <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box component="h2" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.1, color: t.tinta, overflowWrap: 'anywhere' }}>{titulo}</Box>
                {subtitulo && <Box sx={{ fontSize: '0.875rem', color: t.apagado, mt: 0.5 }}>{subtitulo}</Box>}
            </Box>
            {onFechar && (
                <Button variante="icone" aria-label="Fechar ficha" onClick={onFechar}><FecharIcon fontSize="small" /></Button>
            )}
        </Box>
        <Box sx={{ flex: 1, overflowY: 'auto', p: 2.5, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            {secoes.map((s) => (
                <Box key={s.titulo} component="section">
                    <Box component="h3" sx={{ m: 0, mb: 1, fontSize: '0.9375rem', fontWeight: 600, color: t.tinta }}>{s.titulo}</Box>
                    <Box sx={{ fontSize: '0.9375rem', color: t.tinta }}>{s.conteudo}</Box>
                </Box>
            ))}
            {children}
        </Box>
        {acoes && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, p: 2.5, borderTop: `1px solid ${t.divisoria}` }}>{acoes}</Box>}
    </Box>
);

const SidePanel = ({ aberto = true, largura = 360, sx, ...props }) => {
    const theme = useTheme();
    const celular = useMediaQuery(theme.breakpoints.down('md'));

    if (celular) {
        return (
            <Drawer anchor="bottom" open={aberto} onClose={props.onFechar}
                PaperProps={{ sx: { maxHeight: '85dvh', borderRadius: `${raio.cartao} ${raio.cartao} 0 0`, background: t.superficie, border: `1px solid ${t.regra}` } }}>
                <Conteudo {...props} />
            </Drawer>
        );
    }
    if (!aberto) return null;
    return (
        <Box component="aside" aria-label={typeof props.titulo === 'string' ? `Ficha: ${props.titulo}` : 'Ficha'}
            sx={{ width: largura, flexShrink: 0, background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, overflow: 'hidden', alignSelf: 'flex-start', position: 'sticky', top: 16, maxHeight: 'calc(100dvh - 32px)', ...sx }}>
            <Conteudo {...props} />
        </Box>
    );
};

export default SidePanel;
