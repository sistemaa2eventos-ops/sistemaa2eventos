/**
 * Crachá impresso não segue o tema do painel. Em 27/11 (05311b4) a troca de cores por tokens deixou
 * `fill={cores.textoForte}` dentro de um texto de SVG: o navegador lia como cor inválida e pintava de
 * preto o fundo do código de barras e do QR (leitura impossível). Também deixava o papel escuro no NZT claro.
 */
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', '..', '..', 'frontend', 'web-admin', 'src');
const existe = fs.existsSync(path.join(src, 'services', 'etiquetaRender.js'));
const ler = (...p) => fs.readFileSync(path.join(src, ...p), 'utf8');

(existe ? describe : describe.skip)('crachá impresso com cores fixas', () => {
    const ARQUIVOS = [
        ['services', 'etiquetaRender.js'],
        ['pages', 'config', 'etiquetas', 'modelosPreProntos.js']
    ];

    test.each(ARQUIVOS)('%s/%s não usa cores do tema', (...partes) => {
        const texto = ler(...partes);
        expect(texto).not.toMatch(/styles\/tokens/);
        expect(texto).not.toMatch(/\bcores\./);
    });

    test('fundo do código de barras e do QR é branco de verdade', () => {
        const texto = ler('services', 'etiquetaRender.js');
        expect(texto).not.toMatch(/fill=\{/);
        expect((texto.match(/<rect[^>]*fill="#FFFFFF"/g) || []).length).toBeGreaterThanOrEqual(2);
    });

    test('papel do editor e da prévia começa branco', () => {
        expect(ler('pages', 'config', 'ConfigEtiquetas.jsx')).toMatch(/corFundo: '#FFFFFF'/);
        expect(ler('components', 'credenciamento', 'PreviewEtiquetaDialog.jsx')).toMatch(/papel\.corFundo \|\| '#FFFFFF'/);
    });
});
