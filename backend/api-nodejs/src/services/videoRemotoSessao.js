'use strict';

/**
 * Sessão do vídeo remoto: quem assiste de fora pede um link; a API manda o PC do evento publicar o
 * sub-stream daquela câmera no servidor de mídia (MediaMTX), espera o caminho ficar pronto e devolve
 * o endereço WHEP com token curto. Quem para de pedir por INATIVO_MS faz a publicação parar.
 *
 * Variáveis de ambiente (ver .env.example):
 *   VIDEO_REMOTO_SEGREDO         (32+ caracteres; sem ele nada funciona)
 *   VIDEO_REMOTO_API             URL da API do MediaMTX, na rede interna (ex.: http://video-remoto:9997)
 *   VIDEO_REMOTO_API_USUARIO     usuário da API do MediaMTX (padrão 'api')
 *   VIDEO_REMOTO_API_SENHA       senha da API do MediaMTX
 *   VIDEO_REMOTO_INGEST          host (ou host:porta antiga) que o PC do evento alcança (ex.: 187.127.9.59)
 *   VIDEO_REMOTO_WHEP_BASE       URL pública de reprodução (ex.: https://video.nzt.app.br)
 *   VIDEO_REMOTO_SRT_SENHA       passphrase AES do SRT (10 a 79 caracteres); sem ela, só RTSPS
 *   VIDEO_REMOTO_SRT_PORTA       padrão 8890 (UDP)
 *   VIDEO_REMOTO_RTSPS_PORTA     padrão 8322 (TCP)
 *   VIDEO_REMOTO_SRT_LATENCIA_MS padrão 300 (janela de retransmissão do SRT)
 *   VIDEO_REMOTO_CA_ARQ          certificado público do servidor de mídia (padrão /video-remoto/server.crt)
 *
 * Transporte do PC do evento até a VPS (os dois criptografados):
 *   1. SRT (UDP, AES-256): retransmite o que se perde e descarta o que chega tarde (não acumula atraso).
 *   2. RTSPS (TCP com TLS): reserva quando a rede do evento bloqueia UDP. O agente só aceita o
 *      certificado deste servidor de mídia (enviado pela API), então não há intermediário.
 */

const fs = require('fs');
const logger = require('./logger');
const auth = require('./videoRemotoToken');

const TTL_AGENTE_MS = 120000;     // o agente para sozinho se não houver renovação
const RENOVA_PUBLICACAO_MS = 30000;
const INATIVO_MS = 90000;         // sem pedido por 90 s: a API manda parar
const ESPERA_PRONTO_MS = 20000;   // inclui a troca de SRT para RTSPS quando o UDP está bloqueado
const VARREDURA_MS = 15000;

class VideoRemotoSessao {
    /**
     * @param {object} [opcoes]
     * @param {object} [opcoes.agentService]  com sendCommand(agentId, comando, payload, timeout)
     * @param {Function} [opcoes.fetchImpl]   fetch injetável nos testes
     * @param {object}   [opcoes.env]
     * @param {Function} [opcoes.agora]
     */
    constructor({ agentService, fetchImpl, env, agora } = {}) {
        this._agentService = agentService;
        this._fetch = fetchImpl || ((...a) => fetch(...a));
        this._env = env || process.env;
        this._agora = agora || (() => Date.now());
        this.caminhos = new Map(); // caminho → { agentId, cameraId, eventoId, ultimoAcesso, publicadoEm, ativo }
        this._timer = null;
    }

    get agentService() {
        return this._agentService || require('./agentService');
    }

    configurado() {
        return !!auth.chave(this._env) && !!this._env.VIDEO_REMOTO_API && !!this._env.VIDEO_REMOTO_INGEST
            && !!this._env.VIDEO_REMOTO_WHEP_BASE;
    }

    /** Host de ingestão, sem porta (o valor antigo tinha ':8554'). */
    _hostIngest() {
        return String(this._env.VIDEO_REMOTO_INGEST || '').trim().replace(/:\d+$/, '');
    }

    /** Certificado público do servidor de mídia (PEM), ou null se não existe/é inválido. */
    _certificado() {
        const arq = this._env.VIDEO_REMOTO_CA_ARQ || '/video-remoto/server.crt';
        try {
            const pem = fs.readFileSync(arq, 'utf8');
            return /^-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----\s*$/.test(pem) && pem.length < 10000 ? pem : null;
        } catch {
            return null;
        }
    }

    /**
     * Destinos de publicação desta sessão, em ordem de preferência. Credencial nova a cada chamada.
     * @returns {Array<{tipo: 'srt'|'rtsps', url: string, ca?: string}>}
     */
    destinos(caminho) {
        const k = auth.chave(this._env);
        const { usuario, senha } = auth.credencialPublicacao(caminho, this._agora(), k);
        const host = this._hostIngest();
        const lista = [];
        const srtSenha = this._env.VIDEO_REMOTO_SRT_SENHA || '';
        if (/^[A-Za-z0-9_-]{10,79}$/.test(srtSenha)) {
            const porta = Number(this._env.VIDEO_REMOTO_SRT_PORTA) || 8890;
            const latenciaUs = (Number(this._env.VIDEO_REMOTO_SRT_LATENCIA_MS) || 300) * 1000;
            lista.push({
                tipo: 'srt',
                url: `srt://${host}:${porta}?streamid=publish:${caminho}:${usuario}:${senha}`
                    + `&passphrase=${srtSenha}&pbkeylen=32&latency=${latenciaUs}`
            });
        }
        const ca = this._certificado();
        if (ca) {
            const porta = Number(this._env.VIDEO_REMOTO_RTSPS_PORTA) || 8322;
            lista.push({ tipo: 'rtsps', url: `rtsps://${usuario}:${senha}@${host}:${porta}/${caminho}`, ca });
        }
        return lista;
    }

