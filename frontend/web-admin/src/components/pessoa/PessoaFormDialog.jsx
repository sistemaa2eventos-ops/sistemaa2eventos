import React from 'react';
import {
  Dialog, DialogContent, DialogActions, Grid, Box, Typography, Step,
  Button, TextField, FormControl, InputLabel, Select, MenuItem, Stepper, StepLabel,
  Divider, Stack, FormGroup, FormControlLabel, Checkbox, CircularProgress, Autocomplete
} from '@mui/material';
import {
  InsertDriveFile as FileIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  FileUpload as UploadIcon,
  CameraAlt as CameraIcon,
  Check as CheckIcon
} from '@mui/icons-material';
import { format } from 'date-fns';
import PhotoCapture from '../common/PhotoCapture';
import NeonButton from '../common/NeonButton';
import TituloModal from '../common/TituloModal';
import useFecharComVoltar from '../../hooks/useFecharComVoltar';
import useFotoPessoa from '../../hooks/useFotoPessoa';
import api from '../../services/api';
import ChecklistObrigatorios from '../documentos/ChecklistObrigatorios';
import AreasPrevistas from '../areas/AreasPrevistas';

import { botaoSecundario, cores, direcao, tom } from '../../styles/tokens';

// Etapas no visual NZT: número e nome legíveis no tema claro e no escuro
const ETAPAS_NZT = {
  '& .MuiStepConnector-line': { borderColor: cores.borda, borderTopWidth: 2 },
  '& .MuiStepIcon-root': {
    width: 28, height: 28, color: cores.superficie, border: `2px solid ${cores.bordaCampo}`, borderRadius: '50%',
    '& .MuiStepIcon-text': { fill: cores.texto, fontWeight: 700, fontSize: '0.75rem' },
    '&.Mui-active': { color: cores.primaria, borderColor: cores.primaria, '& .MuiStepIcon-text': { fill: cores.textoSobrePrimaria } },
    '&.Mui-completed': { color: cores.sucesso, borderColor: cores.sucesso, background: cores.superficie }
  },
  '& .MuiStepLabel-label': {
    color: `${cores.textoSecundario} !important`, fontSize: '0.875rem', fontWeight: 500, mt: 0.75,
    '&.Mui-active': { color: `${cores.texto} !important`, fontWeight: 700 },
    '&.Mui-completed': { color: `${cores.texto} !important` }
  }
};

