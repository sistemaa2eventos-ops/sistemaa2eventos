/**
 * Desenho das imagens da identidade do evento (logo e capa).
 *
 * A prévia do editor e o arquivo final usam a MESMA função `desenhar`: o que se vê é o que sai.
 * Estado do ajuste:
 *   modo      'preencher' (cobre o quadro, corta as sobras) | 'encaixar' (imagem inteira, sobra vira fundo)
 *   zoom      multiplica a escala do modo (1 = só o modo)
 *   x, y      deslocamento do centro da imagem, em fração do quadro (0 = centralizada)
 *   rotacao   graus (giros de 90° e ajuste fino)
 *   espelhar  inverte na horizontal
 *   fundo     'transparente' | 'desfocado' | '#rrggbb' (o que aparece onde a imagem não cobre: "estender")
 *   brilho, contraste, saturacao  em % (100 = original)
 */

export const AJUSTE_PADRAO = {
    modo: 'preencher',
    zoom: 1,
    x: 0,
    y: 0,
    rotacao: 0,
    espelhar: false,
    fundo: 'transparente',
    brilho: 100,
    contraste: 100,
    saturacao: 100
};

export const ZOOM_MIN = 0.1;
export const ZOOM_MAX = 6;

/** Largura e altura da imagem depois de girada (caixa que a contém). */
export function caixaGirada(largura, altura, graus) {
    const r = (Number(graus) || 0) * Math.PI / 180;
    const c = Math.abs(Math.cos(r));
    const s = Math.abs(Math.sin(r));
    return { w: largura * c + altura * s, h: largura * s + altura * c };
}

/** Escala base do modo: preencher cobre o quadro; encaixar mostra a imagem inteira. */
export function escalaBase(quadroW, quadroH, imgW, imgH, graus, modo) {
    const { w, h } = caixaGirada(imgW, imgH, graus);
    if (!w || !h) return 1;
    return modo === 'encaixar' ? Math.min(quadroW / w, quadroH / h) : Math.max(quadroW / w, quadroH / h);
}

export const limitar = (v, min, max) => Math.min(max, Math.max(min, v));

const filtroDe = (a) => {
    const partes = [];
    if (a.brilho !== 100) partes.push(`brightness(${a.brilho}%)`);
    if (a.contraste !== 100) partes.push(`contrast(${a.contraste}%)`);
    if (a.saturacao !== 100) partes.push(`saturate(${a.saturacao}%)`);
    return partes.join(' ') || 'none';
};

/** O navegador aplica filtro no canvas? (Safari antigo não: aí os ajustes de cor somem da tela) */
export function suportaFiltro() {
    try {
        const ctx = document.createElement('canvas').getContext('2d');
        return ctx && 'filter' in ctx;
    } catch {
        return false;
    }
}

/**
 * Desenha a imagem no contexto, num quadro de W x H pixels.
 * `opcoes.fundoPadrao` pinta o transparente (JPEG não tem transparência).
 */
export function desenhar(ctx, W, H, img, ajuste, opcoes = {}) {
    const a = { ...AJUSTE_PADRAO, ...ajuste };
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // Fundo (o que "estende" a imagem quando ela não cobre o quadro)
    if (a.fundo === 'desfocado') {
        const capa = escalaBase(W, H, iw, ih, 0, 'preencher') * 1.1;
        ctx.save();
        if ('filter' in ctx) ctx.filter = `blur(${Math.round(Math.max(W, H) / 40)}px) ${filtroDe(a) === 'none' ? '' : filtroDe(a)}`.trim();
        ctx.drawImage(img, (W - iw * capa) / 2, (H - ih * capa) / 2, iw * capa, ih * capa);
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(0, 0, W, H);
    } else if (a.fundo && a.fundo !== 'transparente') {
        ctx.fillStyle = a.fundo;
        ctx.fillRect(0, 0, W, H);
    } else if (opcoes.fundoPadrao) {
        ctx.fillStyle = opcoes.fundoPadrao;
        ctx.fillRect(0, 0, W, H);
    }

    const escala = escalaBase(W, H, iw, ih, a.rotacao, a.modo) * a.zoom;
    ctx.translate(W / 2 + a.x * W, H / 2 + a.y * H);
    ctx.rotate(a.rotacao * Math.PI / 180);
    ctx.scale(a.espelhar ? -escala : escala, escala);
    if ('filter' in ctx) ctx.filter = filtroDe(a);
    ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
    ctx.restore();
}

/** Tamanho do arquivo final: lado maior limitado (logo) ou largura fixa (capa). */
export function tamanhoSaida(proporcao, ladoMaior) {
    if (proporcao >= 1) return { w: ladoMaior, h: Math.round(ladoMaior / proporcao) };
    return { w: Math.round(ladoMaior * proporcao), h: ladoMaior };
}

/** Lê um arquivo de imagem como data URL. */
export const lerArquivo = (arquivo) => new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    leitor.readAsDataURL(arquivo);
});

/** Carrega uma imagem (data URL ou link com CORS liberado) pronta para o canvas. */
export const carregarImagem = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    if (!String(src).startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
    img.src = src;
});

/**
 * Reduz uma imagem grande antes de guardar o original (para editar de novo depois).
 * Mantém PNG quando há transparência possível; senão JPEG.
 */
export function reduzirOriginal(img, ladoMax = 2400, tipoOrigem = 'image/png') {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const f = Math.min(1, ladoMax / Math.max(iw, ih));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(iw * f));
    canvas.height = Math.max(1, Math.round(ih * f));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = tipoOrigem === 'image/png' || tipoOrigem === 'image/webp' || tipoOrigem === 'image/gif';
    return png ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
}
