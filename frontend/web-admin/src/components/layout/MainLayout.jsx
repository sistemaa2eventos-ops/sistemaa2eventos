import { cores, tom, direcao } from '../../styles/tokens';
import React, { useState, useEffect } from 'react';
import { Box, AppBar, Toolbar, IconButton, useTheme, useMediaQuery, Typography, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, Alert, CircularProgress, Stack } from '@mui/material';
import { Menu as MenuIcon, Event as EventIcon, LockOpen as LockOpenIcon, Logout as LogoutIcon, Lock as LockIcon } from '@mui/icons-material';
import Sidebar, { LARGURA_MENU, LARGURA_MENU_RECOLHIDO } from './Sidebar';
import NotificationBell from './NotificationBell';
import UsuarioChip from './UsuarioChip';
import AjudaContextual from '../ajuda/AjudaContextual';
import { useSystemBranding } from '../../hooks/useSystemBranding';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import { useLocation } from 'react-router-dom';
import MolduraConfiguracao from '../configuracoes/nzt/MolduraConfiguracao';
import CabecalhoCelularNzt from './CabecalhoCelularNzt';
import { branco, doVisual, preto, textoSobre } from '../../utils/corLegada';

const MainLayout = ({ children }) => {
    const { user, logout } = useAuth();
    const { system_name: systemName } = useSystemBranding();
    const [mobileOpen, setMobileOpen] = useState(false);
    // Menu recolhido é a escolha de quem opera, então fica salva neste navegador.
    // O cartão do operador fica no rodapé do menu (não há mais cartão no topo da tela).
    const [menuRecolhido, setMenuRecolhido] = useState(() => localStorage.getItem('nzt_menu_recolhido') === '1');
    useEffect(() => { localStorage.setItem('nzt_menu_recolhido', menuRecolhido ? '1' : '0'); }, [menuRecolhido]);
    useEffect(() => { localStorage.removeItem('nzt_usuario_recolhido'); }, []);
    // Visual NZT: o menu do guia não recolhe (a escolha salva continua valendo no visual atual)
    const recolhido = !direcao.nzt && menuRecolhido;
    const larguraMenu = recolhido ? LARGURA_MENU_RECOLHIDO : LARGURA_MENU;
    const [eventoNome, setEventoNome] = useState(() => localStorage.getItem('active_evento_nome') || '');
    const [eventoId, setEventoId] = useState(() => localStorage.getItem('active_evento_id') || 'sem-evento');
    const theme = useTheme();
    const { pathname } = useLocation();
    // Visual NZT: telas /config/* ganham a moldura comum (Auditoria e logs técnicos já tem cabeçalho próprio)
    const comMolduraConfig = direcao.nzt && pathname.startsWith('/config/') && pathname !== '/config/logs';
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));

    // Modo Quiosque / Tela Cheia definido nas permissões do operador
    const isOperador = user?.nivel_acesso === 'operador';
    const modoTela = isOperador ? (user?.permissions?.modo_tela || 'normal') : 'normal';
    const modoKioskAtivo = isOperador && (modoTela === 'quiosque' || modoTela === 'tela_cheia');
    const [kioskLiberadoTemp, setKioskLiberadoTemp] = useState(() => {
        try { return sessionStorage.getItem('quiosque_liberado') === '1'; } catch { return false; }
    });
    const [modalSairKiosk, setModalSairKiosk] = useState(false);
    const [solicitandoAuthSupervisor, setSolicitandoAuthSupervisor] = useState(false);
    const [credSupervisor, setCredSupervisor] = useState({ email: '', senha: '' });
    const [erroSupervisor, setErroSupervisor] = useState('');
    const [enviandoSupervisor, setEnviandoSupervisor] = useState(false);

    useEffect(() => {
        const deveAplicarQuiosque = modoKioskAtivo && !kioskLiberadoTemp;
        if (deveAplicarQuiosque) {
            document.body.classList.add('modo-quiosque');
        } else {
            document.body.classList.remove('modo-quiosque');
        }
        return () => {
            document.body.classList.remove('modo-quiosque');
        };
    }, [modoKioskAtivo, kioskLiberadoTemp]);

    const handleDesbloquearSupervisor = async (e) => {
        e?.preventDefault();
        setEnviandoSupervisor(true);
        setErroSupervisor('');
        try {
            await api.post('/auth/quiosque/desbloquear', {
                email: credSupervisor.email,
                senha: credSupervisor.senha
            }, { hideDefaultError: true, timeout: 15000 });
            try { sessionStorage.setItem('quiosque_liberado', '1'); } catch {}
            setKioskLiberadoTemp(true);
            setModalSairKiosk(false);
            setSolicitandoAuthSupervisor(false);
            setCredSupervisor({ email: '', senha: '' });
        } catch (err) {
            setErroSupervisor(err.response?.data?.error || 'Credenciais inválidas de administrador ou supervisor.');
        } finally {
            setEnviandoSupervisor(false);
        }
    };

    useEffect(() => {
        const syncEvento = () => {
            setEventoNome(localStorage.getItem('active_evento_nome') || '');
            setEventoId(localStorage.getItem('active_evento_id') || 'sem-evento');
        };
        window.addEventListener('storage', syncEvento);
        return () => window.removeEventListener('storage', syncEvento);
    }, []);

    const handleDrawerToggle = () => {
        setMobileOpen(!mobileOpen);
    };

    return (
        <Box sx={{ display: 'flex', minHeight: '100dvh', width: '100%' }}>
            {isMobile && (
                <AppBar position="fixed" className="app-barra" sx={{ 
                    zIndex: (t) => t.zIndex.drawer + 1,
                    background: `linear-gradient(90deg, ${cores.fundo} 0%, ${cores.superficie} 100%)`,
                    borderBottom: '1px solid rgba(0, 212, 255, 0.15)',
                    backdropFilter: 'blur(20px)',
                    // Visual NZT: barra lisa na cor do menu, sem brilho
                    ...(direcao.nzt && { background: cores.lateral, borderBottom: `1px solid ${cores.borda}`, backdropFilter: 'none', boxShadow: 'none', color: cores.texto })
                }}>
                    <Toolbar sx={{ minHeight: { xs: 56, sm: 60 }, px: { xs: 1.5, sm: 2 }, gap: 1 }}>
                        {direcao.nzt ? (
                            <CabecalhoCelularNzt eventoNome={eventoNome || systemName || 'NZT Eventos'} onAbrirMenu={handleDrawerToggle} />
                        ) : (
                        <>
                            <IconButton
                                color="inherit"
                                onClick={handleDrawerToggle}
                                aria-label="Abrir menu lateral"
                                sx={{ color: cores.primaria, p: 1 }}
                            >
                                <MenuIcon />
                            </IconButton>

                            <Box
                                onClick={handleDrawerToggle}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.75,
                                    minWidth: 0,
                                    flex: 1,
                                    cursor: 'pointer',
                                    py: 0.5,
                                    px: 1,
                                    borderRadius: 1.5,
                                    bgcolor: tom(cores.primaria, 0.06),
                                    border: '1px solid rgba(0, 212, 255, 0.18)'
                                }}
                            >
                                <EventIcon sx={{ fontSize: 16, color: cores.primaria, flexShrink: 0 }} />
                                <Typography
                                    variant="caption"
                                    noWrap
                                    sx={{ fontWeight: 700, color: cores.textoForte, fontSize: '0.8125rem' }}
                                >
                                    {eventoNome || systemName || 'NZT Eventos'}
                                </Typography>
                            </Box>
                        </>
                        )}

                        <Box sx={{ flexShrink: 0 }}>
                            <NotificationBell />
                        </Box>
                        {/* Operador no canto superior direito: toque abre o menu com o cartão completo */}
                        <UsuarioChip soFoto onExpandir={() => setMobileOpen(true)} />
                    </Toolbar>
                </AppBar>
            )}

            {/* Classes usadas pelo modo quiosque (index.css) para esconder menu e barra */}
            <Box className="app-menu" sx={{ display: 'contents' }}>
                <Sidebar
                    open={isMobile ? mobileOpen : true}
                    onClose={() => setMobileOpen(false)}
                    recolhido={recolhido}
                    onAlternarMenu={() => setMenuRecolhido(v => !v)}
                />
            </Box>

            <Box 
                component="main" 
                className="app-conteudo"
                sx={{ 
                    flexGrow: 1,
                    bgcolor: 'background.default',
                    width: isMobile ? '100%' : `calc(100% - ${larguraMenu}px)`,
                    transition: 'width 200ms cubic-bezier(0.4, 0, 0.2, 1)',
                    pt: isMobile ? { xs: '56px', sm: '60px' } : 0,
                    minHeight: '100dvh',
                    overflowX: 'hidden'
                }}
            >
                {/* Barra superior (desktop), só com o menu recolhido: evento em foco à esquerda e operador à direita */}
                {!isMobile && recolhido && (
                    <Box
                        component="header"
                        className="app-barra"
                        sx={{
                            position: 'sticky',
                            top: 0,
                            zIndex: (t) => t.zIndex.appBar,
                            height: 60,
                            px: 3,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 2,
                            bgcolor: cores.fundo,
                            borderBottom: `1px solid ${cores.borda}`
                        }}
                    >
                        <Typography noWrap sx={{ fontSize: '0.8125rem', color: cores.textoSecundario, minWidth: 0 }}>
                            <Box component="span" sx={{ color: cores.textoFraco }}>Evento em foco: </Box>
                            <Box component="span" sx={{ color: cores.textoForte, fontWeight: 600 }}>{eventoNome || 'nenhum'}</Box>
                        </Typography>
                        {/* Operador no canto superior direito: clique abre o menu com o cartão completo */}
                        <UsuarioChip onExpandir={() => setMenuRecolhido(false)} />
                    </Box>
                )}

                {/* key pelo evento: trocar o evento em foco remonta a tela e ela busca os dados do novo evento */}
                <React.Fragment key={eventoId}>
                    {comMolduraConfig ? <MolduraConfiguracao eventoNome={eventoNome}>{children}</MolduraConfiguracao> : children}
                </React.Fragment>
                <AjudaContextual />

                {/* Botão de desbloqueio discreto exclusivo para quando o modo quiosque / tela cheia estiver ativo */}
                {modoKioskAtivo && !kioskLiberadoTemp && (
                    <Box sx={{
                        position: 'fixed',
                        bottom: 12,
                        right: 12,
                        zIndex: 9999,
                        opacity: 0.25,
                        transition: 'opacity 0.2s',
                        '&:hover': { opacity: 0.95 }
                    }}>
                        <Tooltip title="Opções do Quiosque / Sair" placement="left">
                            <IconButton
                                size="small"
                                onClick={() => setModalSairKiosk(true)}
                                sx={{
                                    bgcolor: doVisual('rgba(5, 11, 24, 0.85)', cores.superficie),
                                    color: cores.primaria,
                                    border: `1px solid ${doVisual('rgba(0, 212, 255, 0.3)', cores.borda)}`,
                                    backdropFilter: 'blur(8px)',
                                    boxShadow: `0 4px 14px ${preto(0.5)}`,
                                    '&:hover': { bgcolor: tom(cores.primaria, 0.15) }
                                }}
                            >
                                <LockOpenIcon sx={{ fontSize: 18 }} />
                            </IconButton>
                        </Tooltip>
                    </Box>
                )}

                {/* Diálogo de controle de saída do Quiosque */}
                <Dialog 
                    open={modalSairKiosk} 
                    onClose={() => {
                        setModalSairKiosk(false);
                        setSolicitandoAuthSupervisor(false);
                        setErroSupervisor('');
                    }}
                    PaperProps={{
                        sx: {
                            bgcolor: cores.superficie,
                            border: '1px solid rgba(0, 212, 255, 0.3)',
                            borderRadius: 3,
                            color: cores.textoForte,
                            p: 1,
                            maxWidth: 400
                        }
                    }}
                >
                    <DialogTitle sx={{ color: cores.primaria, fontWeight: 700, fontSize: '1rem', pb: 1 }}>
                        Modo {modoTela === 'quiosque' ? 'Quiosque (Protegido)' : 'Tela Cheia'}
                    </DialogTitle>
                    <DialogContent sx={{ color: branco(0.7), fontSize: '0.85rem' }}>
                        {modoTela === 'quiosque' && solicitandoAuthSupervisor ? (
                            <Box component="form" onSubmit={handleDesbloquearSupervisor} sx={{ mt: 1 }}>
                                <Typography variant="body2" sx={{ color: branco(0.8), mb: 2 }}>
                                    Informe a conta de um Administrador ou Supervisor para liberar a navegação:
                                </Typography>
                                <Stack spacing={1.5}>
                                    {erroSupervisor && <Alert severity="error">{erroSupervisor}</Alert>}
                                    <TextField
                                        label="E-mail"
                                        type="email"
                                        size="small"
                                        fullWidth
                                        required
                                        autoFocus
                                        value={credSupervisor.email}
                                        onChange={(e) => setCredSupervisor(c => ({ ...c, email: e.target.value }))}
                                        sx={{ input: { color: cores.textoForte } }}
                                    />
                                    <TextField
                                        label="Senha"
                                        type="password"
                                        size="small"
                                        fullWidth
                                        required
                                        value={credSupervisor.senha}
                                        onChange={(e) => setCredSupervisor(c => ({ ...c, senha: e.target.value }))}
                                        sx={{ input: { color: cores.textoForte } }}
                                    />
                                    <Button
                                        type="submit"
                                        fullWidth
                                        variant="contained"
                                        disabled={enviandoSupervisor}
                                        sx={{ bgcolor: cores.primaria, color: textoSobre(cores.primaria), fontWeight: 700, mt: 1 }}
                                    >
                                        {enviandoSupervisor ? <CircularProgress size={20} color="inherit" /> : 'Confirmar e Liberar'}
                                    </Button>
                                    <Button
                                        fullWidth
                                        variant="text"
                                        onClick={() => setSolicitandoAuthSupervisor(false)}
                                        sx={{ color: branco(0.6), textTransform: 'none' }}
                                    >
                                        Voltar às opções
                                    </Button>
                                </Stack>
                            </Box>
                        ) : (
                            <Typography variant="body2" sx={{ color: branco(0.7), fontSize: '0.85rem' }}>
                                {modoTela === 'quiosque'
                                    ? 'Este terminal está bloqueado em modo quiosque. Liberar o menu requer autorização de supervisor.'
                                    : 'Deseja exibir temporariamente o menu de navegação ou encerrar a sessão deste posto?'}
                            </Typography>
                        )}
                    </DialogContent>
                    {!solicitandoAuthSupervisor && (
                        <DialogActions sx={{ px: 3, pb: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Button
                                fullWidth
                                variant="outlined"
                                startIcon={modoTela === 'quiosque' ? <LockIcon /> : <MenuIcon />}
                                onClick={() => {
                                    if (modoTela === 'quiosque') {
                                        setSolicitandoAuthSupervisor(true);
                                    } else {
                                        setKioskLiberadoTemp(true);
                                        setModalSairKiosk(false);
                                    }
                                }}
                                sx={{ borderColor: tom(cores.primaria, 0.4), color: cores.primaria }}
                            >
                                {modoTela === 'quiosque' ? 'Autenticar e Liberar Menu' : 'Exibir Menu Temporariamente'}
                            </Button>
                            <Button
                                fullWidth
                                variant="contained"
                                color="error"
                                startIcon={<LogoutIcon />}
                                onClick={() => {
                                    setModalSairKiosk(false);
                                    logout();
                                }}
                                sx={{ bgcolor: cores.erro }}
                            >
                                Encerrar Sessão (Logout)
                            </Button>
                            <Button
                                fullWidth
                                onClick={() => setModalSairKiosk(false)}
                                sx={{ color: branco(0.5), textTransform: 'none' }}
                            >
                                Continuar no Modo Quiosque
                            </Button>
                        </DialogActions>
                    )}
                </Dialog>
            </Box>
        </Box>
    );
};

export default MainLayout;
