import React, { useEffect, useMemo, useState } from 'react';
import { Box } from '@mui/material';
import api from '../../../services/api';
import { ModeloListaComFicha, Button, DataTable, SidePanel, ProgressBar, EmptyState } from '../../nzt';
import { t, fonte, raio, tabular, foco } from '../../nzt/base';
import { formatarCnpj } from '../../../utils/formatadores';

/**
 * Empresas no visual NZT (modelo B; telas 03 e 04 do guia).
 * Só apresentação: toda ação chama o mesmo handler da página (as janelas de editar, cotas, convite,
 * documentos, participantes, importar e a confirmação de excluir continuam as de hoje).
 * A ficha lê GET /empresas/:id/participantes-resumo, a mesma rota da janela de participantes.
 */

const iniciais = (nome = '') => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
const soDigitos = (v) => String(v || '').replace(/\D/g, '');
const num = (n) => (Number(n) || 0).toLocaleString('pt-BR');
const SITUACAO = { falta_anexar: 'não enviado', em_analise: 'em análise', reenvio_solicitado: 'com reenvio pedido', vencido: 'vencido', reprovado: 'reprovado' };
const LINK_CADASTRO = 'https://cadastro.nzt.app.br/register/';

const Selo = ({ nome, tamanho = 32 }) => (
    <Box aria-hidden sx={{ width: tamanho, height: tamanho, flexShrink: 0, borderRadius: raio.controle, background: t.afundado, color: t.tinta, display: 'grid', placeItems: 'center', fontFamily: fonte.condensada, fontWeight: 700, fontSize: tamanho > 40 ? '1.25rem' : '0.875rem' }}>
        {iniciais(nome)}
    </Box>
);

const Linha = ({ rotulo, valor, destaque }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 }, ...tabular }}>
        <Box component="span" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="span" sx={{ fontWeight: 600, color: destaque || t.tinta }}>{valor}</Box>
    </Box>
);

