import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { SnackbarProvider } from 'notistack';
import theme from './styles/theme';
import { ConfirmacaoProvider } from './contexts/ConfirmacaoContext';
import App from './App';
import './index.css';

if ('serviceWorker' in navigator) {
    // Este arquivo carrega depois do visual (main.jsx): a página pode já ter terminado de carregar
    const registrar = () => navigator.serviceWorker.register('/sw-produtor.js', { updateViaCache: 'none' }).catch(() => {});
    if (document.readyState === 'complete') registrar();
    else window.addEventListener('load', registrar);
}

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <SnackbarProvider maxSnack={3} autoHideDuration={3500}>
                <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                    <ConfirmacaoProvider>
                        <App />
                    </ConfirmacaoProvider>
                </BrowserRouter>
            </SnackbarProvider>
        </ThemeProvider>
    </React.StrictMode>
);
