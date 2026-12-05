const { separarIdentidade, mesclarNoConfig, comIdentidade } = require('../src/modules/events/identidadeEvento');

describe('identidade visual do evento (config.identidade, sem colunas novas)', () => {
    test('separa cores e capa do corpo; o resto segue para as colunas', () => {
        const { resto, identidade } = separarIdentidade({
            nome: 'Show', cor_primaria: '#00D4FF', cor_secundaria: '', banner_url: 'https://x/capa.jpg', logo_url: 'https://x/logo.png'
        });
        expect(resto).toEqual({ nome: 'Show', logo_url: 'https://x/logo.png' });
        expect(identidade).toEqual({ cor_primaria: '#00d4ff', cor_secundaria: null, banner_url: 'https://x/capa.jpg' });
    });

    test('sem campos de identidade, não mexe no config', () => {
        const { resto, identidade } = separarIdentidade({ nome: 'Show', datas_evento: ['2026-12-05'] });
        expect(identidade).toBeNull();
        expect(resto).toEqual({ nome: 'Show', datas_evento: ['2026-12-05'] });
    });

    test('recusa cor e link inválidos com erro 400', () => {
        expect(() => separarIdentidade({ cor_primaria: 'azul' })).toThrow(expect.objectContaining({ status: 400 }));
        expect(() => separarIdentidade({ banner_url: 'javascript:alert(1)' })).toThrow(expect.objectContaining({ status: 400 }));
        expect(() => separarIdentidade({ logo_url: 'data:text/html,x' })).toThrow(expect.objectContaining({ status: 400 }));
    });

    test('mescla no config sem perder o que já existe', () => {
        const cfg = { modulos: { a: 1 }, identidade: { cor_primaria: '#111111', banner_url: 'https://x/1.jpg' } };
        expect(mesclarNoConfig(cfg, { banner_url: null })).toEqual({
            modulos: { a: 1 }, identidade: { cor_primaria: '#111111', banner_url: null }
        });
        expect(mesclarNoConfig(null, { cor_primaria: '#222222' })).toEqual({ identidade: { cor_primaria: '#222222' } });
    });

    test('evento lido sai com cor e capa no topo (de config ou do apelido identidade)', () => {
        const a = comIdentidade({ id: 1, logo_url: 'https://x/l.png', config: { identidade: { cor_primaria: '#123456', banner_url: 'https://x/b.jpg' } } });
        expect(a).toMatchObject({ cor_primaria: '#123456', banner_url: 'https://x/b.jpg', cor_secundaria: null, logo_url: 'https://x/l.png' });
        const b = comIdentidade({ nome: 'E', identidade: { cor_secundaria: '#abcdef' } });
        expect(b.cor_secundaria).toBe('#abcdef');
    });
});
