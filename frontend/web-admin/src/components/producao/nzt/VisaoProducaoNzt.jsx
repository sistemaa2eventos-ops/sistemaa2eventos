import React from 'react';
import { Box } from '@mui/material';
import { AlertItem, Button, Cartao, Contador, EventBand, FrasePrincipal, ModeloVisao } from '../../nzt';
import { t, raio, tabular } from '../../nzt/base';
import { formatarDataHoraCurta, formatarMoedaCentavos, obterNomeArea, ROTULO_SAUDE_PRAZO } from '../producaoHelpers';

/**
 * Visão geral da Produção no visual NZT (guia, modelo A: faixa do evento + andamento das frentes + planta).
 * Mesmos dados do resumo que a AbaVisaoGeralProducao usa; nenhuma chamada nova.
 * aoTrocarAba(índice) leva às abas de hoje (1 tarefas, 2 plantas, 3 cronograma, 4 materiais, 5 equipe, 6 orçamentos).
 */

const media = (lista) => (lista.length ? Math.round(lista.reduce((s, x) => s + Number(x.percentual_concluido || 0), 0) / lista.length) : 0);
// Barra de andamento: tinta enquanto avança, verde quando conclui (o laranja do guia é para lotação)
const BarraAndamento = ({ pct, rotulo }) => (
    <Box role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
        sx={{ height: 8, borderRadius: 4, background: t.afundado, overflow: 'hidden' }}>
        <Box sx={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: '100%', borderRadius: 4, background: pct >= 100 ? t.entrada : t.tinta }} />
    </Box>
);

const hojeExtenso = () => new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

