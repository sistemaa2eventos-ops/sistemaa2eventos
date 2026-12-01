'use strict';

/**
 * Regra ÚNICA de quem entra em cada área do evento (leitor facial, check-in por área, fiscalização,
 * ficha do participante). Toda tela e rotina que precisa das áreas de uma pessoa passa por aqui.
 *
 *  1. Pessoa COM pulseira (tipo_pulseira_id): só as áreas do tipo de pulseira. A cor da pulseira que o
 *     fiscal vê é a mesma regra que o leitor aplica.
 *  2. Pessoa SEM pulseira: as áreas da função dela + as de "todas as funções" ('*'), pelo rosto.
 *  Não existe liberação avulsa por pessoa (exceção vira uma função própria, visível e auditada).
 *
 * Leitor sem área definida e estação de credenciamento continuam recebendo todos (área geral):
 * essa decisão é do sync.service (_terminalAceitaPessoa).
 *
 * As regras do evento ficam em cache por 30 s; salvar regras ou mudar as áreas de um lote invalida.
 */
const { supabase } = require('../../config/supabase');
const logger = require('../../services/logger');
const cacheService = require('../../services/cacheService');
const { normalizarFuncao } = require('../../utils/funcao');

const FUNCAO_TODAS = '*';
const CACHE_MS = 30000;
const chaveCache = (eventoId) => `areas_acesso_regras_${eventoId}`;

// Tabela nova ainda não criada (migration 20261201 não aplicada): segue só com as pulseiras
const tabelaInexistente = (err) => !!err && (err.code === '42P01' || err.code === 'PGRST205' || /does not exist|Could not find the table/i.test(err.message || ''));

const agrupar = (linhas, chave) => {
    const mapa = new Map();
    for (const l of linhas || []) {
        if (!l?.[chave] || !l.area_id) continue;
        if (!mapa.has(l[chave])) mapa.set(l[chave], []);
        mapa.get(l[chave]).push(l.area_id);
    }
    return mapa;
};

/**
 * Regras do evento: { porPulseira: Map(tipo → [area]), porFuncao: Map(função → [area]),
 * nomesPulseira: Map(tipo → nome), nomesArea: Map(area → nome), semTabelaFuncao }
 */
async function carregarRegras(eventoId) {
    if (!eventoId) return { porPulseira: new Map(), porFuncao: new Map(), nomesPulseira: new Map(), nomesArea: new Map(), semTabelaFuncao: false };
    const emCache = cacheService.get(chaveCache(eventoId));
    if (emCache) return emCache;

    const [pulRes, tiposRes, funcRes, areasRes] = await Promise.all([
        supabase.from('pulseira_areas_permitidas')
            .select('pulseira_id, area_id, evento_tipos_pulseira!inner(evento_id)')
            .eq('evento_tipos_pulseira.evento_id', eventoId),
        supabase.from('evento_tipos_pulseira').select('id, nome_tipo').eq('evento_id', eventoId),
        supabase.from('evento_areas_funcao').select('funcao, area_id').eq('evento_id', eventoId),
        supabase.from('evento_areas').select('id, nome_area').eq('evento_id', eventoId)
    ]);

    const erro = pulRes.error || tiposRes.error || areasRes.error || (tabelaInexistente(funcRes.error) ? null : funcRes.error);
    if (erro) throw new Error(`Falha ao carregar as regras de área do evento: ${erro.message}`);
    if (funcRes.error) logger.warn('[Áreas] evento_areas_funcao não existe: aplique a migration 20261201_areas_por_funcao.sql (até lá só a pulseira libera área)');

    const regras = {
        porPulseira: agrupar(pulRes.data, 'pulseira_id'),
        porFuncao: agrupar(funcRes.error ? [] : funcRes.data, 'funcao'),
        nomesPulseira: new Map((tiposRes.data || []).map(t => [t.id, t.nome_tipo])),
        nomesArea: new Map((areasRes.data || []).map(a => [a.id, a.nome_area])),
        semTabelaFuncao: !!funcRes.error
    };
    cacheService.set(chaveCache(eventoId), regras, CACHE_MS);
    return regras;
}

function invalidar(eventoId) {
    if (eventoId) cacheService.delete(chaveCache(eventoId));
}

/**
 * Áreas de uma pessoa pela regra única.
 * @returns {{ ids: Set<string>, origem: 'pulseira'|'funcao', fonte: string|null }}
 *   fonte: nome do tipo de pulseira ou a função normalizada (null = sem função)
 */
function areasDaPessoa(pessoa, regras) {
    const tipo = pessoa?.tipo_pulseira_id || null;
    if (tipo) {
        return {
            ids: new Set(regras.porPulseira.get(tipo) || []),
            origem: 'pulseira',
            fonte: regras.nomesPulseira.get(tipo) || 'Pulseira'
        };
    }
    const funcao = normalizarFuncao(pessoa?.funcao);
    return {
        ids: new Set([
            ...(regras.porFuncao.get(FUNCAO_TODAS) || []),
            ...(funcao ? regras.porFuncao.get(funcao) || [] : [])
        ]),
        origem: 'funcao',
        fonte: funcao || null
    };
}

/** Mesmo resultado, com nome das áreas (telas): { areas: [{ id, nome_area }], origem, fonte } */
function descreverAreas(pessoa, regras) {
    const r = areasDaPessoa(pessoa, regras);
    const areas = [...r.ids]
        .map(id => ({ id, nome_area: regras.nomesArea.get(id) || 'Área' }))
        .sort((a, b) => a.nome_area.localeCompare(b.nome_area, 'pt-BR', { sensitivity: 'base' }));
    return { areas, origem: r.origem, fonte: r.fonte };
}

/** Atalho para uma pessoa: carrega as regras do evento dela e descreve as áreas */
async function areasComNomes(pessoa, eventoId) {
    const regras = await carregarRegras(eventoId || pessoa?.evento_id);
    return descreverAreas(pessoa, regras);
}

module.exports = { carregarRegras, invalidar, areasDaPessoa, descreverAreas, areasComNomes, FUNCAO_TODAS };
