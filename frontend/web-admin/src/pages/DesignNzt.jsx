import React, { useState } from 'react';
import { Box } from '@mui/material';
import { direcao } from '../styles/tokens';
import {
    AppShell, EventBand, PageHeader, Button, Field, FilterChips, DataTable, SidePanel, UnsavedChangesBar,
    AlertItem, DeviceStatus, ProgressBar, EmptyState, ResultBand, Timeline, ShiftChart, Steps,
    Cartao, FrasePrincipal, Contador, ModeloVisao
} from '../components/nzt';

/**
 * /design — conferência dos componentes do guia visual NZT (docs/design/DESIGN_NZT.md).
 * Só existe em desenvolvimento (a rota não entra no build de produção). Dados fictícios.
 * Abra com ?direcao=nzt&tema=claro ou ?direcao=nzt&tema=escuro.
 */
const GRUPOS = [
    { titulo: 'Na portaria', itens: [{ rotulo: 'Check-in', caminho: '/checkin' }, { rotulo: 'Check-out', caminho: '/checkout' }, { rotulo: 'Fiscalização de áreas', caminho: '/fiscalizacao' }, { rotulo: 'Monitor', caminho: '/monitor' }] },
    { titulo: 'Pessoas', itens: [{ rotulo: 'Participantes', caminho: '/pessoas' }, { rotulo: 'Empresas', caminho: '/empresas', contador: 2 }, { rotulo: 'Documentos', caminho: '/auditoria', contador: 7 }, { rotulo: 'Veículos', caminho: '/veiculos' }] },
    { titulo: 'Gestão', itens: [{ rotulo: 'Visão do evento', caminho: '/design' }, { rotulo: 'Relatórios', caminho: '/reports' }, { rotulo: 'Produção', caminho: '/producao' }, { rotulo: 'Configurações', caminho: '/configuracoes' }] }
];

const EMPRESAS = [
    { id: 1, nome: 'Alfa Segurança', cnpj: '12.345.678/0001-90', vagas: '120 de 150', pendencias: 1 },
    { id: 2, nome: 'Beta Limpeza', cnpj: '98.765.432/0001-10', vagas: '48 de 50', pendencias: 0 },
    { id: 3, nome: 'Gama Som e Luz', cnpj: '11.222.333/0001-44', vagas: '30 de 80', pendencias: 3 }
];

const TURNO = Array.from({ length: 24 }, (_, h) => ({ hora: h, entradas: h >= 6 && h <= 16 ? Math.round(40 + 30 * Math.sin(h / 2)) : 4, saidas: h >= 10 && h <= 16 ? Math.round(20 + 15 * Math.cos(h)) : 2 }));

const Secao = ({ titulo, children }) => (
    <Box component="section" sx={{ mb: 5 }}>
        <Box component="h2" sx={{ fontFamily: '"Barlow Condensed", sans-serif', fontWeight: 600, fontSize: '1.75rem', m: 0, mb: 2 }}>{titulo}</Box>
        {children}
    </Box>
);

