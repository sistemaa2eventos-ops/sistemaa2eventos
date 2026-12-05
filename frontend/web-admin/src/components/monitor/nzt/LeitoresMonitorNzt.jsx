import React from 'react';
import { Box } from '@mui/material';
import { format } from 'date-fns';
import { DeviceStatus, EmptyState, FrasePrincipal } from '../../nzt';
import { t, raio, tabular } from '../../nzt/base';

/** Aba "Leitores" do Monitor no visual NZT: estado de cada leitor em frase (guia, seção 5). */
const comoRotulo = (v) => (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1).replace(/_/g, ' ') : '');

const LeitoresMonitorNzt = ({ terminais = [] }) => {
    const funcionando = terminais.filter((x) => x.status === 'online').length;
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <FrasePrincipal sx={{ fontSize: { xs: '2.25rem', md: '3rem' } }}>
                {terminais.length ? `${funcionando} de ${terminais.length} leitores funcionando` : 'Nenhum leitor cadastrado'}
            </FrasePrincipal>
            <Box component="section" aria-label="Leitores do evento" sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, overflow: 'hidden' }}>
                {!terminais.length && <Box sx={{ p: 3 }}><EmptyState frase="Cadastre os leitores em Configurações, Leitores e dispositivos." /></Box>}
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {terminais.map((x) => (
                        <Box key={x.id} component="li"
                            sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0,1.2fr) minmax(0,1fr) 120px minmax(0,1.4fr)' }, gap: { xs: 0.5, md: 2 }, alignItems: 'center', px: 2.5, py: 1.75, borderBottom: `1px solid ${t.divisoria}` }}>
                            <Box sx={{ fontWeight: 600, color: t.tinta, minWidth: 0, overflowWrap: 'anywhere' }}>{x.nome}</Box>
                            <Box sx={{ color: t.apagado, fontSize: '0.9375rem' }}>{x.evento_areas?.nome_area || x.evento_areas?.nome || 'Sem área'}</Box>
                            <Box sx={{ color: t.apagado, fontSize: '0.9375rem' }}>{comoRotulo(x.tipo) || 'Leitor'}</Box>
                            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
                                <DeviceStatus status={x.status === 'online' ? 'funcionando' : 'sem_resposta'} />
                                <Box component="span" sx={{ color: t.apagado, fontSize: '0.875rem', ...tabular }}>
                                    {x.ultimo_ping ? `Último contato ${format(new Date(x.ultimo_ping), 'dd/MM HH:mm:ss')}` : 'Nunca conectado'}
                                </Box>
                            </Box>
                        </Box>
                    ))}
                </Box>
            </Box>
        </Box>
    );
};

export default LeitoresMonitorNzt;
