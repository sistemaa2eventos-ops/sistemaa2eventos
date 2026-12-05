/**
 * Identidade visual do evento (cores, capa e originais das imagens).
 *
 * A tabela eventos só tem a coluna logo_url. As cores e a capa (banner) ficam em
 * eventos.config.identidade, sem migration. Para quem lê (painel, portais, cadastro público),
 * o evento continua com cor_primaria, cor_secundaria e banner_url "no topo", como antes.
 */

// Campos que ficam dentro de config.identidade
const CAMPOS_IDENTIDADE = ['cor_primaria', 'cor_secundaria', 'banner_url', 'logo_original_url', 'banner_original_url'];

const COR = /^#[0-9a-f]{6}$/i;
const URL_OK = /^https?:\/\/\S+$/i;

/** Limpa um valor da identidade: cor em #rrggbb, endereço só http(s); vazio vira null. */
function normalizarCampo(campo, valor) {
    const v = String(valor ?? '').trim();
    if (!v) return null;
    if (campo.startsWith('cor_')) return COR.test(v) ? v.toLowerCase() : undefined;
    return URL_OK.test(v) && v.length <= 2048 ? v : undefined;
}

/**
 * Separa do corpo do pedido os campos que não são colunas.
 * Devolve { resto, identidade } — identidade é null se nada veio; lança erro 400 se um valor é inválido.
 */
function separarIdentidade(body = {}) {
    const resto = { ...body };
    let identidade = null;
    for (const campo of CAMPOS_IDENTIDADE) {
        if (!(campo in resto)) continue;
        const valor = normalizarCampo(campo, resto[campo]);
        delete resto[campo];
        if (valor === undefined) {
            const err = new Error(campo.startsWith('cor_')
                ? 'Cor inválida: use o formato #RRGGBB.'
                : 'Endereço de imagem inválido: use um link https.');
            err.status = 400;
            throw err;
        }
        identidade = { ...(identidade || {}), [campo]: valor };
    }
    if ('logo_url' in resto) {
        const logo = normalizarCampo('logo_url', resto.logo_url);
        if (logo === undefined) {
            const err = new Error('Endereço do logo inválido: use um link https.');
            err.status = 400;
            throw err;
        }
        resto.logo_url = logo;
    }
    return { resto, identidade };
}

/** Junta a identidade nova ao config atual do evento (sem perder o resto do config). */
function mesclarNoConfig(configAtual, identidade) {
    const cfg = configAtual && typeof configAtual === 'object' && !Array.isArray(configAtual) ? configAtual : {};
    return { ...cfg, identidade: { ...(cfg.identidade || {}), ...identidade } };
}

/** Lê a identidade de um evento (linha com config ou com o apelido identidade:config->identidade). */
function lerIdentidade(evento) {
    const id = evento?.identidade || evento?.config?.identidade || {};
    return {
        cor_primaria: id.cor_primaria || null,
        cor_secundaria: id.cor_secundaria || null,
        banner_url: id.banner_url || null,
        logo_original_url: id.logo_original_url || null,
        banner_original_url: id.banner_original_url || null
    };
}

/** Evento com os campos da identidade no topo (o que o painel e os portais esperam). */
function comIdentidade(evento) {
    if (!evento) return evento;
    return { ...evento, ...lerIdentidade(evento) };
}

module.exports = { CAMPOS_IDENTIDADE, separarIdentidade, mesclarNoConfig, lerIdentidade, comIdentidade };
