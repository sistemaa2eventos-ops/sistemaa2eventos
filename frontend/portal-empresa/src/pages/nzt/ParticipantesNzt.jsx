import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, CircularProgress, Menu, MenuItem } from '@mui/material';
import { useSearchParams } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import api, { baixarArquivo, dadosDe, erroDe } from '../../services/api';
import ParticipanteDialog from '../../components/ParticipanteDialog';
import IncluirParticipanteDialog from '../../components/IncluirParticipanteDialog';
import ImportarPlanilhaDialog from '../../components/ImportarPlanilhaDialog';
import { Button, DataTable, Field, FilterChips, ModeloListaComFicha, SidePanel } from '../../components/nzt';
import { t, tabular } from '../../components/nzt/base';
import { METRICAS, SITUACAO_OBRIGATORIO, hora, motivosAcao, prontidao, situacaoMovimento } from '../../util';

/**
 * Participantes do portal da empresa no visual NZT (guia, modelo B): busca e filtros, tabela e ficha lateral
 * da pessoa selecionada. A ficha completa (dados, documentos, pedidos) continua sendo a janela de hoje
 * (ParticipanteDialog); inclusão e planilha usam as mesmas janelas e rotas.
 */

const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const iniciais = (nome) => {
    const partes = String(nome || '').trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return '?';
    return (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase();
};

const LIBERACAO = {
    liberado: { rotulo: 'Liberado', cor: t.entrada },
    analise: { rotulo: 'Em análise', cor: t.saida },
    acao: { rotulo: 'Precisa de ação', cor: t.negado }
};

// Cor do movimento de hoje pelo significado do guia (entrada verde, saída laranja, negado vermelho)
const corMovimento = (p) => (p.expulso || p.bloqueado ? t.negado : p.dentro ? t.entrada : p.checkouts_hoje > 0 ? t.saida : t.apagado);

const corDocumento = (situacao) => (situacao === 'ok' ? t.entrada : ['em_analise', 'reenvio_solicitado'].includes(situacao) ? t.saida : t.negado);

const Avatar = ({ p, tamanho = 36 }) => {
    const [erroFoto, setErroFoto] = useState(false);
    const temFoto = Boolean(p.foto_url && !erroFoto);
    return (
        <Box sx={{ width: tamanho, height: tamanho, borderRadius: '50%', overflow: 'hidden', flexShrink: 0, display: 'grid', placeItems: 'center', background: t.afundado, color: t.tinta, fontWeight: 600, fontSize: '0.8125rem' }}>
            {temFoto
                ? <Box component="img" src={p.foto_url} alt="" onError={() => setErroFoto(true)} sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                : <span aria-hidden>{iniciais(p.nome_completo)}</span>}
        </Box>
    );
};

const Linha = ({ rotulo, valor }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, ...tabular }}>
        <Box component="span" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="span" sx={{ fontWeight: 600, textAlign: 'right' }}>{valor}</Box>
    </Box>
);

