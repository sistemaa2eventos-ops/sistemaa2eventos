import React from 'react';
import { Box } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { PageHeader } from '../../nzt';
import { t, fonte, raio, foco } from '../../nzt/base';
import { GRUPOS_CONFIGURACOES } from '../gruposConfiguracoes';

/**
 * Página Configurações no visual NZT: as mesmas telas e grupos do menu lateral, em cartões,
 * cada um dizendo se vale só para o evento em foco ou para todos os eventos.
 */

const SELO = { evento: 'Este evento', sistema: 'Todos os eventos', misto: 'Evento e sistema' };

const ConfiguracoesNzt = () => {
    const eventoNome = localStorage.getItem('active_evento_nome') || '';
    return (
        <Box sx={{ p: { xs: 2, sm: 3, md: 4 }, maxWidth: 1600, mx: 'auto', width: '100%', boxSizing: 'border-box' }}>
            <PageHeader
                titulo="Configurações"
                contexto={eventoNome
                    ? <>Configurando: <Box component="strong" sx={{ color: t.tinta, fontWeight: 600 }}>{eventoNome}</Box>. Cada cartão diz se vale só para este evento ou para todos.</>
                    : 'Nenhum evento em foco. Cada cartão diz se vale só para o evento em foco ou para todos.'}
            />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {GRUPOS_CONFIGURACOES.map((g) => (
                    <Box key={g.titulo} component="section" aria-labelledby={`grupo-${g.titulo}`}>
                        <Box component="h2" id={`grupo-${g.titulo}`} sx={{ m: 0, mb: 1.5, fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.5rem', lineHeight: 1.1, color: t.tinta }}>
                            {g.titulo}
                        </Box>
                        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' } }}>
                            {g.itens.map((i) => (
                                <Box component="li" key={i.rota} sx={{ display: 'flex' }}>
                                    <Box component={RouterLink} to={i.rota}
                                        sx={{
                                            flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5, p: 2, textDecoration: 'none',
                                            background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao,
                                            '&:hover': { borderColor: t.bordaCampo, background: t.afundado }, ...foco
                                        }}>
                                        <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>
                                            <Box component="span" sx={{ fontWeight: 600, fontSize: '1rem', color: t.tinta }}>{i.nome}</Box>
                                            {SELO[i.escopo] && (
                                                <Box component="span" sx={{ flexShrink: 0, fontSize: '0.75rem', color: t.apagado, border: `1px solid ${t.regra}`, borderRadius: raio.chip, px: 1, py: 0.125, whiteSpace: 'nowrap' }}>
                                                    {SELO[i.escopo]}
                                                </Box>
                                            )}
                                        </Box>
                                        <Box component="span" sx={{ fontSize: '0.875rem', color: t.apagado, lineHeight: 1.45 }}>{i.texto}</Box>
                                    </Box>
                                </Box>
                            ))}
                        </Box>
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

export default ConfiguracoesNzt;
