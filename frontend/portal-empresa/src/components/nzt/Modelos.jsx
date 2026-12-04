import React from 'react';
import { Box } from '@mui/material';
import PageHeader from './PageHeader';
import { t, fonte, raio } from './base';

/**
 * Modelos de tela do guia (seção 6). Cada página usa um deles dentro do AppShell.
 * (D. Formulário público fica no frontend/public-web.)
 */

/** Cartão neutro de seção: superfície, borda, raio 14px, sem sombra */
export const Cartao = ({ titulo, acoes, children, sx }) => (
    <Box component="section" sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, p: { xs: 2, md: 3 }, ...sx }}>
        {(titulo || acoes) && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}>
                {titulo && <Box component="h2" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 600, fontSize: '1.75rem', lineHeight: 1.1, color: t.tinta }}>{titulo}</Box>}
                {acoes}
            </Box>
        )}
        {children}
    </Box>
);

/** Frase principal ("312 pessoas dentro agora"): Barlow Condensed 64px */
export const FrasePrincipal = ({ children, sx }) => (
    <Box component="p" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 600, fontSize: { xs: '2.5rem', md: '4rem' }, lineHeight: 1, color: t.tinta, fontVariantNumeric: 'tabular-nums', ...sx }}>
        {children}
    </Box>
);

/**
 * A. Visão: faixa do evento + frase principal com gráfico + blocos em 2 colunas.
 * Largura máxima de leitura 1160px.
 */
export const ModeloVisao = ({ faixa, frase, grafico, colunaEsquerda, colunaDireita, cabecalho }) => (
    <Box sx={{ maxWidth: 1160, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
        {faixa}
        {cabecalho}
        {(frase || grafico) && <Cartao>{frase}{grafico && <Box sx={{ mt: 3 }}>{grafico}</Box>}</Cartao>}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 3 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{colunaEsquerda}</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>{colunaDireita}</Box>
        </Box>
    </Box>
);

/** B. Lista com ficha: cabeçalho + busca e chips + tabela (esquerda) + ficha lateral (direita) */
export const ModeloListaComFicha = ({ titulo, contexto, acoes, filtros, tabela, ficha }) => (
    <Box>
        <PageHeader titulo={titulo} contexto={contexto} acoes={acoes} />
        {filtros && <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 2 }}>{filtros}</Box>}
        <Box sx={{ display: 'flex', gap: 3, alignItems: 'flex-start' }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>{tabela}</Box>
            {ficha}
        </Box>
    </Box>
);

/**
 * C. Operação: cabeçalho com local/operador + campo de leitura grande + cartão de resultado com faixa
 * colorida + contadores + lista cronológica à direita. Usa a largura toda.
 */
export const ModeloOperacao = ({ cabecalho, leitura, resultado, contadores, lista }) => (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {cabecalho}
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' }, gap: 3, alignItems: 'start' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                {leitura}
                {resultado}
                {contadores && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 3 }}>{contadores}</Box>}
            </Box>
            {lista && <Cartao titulo="Passagens">{lista}</Cartao>}
        </Box>
    </Box>
);

/** Contador de apoio (número 34px condensado + rótulo) para o modelo C e o A */
export const Contador = ({ valor, rotulo, cor }) => (
    <Box>
        <Box sx={{ fontFamily: fonte.condensada, fontWeight: 600, fontSize: '2.125rem', lineHeight: 1, color: cor || t.tinta, fontVariantNumeric: 'tabular-nums' }}>{valor}</Box>
        <Box sx={{ fontSize: '0.875rem', color: t.apagado, mt: 0.5 }}>{rotulo}</Box>
    </Box>
);

/**
 * E. Configuração: cabeçalho "Configurando: {evento}" + navegação interna por grupo + seções em cartões
 * + barra de alterações não salvas.
 */
export const ModeloConfiguracao = ({ evento, titulo, navegacao, children, barra }) => (
    <Box>
        <PageHeader titulo={titulo} contexto={evento ? `Configurando: ${evento}` : undefined} />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '220px minmax(0, 1fr)' }, gap: 3, alignItems: 'start' }}>
            {navegacao && <Box component="nav" aria-label="Seções das configurações">{navegacao}</Box>}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, maxWidth: 880 }}>
                {children}
                {barra}
            </Box>
        </Box>
    </Box>
);
