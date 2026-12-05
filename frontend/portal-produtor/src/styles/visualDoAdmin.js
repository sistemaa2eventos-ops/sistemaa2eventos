/**
 * Visual escolhido pelo admin no painel (Configurações > Geral: atual, NZT escuro ou NZT claro).
 *
 * Este portal roda em domínio próprio: não enxerga o que o painel guardou no navegador. Por isso
 * pergunta ao servidor (/api/public/branding) ANTES de desenhar a primeira tela, guarda em
 * nzt_system_branding (que tokens.js lê) e só então carrega o app.
 *
 * - Sem nada guardado: espera a resposta (até 2,5 s; sem internet segue com o padrão).
 * - Com algo guardado: abre na hora e confere em segundo plano; se o admin trocou, recarrega
 *   uma vez nos primeiros segundos (ninguém digitando ainda) ou aplica na próxima abertura.
 */
const CHAVE = 'nzt_system_branding';
const ENDERECO = '/api/public/branding';
const ESPERA_MS = 2500;
const JANELA_RECARGA_MS = 4000;
const VALIDOS = ['atual', 'nzt-escuro', 'nzt-claro'];

const lerGuardado = () => {
    try {
        const v = JSON.parse(window.localStorage.getItem(CHAVE) || 'null');
        return v && typeof v === 'object' ? v : null;
    } catch {
        return null;
    }
};

async function buscar(ms) {
    const controle = new AbortController();
    const relogio = setTimeout(() => controle.abort(), ms);
    try {
        const r = await fetch(ENDERECO, { signal: controle.signal, credentials: 'omit', cache: 'no-store' });
        if (!r.ok) return undefined;
        const corpo = await r.json();
        const v = corpo?.data?.visual_padrao;
        return VALIDOS.includes(v) ? v : null;
    } catch {
        return undefined; // sem resposta: não muda nada
    } finally {
        clearTimeout(relogio);
    }
}

const guardar = (visual) => {
    try {
        window.localStorage.setItem(CHAVE, JSON.stringify({ ...(lerGuardado() || {}), visual_padrao: visual }));
    } catch {
        // sem armazenamento: vale o padrão do build
    }
};

export async function prepararVisual() {
    if (typeof window === 'undefined') return;
    const inicio = Date.now();
    const guardado = lerGuardado();
    const temEscolhaGuardada = guardado && 'visual_padrao' in guardado;

    if (!temEscolhaGuardada) {
        const v = await buscar(ESPERA_MS);
        if (v !== undefined) guardar(v);
        return;
    }

    // Já tem: abre agora e confere em segundo plano
    buscar(8000).then((v) => {
        if (v === undefined || v === guardado.visual_padrao) return;
        guardar(v);
        if (Date.now() - inicio > JANELA_RECARGA_MS) return; // aplica na próxima abertura
        try {
            if (window.sessionStorage.getItem('nzt_visual_recarregado') === String(v)) return;
            window.sessionStorage.setItem('nzt_visual_recarregado', String(v));
        } catch {
            return;
        }
        window.location.reload();
    });
}
