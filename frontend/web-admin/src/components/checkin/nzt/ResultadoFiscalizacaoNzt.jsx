import React from 'react';
import { Box } from '@mui/material';
import { ResultBand, Button, EmptyState } from '../../nzt';
import { t, fonte, raio } from '../../nzt/base';
import { resultado as coresResultado } from '../../../styles/tokens';
import PessoaFoto from '../../common/PessoaFoto';

/**
 * Cartão de decisão da fiscalização no visual NZT (modelo C): faixa "Acesso liberado" / "Acesso negado"
 * + área do posto, e a ficha do dia (credencial, presença, pulseira, movimentos e áreas). Mesmos dados
 * que a tela de hoje recebe de POST /access/fiscalizar.
 */

const Item = ({ rotulo, valor, detalhe, tom }) => (
    <Box sx={{ minWidth: 0 }}>
        <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>{rotulo}</Box>
        <Box sx={{ fontWeight: 600, color: tom || t.tinta, mt: 0.25 }}>{valor}</Box>
        {detalhe && <Box sx={{ fontSize: '0.8125rem', color: t.apagado, mt: 0.25 }}>{detalhe}</Box>}
    </Box>
);

const Aviso = ({ cor, titulo, children }) => (
    <Box role="note" sx={{ p: 1.5, pl: 2, borderRadius: raio.alerta, border: `1px solid ${t.regra}`, borderLeft: `4px solid ${cor}`, background: t.superficie }}>
        <Box sx={{ fontWeight: 600, color: t.tinta }}>{titulo}</Box>
        <Box sx={{ fontSize: '0.9375rem', color: t.tinta, mt: 0.5 }}>{children}</Box>
    </Box>
);

