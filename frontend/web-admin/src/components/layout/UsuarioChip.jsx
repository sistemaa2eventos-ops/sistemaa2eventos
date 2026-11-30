import React from 'react';
import { Avatar, Box, ButtonBase, Typography } from '@mui/material';
import { ExpandMore as ExpandirIcon } from '@mui/icons-material';
import { useAuth } from '../../contexts/AuthContext';
import { cores, papeis, raios, tamanhos } from '../../styles/tokens';

/**
 * Cartão pequeno do operador no canto superior direito.
 * Aparece com o menu lateral recolhido (computador) e na barra do celular. Clicar abre o menu,
 * onde fica o cartão completo do operador. `soFoto`: só a foto (barra do celular, onde falta espaço).
 */
const UsuarioChip = ({ onExpandir, soFoto = false, sx }) => {
    const { user } = useAuth();
    const nome = user?.nome_completo || user?.nome || user?.email?.split('@')[0] || 'Operador';
    const papel = papeis[user?.nivel_acesso] || { rotulo: 'Operador', cor: cores.textoSecundario };
    const foto = user?.avatar_url || user?.foto_url || undefined;

    return (
        <ButtonBase
            onClick={onExpandir}
            aria-label={`Abrir menu e cartão de ${nome}`}
            sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 0.75, sm: 1 },
                minHeight: { xs: 36, sm: 40 },
                pl: soFoto ? 0.5 : { xs: 0.5, sm: 0.75 },
                pr: soFoto ? 0.5 : { xs: 0.75, sm: 1.25 },
                py: { xs: 0.25, sm: 0.5 },
                borderRadius: raios.pilula,
                border: `1px solid ${cores.borda}`,
                bgcolor: cores.superficie,
                color: cores.texto,
                maxWidth: { xs: 135, sm: 260 },
                flexShrink: 0,
                transition: 'background-color 150ms cubic-bezier(0.4, 0, 0.2, 1), border-color 150ms cubic-bezier(0.4, 0, 0.2, 1)',
                '&:hover': { borderColor: cores.bordaDestaque, bgcolor: cores.superficieElevada },
                '&:focus-visible': { outline: `2px solid ${cores.primaria}`, outlineOffset: 2 },
                ...sx
            }}
        >
            <Avatar src={foto} alt="" sx={{ width: { xs: 26, sm: 30 }, height: { xs: 26, sm: 30 }, bgcolor: cores.superficieElevada, color: cores.textoForte, fontSize: tamanhos.xs, fontWeight: 700 }}>
                {nome.charAt(0).toUpperCase()}
            </Avatar>
            {!soFoto && (
                <>
                <Box sx={{ minWidth: 0, textAlign: 'left', display: 'flex', flexDirection: 'column' }}>
                    <Typography noWrap sx={{ fontSize: { xs: tamanhos.xs, sm: tamanhos.sm }, fontWeight: 600, color: cores.textoForte, lineHeight: 1.15, maxWidth: { xs: 65, sm: 140 } }}>
                        {nome}
                    </Typography>
                    <Typography noWrap sx={{ fontSize: tamanhos.xs, color: papel.cor, fontWeight: 600, lineHeight: 1.15 }}>
                        {papel.rotulo}
                    </Typography>
                </Box>
                <ExpandirIcon sx={{ fontSize: { xs: 15, sm: 18 }, color: cores.textoSecundario, flexShrink: 0 }} />
                </>
            )}
        </ButtonBase>
    );
};

export default UsuarioChip;
