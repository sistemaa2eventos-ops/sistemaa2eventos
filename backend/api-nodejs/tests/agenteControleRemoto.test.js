'use strict';

/**
 * Reiniciar e pausar o PC do evento pelo painel (Dispositivos > Agentes locais):
 *  - só admin; agente de outro evento ou desconectado: 404;
 *  - pausa exige pausado booleano; o estado volta na lista de agentes;
 *  - agente antigo (sem o comando): 409 com a orientação de rodar ligar-ia-facial.bat.
 */
const express = require('express');
const request = require('supertest');

const mockEstado = { papel: 'admin', agentes: new Map(), comandos: [], resposta: null, erro: null, auditoria: [] };

jest.mock('../src/services/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../src/middleware/auth', () => ({
    authenticate: (req, _res, next) => { req.user = { id: 'u1', role: mockEstado.papel }; next(); },
    authorize: (...papeis) => (req, res, next) => (papeis.includes(req.user.role) ? next() : res.status(403).json({ error: 'sem permissão' }))
}));
jest.mock('../src/middleware/eventMiddleware', () => ({ requireEvent: (req, _res, next) => { req.event = { id: 'E1' }; next(); } }));
jest.mock('../src/config/supabase', () => ({ supabase: { from: () => ({}) } }));
jest.mock('../src/services/audit.service', () => ({ logEntity: async (_req, acao) => { mockEstado.auditoria.push(acao); } }));
jest.mock('../src/services/agentService', () => ({
    agents: mockEstado.agentes,
    recursos: (id) => mockEstado.agentes.get(id)?.recursos || {},
    sendCommand: async (id, comando, payload) => {
        mockEstado.comandos.push([id, comando, payload]);
        if (mockEstado.erro) throw mockEstado.erro;
        return mockEstado.resposta;
    }
}));

const app = express();
app.use(express.json());
app.use('/agentes', require('../src/modules/devices/agent.routes'));

beforeEach(() => {
    mockEstado.papel = 'admin';
    mockEstado.agentes.clear();
    mockEstado.agentes.set('AG1', { agentInfo: { evento_id: 'E1' }, recursos: { controle_remoto: true }, pausado: false });
    mockEstado.agentes.set('AG2', { agentInfo: { evento_id: 'OUTRO' }, recursos: { controle_remoto: true } });
    mockEstado.comandos.length = 0;
    mockEstado.auditoria.length = 0;
    mockEstado.resposta = null;
    mockEstado.erro = null;
});

test('reiniciar manda o comando ao agente do evento e registra na auditoria', async () => {
    mockEstado.resposta = { ok: true, versao: '3.5.0' };
    const r = await request(app).post('/agentes/AG1/reiniciar');
    expect(r.status).toBe(200);
    expect(mockEstado.comandos).toEqual([['AG1', 'agente_reiniciar', {}]]);
    expect(mockEstado.auditoria).toEqual(['LOCAL_AGENT_RESTART']);
});

test('pausar e retomar guardam o estado no agente conectado', async () => {
    mockEstado.resposta = { pausado: true };
    let r = await request(app).post('/agentes/AG1/pausa').send({ pausado: true });
    expect(r.status).toBe(200);
    expect(mockEstado.comandos[0]).toEqual(['AG1', 'agente_pausar', { pausado: true }]);
    expect(mockEstado.agentes.get('AG1').pausado).toBe(true);

    mockEstado.resposta = { pausado: false };
    r = await request(app).post('/agentes/AG1/pausa').send({ pausado: false });
    expect(r.status).toBe(200);
    expect(mockEstado.agentes.get('AG1').pausado).toBe(false);
    expect(mockEstado.auditoria).toEqual(['LOCAL_AGENT_PAUSE', 'LOCAL_AGENT_RESUME']);
});

test('pausa sem booleano: 400 sem chamar o agente', async () => {
    const r = await request(app).post('/agentes/AG1/pausa').send({ pausado: 'sim' });
    expect(r.status).toBe(400);
    expect(mockEstado.comandos).toHaveLength(0);
});

test('supervisor não reinicia nem pausa', async () => {
    mockEstado.papel = 'supervisor';
    expect((await request(app).post('/agentes/AG1/reiniciar')).status).toBe(403);
    expect((await request(app).post('/agentes/AG1/pausa').send({ pausado: true })).status).toBe(403);
    expect(mockEstado.comandos).toHaveLength(0);
});

test('agente de outro evento ou desconectado: 404', async () => {
    expect((await request(app).post('/agentes/AG2/reiniciar')).status).toBe(404);
    expect((await request(app).post('/agentes/NAO-EXISTE/pausa').send({ pausado: true })).status).toBe(404);
    expect(mockEstado.comandos).toHaveLength(0);
});

test('agente antigo: 409 pedindo ligar-ia-facial.bat', async () => {
    mockEstado.erro = new Error('Comando desconhecido: agente_reiniciar');
    const r = await request(app).post('/agentes/AG1/reiniciar');
    expect(r.status).toBe(409);
    expect(JSON.stringify(r.body)).toMatch(/ligar-ia-facial\.bat/);
});
