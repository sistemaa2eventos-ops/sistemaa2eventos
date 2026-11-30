'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PublicadorRemoto, mascarar } = require('../src/videoRemoto');

// Processo falso: o "ffmpeg" fica vivo até receber 'q', kill ou emitirmos exit
function fakeSpawn(registro) {
    return (bin, args) => {
        const proc = new EventEmitter();
        proc.exitCode = null;
        proc.killed = false;
        proc.stderr = new EventEmitter();
        proc.recebido = '';
        const sair = (code) => { if (proc.exitCode !== null) return; proc.exitCode = code; proc.emit('exit', code); };
        proc.stdin = { write: (t) => { proc.recebido += t; if (t.includes('q')) sair(0); }, end: () => {} };
        proc.kill = () => { proc.killed = true; sair(1); };
        proc.sair = sair;
        registro.push({ bin, args, proc });
        return proc;
    };
}

const CERT = '-----BEGIN CERTIFICATE-----\nMIIBteste\n-----END CERTIFICATE-----\n';
const SRT = { tipo: 'srt', url: 'srt://203.0.113.10:8890?streamid=publish:evX-camY:pub-1:senhaSecreta&passphrase=frase-secreta-123&pbkeylen=32&latency=300000' };
const RTSPS = { tipo: 'rtsps', url: 'rtsps://pub-1:senhaSecreta@203.0.113.10:8322/evX-camY', ca: CERT };
const DESTINOS = [SRT, RTSPS];

const criar = (opcoes = {}) => {
    const spawns = [];
    const logs = [];
    const dirCa = fs.mkdtempSync(path.join(os.tmpdir(), 'pub-remoto-'));
    const pub = new PublicadorRemoto({
        spawn: fakeSpawn(spawns),
        ffmpeg: () => 'C:/ffmpeg.exe',
        origem: (id) => `rtsp://u:p@127.0.0.1:8555/c_${id}_sub`,
        dirCa,
        log: (n, m) => logs.push(`${n} ${m}`),
        ...opcoes
    });
    return { pub, spawns, logs, dirCa };
};
const saida = (args) => args[args.length - 1];

test('publica por SRT primeiro: cópia sem recodificar, sem áudio, MPEG-TS sem espera', () => {
    const { pub, spawns } = criar();
    const r = pub.publicar({ camera_id: 'cam-1', destinos: DESTINOS, ttlMs: 60000 });
    assert.equal(r.ativo, true);
    assert.equal(r.transporte, 'srt');
    const a = spawns[0].args;
    assert.equal(a[a.indexOf('-i') + 1], 'rtsp://u:p@127.0.0.1:8555/c_cam-1_sub');
    assert.equal(a[a.indexOf('-c:v') + 1], 'copy');
    assert.ok(a.includes('-an'));
    assert.equal(a[a.indexOf('-f') + 1], 'mpegts');
    assert.equal(a[a.indexOf('-muxdelay') + 1], '0');
    assert.equal(saida(a), SRT.url);
    pub.pararTodas();
});

test('SRT que cai logo no começo (UDP bloqueado): tenta RTSPS conferindo o certificado do servidor', () => {
    const { pub, spawns, logs, dirCa } = criar();
    pub.publicar({ camera_id: 'cam-1', destinos: DESTINOS });
    spawns[0].proc.sair(1); // SRT não conectou
    assert.equal(spawns.length, 2);
    const a = spawns[1].args;
    assert.equal(saida(a), RTSPS.url);
    assert.equal(a[a.indexOf('-tls_verify') + 1], '1');
    const ca = a[a.indexOf('-ca_file') + 1];
    assert.equal(path.dirname(ca), dirCa);
    assert.equal(fs.readFileSync(ca, 'utf8'), CERT);
    assert.equal(pub.status()[0].transporte, 'rtsps');
    assert.ok(logs.some(l => /srt não conectou.*tentando rtsps/.test(l)));
    pub.pararTodas();
});

test('SRT que falhou: as próximas câmeras começam direto pelo RTSPS (por 10 min)', () => {
    const { pub, spawns } = criar();
    pub.publicar({ camera_id: 'cam-1', destinos: DESTINOS });
    spawns[0].proc.sair(1); // SRT não conectou
    pub.publicar({ camera_id: 'cam-2', destinos: DESTINOS });
    assert.equal(saida(spawns[2].args), RTSPS.url, 'segunda câmera já começa pela reserva');
    assert.equal(spawns.length, 3);
    // passados 10 min, volta a tentar SRT primeiro
    pub.srtFalhouEm = Date.now() - 11 * 60 * 1000;
    pub.publicar({ camera_id: 'cam-3', destinos: DESTINOS });
    assert.equal(saida(spawns[3].args), SRT.url);
    pub.pararTodas();
});

test('queda depois de conectar não troca de transporte: sai da lista (a API pede de novo)', () => {
    const { pub, spawns } = criar({ falhaRapidaMs: 1 });
    pub.publicar({ camera_id: 'cam-1', destinos: DESTINOS });
    const inicio = Date.now();
    while (Date.now() - inicio < 5) { /* passa da janela de falha rápida */ }
    spawns[0].proc.sair(1);
    assert.equal(spawns.length, 1);
    assert.equal(pub.publicacoes.has('cam-1'), false);
});

test('último destino falhando: sai da lista', () => {
    const { pub, spawns } = criar();
    pub.publicar({ camera_id: 'cam-1', destinos: DESTINOS });
    spawns[0].proc.sair(1);
    spawns[1].proc.sair(1);
    assert.equal(pub.publicacoes.has('cam-1'), false);
    assert.equal(spawns.length, 2);
});

