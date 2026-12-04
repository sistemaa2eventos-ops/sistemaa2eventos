import React, { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { ModeloListaComFicha, AlertItem, Button, Cartao, DataTable, Field, FilterChips, SidePanel } from '../../nzt';
import { t, tabular } from '../../nzt/base';
import { MODULOS } from '../../../hooks/useUsuarios';

/**
 * Operadores no visual NZT (guia, modelo B).
 * Só apresentação: a lista vem do useUsuarios e toda ação chama o mesmo handler da página
 * (editar permissões, convite, senha, aprovar, ativar/inativar, excluir e contas incompletas).
 * Os filtros de situação são feitos aqui, na lista que já veio (nenhuma chamada nova).
 */

const SITUACAO = {
    ativo: { rotulo: 'Ativo', cor: 'entrada' },
    pendente: { rotulo: 'Pendente', cor: 'saida' },
    inativo: { rotulo: 'Inativo', cor: 'apagado' }
};
const FILTROS = [
    { valor: 'todos', rotulo: 'Todos', filtro: () => true },
    { valor: 'ativo', rotulo: 'Ativos', filtro: (u) => (u.status || 'pendente') === 'ativo' },
    { valor: 'pendente', rotulo: 'Pendentes', filtro: (u) => (u.status || 'pendente') === 'pendente' },
    { valor: 'inativo', rotulo: 'Inativos', filtro: (u) => u.status === 'inativo' },
    { valor: 'senha', rotulo: 'Pediram nova senha', filtro: (u) => Boolean(u.senha_solicitada_em) }
];

const master = (u) => u.nivel_acesso === 'admin_master';
const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const Linha = ({ rotulo, valor, cor }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderBottom: `1px solid ${t.divisoria}`, '&:last-of-type': { borderBottom: 0 }, ...tabular }}>
        <Box component="span" sx={{ color: t.apagado }}>{rotulo}</Box>
        <Box component="span" sx={{ fontWeight: 600, color: cor || t.tinta, textAlign: 'right', overflowWrap: 'anywhere' }}>{valor}</Box>
    </Box>
);