const ParticipantesNzt = () => {
    const { enqueueSnackbar } = useSnackbar();
    const [params, setParams] = useSearchParams();
    const filtro = METRICAS.some(m => m.key === params.get('filtro')) ? params.get('filtro') : 'todos';
    const [lista, setLista] = useState(null);
    const [busca, setBusca] = useState('');
    const [selecionadoId, setSelecionadoId] = useState(null);
    const [abertoId, setAbertoId] = useState(null);
    const [incluir, setIncluir] = useState(false);
    const [importar, setImportar] = useState(false);
    const [menuPlanilha, setMenuPlanilha] = useState(null);

    const carregar = useCallback(async () => {
        try {
            setLista(dadosDe(await api.get('/resumo'))?.participantes || []);
        } catch (err) {
            enqueueSnackbar(erroDe(err, 'Erro ao carregar a equipe.'), { variant: 'error' });
            setLista([]);
        }
    }, [enqueueSnackbar]);

    useEffect(() => { carregar(); }, [carregar]);

    // Link da visão geral (?pessoa=<id>): abre direto a ficha completa, como hoje
    const pessoaDoLink = params.get('pessoa');
    useEffect(() => {
        if (!pessoaDoLink) return;
        setAbertoId(pessoaDoLink);
        setSelecionadoId(pessoaDoLink);
    }, [pessoaDoLink]);
    const fecharFicha = () => {
        setAbertoId(null);
        if (pessoaDoLink) { const p = new URLSearchParams(params); p.delete('pessoa'); setParams(p, { replace: true }); }
    };

    const metrica = METRICAS.find(m => m.key === filtro);
    const visiveis = useMemo(() => {
        const termo = semAcento(busca.trim());
        return (lista || []).filter(metrica.filtro)
            .filter(p => !termo || semAcento(`${p.nome_completo} ${p.funcao || ''} ${p.numero_pulseira || ''}`).includes(termo));
    }, [lista, metrica, busca]);

    const selecionado = (lista || []).find(p => p.id === selecionadoId) || null;
    const escolherFiltro = (key) => setParams(key === 'todos' ? {} : { filtro: key });
    const baixar = async (url, nome) => {
        setMenuPlanilha(null);
        try { await baixarArquivo(url, nome); } catch (err) { enqueueSnackbar(err.message, { variant: 'error' }); }
    };

    const colunas = [
        {
            campo: 'nome_completo', titulo: 'Participante',
            render: (p) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 200 }}>
                    <Avatar p={p} />
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ fontWeight: 600 }}>{p.nome_completo}</Box>
                        <Box sx={{ fontSize: '0.875rem', color: t.apagado }}>{p.funcao || 'Sem função'}</Box>
                    </Box>
                </Box>
            )
        },
        {
            campo: 'liberacao', titulo: 'Liberação',
            render: (p) => {
                const l = LIBERACAO[prontidao(p)];
                return (
                    <Box sx={{ minWidth: 170, maxWidth: 300 }}>
                        <Box sx={{ color: l.cor, fontWeight: 600 }}>{l.rotulo}</Box>
                        {prontidao(p) === 'acao' && <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>{motivosAcao(p).join(' · ')}</Box>}
                    </Box>
                );
            }
        },
        {
            campo: 'hoje', titulo: 'Hoje',
            render: (p) => (
                <Box sx={{ whiteSpace: 'nowrap' }}>
                    <Box component="span" sx={{ color: corMovimento(p), fontWeight: 600 }}>{situacaoMovimento(p).rotulo}</Box>
                    {(p.checkin_em || p.checkout_em) && (
                        <Box sx={{ fontSize: '0.8125rem', color: t.apagado, ...tabular }}>
                            Entrada {hora(p.checkin_em)}{p.checkout_em ? ` · Saída ${hora(p.checkout_em)}` : ''}
                        </Box>
                    )}
                </Box>
            )
        },
        { campo: 'numero_pulseira', titulo: 'Pulseira', numerico: true, render: (p) => p.numero_pulseira || '—' }
    ];

    const opcoesFiltro = METRICAS.map(m => ({ valor: m.key, rotulo: m.rotulo, contagem: (lista || []).filter(m.filtro).length }));

    const ficha = selecionado && (() => {
        const l = LIBERACAO[prontidao(selecionado)];
        const mov = situacaoMovimento(selecionado);
        const obrigatorios = selecionado.obrigatorios || [];
        return (
            <SidePanel
                aberto
                titulo={selecionado.nome_completo}
                subtitulo={selecionado.funcao || 'Sem função'}
                avatar={<Avatar p={selecionado} tamanho={48} />}
                onFechar={() => setSelecionadoId(null)}
                secoes={[
                    {
                        titulo: 'Liberação',
                        conteudo: (
                            <>
                                <Box sx={{ color: l.cor, fontWeight: 600 }}>{l.rotulo}</Box>
                                {prontidao(selecionado) === 'analise' && <Box sx={{ color: t.apagado, mt: 0.5 }}>Aguardando a organização conferir.</Box>}
                                {prontidao(selecionado) === 'acao' && (
                                    <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
                                        {motivosAcao(selecionado).map(m => <li key={m}>{m}</li>)}
                                    </Box>
                                )}
                            </>
                        )
                    },
                    {
                        titulo: 'Hoje',
                        conteudo: (
                            <>
                                <Linha rotulo="Situação" valor={<Box component="span" sx={{ color: corMovimento(selecionado) }}>{mov.rotulo}</Box>} />
                                <Linha rotulo="Entrada" valor={hora(selecionado.checkin_em)} />
                                <Linha rotulo="Saída" valor={hora(selecionado.checkout_em)} />
                                <Linha rotulo="Pulseira" valor={selecionado.numero_pulseira || '—'} />
                                <Linha rotulo="Foto do rosto" valor={selecionado.tem_foto ? 'Enviada' : 'Não enviada'} />
                            </>
                        )
                    },
                    ...(obrigatorios.length ? [{
                        titulo: 'Documentos',
                        conteudo: obrigatorios.map(o => {
                            const s = SITUACAO_OBRIGATORIO[o.situacao] || SITUACAO_OBRIGATORIO.falta_anexar;
                            return <Linha key={o.id || o.nome} rotulo={o.nome} valor={<Box component="span" sx={{ color: corDocumento(o.situacao) }}>{s.rotulo}</Box>} />;
                        })
                    }] : [])
                ]}
                acoes={<Button variante="principal" onClick={() => setAbertoId(selecionado.id)}>Abrir ficha completa</Button>}
            />
        );
    })();

    const total = lista?.length || 0;

    return (
        <>
            <ModeloListaComFicha
                titulo="Participantes"
                contexto={lista === null ? 'Carregando a equipe…' : `${total} ${total === 1 ? 'pessoa' : 'pessoas'} da sua equipe. Selecione uma pessoa para ver a situação; a ficha completa tem dados, documentos e pedidos.`}
                acoes={
                    <>
                        <Button aria-haspopup="menu" onClick={(e) => setMenuPlanilha(e.currentTarget)}>Planilha</Button>
                        <Button variante="principal" onClick={() => setIncluir(true)}>Incluir participante</Button>
                    </>
                }
                filtros={
                    <>
                        <Field aria-label="Buscar participante" placeholder="Buscar por nome, função ou pulseira" value={busca}
                            onChange={(e) => setBusca(e.target.value)} sx={{ width: { xs: '100%', md: 340 } }} />
                        <Box sx={{ width: '100%', overflowX: { xs: 'auto', md: 'visible' }, pb: { xs: 0.5, md: 0 } }}>
                            <FilterChips rotulo="Filtrar participantes" opcoes={opcoesFiltro} valor={filtro} onChange={escolherFiltro}
                                sx={{ flexWrap: { xs: 'nowrap', md: 'wrap' }, '& > *': { flexShrink: 0 } }} />
                        </Box>
                    </>
                }
                tabela={
                    lista === null
                        ? <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}><CircularProgress /></Box>
                        : (
                            <DataTable
                                rotulo="Participantes da empresa"
                                colunas={colunas}
                                linhas={visiveis}
                                selecionada={selecionadoId}
                                onSelecionar={(p) => setSelecionadoId(p.id)}
                                vazio={<Box sx={{ color: t.apagado }}>{total === 0 ? 'Nenhum participante ainda. Inclua pelo botão acima, pela planilha ou envie o link de cadastro.' : 'Ninguém nesta situação.'}</Box>}
                            />
                        )
                }
                ficha={ficha}
            />

            <Menu anchorEl={menuPlanilha} open={!!menuPlanilha} onClose={() => setMenuPlanilha(null)}>
                <MenuItem sx={{ minHeight: 44 }} onClick={() => baixar('/planilha/modelo', 'Modelo_participantes.xlsx')}>Baixar modelo em branco</MenuItem>
                <MenuItem sx={{ minHeight: 44 }} onClick={() => { setMenuPlanilha(null); setImportar(true); }}>Importar planilha preenchida</MenuItem>
                <MenuItem sx={{ minHeight: 44 }} onClick={() => baixar('/planilha/exportar', 'Participantes.xlsx')}>Exportar a equipe</MenuItem>
            </Menu>

            <ParticipanteDialog pessoaId={abertoId} onClose={fecharFicha} onAlterado={carregar} />
            <IncluirParticipanteDialog open={incluir} onClose={() => setIncluir(false)} onIncluido={carregar} />
            <ImportarPlanilhaDialog open={importar} onClose={() => setImportar(false)} onImportado={carregar} />
        </>
    );
};

export default ParticipantesNzt;
