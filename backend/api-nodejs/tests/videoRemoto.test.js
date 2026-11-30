'use strict';

const auth = require('../src/services/videoRemotoToken');
const { VideoRemotoSessao } = require('../src/services/videoRemotoSessao');

const SEGREDO = 'x'.repeat(40);
const EVENTO = '11111111-2222-3333-4444-555555555555';
const CAMERA = 'cam-01';
const CAMINHO = `ev${EVENTO}-cam${CAMERA}`;
const ENV = {
    VIDEO_REMOTO_SEGREDO: SEGREDO,
    VIDEO_REMOTO_API: 'http://video-remoto:9997',
    VIDEO_REMOTO_API_USUARIO: 'api',
    VIDEO_REMOTO_API_SENHA: 'senha-api',
    VIDEO_REMOTO_INGEST: 'video.exemplo.test:8554',
    VIDEO_REMOTO_WHEP_BASE: 'https://video.exemplo.test'
};

describe('videoRemotoToken', () => {
    test('caminho da câmera é previsível e rejeita ids fora do formato', () => {
        expect(auth.caminhoDaCamera(EVENTO, CAMERA)).toBe(CAMINHO);
        expect(() => auth.caminhoDaCamera('../x', CAMERA)).toThrow();
        expect(() => auth.caminhoDaCamera(EVENTO, 'a/b')).toThrow();
        expect(() => auth.caminhoDaCamera(EVENTO, '')).toThrow();
    });

    test('sem segredo forte nada é permitido', () => {
        expect(auth.chave({ VIDEO_REMOTO_SEGREDO: 'curto' })).toBeNull();
        expect(auth.decidirAuth({ action: 'publish', path: CAMINHO, user: 'agente', password: 'x' }, Date.now(), null)).toBe(false);
        expect(auth.decidirAuth({ action: 'read', path: CAMINHO, query: 'token=a.b' }, Date.now(), null)).toBe(false);
    });

    test('publicação: só com o usuário fixo e a senha derivada do caminho', () => {
        const senha = auth.senhaPublicacao(CAMINHO, SEGREDO);
        expect(auth.decidirAuth({ action: 'publish', path: CAMINHO, user: 'agente', password: senha }, Date.now(), SEGREDO)).toBe(true);
        expect(auth.decidirAuth({ action: 'publish', path: CAMINHO, user: 'agente', password: 'errada' }, Date.now(), SEGREDO)).toBe(false);
        expect(auth.decidirAuth({ action: 'publish', path: CAMINHO, user: 'outro', password: senha }, Date.now(), SEGREDO)).toBe(false);
        // senha de um caminho não vale para outra câmera
        const outra = `ev${EVENTO}-camOUTRA`;
        expect(auth.decidirAuth({ action: 'publish', path: outra, user: 'agente', password: senha }, Date.now(), SEGREDO)).toBe(false);
    });

    test('reprodução: token assinado, do mesmo caminho e dentro da validade', () => {
        const agora = Date.now();
        const token = auth.assinarVisto(CAMINHO, agora + 60000, SEGREDO);
        const query = `token=${token}`;
        expect(auth.decidirAuth({ action: 'read', path: CAMINHO, query }, agora, SEGREDO)).toBe(true);
        expect(auth.decidirAuth({ action: 'read', path: CAMINHO, query }, agora + 61000, SEGREDO)).toBe(false); // venceu
        expect(auth.decidirAuth({ action: 'read', path: `ev${EVENTO}-camOUTRA`, query }, agora, SEGREDO)).toBe(false);
        expect(auth.decidirAuth({ action: 'read', path: CAMINHO, query: '' }, agora, SEGREDO)).toBe(false);
    });

    test('token adulterado é recusado', () => {
        const agora = Date.now();
        const token = auth.assinarVisto(CAMINHO, agora + 60000, SEGREDO);
        const [corpo, sig] = token.split('.');
        const trocado = Buffer.from(JSON.stringify({ p: CAMINHO, e: agora + 999999999 })).toString('base64url');
        expect(auth.verificarVisto(`${trocado}.${sig}`, CAMINHO, agora, SEGREDO)).toBe(false);
        expect(auth.verificarVisto(`${corpo}.assinatura-falsa`, CAMINHO, agora, SEGREDO)).toBe(false);
        expect(auth.verificarVisto('lixo', CAMINHO, agora, SEGREDO)).toBe(false);
    });

    test('API de status do servidor de mídia: só com o usuário e a senha da API', () => {
        const antes = process.env.VIDEO_REMOTO_API_SENHA;
        process.env.VIDEO_REMOTO_API_SENHA = 'senha-api-com-16-ou-mais';
        try {
            expect(auth.decidirAuth({ action: 'api', path: '', user: 'api', password: 'senha-api-com-16-ou-mais' }, Date.now(), SEGREDO)).toBe(true);
            expect(auth.decidirAuth({ action: 'api', path: '', user: 'api', password: 'errada' }, Date.now(), SEGREDO)).toBe(false);
            expect(auth.decidirAuth({ action: 'metrics', path: '', user: 'outro', password: 'senha-api-com-16-ou-mais' }, Date.now(), SEGREDO)).toBe(false);
        } finally {
            if (antes === undefined) delete process.env.VIDEO_REMOTO_API_SENHA; else process.env.VIDEO_REMOTO_API_SENHA = antes;
        }
        delete process.env.VIDEO_REMOTO_API_SENHA;
        expect(auth.decidirAuth({ action: 'api', path: '', user: 'api', password: 'qualquer-coisa-longa' }, Date.now(), SEGREDO)).toBe(false);
    });
});

