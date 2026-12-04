import React from 'react';
import { Box } from '@mui/material';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { t, raio, foco } from '../../nzt/base';
import { localizarConfiguracao } from '../gruposConfiguracoes';

/**
 * Moldura comum das telas /config/* no visual NZT (guia, modelo D):
 * trilha "Configurações / grupo", a quem a configuração se aplica (este evento ou todos)
 * e as telas do mesmo grupo. O conteúdo de cada tela (formulários, botões de salvar) não muda.
 */

const Escopo = ({ escopo, eventoNome }) => {
    const nome = <Box component="strong" sx={{ color: t.tinta, fontWeight: 600 }}>{eventoNome}</Box>;
    if (escopo === 'sistema') return <>Vale para todos os eventos.</>;
    if (escopo === 'evento') {
        return eventoNome ? <>Configurando: {nome}</> : <>Escolha um evento no menu para configurar.</>;
    }
    return eventoNome ? <>Evento em foco: {nome}. Parte desta tela vale para todos os eventos.</> : <>Nenhum evento em foco.</>;
};

const MolduraConfiguracao = ({ eventoNome, children }) => {
    const { pathname } = useLocation();
    const { grupo, item } = localizarConfiguracao(pathname);

    return (
        <>
            <Box sx={{ px: { xs: 2, sm: 3, md: 4 }, pt: { xs: 2, md: 3 }, maxWidth: 1600, mx: 'auto', width: '100%', boxSizing: 'border-box' }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 3, rowGap: 0.5, fontSize: '0.875rem' }}>
                    <Box component="nav" aria-label="Você está em" sx={{ color: t.apagado }}>
                        <Box component={RouterLink} to="/configuracoes" sx={{ color: t.link, textDecoration: 'none', '&:hover': { textDecoration: 'underline' }, borderRadius: '4px', ...foco }}>
                            Configurações
                        </Box>
                        {grupo && <><Box component="span" aria-hidden sx={{ mx: 1 }}>/</Box>{grupo.titulo}</>}
                    </Box>
                    <Box component="p" sx={{ m: 0, color: t.apagado }}>
                        <Escopo escopo={item?.escopo} eventoNome={eventoNome} />
                    </Box>
                </Box>

                {grupo && grupo.itens.length > 1 && (
                    <Box component="nav" aria-label={`Telas de ${grupo.titulo.toLowerCase()}`}
                        sx={{ mt: 1.5, pb: 1.5, borderBottom: `1px solid ${t.divisoria}`, overflowX: 'auto', minWidth: 0 }}>
                        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: { xs: 'nowrap', md: 'wrap' }, gap: 1 }}>
                            {grupo.itens.map((i) => {
                                const ativo = i === item;
                                return (
                                    <Box component="li" key={i.rota} sx={{ flexShrink: 0 }}>
                                        <Box component={RouterLink} to={i.rota} aria-current={ativo ? 'page' : undefined}
                                            sx={{
                                                display: 'inline-flex', alignItems: 'center', minHeight: 36, px: 1.75, whiteSpace: 'nowrap',
                                                borderRadius: raio.chip, fontSize: '0.875rem', textDecoration: 'none',
                                                border: `1px solid ${ativo ? t.primaria : t.bordaBotao}`,
                                                background: ativo ? t.primaria : 'transparent',
                                                color: ativo ? t.sobrePrimaria : t.tinta,
                                                fontWeight: ativo ? 600 : 400,
                                                '&:hover': ativo ? {} : { background: t.afundado },
                                                ...foco
                                            }}>
                                            {i.curto || i.nome}
                                        </Box>
                                    </Box>
                                );
                            })}
                        </Box>
                    </Box>
                )}
            </Box>
            {children}
        </>
    );
};

export default MolduraConfiguracao;