/** Ficha da empresa selecionada: equipe, link de cadastro e pendências */
const FichaEmpresa = ({ empresa, somenteLeitura, onFechar, acoes }) => {
    const [dados, setDados] = useState(null);
    const [erro, setErro] = useState(false);

    useEffect(() => {
        let vivo = true;
        setDados(null);
        setErro(false);
        api.get(`/empresas/${empresa.id}/participantes-resumo`)
            .then((r) => { if (vivo) setDados(r.data?.data || null); })
            .catch(() => { if (vivo) setErro(true); });
        return () => { vivo = false; };
    }, [empresa.id]);

    const r = dados?.resumo;
    const cota = Number(empresa.max_colaboradores) || 0;
    const pendentes = (dados?.participantes || []).filter((p) => p.pendente);
    const link = empresa.registration_token ? `${LINK_CADASTRO}${empresa.registration_token}` : null;

    const secoes = [
        {
            titulo: 'Link de cadastro da equipe',
            conteudo: link ? (
                <>
                    <Box sx={{ p: 1.25, borderRadius: raio.controle, background: t.afundado, color: t.apagado, fontSize: '0.875rem', overflowWrap: 'anywhere' }}>
                        {link.replace('https://', '')}
                    </Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                        <Button variante="principal" onClick={() => acoes.onConvidar(empresa)}>Enviar convite</Button>
                        <Button onClick={() => acoes.onCopiar(link, 'Link copiado.')}>Copiar link</Button>
                    </Box>
                </>
            ) : (
                <EmptyState sx={{ py: 0 }} frase="Esta empresa ainda não tem link." acao={{ rotulo: 'Gerar link', onClick: () => acoes.onConvidar(empresa) }} />
            )
        },
        {
            titulo: 'Equipe',
            conteudo: erro ? (
                <Box sx={{ color: t.apagado }}>Não foi possível carregar os números da equipe.</Box>
            ) : !r ? (
                <Box sx={{ color: t.apagado }}>Carregando…</Box>
            ) : (
                <>
                    {cota > 0 && (
                        <Box sx={{ mb: 1.5 }}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.75, ...tabular }}>
                                <span>Cadastros na cota</span>
                                <span><strong>{num(r.cadastrados)}</strong> <Box component="span" sx={{ color: t.apagado }}>de {num(cota)}</Box></span>
                            </Box>
                            <ProgressBar valor={r.cadastrados} maximo={cota} rotulo="Cadastros na cota" />
                        </Box>
                    )}
                    {!cota && <Linha rotulo="Cadastrados" valor={num(r.cadastrados)} />}
                    <Linha rotulo="Dentro agora" valor={num(r.dentro)} />
                    <Linha rotulo="Entraram hoje" valor={num(r.checkins_hoje)} />
                    <Linha rotulo="Com pulseira" valor={num(r.com_pulseira)} />
                    <Linha rotulo="Documentos pendentes" valor={num(r.pendentes_documentos)} destaque={r.pendentes_documentos ? t.saida : undefined} />
                    {r.bloqueados > 0 && <Linha rotulo="Bloqueados" valor={num(r.bloqueados)} destaque={t.negado} />}
                </>
            )
        }
    ];
    if (pendentes.length) {
        secoes.push({
            titulo: 'Pendências',
            conteudo: (
                <>
                    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                        {pendentes.slice(0, 5).map((p) => (
                            <Box component="li" key={p.id} sx={{ py: 0.5, fontSize: '0.875rem' }}>
                                {p.nome_completo}
                                <Box component="span" sx={{ color: t.apagado }}>, {(p.obrigatorios || []).filter((o) => o.situacao && o.situacao !== 'ok').map((o) => `${o.nome} ${SITUACAO[o.situacao] || 'pendente'}`).slice(0, 2).join(', ') || 'documento pendente'}</Box>
                            </Box>
                        ))}
                    </Box>
                    {pendentes.length > 5 && <Box sx={{ fontSize: '0.875rem', color: t.apagado, mt: 0.5 }}>e mais {pendentes.length - 5}</Box>}
                </>
            )
        });
    }

    return (
        <SidePanel
            onFechar={onFechar}
            avatar={<Selo nome={empresa.nome} tamanho={48} />}
            titulo={empresa.nome}
            subtitulo={[empresa.servico, empresa.responsavel ? `Responsável: ${empresa.responsavel}` : null].filter(Boolean).join('. ') || formatarCnpj(empresa.cnpj)}
            secoes={secoes}
            acoes={<>
                <Button variante="principal" onClick={() => acoes.onParticipantes(empresa)}>Ver participantes</Button>
                {!somenteLeitura && <Button onClick={() => acoes.onEditar(empresa)}>Editar</Button>}
            </>}
        />
    );
};

