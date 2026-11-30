'use strict';

/**
 * Publicação remota das câmeras: o sub-stream de uma câmera (copiado do retransmissor local, sem
 * recodificar) sobe para o servidor de mídia da VPS (MediaMTX) só enquanto alguém assiste de fora.
 * Quem decide quando começar e parar é a API (ela renova o pedido enquanto há espectador).
 *
 * Transporte, em ordem (a API manda a lista "destinos", com credencial nova a cada pedido):
 *   1. SRT (UDP, AES-256): retransmite o que se perde e descarta o que chega tarde, sem acumular atraso.
 *   2. RTSPS (TCP com TLS): reserva quando a rede do evento bloqueia UDP. Só aceita o certificado do
 *      servidor de mídia que veio da API (-tls_verify 1 -ca_file), então não há intermediário.
 * Se o SRT cair nos primeiros FALHA_RAPIDA_MS, o agente tenta o próximo destino e, por 10 minutos,
 * começa as próximas publicações direto pela reserva.
 *
 * Proteções do lado do PC do evento:
 *   - limite de câmeras publicadas ao mesmo tempo (VIDEO_REMOTO_MAX, padrão 16);
 *   - prazo de validade por pedido: sem renovação, a publicação para sozinha;
 *   - parada limpa ('q' no ffmpeg): o servidor libera o caminho na hora (ele não aceita um segundo
 *     publicador no mesmo caminho, então uma parada brusca travaria a próxima publicação por segundos);
 *   - senha, streamid e passphrase nunca vão para o log.
 */

const fs = require('fs');
const path = require('path');
const { spawn: spawnPadrao } = require('child_process');

const MAX_PADRAO = 16;
const TTL_MIN_MS = 5000;
const TTL_MAX_MS = 120000;
const VIGIA_MS = 5000;
const FALHA_RAPIDA_MS = 8000;
const PARADA_LIMPA_MS = 1500;
// SRT que não conectou: as próximas publicações começam pela reserva por este tempo (a rede do evento
// não muda no meio do evento; evita gastar ~6 s tentando SRT a cada câmera aberta)
const MEMORIA_SRT_FALHOU_MS = 10 * 60 * 1000;
const ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const URL_RE = {
    srt: /^srt:\/\/[^\s]+$/,
    rtsps: /^rtsps:\/\/[^\s]+$/,
    rtsp: /^rtsp:\/\/[^\s]+$/ // pedido de API antiga (sem criptografia), aceito só para compatibilidade
};
const PEM_RE = /^-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----\s*$/;

// Senhas, streamid (leva usuário e senha no SRT) e passphrase nunca vão para o log
const mascarar = (texto) => String(texto || '')
    .replace(/(rtsps?):\/\/[^@\s]*@/g, '$1://***@')
    .replace(/streamid=[^&\s]*/g, 'streamid=***')
    .replace(/passphrase=[^&\s]*/g, 'passphrase=***');

class PublicadorRemoto {
    /**
     * @param {object} opcoes
     * @param {Function} [opcoes.spawn]   injetável nos testes
     * @param {Function} opcoes.ffmpeg    () => caminho do ffmpeg, ou null se não instalado
     * @param {Function} opcoes.origem    (cameraId) => URL RTSP local do sub-stream, ou null
     * @param {number}   [opcoes.max]     limite de publicações simultâneas
     * @param {string}   [opcoes.dirCa]   pasta onde gravar o certificado do servidor de mídia
     * @param {number}   [opcoes.falhaRapidaMs]
     * @param {Function} [opcoes.log]     (nivel, msg)
     */
    constructor({ spawn = spawnPadrao, ffmpeg, origem, max, dirCa, falhaRapidaMs, log = () => {} } = {}) {
        this.spawn = spawn;
        this.ffmpeg = ffmpeg;
        this.origem = origem;
        this.max = Number(max) > 0 ? Number(max) : MAX_PADRAO;
        this.dirCa = dirCa || path.join(__dirname, '..');
        this.falhaRapidaMs = Number(falhaRapidaMs) > 0 ? Number(falhaRapidaMs) : FALHA_RAPIDA_MS;
        this.log = log;
        this.srtFalhouEm = 0;
        this.publicacoes = new Map(); // cameraId → { proc, destinos, indice, transporte, expiraEm, inicioTentativa, parando }
        this.vigia = setInterval(() => this._vigiar(), VIGIA_MS);
        if (this.vigia.unref) this.vigia.unref();
    }

    /** Normaliza e valida a lista de destinos vinda da API. */
    _destinos({ destinos, url_destino }) {
        const lista = Array.isArray(destinos) ? destinos
            : (url_destino ? [{ tipo: 'rtsp', url: url_destino }] : []);
        if (!lista.length) throw new Error('nenhum destino de publicação');
        return lista.map((d) => {
            const tipo = String(d?.tipo || '');
            if (!URL_RE[tipo] || !URL_RE[tipo].test(String(d.url || ''))) throw new Error(`destino ${tipo || '?'} inválido`);
            if (tipo === 'rtsps' && (typeof d.ca !== 'string' || d.ca.length > 10000 || !PEM_RE.test(d.ca))) {
                throw new Error('destino rtsps sem certificado válido');
            }
            return { tipo, url: String(d.url), ca: tipo === 'rtsps' ? d.ca : undefined };
        });
    }

    /** Grava o certificado do servidor de mídia (só reescreve se mudou) e devolve o caminho. */
    _arquivoCa(pem) {
        const arq = path.join(this.dirCa, '.video-remoto-ca.pem');
        let atual = null;
        try { atual = fs.readFileSync(arq, 'utf8'); } catch { /* ainda não existe */ }
        if (atual !== pem) fs.writeFileSync(arq, pem, { mode: 0o644 });
        return arq;
    }

