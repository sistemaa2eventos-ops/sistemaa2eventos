import React from 'react';
import { ButtonBase, CircularProgress } from '@mui/material';
import { t, fonte, raio, foco } from './base';

/**
 * Botão do guia (seção 5).
 *   principal  — fundo na cor do evento; um por área
 *   secundario — fundo da superfície, borda neutra
 *   perigo     — texto em vermelho; só dentro de menu "⋯" ou Zona de risco, sempre com confirmação
 *   icone      — só para "⋯" e fechar; exige aria-label
 */
const estilos = {
    principal: { background: t.primaria, color: t.sobrePrimaria, border: `1px solid ${t.primaria}` },
    secundario: { background: t.superficie, color: t.tinta, border: `1px solid ${t.bordaBotao}` },
    perigo: { background: 'transparent', color: t.negado, border: `1px solid ${t.bordaBotao}` },
    icone: { background: 'transparent', color: t.tinta, border: '1px solid transparent', minWidth: 44, padding: 0 }
};

const Button = React.forwardRef(function Button(
    { variante = 'secundario', carregando = false, disabled, children, icone, sx, ...resto },
    ref
) {
    if (variante === 'icone' && !resto['aria-label'] && import.meta.env.DEV) {
        console.warn('[nzt/Button] botão de ícone sem aria-label');
    }
    return (
        <ButtonBase
            ref={ref}
            disabled={disabled || carregando}
            sx={{
                minHeight: 44,
                px: variante === 'icone' ? 0 : 2,
                gap: 1,
                borderRadius: raio.controle,
                fontFamily: fonte.texto,
                fontSize: '0.9375rem',
                fontWeight: 600,
                lineHeight: 1.2,
                whiteSpace: 'nowrap',
                transition: 'background-color .15s, border-color .15s',
                ...estilos[variante],
                '&:hover': variante === 'principal'
                    ? { filter: 'brightness(0.94)' }
                    : { background: t.afundado },
                '&.Mui-disabled': { opacity: 0.5 },
                ...foco,
                ...sx
            }}
            {...resto}
        >
            {carregando ? <CircularProgress size={16} sx={{ color: 'inherit' }} /> : icone}
            {children}
        </ButtonBase>
    );
});

export default Button;
