'use strict';

/**
 * Força HTTPS em produção (ciente do proxy: confia em X-Forwarded-Proto). Ficam de fora o que não
 * passa pela internet com TLS: healthcheck, callbacks dos equipamentos, teste de SMTP, chamadas de
 * localhost e a autorização do servidor de mídia (MediaMTX chama http://api:3001 de dentro do Docker;
 * o gateway devolve 404 para esse caminho vindo de fora).
 */
function forcarHttps(req, res, next) {
    const isHealthcheck = req.path === '/health' || req.path === '/health/' || req.path === '/ready';
    const isHardwareCallback = req.path.startsWith('/api/intelbras/') || req.path.startsWith('/api/hikvision/');
    const isSmtpVerification = req.path === '/api/settings/verify-smtp';
    // Redirecionar este caminho para https fazia toda publicação e leitura do vídeo remoto ser negada
    const isVideoAuthInterno = req.path === '/api/video-remoto/auth';
    const host = req.get('host') || '';
    const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');

    if (isHealthcheck || isHardwareCallback || isSmtpVerification || isVideoAuthInterno || isLocalhost) {
        return next();
    }
    if (process.env.NODE_ENV === 'production' && !req.secure && req.get('X-Forwarded-Proto') !== 'https') {
        return res.redirect('https://' + host + req.url);
    }
    next();
}

module.exports = forcarHttps;
