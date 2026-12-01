'use strict';

/**
 * Configuração das áreas por função (Configurações > Áreas) e prévia das áreas de uma pessoa.
 * A regra em si está em areasAcesso.service (pulseira primeiro; sem pulseira, função).
 */
const { supabase } = require('../../config/supabase');
const logger = require('../../services/logger');
const auditService = require('../../services/audit.service');
const { buscarTodos } = require('../../utils/buscarTodos');
const { normalizarFuncao } = require('../../utils/funcao');
const areasAcesso = require('./areasAcesso.service');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_REGRAS = 500;
const MAX_FUNCAO = 100;

const semMigration = (err) => !!err && (err.code === '42P01' || err.code === 'PGRST205' || err.code === 'PGRST202' || err.code === '42883'
    || /does not exist|Could not find the (table|function)/i.test(err.message || ''));
const MSG_MIGRATION = 'Aplique a migration 20261201_areas_por_funcao.sql no Supabase para usar as áreas por função.';

/** Regras gravadas + funções que aparecem nos participantes (quantos e quantos sem pulseira) */
async function montarResumo(eventoId) {
    const [regrasRes, pessoasRes] = await Promise.all([
        supabase.from('evento_areas_funcao').select('funcao, area_id').eq('evento_id', eventoId),
        buscarTodos(supabase.from('pessoas').select('id, funcao, tipo_pulseira_id').eq('evento_id', eventoId).or('ativo.is.null,ativo.eq.true'))
    ]);
    if (pessoasRes.error) throw pessoasRes.error;
    const migrationPendente = semMigration(regrasRes.error);
    if (regrasRes.error && !migrationPendente) throw regrasRes.error;

    const porFuncao = new Map();
    for (const r of regrasRes.data || []) {
        if (!porFuncao.has(r.funcao)) porFuncao.set(r.funcao, []);
        porFuncao.get(r.funcao).push(r.area_id);
    }

    const contagem = new Map();
    let semFuncaoSemPulseira = 0;
    for (const p of pessoasRes.data || []) {
        const f = normalizarFuncao(p.funcao);
        if (!f) {
            if (!p.tipo_pulseira_id) semFuncaoSemPulseira++;
            continue;
        }
        const c = contagem.get(f) || { total: 0, sem_pulseira: 0 };
        c.total++;
        if (!p.tipo_pulseira_id) c.sem_pulseira++;
        contagem.set(f, c);
    }

    // Funções dos participantes + funções que só existem nas regras (ninguém cadastrado ainda)
    const nomes = new Set([...contagem.keys(), ...[...porFuncao.keys()].filter(f => f !== areasAcesso.FUNCAO_TODAS)]);
    const funcoes = [...nomes]
        .sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }))
        .map(funcao => ({
            funcao,
            total: contagem.get(funcao)?.total || 0,
            sem_pulseira: contagem.get(funcao)?.sem_pulseira || 0,
            area_ids: porFuncao.get(funcao) || []
        }));

    return {
        migration_pendente: migrationPendente,
        todas_funcoes: { area_ids: porFuncao.get(areasAcesso.FUNCAO_TODAS) || [] },
        funcoes,
        sem_funcao_sem_pulseira: semFuncaoSemPulseira,
        total_participantes: (pessoasRes.data || []).length,
        sem_pulseira: (pessoasRes.data || []).filter(p => !p.tipo_pulseira_id).length
    };
}

/** Valida o corpo do PUT: devolve { regras } ou { erro } */
function validarRegras(corpo) {
    const lista = corpo?.regras;
    if (!Array.isArray(lista)) return { erro: 'Envie "regras" como lista de { funcao, area_ids }.' };
    if (lista.length > MAX_REGRAS) return { erro: `No máximo ${MAX_REGRAS} funções por evento.` };
    const regras = [];
    for (const item of lista) {
        const bruta = String(item?.funcao ?? '').trim();
        const funcao = bruta === areasAcesso.FUNCAO_TODAS ? bruta : normalizarFuncao(bruta);
        if (!funcao) return { erro: 'Há uma função sem nome.' };
        if (funcao.length > MAX_FUNCAO) return { erro: `Função com mais de ${MAX_FUNCAO} caracteres: ${funcao.slice(0, 30)}…` };
        const ids = Array.isArray(item?.area_ids) ? item.area_ids : null;
        if (!ids || ids.some(id => !UUID_RE.test(String(id)))) return { erro: `Áreas inválidas na função ${funcao}.` };
        regras.push({ funcao, area_ids: [...new Set(ids.map(String))] });
    }
    return { regras };
}

class AreasAcessoController {
    async getRegras(req, res) {
        try {
            const eventoId = req.event?.id;
            if (!eventoId) return res.status(400).json({ error: 'Selecione um evento.' });
            res.json({ success: true, data: await montarResumo(eventoId) });
        } catch (error) {
            logger.error({ err: error, event_id: req.event?.id }, 'Erro ao carregar as áreas por função');
            res.status(500).json({ error: 'Não foi possível carregar as áreas por função.' });
        }
    }

    async salvarRegras(req, res) {
        const eventoId = req.event?.id;
        try {
            if (!eventoId) return res.status(400).json({ error: 'Selecione um evento.' });
            const { regras, erro } = validarRegras(req.body);
            if (erro) return res.status(400).json({ error: erro });

            const antes = await montarResumo(eventoId);
            if (antes.migration_pendente) return res.status(409).json({ error: MSG_MIGRATION });

            // Transação única no banco (só áreas deste evento; o resto é ignorado)
            const { data: total, error } = await supabase.rpc('salvar_areas_funcao', {
                p_evento_id: eventoId, p_regras: regras, p_usuario: req.user?.id || null
            });
            if (error) {
                if (semMigration(error)) return res.status(409).json({ error: MSG_MIGRATION });
                throw error;
            }
            areasAcesso.invalidar(eventoId);

            const depois = await montarResumo(eventoId);
            const resumir = (r) => Object.fromEntries([
                ['*', r.todas_funcoes.area_ids.length],
                ...r.funcoes.filter(f => f.area_ids.length).map(f => [f.funcao, f.area_ids.length])
            ]);
            await auditService.logEntity(req, 'UPDATE_AREAS_FUNCAO', 'CONFIGURACOES', eventoId, {
                antes: resumir(antes), depois: resumir(depois), vinculos: total
            }).catch(() => {});

            res.json({ success: true, data: depois });
        } catch (error) {
            logger.error({ err: error, event_id: eventoId }, 'Erro ao salvar as áreas por função');
            res.status(500).json({ error: `Não foi possível salvar as áreas por função: ${error.message}` });
        }
    }

    /** GET /config/areas/previa?funcao=&tipo_pulseira_id= → áreas que essa pessoa teria e por quê */
    async previa(req, res) {
        try {
            const eventoId = req.event?.id;
            if (!eventoId) return res.status(400).json({ error: 'Selecione um evento.' });
            const tipo = String(req.query.tipo_pulseira_id || '');
            const pessoa = {
                funcao: String(req.query.funcao || '').slice(0, MAX_FUNCAO),
                tipo_pulseira_id: UUID_RE.test(tipo) ? tipo : null
            };
            res.json({ success: true, data: await areasAcesso.areasComNomes(pessoa, eventoId) });
        } catch (error) {
            logger.error({ err: error, event_id: req.event?.id }, 'Erro na prévia de áreas');
            res.status(500).json({ error: 'Não foi possível calcular as áreas.' });
        }
    }
}

module.exports = new AreasAcessoController();
module.exports.validarRegras = validarRegras;
