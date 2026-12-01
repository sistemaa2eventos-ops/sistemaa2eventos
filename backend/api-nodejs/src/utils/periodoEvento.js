/**
 * Período do evento: do primeiro dia (montagem, evento ou desmontagem) até o último dia da desmontagem.
 *
 * As datas de presença de uma empresa podem ficar fora desse período (ex.: o evento mudou de data
 * depois que a empresa foi cadastrada). Quem se cadastra não deve poder escolher esses dias.
 */

// Aceita '2026-12-15', '2026-12-15T00:00:00Z' ou { data: '2026-12-15' }; devolve 'AAAA-MM-DD' ou null
const dia = (valor) => {
    const texto = String(valor && typeof valor === 'object' ? valor.data : valor || '').slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(texto) ? texto : null;
};

/** Todas as datas do evento (montagem + evento + desmontagem), sem repetir e em ordem */
const datasDoEvento = (evento) => [...new Set([
    ...(evento?.datas_montagem || []),
    ...(evento?.datas_evento || []),
    ...(evento?.datas_desmontagem || [])
].map(dia).filter(Boolean))].sort();

/**
 * Limita as datas ao período do evento (primeiro dia até o fim da desmontagem).
 * Evento sem datas cadastradas: devolve as datas como vieram (normalizadas), sem cortar nada.
 */
const limitarAoPeriodoDoEvento = (datas, evento) => {
    const normalizadas = [...new Set((datas || []).map(dia).filter(Boolean))].sort();
    const periodo = datasDoEvento(evento);
    if (periodo.length === 0) return normalizadas;
    const inicio = periodo[0];
    const fim = periodo[periodo.length - 1];
    return normalizadas.filter(d => d >= inicio && d <= fim);
};

module.exports = { datasDoEvento, limitarAoPeriodoDoEvento };
