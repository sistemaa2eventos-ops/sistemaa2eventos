const { datasDoEvento, limitarAoPeriodoDoEvento } = require('../src/utils/periodoEvento');

const evento = {
    datas_montagem: ['2026-12-10', '2026-12-11'],
    datas_evento: ['2026-12-12', '2026-12-13'],
    datas_desmontagem: ['2026-12-18']
};

describe('período do evento', () => {
    test('junta montagem, evento e desmontagem sem repetir e em ordem', () => {
        expect(datasDoEvento({ ...evento, datas_evento: ['2026-12-13', '2026-12-12', '2026-12-12'] }))
            .toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-18']);
    });

    test('corta as datas da empresa depois do fim da desmontagem', () => {
        expect(limitarAoPeriodoDoEvento(['2026-12-12', '2026-12-30', '2026-12-31'], evento))
            .toEqual(['2026-12-12']);
    });

    test('corta as datas antes do primeiro dia de montagem', () => {
        expect(limitarAoPeriodoDoEvento(['2026-12-09', '2026-12-10'], evento)).toEqual(['2026-12-10']);
    });

    test('mantém dia entre o fim do evento e a desmontagem (período, não só os dias listados)', () => {
        expect(limitarAoPeriodoDoEvento(['2026-12-15'], evento)).toEqual(['2026-12-15']);
    });

    test('aceita data com hora e o formato { data }', () => {
        expect(limitarAoPeriodoDoEvento(['2026-12-12T00:00:00Z', { data: '2026-12-18' }], evento))
            .toEqual(['2026-12-12', '2026-12-18']);
    });

    test('evento sem datas cadastradas não corta nada', () => {
        expect(limitarAoPeriodoDoEvento(['2026-12-31', '2026-12-30'], {})).toEqual(['2026-12-30', '2026-12-31']);
        expect(limitarAoPeriodoDoEvento(['2026-12-31'], null)).toEqual(['2026-12-31']);
    });

    test('ignora valores que não são data', () => {
        expect(limitarAoPeriodoDoEvento(['', null, 'abc', '2026-12-12'], evento)).toEqual(['2026-12-12']);
    });
});