    _argumentos(origem, destino) {
        const entrada = [
            '-hide_banner', '-loglevel', 'warning',
            '-fflags', 'nobuffer', '-flags', 'low_delay',
            '-rtsp_transport', 'tcp', '-i', origem,
            '-map', '0:v:0', '-c:v', 'copy', '-an'
        ];
        if (destino.tipo === 'srt') {
            // MPEG-TS sem espera de multiplexação (o padrão segura ~0,7 s)
            return [...entrada, '-muxdelay', '0', '-muxpreload', '0', '-f', 'mpegts', destino.url];
        }
        if (destino.tipo === 'rtsps') {
            return [...entrada, '-f', 'rtsp', '-rtsp_transport', 'tcp',
                '-tls_verify', '1', '-ca_file', this._arquivoCa(destino.ca), destino.url];
        }
        return [...entrada, '-f', 'rtsp', '-rtsp_transport', 'tcp', destino.url];
    }

    /**
     * Começa (ou renova o prazo de) a publicação de uma câmera.
     * @returns {{ativo: boolean, renovado?: boolean, transporte?: string}}
     */
    publicar({ camera_id, destinos, url_destino, ttlMs }) {
        const id = String(camera_id || '');
        if (!ID_RE.test(id)) throw new Error('camera_id inválido');
        const lista = this._destinos({ destinos, url_destino });
        const ttl = Math.min(TTL_MAX_MS, Math.max(TTL_MIN_MS, Number(ttlMs) || 60000));

        const atual = this.publicacoes.get(id);
        if (atual && atual.proc && atual.proc.exitCode === null && !atual.proc.killed) {
            atual.expiraEm = Date.now() + ttl;
            atual.destinos = lista; // credenciais novas, para uma eventual troca de transporte
            return { ativo: true, renovado: true, transporte: atual.transporte };
        }
        if (atual) this.publicacoes.delete(id);

        if (this.publicacoes.size >= this.max) {
            throw new Error(`Limite de ${this.max} câmeras publicadas para a internet ao mesmo tempo`);
        }
        const bin = this.ffmpeg && this.ffmpeg();
        if (!bin) throw new Error('ffmpeg não instalado neste PC');
        const origem = this.origem && this.origem(id);
        if (!origem) throw new Error('Câmera não está no retransmissor local');

        // SRT falhou há pouco e há reserva: começa por ela
        let indice = 0;
        if (Date.now() - this.srtFalhouEm < MEMORIA_SRT_FALHOU_MS) {
            const reserva = lista.findIndex(d => d.tipo !== 'srt');
            if (reserva > 0) indice = reserva;
        }
        const reg = { proc: null, destinos: lista, indice, transporte: null, expiraEm: Date.now() + ttl, origem, bin, parando: false };
        this.publicacoes.set(id, reg);
        this._iniciar(id, reg);
        return { ativo: true, transporte: reg.transporte };
    }

    _iniciar(id, reg) {
        const destino = reg.destinos[reg.indice];
        const proc = this.spawn(reg.bin, this._argumentos(reg.origem, destino), { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
        reg.proc = proc;
        reg.transporte = destino.tipo;
        reg.inicioTentativa = Date.now();

        proc.stderr?.on('data', (d) => {
            const txt = mascarar(d.toString()).trim();
            if (txt) this.log('warn', `publicação remota ${id} (${destino.tipo}): ${txt.slice(0, 300)}`);
        });
        proc.on('error', (err) => this.log('error', `publicação remota ${id} (${destino.tipo}): ${mascarar(err.message)}`));
        proc.on('exit', (code) => {
            if (this.publicacoes.get(id) !== reg || reg.parando || reg.proc !== proc) return;
            const rapido = Date.now() - reg.inicioTentativa < this.falhaRapidaMs;
            if (rapido && reg.indice + 1 < reg.destinos.length) {
                if (destino.tipo === 'srt') this.srtFalhouEm = Date.now();
                reg.indice += 1;
                this.log('warn', `publicação remota ${id}: ${destino.tipo} não conectou (código ${code}); tentando ${reg.destinos[reg.indice].tipo}`);
                this._iniciar(id, reg);
                return;
            }
            this.publicacoes.delete(id);
            this.log('warn', `publicação remota ${id} (${destino.tipo}) terminou (código ${code}); a API pede de novo se houver espectador`);
        });
        this.log('info', `publicação remota ${id} iniciada por ${destino.tipo}`);
    }

    /** Para a publicação de uma câmera (se houver), de forma limpa. */
    parar(cameraId) {
        const id = String(cameraId || '');
        const reg = this.publicacoes.get(id);
        if (!reg) return { ativo: false };
        this.publicacoes.delete(id);
        reg.parando = true;
        const proc = reg.proc;
        try { proc.stdin?.write('q'); proc.stdin?.end(); } catch { /* já encerrou */ }
        const forcar = setTimeout(() => {
            if (proc.exitCode === null) { try { proc.kill(); } catch { /* já encerrou */ } }
        }, PARADA_LIMPA_MS);
        if (forcar.unref) forcar.unref();
        this.log('info', `publicação remota ${id} parada`);
        return { ativo: false };
    }

    status() {
        return [...this.publicacoes.entries()].map(([id, reg]) => ({
            camera_id: id,
            ativo: !!reg.proc && reg.proc.exitCode === null,
            transporte: reg.transporte,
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
