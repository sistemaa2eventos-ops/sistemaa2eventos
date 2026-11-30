const express = require('express');
const router = express.Router();
const cameraController = require('./camera.controller');
const { autenticarMidia } = cameraController;
const { authenticate, authorize, checkPermission, requireAdminMaster } = require('../../middleware/auth');
const { requireEvent } = require('../../middleware/eventMiddleware');

// Imagem e vídeo: <img>/<video> não enviam o cabeçalho de login. Levam ?ingresso= (2 min, uma
// câmera, pedido em POST /:id/ingresso). O token de login na URL não é mais aceito aqui.
router.get('/:id/snapshot', autenticarMidia, cameraController.getSnapshot);
router.get('/:id/stream', autenticarMidia, cameraController.getStream);
router.get('/:id/video.mp4', autenticarMidia, cameraController.getVideoMp4);

// Configuração da IA facial (global, não depende do evento)
router.get('/ia-config', authenticate, cameraController.getIaConfig);
router.put('/ia-config', authenticate, requireAdminMaster, cameraController.salvarIaConfig);

// Middleware base para rotas protegidas
router.use(authenticate, requireEvent);

router.get('/ia-status', checkPermission('monitor', 'leitura'), cameraController.iaStatus);
router.post('/ia-iniciar', checkPermission('monitor', 'escrita'), cameraController.iniciarIa);

// Chaves gerais do evento: motor de IA, gravação, espaço e prazo de guarda
router.get('/evento-config', checkPermission('monitor', 'leitura'), cameraController.getEventoConfig);
// Endereço da Central em tempo real do PC do evento (modo escolhido em Agentes locais: só o PC, rede ou Tailscale)
router.get('/central-endereco', checkPermission('monitor', 'leitura'), cameraController.centralEndereco);
// Desligar o motor afeta todas as câmeras e os leitores com confirmação da IA: só admin/supervisor
router.put('/evento-config', authorize('admin', 'supervisor'), cameraController.salvarEventoConfig);

router.post('/:id/ingresso', checkPermission('monitor', 'leitura'), cameraController.ingresso);
// Vídeo pela internet (servidor de mídia da VPS): devolve o endereço WHEP com token curto
router.get('/:id/video-remoto', checkPermission('monitor', 'leitura'), cameraController.videoRemoto);
// Mesma rede do PC do evento (ex.: celular no Wi-Fi): a combinação passa pela API, o vídeo vai direto pela rede
router.post('/:id/webrtc-rede', checkPermission('monitor', 'leitura'), cameraController.webrtcRede);
router.get('/:id/deteccoes', checkPermission('monitor', 'leitura'), cameraController.deteccoes);
router.get('/:id/track', checkPermission('monitor', 'leitura'), cameraController.trackFace);
router.post('/:id/track', checkPermission('monitor', 'leitura'), cameraController.trackFace);
router.get('/', checkPermission('monitor', 'leitura'), cameraController.list);
router.post('/', checkPermission('monitor', 'escrita'), cameraController.create);
router.put('/:id', checkPermission('monitor', 'escrita'), cameraController.update);
router.delete('/:id', checkPermission('monitor', 'escrita'), cameraController.delete);
router.post('/:id/testar', checkPermission('monitor', 'leitura'), cameraController.testarConexao);
router.post('/:id/diagnosticar', checkPermission('monitor', 'leitura'), cameraController.diagnosticar);
// Giro (ONVIF): mover/parar/gravar posição mexem na câmera; listar posições é só leitura
router.post('/:id/ptz', checkPermission('monitor', 'escrita'), cameraController.ptz);
router.get('/:id/ptz/presets', checkPermission('monitor', 'leitura'), (req, _res, next) => { req.body = { acao: 'listar' }; next(); }, cameraController.ptz);

module.exports = router;
