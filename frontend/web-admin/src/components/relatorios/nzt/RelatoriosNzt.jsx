import React from 'react';
import { Box } from '@mui/material';
import { PageHeader, Cartao, Contador, FilterChips } from '../../nzt';
import { t, fonte, tabular } from '../../nzt/base';

/**
 * Peças de Relatórios no visual NZT (guia, modelo A sem faixa do evento):
 * cabeçalho com a frase do período, resumo do dia em frase principal + barra, e abas agrupadas
 * (Operação, Pessoas, Estrutura). Filtros, tabelas e exportações continuam os de Reports.jsx.
 */

export const GRUPOS_ABAS = [
    {
        titulo: 'Operação',
        abas: [
            { valor: 'diario', rotulo: 'Relatório diário' },
            { valor: 'ponto', rotulo: 'Ponto' },
            { valor: 'logs', rotulo: 'Logs de acesso' },
            { valor: 'sessoes', rotulo: 'Sessões de operador' },
            { valor: 'atendimento', rotulo: 'Atendimento' }
        ]
    },
    {
        titulo: 'Pessoas',
        abas: [
            { valor: 'diarias', rotulo: 'Diárias' },
            { valor: 'pulseiras', rotulo: 'Pulseiras' },
            { valor: 'empresa', rotulo: 'Por empresa' },
            { valor: 'funcao', rotulo: 'Por função' },
            { valor: 'status', rotulo: 'Por status' }
        ]
    },
    {
        titulo: 'Estrutura',
        abas: [
            { valor: 'area', rotulo: 'Por área' },
            { valor: 'leitor', rotulo: 'Por leitor' }
        ]
    }
];

const dataBr = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(iso || ''));
    if (!m) return '';
    return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}`;
};

/** Frase do período mostrada no cabeçalho */
export const frasePeriodo = ({ tab, dataReferencia, aoVivo, dateStart, dateEnd }) => {
    if (tab === 'diario') return `Dia ${dataBr(dataReferencia)}${aoVivo ? ', ao vivo' : ', fechamento gravado'}.`;
    return `De ${dataBr(dateStart)} a ${dataBr(dateEnd)}.`;
};

export const CabecalhoRelatorios = ({ contexto, exportacao }) => (
    <PageHeader titulo="Relatórios" contexto={contexto} acoes={exportacao} />
);

/** Resumo do relatório diário: frase principal, barra e contadores */
export const ResumoDiario = ({ totais = {}, cadastrados = 0 }) => {
    const total = Number(totais.total_colaboradores || cadastrados) || 0;
    const presentes = Number(totais.total_presentes) || 0;
    const saidas = Number(totais.total_finalizados) || 0;
    const ausentes = Number(totais.total_ausentes) || 0;
    const partes = [
        { valor: presentes, cor: t.entrada, rotulo: 'Presentes no evento' },
        { valor: saidas, cor: t.saida, rotulo: 'Saídas registradas' },
        { valor: ausentes, cor: t.afundado, rotulo: 'Não compareceram' }
    ];
    const soma = partes.reduce((s, p) => s + p.valor, 0) || 1;
    return (
        <Cartao sx={{ mb: 3 }}>
            <Box component="p" sx={{ m: 0, fontFamily: 'inherit' }}>
                <Box component="span" sx={{ fontFamily: fonte.condensada, fontWeight: 600, fontSize: { xs: '2.5rem', md: '3.5rem' }, lineHeight: 1, ...tabular }}>
                    {presentes.toLocaleString('pt-BR')}
                </Box>
                <Box component="span" sx={{ fontFamily: fonte.condensada, fontWeight: 600, fontSize: { xs: '1.5rem', md: '2rem' }, ml: 1 }}>
                    {presentes === 1 ? 'pessoa no evento' : 'pessoas no evento'} de {total.toLocaleString('pt-BR')} {total === 1 ? 'cadastrada' : 'cadastradas'}
                </Box>
            </Box>
            <Box role="img" aria-label={partes.map((p) => `${p.valor} ${p.rotulo.toLowerCase()}`).join(', ')}
                sx={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', background: t.afundado, mt: 3 }}>
                {partes.map((p) => p.valor > 0 && <Box key={p.rotulo} sx={{ width: `${(p.valor / soma) * 100}%`, background: p.cor, borderRight: `2px solid ${t.superficie}` }} />)}
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 3, md: 5 }, mt: 2.5 }}>
                <Contador valor={presentes.toLocaleString('pt-BR')} rotulo="Presentes no evento" cor={t.entrada} />
                <Contador valor={saidas.toLocaleString('pt-BR')} rotulo="Saídas registradas" cor={t.saida} />
                <Contador valor={ausentes.toLocaleString('pt-BR')} rotulo="Não compareceram" />
                <Contador valor={(totais.tempo_medio_formatado || '00h 00m').slice(0, 7)} rotulo="Tempo médio no evento" />
                <Contador valor={totais.horas_totais_formatado || '00h 00m'} rotulo={totais.total_a_conferir ? `Horas totais · ${totais.total_a_conferir} a conferir` : 'Horas totais'} />
            </Box>
        </Cartao>
    );
};

/** Abas agrupadas (Operação, Pessoas, Estrutura) no lugar da fileira de 12 abas */
export const AbasRelatorios = ({ valor, onChange }) => (
    <Box component="nav" aria-label="Relatórios" sx={{ display: 'grid', gap: 1.5, p: 2, borderBottom: `1px solid ${t.divisoria}` }}>
        {GRUPOS_ABAS.map((g) => (
            <Box key={g.titulo} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
                <Box component="span" sx={{ width: 84, flexShrink: 0, fontSize: '0.875rem', color: t.apagado }}>{g.titulo}</Box>
                <FilterChips rotulo={`Relatórios de ${g.titulo.toLowerCase()}`} opcoes={g.abas} valor={valor} onChange={onChange} />
            </Box>
        ))}
    </Box>
);