const VisaoProducaoNzt = ({ resumo, nomeEvento, aoTrocarAba }) => {
    const kpis = resumo?.kpis || {};
    const areas = resumo?.areas || [];
    const tarefas = resumo?.tarefas || [];
    const plantas = resumo?.plantas || [];
    const versaoOficial = plantas[0]?.versoes?.find((v) => v.eh_oficial) || plantas[0]?.versoes?.[0];
    const setores = versaoOficial?.setores || [];
    const progresso = Number(kpis.progresso_geral) || 0;

    const criticas = tarefas.filter((x) => x.eh_caminho_critico || x.saude_prazo === 'em_risco' || x.saude_prazo === 'atrasada');
    const evidencias = tarefas
        .flatMap((x) => (x.etapas || []).flatMap((e) => (e.evidencias || []).map((ev) => ({ ...ev, tarefa_titulo: x.titulo, etapa_descricao: e.descricao }))))
        .sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em))
        .slice(0, 6);
    const progressoSetor = (s) => media(tarefas.filter((x) => x.setor_id === s.id || (s.area_id && x.area_id === s.area_id)));

    const frase = (
        <>
            <FrasePrincipal>
                {progresso}% <Box component="span" sx={{ fontSize: { xs: '1.5rem', md: '2rem' } }}>da produção concluída</Box>
            </FrasePrincipal>
            <Box component="p" sx={{ m: 0, mt: 1.5, color: t.apagado, ...tabular }}>
                {kpis.tarefas_concluidas || 0} de {kpis.total_tarefas || 0} tarefas concluídas
                {(kpis.tarefas_atrasadas || 0) > 0 && <> · <Box component="span" sx={{ color: t.negado, fontWeight: 600 }}>{kpis.tarefas_atrasadas} atrasadas</Box></>}
                {(kpis.tarefas_em_risco || 0) > 0 && <> · <Box component="span" sx={{ color: t.saida, fontWeight: 600 }}>{kpis.tarefas_em_risco} em risco</Box></>}
            </Box>
        </>
    );

    // "Gráfico" do modelo A: andamento de cada frente de trabalho
    const andamento = (
        <Box>
            <Box component="h2" sx={{ m: 0, mb: 1.5, fontSize: '0.9375rem', fontWeight: 600 }}>Andamento por frente</Box>
            {areas.length === 0 ? (
                <Box sx={{ color: t.apagado }}>Nenhuma área configurada para este evento.</Box>
            ) : (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, columnGap: 4 }}>
                    {areas.map((a) => {
                        const daArea = tarefas.filter((x) => x.area_id === a.id);
                        const pct = media(daArea);
                        return (
                            <Box key={a.id}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.75, ...tabular }}>
                                    <Box component="span" sx={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 1 }}>
                                        <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', background: a.cor || t.primaria }} />
                                        {a.nome}
                                    </Box>
                                    <Box component="span" sx={{ color: t.apagado }}>{pct}% · {daArea.length} {daArea.length === 1 ? 'tarefa' : 'tarefas'}</Box>
                                </Box>
                                <BarraAndamento pct={pct} rotulo={`Andamento de ${a.nome}`} />
                            </Box>
                        );
                    })}
                </Box>
            )}
        </Box>
    );

    const precisaDeVoce = (
        <Cartao titulo="Precisa de você">
            {criticas.length === 0 && !(kpis.materiais_divergentes > 0) && !(kpis.propostas_pendentes > 0) ? (
                <Box sx={{ color: t.apagado }}>Nenhuma tarefa em risco e nada pendente na planta ou nos materiais.</Box>
            ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {criticas.slice(0, 5).map((x) => {
                        const saude = ROTULO_SAUDE_PRAZO[x.saude_prazo] || ROTULO_SAUDE_PRAZO.no_prazo;
                        return (
                            <AlertItem key={x.id} gravidade={x.saude_prazo === 'atrasada' ? 'negado' : 'pendente'}
                                titulo={x.titulo}
                                detalhe={[obterNomeArea(areas, x.area_id), `${x.percentual_concluido || 0}% concluído`, `${x.percentual_prazo_consumido || 0}% do prazo usado`, x.eh_caminho_critico ? 'caminho crítico' : null, saude.texto].filter(Boolean).join(' · ')}
                                acao={{ rotulo: 'Ver tarefa', onClick: () => aoTrocarAba(1) }} />
                        );
                    })}
                    {kpis.propostas_pendentes > 0 && (
                        <AlertItem gravidade="pendente" titulo={`${kpis.propostas_pendentes} ${kpis.propostas_pendentes === 1 ? 'proposta' : 'propostas'} na planta`}
                            detalhe="Aguardando aprovação" acao={{ rotulo: 'Abrir planta', onClick: () => aoTrocarAba(2) }} />
                    )}
                    {kpis.materiais_divergentes > 0 && (
                        <AlertItem gravidade="pendente" titulo={`${kpis.materiais_divergentes} ${kpis.materiais_divergentes === 1 ? 'divergência' : 'divergências'} de materiais`}
                            detalhe={`${kpis.itens_nao_reconhecidos || 0} item(ns) sem cadastro`} acao={{ rotulo: 'Ver materiais', onClick: () => aoTrocarAba(4) }} />
                    )}
                </Box>
            )}
        </Cartao>
    );

    const numeros = (
        <Cartao titulo="Hoje na produção">
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 3 }}>
                <Contador valor={kpis.presentes_agora || 0} rotulo={`Equipe presente${kpis.dobras_detectadas ? ` · ${kpis.dobras_detectadas} dobra(s)` : ''}`} cor={t.entrada} />
                <Contador valor={kpis.propostas_pendentes || 0} rotulo="Propostas na planta" />
                <Contador valor={kpis.materiais_divergentes || 0} rotulo="Divergências de materiais" cor={kpis.materiais_divergentes ? t.saida : undefined} />
                {!resumo?.orcamentos_restrito && (
                    <Contador valor={formatarMoedaCentavos(kpis.orcamento_realizado_centavos)} rotulo={`Orçamento realizado · previsto ${formatarMoedaCentavos(kpis.orcamento_previsto_centavos)}`} />
                )}
            </Box>
        </Cartao>
    );

    const planta = (
        <Cartao titulo="Planta" acoes={<Button onClick={() => aoTrocarAba(2)}>Abrir plantas</Button>}>
            <Box sx={{ color: t.apagado, fontSize: '0.875rem', mb: 1.5 }}>
                {versaoOficial ? `Versão oficial ${versaoOficial.numero_versao}. Cada setor colorido pelo avanço.` : 'Ainda não há planta oficial.'}
            </Box>
            <Box sx={{ borderRadius: raio.controle, border: `1px solid ${t.regra}`, background: t.afundado, p: 1 }}>
                <svg viewBox="0 0 840 480" role="img" aria-label="Setores da planta" style={{ width: '100%', height: 'auto', maxHeight: 320, display: 'block' }}>
                    {setores.map((s) => {
                        const pts = (s.poligono_coordenadas || []).map((p) => `${p.x},${p.y}`).join(' ');
                        const pct = progressoSetor(s);
                        return (
                            <g key={s.id}>
                                <polygon points={pts} fill={s.cor_hex || t.primaria} fillOpacity={0.14 + (pct / 100) * 0.3} stroke={s.cor_hex || t.primaria} strokeWidth="2" />
                                {s.poligono_coordenadas?.[0] && (
                                    <text x={s.poligono_coordenadas[0].x + 10} y={s.poligono_coordenadas[0].y + 34} fill={t.tinta} fontSize="26" fontWeight="600">
                                        {s.nome} ({pct}%)
                                    </text>
                                )}
                            </g>
                        );
                    })}
                    {(versaoOficial?.elementos_json || []).map((el) => (
                        <rect key={el.id} x={el.x} y={el.y} width={el.largura} height={el.altura} rx="4" fill={t.superficie} stroke={el.cor || t.bordaCampo} strokeWidth="1.5" />
                    ))}
                </svg>
            </Box>
        </Cartao>
    );

    const feed = (
        <Cartao titulo="Últimos registros de campo">
            {evidencias.length === 0 ? (
                <Box sx={{ color: t.apagado }}>Nenhum registro enviado pelas equipes ainda.</Box>
            ) : (
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {evidencias.map((ev) => (
                        <Box key={ev.id} component="li" sx={{ display: 'flex', gap: 1.5, py: 1.25, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 } }}>
                            {ev.tipo === 'foto' && ev.url_arquivo
                                ? <Box component="img" src={ev.url_arquivo} alt="" sx={{ width: 48, height: 48, borderRadius: raio.controle, objectFit: 'cover', flexShrink: 0 }} />
                                : <Box aria-hidden sx={{ width: 48, height: 48, borderRadius: raio.controle, background: t.afundado, flexShrink: 0 }} />}
                            <Box sx={{ minWidth: 0 }}>
                                <Box sx={{ fontWeight: 600 }}>{ev.tarefa_titulo}</Box>
                                <Box sx={{ fontSize: '0.875rem' }}>{ev.texto_comentario || ev.transcricao_audio || `Registro (${ev.tipo}) na etapa: ${ev.etapa_descricao}`}</Box>
                                <Box sx={{ fontSize: '0.8125rem', color: t.apagado, ...tabular }}>{ev.autor_nome || 'Equipe'} · {formatarDataHoraCurta(ev.criado_em)}</Box>
                            </Box>
                        </Box>
                    ))}
                </Box>
            )}
        </Cartao>
    );

    return (
        <ModeloVisao
            faixa={<EventBand nome={resumo?.evento?.nome || nomeEvento || 'Evento'} data={hojeExtenso()} altura={150} />}
            frase={frase}
            grafico={andamento}
            colunaEsquerda={<>{precisaDeVoce}{numeros}</>}
            colunaDireita={<>{planta}{feed}</>}
        />
    );
};

export default VisaoProducaoNzt;
