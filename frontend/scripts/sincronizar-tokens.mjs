#!/usr/bin/env node
/**
 * Copia os tokens de design do painel para os portais (cópia idêntica).
 *
 *   node frontend/scripts/sincronizar-tokens.mjs           → copia
 *   node frontend/scripts/sincronizar-tokens.mjs --conferir → só confere (sai com erro se divergir)
 *
 * Fonte da verdade: frontend/web-admin/src/styles/tokens.js (e as fontes em public/fonts).
 * Cada app é construído sozinho no Docker, por isso é cópia e não pasta compartilhada.
 * O teste backend/api-nodejs/tests/tokensSincronizados.test.js falha se alguém esquecer de rodar.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEM = join(raiz, 'web-admin', 'src', 'styles', 'tokens.js');
const FONTES = join(raiz, 'web-admin', 'public', 'fonts');
const DESTINOS = ['portal-empresa', 'portal-produtor'];
const conferir = process.argv.includes('--conferir');

const normalizar = (texto) => texto.replace(/\r\n/g, '\n');
const tokens = normalizar(readFileSync(ORIGEM, 'utf8'));
let divergentes = 0;

for (const app of DESTINOS) {
    const alvo = join(raiz, app, 'src', 'styles', 'tokens.js');
    const atual = existsSync(alvo) ? normalizar(readFileSync(alvo, 'utf8')) : '';
    if (atual !== tokens) {
        divergentes += 1;
        if (conferir) console.error(`✗ ${app}: tokens.js diferente do painel`);
        else { writeFileSync(alvo, tokens); console.log(`✓ ${app}: tokens.js atualizado`); }
    } else {
        console.log(`= ${app}: tokens.js igual`);
    }

    const pastaFontes = join(raiz, app, 'public', 'fonts');
    for (const arquivo of readdirSync(FONTES)) {
        const destino = join(pastaFontes, arquivo);
        if (existsSync(destino) && readFileSync(destino).equals(readFileSync(join(FONTES, arquivo)))) continue;
        divergentes += 1;
        if (conferir) console.error(`✗ ${app}: fonte ${arquivo} ausente ou diferente`);
        else { mkdirSync(pastaFontes, { recursive: true }); copyFileSync(join(FONTES, arquivo), destino); console.log(`✓ ${app}: fonte ${arquivo}`); }
    }
}

if (conferir && divergentes) {
    console.error('\nRode: node frontend/scripts/sincronizar-tokens.mjs');
    process.exit(1);
}
