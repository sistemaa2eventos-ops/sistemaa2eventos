import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { TextField } from '@mui/material';
import ConfirmDialog from '../components/common/ConfirmDialog';

const ConfirmacaoContext = createContext(null);

/**
 * Confirmação no padrão visual do painel, com a mesma praticidade do window.confirm:
 *
 *   const confirmar = useConfirmacao();
 *   if (!(await confirmar({ titulo: 'Excluir área', mensagem: 'Excluir esta área?' }))) return;
 *
 * Com `campo`, pede um texto (no lugar do window.prompt) e devolve o texto digitado, ou null se cancelar:
 *   const motivo = await confirmar({ titulo: 'Expulsar', campo: { rotulo: 'Motivo' } });
 */
export const ConfirmacaoProvider = ({ children }) => {
    const [opcoes, setOpcoes] = useState(null);
    const [texto, setTexto] = useState('');
    const resolverRef = useRef(null);

    const confirmar = useCallback((opts = {}) => new Promise((resolve) => {
        resolverRef.current = resolve;
        const o = typeof opts === 'string' ? { mensagem: opts } : opts;
        setTexto(o.campo?.valorInicial || '');
        setOpcoes(o);
    }), []);

    const campo = opcoes?.campo;

    const responder = (resposta) => {
        resolverRef.current?.(campo ? (resposta && texto.trim() ? texto.trim() : null) : resposta);
        resolverRef.current = null;
        setOpcoes(null);
    };

    return (
        <ConfirmacaoContext.Provider value={confirmar}>
            {children}
            <ConfirmDialog
                open={!!opcoes}
                title={opcoes?.titulo}
                message={opcoes?.mensagem}
                confirmText={opcoes?.textoConfirmar || 'Confirmar'}
                cancelText={opcoes?.textoCancelar || 'Cancelar'}
                perigo={opcoes?.perigo !== false}
                onConfirm={() => responder(true)}
                onCancel={() => responder(false)}
                confirmDisabled={!!campo && !texto.trim()}
            >
                {campo && (
                    <TextField
                        autoFocus
                        fullWidth
                        label={campo.rotulo}
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && texto.trim()) responder(true); }}
                        sx={{ mt: 2 }}
                    />
                )}
            </ConfirmDialog>
        </ConfirmacaoContext.Provider>
    );
};

export const useConfirmacao = () => {
    const ctx = useContext(ConfirmacaoContext);
    if (!ctx) throw new Error('useConfirmacao precisa do ConfirmacaoProvider (App.jsx)');
    return ctx;
};