const DesignNzt = () => {
    const [filtro, setFiltro] = useState('todas');
    const [sel, setSel] = useState(1);
    const [alteracoes, setAlteracoes] = useState(3);
    const empresa = EMPRESAS.find((e) => e.id === sel);

    const trocar = (tema) => { window.location.search = `?direcao=nzt&tema=${tema}`; };

    return (
        <AppShell
            evento={{ nome: 'Sertanejo Série A' }}
            grupos={GRUPOS}
            ativo="/design"
            onNavegar={() => {}}
            operador={{ id: 'demo', nome: 'Operador de exemplo', turno: 'Turno 06:00–05:59' }}
            onSair={() => {}}
        >
            <PageHeader
                titulo="Componentes do guia"
                contexto={direcao.nzt
                    ? `Visual NZT, tema ${direcao.tema}. Dados fictícios.`
                    : 'Visual NZT desligado: use os botões ao lado para conferir os temas.'}
                acoes={<>
                    <Button onClick={() => trocar('claro')}>Tema claro</Button>
                    <Button variante="principal" onClick={() => trocar('escuro')}>Tema escuro</Button>
                </>}
            />

            <Secao titulo="Faixa do evento">
                <EventBand nome="Sertanejo Série A" cidade="Goiânia" dia={2} totalDias={4} data="01/12/2026" fechamento="06:00" restante="4 h 12 min" />
            </Secao>

            <Secao titulo="Modelo A: frase principal e gráfico do turno">
                <ModeloVisao
                    frase={<FrasePrincipal>312 pessoas dentro agora</FrasePrincipal>}
                    grafico={<ShiftChart dados={TURNO} inicioTurno={6} horaAtual={14} legenda="Entradas acima da linha, saídas abaixo. Pico às 11:00 com 70 entradas." />}
                    colunaEsquerda={<>
                        <AlertItem gravidade="negado" titulo="Leitor da Entrada B sem resposta" detalhe="Última passagem às 13:52" acao={{ rotulo: 'Diagnosticar', onClick: () => {} }} />
                        <AlertItem gravidade="pendente" titulo="7 documentos para analisar" detalhe="3 vencem amanhã" acao={{ rotulo: 'Ver pendências', onClick: () => {} }} />
                    </>}
                    colunaDireita={<Cartao titulo="Aparelhos">
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                            <DeviceStatus status="funcionando" ultimaPassagem="14:02" />
                            <DeviceStatus status="instavel" ultimaPassagem="13:40" />
                            <DeviceStatus status="sem_resposta" ultimaPassagem="13:52" />
                        </Box>
                    </Cartao>}
                />
            </Secao>

            <Secao titulo="Botões e campos">
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 3 }}>
                    <Button variante="principal">Nova empresa</Button>
                    <Button>Exportar</Button>
                    <Button variante="perigo">Excluir empresa</Button>
                    <Button variante="principal" carregando>Salvando</Button>
                    <Button disabled>Indisponível</Button>
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
                    <Field rotulo="Nome da empresa" placeholder="Ex.: Alfa Segurança" ajuda="Como aparece no crachá." />
                    <Field rotulo="Data de nascimento" type="date" erro="Preencha a data de nascimento para continuar." obrigatorio />
                    <Field rotulo="CNPJ" value="12.345.678/0001-90" somenteLeitura onChange={() => {}} />
                </Box>
            </Secao>

            <Secao titulo="Modelo B: lista com ficha">
                <FilterChips valor={filtro} onChange={setFiltro} opcoes={[{ valor: 'todas', rotulo: 'Todas', contagem: 3 }, { valor: 'pend', rotulo: 'Com pendência', contagem: 2 }]} sx={{ mb: 2 }} />
                <Box sx={{ display: 'flex', gap: 3, alignItems: 'flex-start' }}>
                    <DataTable
                        sx={{ flex: 1, minWidth: 0 }}
                        rotulo="Empresas"
                        colunas={[
                            { campo: 'nome', titulo: 'Empresa', render: (l) => <Box sx={{ fontWeight: 600 }}>{l.nome}</Box> },
                            { campo: 'cnpj', titulo: 'CNPJ', numerico: true },
                            { campo: 'vagas', titulo: 'Vagas usadas', numerico: true }
                        ]}
                        linhas={EMPRESAS}
                        selecionada={sel}
                        onSelecionar={(l) => setSel(l.id)}
                        acaoPrincipal={(l) => (l.pendencias ? { rotulo: 'Ver pendências', onClick: () => {} } : null)}
                        menu={() => [{ rotulo: 'Editar', onClick: () => {} }, { rotulo: 'Excluir', perigo: true, onClick: () => {} }]}
                    />
                    <SidePanel
                        aberto={!!empresa}
                        onFechar={() => setSel(null)}
                        titulo={empresa?.nome}
                        subtitulo={empresa?.cnpj}
                        secoes={[
                            { titulo: 'Vagas', conteudo: <><Box sx={{ mb: 1 }}>{empresa?.vagas}</Box><ProgressBar valor={parseInt(empresa?.vagas, 10)} maximo={parseInt(empresa?.vagas?.split(' de ')[1], 10)} rotulo="Vagas usadas" /></> },
                            { titulo: 'Pendências', conteudo: empresa?.pendencias ? `${empresa.pendencias} documento(s) para analisar` : 'Nenhuma pendência.' }
                        ]}
                        acoes={<><Button>Editar</Button><Button variante="principal">Abrir participantes</Button></>}
                    />
                </Box>
                <EmptyState frase="Nenhuma escala hoje." acao={{ rotulo: 'Criar escala', onClick: () => {} }} />
            </Secao>

            <Secao titulo="Modelo C: faixas de resultado, contadores e lista">
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 3 }}>
                    <ResultBand tipo="entrada" hora="14:02" />
                    <ResultBand tipo="saida" hora="14:03" />
                    <ResultBand tipo="negado" hora="14:05" />
                </Box>
                <Box sx={{ display: 'flex', gap: 4, mb: 3 }}>
                    <Contador valor="1.248" rotulo="Entradas hoje" />
                    <Contador valor="936" rotulo="Saídas hoje" />
                    <Contador valor="12" rotulo="Negados" />
                </Box>
                <Cartao titulo="Passagens">
                    <Timeline itens={[
                        { id: 1, hora: '14:02', titulo: 'Maria da Silva', detalhe: 'Entrada liberada · Alfa Segurança', dia: 'hoje' },
                        { id: 2, hora: '13:58', titulo: 'João Souza', detalhe: 'Saída registrada · Beta Limpeza', dia: 'hoje' },
                        { id: 3, hora: '23:41', titulo: 'Ana Lima', detalhe: 'Saída registrada · Gama Som e Luz', dia: 'ontem' }
                    ]} />
                </Cartao>
            </Secao>

            <Secao titulo="Etapas">
                <Steps etapas={['Seus dados', 'Foto do rosto', 'Função e dias', 'Revisão']} atual={1} />
            </Secao>

            <Secao titulo="Barra de alterações não salvas">
                <Button onClick={() => setAlteracoes((n) => n + 1)}>Simular alteração</Button>
                <UnsavedChangesBar quantidade={alteracoes} onDescartar={() => setAlteracoes(0)} onSalvar={() => setAlteracoes(0)} />
            </Secao>
        </AppShell>
    );
};

export default DesignNzt;
