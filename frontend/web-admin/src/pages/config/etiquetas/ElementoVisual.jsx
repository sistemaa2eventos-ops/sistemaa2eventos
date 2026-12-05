import React, { memo } from 'react';
import { conteudoHtml, unidadePx } from '../../../services/etiquetaRender';

// A prancheta está em "px do editor" (o zoom é um transform por fora): 1 px do layout = 1 px aqui
const U = unidadePx(1);

/**
 * Desenha um elemento na prancheta com o MESMO código da impressão (etiquetaRender.conteudoHtml):
 * o que se vê no editor é o que sai na impressora (texto que encolhe, rotação, formas, códigos).
 * Memoizado pelo objeto do elemento: no arraste só redesenha quem mudou.
 */
const ElementoVisual = memo(({ el, dados }) => (
    <div
        style={{ position: 'relative', width: '100%', height: '100%' }}
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: conteudoHtml(el, dados, U) }}
    />
));

ElementoVisual.displayName = 'ElementoVisual';

export default ElementoVisual;
