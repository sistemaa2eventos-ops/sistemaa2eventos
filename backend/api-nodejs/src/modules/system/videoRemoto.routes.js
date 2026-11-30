'use strict';

const express = require('express');
const auth = require('../../services/videoRemotoToken');

const router = express.Router();

/**
 * Chamada do servidor de mídia (MediaMTX, authHTTPAddress). Não usa login: quem chama é o próprio
 * servidor de mídia, na rede interna do Docker. O gateway NÃO expõe este caminho para a internet
 * (bloqueado em gateway/nginx.conf). 200 = permite; 401 = nega. Não devolve nem registra o corpo.
 */
router.post('/auth', (req, res) => {
    const permitido = auth.decidirAuth(req.body || {});
    res.status(permitido ? 200 : 401).end();
});

module.exports = router;
