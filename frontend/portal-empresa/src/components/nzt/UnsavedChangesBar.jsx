import React, { useEffect } from 'react';
import { Box } from '@mui/material';
import Button from './Button';
import { t, raio } from './base';

/**
 * Barra de alterações não salvas (guia, seção 5): fixa no rodapé quando há mudança:
 * "3 alterações não salvas" + "Descartar" + "Salvar alterações". Avisa ao fechar/recarregar a página.
 */
const UnsavedChangesBar = ({ quantidade = 0, onDescartar, onSalvar, salvando = false }) => {
    useEffect(() => {
        if (!quantidade) return undefined;
        const avisar = (e) => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', avisar);
        return () => window.removeEventListener('beforeunload', avisar);
    }, [quantidade]);

    if (!quantidade) return null;
    return (
        <Box role="region" aria-label="Alterações não salvas"
            sx={{
                position: 'sticky', bottom: 16, zIndex: 10, mt: 3,
                display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5,
                px: 2.5, py: 1.5, background: t.superficie, border: `1px solid ${t.bordaCampo}`, borderRadius: raio.alerta
            }}>
            <Box component="span" aria-live="polite" sx={{ fontWeight: 600, color: t.tinta }}>
                {quantidade === 1 ? '1 alteração não salva' : `${quantidade} alterações não salvas`}
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
                <Button variante="secundario" onClick={onDescartar} disabled={salvando}>Descartar</Button>
                <Button variante="principal" onClick={onSalvar} carregando={salvando}>Salvar alterações</Button>
            </Box>
        </Box>
    );
};

export default UnsavedChangesBar;
