'use strict';

/**
 * Regra única das áreas (01/12/2026):
 *  - com pulseira: só as áreas do tipo de pulseira (a função não soma);
 *  - sem pulseira: as áreas da função + "todas as funções" ('*');
 *  - sem liberação avulsa por pessoa (pessoa_areas_acesso e areas_autorizadas não contam mais).
 */

// Banco falso: cada tabela devolve as linhas de mockTabelas (ou o erro de mockErros)
let mockTabelas = {};
let mockErros = {};
let mockConsultas = 0;
jest.mock('../src/config/supabase', () => ({
    supabase: {
        from: (tabela) => {
            mockConsultas++;
            const q = {
                select() { return q; }, eq() { return q; }, in() { return q; }, or() { return q; },
                then(ok, falha) {
                    const resposta = mockErros[tabela] ? { data: null, error: mockErros[tabela] } : { data: mockTabelas[tabela] || [], error: null };
                    return Promise.resolve(resposta).then(ok, falha);
                }
            };
            return q;
        },
        rpc: jest.fn()
    }
}));
jest.mock('../src/services/logger', () => ({ info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }));

const cacheService = require('../src/services/cacheService');
const areasAcesso = require('../src/modules/areas/areasAcesso.service');
const { validarRegras } = require('../src/modules/areas/areasAcesso.controller');

const EVENTO = 'ev-1';

beforeEach(() => {
    cacheService.cache.clear();
    mockConsultas = 0;
    mockErros = {};
    mockTabelas = {
        pulseira_areas_permitidas: [
            { pulseira_id: 'tp-staff', area_id: 'a-palco' },
            { pulseira_id: 'tp-staff', area_id: 'a-backstage' },
            { pulseira_id: 'tp-publico', area_id: 'a-pista' }
        ],
        evento_tipos_pulseira: [
            { id: 'tp-staff', nome_tipo: 'Staff' },
            { id: 'tp-publico', nome_tipo: 'Público' },
            { id: 'tp-vazio', nome_tipo: 'Montagem' }
        ],
        evento_areas_funcao: [
            { funcao: 'SEGURANÇA', area_id: 'a-palco' },
            { funcao: 'SEGURANÇA', area_id: 'a-camarim' },
            { funcao: '*', area_id: 'a-refeitorio' }
        ],
        evento_areas: [
            { id: 'a-palco', nome_area: 'Palco' },
            { id: 'a-backstage', nome_area: 'Backstage' },
            { id: 'a-pista', nome_area: 'Pista' },
            { id: 'a-camarim', nome_area: 'Camarim' },
            { id: 'a-refeitorio', nome_area: 'Refeitório' }
        ]
    };
});

const ids = (r) => [...r.ids].sort();

describe('areasDaPessoa', () => {
    test('com pulseira: só as áreas do tipo de pulseira, mesmo com função que tem regra', async () => {
        const regras = await areasAcesso.carregarRegras(EVENTO);
        const r = areasAcesso.areasDaPessoa({ tipo_pulseira_id: 'tp-staff', funcao: 'Segurança' }, regras);
        expect(r.origem).toBe('pulseira');
        expect(r.fonte).toBe('Staff');
        expect(ids(r)).toEqual(['a-backstage', 'a-palco']);
    });

    test('com pulseira de lote sem áreas: nenhuma área restrita (não cai na função)', async () => {
        const regras = await areasAcesso.carregarRegras(EVENTO);
        const r = areasAcesso.areasDaPessoa({ tipo_pulseira_id: 'tp-vazio', funcao: 'SEGURANÇA' }, regras);
        expect(r.origem).toBe('pulseira');
        expect(ids(r)).toEqual([]);
    });

    test('sem pulseira: função (maiúsculas e espaços não importam) + todas as funções', async () => {
        const regras = await areasAcesso.carregarRegras(EVENTO);
        const r = areasAcesso.areasDaPessoa({ tipo_pulseira_id: null, funcao: '  segurança ' }, regras);
        expect(r.origem).toBe('funcao');
        expect(r.fonte).toBe('SEGURANÇA');
        expect(ids(r)).toEqual(['a-camarim', 'a-palco', 'a-refeitorio']);
    });

    test('sem pulseira e sem função: só "todas as funções"', async () => {
        const regras = await areasAcesso.carregarRegras(EVENTO);
        const r = areasAcesso.areasDaPessoa({ funcao: '' }, regras);
        expect(r.fonte).toBeNull();
        expect(ids(r)).toEqual(['a-refeitorio']);
    });

    test('áreas avulsas gravadas na pessoa não contam mais', async () => {
        const regras = await areasAcesso.carregarRegras(EVENTO);
        const r = areasAcesso.areasDaPessoa({ funcao: 'PORTEIRO', areas_autorizadas: ['a-backstage'] }, regras);
        expect(ids(r)).toEqual(['a-refeitorio']);
    });

    test('descreverAreas devolve os nomes em ordem alfabética', async () => {
        const r = await areasAcesso.areasComNomes({ funcao: 'SEGURANÇA' }, EVENTO);
        expect(r.areas.map(a => a.nome_area)).toEqual(['Camarim', 'Palco', 'Refeitório']);
    });
});

