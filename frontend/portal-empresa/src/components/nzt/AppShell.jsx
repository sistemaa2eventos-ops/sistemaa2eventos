import React, { useState } from 'react';
import { Avatar, Box, ButtonBase, Drawer, Menu, MenuItem, useMediaQuery, useTheme } from '@mui/material';
import { Menu as MenuIcon } from '@mui/icons-material';
import Button from './Button';
import { direcao, trocarTema } from '../../styles/tokens';
import { t, fonte, raio, foco, COR_EVENTO_PADRAO } from './base';

const LARGURA = 248;

/**
 * Casca das telas (guia, seção 5): menu lateral 248px com seletor de evento no topo, grupos com título
 * simples (Na portaria / Pessoas / Gestão), item ativo com fundo "afundado" e peso 600, contador de pendência
 * à direita em laranja, rodapé com o operador (menu: tema claro/escuro, sair). No celular, menu recolhível.
 *
 * Só apresentação: quem usa decide os grupos/itens (já filtrados pela permissão) e a navegação.
 *   evento: { nome, logoUrl?, cor?, subtitulo? } (subtitulo aparece quando não há onTrocarEvento)    grupos: [{ titulo, itens: [{ rotulo, caminho, contador? }] }]
 *   ativo: caminho atual                operador: { id, nome, turno?, fotoUrl? }
 */
const AppShell = ({ evento, onTrocarEvento, grupos = [], ativo, onNavegar, operador, onSair, children }) => {
    const theme = useTheme();
    const celular = useMediaQuery(theme.breakpoints.down('md'));
    const [aberto, setAberto] = useState(false);
    const [menuOperador, setMenuOperador] = useState(null);
    const temaAtual = direcao.tema || 'escuro';

    const navegar = (caminho) => {
        onNavegar?.(caminho);
        if (celular) setAberto(false);
    };

    const menu = (
        <Box component="nav" aria-label="Menu principal"
            sx={{ width: LARGURA, height: '100%', display: 'flex', flexDirection: 'column', background: t.lateral, borderRight: `1px solid ${t.regra}` }}>
            {/* Seletor de evento (sem onTrocarEvento, ex.: portais, só mostra o evento) */}
            <Box component={onTrocarEvento ? ButtonBase : 'div'} onClick={onTrocarEvento} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, textAlign: 'left', justifyContent: 'flex-start', borderBottom: `1px solid ${t.regra}`, ...(onTrocarEvento ? foco : {}) }}>
                <Box sx={{ width: 40, height: 40, borderRadius: raio.controle, flexShrink: 0, background: evento?.cor || COR_EVENTO_PADRAO, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
                    {evento?.logoUrl
                        ? <Box component="img" src={evento.logoUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'contain', background: '#FFFFFF' }} />
                        : <Box component="span" aria-hidden sx={{ color: '#FFFFFF', fontFamily: fonte.condensada, fontWeight: 700, fontSize: '1.125rem' }}>{(evento?.nome || 'E')[0]}</Box>}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                    <Box sx={{ fontWeight: 600, color: t.tinta, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{evento?.nome || 'Escolher evento'}</Box>
                    <Box sx={{ fontSize: '0.8125rem', color: t.apagado, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{onTrocarEvento ? 'Trocar evento' : evento?.subtitulo}</Box>
                </Box>
            </Box>

            {/* Grupos */}
            <Box sx={{ flex: 1, overflowY: 'auto', px: 1.5, py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {grupos.filter((g) => g.itens?.length).map((g) => (
                    <Box key={g.titulo}>
                        <Box sx={{ px: 1.5, mb: 0.5, fontSize: '0.8125rem', color: t.apagado }}>{g.titulo}</Box>
                        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                            {g.itens.map((item) => {
                                const eAtivo = ativo === item.caminho;
                                return (
                                    <Box key={item.caminho} component="li">
                                        <ButtonBase
                                            onClick={() => navegar(item.caminho)}
                                            aria-current={eAtivo ? 'page' : undefined}
                                            sx={{
                                                width: '100%', minHeight: 40, px: 1.5, justifyContent: 'space-between', borderRadius: raio.controle,
                                                fontSize: '0.9375rem', fontWeight: eAtivo ? 600 : 500, color: t.tinta,
                                                background: eAtivo ? t.afundado : 'transparent',
                                                '&:hover': { background: t.afundado }, ...foco
                                            }}>
                                            <span>{item.rotulo}</span>
                                            {item.contador > 0 && <Box component="span" sx={{ color: t.saida, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{item.contador}</Box>}
                                        </ButtonBase>
                                    </Box>
                                );
                            })}
                        </Box>
                    </Box>
                ))}
            </Box>

            {/* Operador */}
            {operador && (
                <ButtonBase onClick={(e) => setMenuOperador(e.currentTarget)} aria-haspopup="menu"
                    sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, justifyContent: 'flex-start', textAlign: 'left', borderTop: `1px solid ${t.regra}`, ...foco }}>
                    <Avatar src={operador.fotoUrl} alt="" sx={{ width: 36, height: 36, background: t.afundado, color: t.tinta, fontSize: '0.9375rem' }}>
                        {(operador.nome || '?')[0]}
                    </Avatar>
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ fontWeight: 600, color: t.tinta, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{operador.nome}</Box>
                        {operador.turno && <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>{operador.turno}</Box>}
                    </Box>
                </ButtonBase>
            )}
            <Menu anchorEl={menuOperador} open={!!menuOperador} onClose={() => setMenuOperador(null)}>
                <MenuItem sx={{ minHeight: 44 }} onClick={() => trocarTema(temaAtual === 'claro' ? 'escuro' : 'claro', operador?.id)}>
                    {temaAtual === 'claro' ? 'Usar tema escuro' : 'Usar tema claro'}
                </MenuItem>
                {onSair && <MenuItem sx={{ minHeight: 44 }} onClick={() => { setMenuOperador(null); onSair(); }}>Sair</MenuItem>}
            </Menu>
        </Box>
    );

    return (
        <Box sx={{ display: 'flex', minHeight: '100dvh', background: t.bg, color: t.tinta, fontFamily: fonte.texto }}>
            {celular ? (
                <>
                    <Box component="header" sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 20, height: 56, display: 'flex', alignItems: 'center', gap: 1, px: 1, background: t.lateral, borderBottom: `1px solid ${t.regra}` }}>
                        <Button variante="icone" aria-label="Abrir menu" aria-expanded={aberto} onClick={() => setAberto(true)}><MenuIcon /></Button>
                        <Box sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{evento?.nome}</Box>
                    </Box>
                    <Drawer open={aberto} onClose={() => setAberto(false)} PaperProps={{ sx: { border: 0, background: 'transparent' } }}>{menu}</Drawer>
                </>
            ) : (
                <Box sx={{ position: 'sticky', top: 0, height: '100dvh', flexShrink: 0 }}>{menu}</Box>
            )}
            <Box component="main" sx={{ flex: 1, minWidth: 0, px: { xs: 2, md: 5 }, pt: { xs: 9, md: 4 }, pb: 4 }}>{children}</Box>
        </Box>
    );
};

export default AppShell;
