'use strict';

/**
 * Autorização do vídeo remoto (MediaMTX na VPS). Funções puras, sem banco nem rede.
 *
 *   - Publicação (agente do PC do evento → servidor de mídia): credencial POR SESSÃO, com validade curta.
 *     Usuário 'pub-<expiração em segundos>' e senha = HMAC(caminho + expiração). Uma credencial capturada
 *     na rede do evento deixa de valer em minutos, e o servidor de mídia não aceita um segundo publicador
 *     no mesmo caminho (overridePublisher: false), então ela não derruba a publicação em andamento.
 *   - Reprodução (navegador do painel → WHEP): token assinado com validade curta, preso ao caminho.
 *
 * O servidor de mídia chama a API (authHTTPAddress) para cada publicação e cada reprodução; a API
 * responde 200 (permite) ou 401 (nega). Sem VIDEO_REMOTO_SEGREDO (32+ caracteres), tudo é negado.
 */

const crypto = require('crypto');

const SEGREDO_MIN = 32;
const VALIDADE_VISTO_MS = 5 * 60 * 1000;
const VALIDADE_PUBLICACAO_MS = 2 * 60 * 1000;
const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const CAMINHO_RE = /^ev[A-Za-z0-9-]{1,64}-cam[A-Za-z0-9-]{1,64}$/;
const USUARIO_PUBLICACAO_RE = /^pub-(\d{9,11})$/;

function chave(env = process.env) {
    const s = env.VIDEO_REMOTO_SEGREDO || '';
    return s.length >= SEGREDO_MIN ? s : null;
}

/** Caminho do vídeo no servidor de mídia: um por câmera de cada evento. */
function caminhoDaCamera(eventoId, cameraId) {
    if (!ID_RE.test(String(eventoId || '')) || !ID_RE.test(String(cameraId || ''))) {
        throw new Error('ids inválidos para o caminho do vídeo');
    }
    return `ev${eventoId}-cam${cameraId}`;
}

const hmac = (k, texto) => crypto.createHmac('sha256', k).update(texto).digest('base64url');

function senhaPublicacao(caminho, expiraSeg, k = chave()) {
    if (!k) throw new Error('VIDEO_REMOTO_SEGREDO ausente ou curto');
    return hmac(k, `pub|${caminho}|${expiraSeg}`).slice(0, 43);
}

/**
 * Credencial de publicação de uma sessão: vale por VALIDADE_PUBLICACAO_MS a partir de agora.
 * @returns {{usuario: string, senha: string, expiraEm: number}}
 */
function credencialPublicacao(caminho, agora = Date.now(), k = chave()) {
    const expiraSeg = Math.ceil((agora + VALIDADE_PUBLICACAO_MS) / 1000);
    return { usuario: `pub-${expiraSeg}`, senha: senhaPublicacao(caminho, expiraSeg, k), expiraEm: expiraSeg * 1000 };
}

function assinarVisto(caminho, expiraEm, k = chave()) {
    if (!k) throw new Error('VIDEO_REMOTO_SEGREDO ausente ou curto');
    const corpo = Buffer.from(JSON.stringify({ p: caminho, e: expiraEm })).toString('base64url');
    return `${corpo}.${hmac(k, `vis|${corpo}`)}`;
}

function verificarVisto(token, caminho, agora = Date.now(), k = chave()) {
    if (!k || typeof token !== 'string') return false;
    const pontos = token.split('.');
    if (pontos.length !== 2) return false;
    const [corpo, sig] = pontos;
    const esperado = hmac(k, `vis|${corpo}`);
    if (!seguro(sig, esperado)) return false;
    let dados;
    try {
        dados = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf8'));
    } catch {
        return false;
    }
    return dados.p === caminho && Number.isFinite(dados.e) && dados.e > agora;
}

// Comparação em tempo constante (evita descobrir o segredo pelo tempo de resposta)
function seguro(a, b) {
    const ba = Buffer.from(String(a ?? ''));
    const bb = Buffer.from(String(b ?? ''));
    return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function publicacaoValida(caminho, usuario, senha, agora, k) {
    const m = USUARIO_PUBLICACAO_RE.exec(String(usuario || ''));
    if (!m) return false;
    const expiraMs = Number(m[1]) * 1000;
    // Vencida, ou longe demais no futuro (a API nunca emite mais que VALIDADE_PUBLICACAO_MS adiante)
    if (expiraMs <= agora || expiraMs > agora + VALIDADE_PUBLICACAO_MS + 60000) return false;
    return seguro(senha, senhaPublicacao(caminho, m[1], k));
}

/**
 * Decide uma chamada de autenticação vinda do servidor de mídia.
 * @param {{action: string, path: string, user?: string, password?: string, query?: string}} req
 * @returns {boolean}
 */
function decidirAuth(req = {}, agora = Date.now(), k = chave()) {
    if (!k) return false;
    // API de status do servidor de mídia (healthcheck, backend): usuário e senha próprios
    if (req.action === 'api' || req.action === 'metrics') {
        const senhaApi = process.env.VIDEO_REMOTO_API_SENHA || '';
        return senhaApi.length >= 16 && seguro(req.user, 'api') && seguro(req.password, senhaApi);
    }
    const caminho = String(req.path || '');
    if (!CAMINHO_RE.test(caminho)) return false;
    if (req.action === 'publish') {
        return publicacaoValida(caminho, req.user, req.password, agora, k);
    }
    if (req.action === 'read' || req.action === 'playback') {
        const token = new URLSearchParams(String(req.query || '')).get('token');
        return !!token && verificarVisto(token, caminho, agora, k);
    }
    return false;
}

module.exports = {
    chave,
    caminhoDaCamera,
    senhaPublicacao,
    credencialPublicacao,
    assinarVisto,
    verificarVisto,
    decidirAuth,
    VALIDADE_VISTO_MS,
    VALIDADE_PUBLICACAO_MS,
    CAMINHO_RE
};
