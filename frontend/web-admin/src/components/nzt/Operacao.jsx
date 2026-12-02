import React, { useEffect, useRef, useState } from 'react';
import { Box } from '@mui/material';
import { resultado } from '../../styles/tokens';
import { t, fonte, raio, tabular } from './base';

// Recuo quando o visual NZT não está ligado (ex.: /design sem ?direcao=nzt)
const FAIXA = resultado || {
    entrada: { fundo: t.entrada, texto: '#FFFFFF' },
    saida: { fundo: t.saida, texto: '#FFFFFF' },
    negado: { fundo: t.negado, texto: '#FFFFFF' }
};

const TEXTO_PADRAO = { entrada: 'Entrada liberada', saida: 'Saída registrada', negado: 'Entrada negada' };

/**
 * Faixa de resultado da catraca (guia, seção 5): topo do cartão de resultado, 40px condensado + horário.
 * tipo: 'entrada' | 'saida' | 'negado'. texto substitui o padrão (ex.: "Acesso liberado" na fiscalização).
 */
export const ResultBand = ({ tipo = 'entrada', texto, hora, sx }) => {
    const cor = FAIXA[tipo] || FAIXA.negado;
    return (
        <Box role="status" aria-live="assertive"
            sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, px: 3, py: 1.5, background: cor.fundo, color: cor.texto, ...sx }}>
            <Box component="span" sx={{ fontFamily: fonte.condensada, fontWeight: 700, fontSize: { xs: '1.75rem', md: '2.5rem' }, lineHeight: 1 }}>
                {texto || TEXTO_PADRAO[tipo]}
            </Box>
            {hora && <Box component="span" sx={{ fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.5rem', ...tabular }}>{hora}</Box>}
        </Box>
    );
};

/**
 * Lista cronológica (guia, seção 5): separadores "Hoje" e "Ontem"; itens de ontem em "apagado";
 * hora tabular 600 à esquerda. itens: [{ id, hora, titulo, detalhe?, dia: 'hoje' | 'ontem' }]
 */
export const Timeline = ({ itens = [], vazio, sx }) => {
    const grupos = [
        { dia: 'hoje', titulo: 'Hoje', itens: itens.filter((i) => i.dia !== 'ontem') },
        { dia: 'ontem', titulo: 'Ontem', itens: itens.filter((i) => i.dia === 'ontem') }
    ].filter((g) => g.itens.length);

    if (!grupos.length) return vazio || null;
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, ...sx }}>
            {grupos.map((g) => (
                <Box key={g.dia} component="section" aria-label={g.titulo}>
                    <Box sx={{ fontSize: '0.8125rem', fontWeight: 600, color: t.apagado, mb: 0.75 }}>{g.titulo}</Box>
                    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                        {g.itens.map((i) => (
                            <Box key={i.id} component="li"
                                sx={{ display: 'flex', gap: 1.5, py: 1, borderBottom: `1px solid ${t.divisoria}`, color: g.dia === 'ontem' ? t.apagado : t.tinta }}>
                                <Box component="time" sx={{ fontWeight: 600, minWidth: 48, ...tabular }}>{i.hora}</Box>
                                <Box sx={{ minWidth: 0 }}>
                                    <Box>{i.titulo}</Box>
                                    {i.detalhe && <Box sx={{ fontSize: '0.875rem', color: t.apagado }}>{i.detalhe}</Box>}
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </Box>
            ))}
        </Box>
    );
};

/**
 * Gráfico do turno (guia, seção 5): barras por hora, entradas acima da linha (verde), saídas abaixo
 * (laranja), eixo começando no horário de fechamento do turno do evento, hora atual marcada "agora",
 * horas futuras com linha pontilhada. dados: [{ hora: 0..23, entradas, saidas }]
 */
export const ShiftChart = ({ dados = [], inicioTurno = 6, horaAtual, legenda, altura = 200, sx }) => {
    // Mede a largura real: o SVG não é esticado, então o texto fica do mesmo tamanho no celular e no monitor
    const ref = useRef(null);
    const [larg, setLarg] = useState(672);
    useEffect(() => {
        if (!ref.current || typeof ResizeObserver === 'undefined') return undefined;
        const obs = new ResizeObserver(([e]) => setLarg(Math.max(280, Math.floor(e.contentRect.width))));
        obs.observe(ref.current);
        return () => obs.disconnect();
    }, []);

    const porHora = new Map(dados.map((d) => [d.hora, d]));
    const horas = Array.from({ length: 24 }, (_, i) => (inicioTurno + i) % 24);
    const max = Math.max(1, ...dados.map((d) => Math.max(d.entradas || 0, d.saidas || 0)));
    const idxAgora = horaAtual == null ? 23 : horas.indexOf(horaAtual);
    const col = larg / 24;
    const barra = Math.max(6, Math.min(28, col * 0.62));
    const passoRotulo = col >= 40 ? 1 : col >= 26 ? 2 : 3; // celular: rótulo a cada 3 h
    const mostraValor = col >= 26;
    const meio = altura / 2;
    const escala = (meio - 22) / max;

    return (
        <Box ref={ref} sx={{ ...sx }}>
            <Box component="svg" width={larg} height={altura + 26} viewBox={`0 0 ${larg} ${altura + 26}`} role="img"
                aria-label={legenda || 'Entradas e saídas por hora do turno'}
                sx={{ width: '100%', display: 'block', overflow: 'visible' }}>
                <line x1={0} x2={larg} y1={meio} y2={meio} stroke={t.regra} strokeWidth={1} />
                {horas.map((h, i) => {
                    const d = porHora.get(h) || {};
                    const x = i * col + (col - barra) / 2;
                    const cx = i * col + col / 2;
                    const futuro = i > idxAgora;
                    const agora = i === idxAgora && horaAtual != null;
                    const he = (d.entradas || 0) * escala;
                    const hs = (d.saidas || 0) * escala;
                    // "agora" é mais largo que um rótulo de hora: os vizinhos próximos somem para não encostar
                    const folga = passoRotulo === 1 ? 0 : passoRotulo === 2 ? 1 : 2;
                    const rotulo = agora || (i % passoRotulo === 0 && (horaAtual == null || Math.abs(i - idxAgora) > folga));
                    return (
                        <g key={h}>
                            {futuro ? (
                                <line x1={x} x2={x + barra} y1={meio} y2={meio} stroke={t.apagado} strokeDasharray="2 3" />
                            ) : (
                                <>
                                    <rect x={x} y={meio - he} width={barra} height={he} rx={2} fill={agora ? t.entradaForte : t.entrada} />
                                    <rect x={x} y={meio} width={barra} height={hs} rx={2} fill={t.barraSaida} />
                                    {mostraValor && d.entradas > 0 && (
                                        <text x={cx} y={meio - he - 5} textAnchor="middle" fontSize={11} fill={t.apagado}
                                            style={{ fontVariantNumeric: 'tabular-nums' }}>{d.entradas}</text>
                                    )}
                                </>
                            )}
                            {rotulo && (
                                <text x={cx} y={altura + 20} textAnchor="middle" fontSize={12} fill={agora ? t.tinta : t.apagado}
                                    fontWeight={agora ? 600 : 400} style={{ fontVariantNumeric: 'tabular-nums' }}>
                                    {agora ? 'agora' : passoRotulo === 1 ? String(h).padStart(2, '0') : `${String(h).padStart(2, '0')}h`}
                                </text>
                            )}
                        </g>
                    );
                })}
            </Box>
            {legenda && <Box sx={{ fontSize: '0.875rem', color: t.apagado, mt: 1 }}>{legenda}</Box>}
        </Box>
    );
};

/**
 * Etapas (guia, seção 5): pílulas numeradas; a atual preenchida com a cor do evento.
 * etapas: ['Seus dados', 'Foto do rosto', ...]; atual: índice (0..n-1)
 */
export const Steps = ({ etapas = [], atual = 0, sx }) => (
    <Box component="ol" aria-label="Etapas" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, listStyle: 'none', m: 0, p: 0, ...sx }}>
        {etapas.map((rotulo, i) => {
            const ehAtual = i === atual;
            const feita = i < atual;
            return (
                <Box key={rotulo} component="li" aria-current={ehAtual ? 'step' : undefined}
                    sx={{
                        display: 'inline-flex', alignItems: 'center', gap: 1, minHeight: 36, px: 1.75,
                        borderRadius: raio.chip, fontSize: '0.875rem', fontWeight: ehAtual ? 600 : 500,
                        background: ehAtual ? t.primaria : 'transparent',
                        color: ehAtual ? t.sobrePrimaria : feita ? t.tinta : t.apagado,
                        border: `1px solid ${ehAtual ? t.primaria : t.bordaBotao}`
                    }}>
                    <Box component="span" sx={tabular}>{i + 1}</Box> {rotulo}
                </Box>
            );
        })}
    </Box>
);
