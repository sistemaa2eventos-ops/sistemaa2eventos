'use strict';

/**
 * Publicação remota das câmeras: o sub-stream de uma câmera (copiado do retransmissor local, sem
 * recodificar) sobe para o servidor de mídia da VPS (MediaMTX) por RTSP sobre TCP, só enquanto alguém
 * assiste de fora. Quem decide quando começar e parar é a API (ela renova o pedido enquanto há
 * espectador). Aqui fica a proteção do lado do PC do evento:
 *   - limite de câmeras publicadas ao mesmo tempo (VIDEO_REMOTO_MAX, padrão 16);
 *   - prazo de validade por pedido: sem renovação, a publicação para sozinha (se a VPS cair, a banda
 *     do evento não fica presa);
 *   - ffmpeg sem áudio e sem recodificação (CPU quase zero; a banda é a do próprio sub-stream).
 *
 * Não há módulo novo de vídeo local: a origem é o go2rtc que o video.js já mantém.
 */

const { spawn: spawnPadrao } = require('child_process');

const MAX_PADRAO = 16;
const TTL_MIN_MS = 5000;
const TTL_MAX_MS = 120000;
const VIGIA_MS = 5000;
const ID_RE = /^[A-Za-z0-9-]{1,64}$/;

// Senhas e usuários nunca vão para o log: mascara o trecho entre "rtsp://" e "@"
const mascarar = (texto) => String(texto || '').replace(/rtsp:\/\/[^@\s]*@/g, 'rtsp://***@');

class PublicadorRemoto {
    /**
     * @param {object} opcoes
     * @param {Function} [opcoes.spawn]   injetável nos testes
     * @param {Function} opcoes.ffmpeg    () => caminho do ffmpeg, ou null se não instalado
     * @param {Function} opcoes.origem    (cameraId) => URL RTSP local do sub-stream, ou null
     * @param {number}   [opcoes.max]     limite de publicações simultâneas
     * @param {Function} [opcoes.log]     (nivel, msg)
     */
    constructor({ spawn = spawnPadrao, ffmpeg, origem, max, log = () => {} } = {}) {
        this.spawn = spawn;
        this.ffmpeg = ffmpeg;
        this.origem = origem;
        this.max = Number(max) > 0 ? Number(max) : MAX_PADRAO;
        this.log = log;
        this.publicacoes = new Map(); // cameraId → { proc, expiraEm, iniciadaEm }
        this.vigia = setInterval(() => this._vigiar(), VIGIA_MS);
        if (this.vigia.unref) this.vigia.unref();
    }

    /**
     * Começa (ou renova o prazo de) a publicação de uma câmera.
     * @returns {{ativo: boolean, renovado?: boolean}}
     */
    publicar({ camera_id, url_destino, ttlMs }) {
        const id = String(camera_id || '');
        if (!ID_RE.test(id)) throw new Error('camera_id inválido');
        if (!/^rtsp:\/\/[^\s]+$/.test(String(url_destino || ''))) throw new Error('url_destino inválida');
        const ttl = Math.min(TTL_MAX_MS, Math.max(TTL_MIN_MS, Number(ttlMs) || 60000));

        const atual = this.publicacoes.get(id);
        if (atual && atual.proc && atual.proc.exitCode === null && !atual.proc.killed) {
            atual.expiraEm = Date.now() + ttl;
            return { ativo: true, renovado: true };
        }
        if (atual) this.publicacoes.delete(id);

        if (this.publicacoes.size >= this.max) {
            throw new Error(`Limite de ${this.max} câmeras publicadas para a internet ao mesmo tempo`);
        }
        const bin = this.ffmpeg && this.ffmpeg();
        if (!bin) throw new Error('ffmpeg não instalado neste PC');
        const origem = this.origem && this.origem(id);
        if (!origem) throw new Error('Câmera não está no retransmissor local');

        const args = [
            '-hide_banner', '-loglevel', 'warning', '-nostdin',
            '-fflags', 'nobuffer', '-flags', 'low_delay',
            '-rtsp_transport', 'tcp', '-i', origem,
            '-map', '0:v:0', '-c:v', 'copy', '-an',
            '-f', 'rtsp', '-rtsp_transport', 'tcp', url_destino
        ];
        const proc = this.spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
        const reg = { proc, expiraEm: Date.now() + ttl, iniciadaEm: Date.now() };
        this.publicacoes.set(id, reg);

        proc.stderr?.on('data', (d) => {
            const txt = mascarar(d.toString()).trim();
            if (txt) this.log('warn', `publicação remota ${id}: ${txt.slice(0, 300)}`);
        });
        proc.on('error', (err) => {
            this.log('error', `publicação remota ${id}: ${mascarar(err.message)}`);
            if (this.publicacoes.get(id) === reg) this.publicacoes.delete(id);
        });
        proc.on('exit', (code) => {
            if (this.publicacoes.get(id) === reg) {
                this.publicacoes.delete(id);
                this.log('warn', `publicação remota ${id} terminou (código ${code}); a API pede de novo se houver espectador`);
            }
        });
        this.log('info', `publicação remota ${id} iniciada (validade ${Math.round(ttl / 1000)} s)`);
        return { ativo: true };
    }

    /** Para a publicação de uma câmera (se houver). */
    parar(cameraId) {
        const id = String(cameraId || '');
        const reg = this.publicacoes.get(id);
        if (!reg) return { ativo: false };
        this.publicacoes.delete(id);
        try { reg.proc.kill(); } catch { /* já encerrou */ }
        this.log('info', `publicação remota ${id} parada`);
        return { ativo: false };
    }

    status() {
        return [...this.publicacoes.entries()].map(([id, reg]) => ({
            camera_id: id,
            ativo: !!reg.proc && reg.proc.exitCode === null,
            expira_em: new Date(reg.expiraEm).toISOString()
        }));
    }

    pararTodas() {
        for (const id of [...this.publicacoes.keys()]) this.parar(id);
    }

    /** Derruba o que passou do prazo (sem renovação da API). */
    _vigiar() {
        const agora = Date.now();
        for (const [id, reg] of this.publicacoes) {
            if (agora > reg.expiraEm) {
                this.log('info', `publicação remota ${id}: prazo vencido sem renovação`);
                this.parar(id);
            }
        }
    }
}

module.exports = { PublicadorRemoto, mascarar, MAX_PADRAO };
