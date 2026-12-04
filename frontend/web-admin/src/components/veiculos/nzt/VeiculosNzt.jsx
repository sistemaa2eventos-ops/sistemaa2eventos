import React, { useState } from 'react';
import { Box } from '@mui/material';
import { Close as FecharIcon } from '@mui/icons-material';
import { ModeloListaComFicha, Button, DataTable, Field, SidePanel } from '../../nzt';
import { t, fonte, raio, tabular } from '../../nzt/base';

/**
 * Veículos no visual NZT (guia, modelo B).
 * Só apresentação: lista, busca, paginação, consulta de placa e todas as janelas (cadastro, passagem,
 * foto e vistoria, bloqueio, histórico, exclusão) são as da página Veiculos.jsx, com os mesmos handlers.
 */

const num = (n) => (Number(n) || 0).toLocaleString('pt-BR');
const liberado = (v) => v?.status === 'liberado';
const nomeMotorista = (v) => v?.pessoas?.nome_completo || v?.pessoas?.nome || null;

const Placa = ({ valor, grande }) => (
    <Box component="span" sx={{
        display: 'inline-block', px: grande ? 1.5 : 1, py: grande ? 0.5 : 0.25, borderRadius: '6px', border: `1px solid ${t.bordaCampo}`,
        fontFamily: fonte.condensada, fontWeight: 700, fontSize: grande ? '1.75rem' : '1rem', letterSpacing: '0.08em', lineHeight: 1.1, whiteSpace: 'nowrap', ...tabular
    }}>
        {valor || '—'}
    </Box>
);

const Linha = ({ rotulo, valor, cor }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 }, ...tabular }}>
        <Box component="span" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="span" sx={{ fontWeight: 600, color: cor || t.tinta, textAlign: 'right', overflowWrap: 'anywhere' }}>{valor}</Box>
    </Box>
);

const Situacao = ({ v }) => (
    <Box component="span" sx={{ color: liberado(v) ? t.entrada : t.negado, fontWeight: 600, whiteSpace: 'nowrap' }}>
        {liberado(v) ? 'Liberado' : 'Bloqueado'}
    </Box>
);

const Paginacao = ({ pagina, porPagina, total, onPagina }) => {
    if (!total || total <= porPagina) return null;
    const paginas = Math.ceil(total / porPagina);
    return (
        <Box component="nav" aria-label="Páginas" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1.5, mt: 2, ...tabular }}>
            <Box component="span" sx={{ color: t.apagado, fontSize: '0.875rem' }}>
                {num(pagina * porPagina + 1)} a {num(Math.min(total, (pagina + 1) * porPagina))} de {num(total)}
            </Box>
            <Button disabled={pagina <= 0} onClick={() => onPagina(pagina - 1)}>Anterior</Button>
            <Button disabled={pagina >= paginas - 1} onClick={() => onPagina(pagina + 1)}>Próxima</Button>
        </Box>
    );
};

/** Botões das ações de um veículo (ficha e resultado da consulta) */
const AcoesVeiculo = ({ v, acoes }) => (
    <>
        <Button variante="principal" onClick={() => acoes.onPassagem(v)}>Registrar passagem</Button>
        <Button onClick={() => acoes.onFoto(v)}>Foto e vistoria</Button>
        <Button onClick={() => acoes.onHistorico(v)}>Histórico</Button>
        <Button onClick={() => acoes.onEditar(v)}>Editar</Button>
        <Button variante={liberado(v) ? 'perigo' : 'secundario'} onClick={() => acoes.onAlternarStatus(v)}>{liberado(v) ? 'Bloquear' : 'Liberar'}</Button>
    </>
);

