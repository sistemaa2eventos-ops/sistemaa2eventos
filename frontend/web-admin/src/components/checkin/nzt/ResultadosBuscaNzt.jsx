import React from 'react';
import { Box, ButtonBase, LinearProgress } from '@mui/material';
import PessoaFoto from '../../common/PessoaFoto';
import { t, raio, foco } from '../../nzt/base';

/**
 * Pessoas encontradas pela busca do campo de leitura (visual NZT). Escolher abre a mesma ficha de
 * conferência de hoje; acaoExtra(pessoa) entra à direita (ex.: corrigir pulseira).
 */
const ResultadosBuscaNzt = ({ resultados = [], buscando, termo = '', onEscolher, acaoExtra }) => (
    <Box sx={{ mt: 1 }}>
        <Box sx={{ height: 3 }} aria-live="polite">
            {buscando && <LinearProgress aria-label="Buscando" sx={{ height: 3, borderRadius: 2, background: t.afundado, '& .MuiLinearProgress-bar': { background: t.entrada } }} />}
        </Box>
        {resultados.length > 0 ? (
            <Box component="section" aria-label="Pessoas encontradas" sx={{ mt: 1, background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, overflow: 'hidden' }}>
                <Box sx={{ px: 2, py: 1, fontSize: '0.8125rem', color: t.apagado, borderBottom: `1px solid ${t.regra}` }}>
                    {resultados.length === 1 ? '1 pessoa encontrada' : `${resultados.length} pessoas encontradas`}, em ordem alfabética
                </Box>
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, maxHeight: 320, overflowY: 'auto' }}>
                    {resultados.map((p) => (
                        <Box key={p.id} component="li" sx={{ display: 'flex', alignItems: 'center', borderBottom: `1px solid ${t.divisoria}`, pr: 1 }}>
                            <ButtonBase onClick={() => onEscolher(p)}
                                sx={{ flex: 1, minWidth: 0, minHeight: 56, px: 2, py: 1, gap: 1.5, justifyContent: 'flex-start', textAlign: 'left', color: t.tinta, '&:hover': { background: t.afundado }, ...foco }}>
                                <PessoaFoto src={p.foto_url} pessoaId={p.id} nome={p.nome} width={40} borderRadius="6px" borderWidth="0px" accentColor={t.regra} />
                                <Box sx={{ minWidth: 0 }}>
                                    <Box sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.nome}</Box>
                                    <Box sx={{ fontSize: '0.8125rem', color: t.apagado, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {[p.cpf || 'Sem CPF', p.funcao, p.numero_pulseira ? `pulseira #${p.numero_pulseira}` : null, p.empresa_nome || p.empresas?.nome].filter(Boolean).join(', ')}
                                    </Box>
                                </Box>
                            </ButtonBase>
                            {acaoExtra?.(p)}
                        </Box>
                    ))}
                </Box>
            </Box>
        ) : (
            termo.trim().length >= 2 && !buscando && (
                <Box sx={{ mt: 1, color: t.apagado }}>Ninguém encontrado para &quot;{termo}&quot;.</Box>
            )
        )}
    </Box>
);

export default ResultadosBuscaNzt;
