import React from 'react';
import { Box, ButtonBase, Checkbox, FormControlLabel } from '@mui/material';
import { Button, Field } from '../../nzt';
import { t, fonte, raio, foco } from '../../nzt/base';

/**
 * Tela de entrar no visual NZT (guia): coluna única, rótulos acima dos campos, um botão principal.
 * Estado, validação e chamadas continuam em pages/Login.jsx; aqui só a apresentação.
 */

const Aviso = ({ tipo, children }) => (
    <Box role={tipo === 'erro' ? 'alert' : 'status'}
        sx={{
            p: 1.5, pl: 2, borderRadius: raio.alerta, fontSize: '0.9375rem', lineHeight: 1.45, color: t.tinta,
            background: t.superficie, border: `1px solid ${t.regra}`,
            borderLeft: `4px solid ${tipo === 'erro' ? t.negado : t.entrada}`
        }}>
        {children}
    </Box>
);

const LinkBotao = ({ children, onClick }) => (
    <ButtonBase type="button" onClick={onClick}
        sx={{ alignSelf: 'flex-start', minHeight: 44, fontFamily: fonte.texto, fontSize: '0.9375rem', color: t.link, textDecoration: 'underline', textUnderlineOffset: '3px', borderRadius: '4px', ...foco }}>
        {children}
    </ButtonBase>
);

const LoginNzt = ({
    tr, logo, nomeSistema,
    email, setEmail, emailError,
    password, setPassword, passwordError,
    showPassword, setShowPassword,
    rememberMe, setRememberMe,
    isForgotMode, setIsForgotMode,
    forgotSuccess, setForgotSuccess,
    error, setError, loading,
    podeEnviar, onSubmit
}) => {
    const trocarModo = (esqueci) => { setIsForgotMode(esqueci); setError(null); setForgotSuccess(''); };
    return (
        <Box component="main" sx={{ minHeight: '100dvh', background: t.bg, display: 'flex', alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'center', px: 2, py: { xs: 5, sm: 6 }, fontFamily: fonte.texto, boxSizing: 'border-box' }}>
            <Box sx={{ width: '100%', maxWidth: 420 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 4 }}>
                    <Box component="img" src={logo} alt="" sx={{ width: 44, height: 44, objectFit: 'contain' }} />
                    <Box>
                        <Box sx={{ fontFamily: fonte.condensada, fontWeight: 700, fontSize: '1.5rem', lineHeight: 1, color: t.tinta }}>NZT</Box>
                        <Box sx={{ fontSize: '0.8125rem', color: t.apagado }}>{nomeSistema || 'Intelligent Control System'}</Box>
                    </Box>
                </Box>

                <Box sx={{ background: t.superficie, border: `1px solid ${t.regra}`, borderRadius: raio.cartao, p: { xs: 2.5, sm: 4 } }}>
                    <Box component="h1" sx={{ m: 0, fontFamily: fonte.condensada, fontWeight: 700, fontSize: { xs: '2rem', sm: '2.5rem' }, lineHeight: 1.05, color: t.tinta }}>
                        {isForgotMode ? 'Esqueci minha senha' : 'Entrar no painel'}
                    </Box>
                    <Box component="p" sx={{ m: 0, mt: 1, mb: 3, fontSize: '0.9375rem', lineHeight: 1.5, color: t.apagado }}>
                        {isForgotMode
                            ? tr('login.forgot_notice', { defaultValue: 'A senha dos operadores é redefinida pelo administrador do painel. Informe seu e-mail: ele recebe o pedido e depois te passa a nova senha.' })
                            : 'Use o e-mail e a senha que o administrador do evento cadastrou para você.'}
                    </Box>

                    <Box component="form" noValidate onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                        {error && <Aviso tipo="erro">{error}</Aviso>}
                        {forgotSuccess && <Aviso tipo="ok">{forgotSuccess}</Aviso>}

                        <Field
                            rotulo={tr('login.email', { defaultValue: 'E-mail' })}
                            type="email" name="email" autoComplete="username email" inputMode="email" autoFocus
                            value={email} onChange={(e) => setEmail(e.target.value)} erro={emailError || undefined}
                        />

                        {!isForgotMode && (
                            <>
                                <Field
                                    rotulo={tr('login.password', { defaultValue: 'Senha' })}
                                    type={showPassword ? 'text' : 'password'} name="password" autoComplete="current-password"
                                    value={password} onChange={(e) => setPassword(e.target.value)} erro={passwordError || undefined}
                                    endAdornment={(
                                        <ButtonBase type="button" onClick={() => setShowPassword(!showPassword)} aria-pressed={showPassword}
                                            sx={{ minHeight: 36, px: 1, mr: -0.5, borderRadius: '6px', fontSize: '0.875rem', fontWeight: 600, color: t.link, ...foco }}>
                                            {showPassword ? 'Esconder' : 'Mostrar'}
                                        </ButtonBase>
                                    )}
                                />
                                <FormControlLabel
                                    sx={{ m: 0, mt: -1, color: t.tinta, '& .MuiFormControlLabel-label': { fontSize: '0.9375rem' } }}
                                    control={<Checkbox checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} sx={{ ml: -1, color: t.bordaCampo, '&.Mui-checked': { color: t.primaria } }} />}
                                    label={tr('login.remember_me', { defaultValue: 'Lembrar de mim' })}
                                />
                            </>
                        )}

                        <Button variante="principal" type="submit" carregando={loading} disabled={!podeEnviar} sx={{ width: '100%', minHeight: 48 }}>
                            {loading
                                ? (isForgotMode ? tr('login.sending', { defaultValue: 'Enviando...' }) : tr('login.signing_in', { defaultValue: 'Entrando...' }))
                                : (isForgotMode ? tr('login.request_new_password', { defaultValue: 'Pedir nova senha ao administrador' }) : tr('login.sign_in', { defaultValue: 'Entrar' }))}
                        </Button>

                        {isForgotMode
                            ? <LinkBotao onClick={() => trocarModo(false)}>{tr('login.back_to_login', { defaultValue: 'Voltar ao login' })}</LinkBotao>
                            : <LinkBotao onClick={() => trocarModo(true)}>{tr('login.forgot_password', { defaultValue: 'Esqueci minha senha' })}</LinkBotao>}
                    </Box>
                </Box>

                <Box component="p" sx={{ m: 0, mt: 3, fontSize: '0.8125rem', color: t.apagado }}>
                    {tr('login.footer', { defaultValue: '© 2026 NZT Intelligent Control Systems • Desenvolvido por A2' })}
                </Box>
            </Box>
        </Box>
    );
};

export default LoginNzt;