const EmpresasNzt = ({ empresas = [], loading, somenteLeitura, solicitacoesPendentes, eventoNome, acoes }) => {
    const [busca, setBusca] = useState('');
    const [fichaId, setFichaId] = useState(null);

    // Busca no navegador: a lista do evento já vem inteira da API
    const filtradas = useMemo(() => {
        const termo = busca.trim().toLowerCase();
        if (!termo) return empresas;
        const digitos = soDigitos(termo);
        return empresas.filter((e) =>
            (e.nome || '').toLowerCase().includes(termo) ||
            (e.responsavel || '').toLowerCase().includes(termo) ||
            (e.servico || '').toLowerCase().includes(termo) ||
            (digitos.length >= 3 && soDigitos(e.cnpj).includes(digitos)));
    }, [empresas, busca]);

    const empresaFicha = empresas.find((e) => e.id === fichaId) || null;
    const cotaTotal = empresas.reduce((s, e) => s + (Number(e.max_colaboradores) || 0), 0);
    const contexto = loading
        ? 'Carregando empresas…'
        : [
            `${num(empresas.length)} ${empresas.length === 1 ? 'empresa credenciada' : 'empresas credenciadas'}${eventoNome ? ` no ${eventoNome}` : ''}.`,
            cotaTotal ? `Cota base somada: ${num(cotaTotal)} vagas.` : null
        ].filter(Boolean).join(' ');

    const colunas = [
        {
            campo: 'nome', titulo: 'Empresa',
            render: (e) => (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 200 }}>
                    <Selo nome={e.nome} />
                    <Box sx={{ minWidth: 0 }}>
                        <Box sx={{ fontWeight: 600 }}>{e.nome}</Box>
                        {e.cnpj
                            ? <Box sx={{ fontSize: '0.875rem', color: t.apagado, ...tabular }}>{formatarCnpj(e.cnpj)}</Box>
                            : <Box sx={{ fontSize: '0.875rem', color: t.saida }}>CNPJ não informado</Box>}
                    </Box>
                </Box>
            )
        },
        { campo: 'responsavel', titulo: 'Responsável', render: (e) => e.responsavel || <Box component="span" sx={{ color: t.apagado }}>Não informado</Box> },
        { campo: 'max_colaboradores', titulo: 'Cota base', numerico: true, render: (e) => (Number(e.max_colaboradores) ? num(e.max_colaboradores) : <Box component="span" sx={{ color: t.apagado }}>Sem cota</Box>) }
    ];

    const menu = (e) => [
        { rotulo: 'Participantes', onClick: () => acoes.onParticipantes(e) },
        { rotulo: 'Documentos da empresa', onClick: () => acoes.onDocumentos(e) },
        { rotulo: 'Importar planilha', onClick: () => acoes.onImportar(e) },
        { rotulo: 'Exportar planilha', onClick: () => acoes.onExportar(e) },
        { rotulo: 'Cotas diárias', onClick: () => acoes.onCotas(e) },
        ...(!somenteLeitura ? [
            { rotulo: 'Editar empresa', onClick: () => acoes.onEditar(e) },
            { rotulo: 'Excluir empresa', perigo: true, onClick: () => acoes.onExcluir(e) }
        ] : [])
    ];

    return (
        <ModeloListaComFicha
            titulo="Empresas"
            contexto={contexto}
            acoes={<>
                {solicitacoesPendentes !== null && solicitacoesPendentes !== undefined && (
                    <Button onClick={acoes.onSolicitacoes}>
                        Pedidos das empresas
                        {solicitacoesPendentes > 0 && <Box component="span" sx={{ color: t.saida, ...tabular }}>{solicitacoesPendentes}</Box>}
                    </Button>
                )}
                <Button onClick={acoes.onBaixarModelo}>Baixar planilha modelo</Button>
                <Button onClick={acoes.onRegras}>Regras de remuneração</Button>
                {!somenteLeitura && <Button variante="principal" onClick={acoes.onNova}>Nova empresa</Button>}
            </>}
            filtros={
                <Box component="input" type="search" value={busca} onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por nome, CNPJ ou responsável" aria-label="Buscar empresa"
                    sx={{
                        flex: 1, minWidth: 220, minHeight: 44, px: 1.75, borderRadius: raio.controle,
                        border: `1px solid ${t.bordaCampo}`, background: t.superficie, color: t.tinta,
                        font: 'inherit', fontSize: '0.9375rem', outline: 'none',
                        '&::placeholder': { color: t.apagado }, ...foco
                    }} />
            }
            tabela={
                <DataTable
                    rotulo="Empresas do evento"
                    colunas={colunas}
                    linhas={filtradas}
                    selecionada={fichaId}
                    onSelecionar={(e) => setFichaId((atual) => (atual === e.id ? null : e.id))}
                    acaoPrincipal={(e) => ({ rotulo: 'Convidar', onClick: () => acoes.onConvidar(e) })}
                    menu={menu}
                    vazio={loading
                        ? <Box sx={{ color: t.apagado }}>Carregando empresas…</Box>
                        : busca
                            ? <EmptyState sx={{ py: 1 }} frase="Nenhuma empresa encontrada com essa busca." acao={{ rotulo: 'Limpar busca', onClick: () => setBusca('') }} />
                            : <EmptyState sx={{ py: 1 }} frase="Nenhuma empresa neste evento." acao={!somenteLeitura ? { rotulo: 'Nova empresa', onClick: acoes.onNova } : null} />}
                />
            }
            ficha={empresaFicha && (
                <FichaEmpresa key={empresaFicha.id} empresa={empresaFicha} somenteLeitura={somenteLeitura} onFechar={() => setFichaId(null)} acoes={acoes} />
            )}
        />
    );
};

export default EmpresasNzt;
