import React, { useState } from 'react';
import { Box, ButtonBase, Collapse } from '@mui/material';
import { ExpandLess, ExpandMore } from '@mui/icons-material';
import NotificationBell from './NotificationBell';
import OperatorSection from './OperatorSection';
import { direcao, trocarTema } from '../../styles/tokens';
import { t, fonte, raio, foco, COR_EVENTO_PADRAO } from '../nzt/base';

/**
 * Menu lateral do visual NZT (guia, seção 5; telas 01 e 03). Só aparece com o visual NZT ligado.
 *
 * Não decide permissão: recebe do Sidebar a MESMA lista já filtrada (hasMenuAccess / admin_master) e só a
 * reagrupa em Na portaria / Pessoas / Gestão. Item que não estiver no mapa vai para Gestão (nada some).
 * Eventos aparece em Gestão só para quem já vê Configurações (hoje Eventos fica dentro de Configurações).
 */
const GRUPOS = [
    { titulo: 'Na portaria', chaves: ['checkin', 'checkout', 'fiscalizacao', 'monitoramento'] },
    { titulo: 'Pessoas', chaves: ['pessoas', 'empresas', 'auditoria_documentos', 'veiculos'] },
    { titulo: 'Gestão', chaves: ['dashboard', 'relatorios', 'producao', 'eventos', 'usuarios', 'auditoria_sistema', 'configuracoes'] }
];

// Nomes do guia (glossário, seção 8) só no menu novo; o menu atual continua com os rótulos de hoje
const ROTULO_NZT = { dashboard: 'Visão do evento', auditoria_documentos: 'Documentos' };

const Item = ({ rotulo, ativo, onClick, aberto, temFilhos, recuo = false, pequeno = false }) => (
    <ButtonBase
        onClick={onClick}
        aria-current={ativo && !temFilhos ? 'page' : undefined}
        aria-expanded={temFilhos ? !!aberto : undefined}
        sx={{
            width: '100%', minHeight: pequeno ? 36 : 40, pl: recuo ? 3 : 1.5, pr: 1.5, justifyContent: 'space-between',
            borderRadius: raio.controle, textAlign: 'left',
            fontFamily: fonte.texto, fontSize: pequeno ? '0.875rem' : '0.9375rem',
            fontWeight: ativo ? 600 : 500, color: ativo || !pequeno ? t.tinta : t.apagado,
            background: ativo && !temFilhos ? t.afundado : 'transparent',
            '&:hover': { background: t.afundado }, ...foco
        }}>
        <span>{rotulo}</span>
        {temFilhos && (aberto ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />)}
    </ButtonBase>
);

