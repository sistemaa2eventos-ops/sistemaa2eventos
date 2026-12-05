import test from 'node:test';
import assert from 'node:assert/strict';
import {
    mmParaPx, pxParaMm, pxParaPt, ptParaPx, lerNumero,
    linhasDeEncaixe, encaixarCaixa, encaixarBordas, dentroDoPapel, girar90, CORES_IMPRESSAO
} from '../src/pages/config/etiquetas/precisao.js';

test('unidades reais: mm e pt convertem ida e volta sem perder precisão', () => {
    assert.equal(mmParaPx(10), 30);
    assert.equal(mmParaPx(0.1), 0.3);
    assert.equal(pxParaMm(30), 10);
    assert.equal(pxParaMm(mmParaPx(12.35)), 12.35);
    assert.equal(pxParaPt(ptParaPx(12)), 12);
    assert.equal(pxParaPt(16), 15.1); // 16 px antigos ≈ 15 pt no papel
    assert.equal(lerNumero('12,5'), 12.5);
    assert.equal(lerNumero('abc'), null);
});

test('encaixe gruda no centro do papel e mostra a guia', () => {
    const linhas = linhasDeEncaixe({ largura: 300, altura: 450 });
    // caixa de 100 px com centro em 147 (3 px do centro 150)
    const r = encaixarCaixa({ x: 97, y: 20, width: 100, height: 40 }, linhas, 5);
    assert.equal(r.x, 100);
    assert.equal(r.guiaV, 150);
    assert.equal(r.guiaH, null);
});

test('encaixe gruda na borda de outro elemento e respeita a tolerância', () => {
    const outros = [{ x: 60, y: 200, width: 90, height: 30 }];
    const linhas = linhasDeEncaixe({ largura: 300, altura: 450, outros });
    const perto = encaixarCaixa({ x: 62.5, y: 120, width: 50, height: 20 }, linhas, 5);
    assert.equal(perto.x, 60);
    assert.equal(perto.guiaV, 60);
    const longe = encaixarCaixa({ x: 72, y: 120, width: 50, height: 20 }, linhas, 5);
    assert.equal(longe.x, 72);
    assert.equal(longe.guiaV, null);
});

test('sem linha por perto, o ímã leva para a grade; Shift trava um eixo', () => {
    const linhas = linhasDeEncaixe({ largura: 300, altura: 450 });
    const r = encaixarCaixa({ x: 44, y: 61, width: 10, height: 10 }, linhas, 1, { grade: 6 });
    assert.deepEqual([r.x, r.y], [42, 60]);
    const travado = encaixarCaixa({ x: 44, y: 61, width: 10, height: 10 }, linhas, 1, { grade: 6, eixos: { x: false } });
    assert.equal(travado.x, 44);
});

test('margem de segurança vira linha de encaixe', () => {
    const linhas = linhasDeEncaixe({ largura: 300, altura: 450, margem: 9 });
    const r = encaixarCaixa({ x: 11, y: 100, width: 50, height: 20 }, linhas, 5);
    assert.equal(r.x, 9);
});

test('redimensionar encaixa só a borda puxada e mantém a proporção quando travada', () => {
    const linhas = linhasDeEncaixe({ largura: 300, altura: 450 });
    const r = encaixarBordas({ x: 100, y: 100, width: 48, height: 30 }, 'right', linhas, 5);
    assert.equal(r.width, 50); // direita em 148 → centro 150
    assert.equal(r.x, 100);
    const p = encaixarBordas({ x: 100, y: 100, width: 48, height: 48 }, 'bottomRight', linhas, 5, { proporcao: 1 });
    assert.deepEqual([p.width, p.height], [50, 50]);
});

test('dentro do papel e girar 90° em volta do centro', () => {
    assert.deepEqual(dentroDoPapel({ x: -5, y: 440, width: 20, height: 20 }, 300, 450), { x: 0, y: 430, width: 20, height: 20 });
    const g = girar90({ x: 100, y: 100, width: 60, height: 20, rotacao: 0 });
    assert.deepEqual(g, { rotacao: 90, width: 20, height: 60, x: 120, y: 80 });
    assert.equal(girar90({ ...g, ...{} , x: 120, y: 80, width: 20, height: 60, rotacao: 90 }, -1).rotacao, 0);
});

test('paleta de impressão tem cores fixas (não do tema)', () => {
    assert.ok(CORES_IMPRESSAO.every(c => /^#[0-9A-F]{6}$/.test(c.hex)));
    assert.ok(CORES_IMPRESSAO.some(c => c.hex === '#FFFFFF'));
});
