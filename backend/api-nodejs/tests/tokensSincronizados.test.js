/**
 * Os portais usam cópia idêntica dos tokens de design do painel (frontend/scripts/sincronizar-tokens.mjs).
 * Se alguém mudar o painel e esquecer de sincronizar, este teste avisa antes do deploy.
 */
const fs = require('fs');
const path = require('path');

const frontend = path.join(__dirname, '..', '..', '..', 'frontend');
const ler = (...p) => fs.readFileSync(path.join(frontend, ...p), 'utf8').replace(/\r\n/g, '\n');
const temFrontend = fs.existsSync(path.join(frontend, 'web-admin', 'src', 'styles', 'tokens.js'));

(temFrontend ? describe : describe.skip)('tokens de design sincronizados', () => {
    const painel = temFrontend ? ler('web-admin', 'src', 'styles', 'tokens.js') : '';

    test.each(['portal-empresa', 'portal-produtor'])('%s tem os mesmos tokens do painel', (app) => {
        expect(ler(app, 'src', 'styles', 'tokens.js')).toBe(painel);
    });

    test.each(['portal-empresa', 'portal-produtor'])('%s tem as fontes Barlow locais', (app) => {
        const fontes = fs.readdirSync(path.join(frontend, 'web-admin', 'public', 'fonts'));
        for (const f of fontes) {
            expect(fs.existsSync(path.join(frontend, app, 'public', 'fonts', f))).toBe(true);
        }
    });

    test.each(['portal-empresa', 'portal-produtor'])('%s tem os mesmos componentes do guia (components/nzt)', (app) => {
        const arquivos = fs.readdirSync(path.join(frontend, 'web-admin', 'src', 'components', 'nzt'));
        for (const f of arquivos) {
            expect(ler(app, 'src', 'components', 'nzt', f)).toBe(ler('web-admin', 'src', 'components', 'nzt', f));
        }
    });

    test('visual atual (padrão em produção) mantém as cores de hoje', () => {
        // Proteção: sem escolha do admin (Configurações > Geral), o padrão continua 'atual' até o build ligar VITE_VISUAL_NZT
        expect(painel).toMatch(/primaria: '#00D4FF'/);
        expect(painel).toMatch(/VITE_VISUAL_NZT === 'true' \? 'nzt-escuro' : 'atual'/);
    });
});
