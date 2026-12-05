import React from 'react';
import { Box, FormControl, InputLabel, Select, MenuItem, LinearProgress } from '@mui/material';
import { Contador, FilterChips, Button, EmptyState } from '../../nzt';
import { t, fonte, raio, tabular } from '../../nzt/base';
import { formatLocalTime, formatLocalDateTime, getHojeLocal } from '../../../utils/dateUtils';

/**
 * Aba "Ao vivo" do Monitor no visual NZT (modelo C sem campo de leitura): contadores do dia, filtro de
 * área em chips e a lista cronológica ocupando a largura toda. Mesmos dados e filtros da tela de hoje.
 */

const TIPO = {
    negado: { texto: 'Negado', cor: () => t.negado },
    fiscalizacao: { texto: 'Fiscalização', cor: () => t.primaria },
    checkin: { texto: 'Entrada', cor: () => t.entrada },
    checkout: { texto: 'Saída', cor: () => t.saida }
};

const diaDoRegistro = (iso) => {
    const [d, m, a] = String(formatLocalDateTime(iso) || '').slice(0, 10).split('/');
    return a && m && d ? `${a}-${m}-${d}` : null;
};

const FeedMonitorNzt = ({
    stats = {}, areas = [], dispositivos = [], filtros, setFiltros,
    logs = [], loading, semPermissao, isAdminMaster, cpfsWatchlist
}) => {
    const hoje = getHojeLocal();
    const areasDoDia = stats.areas || [];
    const opcoesArea = [
        { valor: '', rotulo: 'Todas as áreas' },
        ...areasDoDia.map((a) => ({ valor: a.id, rotulo: a.nome || a.nome_area, contagem: a.total_acessos_hoje || 0 }))
    ];
    const grupos = [
        { chave: 'hoje', titulo: 'Hoje', itens: logs.filter((l) => { const d = diaDoRegistro(l.created_at); return !d || d === hoje; }) },
        { chave: 'antes', titulo: 'Antes de hoje', itens: logs.filter((l) => { const d = diaDoRegistro(l.created_at); return d && d !== hoje; }) }
    ].filter((g) => g.itens.length);
    const filtrando = Boolean(filtros.area_id || filtros.dispositivo_id || (filtros.tipo && filtros.tipo !== 'todos'));

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 3, md: 5 } }}>
                <Contador valor={stats.presentes ?? 0} rotulo={stats.capacidade ? `dentro agora, de ${stats.capacidade}` : 'dentro do evento agora'} />
                <Contador valor={stats.checkins_hoje ?? 0} rotulo="entradas hoje" cor={t.entrada} />
                <Contador valor={stats.checkouts_hoje ?? 0} rotulo="saídas hoje" cor={t.saida} />
                <Contador valor={stats.negados_hoje ?? 0} rotulo="negados hoje" cor={stats.negados_hoje ? t.negado : undefined} />
                <Contador valor={stats.fiscalizacoes_hoje ?? 0} rotulo="fiscalizações hoje" />
            </Box>

            {areasDoDia.length > 0 && (
                <FilterChips rotulo="Filtrar por área" opcoes={opcoesArea} valor={filtros.area_id}
                    onChange={(v) => setFiltros((f) => ({ ...f, area_id: v === f.area_id ? '' : v }))} />
            )}

            <Box component="section" aria-label="Passagens ao vivo" sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, overflow: 'hidden' }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, p: 2, borderBottom: `1px solid ${t.regra}` }}>
                    <Box component="h2" sx={{ m: 0, mr: 'auto', fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.1, color: t.tinta }}>
                        Passagens ao vivo
                        <Box component="span" sx={{ ml: 1.5, fontFamily: fonte.texto, fontWeight: 400, fontSize: '0.9375rem', color: t.apagado }}>
                            {logs.length === 1 ? '1 registro' : `${logs.length} registros`}
                        </Box>
                    </Box>
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                        <InputLabel id="feed-area">Área</InputLabel>
                        <Select labelId="feed-area" label="Área" value={filtros.area_id} onChange={(e) => setFiltros({ ...filtros, area_id: e.target.value })}>
                            <MenuItem value="">Todas as áreas</MenuItem>
                            {areas.map((a) => <MenuItem key={a.id} value={a.id}>{a.nome || a.nome_area}</MenuItem>)}
                        </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 180 }}>
                        <InputLabel id="feed-leitor">Leitor</InputLabel>
                        <Select labelId="feed-leitor" label="Leitor" value={filtros.dispositivo_id} onChange={(e) => setFiltros({ ...filtros, dispositivo_id: e.target.value })}>
                            <MenuItem value="">Todos os leitores</MenuItem>
                            {dispositivos.map((d) => <MenuItem key={d.id} value={d.id}>{d.nome}</MenuItem>)}
                        </Select>
                    </FormControl>
                    <FormControl size="small" sx={{ minWidth: 150 }}>
                        <InputLabel id="feed-tipo">Tipo</InputLabel>
                        <Select labelId="feed-tipo" label="Tipo" value={filtros.tipo} onChange={(e) => setFiltros({ ...filtros, tipo: e.target.value })}>
                            <MenuItem value="todos">Todos</MenuItem>
                            <MenuItem value="checkin">Check-in</MenuItem>
                            <MenuItem value="checkout">Check-out</MenuItem>
                            <MenuItem value="fiscalizacao">Fiscalização</MenuItem>
                            <MenuItem value="negado">Negado</MenuItem>
                        </Select>
                    </FormControl>
                    {filtrando && <Button variante="secundario" onClick={() => setFiltros({ area_id: '', dispositivo_id: '', tipo: '' })}>Limpar filtros</Button>}
                </Box>

                <Box sx={{ height: 3 }} aria-live="polite">
                    {loading && <LinearProgress aria-label="Atualizando" sx={{ height: 3, background: t.afundado, '& .MuiLinearProgress-bar': { background: t.primaria } }} />}
                </Box>

                <Box sx={{ maxHeight: { xs: '70dvh', md: 'calc(100dvh - 360px)' }, minHeight: 320, overflowY: 'auto' }}>
                    {semPermissao && <Box sx={{ p: 2, color: t.apagado }}>Sem permissão para ver os registros de acesso.</Box>}
                    {!loading && !logs.length && !semPermissao && (
                        <Box sx={{ p: 3 }}>
                            <EmptyState frase={filtrando ? 'Nenhuma passagem com estes filtros.' : 'Nenhuma passagem ainda. Cada leitura aparece aqui na hora.'}
                                acao={filtrando ? { rotulo: 'Limpar filtros', onClick: () => setFiltros({ area_id: '', dispositivo_id: '', tipo: '' }) } : null} />
                        </Box>
                    )}
                    {grupos.map((g) => (
                        <Box key={g.chave} component="section" aria-label={g.titulo}>
                            <Box sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: '0.8125rem', fontWeight: 600, color: t.apagado }}>{g.titulo}</Box>
                            <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                                {g.itens.map((log, idx) => {
                                    const negado = log.tipo === 'negado' || log.resultado === 'negado';
                                    const tipo = TIPO[negado ? 'negado' : log.tipo] || TIPO.checkout;
                                    const monitorado = isAdminMaster && !!log.pessoas?.cpf && cpfsWatchlist?.has(log.pessoas.cpf);
                                    const nome = log.pessoas?.nome_completo || log.pessoas?.nome || log.pessoa_nome || 'Não identificado';
                                    const leitor = log.dispositivos_acesso?.nome || log.dispositivo_nome || (/^[0-9a-f]{8}-/i.test(log.dispositivo_id || '') ? 'Leitor' : log.dispositivo_id) || 'Fiscal portátil';
                                    return (
                                        <Box key={log.id || idx} component="li"
                                            sx={{ display: 'grid', gridTemplateColumns: { xs: '52px minmax(0,1fr) auto', md: '72px minmax(0,1fr) minmax(0,1fr) 140px' }, alignItems: 'center', columnGap: 2, rowGap: 0.25, px: 2, py: 1.25, borderBottom: `1px solid ${t.divisoria}`, color: g.chave === 'antes' ? t.apagado : t.tinta, borderLeft: monitorado ? `4px solid ${t.saida}` : '4px solid transparent' }}>
                                            <Box component="time" sx={{ fontWeight: 600, ...tabular }}>{formatLocalTime(log.created_at)}</Box>
                                            <Box sx={{ minWidth: 0 }}>
                                                <Box sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {nome}
                                                    {monitorado && <Box component="span" sx={{ ml: 1, px: 1, py: 0.125, borderRadius: raio.chip, border: `1px solid ${t.saida}`, color: t.saida, fontSize: '0.75rem', fontWeight: 600 }}>Monitorado</Box>}
                                                </Box>
                                                <Box sx={{ display: { md: 'none' }, fontSize: '0.8125rem', color: t.apagado, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.area_nome || 'Sem área'}, {leitor}</Box>
                                            </Box>
                                            <Box sx={{ display: { xs: 'none', md: 'block' }, fontSize: '0.875rem', color: t.apagado, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.area_nome || 'Sem área'}, leitor {leitor}</Box>
                                            <Box sx={{ textAlign: 'right', fontWeight: 600, color: tipo.cor(), fontSize: '0.9375rem' }}>{tipo.texto}</Box>
                                            {negado && log.observacao && (
                                                <Box sx={{ gridColumn: { xs: '2 / 4', md: '2 / 5' }, fontSize: '0.8125rem', color: t.negado }}>{log.observacao}</Box>
                                            )}
                                        </Box>
                                    );
                                })}
                            </Box>
                        </Box>
                    ))}
                </Box>
            </Box>
        </Box>
    );
};

export default FeedMonitorNzt;