test('renovar não abre outro ffmpeg e guarda as credenciais novas', () => {
    const { pub, spawns } = criar();
    pub.publicar({ camera_id: 'cam-1', destinos: DESTINOS, ttlMs: 10000 });
    const novos = [{ ...SRT, url: SRT.url.replace('pub-1', 'pub-2') }, RTSPS];
    const r = pub.publicar({ camera_id: 'cam-1', destinos: novos, ttlMs: 10000 });
    assert.equal(r.renovado, true);
    assert.equal(spawns.length, 1);
    assert.equal(pub.publicacoes.get('cam-1').destinos[0].url, novos[0].url);
    pub.pararTodas();
});

test('parada limpa: manda q ao ffmpeg (o servidor libera o caminho na hora)', () => {
    const { pub, spawns } = criar();
    pub.publicar({ camera_id: 'cam-1', destinos: DESTINOS });
    pub.parar('cam-1');
    assert.equal(spawns[0].proc.recebido, 'q');
    assert.equal(spawns[0].proc.exitCode, 0);
    assert.equal(spawns[0].proc.killed, false);
    assert.equal(spawns.length, 1, 'parar não dispara troca de transporte');
});

test('limite de câmeras simultâneas é respeitado; padrão 16', () => {
    const { pub } = criar({ max: 2 });
    pub.publicar({ camera_id: 'a', destinos: DESTINOS });
    pub.publicar({ camera_id: 'b', destinos: DESTINOS });
    assert.throws(() => pub.publicar({ camera_id: 'c', destinos: DESTINOS }), /Limite de 2/);
    pub.parar('a');
    assert.doesNotThrow(() => pub.publicar({ camera_id: 'c', destinos: DESTINOS }));
    pub.pararTodas();
    assert.equal(criar().pub.max, 16);
});

test('rejeita id, destino e certificado fora do formato', () => {
    const { pub } = criar();
    assert.throws(() => pub.publicar({ camera_id: '../x', destinos: DESTINOS }), /camera_id inválido/);
    assert.throws(() => pub.publicar({ camera_id: 'ok', destinos: [] }), /nenhum destino/);
    assert.throws(() => pub.publicar({ camera_id: 'ok', destinos: [{ tipo: 'srt', url: 'http://x' }] }), /destino srt inválido/);
    assert.throws(() => pub.publicar({ camera_id: 'ok', destinos: [{ tipo: 'ftp', url: 'ftp://x' }] }), /inválido/);
    assert.throws(() => pub.publicar({ camera_id: 'ok', destinos: [{ ...RTSPS, ca: 'não é certificado' }] }), /certificado válido/);
    assert.throws(() => pub.publicar({ camera_id: 'ok', destinos: [{ ...RTSPS, ca: undefined }] }), /certificado válido/);
});

test('compatibilidade: pedido da API antiga (url_destino RTSP) ainda publica', () => {
    const { pub, spawns } = criar();
    pub.publicar({ camera_id: 'a', url_destino: 'rtsp://agente:x@203.0.113.10:8554/evX-camY' });
    assert.equal(saida(spawns[0].args), 'rtsp://agente:x@203.0.113.10:8554/evX-camY');
    assert.equal(pub.status()[0].transporte, 'rtsp');
    pub.pararTodas();
});

test('sem ffmpeg ou sem origem local, não publica', () => {
    assert.throws(() => criar({ ffmpeg: () => null }).pub.publicar({ camera_id: 'a', destinos: DESTINOS }), /ffmpeg não instalado/);
    assert.throws(() => criar({ origem: () => null }).pub.publicar({ camera_id: 'a', destinos: DESTINOS }), /retransmissor local/);
});

test('ttl é limitado entre 5 s e 120 s; vigia para o que venceu', () => {
    const { pub } = criar();
    pub.publicar({ camera_id: 'a', destinos: DESTINOS, ttlMs: 1 });
    const curto = pub.publicacoes.get('a').expiraEm - Date.now();
    assert.ok(curto >= 4000 && curto <= 6000, `ttl mínimo ~5 s, veio ${curto}`);
    pub.publicar({ camera_id: 'b', destinos: DESTINOS, ttlMs: 999999999 });
    assert.ok(pub.publicacoes.get('b').expiraEm - Date.now() <= 120500);
    pub.publicacoes.get('a').expiraEm = Date.now() - 1;
    pub._vigiar();
    assert.equal(pub.publicacoes.has('a'), false);
    pub.pararTodas();
});

test('senha, streamid e passphrase nunca aparecem nos logs', () => {
    const { pub, spawns, logs } = criar();
    pub.publicar({ camera_id: 'a', destinos: DESTINOS });
    spawns[0].proc.stderr.emit('data', Buffer.from(`Error opening output file ${SRT.url}`));
    spawns[0].proc.sair(1);
    spawns[1].proc.stderr.emit('data', Buffer.from(`erro em ${RTSPS.url} e rtsp://u:p@127.0.0.1:8555/x`));
    const tudo = logs.join('\n');
    for (const segredo of ['senhaSecreta', 'frase-secreta-123', 'u:p@']) assert.ok(!tudo.includes(segredo), `${segredo} vazou:\n${tudo}`);
    assert.equal(mascarar('srt://h:1?streamid=publish:a:b:c&passphrase=x&latency=1'), 'srt://h:1?streamid=***&passphrase=***&latency=1');
    assert.equal(mascarar('rtsps://a:b@h/x'), 'rtsps://***@h/x');
    pub.pararTodas();
});

test('parar uma câmera que não publica é seguro', () => {
    const { pub } = criar();
    assert.deepEqual(pub.parar('nada'), { ativo: false });
});
