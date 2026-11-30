'use strict';

/**
 * Vídeo direto pela rede do evento (celular no Wi-Fi): a API só repassa a oferta WebRTC ao agente do
 * evento da câmera e devolve a resposta. Confere que nada sai sem câmera do evento, sem agente novo ou
 * com oferta que não é SDP.
 */

let mockCamera = null;
const mockSend = jest.fn();
const mockRecursos = jest.fn(() => ({ webrtc_rede: true }));
const mockFind = jest.fn(() => 'AG1');
const mockFiltros = [];

jest.mock('../src/config/supabase', () => {
    const q = {
        select: () => q,
        eq: (c, v) => { mockFiltros.push([c, v]); return q; },
        maybeSingle: async () => ({ data: mockCamera })
    };
    return { supabase: { from: () => q } };
});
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

const OFERTA = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n';
const resposta = () => {
    const res = { statusCode: 200, corpo: null, headers: {} };
    res.status = (s) => { res.statusCode = s; return res; };
    res.json = (j) => { res.corpo = j; return res; };
    res.set = (k, v) => { res.headers[k] = v; return res; };
    return res;
};
const pedido = (body) => ({ params: { id: 'cam1' }, body, event: { id: 'E1' }, user: { id: 'u1' } });

beforeEach(() => {
    mockCamera = { id: 'cam1', evento_id: 'E1', status: 'ativa' };
    mockSend.mockReset();
    mockRecursos.mockReset().mockReturnValue({ webrtc_rede: true });
    mockFind.mockReset().mockReturnValue('AG1');
    mockFiltros.length = 0;
});

describe('POST /cameras/:id/webrtc-rede', () => {
    test('repassa a oferta ao agente do evento e devolve a resposta', async () => {
        mockSend.mockResolvedValue({ sdp: 'v=0\r\nresposta' });
        const res = resposta();
        await controller.webrtcRede(pedido({ sdp: OFERTA, qualidade: 'foco' }), res);
        expect(res.statusCode).toBe(200);
        expect(res.corpo).toEqual({ success: true, sdp: 'v=0\r\nresposta' });
        expect(mockFind).toHaveBeenCalledWith('E1');
        // Canal principal: o canal de vídeo do agente recusa tudo que não seja gravacao_ler
        expect(mockSend).toHaveBeenCalledWith('AG1', 'webrtc_rede', { camera_id: 'cam1', qualidade: 'foco', sdp: OFERTA }, 15000);
        expect(mockFiltros).toContainEqual(['evento_id', 'E1']);
    });

    test('qualidade desconhecida vira mini', async () => {
        mockSend.mockResolvedValue({ sdp: 'v=0\r\n' });
        await controller.webrtcRede(pedido({ sdp: OFERTA, qualidade: 'xyz' }), resposta());
        expect(mockSend.mock.calls[0][2].qualidade).toBe('mini');
    });

    test('oferta que não é SDP ou grande demais: 400 sem chamar o agente', async () => {
        for (const sdp of [undefined, 'oi', 'v=0' + 'x'.repeat(70 * 1024)]) {
            const res = resposta();
            await controller.webrtcRede(pedido({ sdp }), res);
            expect(res.statusCode).toBe(400);
        }
        expect(mockSend).not.toHaveBeenCalled();
    });

    test('câmera fora do evento: 404', async () => {
        mockCamera = null;
        const res = resposta();
        await controller.webrtcRede(pedido({ sdp: OFERTA }), res);
        expect(res.statusCode).toBe(404);
        expect(mockSend).not.toHaveBeenCalled();
    });

    test('câmera desativada: 423', async () => {
        mockCamera.status = 'desativada';
        const res = resposta();
        await controller.webrtcRede(pedido({ sdp: OFERTA }), res);
        expect(res.statusCode).toBe(423);
    });

    test('sem agente ou agente antigo: 409 (o painel usa a internet)', async () => {
        mockFind.mockReturnValue(null);
        let res = resposta();
        await controller.webrtcRede(pedido({ sdp: OFERTA }), res);
        expect(res.statusCode).toBe(409);
        expect(res.corpo.motivo).toBe('sem_agente');

        mockFind.mockReturnValue('AG1');
        mockRecursos.mockReturnValue({});
        res = resposta();
        await controller.webrtcRede(pedido({ sdp: OFERTA }), res);
        expect(res.statusCode).toBe(409);
        expect(res.corpo.motivo).toBe('agente_antigo');
        expect(mockSend).not.toHaveBeenCalled();
    });

    test('agente falha ou devolve lixo: 502 sem vazar o erro', async () => {
        mockSend.mockRejectedValue(new Error('Câmera não está no retransmissor local'));
        let res = resposta();
        await controller.webrtcRede(pedido({ sdp: OFERTA }), res);
        expect(res.statusCode).toBe(502);
        expect(res.corpo.error).not.toMatch(/retransmissor/);

        mockSend.mockResolvedValue({ sdp: '<html>' });
        res = resposta();
        await controller.webrtcRede(pedido({ sdp: OFERTA }), res);
        expect(res.statusCode).toBe(502);
    });
});
