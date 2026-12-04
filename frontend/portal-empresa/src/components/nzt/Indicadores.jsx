import React from 'react';
import { Box } from '@mui/material';
import Button from './Button';
import { t, raio, tabular, corDoEstado } from './base';

const ponto = (cor) => ({ width: 10, height: 10, borderRadius: '50%', background: cor, flexShrink: 0 });

/**
 * Alerta "Precisa de você" (guia, seção 5): ponto na cor da gravidade, título 600, uma linha de detalhe,
 * botão secundário com a ação que resolve. gravidade: 'negado' | 'pendente' | 'neutro'
 */
export const AlertItem = ({ gravidade = 'pendente', titulo, detalhe, acao, sx }) => (
    <Box sx={{ display: 'flex', flexWrap: { xs: 'wrap', sm: 'nowrap' }, alignItems: { xs: 'flex-start', sm: 'center' }, gap: 1.5, p: 2, background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.alerta, ...sx }}>
        <Box aria-hidden sx={{ ...ponto(corDoEstado[gravidade] || t.apagado), mt: { xs: '6px', sm: 0 } }} />
        <Box sx={{ flex: 1, minWidth: { xs: 'calc(100% - 30px)', sm: 0 } }}>
            <Box sx={{ fontWeight: 600, color: t.tinta }}>{titulo}</Box>
            {detalhe && <Box sx={{ fontSize: '0.875rem', color: t.apagado, mt: 0.25 }}>{detalhe}</Box>}
        </Box>
        {/* No celular o botão desce para a linha de baixo (o texto não fica espremido) */}
        {acao && <Button variante="secundario" onClick={acao.onClick} sx={{ ml: { xs: 3, sm: 0 } }}>{acao.rotulo}</Button>}
    </Box>
);

const STATUS = {
    funcionando: { rotulo: 'Funcionando', cor: 'ok' },
    instavel: { rotulo: 'Instável', cor: 'pendente' },
    sem_resposta: { rotulo: 'Sem resposta', cor: 'negado' }
};

/** Status de aparelho (guia, seção 5): um status só + "Última passagem 16:14" */
export const DeviceStatus = ({ status = 'funcionando', ultimaPassagem, sx }) => {
    const s = STATUS[status] || STATUS.sem_resposta;
    const cor = corDoEstado[s.cor];
    return (
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', ...sx }}>
            <Box aria-hidden sx={ponto(cor)} />
            <Box component="span" sx={{ color: cor, fontWeight: 600 }}>{s.rotulo}</Box>
            {ultimaPassagem && <Box component="span" sx={{ color: t.apagado, fontSize: '0.875rem', ...tabular }}>Última passagem {ultimaPassagem}</Box>}
        </Box>
    );
};

/**
 * Barra de progresso (guia, seção 5): trilho afundado 6–8px, preenchimento tinta (ou cor do evento);
 * acima de 90% vira laranja.
 */
export const ProgressBar = ({ valor = 0, maximo = 100, corEvento = false, rotulo, sx }) => {
    const pct = maximo > 0 ? Math.max(0, Math.min(100, (valor / maximo) * 100)) : 0;
    const cor = pct > 90 ? t.saida : corEvento ? t.primaria : t.tinta;
    return (
        <Box role="progressbar" aria-label={rotulo} aria-valuemin={0} aria-valuemax={maximo} aria-valuenow={valor}
            sx={{ height: 8, borderRadius: 4, background: t.afundado, overflow: 'hidden', ...sx }}>
            <Box sx={{ width: `${pct}%`, height: '100%', background: cor, borderRadius: 4, transition: 'width .3s' }} />
        </Box>
    );
};

/** Estado vazio (guia, seção 5): uma frase do que falta + o botão que resolve. */
export const EmptyState = ({ frase, acao, sx }) => (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 3, color: t.apagado, ...sx }}>
        <Box component="span">{frase}</Box>
        {acao && <Button variante="secundario" onClick={acao.onClick}>{acao.rotulo}</Button>}
    </Box>
);
