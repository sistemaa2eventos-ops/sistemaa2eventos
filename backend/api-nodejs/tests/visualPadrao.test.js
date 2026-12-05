/**
 * Visual do painel escolhido pelo admin (Configurações > Geral): atual, nzt-escuro ou nzt-claro.
 * Fica em system_settings.config.visual_padrao e chega ao painel pela rota pública /public/branding.
 */
jest.mock('../src/services/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));
jest.mock('../src/services/cacheService', () => ({ get: jest.fn(() => null), set: jest.fn(), del: jest.fn() }));
jest.mock('../src/services/telegramSistema', () => ({ limparCache: jest.fn() }));

const estado = { linha: null, gravado: null };
jest.mock('../src/config/supabase', () => {
    const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: estado.linha, error: null }),
        upsert: (payload) => { estado.gravado = payload; return q; },
        single: async () => ({ data: { ...estado.linha, ...estado.gravado }, error: null })
    };
    return { supabase: { from: () => q }, uploadImage: jest.fn() };
});

const settings = require('../src/modules/system/settings.controller');
const publico = require('../src/modules/system/public.controller');

const resposta = () => ({ code: 200, json(d) { this.d = d; return this; }, status(c) { this.code = c; return this; } });
const admin = { user: { role: 'admin', nivel_acesso: 'admin' } };

beforeEach(() => {
    estado.linha = { id: 1, config: { telegram_chat_id: '123' } };
    estado.gravado = null;
});

it('salva o visual escolhido em config sem apagar o que já estava lá', async () => {
    const res = resposta();
    await settings.updateSettings({ ...admin, body: { visual_padrao: 'nzt-claro' } }, res);
    expect(res.code).toBe(200);
    expect(estado.gravado.config).toEqual({ telegram_chat_id: '123', visual_padrao: 'nzt-claro' });
    expect(estado.gravado.visual_padrao).toBeUndefined();
});

it('recusa visual que não existe', async () => {
    const res = resposta();
    await settings.updateSettings({ ...admin, body: { visual_padrao: 'rosa' } }, res);
    expect(res.code).toBe(400);
    expect(estado.gravado).toBeNull();
});

it('a rota pública devolve a escolha; sem escolha ou valor estranho devolve null', async () => {
    estado.linha = { id: 1, config: { visual_padrao: 'nzt-escuro' } };
    let res = resposta();
    await publico.getSystemBranding({}, res);
    expect(res.d.data.visual_padrao).toBe('nzt-escuro');

    estado.linha = { id: 1, config: { visual_padrao: '<script>' } };
    res = resposta();
    await publico.getSystemBranding({}, res);
    expect(res.d.data.visual_padrao).toBeNull();

    estado.linha = { id: 1, config: {} };
    res = resposta();
    await publico.getSystemBranding({}, res);
    expect(res.d.data.visual_padrao).toBeNull();
});