/** Resultado da consulta de placa: liberado, bloqueado (com motivo) ou não cadastrado */
const ResultadoConsulta = ({ resultado, acoes, onFechar }) => {
    const v = resultado.veiculo;
    const bloqueado = resultado.motivo === 'BLOQUEADO' || v?.status === 'bloqueado';
    const cor = resultado.autorizado ? t.entrada : bloqueado ? t.negado : t.saida;
    const frase = resultado.autorizado ? 'Acesso autorizado' : bloqueado ? 'Acesso bloqueado' : 'Veículo não cadastrado neste evento';
    return (
        <Box role="status" sx={{ mb: 2, background: t.superficie, border: `1px solid ${t.regra}`, borderLeft: `6px solid ${cor}`, borderRadius: raio.cartao, p: { xs: 2, md: 2.5 } }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: { xs: 1, md: 2 }, minWidth: 0 }}>
                    {v && <Placa valor={v.placa} grande />}
                    <Box sx={{ fontFamily: fonte.condensada, fontWeight: 700, fontSize: '1.75rem', color: cor, lineHeight: 1.1 }}>{frase}</Box>
                </Box>
                <Button variante="icone" aria-label="Fechar consulta" onClick={onFechar} sx={{ flexShrink: 0 }}><FecharIcon fontSize="small" /></Button>
            </Box>
            {bloqueado && (v?.motivo_bloqueio || resultado.justificativa) && (
                <Box sx={{ mt: 1.5 }}>
                    <Box component="span" sx={{ color: t.negado, fontWeight: 600 }}>Motivo: </Box>
                    {v?.motivo_bloqueio || resultado.justificativa}
                    {v?.bloqueado_em && <Box sx={{ fontSize: '0.8125rem', color: t.apagado, ...tabular }}>Registrado em {new Date(v.bloqueado_em).toLocaleString('pt-BR')}{v.bloqueado_por ? ` por ${v.bloqueado_por}` : ''}</Box>}
                </Box>
            )}
            {v && (
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: { xs: 0, md: 4 }, mt: 1.5 }}>
                    <Box>
                        <Linha rotulo="Veículo" valor={[v.marca, v.modelo].filter(Boolean).join(' ') || '—'} />
                        <Linha rotulo="Empresa" valor={v.empresas?.nome || 'Não informada'} />
                    </Box>
                    <Box>
                        <Linha rotulo="Motorista" valor={nomeMotorista(v) || 'Não vinculado'} />
                        <Linha rotulo="CPF" valor={v.pessoas?.cpf || '—'} />
                    </Box>
                </Box>
            )}
            {v && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}><AcoesVeiculo v={v} acoes={acoes} /></Box>}
        </Box>
    );
};