describe('carregarRegras', () => {
    test('usa o cache até ser invalidado', async () => {
        await areasAcesso.carregarRegras(EVENTO);
        const depoisDaPrimeira = mockConsultas;
        await areasAcesso.carregarRegras(EVENTO);
        expect(mockConsultas).toBe(depoisDaPrimeira);
        areasAcesso.invalidar(EVENTO);
        await areasAcesso.carregarRegras(EVENTO);
        expect(mockConsultas).toBeGreaterThan(depoisDaPrimeira);
    });

    test('sem a migration (tabela nova ausente): segue só com as pulseiras', async () => {
        mockErros.evento_areas_funcao = { code: 'PGRST205', message: "Could not find the table 'public.evento_areas_funcao'" };
        const regras = await areasAcesso.carregarRegras(EVENTO);
        expect(regras.semTabelaFuncao).toBe(true);
        expect(ids(areasAcesso.areasDaPessoa({ funcao: 'SEGURANÇA' }, regras))).toEqual([]);
        expect(ids(areasAcesso.areasDaPessoa({ tipo_pulseira_id: 'tp-publico' }, regras))).toEqual(['a-pista']);
    });

    test('outra falha do banco: erro (ninguém ganha área por engano)', async () => {
        mockErros.pulseira_areas_permitidas = { code: '57014', message: 'timeout' };
        await expect(areasAcesso.carregarRegras(EVENTO)).rejects.toThrow(/regras de área/);
    });
});

describe('sync dos leitores usa a mesma regra', () => {
    test('_getPessoaAreaIds: pulseira manda; falha vira conjunto vazio', async () => {
        const sync = require('../src/modules/devices/sync.service');
        const regras = await areasAcesso.carregarRegras(EVENTO);
        const comPulseira = await sync._getPessoaAreaIds({ evento_id: EVENTO, tipo_pulseira_id: 'tp-publico', funcao: 'SEGURANÇA' }, { regras });
        expect([...comPulseira]).toEqual(['a-pista']);

        areasAcesso.invalidar(EVENTO);
        mockErros.evento_areas = { code: '57014', message: 'timeout' };
        const falha = await sync._getPessoaAreaIds({ evento_id: EVENTO, nome_completo: 'X', funcao: 'SEGURANÇA' });
        expect(falha.size).toBe(0);
    });

    test('leitor de área só aceita quem tem a área; leitor sem área aceita todos', () => {
        const sync = require('../src/modules/devices/sync.service');
        expect(sync._terminalAceitaPessoa({ area_id: 'a-palco' }, new Set(['a-palco']))).toBe(true);
        expect(sync._terminalAceitaPessoa({ area_id: 'a-palco' }, new Set(['a-pista']))).toBe(false);
        expect(sync._terminalAceitaPessoa({ area_id: null }, new Set())).toBe(true);
    });
});

describe('validarRegras (PUT /config/areas/regras-acesso)', () => {
    const A = '11111111-1111-4111-8111-111111111111';

    test('normaliza a função e tira áreas repetidas', () => {
        const r = validarRegras({ regras: [{ funcao: '  segurança  técnica ', area_ids: [A, A] }, { funcao: '*', area_ids: [A] }] });
        expect(r.regras).toEqual([{ funcao: 'SEGURANÇA TÉCNICA', area_ids: [A] }, { funcao: '*', area_ids: [A] }]);
    });

    test('recusa função vazia, área inválida e corpo sem lista', () => {
        expect(validarRegras({}).erro).toBeTruthy();
        expect(validarRegras({ regras: [{ funcao: '  ', area_ids: [A] }] }).erro).toMatch(/sem nome/);
        expect(validarRegras({ regras: [{ funcao: 'X', area_ids: ['nao-e-uuid'] }] }).erro).toMatch(/inválidas/);
        expect(validarRegras({ regras: [{ funcao: 'X'.repeat(101), area_ids: [A] }] }).erro).toMatch(/100/);
    });
});
