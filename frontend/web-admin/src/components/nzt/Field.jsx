import React, { useId } from 'react';
import { Box, InputBase } from '@mui/material';
import { t, fonte, raio } from './base';

/**
 * Campo do guia (seção 5): rótulo acima (600), ajuda abaixo, erro abaixo em vermelho com borda de 2px.
 * Somente leitura: fundo "afundado". Repasse value/onChange/name/type como em um input comum.
 */
const Field = React.forwardRef(function Field(
    { rotulo, ajuda, erro, somenteLeitura = false, obrigatorio = false, id, sx, inputSx, 'aria-label': rotuloAcessivel, ...inputProps },
    ref
) {
    const gerado = useId();
    const idCampo = id || `campo-${gerado}`;
    const idAjuda = `${idCampo}-ajuda`;
    const idErro = `${idCampo}-erro`;
    const descritores = [erro ? idErro : null, ajuda ? idAjuda : null].filter(Boolean).join(' ') || undefined;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, ...sx }}>
            {rotulo && (
                <Box component="label" htmlFor={idCampo} sx={{ fontFamily: fonte.texto, fontSize: '0.9375rem', fontWeight: 600, color: t.tinta }}>
                    {rotulo}{obrigatorio && <Box component="span" aria-hidden sx={{ color: t.apagado }}> *</Box>}
                </Box>
            )}
            <InputBase
                inputRef={ref}
                id={idCampo}
                readOnly={somenteLeitura}
                required={obrigatorio}
                // Sem rótulo visível, o aria-label vai no próprio campo (e não na moldura)
                inputProps={{ 'aria-invalid': !!erro, 'aria-describedby': descritores, 'aria-label': rotuloAcessivel }}
                sx={{
                    minHeight: 44,
                    px: 1.5,
                    fontFamily: fonte.texto,
                    fontSize: '0.9375rem',
                    color: t.tinta,
                    background: somenteLeitura ? t.afundado : t.superficie,
                    border: erro ? `2px solid ${t.negado}` : `1px solid ${somenteLeitura ? t.regra : t.bordaCampo}`,
                    borderRadius: raio.controle,
                    '&.Mui-focused': { outline: `2px solid ${t.foco}`, outlineOffset: '2px' },
                    ...inputSx
                }}
                {...inputProps}
            />
            {erro && <Box id={idErro} role="alert" sx={{ fontSize: '0.875rem', color: t.negado }}>{erro}</Box>}
            {ajuda && <Box id={idAjuda} sx={{ fontSize: '0.8125rem', color: t.apagado }}>{ajuda}</Box>}
        </Box>
    );
});

export default Field;
