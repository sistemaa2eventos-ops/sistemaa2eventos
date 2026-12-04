import React, { useState } from 'react';
import { Box, Menu, MenuItem } from '@mui/material';
import { MoreHoriz as MaisIcon } from '@mui/icons-material';
import Button from './Button';
import { t, raio, tabular } from './base';

/**
 * Tabela do guia (seção 5): dentro de cartão, cabeçalho em "apagado" 500, linhas separadas por divisória,
 * padding 14px 20px; tabela larga rola dentro do cartão.
 * Coluna de ações: no máximo 1 botão secundário (acaoPrincipal) + menu "⋯" (menu). Excluir só no menu.
 *
 * colunas: [{ campo, titulo, render?(linha), numerico?, largura? }]
 * acaoPrincipal(linha) → { rotulo, onClick } | null
 * menu(linha) → [{ rotulo, onClick, perigo? }]
 */
const DataTable = ({
    colunas = [], linhas = [], chave = 'id', selecionada, onSelecionar,
    acaoPrincipal, menu, vazio, rotulo = 'Tabela', sx
}) => {
    const [menuAberto, setMenuAberto] = useState(null); // { ancora, linha }
    const temAcoes = !!(acaoPrincipal || menu);
    const celula = { px: 2.5, py: 1.75, textAlign: 'left', borderBottom: `1px solid ${t.divisoria}`, fontSize: '0.9375rem' };

    return (
        <Box sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, overflow: 'hidden', ...sx }}>
            <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" aria-label={rotulo} sx={{ width: '100%', borderCollapse: 'collapse', color: t.tinta }}>
                    <Box component="thead">
                        <Box component="tr">
                            {colunas.map((c) => (
                                <Box key={c.campo} component="th" scope="col"
                                    sx={{ ...celula, color: t.apagado, fontWeight: 500, fontSize: '0.875rem', whiteSpace: 'nowrap', width: c.largura, textAlign: c.numerico ? 'right' : 'left' }}>
                                    {c.titulo}
                                </Box>
                            ))}
                            {temAcoes && <Box component="th" scope="col" sx={{ ...celula, width: '1%', position: 'relative' }}><Box component="span" sx={visualmenteOculto}>Ações</Box></Box>}
                        </Box>
                    </Box>
                    <Box component="tbody">
                        {linhas.length === 0 && (
                            <Box component="tr">
                                <Box component="td" colSpan={colunas.length + (temAcoes ? 1 : 0)} sx={{ ...celula, borderBottom: 0 }}>{vazio}</Box>
                            </Box>
                        )}
                        {linhas.map((linha) => {
                            const id = linha[chave];
                            const ativa = selecionada != null && selecionada === id;
                            const acao = acaoPrincipal?.(linha);
                            const itensMenu = menu?.(linha) || [];
                            return (
                                <Box
                                    key={id}
                                    component="tr"
                                    aria-selected={onSelecionar ? ativa : undefined}
                                    onClick={onSelecionar ? () => onSelecionar(linha) : undefined}
                                    sx={{
                                        cursor: onSelecionar ? 'pointer' : 'default',
                                        background: ativa ? t.afundado : 'transparent',
                                        '&:hover': onSelecionar ? { background: t.afundado } : undefined,
                                        '&:last-of-type td': { borderBottom: 0 }
                                    }}
                                >
                                    {colunas.map((c) => (
                                        <Box key={c.campo} component="td" sx={{ ...celula, ...(c.numerico ? { ...tabular, textAlign: 'right', whiteSpace: 'nowrap' } : {}) }}>
                                            {c.render ? c.render(linha) : linha[c.campo]}
                                        </Box>
                                    ))}
                                    {temAcoes && (
                                        <Box component="td" sx={{ ...celula, whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                                                {acao && <Button variante="secundario" onClick={acao.onClick}>{acao.rotulo}</Button>}
                                                {itensMenu.length > 0 && (
                                                    <Button variante="icone" aria-label="Mais ações" aria-haspopup="menu"
                                                        onClick={(e) => setMenuAberto({ ancora: e.currentTarget, linha })}>
                                                        <MaisIcon fontSize="small" />
                                                    </Button>
                                                )}
                                            </Box>
                                        </Box>
                                    )}
                                </Box>
                            );
                        })}
                    </Box>
                </Box>
            </Box>
            <Menu anchorEl={menuAberto?.ancora} open={!!menuAberto} onClose={() => setMenuAberto(null)}>
                {(menuAberto ? menu?.(menuAberto.linha) || [] : []).map((item) => (
                    <MenuItem key={item.rotulo} onClick={() => { setMenuAberto(null); item.onClick?.(); }}
                        sx={{ minHeight: 44, color: item.perigo ? t.negado : t.tinta }}>
                        {item.rotulo}
                    </MenuItem>
                ))}
            </Menu>
        </Box>
    );
};

// No sx do MUI, width: 1 é 100%: aqui precisa ser '1px'
const visualmenteOculto = { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

export default DataTable;
