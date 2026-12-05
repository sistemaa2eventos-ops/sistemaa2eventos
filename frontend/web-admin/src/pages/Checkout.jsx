import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Box, Typography, Grid, Stack, Button, Zoom, Tooltip,
  List, ListItem, ListItemButton, ListItemText, LinearProgress
} from '@mui/material';
import {
  Logout as LogoutIcon, ExitToApp as CheckoutIcon,
  Warning as WarningIcon
} from '@mui/icons-material';
import { styled } from '@mui/material/styles';

import GlassCard from '../components/common/GlassCard';
import LeitorQrCamera from '../components/common/LeitorQrCameraSobDemanda';
import UniversalPulseiraInput from '../components/common/UniversalPulseiraInput';
import PessoaFoto from '../components/common/PessoaFoto';
import PessoaCardDialog from '../components/credenciamento/PessoaCardDialog';
import RecentAccessList from '../components/credenciamento/RecentAccessList';
import CabecalhoOperacao, { BotaoJanelaRegistros } from '../components/credenciamento/CabecalhoOperacao';
import { useCheckin } from '../hooks/useCheckin';
import CorrigirTurnoDialog from '../components/checkin/CorrigirTurnoDialog';
import MotivoPulseiraDialog from '../components/checkin/MotivoPulseiraDialog';
import ConferenciaSaidaDialog, { identificarLeitura } from '../components/checkin/ConferenciaSaidaDialog';
import PassagensRecusadas from '../components/checkin/PassagensRecusadas';
import RecusadosSincronizacao from '../components/checkin/RecusadosSincronizacao';
import { funcao, tom, direcao } from '../styles/tokens';
import { CabecalhoPortaria, ResultadoPortaria, ListaPassagens, FaixaResultadoTela } from '../components/checkin/nzt/PortariaNzt';
import ResultadosBuscaNzt from '../components/checkin/nzt/ResultadosBuscaNzt';
import { Contador, Button as BotaoNzt } from '../components/nzt';
import { t as tNzt } from '../components/nzt/base';
import { useAuth } from '../contexts/AuthContext';

// Saída tem cor própria; vermelho fica só para acesso negado
const COR = funcao.saida;
import RelogioSincronizado from '../components/common/RelogioSincronizado';
import { obterAudioContext } from '../utils/alertSound';
import { textoSobre } from '../utils/corLegada';

const playCheckoutSound = (type) => {
    try {
        const audioCtx = obterAudioContext();
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        if (type === 'sucesso') {
            osc.frequency.setValueAtTime(440, audioCtx.currentTime); // A4
            osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1); // E5
            gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.3);
        } else {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(160, audioCtx.currentTime);
            gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
            osc.start();
            osc.stop(audioCtx.currentTime + 0.35);
        }
    } catch (_) {
        // Ignora erros de áudio caso o navegador bloqueie autoplay
    }
};

const BotaoSaida = styled(Button)(({ theme }) => ({
    height: 50,
    fontSize: '1rem',
    fontWeight: 700,
    textTransform: 'none',
    borderRadius: 10,
    background: COR,
    color: textoSobre(COR),
    boxShadow: 'none',
    [theme.breakpoints.down('sm')]: {
        height: 46,
        fontSize: '0.9375rem'
    },
    '&:hover': { background: COR, filter: 'brightness(1.1)', boxShadow: 'none' },
    '&:focus-visible': { outline: `2px solid ${COR}`, outlineOffset: 2 },
    '&.Mui-disabled': { background: tom(COR, 0.3), color: 'rgba(255,255,255,0.7)' }
}));

const LinhaResumo = ({ rotulo, valor, cor = 'rgba(255,255,255,0.9)', dica }) => {
    const linha = (
        <Stack direction="row" justifyContent="space-between" alignItems="baseline">
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.6)' }}>{rotulo}</Typography>
            <Typography variant="subtitle1" fontWeight={700} sx={{ color: cor, fontVariantNumeric: 'tabular-nums' }}>{valor}</Typography>
        </Stack>
    );
    return dica ? <Tooltip title={dica} placement="left">{linha}</Tooltip> : linha;
};