const ResultadoFiscalizacaoNzt = ({ resultado, hora, areaPosto, areaPostoId, formatarHora, formatarDataHora, onAbrirFicha }) => {
    if (!resultado) {
        return (
            <Box sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, p: 3 }}>
                <EmptyState frase="Posto pronto. Bipe a pulseira, use a câmera ou busque pelo nome para conferir o acesso." />
            </Box>
        );
    }
    const p = resultado.pessoa;
    const liberado = Boolean(resultado.autorizado);
    const ainda = Boolean(p?.pulseira_anterior?.ainda_dentro);
    const presenca = p && (p.dentro_do_evento
        ? { valor: 'Dentro do evento', tom: t.entrada }
        : ainda ? { valor: 'Ainda dentro, com pulseira de outro dia', tom: t.negado }
            : { valor: p.ultimo_evento_hoje === 'checkout' ? 'Fora do evento' : 'Sem check-in hoje', tom: t.saida });

    return (
        <Box component="section" aria-label="Resultado da fiscalização" sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, overflow: 'hidden' }}>
            <ResultBand tipo={liberado ? 'entrada' : 'negado'} texto={liberado ? 'Acesso liberado' : 'Acesso negado'} hora={hora} />
            <Box sx={{ px: 3, py: 1.25, borderBottom: `1px solid ${t.regra}`, color: t.tinta, fontSize: '0.9375rem' }}>
                Posto: <strong>{areaPosto || 'todas as áreas (portaria geral)'}</strong>
                {!liberado && resultado.mensagem && <Box component="span" sx={{ display: 'block', mt: 0.5, fontSize: '1.0625rem', fontWeight: 500 }}>{resultado.mensagem}</Box>}
            </Box>

            {p && (
                <Box sx={{ p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                    <Box sx={{ display: 'flex', gap: { xs: 2, md: 3 }, alignItems: 'flex-start' }}>
                        <PessoaFoto src={p.foto_url} pessoaId={p.id} nome={p.nome_completo} width={120} borderRadius={raio.controle} borderWidth="0px" accentColor={t.regra} />
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Box component="h2" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 700, fontSize: { xs: '1.75rem', md: '2.25rem' }, lineHeight: 1.05, color: t.tinta, overflowWrap: 'anywhere' }}>{p.nome_completo}</Box>
                            <Box sx={{ mt: 0.5, color: t.apagado }}>{[p.funcao || 'Participante', p.empresas?.nome || p.empresa_nome || 'Pessoa física'].join(', ')}</Box>
                            <Box sx={{ mt: 2 }}>
                                <Button variante="secundario" onClick={() => onAbrirFicha(p)}>Abrir ficha</Button>
                            </Box>
                        </Box>
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2, pt: 2, borderTop: `1px solid ${t.divisoria}` }}>
                        <Item rotulo="Credencial" valor={p.credenciado ? 'Credenciado' : 'Não credenciado'} tom={p.credenciado ? t.entrada : t.negado}
                            detalhe={!p.credenciado ? p.motivo_nao_credenciado : null} />
                        <Item rotulo="Presença de hoje" valor={presenca.valor} tom={presenca.tom}
                            detalhe={p.entrada_hoje ? `Entrou em ${formatarDataHora(p.entrada_hoje.horario) || '—'}, ${p.entrada_hoje.forma}${p.entrada_hoje.usuario_nome ? ` por ${p.entrada_hoje.usuario_nome}` : ''}` : null} />
                        <Item rotulo="Pulseira em uso hoje"
                            valor={p.pulseira ? `#${p.pulseira.numero}${p.pulseira.tipo_nome ? `, ${p.pulseira.tipo_nome}` : ''}` : 'Nenhuma pulseira em uso hoje'}
                            tom={p.pulseira ? t.tinta : t.saida}
                            detalhe={p.pulseira ? `Colocada em ${formatarDataHora(p.pulseira.colocada_em) || '—'}${p.pulseira.forma ? `, ${p.pulseira.forma}` : ''}${p.pulseira.usuario_nome ? ` por ${p.pulseira.usuario_nome}` : ''}` : null} />
                    </Box>

                    {p.pulseira_anterior && (
                        <Aviso cor={ainda ? t.negado : t.saida} titulo={`Pulseira de outro dia não devolvida: #${p.pulseira_anterior.numero}${p.pulseira_anterior.tipo_nome ? `, ${p.pulseira_anterior.tipo_nome}` : ''}`}>
                            Check-in em {formatarDataHora(p.pulseira_anterior.colocada_em) || '—'}
                            {p.pulseira_anterior.forma ? `, ${p.pulseira_anterior.forma}` : ''}
                            {p.pulseira_anterior.usuario_nome ? ` por ${p.pulseira_anterior.usuario_nome}` : ''}.{' '}
                            {ainda
                                ? 'Ainda está no evento com esta pulseira. Encaminhe ao credenciamento para trocar a pulseira e fazer check-in de novo.'
                                : `Saiu em ${formatarDataHora(p.pulseira_anterior.saiu_em) || '—'} (fim de turno). A pulseira ainda não foi devolvida.`}
                        </Aviso>
                    )}

                    <Box>
                        <Box component="h3" sx={{ m: 0, mb: 1, fontSize: '0.9375rem', fontWeight: 600, color: t.tinta }}>Movimentos de hoje</Box>
                        {(p.historico_hoje || []).length > 0 ? (
                            <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                                {p.historico_hoje.map((h, i) => {
                                    const entrada = h.tipo === 'checkin';
                                    return (
                                        <Box key={i} component="li" sx={{ display: 'flex', gap: 1.5, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, fontSize: '0.9375rem' }}>
                                            <Box component="time" sx={{ fontWeight: 600, minWidth: 64, fontVariantNumeric: 'tabular-nums' }}>{formatarHora(h.horario)}</Box>
                                            <Box sx={{ color: entrada ? t.entrada : t.saida, fontWeight: 600, minWidth: 56 }}>{entrada ? 'Entrada' : 'Saída'}</Box>
                                            <Box sx={{ color: t.apagado, minWidth: 0 }}>
                                                {[h.area_nome || 'Geral', h.numero_pulseira ? `pulseira ${h.numero_pulseira}` : 'sem pulseira', h.forma, h.usuario_nome ? `por ${h.usuario_nome}` : null].filter(Boolean).join(', ')}
                                            </Box>
                                        </Box>
                                    );
                                })}
                            </Box>
                        ) : <Box sx={{ color: t.apagado }}>Nenhuma entrada ou saída hoje.</Box>}
                    </Box>

                    <Box>
                        <Box component="h3" sx={{ m: 0, mb: 1, fontSize: '0.9375rem', fontWeight: 600, color: t.tinta }}>Áreas que pode acessar</Box>
                        {(p.areas_autorizadas || []).length > 0 ? (
                            <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                                {p.areas_autorizadas.map((ar) => {
                                    const posto = ar.id === areaPostoId;
                                    return (
                                        <Box key={ar.id} component="li" sx={{ px: 1.5, py: 0.5, borderRadius: raio.chip, fontSize: '0.875rem', border: `1px solid ${posto ? t.entrada : t.regra}`, background: posto ? (coresResultado?.entrada?.fundo || t.entrada) : 'transparent', color: posto ? (coresResultado?.entrada?.texto || '#FFFFFF') : t.tinta, fontWeight: posto ? 600 : 400 }}>
                                            {posto ? `${ar.nome_area} (este posto)` : ar.nome_area}
                                        </Box>
                                    );
                                })}
                            </Box>
                        ) : <Box sx={{ color: t.apagado }}>Nenhuma área cadastrada para esta pessoa.</Box>}
                    </Box>
                </Box>
            )}
        </Box>
    );
};

export default ResultadoFiscalizacaoNzt;
