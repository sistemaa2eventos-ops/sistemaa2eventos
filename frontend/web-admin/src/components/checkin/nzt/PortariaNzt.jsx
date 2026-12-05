import React, { useEffect, useMemo, useState } from 'react';
import { Box, ButtonBase, Checkbox, FormControlLabel } from '@mui/material';
import { PageHeader, Button, ResultBand, EmptyState } from '../../nzt';
import { t, fonte, raio, foco, tabular } from '../../nzt/base';
import { resultado as coresResultado } from '../../../styles/tokens';
import PessoaFoto from '../../common/PessoaFoto';
import EstacaoFacialSelector from '../../common/EstacaoFacialSelector';
import AreaSelector from '../../common/AreaSelector';
import { abrirJanelaRegistros } from '../../credenciamento/CabecalhoOperacao';
import { formatLocalTime, formatLocalDateTime, getHojeLocal, getSyncedNow } from '../../../utils/dateUtils';

/**
 * Peças do modelo C (Operação) do guia para Check-in, Check-out e Fiscalização.
 * Só apresentação: leitura, ficha de conferência, registro e avisos continuam nos hooks e janelas de hoje.
 */

const FORMA = { facial: 'facial', face: 'facial', pulseira: 'pulseira', manual: 'manual', qrcode: 'QR', barcode: 'código', leitor: 'leitor' };

/** Campos de um registro de acesso (formatos do socket e da API) */
export const dadosDoRegistro = (log = {}) => {
    const p = log.pessoas || {};
    const pulseira = p.numero_pulseira || log.numero_pulseira || log.extra?.numero_pulseira || null;
    const quando = formatLocalDateTime(log.created_at) || '';
    const [d, m, a] = String(quando).slice(0, 10).split('/');
    return {
        pessoaId: p.id || log.pessoa_id || null,
        nome: p.nome_completo || p.nome || log.pessoa_nome || 'Participante',
        empresa: p.empresas?.nome || log.empresa_nome || null,
        funcao: p.funcao || log.funcao || null,
        foto: p.foto_url || log.foto_capturada || log.foto_url || null,
        fotoDoCadastro: Boolean(p.foto_url),
        pulseira,
        area: log.area_nome || log.areas?.nome_area || null,
        forma: FORMA[String(log.metodo || '').toLowerCase()] || log.metodo || null,
        hora: formatLocalTime(log.created_at) || '',
        dia: a && m && d ? `${a}-${m}-${d}` : null
    };
};

/** Cabeçalho da operação: título, onde e quem opera, e as ações da baia (secundárias, a de tela cheia por último) */
export const CabecalhoPortaria = ({
    titulo, contexto, cor,
    imprimirAtivo, onToggleImprimir,
    estacao, areas, areaId, onAreaChange,
    modoQuiosque, onToggleQuiosque, acoesExtras
}) => (
    <PageHeader
        titulo={titulo}
        contexto={contexto}
        sx={{ mb: 0 }}
        acoes={(
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                {onToggleImprimir && (
                    <FormControlLabel
                        sx={{ m: 0, minHeight: 44, px: 1.25, border: `1px solid ${t.bordaBotao}`, borderRadius: raio.controle, background: t.superficie, '& .MuiFormControlLabel-label': { fontSize: '0.9375rem', color: t.tinta } }}
                        control={<Checkbox size="small" checked={!!imprimirAtivo} onChange={(e) => onToggleImprimir(e.target.checked)} sx={{ p: 0.5, mr: 0.5, color: t.bordaCampo, '&.Mui-checked': { color: t.primaria } }} />}
                        label="Imprimir etiqueta"
                    />
                )}
                {estacao && !modoQuiosque && <EstacaoFacialSelector compacto {...estacao} />}
                {areas && <AreaSelector compacto areas={areas} value={areaId} onChange={onAreaChange} accentColor={cor} />}
                {acoesExtras}
                {onToggleQuiosque && (
                    <Button variante="secundario" onClick={onToggleQuiosque}>
                        {modoQuiosque ? 'Sair da tela cheia' : 'Modo catraca, tela cheia'}
                    </Button>
                )}
            </Box>
        )}
    />
);

const Linha = ({ rotulo, children }) => (
    <>
        <Box component="dt" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="dd" sx={{ m: 0, color: t.tinta, fontWeight: 500, minWidth: 0, overflowWrap: 'anywhere' }}>{children}</Box>
    </>
);

/**
 * Cartão de resultado. Durante o aviso (3 s) a faixa fica na cor do resultado; depois mostra o último
 * registro com cabeçalho neutro, para não parecer uma liberação nova.
 */
/** Hora em que o aviso apareceu (fica parada enquanto o aviso dura) */
export const useHoraDoAviso = (status) => {
    const [hora, setHora] = useState(null);
    useEffect(() => { setHora(status ? formatLocalTime(getSyncedNow()) : null); }, [status]);
    return hora ? `às ${hora}` : null;
};