describe('VideoRemotoSessao', () => {
    const criarSessao = ({ prontoEm = 0, comandos = [], falhaPublicar = false } = {}) => {
        let agora = 1_000_000;
        const agentService = {
            sendCommand: jest.fn(async (agentId, comando, payload) => {
                comandos.push({ agentId, comando, payload });
                if (comando === 'video_remoto_publicar' && falhaPublicar) throw new Error('PC sem ffmpeg');
                return { ativo: true };
            })
        };
        let chamadasPronto = 0;
        const fetchImpl = jest.fn(async () => {
            chamadasPronto++;
            const pronto = chamadasPronto > prontoEm;
            return { ok: true, json: async () => ({ ready: pronto }) };
        });
        const sessao = new VideoRemotoSessao({ agentService, fetchImpl, env: ENV, agora: () => agora });
        return {
            sessao,
            agentService,
            avancar: (ms) => { agora += ms; },
            comandos
        };
    };

    test('primeiro acesso publica no PC do evento e devolve URL WHEP com token', async () => {
        const { sessao, comandos } = criarSessao({ prontoEm: 1 });
        const r = await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        expect(r.caminho).toBe(CAMINHO);
        expect(r.url.startsWith(`https://video.exemplo.test/${CAMINHO}/whep?token=`)).toBe(true);
        expect(comandos).toHaveLength(1);
        expect(comandos[0].comando).toBe('video_remoto_publicar');
        expect(comandos[0].payload.camera_id).toBe(CAMERA);
        expect(comandos[0].payload.ttl_ms).toBeGreaterThan(0);
        // a URL de publicação usa a senha derivada do caminho e o endereço de ingestão
        const senha = auth.senhaPublicacao(CAMINHO, SEGREDO);
        expect(comandos[0].payload.url_destino).toBe(`rtsp://agente:${senha}@video.exemplo.test:8554/${CAMINHO}`);
        sessao.caminhos.clear();
    });

    test('acesso repetido dentro da janela não publica de novo', async () => {
        const { sessao, comandos, avancar } = criarSessao({ prontoEm: 0 });
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        avancar(5000);
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        expect(comandos.filter(c => c.comando === 'video_remoto_publicar')).toHaveLength(1);
        sessao.caminhos.clear();
    });

    test('renova a publicação depois de 30 s com espectador', async () => {
        const { sessao, comandos, avancar } = criarSessao({ prontoEm: 0 });
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        avancar(31000);
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        expect(comandos.filter(c => c.comando === 'video_remoto_publicar')).toHaveLength(2);
        sessao.caminhos.clear();
    });

    test('sem PC do evento conectado: 503', async () => {
        const { sessao } = criarSessao();
        await expect(sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: null })).rejects.toMatchObject({ status: 503 });
    });

    test('sem configuração (segredo ausente): 503 e nada é publicado', async () => {
        const { agentService } = criarSessao();
        const sessao = new VideoRemotoSessao({ agentService, env: { ...ENV, VIDEO_REMOTO_SEGREDO: '' } });
        await expect(sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'a' })).rejects.toMatchObject({ status: 503 });
        expect(agentService.sendCommand).not.toHaveBeenCalled();
    });

    test('falha ao publicar no PC: 503 com a causa', async () => {
        const { sessao } = criarSessao({ falhaPublicar: true });
        await expect(sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'a' }))
            .rejects.toThrow(/PC sem ffmpeg/);
    });

    test('caminho que nunca fica pronto: 503 (sem token)', async () => {
        const { sessao } = criarSessao({ prontoEm: Infinity });
        // acelera a espera: o relógio é o da sessão, que não avança sozinho; forçamos o fim do prazo
        let t = 0;
        sessao._agora = () => (t += 4000);
        await expect(sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'a' })).rejects.toMatchObject({ status: 503 });
    });

    test('varredura para a publicação de quem parou de pedir (90 s)', async () => {
        const { sessao, comandos, avancar } = criarSessao({ prontoEm: 0 });
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        avancar(91000);
        await sessao.varrer();
        expect(comandos.map(c => c.comando)).toEqual(['video_remoto_publicar', 'video_remoto_parar']);
        expect(sessao.caminhos.size).toBe(0);
    });

    test('quem ainda assiste não é parado pela varredura', async () => {
        const { sessao, comandos, avancar } = criarSessao({ prontoEm: 0 });
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        avancar(60000);
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        avancar(60000);
        await sessao.varrer();
        expect(comandos.map(c => c.comando)).not.toContain('video_remoto_parar');
        sessao.caminhos.clear();
    });

    test('PC que cai: as publicações dele saem da lista', async () => {
        const { sessao } = criarSessao({ prontoEm: 0 });
        await sessao.abrir({ eventoId: EVENTO, cameraId: CAMERA, agentId: 'agente-1' });
        sessao.agenteDesconectou('agente-1');
        expect(sessao.caminhos.size).toBe(0);
    });
});
