import React, { useCallback, useEffect, useState } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import api, { dadosDe, erroDe } from '../../services/api';
import {
    AlertItem, Button, Cartao, Contador, EventBand, FrasePrincipal, ModeloVisao, ProgressBar
} from '../../components/nzt';
import { t, raio, tabular } from '../../components/nzt/base';
import { METRICAS, PRONTIDAO, SITUACAO_OBRIGATORIO, dataBr, dataHora, motivosAcao, prontidao } from '../../util';

/**
 * Visão geral do portal da empresa no visual NZT (guia, modelo A): faixa do evento,
 * "X de Y da sua equipe liberados", o que depende da empresa, movimento de hoje, link de cadastro,
 * dias, documentos da empresa e pedidos. Mesmos dados e mesmas rotas da Visão geral de hoje.
 */

const MOVIMENTO = ['checkin', 'dentro', 'checkout', 'pulseira'];
const MAX_ACOES = 6;
const ORDEM = ['liberado', 'analise', 'acao'];
const FILTRO_DE = { liberado: 'liberados', analise: 'analise', acao: 'acao' };
const COR_PRONTIDAO = { liberado: t.entrada, analise: t.saida, acao: t.negado };

const hojeLocal = () => new Date().toLocaleDateString('sv-SE');
const porExtenso = (iso) => {
    const [a, m, d] = String(iso).split('-').map(Number);
    if (!a) return '';
    return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
};

/** Botão-contador: número grande + rótulo; abre a lista filtrada */
const ContadorBotao = ({ valor, rotulo, cor, onClick }) => (
    <Box component="button" type="button" onClick={onClick}
        sx={{
            textAlign: 'left', font: 'inherit', color: 'inherit', background: 'transparent', border: 0, p: 1, m: -1,
            borderRadius: raio.controle, cursor: 'pointer', '&:hover': { background: t.afundado },
            '&:focus-visible': { outline: `2px solid ${t.foco}`, outlineOffset: '2px' }
        }}>
        <Contador valor={valor} rotulo={rotulo} cor={cor} />
    </Box>
);

/** Barra empilhada da prontidão (liberados / em análise / precisam de ação) */
const BarraProntidao = ({ contagem, total }) => (
    <Box role="img" aria-label={`${contagem.liberado} liberados, ${contagem.analise} em análise, ${contagem.acao} precisam de ação`}
        sx={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: t.afundado }}>
        {ORDEM.map(k => contagem[k] > 0 && (
            <Box key={k} sx={{ width: `${(contagem[k] / total) * 100}%`, background: COR_PRONTIDAO[k] }} />
        ))}
    </Box>
);

