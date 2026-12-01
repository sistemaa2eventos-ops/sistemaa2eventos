import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
    Alert, Autocomplete, Box, Button, Chip, Divider, Grid, Link, Skeleton, Stack, TextField, Typography
} from '@mui/material';
import {
    Add as AddIcon,
    Badge as FuncaoIcon,
    Groups as TodasIcon,
    Watch as PulseiraIcon
} from '@mui/icons-material';
import { useSnackbar } from 'notistack';
import api from '../../services/api';
import GlassCard from '../common/GlassCard';
import NeonButton from '../common/NeonButton';
import { useConfirmacao } from '../../contexts/ConfirmacaoContext';
import { botaoSecundario, cores, raios, tamanhos, tom } from '../../styles/tokens';

/**
 * Configurações > Áreas: quem entra em cada área.
 * Regra única (backend: modules/areas/areasAcesso.service):
 *  - com pulseira: só as áreas do tipo de pulseira (Configurações > Pulseiras);
 *  - sem pulseira: as áreas da função (esta tela), liberadas pelo rosto.
 */
const TODAS = '*';
const normalizar = (f) => String(f || '').trim().replace(/\s+/g, ' ').toUpperCase();
const chaveRegras = (mapa) => JSON.stringify(Object.keys(mapa).sort().map(f => [f, [...mapa[f]].sort()]));

