import React, { useState } from 'react';
import { Box } from '@mui/material';
import { useAudit } from '../../../hooks/useAudit';
import { ModeloListaComFicha, Button, Cartao, DataTable, Field, FilterChips, SidePanel } from '../../nzt';
import { t, raio, tabular } from '../../nzt/base';

/**
 * Auditoria e logs no visual NZT (guia, modelo B: linha = frase legível; ficha = detalhes técnicos).
 * Ações dos usuários usa o mesmo useAudit (GET /audit, mesmos filtros e paginação).
 * Logs técnicos: o mesmo componente de hoje (ConfigLogs), recebido pronto da página.
 */

const MODULOS = [
    { valor: '', rotulo: 'Todos' },
    { valor: 'USUARIOS', rotulo: 'Operadores' },
    { valor: 'PESSOAS', rotulo: 'Participantes' },
    { valor: 'DOCUMENTOS', rotulo: 'Documentos' },
    { valor: 'CHECKIN', rotulo: 'Operacional' }
];

const VERBO = {
    CREATE: 'Criou', INSERT: 'Criou', UPDATE: 'Alterou', DELETE: 'Excluiu', APPROVE: 'Aprovou', BLOCK: 'Bloqueou',
    UNBLOCK: 'Desbloqueou', RESET: 'Reiniciou', SYNC: 'Sincronizou', AUDIT: 'Conferiu', EXPORT: 'Exportou', IMPORT: 'Importou'
};
const OBJETO = {
    PERSON: 'participante', PESSOA: 'participante', PESSOAS: 'participantes', USER: 'operador', USUARIO: 'operador',
    EVENT: 'evento', EVENTO: 'evento', COMPANY: 'empresa', EMPRESA: 'empresa', PERMISSIONS: 'permissões',
    DOCUMENT: 'documento', DOCUMENTO: 'documento', DEVICE: 'leitor', DISPOSITIVO: 'leitor'
};
const FIXAS = { LOGIN: 'Entrou no painel', LOGOUT: 'Saiu do painel' };

const frase = (acao = '') => {
    const codigo = String(acao).toUpperCase();
    if (FIXAS[codigo]) return FIXAS[codigo];
    const [primeiro, ...resto] = codigo.split('_');
    if (VERBO[primeiro]) {
        const objeto = resto.map((p) => OBJETO[p] || p.toLowerCase()).join(' ');
        return `${VERBO[primeiro]} ${objeto}`.trim();
    }
    const texto = codigo.replace(/_/g, ' ').toLowerCase();
    return texto.charAt(0).toUpperCase() + texto.slice(1);
};
const alvoDe = (d) => (d && typeof d === 'object' ? (d.nome || d.nome_completo || d.titulo || d.placa || d.email || null) : null);
const corDe = (acao = '') => (acao.includes('DELETE') ? t.negado : acao.includes('BLOCK') || acao.includes('RESET') ? t.saida : t.tinta);
const quando = (v) => (v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
const num = (n) => (Number(n) || 0).toLocaleString('pt-BR');

const Linha = ({ rotulo, valor }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 }, ...tabular }}>
        <Box component="span" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="span" sx={{ fontWeight: 600, textAlign: 'right', overflowWrap: 'anywhere' }}>{valor}</Box>
    </Box>
);

