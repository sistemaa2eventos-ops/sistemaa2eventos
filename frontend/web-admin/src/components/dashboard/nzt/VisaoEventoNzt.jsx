import React, { useEffect, useState } from 'react';
import { Box, ButtonBase } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import api from '../../../services/api';
import {
    EventBand, Button, Cartao, FrasePrincipal, ShiftChart, AlertItem, DeviceStatus, ProgressBar, EmptyState
} from '../../nzt';
import { t, fonte, raio, tabular, foco } from '../../nzt/base';
import RecentAdditions from '../RecentAdditions';
import { diaDoEvento, fechamentoDoTurno, dataPorExtenso } from '../../../utils/turnoEvento';

/**
 * Visão do evento no visual NZT (modelo A; telas 01 e 02 do guia).
 * Só apresentação: recebe os mesmos dados do useDashboard (nenhuma rota nova). O evento (nome, local,
 * datas, fechamento do turno) vem de GET /eventos/:id, a mesma leitura que a tela de eventos já faz.
 */

const GRAVIDADE = { error: 'negado', warning: 'pendente', info: 'neutro' };
const ACAO = {
    dentro_muito_tempo: 'Ir ao check-out',
    negados: 'Ver relatórios',
    cotas: 'Ver empresas',
    leitores_offline: 'Diagnosticar',
    pulseiras_duplicadas: 'Ver relatórios',
    documentos: 'Ver pendências',
    a_conferir: 'Ver relatórios'
};
const STATUS_APARELHO = { online: 'funcionando', sincronizando: 'instavel', offline: 'sem_resposta' };

const hhmm = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};
const num = (n) => (Number(n) || 0).toLocaleString('pt-BR');

const TituloSecao = ({ children }) => (
    <Box component="h2" sx={{ m: 0, mb: 1.5, fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.1, color: t.tinta }}>{children}</Box>
);

const LinkTexto = ({ onClick, children }) => (
    <ButtonBase onClick={onClick} sx={{ font: 'inherit', color: t.link, textDecoration: 'underline', textUnderlineOffset: '3px', verticalAlign: 'baseline', ...foco }}>
        {children}
    </ButtonBase>
);

/** Lista de itens do alerta (antes ficava num "Ver N"): continua disponível, recolhida */
const DetalheAlerta = ({ alerta }) => {
    const itens = alerta.itens || [];
    return (
        <>
            {alerta.texto && <Box component="span">{alerta.texto}</Box>}
            {itens.length > 0 && (
                <Box component="details" open={alerta.nivel === 'error' || itens.length <= 3} sx={{ mt: 0.5 }}>
                    <Box component="summary" sx={{ cursor: 'pointer', color: t.link, width: 'fit-content' }}>Ver {itens.length}</Box>
                    <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.25 }}>
                        {itens.map((i) => <li key={i}>{i}</li>)}
                    </Box>
                </Box>
            )}
        </>
    );
};

