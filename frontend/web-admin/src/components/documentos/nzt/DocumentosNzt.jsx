import React, { useState } from 'react';
import { Box, Checkbox } from '@mui/material';
import VisualizadorDocumento from '../VisualizadorDocumento';
import ChecklistObrigatorios from '../ChecklistObrigatorios';
import { ModeloListaComFicha, Button, Cartao, DataTable, Field, FilterChips, SidePanel } from '../../nzt';
import { t, raio, tabular } from '../../nzt/base';

/**
 * Documentos (auditoria documental) no visual NZT (guia, modelo B).
 * Fila de análise: tabela + ficha com o documento em pré-visualização e Aprovar / Pedir reenvio.
 * Só apresentação: busca, paginação, seleção em lote e as janelas de decisão são as da página
 * (AuditoriaDocumental.jsx); as abas Colaboradores, Empresas e Vencimentos são os mesmos componentes de hoje.
 */

const ABAS = ['fila', 'colaboradores', 'empresas', 'vencimentos'];
const data = (v) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—');
const num = (n) => (Number(n) || 0).toLocaleString('pt-BR');

const Linha = ({ rotulo, valor }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 }, ...tabular }}>
        <Box component="span" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="span" sx={{ fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere' }}>{valor}</Box>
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

const DocumentosNzt = ({
    documentos = [], loading, stats = {}, search, onSearch, page, rowsPerPage, totalCount, onPage,
    selecionados = [], onSelecionados, aba, onAba, abas = {}, filasPendentes, acoes
}) => {
    const [selecionadoId, setSelecionadoId] = useState(null);
    const doc = documentos.find((d) => d.id === selecionadoId) || null;
    const abaAtual = ABAS[aba] || 'fila';

    const todosMarcados = documentos.length > 0 && documentos.every((d) => selecionados.includes(d.id));
    const alternar = (id) => onSelecionados(selecionados.includes(id) ? selecionados.filter((x) => x !== id) : [...selecionados, id]);

    const colunas = [
        {
            campo: 'selecionar',
            largura: 48,
            titulo: (
                <Checkbox size="small" checked={todosMarcados} indeterminate={!todosMarcados && selecionados.length > 0}
                    onChange={() => onSelecionados(todosMarcados ? [] : documentos.map((d) => d.id))}
                    inputProps={{ 'aria-label': 'Selecionar todos desta página' }} sx={{ p: 0.5 }} />
            ),
            render: (d) => (
                <Box onClick={(e) => e.stopPropagation()}>
                    <Checkbox size="small" checked={selecionados.includes(d.id)} onChange={() => alternar(d.id)}
                        inputProps={{ 'aria-label': `Selecionar ${d.titulo || 'documento'} de ${d.entidade_nome || ''}` }} sx={{ p: 0.5 }} />
                </Box>
            )
        },
        {
            campo: 'entidade_nome', titulo: 'De quem',
            render: (d) => (
                <Box sx={{ minWidth: 180 }}>
                    <Box sx={{ fontWeight: 600 }}>{d.entidade_nome || 'Nome indisponível'}</Box>
                    <Box sx={{ fontSize: '0.8125rem', color: t.apagado, ...tabular }}>
                        {d.tipo_entidade === 'empresa' ? 'Empresa' : 'Participante'}{d.entidade_doc ? ` · ${d.entidade_doc}` : ''}
                    </Box>
                </Box>
            )
        },
        {
            campo: 'titulo', titulo: 'Documento',
            render: (d) => (
                <Box>
                    <Box sx={{ fontWeight: 600 }}>{d.titulo || 'Sem título'}</Box>
                    {d.tipo_doc && <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>{d.tipo_doc}</Box>}
                </Box>
            )
        },
        {
            campo: 'data_inclusao', titulo: 'Enviado', numerico: true,
            render: (d) => (
                <Box>
                    <Box>{data(d.data_inclusao)}</Box>
                    {d.dias_pendente > 0 && <Box sx={{ fontSize: '0.8125rem', color: d.dias_pendente >= 3 ? t.saida : t.apagado }}>há {d.dias_pendente} {d.dias_pendente === 1 ? 'dia' : 'dias'}</Box>}
                </Box>
            )
        }
    ];

    const menu = (d) => [
        { rotulo: 'Ver em tela cheia', onClick: () => acoes.onTelaCheia(d) },
        { rotulo: 'Pedir reenvio', onClick: () => acoes.onAuditar(d, 'reenvio_solicitado') },
        { rotulo: 'Reprovar', onClick: () => acoes.onAuditar(d, 'reprovado'), perigo: true }
    ];

    const opcoesAbas = [
        { valor: 'fila', rotulo: 'Fila de análise', contagem: num(stats.pendentes) },
        { valor: 'colaboradores', rotulo: 'Participantes' },
        { valor: 'empresas', rotulo: 'Empresas' },
        { valor: 'vencimentos', rotulo: 'Vencimentos' }
    ];

    const contexto = `${num(stats.pendentes)} aguardando análise · ${num(stats.aprovados)} aprovados · ${num(stats.reenvio_solicitado)} com reenvio pedido · ${num(stats.reprovados)} reprovados`;

    const ficha = abaAtual === 'fila' && doc && (
        <SidePanel
            aberto
            largura={440}
            titulo={doc.titulo || 'Documento'}
            subtitulo={[doc.tipo_doc, doc.entidade_nome].filter(Boolean).join(' · ')}
            onFechar={() => setSelecionadoId(null)}
            secoes={[
                { titulo: 'Documento', conteudo: <Box sx={{ borderRadius: raio.controle, overflow: 'hidden' }}><VisualizadorDocumento key={doc.id} doc={doc} height={340} /></Box> },
                {
                    titulo: doc.tipo_entidade === 'empresa' ? 'Empresa' : 'Participante',
                    conteudo: (
                        <>
                            <Linha rotulo="Nome" valor={doc.entidade_nome || '—'} />
                            <Linha rotulo={doc.tipo_entidade === 'empresa' ? 'CNPJ' : 'CPF ou documento'} valor={doc.entidade_doc || '—'} />
                            <Linha rotulo="Enviado em" valor={data(doc.data_inclusao || doc.created_at)} />
                            {doc.cadastrado_em && <Linha rotulo="Cadastro" valor={data(doc.cadastrado_em)} />}
                        </>
                    )
                },
                ...(doc.tipo_entidade === 'pessoa' && doc.obrigatorios?.length ? [{
                    titulo: 'Documentos exigidos',
                    conteudo: <ChecklistObrigatorios obrigatorios={doc.obrigatorios} compacto />
                }] : []),
                {
                    titulo: 'O que conferir',
                    conteudo: (
                        <Box component="ul" sx={{ m: 0, pl: 2.5, color: t.apagado, fontSize: '0.875rem' }}>
                            <li>Foto nítida e dados legíveis</li>
                            <li>Assinatura ou CRM, no caso do ASO</li>
                            <li>Validade dentro do período do evento</li>
                        </Box>
                    )
                }
            ]}
            acoes={
                <>
                    <Button variante="principal" onClick={() => acoes.onAuditar(doc, 'aprovado')}>Aprovar</Button>
                    <Button onClick={() => acoes.onAuditar(doc, 'reenvio_solicitado')}>Pedir reenvio</Button>
                    <Button variante="perigo" onClick={() => acoes.onAuditar(doc, 'reprovado')}>Reprovar</Button>
                </>
            }
        />
    );

    const fila = (
        <>
            {selecionados.length > 0 && (
                <Box role="region" aria-label="Ações em lote" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, p: 1.5, mb: 1.5, borderRadius: raio.alerta, border: `1px solid ${t.regra}`, background: t.afundado }}>
                    <Box component="span" sx={{ fontWeight: 600, mr: 1, ...tabular }}>{selecionados.length} {selecionados.length === 1 ? 'selecionado' : 'selecionados'}</Box>
                    <Button variante="principal" onClick={() => acoes.onAuditarLote('aprovado')}>Aprovar</Button>
                    <Button onClick={() => acoes.onAuditarLote('reenvio_solicitado')}>Pedir reenvio</Button>
                    <Button variante="perigo" onClick={() => acoes.onAuditarLote('reprovado')}>Reprovar</Button>
                    <Button variante="secundario" onClick={() => onSelecionados([])} sx={{ ml: 'auto' }}>Limpar seleção</Button>
                </Box>
            )}
            <DataTable
                rotulo="Fila de análise de documentos"
                colunas={colunas}
                linhas={documentos}
                selecionada={selecionadoId}
                onSelecionar={(d) => setSelecionadoId(d.id)}
                acaoPrincipal={doc ? null : (d) => ({ rotulo: 'Aprovar', onClick: () => acoes.onAuditar(d, 'aprovado') })}
                menu={menu}
                vazio={<Box sx={{ color: t.apagado }}>{loading ? 'Carregando…' : search ? 'Nenhum documento encontrado com essa busca.' : 'Fila zero: todos os documentos enviados foram analisados.'}</Box>}
                sx={{ opacity: loading && documentos.length ? 0.6 : 1, transition: 'opacity .15s' }}
            />
            <Paginacao pagina={Number(page) || 0} porPagina={rowsPerPage} total={Number(totalCount) || 0} onPagina={onPage} />
        </>
    );

    return (
        <Box>
            <ModeloListaComFicha
                titulo="Documentos"
                contexto={contexto}
                filtros={
                    <>
                        <FilterChips rotulo="Seções de documentos" opcoes={opcoesAbas} valor={abaAtual} onChange={(v) => onAba(ABAS.indexOf(v))} />
                        {abaAtual === 'fila' && (
                            <Field aria-label="Buscar documento" placeholder="Buscar por nome, CPF, empresa, CNPJ ou documento" value={search}
                                onChange={(e) => onSearch(e.target.value)} sx={{ width: '100%', maxWidth: 560 }} />
                        )}
                    </>
                }
                tabela={abaAtual === 'fila' ? fila : <Cartao>{abas[abaAtual]}</Cartao>}
                ficha={ficha}
            />
            {abaAtual === 'fila' && filasPendentes && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 3 }}>{filasPendentes}</Box>
            )}
        </Box>
    );
};

export default DocumentosNzt;