const VeiculosNzt = ({
    veiculos = [], loading, search, onSearch, page, rowsPerPage, totalCount, onPage, consulta, acoes
}) => {
    const [selecionadoId, setSelecionadoId] = useState(null);
    const v = veiculos.find((x) => x.id === selecionadoId) || null;

    const colunas = [
        { campo: 'placa', titulo: 'Placa', render: (x) => <Placa valor={x.placa} /> },
        {
            campo: 'veiculo', titulo: 'Veículo',
            render: (x) => (
                <Box sx={{ minWidth: 140 }}>
                    <Box sx={{ fontWeight: 600 }}>{x.marca || '—'}</Box>
                    {x.modelo && <Box sx={{ fontSize: '0.875rem', color: t.apagado }}>{x.modelo}</Box>}
                </Box>
            )
        },
        ...(v ? [] : [{ campo: 'empresa', titulo: 'Empresa', render: (x) => x.empresas?.nome || '—' }]),
        {
            campo: 'motorista', titulo: 'Motorista',
            render: (x) => nomeMotorista(x) || <Box component="span" sx={{ color: t.apagado }}>Não vinculado</Box>
        },
        { campo: 'status', titulo: 'Situação', render: (x) => <Situacao v={x} /> }
    ];

    const menu = (x) => [
        { rotulo: 'Foto e vistoria', onClick: () => acoes.onFoto(x) },
        { rotulo: 'Histórico', onClick: () => acoes.onHistorico(x) },
        { rotulo: 'Editar', onClick: () => acoes.onEditar(x) },
        { rotulo: liberado(x) ? 'Bloquear' : 'Liberar', onClick: () => acoes.onAlternarStatus(x), perigo: liberado(x) },
        { rotulo: 'Excluir veículo', onClick: () => acoes.onExcluir(x.id), perigo: true }
    ];

    const total = Number(totalCount) || 0;

    return (
        <ModeloListaComFicha
            titulo="Veículos"
            contexto={`${num(total)} ${total === 1 ? 'veículo cadastrado' : 'veículos cadastrados'}. Consulte uma placa para ver na hora se pode entrar.`}
            acoes={<Button variante="principal" onClick={() => acoes.onNovo()}>Novo veículo</Button>}
            filtros={
                <>
                    <Box component="form" role="search" aria-label="Consultar placa" onSubmit={(e) => { e.preventDefault(); consulta.onConsultar(); }}
                        sx={{ display: 'flex', gap: 1, width: { xs: '100%', md: 'auto' } }}>
                        <Field aria-label="Placa para consultar" placeholder="Consultar placa, ex.: ABC1D23" value={consulta.placa}
                            onChange={(e) => consulta.setPlaca(e.target.value.toUpperCase())} sx={{ flex: 1, minWidth: { md: 260 } }}
                            inputSx={{ fontFamily: fonte.condensada, fontWeight: 600, letterSpacing: '0.06em' }} />
                        <Button type="submit" carregando={consulta.consultando}>Consultar</Button>
                    </Box>
                    <Field aria-label="Buscar veículo" placeholder="Buscar por placa, marca ou modelo" value={search}
                        onChange={(e) => onSearch(e.target.value)} sx={{ width: { xs: '100%', md: 320 } }} />
                </>
            }
            tabela={
                <>
                    {consulta.resultado && <ResultadoConsulta resultado={consulta.resultado} acoes={acoes} onFechar={consulta.onLimpar} />}
                    <DataTable
                        rotulo="Veículos"
                        colunas={colunas}
                        linhas={veiculos}
                        selecionada={selecionadoId}
                        onSelecionar={(x) => setSelecionadoId(x.id)}
                        acaoPrincipal={v ? null : (x) => ({ rotulo: 'Passagem', onClick: () => acoes.onPassagem(x) })}
                        menu={menu}
                        vazio={<Box sx={{ color: t.apagado }}>{loading ? 'Carregando…' : search ? 'Nenhum veículo encontrado com essa busca.' : 'Nenhum veículo cadastrado neste evento.'}</Box>}
                        sx={{ opacity: loading && veiculos.length ? 0.6 : 1, transition: 'opacity .15s' }}
                    />
                    <Paginacao pagina={Number(page) || 0} porPagina={rowsPerPage} total={total} onPagina={onPage} />
                </>
            }
            ficha={v && (
                <SidePanel
                    aberto
                    titulo={<Placa valor={v.placa} grande />}
                    subtitulo={[v.marca, v.modelo].filter(Boolean).join(' ') || undefined}
                    onFechar={() => setSelecionadoId(null)}
                    secoes={[
                        {
                            titulo: 'Situação',
                            conteudo: (
                                <>
                                    <Linha rotulo="Acesso" valor={liberado(v) ? 'Liberado' : 'Bloqueado'} cor={liberado(v) ? t.entrada : t.negado} />
                                    {!liberado(v) && v.motivo_bloqueio && <Linha rotulo="Motivo" valor={v.motivo_bloqueio} />}
                                    <Linha rotulo="Empresa" valor={v.empresas?.nome || 'Não informada'} />
                                </>
                            )
                        },
                        {
                            titulo: 'Motorista',
                            conteudo: nomeMotorista(v) ? (
                                <>
                                    <Linha rotulo="Nome" valor={nomeMotorista(v)} />
                                    <Linha rotulo="CPF" valor={v.pessoas?.cpf || '—'} />
                                    {v.pessoas?.funcao && <Linha rotulo="Função" valor={v.pessoas.funcao} />}
                                </>
                            ) : <Box sx={{ color: t.apagado }}>Nenhum motorista vinculado. Vincule em Editar.</Box>
                        }
                    ]}
                    acoes={<AcoesVeiculo v={v} acoes={acoes} />}
                />
            )}
        />
    );
};

export default VeiculosNzt;
