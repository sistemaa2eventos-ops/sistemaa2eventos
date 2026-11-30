'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PublicadorRemoto, mascarar } = require('../src/videoRemoto');

// Processo falso: o "ffmpeg" fica vivo até mandarmos kill ou emitirmos exit
function fakeSpawn(registro) {
    return (bin, args) => {
        const proc = new EventEmitter();
        proc.exitCode = null;
        proc.killed = false;
        proc.stderr = new EventEmitter();
        proc.kill = () => { proc.killed = true; proc.exitCode = 0; proc.emit('exit', 0); };
        registro.push({ bin, args, proc });
        return proc;
    };
}

const URL_DESTINO = 'rtsp://agente:segredo@video.exemplo.test:8554/evX-camY';
const criar = (opcoes = {}) => {
    const spawns = [];
    const logs = [];
    const pub = new PublicadorRemoto({
        spawn: fakeSpawn(spawns),
        ffmpeg: () => 'C:/ffmpeg.exe',
        origem: (id) => `rtsp://u:p@127.0.0.1:8555/c_${id}_sub`,
        log: (n, m) => logs.push(`${n} ${m}`),
        ...opcoes
    });
    return { pub, spawns, logs };
};

test('publica com ffmpeg sem recodificar e sem áudio, origem = sub-stream local', () => {
    const { pub, spawns } = criar();
    const r = pub.publicar({ camera_id: 'cam-1', url_destino: URL_DESTINO, ttlMs: 60000 });
    assert.equal(r.ativo, true);
    assert.equal(spawns.length, 1);
    const a = spawns[0].args;
    assert.equal(spawns[0].bin, 'C:/ffmpeg.exe');
    assert.ok(a.includes('-c:v') && a[a.indexOf('-c:v') + 1] === 'copy', 'copia o vídeo');
    assert.ok(a.includes('-an'), 'sem áudio');
    assert.equal(a[a.indexOf('-i') + 1], 'rtsp://u:p@127.0.0.1:8555/c_cam-1_sub');
    assert.equal(a[a.length - 1], URL_DESTINO);
    pub.pararTodas();
});

test('renovar não abre outro ffmpeg', () => {
    const { pub, spawns } = criar();
    pub.publicar({ camera_id: 'cam-1', url_destino: URL_DESTINO, ttlMs: 10000 });
    const r = pub.publicar({ camera_id: 'cam-1', url_destino: URL_DESTINO, ttlMs: 10000 });
    assert.equal(r.renovado, true);
    assert.equal(spawns.length, 1);
    pub.pararTodas();
});

test('limite de câmeras simultâneas é respeitado', () => {
    const { pub } = criar({ max: 2 });
    pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO });
    pub.publicar({ camera_id: 'b', url_destino: URL_DESTINO });
    assert.throws(() => pub.publicar({ camera_id: 'c', url_destino: URL_DESTINO }), /Limite de 2/);
    pub.parar('a');
    assert.doesNotThrow(() => pub.publicar({ camera_id: 'c', url_destino: URL_DESTINO }));
    pub.pararTodas();
});

test('limite padrão é 16 câmeras', () => {
    const { pub } = criar();
    assert.equal(pub.max, 16);
});

test('rejeita id de câmera e destino fora do formato', () => {
    const { pub } = criar();
    assert.throws(() => pub.publicar({ camera_id: '../x', url_destino: URL_DESTINO }), /camera_id inválido/);
    assert.throws(() => pub.publicar({ camera_id: 'ok', url_destino: 'http://x' }), /url_destino inválida/);
});

test('sem ffmpeg ou sem origem local, não publica', () => {
    const semFf = criar({ ffmpeg: () => null });
    assert.throws(() => semFf.pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO }), /ffmpeg não instalado/);
    const semOrigem = criar({ origem: () => null });
    assert.throws(() => semOrigem.pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO }), /retransmissor local/);
});

test('ttl é limitado entre 5 s e 120 s', () => {
    const { pub } = criar();
    pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO, ttlMs: 1 });
    const curto = pub.publicacoes.get('a').expiraEm - Date.now();
    assert.ok(curto >= 4000 && curto <= 6000, `ttl mínimo ~5 s, veio ${curto}`);
    pub.publicar({ camera_id: 'b', url_destino: URL_DESTINO, ttlMs: 999999999 });
    const longo = pub.publicacoes.get('b').expiraEm - Date.now();
    assert.ok(longo <= 120500, `ttl máximo ~120 s, veio ${longo}`);
    pub.pararTodas();
});

test('vigia para publicação sem renovação dentro do prazo', () => {
    const { pub } = criar();
    pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO, ttlMs: 5000 });
    pub.publicacoes.get('a').expiraEm = Date.now() - 1; // venceu
    pub._vigiar();
    assert.equal(pub.publicacoes.has('a'), false);
});

test('processo que cai sai da lista (a API publica de novo no próximo acesso)', () => {
    const { pub, spawns } = criar();
    pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO });
    spawns[0].proc.exitCode = 1;
    spawns[0].proc.emit('exit', 1);
    assert.equal(pub.publicacoes.has('a'), false);
    const r = pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO });
    assert.equal(r.renovado, undefined);
    assert.equal(spawns.length, 2);
    pub.pararTodas();
});

test('senha do destino nunca aparece nos logs', () => {
    const { pub, spawns, logs } = criar();
    pub.publicar({ camera_id: 'a', url_destino: URL_DESTINO });
    spawns[0].proc.stderr.emit('data', Buffer.from(`erro em ${URL_DESTINO} e rtsp://u:p@127.0.0.1:8555/x`));
    assert.ok(logs.every(l => !l.includes('segredo') && !l.includes('u:p@')), logs.join('\n'));
    assert.equal(mascarar('rtsp://a:b@h/x'), 'rtsp://***@h/x');
    pub.pararTodas();
});

test('parar uma câmera que não publica é seguro', () => {
    const { pub } = criar();
    assert.deepEqual(pub.parar('nada'), { ativo: false });
});
