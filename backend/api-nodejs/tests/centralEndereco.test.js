'use strict';

/**
 * Endereço da Central em tempo real: a API pergunta ao agente do evento o modo e os endereços.
 * O botão do Monitor tinha localhost fixo e, do celular, abria o próprio aparelho.
 */

const mockSend = jest.fn();
const mockRecursos = jest.fn(() => ({ central_acesso: true }));
const mockFind = jest.fn(() => 'AG1');

jest.mock('../src/config/supabase', () => ({ supabase: { from: () => ({}) } }));
jest.mock('../src/services/logger', () => ({ info: () => {}, warn: () => {}, debug: () => {}, error: () => {} }));
jest.mock('../src/services/agentService', () => ({
    findAgentForEvent: (...a) => mockFind(...a),
    recursos: (...a) => mockRecursos(...a),
    sendCommand: (...a) => mockSend(...a)
}));
jest.mock('../src/services/videoRelay', () => ({}));
jest.mock('../src/services/mp4Relay', () => ({}));
jest.mock('../src/modules/system/iaConfig.service', () => ({}));
jest.mock('../src/modules/system/gravacao.service', () => ({}));
jest.mock('../src/modules/system/notificacao.service', () => ({}));
jest.mock('../src/modules/system/watchlist.service', () => ({}));
jest.mock('../src/services/websocketService', () => ({ io: null }));

const controller = require('../src/modules/system/camera.controller');

const resposta = () => {
    const res = { statusCode: 200, corpo: null };
    res.status = (s) => { res.statusCode = s; return res; };
    res.json = (j) => { res.corpo = j; return res; };
    res.set = () => res;
    return res;
};

beforeEach(() => {
    mockSend.mockReset();
    mockRecursos.mockReset().mockReturnValue({ central_acesso: true });
    mockFind.mockReset().mockReturnValue('AG1');
});

test('devolve o modo e os endereços do agente do evento', async () => {
    mockSend.mockResolvedValue({
        acesso: 'tailscale',
        enderecos: ['http://localhost:8766/central/', 'http://100.70.235.77:8766/central/', 'http://pc-do-adorno:8766/central/']
    });
    const res = resposta();
    await controller.centralEndereco({ event: { id: 'E1' } }, res);
    expect(mockFind).toHaveBeenCalledWith('E1');
    expect(mockSend).toHaveBeenCalledWith('AG1', 'central_status', {}, 8000);
    expect(res.corpo).toEqual({
        success: true, acesso: 'tailscale',
        enderecos: ['http://localhost:8766/central/', 'http://100.70.235.77:8766/central/', 'http://pc-do-adorno:8766/central/']
    });
});

test('descarta o que não é endereço da Central e modo desconhecido vira "local"', async () => {
    mockSend.mockResolvedValue({ acesso: 'qualquer', enderecos: ['javascript:alert(1)', 'http://192.168.1.129:8766/central/', 'https://x/central/', 7] });
    const res = resposta();
    await controller.centralEndereco({ event: { id: 'E1' } }, res);
    expect(res.corpo.acesso).toBe('local');
    expect(res.corpo.enderecos).toEqual(['http://192.168.1.129:8766/central/']);
});

test('sem agente ou agente antigo: 409 sem chamar o agente', async () => {
    mockFind.mockReturnValue(null);
    let res = resposta();
    await controller.centralEndereco({ event: { id: 'E1' } }, res);
    expect(res.statusCode).toBe(409);
    expect(res.corpo.motivo).toBe('sem_agente');

    mockFind.mockReturnValue('AG1');
    mockRecursos.mockReturnValue({});
    res = resposta();
    await controller.centralEndereco({ event: { id: 'E1' } }, res);
    expect(res.statusCode).toBe(409);
    expect(res.corpo.motivo).toBe('agente_antigo');
    expect(mockSend).not.toHaveBeenCalled();
});

test('agente não responde: 502', async () => {
    mockSend.mockRejectedValue(new Error('Timeout'));
    const res = resposta();
    await controller.centralEndereco({ event: { id: 'E1' } }, res);
    expect(res.statusCode).toBe(502);
});
