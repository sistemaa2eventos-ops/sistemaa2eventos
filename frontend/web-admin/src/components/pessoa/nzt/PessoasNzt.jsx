import React, { useEffect, useState } from 'react';
import { Box } from '@mui/material';
import api from '../../../services/api';
import PessoaFoto from '../../common/PessoaFoto';
import { ModeloListaComFicha, Button, DataTable, Field, FilterChips, SidePanel } from '../../nzt';
import { t, tabular } from '../../nzt/base';
import { formatarCpf } from '../../../utils/formatadores';
import { textoOrigemAreas } from '../../areas/origemAreas';

/**
 * Participantes no visual NZT (guia, modelo B).
 * Só apresentação: a lista, a busca, o filtro e a paginação são os do usePessoas (mesmas chamadas à API);
 * toda ação chama o mesmo handler da página (editar, documentos, QR, bloquear, expulsar, excluir).
 * A ficha lê GET /checkin/situacao/:id (situação de hoje e áreas) e GET /documentos/pessoa/:id;
 * sem permissão para a situação, a ficha mostra só os dados da linha.
 */

const SITUACAO = {
    checkin_feito: { rotulo: 'Dentro do evento', cor: 'entrada' },
    checkout_feito: { rotulo: 'Saiu', cor: 'saida' },
    pendente: { rotulo: 'Pendente', cor: 'saida' },
    ativo: { rotulo: 'Ativo', cor: 'tinta' },
    autorizado: { rotulo: 'Autorizado', cor: 'tinta' },
    bloqueado: { rotulo: 'Bloqueado', cor: 'negado' },
    rejeitado: { rotulo: 'Rejeitado', cor: 'negado' },
    ausente: { rotulo: 'Ausente', cor: 'apagado' }
};
const DOC = { aprovado: ['Aprovado', 'entrada'], rejeitado: ['Recusado', 'negado'], pendente: ['Em análise', 'saida'] };
const FILTROS = [
    { valor: 'TODOS', rotulo: 'Todos' },
    { valor: 'ativos', rotulo: 'Ativos' },
    { valor: 'pendentes', rotulo: 'Pendentes' },
    { valor: 'bloqueados', rotulo: 'Bloqueados' }
];

// Foto no estilo do guia: sem sombra nem brilho, fundo "afundado", iniciais na cor do texto
const Foto = ({ p, tamanho = 36, raioFoto = '50%' }) => (
    <PessoaFoto src={p.foto_url} pessoaId={p.id} nome={p.nome || p.nome_completo} width={tamanho} height={tamanho}
        borderRadius={raioFoto} borderWidth="0px" boxShadow="none" accentColor={t.regra}
        sx={{ bgcolor: t.afundado, '& > div': { background: 'none' }, '& p': { color: t.tinta, textShadow: 'none', fontWeight: 600, fontSize: `${Math.round(tamanho * 0.4)}px` } }} />
);

const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—');
const bloqueada = (p) => Boolean(p.bloqueado || p.status_acesso === 'bloqueado');

const situacaoDe = (p) => {
    const s = p.status_acesso || 'autorizado';
    if (s === 'pendente' && p.liberacao_manual_ate && new Date(p.liberacao_manual_ate) > new Date()) {
        return { rotulo: 'Pendente, liberado no turno', cor: t.saida };
    }
    const d = SITUACAO[String(s).toLowerCase()] || { rotulo: s, cor: 'tinta' };
    return { rotulo: d.rotulo, cor: t[d.cor] || t.tinta };
};

const Linha = ({ rotulo, valor, cor }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 }, ...tabular }}>
        <Box component="span" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="span" sx={{ fontWeight: 600, color: cor || t.tinta, textAlign: 'right', overflowWrap: 'anywhere' }}>{valor}</Box>
    </Box>
);