export const ResultadoPortaria = ({
    status, mensagem, tipoSucesso = 'entrada', textoSucesso, textoNegado,
    ultimo, rotuloUltimo = 'Última entrada', onAbrirFicha, vazio
}) => {
    const hora = useHoraDoAviso(status);
    const r = ultimo ? dadosDoRegistro(ultimo) : null;
    const emAviso = Boolean(status);
    const negado = status && status !== 'sucesso';

    if (!emAviso && !r) {
        return (
            <Box sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, p: 3 }}>
                {vazio || <EmptyState frase="Nenhum registro ainda. O resultado de cada leitura aparece aqui." />}
            </Box>
        );
    }

    return (
        <Box component="section" aria-label="Resultado da leitura" sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, overflow: 'hidden' }}>
            {emAviso ? (
                <ResultBand tipo={negado ? 'negado' : tipoSucesso} texto={negado ? textoNegado : textoSucesso} hora={hora} />
            ) : (
                <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, px: 3, py: 1.5, background: t.afundado, borderBottom: `1px solid ${t.regra}` }}>
                    <Box component="span" sx={{ fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.5rem', color: t.tinta }}>{rotuloUltimo}</Box>
                    <Box component="span" sx={{ fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.25rem', color: t.apagado, ...tabular }}>{r?.hora && `às ${r.hora}`}</Box>
                </Box>
            )}

            {/* Durante o aviso, só a mensagem do próprio registro: a lista pode ainda não ter chegado pelo socket */}
            {emAviso ? (
                (negado || semPrefixo(mensagem)) && (
                    <Box sx={{ p: 3, fontSize: { xs: '1.125rem', md: '1.375rem' }, fontWeight: 500, lineHeight: 1.45, color: t.tinta }}>
                        {negado ? (mensagem || 'Leitura não autorizada.') : semPrefixo(mensagem)}
                    </Box>
                )
            ) : r && (
                <Box sx={{ p: { xs: 2, md: 3 }, display: 'flex', gap: { xs: 2, md: 3 }, alignItems: 'flex-start', flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
                    <PessoaFoto src={r.foto} pessoaId={r.fotoDoCadastro ? r.pessoaId : undefined} nome={r.nome} width={136} borderRadius={raio.controle} borderWidth="0px" accentColor={t.regra} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Box component="h2" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 700, fontSize: { xs: '1.75rem', md: '2.25rem' }, lineHeight: 1.05, color: t.tinta, overflowWrap: 'anywhere' }}>{r.nome}</Box>
                        <Box sx={{ mt: 0.5, color: t.apagado }}>{[r.funcao, r.empresa].filter(Boolean).join(', ') || 'Empresa não informada'}</Box>
                        <Box component="dl" sx={{ m: 0, mt: 2, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 3, rowGap: 0.75, fontSize: '0.9375rem' }}>
                            <Linha rotulo="Pulseira">{r.pulseira ? `#${r.pulseira}` : 'Sem pulseira'}</Linha>
                            {r.area && <Linha rotulo="Área">{r.area}</Linha>}
                            {r.forma && <Linha rotulo="Forma">{r.forma}</Linha>}
                        </Box>
                        {onAbrirFicha && (
                            <Box sx={{ mt: 2.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                <Button variante="secundario" onClick={() => onAbrirFicha(ultimo)}>Abrir ficha</Button>
                            </Box>
                        )}
                    </Box>
                </Box>
            )}
        </Box>
    );
};

/** Lista cronológica à direita (Hoje / Ontem), com filtro e "abrir em janela" */
export const ListaPassagens = ({ logs = [], titulo, onSelect, tipoJanela, vazio = 'Nenhum registro ainda.' }) => {
    const [filtro, setFiltro] = useState('');
    const hoje = getHojeLocal();
    const itens = useMemo(() => {
        const termo = filtro.trim().toLowerCase();
        return logs.map((log) => ({ log, ...dadosDoRegistro(log) }))
            .filter((i) => !termo || [i.nome, i.empresa, i.funcao, i.pulseira].filter(Boolean).some((v) => String(v).toLowerCase().includes(termo)));
    }, [logs, filtro]);
    const grupos = [
        { chave: 'hoje', titulo: 'Hoje', itens: itens.filter((i) => !i.dia || i.dia === hoje) },
        { chave: 'antes', titulo: 'Antes de hoje', itens: itens.filter((i) => i.dia && i.dia !== hoje) }
    ].filter((g) => g.itens.length);

    return (
        <Box component="section" aria-label={titulo}
            sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, display: 'flex', flexDirection: 'column', minHeight: 0, maxHeight: { xs: 560, lg: 'calc(100dvh - 160px)' }, position: { lg: 'sticky' }, top: { lg: 16 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 2, pb: 1.5, borderBottom: `1px solid ${t.regra}` }}>
                <Box component="h2" sx={{ m: 0, mr: 'auto', fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.5rem', lineHeight: 1.1, color: t.tinta }}>{titulo}</Box>
                <Box component="input" type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar" aria-label={`Filtrar ${String(titulo).toLowerCase()}`}
                    sx={{ width: 120, minHeight: 36, px: 1.25, borderRadius: raio.controle, border: `1px solid ${t.bordaCampo}`, background: t.superficie, color: t.tinta, font: 'inherit', fontSize: '0.875rem', outline: 'none', '&::placeholder': { color: t.apagado }, ...foco }} />
                {tipoJanela && (
                    <ButtonBase onClick={() => abrirJanelaRegistros(tipoJanela)} aria-label="Abrir os registros numa janela separada" title="Abrir numa janela separada"
                        sx={{ display: { xs: 'none', md: 'inline-flex' }, minHeight: 36, px: 1, borderRadius: raio.controle, border: `1px solid ${t.bordaBotao}`, fontSize: '0.8125rem', color: t.tinta, ...foco }}>
                        Janela
                    </ButtonBase>
                )}
            </Box>
            <Box sx={{ overflowY: 'auto', minHeight: 0, flex: 1 }}>
                {!grupos.length && <Box sx={{ p: 2, color: t.apagado }}>{filtro ? `Nada encontrado para "${filtro}".` : vazio}</Box>}
                {grupos.map((g) => (
                    <Box key={g.chave} component="section" aria-label={g.titulo}>
                        <Box sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: '0.8125rem', fontWeight: 600, color: t.apagado }}>{g.titulo}</Box>
                        <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                            {g.itens.map((i, idx) => (
                                <Box key={i.log.id || idx} component="li" sx={{ borderBottom: `1px solid ${t.divisoria}` }}>
                                    <ButtonBase onClick={() => onSelect?.(i.log)} disabled={!onSelect}
                                        sx={{ width: '100%', minHeight: 52, px: 2, py: 1, gap: 1.5, justifyContent: 'flex-start', textAlign: 'left', color: g.chave === 'antes' ? t.apagado : t.tinta, '&:hover': { background: t.afundado }, ...foco }}>
                                        <Box component="time" sx={{ fontWeight: 600, minWidth: 44, ...tabular }}>{i.hora.slice(0, 5)}</Box>
                                        <Box sx={{ minWidth: 0, flex: 1 }}>
                                            <Box sx={{ fontSize: '0.9375rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.nome}</Box>
                                            <Box sx={{ fontSize: '0.8125rem', color: t.apagado, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i.empresa || i.funcao || i.area || ''}</Box>
                                        </Box>
                                        <Box sx={{ fontSize: '0.8125rem', color: t.apagado, flexShrink: 0, ...tabular }}>{i.pulseira ? `#${i.pulseira}` : (i.forma || '')}</Box>
                                    </ButtonBase>
                                </Box>
                            ))}
                        </Box>
                    </Box>
                ))}
            </Box>
        </Box>
    );
};

/**
 * Aviso em tela inteira (visto de longe na catraca): borda grossa e faixa no topo na cor do resultado.
 * Não captura clique nem foco: o leitor continua digitando no campo da ficha.
 */
/** Tira da mensagem do hook o que a faixa já diz ("ENTRADA LIBERADA: ") */
export const semPrefixo = (mensagem = '') => String(mensagem || '').replace(/^(ENTRADA|SAÍDA|SAIDA|CHECK-IN|CHECK-OUT|CHECKOUT)( LIBERADA| REGISTRADA| CORRIGIDA| REALIZADO| REALIZADA)?:?\s*/i, '').trim();

export const FaixaResultadoTela = ({ status, mensagem, tipoSucesso = 'entrada', textoSucesso, textoNegado }) => {
    const hora = useHoraDoAviso(status);
    if (!status) return null;
    const detalhe = semPrefixo(mensagem);
    const tipo = status === 'sucesso' ? tipoSucesso : 'negado';
    const cor = (coresResultado && coresResultado[tipo]?.fundo) || (tipo === 'entrada' ? t.entrada : tipo === 'saida' ? t.saida : t.negado);
    return (
        <Box aria-hidden="true"
            sx={{ position: 'fixed', inset: 0, zIndex: (theme) => theme.zIndex.modal + 2, pointerEvents: 'none', border: `10px solid ${cor}`, display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ pointerEvents: 'none' }}>
                <ResultBand tipo={tipo} texto={status === 'sucesso' ? textoSucesso : textoNegado} hora={hora} sx={{ py: { xs: 2, md: 3 }, '& > span:first-of-type': { fontSize: { xs: '2.25rem', md: '3.5rem' } } }} />
                {detalhe && (
                    <Box sx={{ background: cor, color: '#FFFFFF', px: 3, pb: 2, mt: -0.5, fontSize: { xs: '1rem', md: '1.25rem' }, fontWeight: 500 }}>{detalhe}</Box>
                )}
            </Box>
        </Box>
    );
};