// Tela inteira acima das janelas (Dialog) e abaixo dos avisos; não captura clique nem foco do leitor
const FeedbackOverlay = styled(Box, { shouldForwardProp: (p) => p !== 'status' })(({ status, theme }) => ({
    position: 'fixed', inset: 0,
    background: status === 'sucesso' ? tom(COR, 0.15) : tom(funcao.negado, 0.18),
    zIndex: theme.zIndex.modal + 2, pointerEvents: 'none',
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', border: `6px solid ${status === 'sucesso' ? COR : funcao.negado}`,
    backdropFilter: 'blur(8px)', animation: 'fadeIn 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
}));

const Checkout = () => {
  const {
    checkinResult, resultMessage, loading,
    modoQuiosque, toggleQuiosque,
    searchQuery, handleSearch, searchResults, searchLoading,
    recentLogs, realtimeStats, offlineCount,
    areaId, changeAreaId, eventAreas, pulseiraTypes,
    selectedPessoa, setSelectedPessoa,
    abrirConferenciaPorCodigo, performCheckin, manualSaving,
    // Vínculo Facial
    sessaoAtiva,
    dispositivosDisponiveis,
    camerasDisponiveis,
    loadingSessao,
    vincularLeitor,
    desvincularLeitor,
    carregarDispositivosDisponiveis,
    turnoAnterior, confirmarTurnoAnterior, cancelarTurnoAnterior,
    motivoPulseira, confirmarMotivoPulseira, cancelarMotivoPulseira,
    eventoId,
  } = useCheckin('checkout', { logsTipo: 'checkout' });
  const { user } = useAuth();


  const [cardLog, setCardLog] = useState(null);
  // Estáveis entre renderizações: a lista (memo) não redesenha as linhas à toa
  const abrirCardLog = useCallback((log) => setCardLog(log), []);
  const acoesLista = useMemo(() => <BotaoJanelaRegistros tipo="checkout" cor={COR} />, []);
  const [pulseiraValue, setPulseiraValue] = useState('');
  const [ultimoCodigoLido, setUltimoCodigoLido] = useState('');
  const [lendoCamera, setLendoCamera] = useState(false);

  useEffect(() => {
    if (checkinResult === 'sucesso') {
      playCheckoutSound('sucesso');
    } else if (checkinResult === 'atencao' || checkinResult === 'erro') {
      playCheckoutSound('erro');
    }
  }, [checkinResult]);

  const checkoutLogs = useMemo(() => (recentLogs || []).filter(l => {
    return l.tipo === 'checkout' || l.metodo === 'checkout';
  }), [recentLogs]);

  // Janela de conferência da saída: guarda a pessoa até o operador fechar. O hook limpa selectedPessoa
  // sozinho depois de cada ação, e isso não pode derrubar a janela no meio de uma leitura.
  const [pessoaJanela, setPessoaJanela] = useState(null);
  useEffect(() => { if (selectedPessoa) setPessoaJanela(selectedPessoa); }, [selectedPessoa]);
  const fecharJanela = () => {
    setPessoaJanela(null);
    setSelectedPessoa(null);
    setCodigoInicialJanela('');
  };

  // A saída é registrada pela janela, somente pela pulseira lida desta pessoa (o servidor usa esse número)
  // Saída registrada: o último código lido sai do campo, para não aparecer na próxima leitura
  const registrarSaidaNaJanela = async ({ pessoa, codigo }) => {
    const r = await performCheckin('pulseira', codigo, pessoa.id);
    if (r?.success) setUltimoCodigoLido('');
    return r;
  };

  // Número digitado que é a pulseira da pessoa: a conferência abre com ele preenchido (Enter registra)
  const [codigoInicialJanela, setCodigoInicialJanela] = useState('');

  // Pulseira da pessoa lida pelo leitor ou pela câmera: saída registrada direto, sem abrir a conferência.
  // Número digitado: abre a conferência já preenchida. CPF, QR do crachá ou pessoa sem pulseira: abre vazia.
  const processarCodigo = async (codigoBruto, origem) => {
    const cod = String(codigoBruto || '').trim();
    if (!cod) return undefined;
    setPulseiraValue(''); // campo vazio: o próximo bipe não gruda no anterior
    setUltimoCodigoLido(cod); // o código aparece só no aviso "Código lido"
    handleSearch('');

    const busca = await abrirConferenciaPorCodigo(cod, { abrir: false });
    if (!busca?.success) return busca;
    const pessoa = busca.data;
    const ehPulseiraDela = identificarLeitura(pessoa, cod) === 'pulseira';

    if (ehPulseiraDela && (origem === 'barcode' || origem === 'camera')) {
      const r = await performCheckin('pulseira', cod, pessoa.id);
      if (r?.success) setUltimoCodigoLido('');
      return r;
    }

    setCodigoInicialJanela(ehPulseiraDela ? cod : '');
    setSelectedPessoa(pessoa);
    return { success: true, data: pessoa };
  };

  // Enter/OK: código abre a conferência. Texto com letras é nome: nunca abre sozinho; só mostra a lista.
  const confirmarCampo = (val, origem) => {
    const texto = String(val || '').trim();
    if (!texto) return undefined;
    if (origem !== 'barcode' && /[A-Za-zÀ-ÿ]/.test(texto)) {
      if (searchQuery.trim() !== texto) handleSearch(texto);
      setPulseiraValue('');
      return undefined;
    }
    return processarCodigo(texto, origem);
  };

  // Janelas da operação: iguais nos dois visuais
  const janelas = (
    <>
      {/* Saída de um dia anterior: confirmar o horário */}
      <CorrigirTurnoDialog turno={turnoAnterior} onConfirmar={confirmarTurnoAnterior} onCancelar={cancelarTurnoAnterior} />

      {/* Saída de pulseira entregue fora do horário: o motivo é obrigatório */}
      <MotivoPulseiraDialog motivo={motivoPulseira} onConfirmar={confirmarMotivoPulseira} onCancelar={cancelarMotivoPulseira} />

      <LeitorQrCamera
          open={lendoCamera}
          onClose={() => setLendoCamera(false)}
          titulo="Saída pela câmera"
          instrucao="Aponte a câmera para o QR Code ou código de barras da pulseira ou do crachá — a saída será registrada automaticamente."
          onLeitura={(cod) => {
              setLendoCamera(false);
              processarCodigo(cod, 'camera');
          }}
      />

      {/* CONFERÊNCIA DA SAÍDA: a saída é registrada aqui, pela pulseira desta pessoa */}
      <ConferenciaSaidaDialog
          open={!!pessoaJanela}
          pessoa={pessoaJanela}
          onClose={fecharJanela}
          onRegistrar={registrarSaidaNaJanela}
          codigoInicial={codigoInicialJanela}
          ocupado={manualSaving}
          accentColor={COR}
      />

      {/* DIALOG DETALHADO DO CARD DO PARTICIPANTE */}
      <PessoaCardDialog
          open={!!cardLog}
          log={cardLog}
          onClose={() => setCardLog(null)}
          accentColor={COR}
      />
    </>
  );

  if (direcao.nzt) {
    const areaNome = eventAreas.find((a) => a.id === areaId)?.nome_area;
    const local = [sessaoAtiva?.estacao_nome, areaNome ? `área ${areaNome}` : 'todas as áreas'].filter(Boolean).join(', ');
    return (
      <Box sx={{ p: modoQuiosque ? 2 : { xs: 1.5, sm: 2, md: 3 }, minHeight: modoQuiosque ? '100dvh' : 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
        <CabecalhoPortaria
            titulo="Check-out"
            contexto={<>{local.charAt(0).toUpperCase() + local.slice(1)}. Operando: {user?.nome || 'operador'}. <RelogioSincronizado /></>}
            cor={tNzt.saida}
            estacao={{
                sessaoAtiva,
                dispositivos: dispositivosDisponiveis,
                cameras: camerasDisponiveis,
                loading: loadingSessao,
                onVincular: vincularLeitor,
                onDesvincular: desvincularLeitor,
                onRecarregar: carregarDispositivosDisponiveis
            }}
            areas={eventAreas}
            areaId={areaId}
            onAreaChange={changeAreaId}
            modoQuiosque={modoQuiosque}
            onToggleQuiosque={toggleQuiosque}
        />

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' }, gap: 3, alignItems: 'start' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
            <Box>
              <UniversalPulseiraInput
                  value={pulseiraValue}
                  onChange={(val) => { setPulseiraValue(val); handleSearch(val); }}
                  onClear={() => { setPulseiraValue(''); handleSearch(''); }}
                  accentColor={tNzt.saida}
                  label="Bipe a pulseira, use a câmera ou digite nome ou CPF"
                  placeholder="Pulseira, nome ou CPF"
                  helperText="Pulseira bipada ou pela câmera: saída na hora. Número digitado: Enter abre a conferência preenchida."
                  pulseiraTypes={pulseiraTypes}
                  ultimoCodigoLido={ultimoCodigoLido}
                  onConfirm={confirmarCampo}
                  loading={loading}
                  autoFocus={!modoQuiosque && !pessoaJanela}
                  onAbrirCamera={() => setLendoCamera(true)}
              />
              <ResultadosBuscaNzt
                  resultados={searchResults}
                  buscando={searchLoading}
                  termo={searchQuery}
                  onEscolher={(p) => { setCodigoInicialJanela(''); setSelectedPessoa(p); }}
              />
              {pulseiraValue.trim() && (
                  <Box sx={{ mt: 1.5 }}>
                      <BotaoNzt variante="secundario" onClick={() => confirmarCampo(pulseiraValue, 'manual')} disabled={loading}>Abrir conferência</BotaoNzt>
                  </Box>
              )}
            </Box>

            <ResultadoPortaria
                status={checkinResult}
                mensagem={resultMessage}
                tipoSucesso="saida"
                textoSucesso="Saída registrada"
                textoNegado="Saída negada"
                ultimo={checkoutLogs[0]}
                rotuloUltimo="Última saída"
                onAbrirFicha={abrirCardLog}
            />

            <PassagensRecusadas eventoId={eventoId} />
            <RecusadosSincronizacao />

            {!modoQuiosque && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    <Contador valor={realtimeStats?.presentes ?? 0} rotulo="dentro do evento agora" />
                    <Contador valor={realtimeStats?.checkouts_hoje ?? checkoutLogs.length} rotulo="saídas hoje no evento" />
                    {offlineCount > 0 && <Contador valor={offlineCount} rotulo="aguardando envio (sem internet)" cor={tNzt.saida} />}
                </Box>
            )}
          </Box>

          <ListaPassagens logs={checkoutLogs} titulo="Saídas" onSelect={abrirCardLog} tipoJanela="checkout" vazio="Nenhuma saída registrada ainda." />
        </Box>

        <FaixaResultadoTela status={checkinResult} mensagem={resultMessage} tipoSucesso="saida" textoSucesso="Saída registrada" textoNegado="Saída negada" />
        {janelas}
      </Box>
    );
  }

  return (
    <Box sx={{
        p: modoQuiosque ? 2 : { xs: 1.5, sm: 2, md: 2.5 },
        maxWidth: '100%',
        overflowX: 'hidden',
        // No desktop a tela cabe na janela: só a lista rola
        height: { lg: '100dvh' },
        minHeight: modoQuiosque ? '100dvh' : 'auto',
        display: 'flex', flexDirection: 'column',
        position: 'relative'
    }}>
      <CabecalhoOperacao
          titulo="Check-out"
          icone={<LogoutIcon />}
          cor={COR}
          dataHora={<RelogioSincronizado />}
          estacao={{
              sessaoAtiva,
              dispositivos: dispositivosDisponiveis,
              cameras: camerasDisponiveis,
              loading: loadingSessao,
              onVincular: vincularLeitor,
              onDesvincular: desvincularLeitor,
              onRecarregar: carregarDispositivosDisponiveis
          }}
          areas={eventAreas}
          areaId={areaId}
          onAreaChange={changeAreaId}
          modoQuiosque={modoQuiosque}
          onToggleQuiosque={toggleQuiosque}
      />

      <Grid container spacing={{ xs: 1.5, sm: 2 }} sx={{ flex: 1, minHeight: 0 }}>

        {/* BAIXA: campo único unificado (leitor QR/barras, pulseira, CPF e busca por nome) */}
        <Grid item xs={12} lg={4} sx={{ height: { lg: '100%' } }}>
            <GlassCard sx={{ p: { xs: 1.75, sm: 2.5 }, height: '100%', display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 2 }, minHeight: 0 }}>
                <UniversalPulseiraInput
                    value={pulseiraValue}
                    onChange={(val) => {
                        setPulseiraValue(val);
                        handleSearch(val);
                    }}
                    onClear={() => {
                        setPulseiraValue('');
                        handleSearch('');
                    }}
                    accentColor={COR}
                    label="Buscar pessoa ou bipar a pulseira"
                    placeholder="Pulseira, nome, CPF, empresa, função..."
                    helperText="Pulseira bipada ou pela câmera: saída na hora • Digitada: Enter abre a conferência preenchida • Outros dados: lista em ordem alfabética"
                    pulseiraTypes={pulseiraTypes}
                    ultimoCodigoLido={ultimoCodigoLido}
                    onConfirm={confirmarCampo}
                    // Só o loading da ação: a busca por nome não pode travar o campo no meio de um bipe
                    loading={loading}
                    // Com a janela aberta o foco fica nela: um bipe não pode cair neste campo por trás
                    autoFocus={!modoQuiosque && !pessoaJanela}
                    onAbrirCamera={() => setLendoCamera(true)}
                />
                {/* Busca por nome em andamento: barra fina com altura fixa (nada pula) */}
                <Box sx={{ height: 3, mt: { xs: -0.75, sm: -1 } }} aria-live="polite">
                    {searchLoading && <LinearProgress aria-label="Buscando" sx={{ height: 3, borderRadius: 1.5, bgcolor: tom(COR, 0.12), '& .MuiLinearProgress-bar': { bgcolor: COR } }} />}
                </Box>

                {searchResults.length > 0 && (
                    <Box sx={{ flex: 1, overflowY: 'auto', minHeight: 160, maxHeight: { xs: 260, lg: 'none' } }}>
                        <Typography variant="caption" sx={{ display: 'block', mb: 0.75, color: 'rgba(255,255,255,0.55)' }}>
                            {searchResults.length === 1 ? '1 pessoa encontrada' : `${searchResults.length} pessoas encontradas`} • ordem alfabética
                        </Typography>
                        <List disablePadding>
                            {searchResults.map(p => (
                                <ListItem key={p.id} disablePadding sx={{ mb: 1 }}>
                                    <ListItemButton
                                        onClick={() => { setCodigoInicialJanela(''); setSelectedPessoa(p); }} // abre a conferência, como no Check-in
                                        sx={{
                                            borderRadius: 1.5,
                                            p: 1.15,
                                            border: '1px solid rgba(255,255,255,0.06)',
                                            bgcolor: 'rgba(255,255,255,0.02)',
                                            '&:hover': {
                                                bgcolor: tom(COR, 0.12),
                                                borderColor: tom(COR, 0.45)
                                            }
                                        }}
                                    >
                                        <Box sx={{ mr: 1.5 }}>
                                            <PessoaFoto
                                                src={p.foto_url}
                                                pessoaId={p.id}
                                                nome={p.nome}
                                                width={40}
                                                borderRadius="8px"
                                                accentColor={COR}
                                            />
                                        </Box>
                                        <ListItemText
                                            primary={p.nome}
                                            secondary={[p.cpf || 'Sem CPF', p.funcao, p.numero_pulseira ? `Pulseira ${p.numero_pulseira}` : null, p.empresa_nome || p.empresas?.nome].filter(Boolean).join(' – ')}
                                            primaryTypographyProps={{ fontWeight: 700, fontSize: '0.9rem', noWrap: true }}
                                            secondaryTypographyProps={{ fontSize: '0.78rem' }}
                                        />
                                    </ListItemButton>
                                </ListItem>
                            ))}
                        </List>
                    </Box>
                )}

                <PassagensRecusadas eventoId={eventoId} />
                {/* Saídas feitas sem internet que o servidor recusou: ficam até o operador dispensar */}
                <RecusadosSincronizacao />

                <BotaoSaida fullWidth startIcon={<LogoutIcon />} onClick={() => confirmarCampo(pulseiraValue, 'manual')} disabled={loading || !pulseiraValue.trim()}>
                    Abrir conferência
                </BotaoSaida>

                <Stack spacing={0.75} sx={{ mt: 'auto', pt: 1.25, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                    <LinhaResumo rotulo="Saídas registradas" valor={checkoutLogs.length} cor={COR} />
                </Stack>
            </GlassCard>
        </Grid>

        {/* SAÍDAS EM TEMPO REAL */}
        <Grid item xs={12} lg={8} sx={{ height: { xs: 'auto', lg: '100%' }, minHeight: { xs: 360, lg: 0 } }}>
            <GlassCard sx={{ p: { xs: 1.75, sm: 2.5 }, height: '100%', maxHeight: { xs: 520, lg: 'none' }, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <RecentAccessList
                    logs={checkoutLogs}
                    title="Saídas"
                    accentColor={COR}
                    badgeLabel="Saída"
                    firstLabel="Última saída"
                    emptyTitle="Nenhuma saída registrada ainda"
                    emptySubtitle="Cada saída aparece aqui na hora, com foto, empresa e pulseira."
                    acoes={acoesLista}
                    onSelect={abrirCardLog}
                />
            </GlassCard>
        </Grid>
      </Grid>

      {/* FEEDBACK OVERLAY */}
      {checkinResult && (
          <FeedbackOverlay status={checkinResult}>
              <Zoom in={!!checkinResult}>
                  <Box sx={{ textAlign: 'center', p: 2 }}>
                      {checkinResult === 'sucesso' ? <CheckoutIcon sx={{ fontSize: { xs: 76, sm: 100 }, color: COR }} /> : <WarningIcon sx={{ fontSize: { xs: 76, sm: 100 }, color: funcao.negado }} />}
                      <Typography fontWeight={700} mt={2} sx={{ fontSize: { xs: '1.5rem', sm: '2.125rem' } }}>
                          {checkinResult === 'sucesso' ? 'Saída registrada' : 'Saída negada'}
                      </Typography>
                      <Typography variant="body1" sx={{ opacity: 0.9, mt: 1 }}>{resultMessage}</Typography>
                      {checkinResult === 'sucesso' && (
                          <Typography variant="h6" sx={{ mt: 1.5, opacity: 0.6, fontFamily: '"Inter", sans-serif', letterSpacing: 1.5 }}>
                              <RelogioSincronizado formato="hora" />
                          </Typography>
                      )}
                  </Box>
              </Zoom>
          </FeedbackOverlay>
      )}

      {janelas}
    </Box>
  );
};

export default Checkout;
