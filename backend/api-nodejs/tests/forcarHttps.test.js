'use strict';

/**
 * Redirecionamento para HTTPS em produção. O servidor de mídia chama a autorização por
 * http://api:3001 de dentro do Docker; redirecionado, ele seguia para https e toda publicação
 * e leitura do vídeo remoto era negada.
 */
const forcarHttps = require('../src/middleware/forcarHttps');

const pedido = (path, host = 'api:3001', extra = {}) => ({
    path, url: path, secure: false,
    get: (h) => ({ host, 'x-forwarded-proto': extra.proto }[h.toLowerCase()]),
});
const rodar = (req) => {
    const res = { destino: null, redirect(u) { this.destino = u; } };
    let seguiu = false;
    forcarHttps(req, res, () => { seguiu = true; });
    return { seguiu, destino: res.destino };
};

const envAntes = process.env.NODE_ENV;
beforeAll(() => { process.env.NODE_ENV = 'production'; });
afterAll(() => { process.env.NODE_ENV = envAntes; });

test('autorização do servidor de mídia (http://api:3001) não é redirecionada', () => {
    expect(rodar(pedido('/api/video-remoto/auth'))).toEqual({ seguiu: true, destino: null });
});

test('outra rota por http interno continua redirecionada para https', () => {
    expect(rodar(pedido('/api/cameras'))).toEqual({ seguiu: false, destino: 'https://api:3001/api/cameras' });
});

test('só o caminho exato fica de fora', () => {
    expect(rodar(pedido('/api/video-remoto/auth2')).seguiu).toBe(false);
    expect(rodar(pedido('/api/video-remoto/outra')).seguiu).toBe(false);
});

test('vindo do gateway com X-Forwarded-Proto https segue normal', () => {
    expect(rodar(pedido('/api/cameras', 'painel.nzt.app.br', { proto: 'https' })).seguiu).toBe(true);
});

test('healthcheck, leitores e localhost seguem como antes', () => {
    expect(rodar(pedido('/ready')).seguiu).toBe(true);
    expect(rodar(pedido('/api/intelbras/evento')).seguiu).toBe(true);
    expect(rodar(pedido('/api/cameras', 'localhost:3001')).seguiu).toBe(true);
});