const VisaoGeralNzt = () => {
    const { enqueueSnackbar } = useSnackbar();
    const navigate = useNavigate();
    const [dados, setDados] = useState(null);

    const carregar = useCallback(async () => {
        try {
            const [perfil, resumo, docs, solicitacoes] = await Promise.all([
                api.get('/perfil'), api.get('/resumo'), api.get('/documentos'), api.get('/solicitacoes')
            ]);
            setDados({ perfil: dadosDe(perfil), resumo: dadosDe(resumo), docs: dadosDe(docs), solicitacoes: dadosDe(solicitacoes) || [] });
        } catch (err) {
            enqueueSnackbar(erroDe(err, 'Erro ao carregar o portal.'), { variant: 'error' });
        }
    }, [enqueueSnackbar]);

    useEffect(() => { carregar(); }, [carregar]);

    if (!dados) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}><CircularProgress /></Box>;

    const perfil = dados.perfil || {};
    const participantes = dados.resumo?.participantes || [];
    const total = participantes.length;
    const contagem = { liberado: 0, analise: 0, acao: 0 };
    participantes.forEach(p => { contagem[prontidao(p)] += 1; });
    const filtrar = (key) => navigate(key === 'todos' ? '/participantes' : `/participantes?filtro=${key}`);

    // Faixa: dia do evento contado pelas datas (montagem + evento + desmontagem)
    const hoje = hojeLocal();
    const datasEvento = [...new Set(perfil.evento?.datas || [])].sort();
    const indiceHoje = datasEvento.indexOf(hoje);

    // O que depende da empresa
    const pessoasAcao = participantes.filter(p => prontidao(p) === 'acao');
    const docsEmpresa = dados.docs?.obrigatorios || [];
    const docsAcao = docsEmpresa.filter(o => o.situacao !== 'ok' && o.situacao !== 'em_analise');

    // Dias da equipe (os da empresa dentro do período do evento; sem eles, os do evento)
    const dentroDoPeriodo = (d) => !datasEvento.length || (d >= datasEvento[0] && d <= datasEvento[datasEvento.length - 1]);
    const diasEmpresa = (perfil.empresa?.datas_presenca || []).map(d => String(d?.data || d).slice(0, 10)).filter(Boolean).filter(dentroDoPeriodo);
    const dias = [...new Set(diasEmpresa.length ? diasEmpresa : datasEvento)].sort();
    const proximo = dias.find(d => d >= hoje);

    // Link de cadastro
    const cota = perfil.cota || { usados: 0, limite: 0 };
    const link = perfil.link_cadastro;
    const nomeEmpresa = perfil.empresa?.nome || '';
    const nomeEvento = perfil.evento?.nome || '';
    const mensagem = link
        ? `Olá! Este é o link para o seu credenciamento pela ${nomeEmpresa} no evento ${nomeEvento}: ${link}\n\n`
          + 'Tenha em mãos o seu CPF e os seus documentos. Na foto, fique de frente, sem óculos escuros nem boné, em lugar bem iluminado.'
        : '';
    const copiarLink = async () => {
        try { await navigator.clipboard.writeText(link); enqueueSnackbar('Link de cadastro copiado.', { variant: 'success' }); }
        catch { enqueueSnackbar('Não foi possível copiar.', { variant: 'error' }); }
    };

    const pedidosAbertos = dados.solicitacoes.filter(s => s.status === 'pendente').length;
    const respondidos = dados.solicitacoes.filter(s => ['aprovada', 'recusada'].includes(s.status)).slice(0, 3);

    const frase = total === 0 ? (
        <>
            <FrasePrincipal sx={{ fontSize: { xs: '2rem', md: '2.75rem' } }}>Ninguém da sua equipe cadastrado ainda</FrasePrincipal>
            <Box component="p" sx={{ m: 0, mt: 1.5, color: t.apagado }}>Envie o link de cadastro ou inclua a equipe em Participantes.</Box>
        </>
    ) : (
        <>
            <FrasePrincipal>
                {contagem.liberado} de {total} <Box component="span" sx={{ fontSize: { xs: '1.5rem', md: '2rem' } }}>da sua equipe {contagem.liberado === 1 ? 'liberado' : 'liberados'}</Box>
            </FrasePrincipal>
            <Box component="p" sx={{ m: 0, mt: 1.5, color: t.apagado }}>
                Liberado é quem tem cadastro e documentos aprovados e pode entrar no evento.
            </Box>
        </>
    );

    const grafico = total > 0 && (
        <Box>
            <BarraProntidao contagem={contagem} total={total} />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 3, md: 5 }, mt: 2.5 }}>
                {ORDEM.map(k => (
                    <ContadorBotao key={k} valor={contagem[k]} cor={COR_PRONTIDAO[k]}
                        rotulo={`${PRONTIDAO[k].rotulo}: ${PRONTIDAO[k].descricao}`} onClick={() => filtrar(FILTRO_DE[k])} />
                ))}
            </Box>
        </Box>
    );

    const precisaDeVoce = (
        <Cartao titulo="Precisa de você">
            {docsAcao.length + pessoasAcao.length === 0 ? (
                <Box sx={{ color: t.apagado }}>
                    Nada depende da sua empresa agora. O que está em análise está com a organização.
                </Box>
            ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {docsAcao.map(o => (
                        <AlertItem key={`doc-${o.id || o.nome}`} gravidade="negado"
                            titulo={`Documento da empresa: ${o.nome}`}
                            detalhe={(SITUACAO_OBRIGATORIO[o.situacao] || SITUACAO_OBRIGATORIO.falta_anexar).rotulo}
                            acao={{ rotulo: 'Enviar', onClick: () => navigate('/documentos') }} />
                    ))}
                    {pessoasAcao.slice(0, MAX_ACOES).map(p => (
                        <AlertItem key={p.id} gravidade={p.bloqueado || p.expulso ? 'negado' : 'pendente'}
                            titulo={p.nome_completo} detalhe={motivosAcao(p).join(' · ')}
                            acao={{ rotulo: 'Abrir ficha', onClick: () => navigate(`/participantes?filtro=acao&pessoa=${p.id}`) }} />
                    ))}
                    {pessoasAcao.length > MAX_ACOES && (
                        <Box>
                            <Button onClick={() => navigate('/participantes?filtro=acao')}>
                                Ver os {pessoasAcao.length} participantes com pendência
                            </Button>
                        </Box>
                    )}
                </Box>
            )}
        </Cartao>
    );

    const movimento = (
        <Cartao titulo="Movimento de hoje">
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 3 }}>
                {METRICAS.filter(m => MOVIMENTO.includes(m.key)).map(m => (
                    <ContadorBotao key={m.key} valor={participantes.filter(m.filtro).length} rotulo={m.rotulo}
                        cor={m.key === 'checkout' ? t.saida : t.tinta} onClick={() => filtrar(m.key)} />
                ))}
            </Box>
        </Cartao>
    );

    const cadastro = (
        <Cartao titulo="Cadastro da equipe">
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 1, ...tabular }}>
                <span>Vagas usadas</span>
                <Box component="span" sx={{ fontWeight: 600 }}>{cota.limite > 0 ? `${cota.usados} de ${cota.limite}` : `${cota.usados} (sem limite)`}</Box>
            </Box>
            {cota.limite > 0 && <ProgressBar valor={cota.usados} maximo={cota.limite} rotulo="Vagas usadas" />}
            <Box component="p" sx={{ m: 0, mt: 2, color: t.apagado }}>
                Envie este link aos colaboradores. Cada um informa o CPF e completa o próprio cadastro (foto e documentos).
            </Box>
            {link ? (
                <>
                    <Box sx={{ mt: 1.5, p: 1.5, borderRadius: raio.controle, background: t.afundado, wordBreak: 'break-all', fontSize: '0.875rem' }}>{link}</Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
                        <Button onClick={copiarLink}>Copiar link</Button>
                        <Button component="a" href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noopener noreferrer">
                            Enviar pelo WhatsApp
                        </Button>
                    </Box>
                    {perfil.link_cadastro_expira_em && (
                        <Box sx={{ mt: 1, fontSize: '0.8125rem', color: t.apagado, ...tabular }}>Vale até {dataHora(perfil.link_cadastro_expira_em)}.</Box>
                    )}
                </>
            ) : (
                <Box sx={{ mt: 1.5, color: t.saida }}>A organização ainda não gerou o link de cadastro da equipe.</Box>
            )}
        </Cartao>
    );

    const diasCartao = (
        <Cartao titulo={diasEmpresa.length ? 'Dias da sua equipe' : 'Dias do evento'}>
            {dias.length === 0 ? (
                <Box sx={{ color: t.apagado }}>A organização ainda não informou as datas.</Box>
            ) : (
                <>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {dias.map(d => {
                            const ehHoje = d === hoje;
                            return (
                                <Box key={d} sx={{
                                    minHeight: 32, px: 1.5, display: 'inline-flex', alignItems: 'center', borderRadius: raio.chip, fontSize: '0.875rem', ...tabular,
                                    border: `1px solid ${ehHoje ? t.tinta : t.bordaBotao}`, background: ehHoje ? t.tinta : 'transparent',
                                    color: ehHoje ? t.bg : d < hoje ? t.apagado : t.tinta, fontWeight: ehHoje ? 600 : 500
                                }}>
                                    {ehHoje ? 'Hoje' : dataBr(d).slice(0, 5)}
                                </Box>
                            );
                        })}
                    </Box>
                    <Box sx={{ mt: 1.5, fontSize: '0.875rem', color: t.apagado }}>
                        {proximo === hoje ? 'A equipe trabalha hoje.' : proximo ? `Próximo dia: ${dataBr(proximo)}.` : 'Todas as datas já passaram.'}
                    </Box>
                </>
            )}
        </Cartao>
    );

    const documentos = (
        <Cartao titulo="Documentos da empresa" acoes={<Button onClick={() => navigate('/documentos')}>Ver e enviar</Button>}>
            {docsEmpresa.length === 0 ? (
                <Box sx={{ color: t.apagado }}>A organização não exigiu documentos específicos da empresa.</Box>
            ) : (
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {docsEmpresa.map(o => {
                        const s = SITUACAO_OBRIGATORIO[o.situacao] || SITUACAO_OBRIGATORIO.falta_anexar;
                        const cor = o.situacao === 'ok' ? t.entrada : o.situacao === 'em_analise' || o.situacao === 'reenvio_solicitado' ? t.saida : t.negado;
                        return (
                            <Box key={o.id || o.nome} component="li" sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.25, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 } }}>
                                <span>{o.nome}</span>
                                <Box component="span" sx={{ color: cor, fontWeight: 600, whiteSpace: 'nowrap' }}>{s.rotulo}</Box>
                            </Box>
                        );
                    })}
                </Box>
            )}
        </Cartao>
    );

    const pedidos = (
        <Cartao titulo="Pedidos" acoes={<Button onClick={() => navigate('/solicitacoes')}>Ver pedidos</Button>}>
            <Box>{pedidosAbertos ? `${pedidosAbertos} aguardando a organização.` : 'Nenhum pedido aguardando.'}</Box>
            {respondidos.length > 0 && (
                <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1, p: 0, display: 'grid', gap: 0.5 }}>
                    {respondidos.map(s => (
                        <Box key={s.id} component="li" sx={{ fontSize: '0.875rem', color: t.apagado, ...tabular }}>
                            <Box component="span" sx={{ color: s.status === 'aprovada' ? t.entrada : t.negado, fontWeight: 600 }}>
                                {s.status === 'aprovada' ? 'Aprovado' : 'Recusado'}
                            </Box>
                            : {s.alvo_resumo || 'pedido'} ({dataHora(s.decidida_em)})
                        </Box>
                    ))}
                </Box>
            )}
        </Cartao>
    );

    return (
        <ModeloVisao
            faixa={
                <EventBand
                    nome={nomeEvento || 'Evento'}
                    cidade={perfil.evento?.local || undefined}
                    logoUrl={perfil.evento?.logo_url || undefined}
                    capaUrl={perfil.evento?.banner_url || undefined}
                    dia={indiceHoje >= 0 ? indiceHoje + 1 : null}
                    totalDias={datasEvento.length || null}
                    data={porExtenso(hoje)}
                    altura={168}
                />
            }
            frase={frase}
            grafico={grafico}
            colunaEsquerda={<>{precisaDeVoce}{movimento}</>}
            colunaDireita={<>{cadastro}{diasCartao}{documentos}{pedidos}</>}
        />
    );
};

export default VisaoGeralNzt;