const AreasPorFuncao = ({ areas = [] }) => {
    const { enqueueSnackbar } = useSnackbar();
    const confirmar = useConfirmacao();
    const [carregando, setCarregando] = React.useState(true);
    const [erro, setErro] = React.useState(null);
    const [salvando, setSalvando] = React.useState(false);
    const [resumo, setResumo] = React.useState(null);
    const [regras, setRegras] = React.useState({});      // função → [area_id]
    const [originais, setOriginais] = React.useState({});
    const [novaFuncao, setNovaFuncao] = React.useState('');
    const [extras, setExtras] = React.useState([]);       // funções adicionadas à mão (ainda sem regra)

    const aplicar = React.useCallback((dados) => {
        const mapa = { [TODAS]: dados.todas_funcoes?.area_ids || [] };
        for (const f of dados.funcoes || []) mapa[f.funcao] = f.area_ids || [];
        setResumo(dados);
        setRegras(mapa);
        setOriginais(mapa);
        setExtras([]);
    }, []);

    const carregar = React.useCallback(async () => {
        try {
            setCarregando(true);
            setErro(null);
            const r = await api.get('/config/areas/regras-acesso');
            aplicar(r.data?.data || {});
        } catch (e) {
            setErro(e.response?.data?.error || 'Não foi possível carregar as áreas por função.');
        } finally {
            setCarregando(false);
        }
    }, [aplicar]);

    React.useEffect(() => { carregar(); }, [carregar]);

    const nomeArea = React.useMemo(() => new Map(areas.map(a => [a.id, a.nome_area])), [areas]);
    const alterado = chaveRegras(regras) !== chaveRegras(originais);

    const linhas = React.useMemo(() => {
        const daLista = (resumo?.funcoes || []).map(f => ({ ...f, extra: false }));
        const conhecidas = new Set(daLista.map(f => f.funcao));
        const manuais = extras.filter(f => !conhecidas.has(f)).map(funcao => ({ funcao, total: 0, sem_pulseira: 0, extra: true }));
        return [...daLista, ...manuais];
    }, [resumo, extras]);

    const mudarAreas = (funcao, ids) => setRegras(r => ({ ...r, [funcao]: ids }));

    const adicionarFuncao = () => {
        const f = normalizar(novaFuncao);
        if (!f || f === TODAS) return;
        if (f.length > 100) return enqueueSnackbar('Função com no máximo 100 caracteres.', { variant: 'warning' });
        if (!(f in regras)) {
            setExtras(x => [...x, f]);
            setRegras(r => ({ ...r, [f]: [] }));
        }
        setNovaFuncao('');
    };

    const salvar = async () => {
        // Quem perde área sai dos leitores dela: confirmar com o que muda
        const perdas = [];
        for (const [funcao, antes] of Object.entries(originais)) {
            const agora = new Set(regras[funcao] || []);
            const saem = antes.filter(id => !agora.has(id)).map(id => nomeArea.get(id) || 'Área');
            if (saem.length) perdas.push(`${funcao === TODAS ? 'Todas as funções' : funcao}: ${saem.join(', ')}`);
        }
        if (perdas.length && !(await confirmar({
            titulo: 'Remover áreas',
            mensagem: `Quem está sem pulseira nestas funções sai dos leitores destas áreas em instantes:\n${perdas.join('\n')}\n\nContinuar?`,
            textoConfirmar: 'Remover e salvar'
        }))) return;

        try {
            setSalvando(true);
            const corpo = Object.entries(regras)
                .filter(([, ids]) => ids.length > 0)
                .map(([funcao, area_ids]) => ({ funcao, area_ids }));
            const r = await api.put('/config/areas/regras-acesso', { regras: corpo });
            aplicar(r.data?.data || {});
            enqueueSnackbar('Áreas por função salvas. Os leitores são atualizados em instantes.', { variant: 'success' });
        } catch (e) {
            enqueueSnackbar(`Não foi possível salvar as áreas por função: ${e.response?.data?.error || e.message}`, { variant: 'error' });
        } finally {
            setSalvando(false);
        }
    };

    const seletorAreas = (funcao, rotulo) => (
        <Autocomplete
            multiple
            disableCloseOnSelect
            options={areas.map(a => a.id)}
            getOptionLabel={(id) => nomeArea.get(id) || 'Área removida'}
            value={regras[funcao] || []}
            onChange={(_, ids) => mudarAreas(funcao, ids)}
            disabled={salvando || resumo?.migration_pendente}
            noOptionsText="Nenhuma área cadastrada"
            renderTags={(ids, getTagProps) => ids.map((id, i) => (
                <Chip
                    {...getTagProps({ index: i })}
                    key={id}
                    size="small"
                    label={nomeArea.get(id) || 'Área removida'}
                    sx={{ borderRadius: raios.controle, bgcolor: tom(cores.primaria, 0.12), color: cores.primaria, border: `1px solid ${cores.primaria}40` }}
                />
            ))}
            renderInput={(params) => (
                <TextField
                    {...params}
                    size="small"
                    placeholder={(regras[funcao] || []).length ? '' : 'Só a área geral'}
                    inputProps={{ ...params.inputProps, 'aria-label': `Áreas de ${rotulo}` }}
                />
            )}
        />
    );

    const cabecalhoLinha = (icone, titulo, detalhe) => (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
            <Box aria-hidden sx={{ width: 32, height: 32, flexShrink: 0, borderRadius: raios.controle, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: tom(cores.primaria, 0.12), color: cores.primaria, '& svg': { fontSize: 18 } }}>
                {icone}
            </Box>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontSize: tamanhos.md, fontWeight: 600, color: cores.textoForte, overflowWrap: 'anywhere' }}>{titulo}</Typography>
                <Typography sx={{ fontSize: tamanhos.xs, color: cores.textoSecundario }}>{detalhe}</Typography>
            </Box>
        </Stack>
    );

    return (
        <GlassCard sx={{ p: { xs: 2, md: 3 } }} component="section" aria-labelledby="titulo-areas-funcao">
            <Typography id="titulo-areas-funcao" component="h2" sx={{ fontSize: tamanhos.xl, fontWeight: 700, color: cores.textoForte, letterSpacing: '-0.01em' }}>
                Quem entra em cada área
            </Typography>
            <Typography sx={{ mt: 0.5, fontSize: tamanhos.sm, color: cores.textoSecundario, maxWidth: '75ch' }}>
                Os leitores faciais e o check-in por área seguem uma regra só. Não há liberação avulsa por pessoa: para uma exceção, crie uma função própria.
            </Typography>

            <Grid container spacing={2} sx={{ mt: 1 }}>
                <Grid item xs={12} md={6}>
                    <Box sx={{ p: 1.5, height: '100%', borderRadius: raios.controle, border: `1px solid ${cores.borda}` }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                            <PulseiraIcon sx={{ fontSize: 18, color: cores.primaria }} aria-hidden />
                            <Typography sx={{ fontSize: tamanhos.md, fontWeight: 600, color: cores.texto }}>Com pulseira</Typography>
                        </Stack>
                        <Typography sx={{ mt: 0.5, fontSize: tamanhos.sm, color: cores.textoSecundario }}>
                            Só as áreas do tipo de pulseira, em{' '}
                            <Link component={RouterLink} to="/config/pulseiras" sx={{ color: cores.primaria }}>Configurações › Pulseiras</Link>.
                            A função não soma áreas a quem tem pulseira.
                        </Typography>
                    </Box>
                </Grid>
                <Grid item xs={12} md={6}>
                    <Box sx={{ p: 1.5, height: '100%', borderRadius: raios.controle, border: `1px solid ${cores.borda}` }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                            <FuncaoIcon sx={{ fontSize: 18, color: cores.primaria }} aria-hidden />
                            <Typography sx={{ fontSize: tamanhos.md, fontWeight: 600, color: cores.texto }}>Sem pulseira</Typography>
                        </Stack>
                        <Typography sx={{ mt: 0.5, fontSize: tamanhos.sm, color: cores.textoSecundario }}>
                            As áreas da função do cadastro, abaixo, liberadas pelo rosto. Salvar o cadastro com a função já atualiza os leitores.
                        </Typography>
                    </Box>
                </Grid>
            </Grid>

            {carregando && (
                <Stack spacing={1.5} sx={{ mt: 3 }}>
                    {[0, 1, 2].map(i => <Skeleton key={i} variant="rounded" height={56} />)}
                </Stack>
            )}

            {!carregando && erro && (
                <Alert severity="error" sx={{ mt: 3 }} action={<Button color="inherit" size="small" onClick={carregar}>Tentar de novo</Button>}>
                    {erro}
                </Alert>
            )}

            {!carregando && !erro && resumo && (
                <>
                    {resumo.migration_pendente && (
                        <Alert severity="warning" sx={{ mt: 3 }}>
                            Aplique a migration 20261201_areas_por_funcao.sql no Supabase para liberar áreas por função. Até lá, só a pulseira libera área restrita.
                        </Alert>
                    )}

                    <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 3 }}>
                        <Chip size="small" label={`${resumo.sem_pulseira} de ${resumo.total_participantes} participantes sem pulseira`} sx={{ borderRadius: raios.controle }} />
                        {resumo.sem_funcao_sem_pulseira > 0 && (
                            <Chip
                                size="small"
                                label={`${resumo.sem_funcao_sem_pulseira} sem pulseira e sem função: só a área geral`}
                                sx={{ borderRadius: raios.controle, bgcolor: tom(cores.alerta, 0.12), color: cores.alerta, border: `1px solid ${cores.alerta}40` }}
                            />
                        )}
                    </Stack>

                    {areas.length === 0 && (
                        <Alert severity="info" sx={{ mt: 2 }}>Crie as áreas na tabela acima antes de definir as funções.</Alert>
                    )}

                    <Box sx={{ mt: 2, border: `1px solid ${cores.borda}`, borderRadius: raios.cartao }}>
                        <Grid container alignItems="center" spacing={{ xs: 1, md: 2 }} sx={{ p: 2, bgcolor: tom(cores.primaria, 0.04), borderTopLeftRadius: raios.cartao, borderTopRightRadius: raios.cartao }}>
                            <Grid item xs={12} md={4}>
                                {cabecalhoLinha(<TodasIcon />, 'Todas as funções', 'Vale para todos os participantes sem pulseira')}
                            </Grid>
                            <Grid item xs={12} md={8}>{seletorAreas(TODAS, 'todas as funções')}</Grid>
                        </Grid>

                        {linhas.map((f) => (
                            <React.Fragment key={f.funcao}>
                                <Divider />
                                <Grid container alignItems="center" spacing={{ xs: 1, md: 2 }} sx={{ p: 2 }}>
                                    <Grid item xs={12} md={4}>
                                        {cabecalhoLinha(
                                            <FuncaoIcon />,
                                            f.funcao,
                                            f.extra || f.total === 0
                                                ? 'Nenhum participante com esta função ainda'
                                                : `${f.total} participante${f.total === 1 ? '' : 's'} · ${f.sem_pulseira} sem pulseira`
                                        )}
                                    </Grid>
                                    <Grid item xs={12} md={8}>{seletorAreas(f.funcao, f.funcao)}</Grid>
                                </Grid>
                            </React.Fragment>
                        ))}

                        {linhas.length === 0 && (
                            <>
                                <Divider />
                                <Typography sx={{ p: 2, fontSize: tamanhos.sm, color: cores.textoSecundario }}>
                                    Nenhuma função nos participantes deste evento. Adicione uma função abaixo ou preencha a função no cadastro.
                                </Typography>
                            </>
                        )}
                    </Box>

                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ mt: 2 }}>
                        <TextField
                            size="small"
                            label="Nova função"
                            placeholder="Ex.: PRODUÇÃO BACKSTAGE"
                            value={novaFuncao}
                            onChange={(e) => setNovaFuncao(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); adicionarFuncao(); } }}
                            disabled={salvando || resumo.migration_pendente}
                            sx={{ flex: { sm: '0 1 320px' }, '& input': { fontSize: { xs: '16px', sm: tamanhos.md } } }}
                        />
                        <Button
                            variant="outlined"
                            startIcon={<AddIcon />}
                            onClick={adicionarFuncao}
                            disabled={!normalizar(novaFuncao) || salvando || resumo.migration_pendente}
                            sx={{ ...botaoSecundario, minHeight: 44 }}
                        >
                            Adicionar função
                        </Button>
                    </Stack>

                    <Stack direction={{ xs: 'column-reverse', sm: 'row' }} spacing={1.5} justifyContent="flex-end" sx={{ mt: 3 }}>
                        <Button
                            variant="outlined"
                            onClick={() => { setRegras(originais); setExtras([]); }}
                            disabled={!alterado || salvando}
                            sx={{ ...botaoSecundario, minHeight: 44 }}
                        >
                            Descartar alterações
                        </Button>
                        <NeonButton onClick={salvar} loading={salvando} disabled={!alterado || resumo.migration_pendente}>
                            Salvar áreas por função
                        </NeonButton>
                    </Stack>
                </>
            )}
        </GlassCard>
    );
};

export default AreasPorFuncao;