/** Ficha da pessoa selecionada: dados, hoje, áreas, documentos e passagens de hoje */
const FichaPessoa = ({ pessoa, acoes, somenteLeitura, onFechar }) => {
    const [sit, setSit] = useState(undefined); // undefined = carregando; null = sem acesso
    const [docs, setDocs] = useState(undefined);

    useEffect(() => {
        let vivo = true;
        setSit(undefined);
        setDocs(undefined);
        api.get(`/checkin/situacao/${pessoa.id}`)
            .then((r) => { if (vivo) setSit(r.data?.data || null); })
            .catch(() => { if (vivo) setSit(null); });
        api.get(`/documentos/pessoa/${pessoa.id}`)
            .then((r) => { if (vivo) setDocs(r.data?.data || []); })
            .catch(() => { if (vivo) setDocs(null); });
        return () => { vivo = false; };
    }, [pessoa.id]);

    const s = situacaoDe(pessoa);
    const carregando = <Box sx={{ color: t.apagado }}>Carregando…</Box>;

    const secoes = [
        {
            titulo: 'Cadastro',
            conteudo: (
                <>
                    <Linha rotulo="Situação" valor={s.rotulo} cor={s.cor} />
                    <Linha rotulo="CPF" valor={formatarCpf(pessoa.cpf) || '—'} />
                    <Linha rotulo="Empresa" valor={pessoa.empresa_nome || pessoa.empresas?.nome || '—'} />
                    {pessoa.email && <Linha rotulo="E-mail" valor={pessoa.email} />}
                    {pessoa.telefone && <Linha rotulo="Telefone" valor={pessoa.telefone} />}
                </>
            )
        },
        {
            titulo: 'Hoje',
            conteudo: sit === undefined ? carregando : sit === null ? (
                <Box sx={{ color: t.apagado }}>A situação de hoje aparece para quem opera check-in, check-out ou fiscalização.</Box>
            ) : (
                <>
                    <Linha rotulo="Credencial" valor={sit.credenciado ? 'Credenciado' : (sit.motivo_nao_credenciado || 'Não credenciado')} cor={sit.credenciado ? t.entrada : t.negado} />
                    <Linha rotulo="Agora" valor={sit.dentro_do_evento ? 'Dentro do evento' : sit.ultimo_evento_hoje === 'checkout' ? 'Saiu' : 'Não entrou hoje'}
                        cor={sit.dentro_do_evento ? t.entrada : sit.ultimo_evento_hoje === 'checkout' ? t.saida : t.apagado} />
                    <Linha rotulo="Pulseira" valor={sit.pulseira ? `${sit.pulseira.numero}${sit.pulseira.tipo_nome ? ` · ${sit.pulseira.tipo_nome}` : ''}` : '—'} />
                    {sit.pulseira_anterior && (
                        <Linha rotulo="Pulseira de outro dia" valor={`${sit.pulseira_anterior.numero}${sit.pulseira_anterior.ainda_dentro ? ' · não devolvida' : ''}`} cor={t.saida} />
                    )}
                </>
            )
        },
        ...(sit ? [{
            titulo: 'Áreas',
            conteudo: (sit.areas_autorizadas || []).length === 0 ? (
                <Box sx={{ color: t.apagado }}>Nenhuma área liberada.</Box>
            ) : (
                <>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                        {sit.areas_autorizadas.map((a) => (
                            <Box key={a.id || a.nome_area} component="span" sx={{ px: 1.25, py: 0.25, borderRadius: '20px', border: `1px solid ${t.bordaBotao}`, fontSize: '0.875rem' }}>{a.nome_area}</Box>
                        ))}
                    </Box>
                    {textoOrigemAreas(sit.areas_origem) && <Box sx={{ mt: 1, fontSize: '0.8125rem', color: t.apagado }}>{textoOrigemAreas(sit.areas_origem)}</Box>}
                </>
            )
        }] : []),
        {
            titulo: 'Documentos',
            conteudo: docs === undefined ? carregando : docs === null ? (
                <Box sx={{ color: t.apagado }}>Não foi possível carregar os documentos.</Box>
            ) : docs.length === 0 ? (
                <Box sx={{ color: t.apagado }}>Nenhum documento enviado.</Box>
            ) : docs.map((d) => {
                const [rotulo, cor] = DOC[d.status] || [d.status || '—', 'apagado'];
                return <Linha key={d.id} rotulo={d.titulo || d.tipo_doc || 'Documento'} valor={rotulo} cor={t[cor]} />;
            })
        },
        ...(sit?.historico_hoje?.length ? [{
            titulo: 'Passagens de hoje',
            conteudo: (
                <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {[...sit.historico_hoje].reverse().map((m, i) => (
                        <Box key={`${m.horario}-${i}`} component="li" sx={{ display: 'flex', gap: 1.5, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 }, ...tabular }}>
                            <Box component="span" sx={{ fontWeight: 600, minWidth: 44 }}>{hora(m.horario)}</Box>
                            <Box sx={{ minWidth: 0 }}>
                                <Box component="span" sx={{ color: m.tipo === 'checkout' ? t.saida : m.tipo === 'checkin' ? t.entrada : t.negado, fontWeight: 600 }}>
                                    {m.tipo === 'checkout' ? 'Saída' : m.tipo === 'checkin' ? 'Entrada' : m.tipo}
                                </Box>
                                <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>
                                    {[m.area_nome, m.forma, m.usuario_nome].filter(Boolean).join(' · ')}
                                </Box>
                            </Box>
                        </Box>
                    ))}
                </Box>
            )
        }] : [])
    ];

    return (
        <SidePanel
            aberto
            titulo={pessoa.nome || pessoa.nome_completo}
            subtitulo={pessoa.funcao || 'Sem função'}
            avatar={<Foto p={pessoa} tamanho={56} raioFoto="12px" />}
            onFechar={onFechar}
            secoes={secoes}
            acoes={
                <>
                    {!somenteLeitura && <Button variante="principal" onClick={() => acoes.onEditar(pessoa)}>Editar</Button>}
                    <Button onClick={() => acoes.onDocumentos(pessoa)}>Documentos</Button>
                    <Button onClick={() => acoes.onQr(pessoa)}>QR Code</Button>
                </>
            }
        />
    );
};