    _erro(mensagem, status) {
        return Object.assign(new Error(mensagem), { status });
    }

    _cabecalhosApi() {
        const u = this._env.VIDEO_REMOTO_API_USUARIO || 'api';
        const s = this._env.VIDEO_REMOTO_API_SENHA || '';
        return { Authorization: `Basic ${Buffer.from(`${u}:${s}`).toString('base64')}` };
    }

    /**
     * Garante que a câmera está sendo publicada e devolve o endereço para assistir.
     * @returns {Promise<{url: string, expira_em: string, caminho: string}>}
     */
    async abrir({ eventoId, cameraId, agentId }) {
        if (!this.configurado()) throw this._erro('Vídeo pela internet não configurado nesta VPS', 503);
        if (!agentId) throw this._erro('PC do evento não está conectado', 503);
        const caminho = auth.caminhoDaCamera(eventoId, cameraId);
        const agora = this._agora();

        let st = this.caminhos.get(caminho);
        if (!st) {
            st = { agentId, cameraId: String(cameraId), eventoId: String(eventoId), ultimoAcesso: agora, publicadoEm: 0, ativo: false };
            this.caminhos.set(caminho, st);
        }
        st.agentId = agentId;
        st.ultimoAcesso = agora;
        this._garantirVarredura();

        if (!st.ativo || agora - st.publicadoEm > RENOVA_PUBLICACAO_MS) {
            await this._publicar(caminho, st);
        }
        await this._esperarPronto(caminho);

        const expiraEm = agora + auth.VALIDADE_VISTO_MS;
        const token = auth.assinarVisto(caminho, expiraEm, auth.chave(this._env));
        const base = String(this._env.VIDEO_REMOTO_WHEP_BASE).replace(/\/+$/, '');
        return {
            url: `${base}/${caminho}/whep?token=${token}`,
            expira_em: new Date(expiraEm).toISOString(),
            caminho
        };
    }

    async _publicar(caminho, st) {
        const destinos = this.destinos(caminho);
        if (!destinos.length) {
            throw this._erro('Vídeo pela internet sem transporte: falta a senha do SRT e o certificado do RTSPS na VPS', 503);
        }
        try {
            await this.agentService.sendCommand(st.agentId, 'video_remoto_publicar', {
                camera_id: st.cameraId,
                destinos,
                ttl_ms: TTL_AGENTE_MS
            }, 10000);
        } catch (err) {
            st.ativo = false;
            throw this._erro(`Não foi possível publicar a câmera no PC do evento: ${err.message}`, 503);
        }
        st.publicadoEm = this._agora();
        st.ativo = true;
    }

    async _esperarPronto(caminho) {
        const fim = this._agora() + ESPERA_PRONTO_MS;
        const url = `${this._env.VIDEO_REMOTO_API.replace(/\/+$/, '')}/v3/paths/get/${caminho}`;
        while (this._agora() < fim) {
            try {
                const r = await this._fetch(url, { headers: this._cabecalhosApi(), signal: AbortSignal.timeout(3000) });
                if (r.ok) {
                    const dados = await r.json();
                    if (dados.ready === true) return;
                }
            } catch { /* servidor de mídia ainda subindo ou a câmera ainda conectando */ }
            await new Promise(res => setTimeout(res, 500));
        }
        throw this._erro('A câmera ainda não está chegando ao servidor de mídia. Tente de novo em instantes.', 503);
    }

    /** Para as publicações sem pedido há INATIVO_MS. */
    async varrer() {
        const agora = this._agora();
        for (const [caminho, st] of this.caminhos) {
            if (agora - st.ultimoAcesso <= INATIVO_MS) continue;
            this.caminhos.delete(caminho);
            if (st.ativo) {
                try {
                    await this.agentService.sendCommand(st.agentId, 'video_remoto_parar', { camera_id: st.cameraId }, 5000);
                } catch (err) {
                    logger.warn(`[VideoRemoto] parar ${caminho}: ${err.message}`);
                }
            }
        }
    }

    /** O PC do evento caiu: as publicações dele já não existem. */
    agenteDesconectou(agentId) {
        for (const [caminho, st] of this.caminhos) {
            if (st.agentId === agentId) this.caminhos.delete(caminho);
        }
    }

    _garantirVarredura() {
        if (this._timer) return;
        this._timer = setInterval(() => { this.varrer().catch(() => {}); }, VARREDURA_MS);
        if (this._timer.unref) this._timer.unref();
    }
}

const instancia = new VideoRemotoSessao();
module.exports = instancia;
module.exports.VideoRemotoSessao = VideoRemotoSessao;
module.exports.constantes = { TTL_AGENTE_MS, RENOVA_PUBLICACAO_MS, INATIVO_MS, ESPERA_PRONTO_MS };
