/**
 * Contas de calendário e turno do evento, usadas pela faixa do evento e pelo gráfico do turno.
 * Só leem o evento (datas_montagem, datas_evento, datas_desmontagem, horario_reset); não gravam nada.
 */

const DIA = /^(\d{4}-\d{2}-\d{2})/;

/** 'AAAA-MM-DD' de uma data salva como texto, ISO ou { data } */
const normalizar = (d) => {
    const bruto = typeof d === 'string' ? d : d?.data || d?.date || '';
    const m = DIA.exec(String(bruto));
    return m ? m[1] : null;
};

/** Hoje no fuso do navegador, em 'AAAA-MM-DD' */
export const hojeLocal = (agora = new Date()) => {
    const p = (n) => String(n).padStart(2, '0');
    return `${agora.getFullYear()}-${p(agora.getMonth() + 1)}-${p(agora.getDate())}`;
};

/** Todos os dias do evento (montagem + evento + desmontagem), sem repetição e em ordem */
export const datasDoEvento = (evento) => {
    if (!evento) return [];
    const todas = [...(evento.datas_montagem || []), ...(evento.datas_evento || []), ...(evento.datas_desmontagem || [])]
        .map(normalizar).filter(Boolean);
    return [...new Set(todas)].sort();
};

/** { dia, total } quando hoje é um dos dias do evento; senão null */
export const diaDoEvento = (evento, agora = new Date()) => {
    const datas = datasDoEvento(evento);
    const i = datas.indexOf(hojeLocal(agora));
    return i === -1 ? null : { dia: i + 1, total: datas.length };
};

/** Primeiro e último dia do evento, para "23/11 a 18/12/2026" */
export const periodoDoEvento = (evento) => {
    const datas = datasDoEvento(evento);
    if (!datas.length) return null;
    const br = (iso, ano) => { const [a, m, d] = iso.split('-'); return ano ? `${d}/${m}/${a}` : `${d}/${m}`; };
    return datas.length === 1 ? br(datas[0], true) : `${br(datas[0], datas[0].slice(0, 4) !== datas.at(-1).slice(0, 4))} a ${br(datas.at(-1), true)}`;
};

/**
 * Fechamento do turno pelo horario_reset do evento ('HH:MM', padrão '00:00').
 * → { hora: 6, texto: '06:00', restante: '13 h 45 min' }
 */
export const fechamentoDoTurno = (evento, agora = new Date()) => {
    const [h, m] = String(evento?.horario_reset || '00:00').split(':').map((n) => parseInt(n, 10) || 0);
    const proximo = new Date(agora);
    proximo.setHours(h, m, 0, 0);
    if (proximo <= agora) proximo.setDate(proximo.getDate() + 1);
    const minutos = Math.round((proximo - agora) / 60000);
    const horas = Math.floor(minutos / 60);
    const resto = minutos % 60;
    const restante = horas ? `${horas} h${resto ? ` ${resto} min` : ''}` : `${resto} min`;
    return { hora: h, texto: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`, restante };
};

/** Data por extenso curta: "terça-feira, 01/12/2026" */
export const dataPorExtenso = (agora = new Date()) =>
    `${agora.toLocaleDateString('pt-BR', { weekday: 'long' })}, ${agora.toLocaleDateString('pt-BR')}`;
