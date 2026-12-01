import React from 'react';
import { Box, ButtonBase } from '@mui/material';
import { t, raio, foco } from './base';

/**
 * Chips de filtro (guia, seção 5): pílula com borda neutra; ativo = fundo tinta, texto fundo.
 * opcoes: [{ valor, rotulo, contagem? }] → "Com pendência, 1"
 */
const FilterChips = ({ opcoes = [], valor, onChange, rotulo = 'Filtros', sx }) => (
    <Box role="group" aria-label={rotulo} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ...sx }}>
        {opcoes.map((o) => {
            const ativo = o.valor === valor;
            return (
                <ButtonBase
                    key={o.valor}
                    aria-pressed={ativo}
                    onClick={() => onChange?.(o.valor)}
                    sx={{
                        minHeight: 36,
                        px: 1.75,
                        borderRadius: raio.chip,
                        border: `1px solid ${ativo ? t.tinta : t.bordaBotao}`,
                        background: ativo ? t.tinta : 'transparent',
                        color: ativo ? t.bg : t.tinta,
                        fontSize: '0.875rem',
                        fontWeight: ativo ? 600 : 500,
                        ...foco
                    }}
                >
                    {o.contagem != null ? `${o.rotulo}, ${o.contagem}` : o.rotulo}
                </ButtonBase>
            );
        })}
    </Box>
);

export default FilterChips;
