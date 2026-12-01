/**
 * De onde vêm as áreas de uma pessoa (campo areas_origem da API: { origem, fonte }).
 * Regra única: com pulseira, as do tipo de pulseira; sem pulseira, as da função.
 */
export const textoOrigemAreas = (o) => {
    if (!o?.origem) return null;
    if (o.origem === 'pulseira') return `Pela pulseira ${o.fonte || ''}`.trim();
    if (o.fonte) return `Pela função ${o.fonte} (sem pulseira, pelo rosto)`;
    return 'Sem pulseira e sem função: só as áreas de todas as funções';
};