/** Baixa as linhas desta página em CSV (substitui o botão de exportar da grade antiga) */
const baixarCsv = (logs) => {
    const cab = ['Data e hora', 'Operador', 'E-mail', 'Módulo', 'Ação', 'Alvo', 'Detalhes'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const linhas = logs.map((l) => [quando(l.created_at), l.usuario_nome || 'Sistema', l.usuario_email, l.recurso, l.acao, l.recurso_id, JSON.stringify(l.detalhes ?? '')].map(esc).join(';'));
    const blob = new Blob(['﻿' + [cab.map(esc).join(';'), ...linhas].join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `auditoria_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
};

const AcoesUsuarios = ({ secoes }) => {
    const { logs, loading, pagination, filters, handleFilterChange, fetchLogs, eventoId } = useAudit();
    const [selecionadoId, setSelecionadoId] = useState(null);
    const l = logs.find((x) => x.id === selecionadoId) || null;

    if (!eventoId) {
        return <ModeloListaComFicha titulo="Auditoria e logs" contexto="Escolha um evento no menu para ver a auditoria." filtros={secoes} tabela={null} />;
    }

    const colunas = [
        { campo: 'created_at', titulo: 'Quando', numerico: true, render: (x) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{quando(x.created_at)}</Box> },
        {
            campo: 'acao', titulo: 'O que aconteceu',
            render: (x) => {
                const alvo = alvoDe(x.detalhes);
                return (
                    <Box sx={{ minWidth: 220 }}>
                        <Box sx={{ fontWeight: 600, color: corDe(x.acao) }}>{frase(x.acao)}{alvo ? `: ${alvo}` : ''}</Box>
                        <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>{x.recurso || '—'}</Box>
                    </Box>
                );
            }
        },
        {
            campo: 'usuario_nome', titulo: 'Quem',
            render: (x) => (
                <Box sx={{ minWidth: 140 }}>
                    <Box sx={{ fontWeight: 600 }}>{x.usuario_nome || 'Sistema'}</Box>
                    {x.usuario_email && <Box sx={{ fontSize: '0.8125rem', color: t.apagado, overflowWrap: 'anywhere' }}>{x.usuario_email}</Box>}
                </Box>
            )
        }
    ];

    const pagina = pagination.page || 1;
    const paginas = pagination.pages || 1;

    return (
        <ModeloListaComFicha
            titulo="Auditoria e logs"
            contexto={`Quem fez o quê no painel. ${num(pagination.total)} ${pagination.total === 1 ? 'registro' : 'registros'} com estes filtros.`}
            acoes={
                <>
                    <Button onClick={() => fetchLogs(pagina)} carregando={loading}>Atualizar</Button>
                    <Button onClick={() => baixarCsv(logs)} disabled={!logs.length}>Baixar CSV desta página</Button>
                </>
            }
            filtros={
                <>
                    {secoes}
                    <FilterChips rotulo="Filtrar por módulo" opcoes={MODULOS} valor={filters.recurso} onChange={(v) => handleFilterChange({ recurso: v })} />
                    <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                        <Field rotulo="De" type="date" value={filters.data_inicio} onChange={(e) => handleFilterChange({ data_inicio: e.target.value })} sx={{ width: 180 }} />
                        <Field rotulo="Até" type="date" value={filters.data_fim} onChange={(e) => handleFilterChange({ data_fim: e.target.value })} sx={{ width: 180 }} />
                    </Box>
                </>
            }
            tabela={
                <>
                    <DataTable
                        rotulo="Ações dos usuários"
                        colunas={colunas}
                        linhas={logs}
                        selecionada={selecionadoId}
                        onSelecionar={(x) => setSelecionadoId(x.id)}
                        vazio={<Box sx={{ color: t.apagado }}>{loading ? 'Carregando…' : 'Nenhuma ação registrada com estes filtros.'}</Box>}
                        sx={{ opacity: loading && logs.length ? 0.6 : 1, transition: 'opacity .15s' }}
                    />
                    {paginas > 1 && (
                        <Box component="nav" aria-label="Páginas" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1.5, mt: 2, ...tabular }}>
                            <Box component="span" sx={{ color: t.apagado, fontSize: '0.875rem' }}>Página {pagina} de {paginas}</Box>
                            <Button disabled={pagina <= 1} onClick={() => fetchLogs(pagina - 1)}>Anterior</Button>
                            <Button disabled={pagina >= paginas} onClick={() => fetchLogs(pagina + 1)}>Próxima</Button>
                        </Box>
                    )}
                </>
            }
            ficha={l && (
                <SidePanel
                    aberto
                    largura={400}
                    titulo={frase(l.acao)}
                    subtitulo={quando(l.created_at)}
                    onFechar={() => setSelecionadoId(null)}
                    secoes={[
                        {
                            titulo: 'Registro',
                            conteudo: (
                                <>
                                    <Linha rotulo="Quem" valor={l.usuario_nome || 'Sistema'} />
                                    {l.usuario_email && <Linha rotulo="E-mail" valor={l.usuario_email} />}
                                    <Linha rotulo="Módulo" valor={l.recurso || '—'} />
                                    <Linha rotulo="Código da ação" valor={l.acao || '—'} />
                                    <Linha rotulo="Identificador do alvo" valor={l.recurso_id || '—'} />
                                    {l.ip && <Linha rotulo="Endereço IP" valor={l.ip} />}
                                </>
                            )
                        },
                        {
                            titulo: 'Detalhes técnicos',
                            conteudo: (
                                <Box component="pre" sx={{ m: 0, p: 1.5, borderRadius: raio.controle, background: t.afundado, fontSize: '0.8125rem', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 360, overflowY: 'auto', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}>
                                    {l.detalhes ? JSON.stringify(l.detalhes, null, 2) : 'Sem detalhes.'}
                                </Box>
                            )
                        }
                    ]}
                />
            )}
        />
    );
};

const AuditoriaLogsNzt = ({ aba, onAba, logsTecnicos }) => {
    const secoes = (
        <Box sx={{ width: '100%' }}>
            <FilterChips rotulo="Seções" valor={aba} onChange={onAba}
                opcoes={[{ valor: 'acoes', rotulo: 'Ações dos usuários' }, { valor: 'tecnicos', rotulo: 'Logs técnicos' }]} />
        </Box>
    );
    if (aba === 'acoes') return <AcoesUsuarios secoes={secoes} />;
    return (
        <ModeloListaComFicha
            titulo="Auditoria e logs"
            contexto="Registros técnicos do servidor."
            filtros={secoes}
            tabela={<Cartao>{logsTecnicos}</Cartao>}
        />
    );
};

export default AuditoriaLogsNzt;
