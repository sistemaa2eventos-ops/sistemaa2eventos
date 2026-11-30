'use strict';

/**
 * Alerta da watchlist para os agentes de campo: ficha completa venha o alerta de onde vier
 * (câmera e leitor não mandavam função, empresa nem pulseira), fotos como arquivo no Telegram
 * (sem link público do Storage) e o mesmo conteúdo no e-mail.
 */

const mockTabelas = {};
const mockPost = jest.fn();
const mockSendMail = jest.fn(async () => ({ messageId: 'x' }));
const mockSituacao = jest.fn();
const mockAreas = jest.fn();
const mockBaixar = jest.fn();

function mockConsulta(tabela) {
    const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => {
            const v = mockTabelas[tabela];
            if (v instanceof Error) return { data: null, error: v };
            return { data: v ?? null, error: null };
        },
    };
    return q;
}

jest.mock('../src/config/supabase', () => ({ supabase: { from: (t) => mockConsulta(t) } }));
jest.mock('../src/services/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../src/modules/checkin/fiscalizacaoSituacao.service', () => ({
    situacaoFiscal: (...a) => mockSituacao(...a),
    areasDaPessoa: (...a) => mockAreas(...a),
}));
jest.mock('../src/services/storageSeguro', () => ({
    baixarArquivo: (...a) => mockBaixar(...a),
    BUCKETS_FOTO: ['selfies', 'avatars', 'fotos-perfil'],
}));
jest.mock('axios', () => ({ post: (...a) => mockPost(...a) }));
jest.mock('nodemailer', () => ({ createTransport: () => ({ sendMail: (...a) => mockSendMail(...a) }) }));
jest.mock('../src/services/websocketService', () => ({ emit: jest.fn() }));

const ficha = require('../src/modules/system/watchlistFicha');
const watchlistService = require('../src/modules/system/watchlist.service');
const emailService = require('../src/services/emailService');

const PESSOA = {
    id: 'p1', nome_completo: 'Fulano <de> Tal', nome_credencial: 'Fulano', cpf: '12345678901', telefone: '11987654321',
    funcao: 'Segurança', tipo_pessoa: 'colaborador', numero_pulseira: '999', foto_url: 'https://x/storage/v1/object/public/selfies/a.jpg',
    ativo: true, status_acesso: 'autorizado', bloqueado: false, tipo_pulseira_id: 't1', evento_id: 'e1',
    empresas: { nome: 'Empresa & Cia', cnpj: '00.000.000/0001-00' },
};
const WATCH = { id: 'w1', cpf: '12345678901', motivo: 'Furto', nivel_alerta: 'alto', adicionado_por: 'u1', created_at: '2026-11-20T15:00:00Z' };
const CONTEXTO_CAMERA = {
    pessoa_id: 'p1', evento_id: 'e1', tipo: 'camera_vigilancia', nome: 'FULANO', cpf: '12345678901',
    area: 'Portão A', localizacao: 'Portão A (Câmera: Entrada)', semelhanca: 0.734,
    dispositivo: { nome: 'Entrada', ip: '10.0.0.5', fabricante: 'Mercusys' },
    foto_capturada: `data:image/jpeg;base64,${Buffer.from('cena').toString('base64')}`,
};

beforeEach(() => {
    for (const k of Object.keys(mockTabelas)) delete mockTabelas[k];
    mockTabelas.pessoas = PESSOA;
    mockTabelas.eventos = { nome: 'Show X' };
    mockTabelas.perfis = { nome_completo: 'Admin Fulana', email: 'a@b.c' };
    mockSituacao.mockReset().mockResolvedValue({
        credenciado: true, motivo_nao_credenciado: null, dentro_do_evento: true,
        entrada_hoje: { horario: '2026-11-30T12:00:00.000Z', forma: 'Facial', usuario_nome: null },
        pulseira: { numero: '555', tipo_nome: 'Staff', colocada_em: '2026-11-30T12:00:00.000Z' },
        pulseira_anterior: null,
    });
    mockAreas.mockReset().mockResolvedValue([{ id: 'a1', nome_area: 'Palco' }, { id: 'a2', nome_area: 'Camarim' }]);
    mockBaixar.mockReset().mockResolvedValue(Buffer.from('cadastro'));
    mockPost.mockReset().mockResolvedValue({ data: { ok: true } });
    mockSendMail.mockClear();
});