/** Paginação simples do guia: "1 a 50 de 312" + Anterior / Próxima (página começa em 1, como no usePessoas) */
const Paginacao = ({ pagina, porPagina, total, onPagina }) => {
    if (!total || total <= porPagina) return null;
    const paginas = Math.ceil(total / porPagina);
    const de = (pagina - 1) * porPagina + 1;
    const ate = Math.min(total, pagina * porPagina);
    return (
        <Box component="nav" aria-label="Páginas" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1.5, mt: 2, ...tabular }}>
            <Box component="span" sx={{ color: t.apagado, fontSize: '0.875rem' }}>
                {de.toLocaleString('pt-BR')} a {ate.toLocaleString('pt-BR')} de {total.toLocaleString('pt-BR')}
            </Box>
            <Button disabled={pagina <= 1} onClick={() => onPagina(pagina - 1)}>Anterior</Button>
            <Button disabled={pagina >= paginas} onClick={() => onPagina(pagina + 1)}>Próxima</Button>
        </Box>
    );
};

const PessoasNzt = ({
    pessoas = [], loading, search, onSearch, statusFilter, onStatusFilter, page, limit, totalCount, onPage,
    filtrandoEvento, isAdmin, isEmpresa, somenteLeitura, saving, expulsionLoading, acoes
}) => {
    const [selecionadoId, setSelecionadoId] = useState(null);
    const selecionado = pessoas.find((p) => p.id === selecionadoId) || null;

    const colunas = [
        {
            campo: 'nome', titulo: 'Participante',
            render: (p) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 220 }}>
                    <Foto p={p} />
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ fontWeight: 600 }}>{p.nome}</Box>
                        <Box sx={{ fontSize: '0.875rem', color: t.apagado }}>{p.funcao || 'Sem função'}</Box>
                    </Box>
                </Box>
            )
        },
        // Com a ficha aberta o CPF sai da tabela (está na ficha) para a lista caber ao lado
        ...(selecionado ? [] : [{ campo: 'cpf', titulo: 'CPF', render: (p) => <Box component="span" sx={{ whiteSpace: 'nowrap', ...tabular }}>{formatarCpf(p.cpf) || '—'}</Box> }]),
        { campo: 'empresa', titulo: 'Empresa', render: (p) => p.empresa_nome || p.empresas?.nome || '—' },
        {
            campo: 'status_acesso', titulo: 'Situação',
            render: (p) => { const s = situacaoDe(p); return <Box component="span" sx={{ color: s.cor, fontWeight: 600, whiteSpace: 'nowrap' }}>{s.rotulo}</Box>; }
        }
    ];

    const menu = (p) => [
        { rotulo: 'Documentos', onClick: () => acoes.onDocumentos(p) },
        { rotulo: p.qr_code ? 'QR Code' : 'Gerar QR Code', onClick: () => acoes.onQr(p) },
        ...(somenteLeitura ? [] : [
            { rotulo: bloqueada(p) ? 'Desbloquear' : 'Bloquear', onClick: () => acoes.onBloquear(p), perigo: !bloqueada(p) },
            ...(p.status_acesso === 'checkin_feito' && isAdmin && !expulsionLoading ? [{ rotulo: 'Expulsar do evento', onClick: () => acoes.onExpulsar(p), perigo: true }] : []),
            ...(isAdmin ? [{ rotulo: 'Excluir participante', onClick: () => acoes.onExcluir(p.id), perigo: true }] : [])
        ])
    ];

    const total = Number(totalCount) || 0;

    return (
        <ModeloListaComFicha
            titulo="Participantes"
            contexto={filtrandoEvento ? 'Pessoas deste evento.' : `${total.toLocaleString('pt-BR')} ${total === 1 ? 'pessoa cadastrada' : 'pessoas cadastradas'}. Selecione uma pessoa para ver a ficha.`}
            acoes={!somenteLeitura && (
                <Button variante="principal" carregando={saving} onClick={() => acoes.onNovo()}>{isEmpresa ? 'Novo vínculo' : 'Novo participante'}</Button>
            )}
            filtros={
                <>
                    <Field aria-label="Buscar participante" placeholder="Buscar por nome, CPF, função ou empresa" value={search}
                        onChange={(e) => onSearch(e.target.value)} sx={{ width: { xs: '100%', md: 360 } }} />
                    <FilterChips rotulo="Filtrar participantes" opcoes={FILTROS} valor={statusFilter} onChange={onStatusFilter} />
                </>
            }
            tabela={
                <>
                    <DataTable
                        rotulo="Participantes"
                        colunas={colunas}
                        linhas={pessoas}
                        selecionada={selecionadoId}
                        onSelecionar={(p) => setSelecionadoId(p.id)}
                        acaoPrincipal={somenteLeitura || selecionado ? null : (p) => ({ rotulo: 'Editar', onClick: () => acoes.onEditar(p) })}
                        menu={menu}
                        vazio={<Box sx={{ color: t.apagado }}>{loading ? 'Carregando…' : search ? 'Ninguém encontrado com essa busca.' : 'Nenhum participante nesta situação.'}</Box>}
                        sx={{ opacity: loading && pessoas.length ? 0.6 : 1, transition: 'opacity .15s' }}
                    />
                    <Paginacao pagina={Number(page) || 1} porPagina={limit} total={total} onPagina={onPage} />
                </>
            }
            ficha={selecionado && (
                <FichaPessoa key={selecionado.id} pessoa={selecionado} acoes={acoes} somenteLeitura={somenteLeitura} onFechar={() => setSelecionadoId(null)} />
            )}
        />
    );
};

export default PessoasNzt;
