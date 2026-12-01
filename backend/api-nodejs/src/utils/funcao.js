'use strict';

/**
 * Função (cargo) normalizada: sem espaços nas pontas, espaços simples e maiúsculas
 * ("  segurança  técnica " → "SEGURANÇA TÉCNICA"). Mesma regra de public.normalizar_funcao (SQL).
 */
const normalizarFuncao = (funcao) => String(funcao || '').trim().replace(/\s+/g, ' ').toUpperCase();

module.exports = { normalizarFuncao };
