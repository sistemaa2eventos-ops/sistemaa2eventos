// Maintenance: Force HMR refresh - System stable
import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import theme from './styles/theme';
import { aplicarTemaDoOperador } from './styles/tokens';
import GlobalErrorBoundary from './components/common/GlobalErrorBoundary';
import LoadingOverlay from './components/common/LoadingOverlay';
import { ConfirmacaoProvider } from './contexts/ConfirmacaoContext';
import { SnackbarProvider, useSnackbar } from 'notistack';
import { setGlobalSnackbar } from './services/api';

// Layout
import MainLayout from './components/layout/MainLayout';
import ProtectedRoute from './components/common/ProtectedRoute'; // FIX I-09
import QuiosqueGuard from './components/common/QuiosqueGuard';

// Services
import localCheckinService from './services/LocalCheckinService';
import { useSystemAlerts } from './hooks/useSystemAlerts';

// Pages (Lazy Loaded for Bundle Splitting)
const Login = lazy(() => import('./pages/Login'));
const PortalCadastro = lazy(() => import('./pages/PortalCadastro'));
const PortalProdutor = lazy(() => import('./pages/PortalProdutor'));
const DefinirSenha = lazy(() => import('./pages/DefinirSenha'));
// Conferência do guia visual NZT: só em desenvolvimento (fora do build de produção)
const DesignNzt = import.meta.env.DEV ? lazy(() => import('./pages/DesignNzt')) : null;
const Dashboard = lazy(() => import('./pages/Dashboard'));
const CftvWall = lazy(() => import('./pages/CftvWall'));
const JanelaRegistros = lazy(() => import('./pages/JanelaRegistros'));
const Empresas = lazy(() => import('./pages/Empresas'));
const Pessoas = lazy(() => import('./pages/Pessoas'));
const AuditoriaDocumental = lazy(() => import('./pages/AuditoriaDocumental'));
const Checkin = lazy(() => import('./pages/Checkin'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Fiscalizacao = lazy(() => import('./pages/Fiscalizacao'));
const Monitor = lazy(() => import('./pages/Monitor'));
const Producao = lazy(() => import('./pages/Producao'));
const Eventos = lazy(() => import('./pages/Eventos'));
const Reports = lazy(() => import('./pages/Reports'));
const Veiculos = lazy(() => import('./pages/Veiculos'));
const Usuarios = lazy(() => import('./pages/Usuarios'));
const AuditoriaELogs = lazy(() => import('./pages/AuditoriaELogs'));
const Configuracoes = lazy(() => import('./pages/Configuracoes'));
const ConfigEtiquetas = lazy(() => import('./pages/config/ConfigEtiquetas'));
const ConfigDocumentos = lazy(() => import('./pages/config/ConfigDocumentos'));
const ConfigPlanilha = lazy(() => import('./pages/config/ConfigPlanilha'));

const ConfigCameras = lazy(() => import('./pages/config/ConfigCameras'));
const ConfigBancoDados = lazy(() => import('./pages/config/ConfigBancoDados'));
const ConfigGeral = lazy(() => import('./pages/config/ConfigGeral'));
const ConfigIdiomas = lazy(() => import('./pages/config/ConfigIdiomas'));
const ConfigNotificacoes = lazy(() => import('./pages/config/ConfigNotificacoes'));
const ConfigIntegracoes = lazy(() => import('./pages/config/ConfigIntegracoes'));
const ConfigCredenciamento = lazy(() => import('./pages/config/ConfigCredenciamento'));
const ConfigCheckin = lazy(() => import('./pages/config/ConfigCheckin'));
const ConfigVeiculos = lazy(() => import('./pages/config/ConfigVeiculos'));
const ConfigModelosCamera = lazy(() => import('./pages/config/ConfigModelosCamera'));
const ManualEquipamentos = lazy(() => import('./pages/ManualEquipamentos'));
const ManualPcEvento = lazy(() => import('./pages/ManualPcEvento'));
const ConfigSeguranca = lazy(() => import('./pages/config/ConfigSeguranca'));
const ConfigComunicacao = lazy(() => import('./pages/config/ConfigComunicacao'));
const ConfigWebhooks = lazy(() => import('./pages/config/ConfigWebhooks'));
const ConfigGamificacao = lazy(() => import('./pages/config/ConfigGamificacao'));
const ConfigAreas = lazy(() => import('./pages/config/ConfigAreas'));
const ConfigPulseiras = lazy(() => import('./pages/config/ConfigPulseiras'));
const PermissoesAcesso = lazy(() => import('./pages/config/PermissoesAcesso'));
const ConfigCron = lazy(() => import('./pages/config/ConfigCron'));
const DispositivosPage = lazy(() => import('./pages/config/DispositivosPage'));
// const Financeiro = lazy(() => import('./pages/Financeiro'));

const AppContent = () => {
  const { user, loading } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const location = useLocation();
  
  // Ativar Alertas Proativos de Sistema
  useSystemAlerts();

  React.useEffect(() => {
    if (user && !loading) {
      localCheckinService.iniciarListenerConexao(
        (count) => {
          enqueueSnackbar(`Conexão restaurada. Sincronizando ${count} check-ins pendentes...`, { variant: 'info' });
        },
        () => {
          enqueueSnackbar(`Sincronização offline concluída com sucesso!`, { variant: 'success' });
        }
      );

      setGlobalSnackbar(enqueueSnackbar);

      // FIX I-12: handlers nomeados para permitir cleanup correto (evita memory leak)
      const handleOffline = () => {
        enqueueSnackbar(`Sem conexão! Modo Offline ativado. Check-ins salvos localmente.`, { variant: 'warning' });
      };
      const handleOfflineSyncCompleted = () => {
        window.dispatchEvent(new CustomEvent('refresh-global-data'));
        enqueueSnackbar(`Dashboard atualizado com dados sincronizados.`, { variant: 'success' });
      };

      window.addEventListener('offline', handleOffline);
      window.addEventListener('offline-sync-completed', handleOfflineSyncCompleted);

      // Cleanup: remove listeners ao desmontar ou quando user/loading mudar
      return () => {
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('offline-sync-completed', handleOfflineSyncCompleted);
      };
    }
  }, [user, loading, enqueueSnackbar]);

  // Visual NZT: aplica o tema (claro/escuro) que este operador escolheu antes; sem efeito no visual atual
  React.useEffect(() => {
    if (user?.id) aplicarTemaDoOperador(user.id);
  }, [user?.id]);

  // Regra 22: Durante a validação, apenas o LoadingOverlay
  if (loading) {
    return <LoadingOverlay />;
  }

  // Link do e-mail (convite / esqueci a senha) que caiu em outro endereço — ex.: o Supabase devolve para
  // a página inicial se /reset-password não estiver na lista de redirecionamentos: leva o token para a tela certa
  const hashLink = window.location.hash;
  if (/access_token=/.test(hashLink) && /type=(recovery|invite|signup|magiclink)/.test(hashLink) && window.location.pathname !== '/reset-password') {
    return <Navigate to={{ pathname: '/reset-password', hash: hashLink }} replace />;
  }

  // /design: componentes do guia visual NZT (só em desenvolvimento, sem login, dados fictícios)
  if (DesignNzt && location.pathname === '/design') {
    return <Suspense fallback={<LoadingOverlay />}><DesignNzt /></Suspense>;
  }

  // Regra 21: A jaula de exclusão isolada de rotas
  if (!user) {
    return (
      <Suspense fallback={<LoadingOverlay />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/reset-password" element={<DefinirSenha />} />
          <Route path="/portal" element={<PortalCadastro />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </Suspense>
    );
  }

  // Janela avulsa de registros do check-in/checkout (sem menu), para outro monitor
  if (location.pathname === '/janela/registros') {
    const modulo = new URLSearchParams(location.search).get('tipo') === 'checkout' ? 'checkout' : 'checkin';
    return (
      <Suspense fallback={<LoadingOverlay />}>
        <ProtectedRoute modulo={modulo}><JanelaRegistros /></ProtectedRoute>
      </Suspense>
    );
  }

  // Janela Dedicada / Popout de CFTV Multi-Monitores (sem Layout/Sidebar)
  if (location.pathname === '/cftv') {
    return (
      <Suspense fallback={<LoadingOverlay />}>
        <ProtectedRoute modulo="monitoramento"><CftvWall /></ProtectedRoute>
      </Suspense>
    );
  }

  return (
    <MainLayout>
      <QuiosqueGuard />
      <Suspense fallback={<LoadingOverlay />}>
        <Routes>
          <Route path="/" element={<ProtectedRoute modulo="dashboard" irParaPrimeiraPermitida><Dashboard /></ProtectedRoute>} />
          <Route path="/cftv" element={<ProtectedRoute modulo="monitoramento"><CftvWall /></ProtectedRoute>} />
          <Route path="/eventos" element={<ProtectedRoute role="admin_master"><Eventos /></ProtectedRoute>} />
          <Route path="/empresas" element={<ProtectedRoute modulo="empresas"><Empresas /></ProtectedRoute>} />
          <Route path="/pessoas" element={<ProtectedRoute modulo="pessoas"><Pessoas /></ProtectedRoute>} />
          <Route path="/auditoria" element={<ProtectedRoute modulo="auditoria_documentos"><AuditoriaDocumental /></ProtectedRoute>} />
          <Route path="/veiculos" element={<ProtectedRoute modulo="veiculos"><Veiculos /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute modulo="relatorios"><Reports /></ProtectedRoute>} />
          <Route path="/checkin" element={<ProtectedRoute modulo="checkin"><Checkin /></ProtectedRoute>} />
          <Route path="/checkout" element={<ProtectedRoute modulo="checkout"><Checkout /></ProtectedRoute>} />
          <Route path="/fiscalizacao" element={<ProtectedRoute modulo="fiscalizacao"><Fiscalizacao /></ProtectedRoute>} />
          <Route path="/monitor" element={<ProtectedRoute modulo="monitoramento"><Monitor /></ProtectedRoute>} />
          <Route path="/producao/*" element={<ProtectedRoute modulo="producao"><Producao /></ProtectedRoute>} />
          <Route path="/usuarios" element={<ProtectedRoute role="admin_master"><Usuarios /></ProtectedRoute>} />
          <Route path="/audit-logs" element={<ProtectedRoute role="admin_master"><AuditoriaELogs aba="acoes" /></ProtectedRoute>} />
          <Route path="/configuracoes" element={<ProtectedRoute role="admin_master"><Configuracoes /></ProtectedRoute>} />
          <Route path="/config/geral" element={<ProtectedRoute role="admin_master"><ConfigGeral /></ProtectedRoute>} />
          {/* Tela antiga do leitor facial: os mesmos leitores ficam em Leitores e dispositivos */}
          <Route path="/config/leitor-facial" element={<Navigate to="/config/dispositivos" replace />} />
          <Route path="/config/documentos" element={<ProtectedRoute role="admin_master"><ConfigDocumentos /></ProtectedRoute>} />
          <Route path="/config/planilha" element={<ProtectedRoute role="admin_master"><ConfigPlanilha /></ProtectedRoute>} />
          <Route path="/config/idiomas" element={<ProtectedRoute role="admin_master"><ConfigIdiomas /></ProtectedRoute>} />
          <Route path="/config/notificacoes" element={<ProtectedRoute role="admin_master"><ConfigNotificacoes /></ProtectedRoute>} />
          <Route path="/config/integracoes" element={<ProtectedRoute role="admin_master"><ConfigIntegracoes /></ProtectedRoute>} />
          <Route path="/config/etiquetas" element={<ProtectedRoute role="admin_master"><ConfigEtiquetas /></ProtectedRoute>} />
          <Route path="/config/dispositivos" element={<ProtectedRoute role="admin_master"><DispositivosPage /></ProtectedRoute>} />
          <Route path="/config/cameras" element={<ProtectedRoute role="admin_master"><ConfigCameras /></ProtectedRoute>} />
          <Route path="/config/ia-facial" element={<ProtectedRoute role="admin_master"><ConfigCameras abaInicial="ia" /></ProtectedRoute>} />
          <Route path="/config/banco-dados" element={<ProtectedRoute role="admin_master"><ConfigBancoDados /></ProtectedRoute>} />
          <Route path="/config/credenciamento" element={<ProtectedRoute role="admin_master"><ConfigCredenciamento /></ProtectedRoute>} />
          <Route path="/config/areas" element={<ProtectedRoute role="admin_master"><ConfigAreas /></ProtectedRoute>} />
          <Route path="/config/pulseiras" element={<ProtectedRoute role="admin_master"><ConfigPulseiras /></ProtectedRoute>} />
          <Route path="/config/terminais" element={<Navigate to="/config/dispositivos" replace />} />
          <Route path="/config/checkin" element={<ProtectedRoute role="admin_master"><ConfigCheckin /></ProtectedRoute>} />
          <Route path="/config/veiculos" element={<ProtectedRoute role="admin_master"><ConfigVeiculos /></ProtectedRoute>} />
          <Route path="/config/modelos-camera" element={<ProtectedRoute role="admin_master"><ConfigModelosCamera /></ProtectedRoute>} />
          {/* Manual de campo: qualquer usuário logado (equipe técnica na montagem) */}
          <Route path="/manual-equipamentos" element={<ProtectedRoute><ManualEquipamentos /></ProtectedRoute>} />
          <Route path="/manual-pc-evento" element={<ProtectedRoute><ManualPcEvento /></ProtectedRoute>} />
          <Route path="/config/seguranca" element={<ProtectedRoute role="admin_master"><ConfigSeguranca /></ProtectedRoute>} />
          <Route path="/config/logs" element={<ProtectedRoute role="admin_master"><AuditoriaELogs aba="tecnicos" /></ProtectedRoute>} />
          <Route path="/config/comunicacao" element={<ProtectedRoute role="admin_master"><ConfigComunicacao /></ProtectedRoute>} />
          <Route path="/config/webhooks" element={<ProtectedRoute role="admin_master"><ConfigWebhooks /></ProtectedRoute>} />
          <Route path="/config/gamificacao" element={<ProtectedRoute role="admin_master"><ConfigGamificacao /></ProtectedRoute>} />
          <Route path="/config/permissoes" element={<ProtectedRoute role="admin_master"><PermissoesAcesso /></ProtectedRoute>} />
          <Route path="/config/cron" element={<ProtectedRoute role="admin_master"><ConfigCron /></ProtectedRoute>} />
          {/* <Route path="/financeiro" element={<Financeiro />} /> */}
          <Route path="/portal" element={<PortalCadastro />} />
          <Route path="/reset-password" element={<DefinirSenha />} />
          <Route path="/login" element={<Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </MainLayout>
  );
};

const RootRouter = () => {
  const location = useLocation();
  const ehPortalProdutor = location.pathname === '/portal-produtor' || location.pathname.startsWith('/portal-produtor/');

  if (ehPortalProdutor) {
    return (
      <ConfirmacaoProvider>
        <Suspense fallback={<LoadingOverlay />}>
          <PortalProdutor />
        </Suspense>
      </ConfirmacaoProvider>
    );
  }

  return (
    <AuthProvider>
      <ConfirmacaoProvider>
        <AppContent />
      </ConfirmacaoProvider>
    </AuthProvider>
  );
};

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <SnackbarProvider maxSnack={3}>
        <GlobalErrorBoundary>
          {/* React Router 7: startTransition e relativeSplatPath (antes flags v7_*) já são o padrão */}
          <BrowserRouter>
            <RootRouter />
          </BrowserRouter>
        </GlobalErrorBoundary>
      </SnackbarProvider>
    </ThemeProvider>
  );
}

export default App;