const normalizarFuncao = (f) => String(f || '').trim().replace(/\s+/g, ' ').toUpperCase();
const PessoaFormDialog = ({
  open,
  onClose,
  isMobile,
  selectedPessoa,
  formData,
  setFormData,
  activeStep,
  setActiveStep,
  steps,
  empresas,
  activeEvent,
  handleDateToggle,
  handleFaseToggle,
  handleSelectAllPhase,
  handleClearPhase,
  handleSelectAllDates,
  handleClearAllDates,
  documentos,
  handleUploadECM,
  handleOpenWebcamECM,
  saving,
  handleNextStep,
  handleSave,
  isEmpresa = false
}) => {
  const [activePhaseTab, setActivePhaseTab] = React.useState('todas');
  // Configuração documental do evento: funções cadastradas e obrigatórios por função
  const [configDocs, setConfigDocs] = React.useState(null);
  useFecharComVoltar(open, onClose);

  React.useEffect(() => {
    if (!open) return;
    // Sem permissão de documentos a lista some e a função continua livre (digitada)
    api.get('/documentos/config')
      .then(resp => setConfigDocs(resp.data?.data || null))
      .catch(() => setConfigDocs(null));
  }, [open]);

  const funcoesEvento = React.useMemo(
    () => (configDocs?.funcoes || []).filter(f => f && f !== '*'),
    [configDocs]
  );

  // Mesma regra do backend: obrigatórios de todos + os da função; situação pelo documento enviado
  const obrigatoriosDaPessoa = React.useMemo(() => {
    if (!configDocs) return [];
    const f = normalizarFuncao(formData?.funcao);
    const ids = new Set([...(configDocs.regras?.['*'] || []), ...(configDocs.regras?.[f] || [])]);
    const hoje = format(new Date(), 'yyyy-MM-dd');
    return (configDocs.tipos || [])
      .filter(t => t.ativo !== false && ids.has(t.id))
      .map(t => {
        const doTipo = (documentos || []).filter(d => d.tipo_documento_id === t.id);
        let situacao = 'falta_anexar';
        if (doTipo.some(d => d.status === 'aprovado' && (!d.data_validade || d.data_validade >= hoje))) situacao = 'ok';
        else if (doTipo.some(d => d.status === 'pendente' || d.status === 'em_analise')) situacao = 'em_analise';
        else if (doTipo.some(d => d.status === 'reenvio_solicitado')) situacao = 'reenvio_solicitado';
        else if (doTipo.some(d => d.status === 'reprovado' || d.status === 'rejeitado')) situacao = 'reprovado';
        else if (doTipo.some(d => d.status === 'aprovado')) situacao = 'vencido';
        return { id: t.id, nome: t.nome, situacao };
      });
  }, [configDocs, formData?.funcao, documentos]);
  // Foto guardada da pessoa vem por URL assinada; captura ainda não salva (data:) segue direto
  const { url: fotoFormUrl } = useFotoPessoa(formData?.id, formData?.foto_url, { preguicoso: false });
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      fullScreen={isMobile}
      PaperProps={{
        sx: {
          minHeight: isMobile ? '100dvh' : '80dvh',
          maxHeight: isMobile ? '100dvh' : '90dvh',
          height: isMobile ? '100dvh' : '88dvh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }
      }}
    >
      <TituloModal
        titulo={isEmpresa ? 'Solicitar novo vínculo' : (selectedPessoa ? 'Editar participante' : 'Novo participante')}
        onFechar={onClose}
        desabilitarFechar={saving}
      />
      
      <DialogContent sx={{ p: 0, flex: '1 1 auto', display: 'flex', minHeight: 0, overflowY: { xs: 'auto', md: 'hidden' }, overflowX: 'hidden' }}>
        <Grid container sx={{ flex: 1, height: { xs: 'auto', md: '100%' }, minHeight: 0 }}>
          <Grid item xs={12} md={activeStep === 1 ? 4 : 5} sx={{
            borderRight: { xs: 'none', md: '1px solid rgba(255, 255, 255, 0.05)' },
            borderBottom: { xs: '1px solid rgba(255, 255, 255, 0.08)', md: 'none' },
            p: { xs: 2, sm: 2.5, md: activeStep === 1 ? 2.5 : 4 }, 
            display: 'flex', 
            flexDirection: 'column', 
            bgcolor: direcao.nzt ? cores.afundado : 'rgba(0,0,0,0.2)',
            overflowY: { xs: 'visible', md: 'auto' }, 
            minHeight: 0, 
            height: { xs: 'auto', md: '100%' },
            '&::-webkit-scrollbar': { width: '6px' },
            '&::-webkit-scrollbar-thumb': { background: tom(cores.primaria, 0.3), borderRadius: '8px' }
          }}>
            {activeStep === 0 && (
              !isEmpresa ? (
                <>
                  <Box sx={{ mb: { xs: 1.5, md: 3 }, textAlign: 'center' }}>
                    <Typography variant="overline" sx={{ color: cores.primaria, fontWeight: 700, letterSpacing: 2 }}>Identificação biométrica</Typography>
                  </Box>
                  <PhotoCapture
                    onPhotoCaptured={(url) => setFormData({ ...formData, foto_url: url })}
                    initialPhoto={fotoFormUrl}
                  />
                  <Box sx={{ mt: { xs: 1.5, md: 'auto' }, pt: { xs: 1, md: 3 } }}>
                    <Typography variant="caption" sx={{ color: direcao.nzt ? cores.textoSecundario : 'rgba(255,255,255,0.4)', textAlign: 'center', display: 'block', fontStyle: direcao.nzt ? 'normal' : 'italic' }}>
                      A qualidade do enquadramento garante a velocidade de identificação nos terminais.
                    </Typography>
                  </Box>
                </>
              ) : (
                <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', p: { xs: 2, md: 4 } }}>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>
                    A coleta biométrica será realizada pelo próprio colaborador via link seguro de convite.
                  </Typography>
                </Box>
              )
            )}

            {activeStep === 1 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {/* Miniatura do Perfil */}
                <Box sx={{ 
                  p: 1.5, 
                  borderRadius: 1.5, 
                  bgcolor: tom(cores.primaria, 0.04), 
                  border: '1px solid rgba(0, 212, 255, 0.15)',
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 1.5 
                }}>
                  {fotoFormUrl ? (
                    <Box 
                      component="img" 
                      src={fotoFormUrl} 
                      alt="Foto" 
                      sx={{ width: 56, height: 56, borderRadius: 1.5, objectFit: 'cover', border: '2px solid #00D4FF' }} 
                    />
                  ) : (
                    <Box sx={{ width: 56, height: 56, borderRadius: 1.5, bgcolor: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed rgba(255,255,255,0.2)' }}>
                      <CameraIcon sx={{ color: 'rgba(255,255,255,0.3)', fontSize: 22 }} />
                    </Box>
                  )}
                  <Box sx={{ overflow: 'hidden' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: cores.textoForte, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {formData.nome_completo || 'Colaborador'}
                    </Typography>
                    <Typography variant="caption" sx={{ color: cores.primaria, display: 'block', fontWeight: 600 }}>
                      {formData.cpf || 'Sem CPF'}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.75rem', display: 'block', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                      {empresas.find(e => e.id === formData.empresa_id)?.nome || 'Empresa'}
                    </Typography>
                  </Box>
                </Box>

                <Typography variant="overline" sx={{ color: cores.primaria, fontWeight: 700, letterSpacing: '1px' }}>
                  Escopo e categoria
                </Typography>

                <FormControl fullWidth size="small" required>
                  <InputLabel>Categoria operacional</InputLabel>
                  <Select 
                    value={formData.tipo_pessoa || ''} 
                    label="Categoria" 
                    onChange={(e) => setFormData({ ...formData, tipo_pessoa: e.target.value })} 
                    MenuProps={{ PaperProps: { sx: { bgcolor: cores.superficie, color: cores.textoForte, border: '1px solid #00D4FF' } } }}
                  >
                    <MenuItem value="colaborador">Colaborador (B2B) / staff</MenuItem>
                    <MenuItem value="visitante">Visitante (B2C)</MenuItem>
                    <MenuItem value="staff">Staff interno / diretoria</MenuItem>
                    <MenuItem value="fornecedor">Fornecedor de suprimento</MenuItem>
                  </Select>
                </FormControl>

                <TextField 
                  label="Outra função" 
                  fullWidth 
                  size="small" 
                  value={formData.funcao} 
                  onChange={(e) => setFormData({ ...formData, funcao: e.target.value })} 
                />

                {formData.tipo_pessoa === 'visitante' && (
                  <FormControlLabel 
                    control={<Checkbox size="small" checked={formData.pagamento_validado} onChange={(e) => setFormData({ ...formData, pagamento_validado: e.target.checked })} sx={{ color: 'rgba(0, 255, 136, 0.5)', '&.Mui-checked': { color: cores.sucesso } }} />} 
                    label={<Typography variant="caption">Pagamento validado</Typography>} 
                  />
                )}

                {(selectedPessoa?.status === 'PENDENTE' || selectedPessoa?.status_acesso === 'pendente' || !selectedPessoa) && (
                  <FormControl fullWidth size="small" required>
                    <InputLabel>Parecer documental inicial</InputLabel>
                    <Select 
                      value={formData.parecer_documentos || 'pendente'} 
                      label="Situação dos documentos" 
                      onChange={(e) => setFormData({ ...formData, parecer_documentos: e.target.value })} 
                      MenuProps={{ PaperProps: { sx: { bgcolor: cores.superficie, color: cores.textoForte, border: '1px solid #00D4FF' } } }}
                    >
                      <MenuItem value="pendente">Documentos pendentes</MenuItem>
                      <MenuItem value="completo">Completo e correto (aprovar)</MenuItem>
                      <MenuItem value="incorreto">Incorreto / reprovado</MenuItem>
                    </Select>
                  </FormControl>
                )}

                <Box sx={{ mt: 1, p: 1.5, borderRadius: 1.5, bgcolor: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.05)' }}>
                  <Typography variant="caption" sx={{ color: cores.primaria, fontWeight: 700, display: 'block', mb: 0.5 }}>
                    Acesso por fase do evento
                  </Typography>
                  <FormGroup>
                    {['montagem', 'evento', 'desmontagem'].map(fase => {
                      const isChecked = Array.isArray(formData?.fases_acesso) && formData.fases_acesso.includes(fase);
                      const phaseColor = fase === 'montagem' ? cores.primaria : (fase === 'evento' ? cores.sucesso : cores.alerta);
                      return (
                        <FormControlLabel 
                          key={fase}
                          control={
                            <Checkbox 
                              size="small"
                              checked={!!isChecked} 
                              onChange={() => handleFaseToggle(fase)}
                              sx={{ color: 'rgba(255,255,255,0.3)', '&.Mui-checked': { color: phaseColor }, p: 0.5 }}
                            />
                          }
                          label={<Typography variant="caption" sx={{ fontWeight: 700, color: isChecked ? phaseColor : 'rgba(255,255,255,0.6)' }}>{fase}</Typography>}
                        />
                      );
                    })}
                  </FormGroup>
                </Box>
              </Box>
            )}

            {activeStep === 2 && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ 
                  p: 1.5, 
                  borderRadius: 1.5, 
                  bgcolor: tom(cores.primaria, 0.04), 
                  border: '1px solid rgba(0, 212, 255, 0.15)',
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: 1.5 
                }}>
                  {fotoFormUrl && (
                    <Box component="img" src={fotoFormUrl} alt="Foto" sx={{ width: 52, height: 52, borderRadius: 1.5, objectFit: 'cover', border: '2px solid #00D4FF' }} />
                  )}
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{formData.nome_completo}</Typography>
                    <Typography variant="caption" sx={{ color: cores.sucesso, fontWeight: 700 }}>{formData.funcao || 'Colaborador'}</Typography>
                  </Box>
                </Box>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', fontStyle: 'italic' }}>
                  Verifique a conformidade de segurança e audite a documentação obrigatória anexada.
                </Typography>
              </Box>
            )}

          </Grid>

          <Grid item xs={12} md={activeStep === 1 ? 8 : 7} sx={{ p: { xs: 2, sm: 2.5, md: 3 }, pr: { xs: 2, md: 2.5 }, height: { xs: 'auto', md: '100%' }, maxHeight: { xs: 'none', md: '100%' }, overflowY: { xs: 'visible', md: 'auto' }, display: 'flex', flexDirection: 'column', minHeight: 0, '&::-webkit-scrollbar': { width: '6px' }, '&::-webkit-scrollbar-thumb': { background: tom(cores.primaria, 0.4), borderRadius: '8px' }, '&::-webkit-scrollbar-track': { background: 'rgba(255,255,255,0.02)' } }}>
            <Box sx={{ pr: { xs: 0, md: 0.5 }, flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              {!isEmpresa && (
              <Stepper activeStep={activeStep} alternativeLabel sx={direcao.nzt ? { mb: { xs: 2, sm: 2.5 }, ...ETAPAS_NZT } : {
                mb: { xs: 2, sm: 2.5 },
                '& .MuiStepConnector-line': { borderColor: 'rgba(255,255,255,0.05)' },
                '& .MuiStepIcon-root': {
                  color: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '50%',
                  '&.Mui-active': { color: cores.primaria, borderColor: cores.primaria, boxShadow: '0 0 10px rgba(0,212,255,0.2)' },
                  '&.Mui-completed': { color: cores.sucesso, borderColor: cores.sucesso },
                  '& .MuiStepIcon-text': { fill: cores.textoForte, fontWeight: 700 }
                },
                '& .MuiStepLabel-label': {
                  color: 'rgba(255,255,255,0.3) !important', fontSize: { xs: '0.7rem', sm: '0.75rem' }, fontWeight: 600, mt: 0.75,
                  '&.Mui-active': { color: '#FFFFFF !important' },
                  '&.Mui-completed': { color: 'rgba(255,255,255,0.6) !important' }
                }
              }}>
                {steps.map((label) => (
                  <Step key={label}><StepLabel>{label}</StepLabel></Step>
                ))}
              </Stepper>
            )}


            <Box sx={{ flex: 1 }}>
              {activeStep === 0 && (
                <Grid container spacing={{ xs: 1.75, sm: 2.5 }}>
                  <Grid item xs={12} md={isEmpresa ? 12 : 8}>
                    <TextField label="Nome completo" fullWidth required value={formData.nome_completo} onChange={(e) => setFormData({ ...formData, nome_completo: e.target.value })} />
                  </Grid>
                  {!isEmpresa && (
                    <Grid item xs={12} md={4}>
                      <FormControl fullWidth required>
                        <InputLabel>Empresa</InputLabel>
                        <Select value={formData.empresa_id} label="Empresa" onChange={(e) => setFormData({ ...formData, empresa_id: e.target.value })} MenuProps={{ PaperProps: { sx: { bgcolor: cores.superficie, color: cores.textoForte, border: '1px solid #00D4FF' } } }}>
                          {empresas.map(emp => <MenuItem key={emp.id} value={emp.id}>{emp.nome}</MenuItem>)}
                        </Select>
                      </FormControl>
                    </Grid>
                  )}
                  <Grid item xs={12} sm={6} md={isEmpresa ? 6 : 4}>
                    <TextField label="CPF" fullWidth required value={formData.cpf} onChange={(e) => setFormData({ ...formData, cpf: e.target.value })} />
                  </Grid>
                  <Grid item xs={12} sm={6} md={isEmpresa ? 6 : 8}>
                    <TextField label="E-mail" fullWidth required value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} />
                  </Grid>
                  <Grid item xs={12} sm={6} md={isEmpresa ? 12 : 6}>
                    <Autocomplete
                      freeSolo
                      options={funcoesEvento}
                      value={formData.funcao || ''}
                      onInputChange={(e, v) => setFormData({ ...formData, funcao: v })}
                      onChange={(e, v) => setFormData({ ...formData, funcao: v || '' })}
                      renderInput={(params) => (
                        <TextField {...params} label="Função" required helperText={funcoesEvento.length ? 'Escolha da lista ou digite uma nova função' : undefined} />
                      )}
                    />
                  </Grid>
                  {!isEmpresa && (
                    <Grid item xs={12} sm={6}>
                      <AreasPrevistas
                        funcao={formData.funcao}
                        tipoPulseiraId={formData.tipo_pulseira_id || selectedPessoa?.tipo_pulseira_id || null}
                      />
                    </Grid>
                  )}

                  {!isEmpresa && (
                    <>
                      <Grid item xs={12} sm={6}>
                        <TextField label="Nome no crachá" fullWidth placeholder="Nome no crachá" value={formData.nome_credencial} onChange={(e) => setFormData({ ...formData, nome_credencial: e.target.value })} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField label="Passaporte (estrangeiros)" fullWidth value={formData.passaporte} onChange={(e) => setFormData({ ...formData, passaporte: e.target.value })} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField label="Telefone" fullWidth value={formData.telefone} onChange={(e) => setFormData({ ...formData, telefone: e.target.value })} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField label="Data de nascimento" type="date" fullWidth InputLabelProps={{ shrink: true }} value={formData.data_nascimento} onChange={(e) => setFormData({ ...formData, data_nascimento: e.target.value })} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField label="Nome da mãe" fullWidth required value={formData.nome_mae} onChange={(e) => setFormData({ ...formData, nome_mae: e.target.value })} />
                      </Grid>
                      <Grid item xs={12}>
                        <TextField label="Observações internas" fullWidth multiline rows={2} value={formData.observacoes || ''} onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })} />
                      </Grid>
                      <Grid item xs={12}>
                        <FormControlLabel control={<Checkbox checked={formData.aceite_lgpd || false} onChange={(e) => setFormData({ ...formData, aceite_lgpd: e.target.checked })} sx={{ color: 'rgba(0, 255, 136, 0.5)', '&.Mui-checked': { color: cores.sucesso } }} />} label={<Typography variant="body2" sx={{ color: cores.sucesso, fontWeight: 600 }}>Consentimento LGPD para uso da biometria registrado</Typography>} />
                      </Grid>
                    </>
                  )}
                </Grid>
              )}


              {activeStep === 1 && (
                <Box sx={{ display: 'flex', flexDirection: 'column', height: { xs: 'auto', md: '100%' }, minHeight: 0 }}>
                  {/* Cabeçalho da seção com ações */}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5, flexWrap: 'wrap', gap: 1 }}>
                    <Box>
                      <Typography variant="subtitle2" sx={{ color: cores.primaria, fontWeight: 700, letterSpacing: '0.5px' }}>
                        Dias permitidos para acesso físico
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.5)', display: 'block' }}>
                        Selecione as datas em que a credencial terá liberação de acesso nos terminais.
                      </Typography>
                    </Box>
                    <Stack direction="row" spacing={1}>
                      <Button 
                        size="small" 
                        variant="outlined" 
                        onClick={handleSelectAllDates} 
                        sx={{ fontSize: '0.75rem', fontWeight: 700, color: cores.sucesso, borderColor: 'rgba(0,255,136,0.3)', py: 0.3, px: 1.5, '&:hover': { borderColor: cores.sucesso, bgcolor: 'rgba(0,255,136,0.08)' } }}
                      >
                        Marcar todos
                      </Button>
                      <Button 
                        size="small" 
                        variant="outlined" 
                        onClick={handleClearAllDates} 
                        sx={{ fontSize: '0.75rem', fontWeight: 700, color: cores.erro, borderColor: 'rgba(255,51,102,0.3)', py: 0.3, px: 1.5, '&:hover': { borderColor: cores.erro, bgcolor: 'rgba(255,51,102,0.08)' } }}
                      >
                        Limpar
                      </Button>
                    </Stack>
                  </Box>

                  {/* Abas Rápidas de Navegação / Filtro por Fase */}
                  <Stack direction="row" spacing={1} sx={{ mb: 1.5, flexWrap: 'wrap', gap: 0.5 }}>
                    {[
                      { id: 'todas', label: 'Todas as fases', color: cores.primaria },
                      { id: 'montagem', label: 'Montagem', color: cores.primaria },
                      { id: 'evento', label: 'Evento', color: cores.sucesso },
                      { id: 'desmontagem', label: 'Desmontagem', color: cores.alerta }
                    ].map(tab => (
                      <Button
                        key={tab.id}
                        size="small"
                        variant={activePhaseTab === tab.id ? 'contained' : 'outlined'}
                        onClick={() => setActivePhaseTab(tab.id)}
                        sx={{
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          letterSpacing: '0.5px',
                          color: activePhaseTab === tab.id ? cores.superficie : tab.color,
                          bgcolor: activePhaseTab === tab.id ? tab.color : 'transparent',
                          borderColor: tab.color,
                          py: 0.3,
                          px: 1.3,
                          boxShadow: activePhaseTab === tab.id ? `0 0 10px ${tab.color}40` : 'none',
                          '&:hover': {
                            bgcolor: activePhaseTab === tab.id ? tab.color : 'rgba(255,255,255,0.06)'
                          }
                        }}
                      >
                        {tab.label}
                      </Button>
                    ))}
                  </Stack>

                  {/* Container Visual com as Fases e Datas */}
                  <Box 
                    sx={{ 
                      flex: 1,
                      minHeight: 0,
                      border: '1px solid rgba(0, 212, 255, 0.2)',
                      borderRadius: 1.5,
                      p: { xs: 1.5, sm: 2 },
                      bgcolor: 'rgba(0,0,0,0.25)',
                      overflowY: 'auto',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                      '&::-webkit-scrollbar': { width: '6px' }, 
                      '&::-webkit-scrollbar-thumb': { background: tom(cores.primaria, 0.5), borderRadius: '8px' }, 
                      '&::-webkit-scrollbar-track': { background: 'rgba(255,255,255,0.02)' }
                    }}
                  >
                    {[
                      { id: 'montagem', label: 'Montagem', color: cores.primaria, bg: tom(cores.primaria, 0.04), border: tom(cores.primaria, 0.2) },
                      { id: 'evento', label: 'Evento', color: cores.sucesso, bg: 'rgba(0,255,136,0.04)', border: 'rgba(0,255,136,0.2)' },
                      { id: 'desmontagem', label: 'Desmontagem', color: cores.alerta, bg: 'rgba(255,184,0,0.05)', border: 'rgba(255,184,0,0.25)' }
                    ]
                      .filter(phase => activePhaseTab === 'todas' || activePhaseTab === phase.id)
                      .map(phase => {
                        const dates = (activeEvent && activeEvent[`datas_${phase.id}`]) || [];
                        if (!Array.isArray(dates) || dates.length === 0) return null;
                        const totalDates = dates.length;
                        const selectedCount = dates.filter(d => Array.isArray(formData?.dias_acesso) && formData.dias_acesso.includes(d)).length;

                        return (
                          <Box 
                            key={phase.id}
                            sx={{
                              p: 1.5,
                              borderRadius: 1.5,
                              bgcolor: phase.bg,
                              border: `1px solid ${phase.border}`
                            }}
                          >
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.2, flexWrap: 'wrap', gap: 1 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="caption" sx={{ color: phase.color, fontWeight: 700, letterSpacing: '1px', fontSize: '0.75rem' }}>
                                  {phase.label}
                                </Typography>
                                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem' }}>
                                  ({selectedCount}/{totalDates} dias selecionados)
                                </Typography>
                              </Box>
                              <Stack direction="row" spacing={0.8}>
                                <Button 
                                  size="small" 
                                  onClick={() => handleSelectAllPhase ? handleSelectAllPhase(phase.id) : null}
                                  sx={{ fontSize: '0.75rem', fontWeight: 700, color: phase.color, py: 0.2, px: 1, minWidth: 'auto', border: `1px solid ${phase.border}`, '&:hover': { bgcolor: `${phase.border}` } }}
                                >
                                  Todos
                                </Button>
                                <Button 
                                  size="small" 
                                  onClick={() => handleClearPhase ? handleClearPhase(phase.id) : null}
                                  sx={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', py: 0.2, px: 1, minWidth: 'auto', border: '1px solid rgba(255,255,255,0.1)', '&:hover': { color: cores.erro, borderColor: cores.erro } }}
                                >
                                  Limpar
                                </Button>
                              </Stack>
                            </Box>

                            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                              {dates.map(date => {
                                const isChecked = Array.isArray(formData?.dias_acesso) && formData.dias_acesso.includes(date);
                                return (
                                  <Box
                                    key={date}
                                    onClick={() => handleDateToggle(date)}
                                    sx={{
                                      cursor: 'pointer',
                                      userSelect: 'none',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 0.8,
                                      px: 1.2,
                                      py: 0.6,
                                      borderRadius: 1.5,
                                      border: `1px solid ${isChecked ? phase.color : 'rgba(255,255,255,0.1)'}`,
                                      bgcolor: isChecked ? `${phase.color}18` : 'rgba(255,255,255,0.02)',
                                      boxShadow: isChecked ? `0 0 10px ${phase.color}30` : 'none',
                                      transition: 'background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease, transform 0.15s ease',
                                      '&:hover': {
                                        borderColor: phase.color,
                                        bgcolor: `${phase.color}10`
                                      }
                                    }}
                                  >
                                    <Box sx={{
                                      width: 16,
                                      height: 16,
                                      borderRadius: 1,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      bgcolor: isChecked ? phase.color : 'transparent',
                                      border: `1px solid ${isChecked ? phase.color : 'rgba(255,255,255,0.3)'}`
                                    }}>
                                      {isChecked && <CheckIcon sx={{ fontSize: 13, color: cores.superficie, fontWeight: 700 }} />}
                                    </Box>
                                    <Typography variant="caption" sx={{ color: isChecked ? cores.textoForte : 'rgba(255,255,255,0.7)', fontWeight: isChecked ? 700 : 500, fontSize: '0.75rem' }}>
                                      {date ? format(new Date(date + 'T00:00:00'), "dd/MM") : '--/--'}
                                    </Typography>
                                  </Box>
                                );
                              })}
                            </Box>
                          </Box>
                        );
                      })}
                  </Box>
                </Box>
              )}

              {activeStep === 2 && (
                <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                  <Box>
                    <Typography variant="subtitle2" sx={{ color: cores.erro, mb: 1, fontWeight: 700 }}>Verificação de risco operacional</Typography>
                    <Divider sx={{ mb: 1.5, borderColor: 'rgba(255,51,102,0.2)' }} />
                    <FormGroup row>
                      <FormControlLabel control={<Checkbox checked={formData.trabalho_area_tecnica} onChange={(e) => setFormData({ ...formData, trabalho_area_tecnica: e.target.checked })} sx={{ color: 'rgba(255,51,102,0.3)', '&.Mui-checked': { color: cores.erro } }} />} label={<Typography variant="body2">Trabalhará em área técnica confinada</Typography>} />
                      <FormControlLabel control={<Checkbox checked={formData.trabalho_altura} onChange={(e) => setFormData({ ...formData, trabalho_altura: e.target.checked })} sx={{ color: 'rgba(255,184,0,0.3)', '&.Mui-checked': { color: cores.alerta } }} />} label={<Typography variant="body2">Executará trabalho em altura</Typography>} />
                    </FormGroup>
                  </Box>

                  <Box sx={{ mt: 1 }}>
                    <Typography variant="subtitle2" sx={{ color: cores.primaria, mb: 1, fontWeight: 700 }}>DOCUMENTAÇÃO PESSOAL ECM (NRs, ASO, seguros)</Typography>
                    <Divider sx={{ mb: 1.5, borderColor: tom(cores.primaria, 0.2) }} />
                    {obrigatoriosDaPessoa.length > 0 && (
                      <Box sx={{ mb: 2, p: 1.5, borderRadius: 1.5, border: '1px solid rgba(0,212,255,0.2)', bgcolor: tom(cores.primaria, 0.04) }}>
                        <ChecklistObrigatorios obrigatorios={obrigatoriosDaPessoa} titulo={`Documentos obrigatórios para ${formData.funcao || 'a função'}`} />
                        <Typography variant="caption" sx={{ display: 'block', color: 'rgba(255,255,255,0.6)', mt: 1 }}>
                          Anexe todos. Enquanto faltar algum, o participante fica pendente; a auditoria aprova cada documento.
                        </Typography>
                      </Box>
                    )}
                    {!selectedPessoa ? (
                      <Box sx={{ textAlign: 'center', py: 4 }}>
                        <CircularProgress size={24} sx={{ color: cores.primaria, mb: 2 }} />
                        <Typography color="text.secondary">Preparando ambiente para documentos...</Typography>
                      </Box>
                    ) : (
                      <Box>
                        <Stack spacing={1.5} sx={{ mb: 2.5 }}>
                          {documentos.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">Nenhum arquivo anexado a este colaborador ainda.</Typography>
                          ) : (
                            documentos.map(doc => (
                              <Box key={doc.id} sx={{ p: 1.5, bgcolor: 'rgba(0,0,0,0.2)', borderRadius: 1.5, border: '1px solid rgba(0, 212, 255, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                                  <FileIcon sx={{ color: cores.primaria, flexShrink: 0 }} />
                                  <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>{doc.titulo}</Typography>
                                    <Typography variant="caption" color="text.secondary" noWrap display="block">{doc.tipo_doc} • Upload {new Date(doc.data_inclusao).toLocaleDateString()}</Typography>
                                  </Box>
                                </Box>
                                <Box sx={{ flexShrink: 0 }}>
                                  {doc.status === 'aprovado' && <CheckCircleIcon sx={{ color: cores.sucesso }} titleAccess="Aprovado" />}
                                  {doc.status === 'rejeitado' && <CancelIcon sx={{ color: cores.erro }} titleAccess="Rejeitado" />}
                                  {doc.status === 'pendente' && <Typography variant="caption" sx={{ color: cores.alerta, border: '1px solid', px: 1, borderRadius: 1 }}>Pendente</Typography>}
                                </Box>
                              </Box>
                            ))
                          )}
                        </Stack>
                        <Box sx={{ p: 2, border: '1px dashed rgba(0,212,255,0.3)', borderRadius: 1.5, textAlign: 'center' }}>
                          <Typography variant="body2" sx={{ color: cores.primaria, mb: 1.5, fontWeight: 700 }}>Inserir novo documento</Typography>
                          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="center">
                            <Button variant="outlined" startIcon={<UploadIcon />} onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*,application/pdf'; input.onchange = (e) => handleUploadECM(selectedPessoa.id, e.target.files[0]); input.click(); }} sx={{ borderColor: tom(cores.primaria, 0.3), color: cores.primaria }}>Arquivo / scanner</Button>
                            <Button variant="outlined" startIcon={<CameraIcon />} onClick={() => handleOpenWebcamECM(selectedPessoa.id)} sx={{ borderColor: 'rgba(123,47,190,0.5)', color: cores.secundaria }}>Foto webcam</Button>
                          </Stack>
                        </Box>
                      </Box>
                    )}
                  </Box>
                </Box>
              )}
            </Box>
            </Box>
          </Grid>
        </Grid>
      </DialogContent>
      
      <DialogActions sx={{ p: { xs: 1.5, sm: 2.5 }, px: { xs: 2, sm: 4, md: 5 }, justifyContent: 'space-between', borderTop: direcao.nzt ? `1px solid ${cores.borda}` : '1px solid rgba(255, 255, 255, 0.05)', bgcolor: direcao.nzt ? cores.superficie : 'rgba(10, 25, 41, 0.5)' }}>
        <Button variant="outlined" onClick={onClose} disabled={saving} sx={botaoSecundario}>Cancelar</Button>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          {activeStep > 0 && !isEmpresa && <Button variant="outlined" onClick={() => setActiveStep(prev => prev - 1)} sx={botaoSecundario}>Voltar</Button>}
          {isEmpresa ? (
            <NeonButton onClick={handleSave} loading={saving} sx={{ height: 38, minHeight: 38 }}>Enviar convite</NeonButton>
          ) : (
            <>
              {activeStep < steps.length - 1 ? <NeonButton onClick={handleNextStep} sx={{ height: 38, minHeight: 38 }}>Próxima etapa</NeonButton> : <NeonButton onClick={handleSave} loading={saving} sx={{ height: 38, minHeight: 38 }}>Finalizar registro</NeonButton>}
            </>
          )}
        </Box>
      </DialogActions>
    </Dialog>
  );
};

export default PessoaFormDialog;