const UsuariosNzt = ({ usuarios = [], orfaos = [], loading, search, onSearch, isAdmin, resendingId, acoes }) => {
    const [filtro, setFiltro] = useState('todos');
    const [selecionadoId, setSelecionadoId] = useState(null);

    const visiveis = useMemo(() => {
        const termo = semAcento(search.trim());
        const f = FILTROS.find((x) => x.valor === filtro).filtro;
        return usuarios.filter(f).filter((u) => !termo || semAcento(`${u.nome_completo} ${u.email}`).includes(termo));
    }, [usuarios, filtro, search]);

    const u = usuarios.find((x) => x.id === selecionadoId) || null;
    const podeGerir = (x) => isAdmin && !master(x);

    const eventosDe = (x) => {
        if (master(x)) return 'Acesso total';
        if (x.vinculo_tipo === 'global') return 'Todos os eventos';
        const n = (x.eventos_permitidos || []).length;
        return n ? `${n} ${n === 1 ? 'evento' : 'eventos'}` : 'Nenhum evento';
    };
    const situacao = (x) => SITUACAO[x.status || 'pendente'] || SITUACAO.pendente;

    const colunas = [
        {
            campo: 'nome_completo', titulo: 'Operador',
            render: (x) => (
                <Box sx={{ minWidth: 200 }}>
                    <Box sx={{ fontWeight: 600 }}>{x.nome_completo || x.email}</Box>
                    {x.email && x.email !== x.nome_completo && <Box sx={{ fontSize: '0.875rem', color: t.apagado, overflowWrap: 'anywhere' }}>{x.email}</Box>}
                </Box>
            )
        },
        { campo: 'cargo', titulo: 'Cargo', render: (x) => (master(x) ? 'Admin master' : 'Operador') },
        { campo: 'eventos', titulo: 'Eventos', render: (x) => <Box component="span" sx={{ whiteSpace: 'nowrap' }}>{eventosDe(x)}</Box> },
        {
            campo: 'status', titulo: 'Situação',
            render: (x) => {
                const s = situacao(x);
                return (
                    <Box>
                        <Box component="span" sx={{ color: t[s.cor], fontWeight: 600 }}>{s.rotulo}</Box>
                        {x.senha_solicitada_em && <Box sx={{ fontSize: '0.8125rem', color: t.saida }}>Pediu nova senha</Box>}
                        {!master(x) && x.senha_definida === false && <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>Aguardando definir senha</Box>}
                    </Box>
                );
            }
        }
    ];

    const menu = (x) => (!podeGerir(x) ? [] : [
        { rotulo: 'Editar permissões e eventos', onClick: () => acoes.onEditar(x) },
        { rotulo: 'Reenviar convite', onClick: () => acoes.onReenviarConvite(x) },
        { rotulo: 'Redefinir senha', onClick: () => acoes.onSenha(x) },
        ...(x.status !== 'pendente' ? [{ rotulo: x.status === 'ativo' ? 'Inativar' : 'Ativar', onClick: () => acoes.onAlternarStatus(x), perigo: x.status === 'ativo' }] : []),
        { rotulo: 'Excluir operador', onClick: () => acoes.onExcluir(x), perigo: true }
    ]);

    const acaoPrincipal = (x) => {
        if (u) return null;
        if (x.status === 'pendente') return { rotulo: 'Aprovar', onClick: () => acoes.onAprovar(x) };
        if (x.senha_solicitada_em && podeGerir(x)) return { rotulo: 'Redefinir senha', onClick: () => acoes.onSenha(x) };
        return podeGerir(x) ? { rotulo: 'Editar', onClick: () => acoes.onEditar(x) } : null;
    };

    const opcoes = FILTROS.map((f) => ({ valor: f.valor, rotulo: f.rotulo, contagem: usuarios.filter(f.filtro).length }))
        .filter((o) => o.valor !== 'senha' || o.contagem > 0);

    const orfaosAviso = isAdmin && orfaos.length > 0 && (
        <Cartao titulo="Contas incompletas" sx={{ width: '100%', mb: 1 }}>
            <Box component="p" sx={{ m: 0, mb: 2, color: t.apagado }}>
                Estes e-mails têm acesso antigo no servidor de autenticação, mas estão sem perfil. Conclua o cadastro como operador ou remova o registro.
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {orfaos.map((o) => (
                    <Box key={o.id} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                        <AlertItem sx={{ flex: 1, minWidth: 260 }} gravidade="pendente" titulo={o.email}
                            detalhe={[o.nome_completo, `criado em ${new Date(o.created_at).toLocaleDateString('pt-BR')}`, o.email_confirmado ? 'e-mail confirmado' : 'e-mail não confirmado'].filter(Boolean).join(' · ')}
                            acao={{ rotulo: 'Concluir cadastro', onClick: () => acoes.onConcluirOrfao(o) }} />
                        <Button variante="perigo" onClick={() => acoes.onRemoverOrfao(o)}>Remover registro</Button>
                    </Box>
                ))}
            </Box>
        </Cartao>
    );

    const permissoes = u && !master(u) ? MODULOS.filter((m) => (u.permissions || {})[m.key] === true) : [];

    return (
        <>
            <ModeloListaComFicha
                titulo="Operadores"
                contexto="Quem acessa o painel, em quais eventos e com quais permissões."
                acoes={<Button variante="principal" onClick={() => acoes.onNovo()}>Novo operador</Button>}
                filtros={
                    <>
                        {orfaosAviso}
                        <Field aria-label="Buscar operador" placeholder="Buscar por nome ou e-mail" value={search}
                            onChange={(e) => onSearch(e.target.value)} sx={{ width: { xs: '100%', md: 320 } }} />
                        <FilterChips rotulo="Filtrar operadores" opcoes={opcoes} valor={filtro} onChange={setFiltro} />
                    </>
                }
                tabela={
                    <DataTable
                        rotulo="Operadores"
                        colunas={colunas}
                        linhas={visiveis}
                        selecionada={selecionadoId}
                        onSelecionar={(x) => setSelecionadoId(x.id)}
                        acaoPrincipal={acaoPrincipal}
                        menu={menu}
                        vazio={<Box sx={{ color: t.apagado }}>{loading ? 'Carregando…' : 'Nenhum operador nesta situação.'}</Box>}
                    />
                }
                ficha={u && (
                    <SidePanel
                        aberto
                        titulo={u.nome_completo || u.email}
                        subtitulo={master(u) ? 'Admin master' : 'Operador'}
                        onFechar={() => setSelecionadoId(null)}
                        secoes={[
                            {
                                titulo: 'Conta',
                                conteudo: (
                                    <>
                                        <Linha rotulo="Situação" valor={situacao(u).rotulo} cor={t[situacao(u).cor]} />
                                        <Linha rotulo="E-mail" valor={u.email || '—'} />
                                        <Linha rotulo="Telefone" valor={u.telefone || '—'} />
                                        {!master(u) && <Linha rotulo="Senha" valor={u.senha_definida === false ? 'Ainda não definida' : 'Definida'} />}
                                        {u.senha_solicitada_em && <Linha rotulo="Pediu nova senha" valor={new Date(u.senha_solicitada_em).toLocaleString('pt-BR')} cor={t.saida} />}
                                    </>
                                )
                            },
                            {
                                titulo: 'Eventos',
                                conteudo: master(u) || u.vinculo_tipo === 'global' ? (
                                    <Box>{eventosDe(u)}</Box>
                                ) : (u.eventos_permitidos || []).length === 0 ? (
                                    <Box sx={{ color: t.apagado }}>Nenhum evento vinculado.</Box>
                                ) : (
                                    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                                        {u.eventos_permitidos.map((id) => <li key={id}>{acoes.nomeDoEvento(id)}</li>)}
                                    </Box>
                                )
                            },
                            {
                                titulo: 'Permissões',
                                conteudo: master(u) ? <Box>Todas as permissões</Box> : permissoes.length === 0 ? (
                                    <Box sx={{ color: t.apagado }}>Nenhuma permissão liberada.</Box>
                                ) : (
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                                        {permissoes.map((m) => (
                                            <Box key={m.key} component="span" sx={{ px: 1.25, py: 0.25, borderRadius: '20px', border: `1px solid ${t.bordaBotao}`, fontSize: '0.875rem' }}>{m.label}</Box>
                                        ))}
                                    </Box>
                                )
                            }
                        ]}
                        acoes={podeGerir(u) ? (
                            <>
                                {u.status === 'pendente'
                                    ? <Button variante="principal" onClick={() => acoes.onAprovar(u)}>Aprovar</Button>
                                    : <Button variante="principal" onClick={() => acoes.onEditar(u)}>Editar</Button>}
                                <Button carregando={resendingId === u.id} onClick={() => acoes.onReenviarConvite(u)}>Reenviar convite</Button>
                                <Button onClick={() => acoes.onSenha(u)}>Redefinir senha</Button>
                            </>
                        ) : undefined}
                    />
                )}
            />
        </>
    );
};

export default UsuariosNzt;
