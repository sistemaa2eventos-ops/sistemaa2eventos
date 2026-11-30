import React from 'react';
import { Box, LinearProgress, Typography } from '@mui/material';
import { cores, fontes, raios, sombras, tamanhos, tom } from '../../styles/tokens';

/**
 * Faixa de indicadores do dashboard: um único cartão com uma coluna por indicador, separadas por
 * divisória de 1px. Fica sempre em UMA linha:
 *  - cabe na largura: as colunas dividem o espaço igualmente;
 *  - não cabe (celular, tablet em pé): a faixa rola na horizontal, com encaixe por coluna.
 * O tamanho do número e o espaçamento seguem a largura da própria faixa (container query),
 * então o menu aberto ou recolhido não muda o arranjo. Em faixa estreita (colunas com menos de
 * ~150 px) o ícone sobe para cima do rótulo, e o rótulo usa a largura inteira da coluna.
 *
 * itens: [{ chave, titulo, valor, icone, cor, rodape?, progresso? }]
 */
const LARGURA_MINIMA_COLUNA = 120; // px; abaixo disso, a faixa rola

const transicao = '150ms cubic-bezier(0.4, 0, 0.2, 1)';

const FaixaIndicadores = ({ itens = [], rotulo = 'Indicadores do evento' }) => (
    <Box
        component="section"
        aria-label={rotulo}
        sx={{
            containerType: 'inline-size',
            bgcolor: cores.superficie,
            border: `1px solid ${cores.borda}`,
            borderRadius: raios.cartao,
            boxShadow: sombras.cartao,
            overflow: 'hidden',
            mb: { xs: 2, md: 3 }
        }}
    >
        <Box
            role="list"
            tabIndex={0}
            sx={{
                display: 'grid',
                gridAutoFlow: 'column',
                gridAutoColumns: `minmax(${LARGURA_MINIMA_COLUNA}px, 1fr)`,
                overflowX: 'auto',
                overscrollBehaviorX: 'contain',
                scrollSnapType: 'x mandatory',
                scrollbarWidth: 'thin',
                scrollbarColor: `${cores.borda} transparent`,
                '&:focus-visible': { outline: `2px solid ${cores.primaria}`, outlineOffset: -2 },
                // Variáveis de tamanho por largura da faixa
                '--nzt-faixa-px': '12px',
                '--nzt-faixa-py': '12px',
                '--nzt-faixa-numero': tamanhos.xxl,
                '--nzt-faixa-icone': '28px',
                '--nzt-faixa-cabecalho': 'column-reverse', // estreita: ícone em cima, rótulo embaixo
                '@container (min-width: 900px)': {
                    '--nzt-faixa-px': '16px',
                    '--nzt-faixa-py': '16px',
                    '--nzt-faixa-numero': '1.75rem'
                },
                '@container (min-width: 1050px)': {
                    '--nzt-faixa-cabecalho': 'row' // larga: rótulo à esquerda, ícone à direita
                },
                '@container (min-width: 1300px)': {
                    '--nzt-faixa-px': '20px',
                    '--nzt-faixa-numero': tamanhos.display,
                    '--nzt-faixa-icone': '32px'
                }
            }}
        >
            {itens.map((item, i) => {
                const cor = item.cor || cores.primaria;
                return (
                    <Box
                        key={item.chave || i}
                        role="listitem"
                        sx={{
                            minWidth: 0,
                            px: 'var(--nzt-faixa-px)',
                            py: 'var(--nzt-faixa-py)',
                            borderLeft: i === 0 ? 'none' : `1px solid ${cores.borda}`,
                            scrollSnapAlign: 'start',
                            display: 'flex',
                            flexDirection: 'column',
                            transition: `background-color ${transicao}`,
                            '&:hover': { bgcolor: tom(cores.primaria, 0.04) }
                        }}
                    >
                        {/* Rótulo sempre com altura de 2 linhas: os números ficam alinhados entre as colunas */}
                        <Box sx={{ display: 'flex', flexDirection: 'var(--nzt-faixa-cabecalho)', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
                            <Typography
                                component="div"
                                sx={{
                                    color: cores.textoSecundario,
                                    fontSize: tamanhos.xs,
                                    fontWeight: 600,
                                    lineHeight: 1.3,
                                    minHeight: '2.6em',
                                    minWidth: 0,
                                    alignSelf: 'stretch',
                                    display: '-webkit-box',
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: 'vertical',
                                    overflow: 'hidden'
                                }}
                            >
                                {item.titulo}
                            </Typography>
                            {item.icone && (
                                <Box
                                    aria-hidden
                                    sx={{
                                        flexShrink: 0,
                                        width: 'var(--nzt-faixa-icone)',
                                        height: 'var(--nzt-faixa-icone)',
                                        borderRadius: raios.controle,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        bgcolor: tom(cor, 0.12),
                                        color: cor,
                                        '& svg': { fontSize: 18 }
                                    }}
                                >
                                    {item.icone}
                                </Box>
                            )}
                        </Box>

                        <Typography
                            component="div"
                            sx={{
                                color: cores.textoForte,
                                fontFamily: fontes.titulo,
                                fontSize: 'var(--nzt-faixa-numero)',
                                fontWeight: 700,
                                lineHeight: 1.15,
                                letterSpacing: '-0.02em',
                                mt: 0.75,
                                fontVariantNumeric: 'tabular-nums',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                            }}
                        >
                            {item.valor}
                        </Typography>

                        {typeof item.progresso === 'number' && (
                            <LinearProgress
                                variant="determinate"
                                value={Math.max(0, Math.min(100, item.progresso))}
                                aria-label={`${item.titulo}: ${Math.round(item.progresso)}%`}
                                sx={{ mt: 1, height: 4, borderRadius: raios.pilula, bgcolor: tom(cores.textoSecundario, 0.12), '& .MuiLinearProgress-bar': { bgcolor: cor } }}
                            />
                        )}

                        {item.rodape && (
                            <Typography component="div" sx={{ color: cores.textoSecundario, fontSize: tamanhos.xs, lineHeight: 1.3, mt: 0.75 }}>
                                {item.rodape}
                            </Typography>
                        )}
                    </Box>
                );
            })}
        </Box>
    </Box>
);

export default FaixaIndicadores;