const MenuNzt = ({ operadorId, itens, eventoNome, podeTrocarEvento, onTrocarEvento, estaAtivo, filhoAtivo, onNavegar, caminhoAtual }) => {
    const [abertos, setAbertos] = useState({});
    const temaAtual = direcao.tema || 'escuro';

    const porChave = new Map(itens.filter((i) => i.menuKey).map((i) => [i.menuKey, i]));
    const configuracoes = porChave.get('configuracoes');
    // Eventos: mesmo acesso de hoje (dentro de Configurações)
    const eventos = configuracoes?.children?.find((c) => c.path === '/eventos');
    if (eventos) porChave.set('eventos', { text: eventos.text, path: eventos.path, menuKey: 'eventos' });

    const usados = new Set();
    const grupos = GRUPOS.map((g) => ({
        titulo: g.titulo,
        itens: g.chaves.map((k) => { const i = porChave.get(k); if (i) usados.add(k); return i; }).filter(Boolean)
    }));
    // Garantia: item com permissão que não está no mapa não some, vai para Gestão
    const sobras = itens.filter((i) => !i.divider && i.menuKey && !usados.has(i.menuKey));
    grupos[2].itens.push(...sobras);

    const renderItem = (item) => {
        const chave = item.menuKey;
        const filhos = (item.children || []).filter((c) => c.path && c.path !== '/eventos');
        const temFilhos = filhos.length > 0;
        const ativo = estaAtivo(item);
        const aberto = abertos[chave] ?? (temFilhos && filhos.some((c) => c.path === caminhoAtual));
        return (
            <Box component="li" key={chave}>
                <Item
                    rotulo={ROTULO_NZT[chave] || item.text}
                    ativo={ativo}
                    temFilhos={temFilhos}
                    aberto={aberto}
                    onClick={() => (temFilhos ? setAbertos((a) => ({ ...a, [chave]: !aberto })) : onNavegar(item.path))}
                />
                {temFilhos && (
                    <Collapse in={aberto} timeout="auto" unmountOnExit>
                        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, mt: 0.25 }}>
                            {item.children.map((c, idx) => {
                                if (c.divider) return null;
                                if (c.grupo) {
                                    return <Box component="li" key={`g-${c.grupo}`} sx={{ pl: 3, pt: idx === 0 ? 0.5 : 1.25, pb: 0.25, fontSize: '0.75rem', color: t.apagado }}>{c.grupo}</Box>;
                                }
                                if (c.path === '/eventos') return null;
                                return (
                                    <Box component="li" key={c.path}>
                                        <Item rotulo={c.text} ativo={filhoAtivo(c)} recuo pequeno onClick={() => onNavegar(c.path)} />
                                    </Box>
                                );
                            })}
                        </Box>
                    </Collapse>
                )}
            </Box>
        );
    };

    return (
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', background: t.lateral, borderRight: `1px solid ${t.regra}`, fontFamily: fonte.texto }}>
            {/* Seletor de evento (mesmas regras do menu atual: troca com mais de um evento; admin sem lista vai a Eventos) */}
            <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                <ButtonBase
                    onClick={onTrocarEvento}
                    disabled={!podeTrocarEvento}
                    aria-haspopup={podeTrocarEvento ? 'menu' : undefined}
                    sx={{
                        flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 1.5, p: 1.25, justifyContent: 'flex-start', textAlign: 'left',
                        background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.alerta, ...foco,
                        '&.Mui-disabled': { opacity: 1 }
                    }}>
                    <Box aria-hidden sx={{ width: 36, height: 36, borderRadius: raio.controle, flexShrink: 0, background: COR_EVENTO_PADRAO, display: 'grid', placeItems: 'center', color: '#FFFFFF', fontFamily: fonte.condensada, fontWeight: 700, fontSize: '1rem' }}>
                        {(eventoNome || 'E').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()}
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ fontWeight: 600, fontSize: '0.9375rem', color: t.tinta, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{eventoNome || 'Escolher evento'}</Box>
                        <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>{podeTrocarEvento ? 'Trocar evento' : 'Evento fixo'}</Box>
                    </Box>
                </ButtonBase>
                <NotificationBell />
            </Box>

            <Box component="nav" aria-label="Menu principal" sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 1.5, pb: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {grupos.filter((g) => g.itens.length).map((g) => (
                    <Box key={g.titulo}>
                        <Box sx={{ px: 1.5, mb: 0.5, fontSize: '0.8125rem', color: t.apagado }}>{g.titulo}</Box>
                        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>{g.itens.map(renderItem)}</Box>
                    </Box>
                ))}
            </Box>

            <Box sx={{ borderTop: `1px solid ${t.regra}`, flexShrink: 0 }}>
                <ButtonBase
                    onClick={() => trocarTema(temaAtual === 'claro' ? 'escuro' : 'claro', operadorId)}
                    sx={{ width: '100%', minHeight: 44, px: 3, justifyContent: 'flex-start', fontSize: '0.875rem', color: t.apagado, '&:hover': { color: t.tinta, background: t.afundado }, ...foco }}>
                    {temaAtual === 'claro' ? 'Usar tema escuro' : 'Usar tema claro'}
                </ButtonBase>
                <OperatorSection />
            </Box>
        </Box>
    );
};

export default MenuNzt;