describe('montarFicha', () => {
    test('alerta da câmera (sem função/empresa/pulseira no contexto) sai completo pelo cadastro', async () => {
        const f = await ficha.montarFicha(WATCH, CONTEXTO_CAMERA);
        expect(f.nome).toBe('Fulano <de> Tal');
        expect(f.cpf).toBe('123.456.789-01');
        expect(f.telefone).toBe('(11) 98765-4321');
        expect(f.funcao).toBe('Segurança');
        expect(f.empresa).toBe('Empresa & Cia');
        expect(f.tipo_pessoa).toBe('Colaborador');
        expect(f.numero_pulseira).toBe('555'); // pulseira em uso hoje vale mais que a do cadastro
        expect(f.semelhanca).toBe(73);
        expect(f.evento).toBe('Show X');
        expect(f.areas).toEqual(['Palco', 'Camarim']);
        expect(f.watchlist).toMatchObject({ motivo: 'Furto', nivel: 'ALTO', cadastrado_por: 'Admin Fulana' });
        expect(f.situacao.dentro_do_evento).toBe(true);
        expect(f.situacao.entrada_hoje.forma).toBe('Facial');
    });

    test('consulta que falha deixa o campo vazio e não derruba o alerta', async () => {
        mockTabelas.eventos = new Error('fora do ar');
        mockSituacao.mockRejectedValue(new Error('timeout'));
        const f = await ficha.montarFicha(WATCH, CONTEXTO_CAMERA);
        expect(f.evento).toBeNull();
        expect(f.situacao).toBeNull();
        expect(f.numero_pulseira).toBe('999'); // sem a situação de hoje, vale a do cadastro
        expect(f.funcao).toBe('Segurança');
    });

    test('sem pessoa_id usa o que o contexto trouxe', async () => {
        const f = await ficha.montarFicha(WATCH, { evento_id: 'e1', nome: 'Sem Cadastro', funcao: 'Fiscal', tipo: 'fiscalizacao' });
        expect(f.nome).toBe('Sem Cadastro');
        expect(f.funcao).toBe('Fiscal');
        expect(f.origem).toBe('Fiscalização (abordagem)');
        expect(mockSituacao).not.toHaveBeenCalled();
    });
});

describe('mensagens', () => {
    test('Telegram: HTML escapado, legenda dentro do limite e ficha completa nos detalhes', async () => {
        const f = await ficha.montarFicha(WATCH, CONTEXTO_CAMERA);
        const m = ficha.mensagemTelegram(f);
        expect(m.legenda.length).toBeLessThanOrEqual(1024);
        expect(m.legenda).toContain('Fulano &lt;de&gt; Tal');
        expect(m.legenda).toContain('Semelhança:</b> 73%');
        expect(m.detalhes).toContain('Empresa &amp; Cia');
        expect(m.detalhes).toContain('Palco, Camarim');
        expect(m.detalhes).toContain('Admin Fulana');
        expect(m.detalhes).toContain('(11) 98765-4321');
        expect(m.detalhes).not.toMatch(/<(?!\/?b>)/); // só <b> no HTML
    });

    test('WhatsApp: mesmo conteúdo, sem marcação', async () => {
        const f = await ficha.montarFicha(WATCH, CONTEXTO_CAMERA);
        const texto = ficha.textoSimples(ficha.mensagemTelegram(f));
        expect(texto).not.toContain('<b>');
        expect(texto).toContain('Fulano <de> Tal');
        expect(texto).toContain('Empresa & Cia');
    });

    test('fotos: cena da câmera e foto do cadastro como bytes', async () => {
        const f = await ficha.montarFicha(WATCH, CONTEXTO_CAMERA);
        const fotos = await ficha.fotosDoAlerta(CONTEXTO_CAMERA, f);
        expect(fotos.map(x => x.nome)).toEqual(['cena.jpg', 'cadastro.jpg']);
        expect(fotos[0].buffer.toString()).toBe('cena');
        expect(mockBaixar).toHaveBeenCalledWith(PESSOA.foto_url, expect.objectContaining({ buckets: expect.arrayContaining(['selfies']) }));
    });

    test('foto do cadastro que não baixa: segue só com a cena', async () => {
        mockBaixar.mockRejectedValue(new Error('404'));
        const f = await ficha.montarFicha(WATCH, CONTEXTO_CAMERA);
        const fotos = await ficha.fotosDoAlerta(CONTEXTO_CAMERA, f);
        expect(fotos.map(x => x.nome)).toEqual(['cena.jpg']);
    });
});