const VisaoEventoNzt = ({ eventoId, stats, empresasMetricas = [], terminaisLista = [], recentPessoas = [], operacao, refresh, refreshing, onReset, resetting }) => {
    const navigate = useNavigate();
    const [evento, setEvento] = useState(null);
    const [agora, setAgora] = useState(() => new Date());

    useEffect(() => {
        let vivo = true;
        api.get(`/eventos/${eventoId}`).then(({ data }) => { if (vivo) setEvento(data?.data || data || null); }).catch(() => {});
        return () => { vivo = false; };
    }, [eventoId]);

    // "daqui a X h Y min" anda sozinho
    useEffect(() => {
        const id = setInterval(() => setAgora(new Date()), 60000);
        return () => clearInterval(id);
    }, []);

    const nome = evento?.nome || localStorage.getItem('active_evento_nome') || 'Evento';
    const dia = diaDoEvento(evento, agora);
    const turno = fechamentoDoTurno(evento, agora);
    const presentes = operacao?.presentes ?? stats.presentes ?? 0;
    const alertas = operacao?.alertas || [];
    const lotacao = operacao?.lotacao || [];
    const horaAtual = agora.getHours();

    // Fluxo de hoje (00:00 até agora) no eixo do turno: horas antes do fechamento são do turno anterior
    const fluxo = (operacao?.fluxo || []).filter((f) => horaAtual < turno.hora || f.hora >= turno.hora);
    const pico = fluxo.reduce((p, f) => ((f.entradas || 0) > (p?.entradas || 0) ? f : p), null);
    const legenda = [
        'Entradas por hora acima da linha, saídas abaixo.',
        `O eixo segue o turno, a partir das ${turno.texto}.`,
        pico ? `Pico às ${String(pico.hora).padStart(2, '0')}:00 com ${num(pico.entradas)} entradas.` : null
    ].filter(Boolean).join(' ');

    const sentenca = (
        <>
            Hoje <Box component="strong" sx={{ color: t.entrada, fontWeight: 600 }}>{num(stats.checkins_hoje)} entraram</Box>
            {' e '}<Box component="strong" sx={{ color: t.saida, fontWeight: 600 }}>{num(stats.checkouts_hoje)} saíram</Box>.
            {stats.negados_hoje > 0 && (
                <> Houve <LinkTexto onClick={() => navigate('/reports')}>{num(stats.negados_hoje)} {stats.negados_hoje === 1 ? 'passagem negada' : 'passagens negadas'}</LinkTexto>.</>
            )}
            {stats.capacidade > 0 && <> A capacidade do evento é de {num(stats.capacidade)} pessoas.</>}
        </>
    );

    return (
        <Box sx={{ mx: { xs: -1.5, sm: -2.5, md: -3 }, mt: { xs: -1.5, sm: -2.5, md: -3 } }}>
            <EventBand
                nome={nome}
                cidade={evento?.local}
                logoUrl={evento?.logo_url || undefined}
                capaUrl={evento?.banner_url || undefined}
                dia={dia?.dia}
                totalDias={dia?.total}
                data={dataPorExtenso(agora)}
                fechamento={turno.texto}
                restante={`daqui a ${turno.restante}`}
                sx={{ borderRadius: 0, minHeight: { xs: 140, md: 164 } }}
            />

            <Box sx={{ maxWidth: 1160, mx: 'auto', px: { xs: 2, md: 5 }, py: { xs: 3, md: 4 }, display: 'flex', flexDirection: 'column', gap: { xs: 3, md: 4 } }}>
                <Cartao>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 2 }}>
                        <FrasePrincipal>{num(presentes)} {presentes === 1 ? 'pessoa dentro agora' : 'pessoas dentro agora'}</FrasePrincipal>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                            {operacao?.atualizado_em && (
                                <Box component="span" sx={{ fontSize: '0.875rem', color: t.apagado, ...tabular }}>Atualizado às {hhmm(operacao.atualizado_em)}</Box>
                            )}
                            <Button onClick={refresh} carregando={refreshing}>Atualizar</Button>
                            <Button onClick={onReset} carregando={resetting}>{resetting ? 'Zerando o dia' : 'Reset diário'}</Button>
                        </Box>
                    </Box>
                    <Box component="p" sx={{ m: 0, mt: 1.5, maxWidth: 640, color: t.tinta, lineHeight: 1.5, ...tabular }}>{sentenca}</Box>
                    {/* Totais que o painel atual mostra nos indicadores: continuam aqui, numa linha */}
                    <Box component="p" sx={{ m: 0, mt: 1, color: t.apagado, fontSize: '0.875rem', ...tabular }}>
                        {[
                            `${num(stats.fiscalizacoes_hoje)} ${stats.fiscalizacoes_hoje === 1 ? 'fiscalização' : 'fiscalizações'} hoje`,
                            `${num(stats.total_empresas)} ${stats.total_empresas === 1 ? 'empresa' : 'empresas'}`,
                            `${num(stats.total_pessoas)} ${stats.total_pessoas === 1 ? 'participante cadastrado' : 'participantes cadastrados'}`,
                            `${num(stats.dispositivos_online)} ${stats.dispositivos_online === 1 ? 'leitor online' : 'leitores online'}`
                        ].join(' · ')}
                    </Box>
                    {operacao && (
                        <Box sx={{ mt: 3 }}>
                            <ShiftChart dados={fluxo} inicioTurno={turno.hora} horaAtual={horaAtual} legenda={legenda} />
                        </Box>
                    )}
                </Cartao>

                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: { xs: 3, md: 3 }, alignItems: 'start' }}>
                    <Box component="section" aria-label="Precisa de você">
                        <TituloSecao>Precisa de você</TituloSecao>
                        {!operacao ? (
                            <EmptyState frase="Não foi possível carregar os alertas agora." acao={{ rotulo: 'Tentar de novo', onClick: refresh }} />
                        ) : alertas.length === 0 ? (
                            <Box sx={{ p: 2, border: `1px solid ${t.regra}`, borderRadius: raio.alerta, background: t.superficie, color: t.apagado }}>
                                Nenhum alerta agora: leitores online, cotas e lotação dentro do limite.
                            </Box>
                        ) : (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                {alertas.map((a) => (
                                    <AlertItem
                                        key={a.id}
                                        gravidade={GRAVIDADE[a.nivel] || 'neutro'}
                                        titulo={a.titulo}
                                        detalhe={(a.texto || a.itens?.length) ? <DetalheAlerta alerta={a} /> : null}
                                        acao={a.link ? { rotulo: ACAO[a.id] || 'Abrir', onClick: () => navigate(a.link) } : null}
                                    />
                                ))}
                            </Box>
                        )}
                    </Box>

                    <Box component="section" aria-label="Portarias">
                        <TituloSecao>Portarias</TituloSecao>
                        {terminaisLista.length === 0 ? (
                            <EmptyState frase="Nenhum leitor cadastrado neste evento." acao={{ rotulo: 'Cadastrar leitor', onClick: () => navigate('/config/dispositivos') }} />
                        ) : (
                            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.alerta }}>
                                {terminaisLista.map((d) => (
                                    <Box component="li" key={d.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 2, py: 1.5, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 } }}>
                                        <Box sx={{ minWidth: 0 }}>
                                            <Box sx={{ fontWeight: 600, color: t.tinta }}>{d.nome}</Box>
                                            <Box sx={{ fontSize: '0.875rem', color: t.apagado }}>{d.local}</Box>
                                        </Box>
                                        <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                                            <DeviceStatus status={STATUS_APARELHO[d.status] || 'sem_resposta'} />
                                            {hhmm(d.ultimo_ping) && <Box sx={{ fontSize: '0.875rem', color: t.apagado, ...tabular }}>Último contato {hhmm(d.ultimo_ping)}</Box>}
                                        </Box>
                                    </Box>
                                ))}
                            </Box>
                        )}
                    </Box>

                    <Box component="section" aria-label="Áreas">
                        <TituloSecao>Áreas</TituloSecao>
                        {lotacao.length === 0 ? (
                            <EmptyState frase="Nenhuma área cadastrada neste evento." acao={{ rotulo: 'Cadastrar áreas', onClick: () => navigate('/config/areas') }} />
                        ) : (
                            <Cartao sx={{ p: { xs: 2, md: 2.5 } }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                    {lotacao.map((a) => (
                                        <Box key={a.id}>
                                            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, mb: 0.75, ...tabular }}>
                                                <Box sx={{ fontWeight: 600 }}>{a.nome}</Box>
                                                <Box>
                                                    <Box component="span" sx={{ fontWeight: 600 }}>{num(a.presentes)}</Box>
                                                    {a.capacidade > 0 && <Box component="span" sx={{ color: t.apagado }}> de {num(a.capacidade)}</Box>}
                                                </Box>
                                            </Box>
                                            {a.capacidade > 0
                                                ? <ProgressBar valor={a.presentes} maximo={a.capacidade} corEvento rotulo={`Lotação de ${a.nome}`} />
                                                : <Box sx={{ fontSize: '0.875rem', color: t.apagado }}>Sem capacidade definida</Box>}
                                        </Box>
                                    ))}
                                </Box>
                            </Cartao>
                        )}
                    </Box>

                    <Box component="section" aria-label="Empresas">
                        <TituloSecao>Empresas</TituloSecao>
                        {empresasMetricas.length === 0 ? (
                            <EmptyState frase="Nenhuma empresa cadastrada neste evento." acao={{ rotulo: 'Cadastrar empresa', onClick: () => navigate('/empresas') }} />
                        ) : (
                            <Box sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.alerta, overflowX: 'auto' }}>
                                <Box component="table" aria-label="Empresas do evento" sx={{ width: '100%', borderCollapse: 'collapse', color: t.tinta, fontSize: '0.9375rem' }}>
                                    <thead>
                                        <tr>
                                            {['Empresa', 'Cadastros', 'Dentro'].map((c, i) => (
                                                <Box key={c} component="th" scope="col" sx={{ px: 2, py: 1.25, textAlign: i ? 'right' : 'left', color: t.apagado, fontWeight: 500, fontSize: '0.875rem', borderBottom: `1px solid ${t.divisoria}` }}>{c}</Box>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {empresasMetricas.slice(0, 8).map((e) => (
                                            <Box component="tr" key={e.id} sx={{ '&:last-of-type td': { borderBottom: 0 } }}>
                                                <Box component="td" sx={{ px: 2, py: 1.25, fontWeight: 600, borderBottom: `1px solid ${t.divisoria}` }}>{e.nome}</Box>
                                                <Box component="td" sx={{ px: 2, py: 1.25, textAlign: 'right', borderBottom: `1px solid ${t.divisoria}`, ...tabular }}>{num(e.cadastros)}</Box>
                                                <Box component="td" sx={{ px: 2, py: 1.25, textAlign: 'right', fontWeight: 600, borderBottom: `1px solid ${t.divisoria}`, ...tabular }}>{num(e.presentes)}</Box>
                                            </Box>
                                        ))}
                                    </tbody>
                                </Box>
                                {empresasMetricas.length > 8 && (
                                    <Box sx={{ px: 2, py: 1.25, borderTop: `1px solid ${t.divisoria}` }}>
                                        <LinkTexto onClick={() => navigate('/empresas')}>Ver as {empresasMetricas.length} empresas</LinkTexto>
                                    </Box>
                                )}
                            </Box>
                        )}
                    </Box>
                </Box>

                <Cartao titulo="Últimos cadastros">
                    <RecentAdditions pessoas={recentPessoas} />
                </Cartao>
            </Box>
        </Box>
    );
};

export default VisaoEventoNzt;