describe('enviarTelegram', () => {
    const MSG = { legenda: 'legenda', detalhes: 'detalhes' };
    const FOTO = (n) => ({ nome: `${n}.jpg`, buffer: Buffer.from(n) });

    test('duas fotos: álbum como arquivo (sem URL) e depois a ficha', async () => {
        await watchlistService.enviarTelegram('TOKEN', ' 123 ', MSG, [FOTO('cena'), FOTO('cadastro')]);
        expect(mockPost).toHaveBeenCalledTimes(2);
        const [url, form] = mockPost.mock.calls[0];
        expect(url).toMatch(/\/sendMediaGroup$/);
        expect(form).toBeInstanceOf(FormData);
        const media = JSON.parse(form.get('media'));
        expect(media.map(m => m.media)).toEqual(['attach://foto0', 'attach://foto1']);
        expect(media[0].caption).toBe('legenda');
        expect(form.get('foto0')).toBeInstanceOf(Blob);
        expect(form.get('chat_id')).toBe('123');
        expect(mockPost.mock.calls[1][0]).toMatch(/\/sendMessage$/);
        expect(mockPost.mock.calls[1][1]).toMatchObject({ text: 'detalhes', parse_mode: 'HTML' });
    });

    test('uma foto: sendPhoto com a legenda', async () => {
        await watchlistService.enviarTelegram('TOKEN', '123', MSG, [FOTO('cena')]);
        const [url, form] = mockPost.mock.calls[0];
        expect(url).toMatch(/\/sendPhoto$/);
        expect(form.get('caption')).toBe('legenda');
        expect(form.get('photo')).toBeInstanceOf(Blob);
    });

    test('foto recusada: manda o texto inteiro numa mensagem só', async () => {
        mockPost.mockRejectedValueOnce(Object.assign(new Error('400'), { response: { data: { description: 'bad' } } }));
        await watchlistService.enviarTelegram('TOKEN', '123', MSG, [FOTO('cena')]);
        expect(mockPost).toHaveBeenCalledTimes(2);
        expect(mockPost.mock.calls[1][1]).toMatchObject({ text: 'legenda\n\ndetalhes' });
    });

    test('sem foto: uma mensagem com tudo', async () => {
        await watchlistService.enviarTelegram('TOKEN', '123', MSG, []);
        expect(mockPost).toHaveBeenCalledTimes(1);
        expect(mockPost.mock.calls[0][1].text).toBe('legenda\n\ndetalhes');
    });
});

describe('enviarNotificacao', () => {
    test('formato antigo (texto) continua aceito no Telegram', async () => {
        await watchlistService.enviarNotificacao({ canal: 'telegram', nome: 'x', bot_token: 'T', telefone: '1' }, 'texto antigo', {});
        expect(mockPost.mock.calls[0][1]).toMatchObject({ text: 'texto antigo' });
    });

    test('WhatsApp recebe a ficha sem HTML', async () => {
        process.env.WHATSAPP_API_URL = 'https://wa.local/enviar';
        process.env.WHATSAPP_API_KEY = 'k';
        try {
            await watchlistService.enviarNotificacao({ canal: 'whatsapp', nome: 'x', telefone: '5511' },
                { legenda: '<b>Alerta</b> &amp;', detalhes: '<b>Ficha</b>' }, {});
            expect(mockPost.mock.calls[0][1]).toEqual({ phone: '5511', message: 'Alerta &\n\nFicha' });
        } finally {
            delete process.env.WHATSAPP_API_URL;
            delete process.env.WHATSAPP_API_KEY;
        }
    });
});

describe('e-mail', () => {
    test('seções da ficha (escapadas) e fotos dentro da mensagem', async () => {
        const f = await ficha.montarFicha(WATCH, CONTEXTO_CAMERA);
        await emailService.sendSecurityAlert('agente@x.com', {
            nome: f.nome, secoes: ficha.secoes(f),
            fotos: [{ nome: 'cena.jpg', legenda: 'Captura no local', buffer: Buffer.from('cena') }],
        });
        const opcoes = mockSendMail.mock.calls[0][0];
        expect(opcoes.html).toContain('Empresa &amp; Cia');
        expect(opcoes.html).toContain('Fulano &lt;de&gt; Tal');
        expect(opcoes.html).toContain('cid:foto0@alerta');
        expect(opcoes.attachments).toEqual([expect.objectContaining({ cid: 'foto0@alerta', filename: 'cena.jpg' })]);
    });

    test('sem seções: tabela antiga, sem anexos', async () => {
        await emailService.sendSecurityAlert('agente@x.com', { nome: 'X', motivo: 'M' });
        const opcoes = mockSendMail.mock.calls[0][0];
        expect(opcoes.html).toContain('Nome do Alvo:');
        expect(opcoes.attachments).toEqual([]);
    });
});
