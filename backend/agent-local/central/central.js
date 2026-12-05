'use strict';
/*
 * Central de Monitoramento (navegador). Sem dependências e sem build: é servida pelo agente do PC do
 * evento e fala só com ele (mesma origem).
 *  - cada câmera visível tem a sua conexão WebRTC com o retransmissor (go2rtc): miniatura no sub-stream,
 *    tela em foco no stream principal; fora da página atual, a conexão é fechada;
 *  - vigia de quadros: sem quadro novo por 5 s, reconecta sozinho (1, 2, 5, 10 s);
 *  - caixas da IA: uma consulta para todas as câmeras visíveis (150 ms em foco, 300 ms na grade);
 *  - watchlist: alvo no quadro acende a câmera em vermelho, toca o alarme e abre o alerta com a cena.
 */
(() => {
    const API = '/central/api';
    const RECONEXAO_MS = [1000, 2000, 5000, 10000];
    const SEM_QUADRO_MS = 5000;
    const ALERTA_REPETIR_MS = 30000;
    const MAX_ITENS = 60;

    const $ = (id) => document.getElementById(id);
    const el = (tag, cls, txt) => {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (txt !== undefined) e.textContent = txt;
        return e;
    };
    // Ícones (traço, cor do texto). Só strings fixas deste arquivo: nada vindo da rede entra no innerHTML.
    const svg = (corpo) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${corpo}</svg>`;
    const ICONES = {
        som: svg('<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>'),
        microfone: svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v4"/>'),
        giro: svg('<path d="M12 2v20M2 12h20"/><path d="m9 5 3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>'),
        telaCheia: svg('<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>'),
        fechar: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
        voltar: svg('<path d="m15 18-6-6 6-6"/>'),
        setaCima: svg('<path d="m6 15 6-6 6 6"/>'),
        setaBaixo: svg('<path d="m6 9 6 6 6-6"/>'),
        setaEsq: svg('<path d="m15 6-6 6 6 6"/>'),
        setaDir: svg('<path d="m9 6 6 6-6 6"/>'),
        parar: svg('<rect x="7" y="7" width="10" height="10" rx="1"/>'),
        mais: svg('<path d="M12 5v14M5 12h14"/>'),
        menos: svg('<path d="M5 12h14"/>')
    };
    /** Botão com ícone e nome (o nome some em CSS onde só cabe o ícone; continua como nome acessível) */
    const botaoIcone = (cls, icone, rotulo) => {
        const b = el('button', `${cls} com-icone`);
        b.type = 'button';
        b.innerHTML = `${ICONES[icone]}<span class="rot"></span>`;
        b.querySelector('.rot').textContent = rotulo;
        b.setAttribute('aria-label', rotulo);
        return b;
    };
    const rotular = (b, texto) => { b.querySelector('.rot').textContent = texto; b.setAttribute('aria-label', texto); };
    const imagem = (b64) => (!b64 ? '' : (String(b64).startsWith('data:') ? b64 : `data:image/jpeg;base64,${b64}`));
    const hora = (ts) => new Date(ts * 1000).toLocaleTimeString('pt-BR');
    const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
    const ler = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

    async function api(caminho, opcoes) {
        const r = await fetch(`${API}${caminho}`, { cache: 'no-store', ...opcoes });
        if (r.status === 401) { location.href = '/central/entrar'; throw new Error('sessão expirada'); }
        return r;
    }

    // ------------------------------------------------------------------ estado
    const st = {
        cameras: [],
        controle: { meu: false, ocupado: false },   // quem mexe nas câmeras (giro e fala): uma tela por vez
        tiles: new Map(),     // id → Tile
        layout: ler('central_layout') || 'auto',
        pagina: 0,
        foco: null,           // id da câmera em foco
        motor: null,
        saude: null,
        watchlist: null,
        alertados: new Map(), // `${pessoa}:${camera}` → instante
        filaAlertas: [],
        modalAtual: null,
        desde: 0,
        inicioMotor: null,
        abertaEm: Date.now() / 1000,
        nAlertas: 0,
        nRec: 0
    };

    // ------------------------------------------------------------------ som
    const som = {
        ctx: null,
        querido: ler('central_som') !== 'off',
        ativar() {
            try {
                this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
                if (this.ctx.state === 'suspended') this.ctx.resume();
            } catch { this.ctx = null; }
            atualizarBotaoSom();
        },
        ativo() { return this.querido && this.ctx && this.ctx.state === 'running'; },
        alarme() {
            if (!this.ativo()) return;
            const t0 = this.ctx.currentTime;
            for (let i = 0; i < 3; i++) {
                const o = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                o.type = 'square';
                o.frequency.setValueAtTime(i % 2 ? 660 : 990, t0 + i * 0.28);
                g.gain.setValueAtTime(0.0001, t0 + i * 0.28);
                g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.28 + 0.02);
                g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.28 + 0.24);
                o.connect(g).connect(this.ctx.destination);
                o.start(t0 + i * 0.28);
                o.stop(t0 + i * 0.28 + 0.25);
            }
        }
    };
    function atualizarBotaoSom() {
        const b = $('som');
        if (!som.querido) { b.textContent = 'Som desligado'; b.classList.remove('ligado'); return; }
        if (som.ativo()) { b.textContent = 'Som ligado'; b.classList.add('ligado'); return; }
        b.textContent = 'Ativar som'; b.classList.remove('ligado');
    }
    $('som').addEventListener('click', () => {
        if (som.ativo()) { som.querido = false; guardar('central_som', 'off'); }
        else { som.querido = true; guardar('central_som', 'on'); som.ativar(); som.alarme(); }
        atualizarBotaoSom();
    });
    // O navegador só libera o áudio depois de um clique: o primeiro clique na página já liga
    document.addEventListener('pointerdown', () => { if (som.querido && !som.ativo()) som.ativar(); }, { capture: true });

    // ------------------------------------------------------------------ câmera (tile)
    class Tile {
        constructor(cam) {
            this.cam = cam;
            this.pc = null;
            this.qualidade = null;
            this.geracao = 0;
            this.falhas = 0;
            this.timerReconexao = null;
            this.ultimoQuadro = 0;
            this.conectadoEm = 0;
            this.fps = 0;
            this.caixas = [];
            this.alertaAte = 0;

            this.raiz = el('div', 'tile');
            this.raiz.tabIndex = 0;
            this.raiz.setAttribute('aria-label', cam.nome);
            this.video = el('video');
            this.video.muted = true;
            this.video.autoplay = true;
            this.video.playsInline = true;
            this.video.disablePictureInPicture = true;
            this.canvas = el('canvas');
            const rotulo = el('div', 'rotulo');
            const nome = el('span', 'nome');
            nome.append(el('span', 'ponto'), document.createTextNode(cam.nome));
            this.info = el('span', 'info', '');
            rotulo.append(nome, this.info);
            this.aviso = el('div', 'aviso', 'Conectando…');
            // Som e giro: só aparecem na câmera em tela grande (ver montarGrade)
            this.somLigado = false;     // o operador ligou o som desta câmera
            this.falando = false;       // o operador está falando pelo microfone
            this.micStream = null;
            this.fluxo = new MediaStream();
            this.comAudio = false;      // a conexão atual pede a faixa de áudio
            this.comAudioConectado = false;
            this.posicoesCarregadas = false;
            this.controles = this.montarControles(cam);
            // Celular e tablet: Voltar e Tela cheia por cima do vídeo; no modo imersivo, o botão de sair
            this.sobreVideo = el('div', 'sobre-video');
            const voltar = botaoIcone('sobre-voltar', 'voltar', 'Todas as câmeras');
            voltar.addEventListener('click', (e) => { e.stopPropagation(); fecharCamera(); });
            const tela = botaoIcone('sobre-tela', 'telaCheia', 'Tela cheia');
            tela.addEventListener('click', (e) => { e.stopPropagation(); alternarImersivo(); });
            this.sobreVideo.append(voltar, tela);
            const sair = botaoIcone('sair-imersivo', 'fechar', 'Sair da tela cheia');
            sair.addEventListener('click', (e) => { e.stopPropagation(); alternarImersivo(); });
            this.raiz.append(this.video, this.canvas, rotulo, this.aviso, this.sobreVideo, sair, this.controles);
            if (this.pad) this.raiz.append(this.pad);

            // Toque no vídeo: na grade abre a câmera. Aberta no celular, não fecha por engano (há o Voltar).
            // No modo imersivo, mostra ou esconde os controles.
            this.raiz.addEventListener('click', () => {
                if (document.body.classList.contains('imersivo')) { alternarControlesImersivo(this); return; }
                if (document.body.classList.contains('compacto') && st.foco === cam.id) return;
                alternarFoco(cam.id);
            });
            this.raiz.addEventListener('keydown', (e) => { if (e.key === 'Enter') alternarFoco(cam.id); });
            this.video.addEventListener('loadedmetadata', () => this.desenhar());
            new ResizeObserver(() => this.desenhar()).observe(this.raiz);
            this.totalAnterior = 0;
        }

        /**
         * Quadros decodificados desde a última leitura. Usa o contador do decodificador e não o
         * requestVideoFrameCallback: este o Chrome desacelera quando algo cobre o vídeo (o alerta aberto),
         * o que parecia "imagem parada" e derrubava a conexão à toa.
         */
        quadrosNovos() {
            const q = this.video.getVideoPlaybackQuality ? this.video.getVideoPlaybackQuality() : null;
            const total = q ? q.totalVideoFrames : 0;
            const novos = total >= this.totalAnterior ? total - this.totalAnterior : total;
            this.totalAnterior = total;
            return novos;
        }

        async conectar(qualidade) {
            if (this.pc && this.qualidade === qualidade && this.comAudioConectado === this.comAudio) return;
            this.desconectar();
            this.qualidade = qualidade;
            this.comAudioConectado = this.comAudio;
            const g = ++this.geracao;
            this.aviso.textContent = 'Conectando…';
            this.fluxo = new MediaStream();
            const pc = new RTCPeerConnection({ bundlePolicy: 'max-bundle' });
            this.pc = pc;
            try {
                pc.addTransceiver('video', { direction: 'recvonly' });
                // Áudio só quando o operador ouve ou fala com esta câmera (não pesa na grade)
                if (this.comAudio) {
                    let mic = null;
                    if (this.falando) {
                        // Microfone do computador: só funciona em localhost ou https, com permissão do navegador
                        try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { mic = null; }
                        if (g !== this.geracao) return;
                        if (!mic) this.dizerFalar('Microfone não liberado. Clique em permitir no navegador (a Central precisa estar em localhost).');
                    }
                    this.micStream = mic || this.micStream;
                    if (mic) pc.addTransceiver(mic.getAudioTracks()[0], { direction: 'sendrecv' });
                    else pc.addTransceiver('audio', { direction: 'recvonly' });
                }
                pc.ontrack = (e) => {
                    // Vigilância: nada de colchão de reprodução, cada quadro vai para a tela assim que chega
                    try { e.receiver.jitterBufferTarget = 0; } catch { /* sem suporte */ }
                    try { e.receiver.playoutDelayHint = 0; } catch { /* sem suporte */ }
                    if (g !== this.geracao) return;
                    // Vídeo e áudio chegam em faixas separadas: juntam-se num único fluxo (uma faixa não pode
                    // substituir a outra, senão o áudio tomava o lugar do vídeo)
                    if (!this.fluxo.getTracks().includes(e.track)) this.fluxo.addTrack(e.track);
                    // Reatribuir srcObject reinicia o elemento e cancela o play() anterior (AbortError):
                    // o áudio, que chega depois do vídeo, perdia a reprodução. Atribui uma vez só.
                    if (this.video.srcObject !== this.fluxo) this.video.srcObject = this.fluxo;
                    this.video.muted = !this.somLigado;
                    // Sem catch silencioso: se o navegador bloquear a reprodução, o operador precisa saber
                    if (this.video.paused) this.video.play().catch((err) => {
                        if (g !== this.geracao) return;
                        this.dizerSom(`O navegador não tocou o som (${err.name}). Clique em Ouvir de novo; se continuar, confira o volume do Windows e do navegador.`);
                    });
                    if (e.track.kind === 'audio') {
                        this.medirSom(e.track, g);
                        this.dizerSom('Recebendo som da câmera.');
                    }
                };
                pc.addEventListener('connectionstatechange', () => {
                    if (g !== this.geracao) return;
                    if (pc.connectionState === 'connected') { this.falhas = 0; this.conectadoEm = performance.now(); }
                    if (pc.connectionState === 'failed') this.reconectar('conexão perdida');
                });
                await pc.setLocalDescription(await pc.createOffer());
                await new Promise((ok) => {
                    if (pc.iceGatheringState === 'complete') return ok();
                    const prazo = setTimeout(ok, 800);
                    pc.addEventListener('icegatheringstatechange', () => {
                        if (pc.iceGatheringState === 'complete') { clearTimeout(prazo); ok(); }
                    });
                });
                if (g !== this.geracao) return;
                const r = await api(`/camera/${encodeURIComponent(this.cam.id)}/webrtc?qualidade=${qualidade}${this.falando ? '&fala=1' : ''}`, {
                    method: 'POST', headers: { 'Content-Type': 'application/sdp' }, body: pc.localDescription.sdp,
                    signal: AbortSignal.timeout(10000)
                });
                if (!r.ok && this.falando) {
                    if (r.status === 403) this.desistirDeFalar('Assuma o controle para falar com a câmera.');
                    else {
                        const j = await r.clone().json().catch(() => ({}));
                        this.desistirDeFalar(j.motivo === 'login_recusado'
                            ? 'A câmera recusou a senha da conta do app (401). Confira a senha e, no app da Mercusys, se existe uma opção de compatibilidade com outros aplicativos.'
                            : 'A voz não abriu: a câmera pede a senha da conta do app (Mercusys/Tapo). Digite-a abaixo; ela fica só neste PC.');
                        if (this.formTapo) this.formTapo.hidden = false;
                    }
                }
                if (!r.ok) throw new Error(r.status === 404 ? 'câmera fora do retransmissor' : `retransmissor ${r.status}`);
                const resposta = await r.text();
                if (g !== this.geracao) return;
                await pc.setRemoteDescription({ type: 'answer', sdp: resposta });
                this.conectadoEm = performance.now();
                if (this.comAudio) this.conferirAudio(pc, g);
            } catch (err) {
                if (g === this.geracao) this.reconectar(err.message);
            }
        }

        /**
         * Controles da câmera em tela grande, em linhas: ações (ouvir, falar, giro, tela cheia), volume,
         * avisos, posições salvas e gravar posição. No monitor as linhas se juntam numa faixa (CSS
         * display: contents). O giro (setas e zoom) é um painel à parte: no monitor fica na faixa; no
         * celular e no tablet abre por cima do vídeo pelo botão Giro (ver montarGrade).
         */
        montarControles(cam) {
            const caixa = el('div', 'controles-camera');
            // Clique e teclado aqui não trocam o foco nem a página; mexer nos controles os mantém à vista
            for (const ev of ['click', 'pointerdown', 'keydown']) {
                caixa.addEventListener(ev, (e) => {
                    e.stopPropagation();
                    if (ev === 'pointerdown') manterControlesImersivo(this);
                });
            }
            const linha = (cls, ...filhos) => {
                const l = el('div', `ctl-linha ${cls}`);
                l.append(...filhos.filter(Boolean));
                return l;
            };
            this.botaoSom = botaoIcone('botao-som', 'som', 'Ouvir');
            this.botaoSom.title = 'Ouvir o som desta câmera';
            this.botaoSom.addEventListener('click', () => this.alterarSom(!this.somLigado));
            this.botaoFalar = botaoIcone('botao-falar', 'microfone', 'Falar');
            this.botaoFalar.title = 'Falar pelo microfone deste aparelho (sai pelo alto-falante da câmera, se ela tiver)';
            this.botaoFalar.addEventListener('click', () => this.alterarFalar(!this.falando));
            this.botaoGiro = null;
            if (cam.ptz) {
                this.botaoGiro = botaoIcone('botao-giro', 'giro', 'Giro');
                this.botaoGiro.title = 'Abrir as setas e o zoom por cima do vídeo';
                this.botaoGiro.setAttribute('aria-expanded', 'false');
                this.botaoGiro.addEventListener('click', () => this.alternarGiro());
            }
            this.botaoTela = botaoIcone('botao-tela', 'telaCheia', 'Tela cheia');
            this.botaoTela.addEventListener('click', () => alternarImersivo());
            const botaoTela = this.botaoTela;
            this.avisoSom = el('span', 'ptz-aviso', '');
            this.avisoFalar = el('span', 'ptz-aviso', '');
            // Volume desta câmera (só o áudio dela, não o volume do aparelho) e o medidor do som que chega
            this.volume = el('input', 'ctl-volume-faixa');
            this.volume.type = 'range';
            this.volume.min = '0';
            this.volume.max = '1';
            this.volume.step = '0.05';
            this.volume.value = '1';
            this.volume.title = 'Volume desta câmera';
            this.volume.setAttribute('aria-label', 'Volume desta câmera');
            this.volume.addEventListener('input', () => { this.video.volume = Number(this.volume.value); });
            this.medidor = el('span', 'ctl-medidor');
            this.medidor.title = 'Mostra se o som da câmera chega ao navegador';
            this.medidor.append(el('i'));
            // Senha da conta do app: só aparece quando a câmera recusa a voz
            this.formTapo = el('span', 'ctl-tapo');
            this.formTapo.hidden = true;
            const senhaTapo = el('input');
            senhaTapo.type = 'password';
            senhaTapo.autocomplete = 'off';
            senhaTapo.maxLength = 128;
            senhaTapo.placeholder = 'Senha da conta do app';
            senhaTapo.setAttribute('aria-label', 'Senha da conta do app Mercusys/Tapo');
            const salvarTapo = el('button', 'botao-falar', 'Salvar senha');
            salvarTapo.type = 'button';
            salvarTapo.addEventListener('click', async () => {
                if (!senhaTapo.value) { senhaTapo.focus(); return; }
                salvarTapo.disabled = true;
                try {
                    const r = await api(`/camera/${encodeURIComponent(cam.id)}/conta-tapo`, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ senha: senhaTapo.value }), signal: AbortSignal.timeout(15000)
                    });
                    const j = await r.json().catch(() => ({}));
                    if (!r.ok) { this.dizerFalar(j.erro || 'Não deu para salvar a senha.'); return; }
                    senhaTapo.value = '';
                    this.formTapo.hidden = true;
                    this.dizerFalar('Senha salva neste PC. O vídeo volta em alguns segundos; depois toque em Falar de novo.');
                } catch {
                    this.dizerFalar('O agente não respondeu. Tente de novo.');
                } finally {
                    salvarTapo.disabled = false;
                }
            });
            this.formTapo.append(senhaTapo, salvarTapo);
            // Sem o controle desta tela, giro e fala ficam travados: o atalho assume sem abrir o menu
            this.botaoAssumir = el('button', 'botao ctl-assumir', 'Assumir o controle para girar e falar');
            this.botaoAssumir.type = 'button';
            this.botaoAssumir.hidden = true;
            this.botaoAssumir.addEventListener('click', () => $('controle').click());
            caixa.append(
                linha('ctl-acoes', this.botaoSom, this.botaoFalar, this.botaoGiro, botaoTela),
                linha('ctl-volume', this.volume, this.medidor),
                this.botaoAssumir,
                this.avisoSom, this.avisoFalar, this.formTapo
            );
            this.pad = null;
            this.linhaPosicoes = null;
            if (cam.ptz) {
                const p = this.montarPtz(cam);
                this.pad = p.pad;
                this.linhaPosicoes = linha('ctl-posicoes', ...p.posicoes);
                caixa.append(this.linhaPosicoes, linha('ctl-gravar', ...p.gravar), p.aviso);
            }
            return caixa;
        }

        /** Abre ou fecha as setas e o zoom por cima do vídeo (celular e tablet) */
        alternarGiro(abrir = !this.raiz.classList.contains('giro-aberto')) {
            this.raiz.classList.toggle('giro-aberto', abrir);
            if (this.botaoGiro) {
                this.botaoGiro.classList.toggle('ligado', abrir);
                this.botaoGiro.setAttribute('aria-expanded', String(abrir));
            }
            manterControlesImersivo(this);
        }

        /** Liga ou desliga o som da câmera (Ouvir) */
        alterarSom(ligado) {
            this.somLigado = ligado;
            this.recarregarAudio();
        }

        /** Liga ou desliga o microfone para a câmera (Falar) */
        alterarFalar(ligado) {
            this.falando = ligado;
            if (!ligado && this.micStream) { this.micStream.getTracks().forEach(t => t.stop()); this.micStream = null; }
            this.recarregarAudio();
        }

        /** Áudio precisa de faixa própria na conexão: refaz a conexão com (ou sem) áudio */
        recarregarAudio() {
            this.comAudio = this.somLigado || this.falando;
            rotular(this.botaoSom, this.somLigado ? 'Silenciar' : 'Ouvir');
            this.botaoSom.classList.toggle('ligado', this.somLigado);
            this.controles.classList.toggle('som-ligado', this.somLigado);
            rotular(this.botaoFalar, this.falando ? 'Parar de falar' : 'Falar');
            this.botaoFalar.classList.toggle('ligado', this.falando);
            if (!this.comAudio) this.dizerSom('');
            const q = this.qualidade || 'foco';
            this.desconectar();
            this.conectar(q);
        }

        /** Falar não abriu: desliga o microfone e volta a conectar só para ouvir */
        desistirDeFalar(msg) {
            this.falando = false;
            if (this.micStream) { this.micStream.getTracks().forEach(tr => tr.stop()); this.micStream = null; }
            this.comAudio = this.somLigado;
            rotular(this.botaoFalar, 'Falar');
            this.botaoFalar.classList.remove('ligado');
            this.dizerFalar(msg);
        }

        /**
         * Medidor do áudio que CHEGA ao navegador (antes da saída do PC). Se a barra se mexe, o som está
         * no navegador e o problema é o volume/saída. Se fica parada, a câmera ou o retransmissor não manda som.
         */
        medirSom(track, g) {
            this.pararMedidor();
            try {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                const ctx = new AC();
                ctx.resume?.().catch(() => {});
                const an = ctx.createAnalyser();
                an.fftSize = 1024;
                ctx.createMediaStreamSource(new MediaStream([track])).connect(an); // só analisa; não vai para a saída
                const buf = new Float32Array(an.fftSize);
                const inicio = performance.now();
                let pico = 0;
                this.audioCtx = ctx;
                this.medidorTimer = setInterval(() => {
                    if (g !== this.geracao) { this.pararMedidor(); return; }
                    an.getFloatTimeDomainData(buf);
                    let soma = 0;
                    for (const v of buf) soma += v * v;
                    const nivel = Math.sqrt(soma / buf.length);
                    pico = Math.max(pico, nivel);
                    this.medidor.firstChild.style.width = `${Math.min(100, Math.round(nivel * 400))}%`;
                    if (!this.somDetectado && nivel > 0.002) {
                        this.somDetectado = true;
                        this.dizerSom('O som chega ao navegador. Se não ouvir, suba o volume desta câmera e confira o volume do Windows.');
                    }
                    if (!this.semSomDiagnostico && performance.now() - inicio > 6000 && pico < 0.001) {
                        this.semSomDiagnostico = true;
                        this.dizerSom('Nenhum som chega ao navegador: a câmera ou o retransmissor não está mandando áudio.');
                    }
                }, 200);
            } catch { /* sem análise de áudio neste navegador: o som continua funcionando, sem medidor */ }
        }

        pararMedidor() {
            clearInterval(this.medidorTimer);
            this.medidorTimer = null;
            if (this.audioCtx) { this.audioCtx.close().catch(() => {}); this.audioCtx = null; }
            if (this.medidor) this.medidor.firstChild.style.width = '0%';
            this.somDetectado = false;
            this.semSomDiagnostico = false;
        }

        dizerSom(txt) { if (this.avisoSom) this.avisoSom.textContent = txt; }
        dizerFalar(txt) { if (this.avisoFalar) this.avisoFalar.textContent = txt; }

        /**
         * Depois da resposta da câmera: o som chegou? A câmera aceitou o microfone (tem alto-falante)?
         * Esta é a confirmação de que o áudio de volta funciona de verdade.
         */
        conferirAudio(pc, g) {
            if (this.somLigado) {
                setTimeout(() => {
                    if (g !== this.geracao || this.fluxo.getAudioTracks().length) return;
                    this.dizerSom('Sem som da câmera. Confira no aplicativo dela se o microfone está ativado.');
                }, 5000);
            }
            if (this.falando) {
                const envio = pc.getTransceivers().find(t => t.sender && t.sender.track && t.sender.track.kind === 'audio');
                if (!envio) return;
                const direcao = envio.currentDirection || '';
                if (direcao.includes('send')) {
                    this.dizerFalar('Câmera aceitou sua voz: ela tem alto-falante.');
                    this.conferirEnvio(g);
                }
                else this.dizerFalar('A câmera não aceitou o seu microfone: sem alto-falante, ou o retransmissor não suporta envio de áudio.');
            }
        }

        /**
         * A câmera "aceitar" na negociação não basta: o retransmissor precisa ter o canal de envio (sendonly)
         * para levar a voz até ela. Esta checagem diz se esse canal existe.
         */
        async conferirEnvio(g) {
            await new Promise(ok => setTimeout(ok, 1500));
            if (g !== this.geracao) return;
            try {
                const r = await api(`/camera/${encodeURIComponent(this.cam.id)}/midias`, { signal: AbortSignal.timeout(5000) });
                const j = await r.json();
                if (g !== this.geracao || !j.ok || !(j.medias || []).length) return;
                if (j.audio_envio) this.dizerFalar('Voz enviada à câmera: o canal de envio do retransmissor está ativo.');
                else this.dizerFalar('A câmera aceitou o microfone, mas o retransmissor não tem canal para levar a sua voz até ela. A voz não sai da câmera.');
            } catch { /* sem diagnóstico: a negociação já foi confirmada */ }
        }

        /**
         * Giro da câmera. Devolve { pad, posicoes, gravar, aviso }:
         *  - pad: setas com parar no meio, zoom e fechar (no celular, por cima do vídeo);
         *  - posicoes (lista, Ir, velocidade) e gravar (nome, Gravar aqui): linhas dos controles.
         */
        montarPtz(cam) {
            const velocidades = [{ v: 0.3, t: 'lenta' }, { v: 0.6, t: 'média' }, { v: 1, t: 'rápida' }];
            let iVel = 1;
            let timer = null;
            let ocupado = false;
            const aviso = el('span', 'ptz-aviso', '');
            const dizer = (txt) => { aviso.textContent = txt; };
            const enviar = async (corpo) => {
                try {
                    const r = await api(`/camera/${encodeURIComponent(cam.id)}/ptz`, {
                        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo),
                        signal: AbortSignal.timeout(9000)
                    });
                    const j = await r.json().catch(() => ({}));
                    if (!r.ok) { dizer(j.erro || 'Não deu para mexer na câmera.'); return null; }
                    dizer('');
                    return j;
                } catch (err) {
                    dizer(err.name === 'TimeoutError' ? 'A câmera não respondeu.' : 'Sem conexão com a câmera.');
                    return null;
                }
            };
            const mover = (pan, tilt, zoom) => {
                if (ocupado) return; // um comando por vez: sem fila de comandos atrasados
                ocupado = true;
                const v = velocidades[iVel].v;
                enviar({ acao: 'mover', pan: pan * v, tilt: tilt * v, zoom: zoom * v }).finally(() => { ocupado = false; });
            };
            const parar = () => {
                if (!timer) return;
                clearInterval(timer);
                timer = null;
                enviar({ acao: 'parar' });
            };
            // Enquanto o botão está apertado, a câmera recebe o comando a cada 0,7 s; cada comando dura 1 s na câmera
            const seta = (cls, icone, titulo, pan, tilt, zoom = 0) => {
                const b = el('button', `ptz-botao ${cls}`);
                b.type = 'button';
                b.title = titulo;
                b.setAttribute('aria-label', titulo);
                b.innerHTML = ICONES[icone];
                const apertar = (e) => {
                    e.preventDefault();
                    if (timer) return;
                    mover(pan, tilt, zoom);
                    timer = setInterval(() => mover(pan, tilt, zoom), 700);
                };
                b.addEventListener('pointerdown', apertar);
                for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, parar);
                b.addEventListener('contextmenu', (e) => e.preventDefault()); // segurar o dedo não abre menu
                return b;
            };
            const botaoParar = el('button', 'ptz-botao parar');
            botaoParar.type = 'button';
            botaoParar.title = 'Parar a câmera';
            botaoParar.setAttribute('aria-label', 'Parar a câmera');
            botaoParar.innerHTML = ICONES.parar;
            botaoParar.addEventListener('click', () => { parar(); enviar({ acao: 'parar' }); });
            const setas = el('div', 'ptz-setas');
            setas.append(
                el('span', 'vazio'), seta('cima', 'setaCima', 'Girar para cima', 0, 1), el('span', 'vazio'),
                seta('esq', 'setaEsq', 'Girar para a esquerda', -1, 0), botaoParar, seta('dir', 'setaDir', 'Girar para a direita', 1, 0),
                el('span', 'vazio'), seta('baixo', 'setaBaixo', 'Girar para baixo', 0, -1), el('span', 'vazio')
            );
            const fechar = botaoIcone('ptz-fechar', 'fechar', 'Fechar o giro');
            fechar.addEventListener('click', (e) => { e.stopPropagation(); this.alternarGiro(false); });
            const zoom = el('div', 'ptz-zoom');
            zoom.append(seta('zoom-mais', 'mais', 'Aproximar (zoom +)', 0, 0, 1), seta('zoom-menos', 'menos', 'Afastar (zoom −)', 0, 0, -1), fechar);
            this.avisoGiro = el('span', 'ptz-aviso-giro', '');
            const pad = el('div', 'ptz-pad');
            pad.append(zoom, this.avisoGiro, setas);
            for (const ev of ['click', 'pointerdown', 'keydown']) {
                pad.addEventListener(ev, (e) => {
                    e.stopPropagation();
                    if (ev === 'pointerdown') manterControlesImersivo(this);
                });
            }

            const vel = el('button', 'ptz-vel', `Vel. ${velocidades[iVel].t}`);
            vel.type = 'button';
            vel.title = 'Velocidade do giro (toque para trocar)';
            vel.addEventListener('click', () => {
                iVel = (iVel + 1) % velocidades.length;
                vel.textContent = `Vel. ${velocidades[iVel].t}`;
            });
            this.posicoes = el('select', 'ptz-posicoes');
            this.posicoes.setAttribute('aria-label', 'Posições salvas na câmera');
            this.posicoes.append(el('option', '', 'Posições salvas…'));
            const ir = el('button', 'ptz-ir', 'Ir'); ir.type = 'button';
            ir.addEventListener('click', () => { if (this.posicoes.value) enviar({ acao: 'ir', token: this.posicoes.value }); });
            const nome = el('input', 'ptz-nome');
            nome.placeholder = 'Nome da posição'; nome.maxLength = 40;
            nome.setAttribute('aria-label', 'Nome da posição');
            const gravar = el('button', 'ptz-gravar', 'Gravar aqui'); gravar.type = 'button';
            gravar.addEventListener('click', async () => {
                const r = await enviar({ acao: 'gravar', nome: nome.value.trim() || `Posição ${this.posicoes.options.length}` });
                if (r) { nome.value = ''; dizer('Posição gravada.'); await this.carregarPosicoes(cam); }
            });
            this.enviarPtz = enviar;
            return { pad, posicoes: [this.posicoes, ir, vel], gravar: [nome, gravar], aviso };
        }

        /** Lista as posições salvas na câmera (ao abrir a câmera em tela grande) */
        async carregarPosicoes(cam) {
            try {
                const r = await api(`/camera/${encodeURIComponent(cam.id)}/ptz/posicoes`, { signal: AbortSignal.timeout(9000) });
                const j = await r.json().catch(() => ({}));
                if (!r.ok) return;
                this.posicoes.replaceChildren(el('option', '', 'Posições salvas…'));
                for (const p of j.presets || []) {
                    const o = el('option', '', p.nome);
                    o.value = p.token;
                    this.posicoes.append(o);
                }
                this.posicoesCarregadas = true;
            } catch { /* sem posições: o giro continua funcionando */ }
        }

        reconectar(motivo) {
            const q = this.qualidade;
            this.desconectar();
            this.qualidade = q;
            const espera = RECONEXAO_MS[Math.min(this.falhas, RECONEXAO_MS.length - 1)];
            this.falhas++;
            this.aviso.textContent = `Sem vídeo (${motivo}). Reconectando em ${Math.round(espera / 1000)} s…`;
            clearTimeout(this.timerReconexao);
            this.timerReconexao = setTimeout(() => { if (this.qualidade) { const qq = this.qualidade; this.qualidade = null; this.conectar(qq); } }, espera);
        }

        desconectar() {
            this.geracao++;
            clearTimeout(this.timerReconexao);
            if (this.pc) { try { this.pc.close(); } catch { /* já fechado */ } }
            this.pc = null;
            this.qualidade = null;
            this.video.srcObject = null;
            this.pararMedidor();
            this.totalAnterior = 0;
            this.ultimoQuadro = 0;
            this.raiz.classList.remove('ao-vivo');
            this.caixas = [];
            this.desenhar();
        }

        /** A cada segundo: fps exibido, vivo/parado */
        vigiar(agora) {
            this.fps = this.quadrosNovos();
            if (this.fps > 0) this.ultimoQuadro = agora;
            const vivo = !!this.pc && agora - this.ultimoQuadro < 2000;
            this.raiz.classList.toggle('ao-vivo', vivo);
            const res = this.video.videoWidth ? `${this.video.videoWidth}×${this.video.videoHeight}` : '';
            this.info.textContent = this.pc ? `${res}${res ? ' · ' : ''}${this.fps} fps` : '';
            // Conectado mas sem quadro novo: reconecta (câmera caiu e voltou, Wi-Fi oscilou...)
            if (this.pc && this.conectadoEm && agora - this.conectadoEm > 8000 && agora - this.ultimoQuadro > SEM_QUADRO_MS) {
                this.reconectar('imagem parada');
            }
            const emAlerta = Date.now() < this.alertaAte;
            this.raiz.classList.toggle('em-alerta', emAlerta);
        }

        definirCaixas(caixas) {
            this.caixas = caixas || [];
            this.desenhar();
        }

        desenhar() {
            const c = this.canvas;
            const dpr = window.devicePixelRatio || 1;
            const w = this.raiz.clientWidth;
            const h = this.raiz.clientHeight;
            if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
                c.width = Math.round(w * dpr);
                c.height = Math.round(h * dpr);
            }
            const ctx = c.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);
            const vw = this.video.videoWidth;
            const vh = this.video.videoHeight;
            if (!this.caixas.length || !vw || !vh) return;
            const esc = Math.min(w / vw, h / vh);
            const aw = vw * esc;
            const ah = vh * esc;
            const ax = (w - aw) / 2;
            const ay = (h - ah) / 2;
            const grande = st.foco === this.cam.id;
            ctx.font = `700 ${grande ? 14 : 11}px "Segoe UI", system-ui, sans-serif`;
            for (const cx of this.caixas) {
                const [x1, y1, x2, y2] = cx.caixa || [];
                if (x2 === undefined) continue;
                const p = cx.pessoa;
                const alvoMarcado = p && (p.watchlist || p.bloqueado);
                // Sem confiança para alerta (rosto pequeno ou semelhança baixa): "possível", em amarelo e sem alarme
                const alvo = alvoMarcado && p.alerta_ok !== false;
                const possivel = alvoMarcado && !alvo;
                const cor = alvo ? '#F08A80' : possivel ? '#E7A867' : p ? '#6CC592' : cx.qualidade === 'optimal' ? '#E8ECE7' : '#A3ADA7';
                const rx = ax + x1 * aw;
                const ry = ay + y1 * ah;
                const rw = (x2 - x1) * aw;
                const rh = (y2 - y1) * ah;
                ctx.lineWidth = alvo ? 4 : 2;
                ctx.strokeStyle = cor;
                ctx.strokeRect(rx, ry, rw, rh);
                let txt;
                if (possivel) txt = `Possível ${p.watchlist ? 'alvo' : 'bloqueado'} · ${p.nome}`;
                else if (p && p.watchlist) txt = `Watchlist · ${p.nome}`;
                else if (p && p.bloqueado) txt = `Bloqueado · ${p.nome}`;
                else if (p) txt = `${p.nome} ${Math.round((p.semelhanca || 0) * 100)}%`;
                else txt = ({ profile_view: 'De lado', low_resolution: 'Distante', blurry: 'Em movimento' })[cx.qualidade] || 'Desconhecido';
                const tw = ctx.measureText(txt).width + 10;
                const th = grande ? 20 : 16;
                const ty = ry - th - 2 < 0 ? ry + rh + 2 : ry - th - 2;
                ctx.fillStyle = cor;
                ctx.fillRect(rx - 1, ty, tw, th);
                ctx.fillStyle = '#06121B';
                ctx.fillText(txt, rx + 4, ty + th - (grande ? 5 : 4));
            }
        }
    }

    // ------------------------------------------------------------------ grade e foco
    function slotsDoLayout() {
        const n = st.cameras.length || 1;
        if (st.layout === 'auto') return n;
        return Number(st.layout);
    }

    function camerasDaPagina() {
        const por = slotsDoLayout();
        const paginas = Math.max(1, Math.ceil(st.cameras.length / por));
        st.pagina = Math.min(st.pagina, paginas - 1);
        return { lista: st.cameras.slice(st.pagina * por, st.pagina * por + por), paginas };
    }

    // Arranjo da tela:
    //   monitor          sem mudança
    //   compacto         até 1200 px de largura ou até 560 px de altura (celular e tablet)
    //   retrato          compacto e em pé: câmera aberta com os controles embaixo do vídeo
    //   celular deitado  compacto, deitado e baixo: câmera aberta vira tela inteira (imersivo)
    //   tablet deitado   compacto, deitado e alto: vídeo à esquerda, controles e outras câmeras à direita
    const mqCompacto = window.matchMedia('(max-width: 1200px), (max-height: 560px)');
    let arranjoAtual = '';
    function arranjo() {
        const compacto = mqCompacto.matches;
        const retrato = compacto && window.innerHeight > window.innerWidth;
        const celularDeitado = compacto && !retrato && window.innerHeight <= 560;
        const imersivo = compacto && !!st.foco && (celularDeitado || !!st.imersivoManual);
        return { compacto, retrato, celularDeitado, imersivo };
    }
    const chaveArranjo = (a) => `${a.compacto}|${a.retrato}|${a.celularDeitado}|${a.imersivo}`;
    function aplicarArranjo() {
        const a = arranjo();
        const b = document.body.classList;
        b.toggle('compacto', a.compacto);
        b.toggle('retrato', a.retrato);
        b.toggle('imersivo', a.imersivo);
        if (!a.compacto || a.imersivo) fecharPaineis();
        arranjoAtual = chaveArranjo(a);
        const abas = $('abas');
        if (abas) document.body.style.setProperty('--altura-abas', `${abas.offsetHeight || 64}px`);
        return a;
    }
    // Girou o aparelho ou mudou o tamanho da janela: remonta só se o arranjo mudou (a conexão de vídeo segue)
    let timerArranjo = null;
    window.addEventListener('resize', () => {
        clearTimeout(timerArranjo);
        timerArranjo = setTimeout(() => {
            if (chaveArranjo(arranjo()) !== arranjoAtual) montarGrade();
            else aplicarArranjo();
        }, 150);
    });

    function montarGrade() {
        if (!st.foco) st.imersivoManual = false;
        const grade = $('grade');
        const { compacto, retrato, imersivo } = aplicarArranjo();
        grade.replaceChildren();
        const modo = !st.foco ? (compacto ? 'rolavel' : 'grade')
            : imersivo ? 'imersivo' : !compacto ? 'foco' : retrato ? 'empilhado' : 'lado';
        for (const m of ['foco', 'empilhado', 'lado', 'imersivo', 'rolavel']) grade.classList.toggle(m, modo === m);
        grade.style.gridTemplateColumns = '';
        grade.style.gridTemplateRows = '';
        let visiveis;
        let coluna = null;  // celular em pé e tablet deitado: controles da câmera aberta e as outras câmeras
        let faixa = null;
        if (st.foco) {
            const principal = st.cameras.find(c => c.id === st.foco);
            const resto = st.cameras.filter(c => c.id !== st.foco).slice(0, 8);
            // Imersivo: só a câmera aberta (as outras fecham a conexão: nada trafega à toa)
            visiveis = [principal, ...(modo === 'imersivo' ? [] : resto)].filter(Boolean);
            if (modo === 'foco') {
                grade.style.gridTemplateColumns = resto.length ? 'minmax(0, 1fr) 240px' : 'minmax(0, 1fr)';
                // Coluna lateral com no mínimo 4 linhas: as miniaturas ficam no formato da imagem (não esticadas)
                const linhasFoco = resto.length ? Math.max(4, resto.length) : 1;
                grade.style.gridTemplateRows = `repeat(${linhasFoco}, minmax(0, 1fr))`;
                grade.style.setProperty('--linhas-foco', String(linhasFoco));
            } else if (modo === 'empilhado' || modo === 'lado') {
                coluna = el('div', 'coluna-foco');
                if (resto.length) faixa = el('div', 'faixa-miniaturas');
            }
        } else {
            const { lista } = camerasDaPagina();
            visiveis = lista;
            const slots = Math.max(lista.length, st.layout === 'auto' ? lista.length : slotsDoLayout());
            if (compacto) {
                // Celular e tablet: a grade rola e cada câmera fica no formato 16:9 (sem espremer)
                const largura = grade.clientWidth || window.innerWidth;
                const colunas = retrato
                    ? (slots <= 2 ? 1 : (largura >= 700 && slots >= 5 ? 3 : 2))
                    : (slots <= 1 ? 1 : slots <= 4 ? 2 : 3);
                grade.style.gridTemplateColumns = `repeat(${colunas}, minmax(0, 1fr))`;
            } else {
                const colunas = Math.ceil(Math.sqrt(slots || 1));
                const linhas = Math.ceil((slots || 1) / colunas);
                grade.style.gridTemplateColumns = `repeat(${colunas}, minmax(0, 1fr))`;
                grade.style.gridTemplateRows = `repeat(${linhas}, minmax(0, 1fr))`;
            }
        }
        const ids = new Set(visiveis.map(c => c.id));
        // Fora da tela: conexão fechada (nada trafega nem decodifica à toa)
        for (const [id, t] of st.tiles) if (!ids.has(id)) t.desconectar();
        for (const cam of visiveis) {
            let t = st.tiles.get(cam.id);
            if (!t) { t = new Tile(cam); st.tiles.set(cam.id, t); }
            const focoAqui = st.foco === cam.id;
            t.raiz.classList.toggle('principal', focoAqui);
            if (!focoAqui) {
                t.raiz.classList.remove('mostrar-controles');
                if (t.raiz.classList.contains('giro-aberto')) t.alternarGiro(false);
            }
            // Saiu da tela grande: o som desliga (não fica tocando na grade)
            if (!focoAqui && (t.somLigado || t.falando || t.comAudio)) {
                t.somLigado = false;
                t.comAudio = false;
                if (t.falando) { t.falando = false; if (t.micStream) t.micStream.getTracks().forEach(tr => tr.stop()); t.micStream = null; }
                rotular(t.botaoSom, 'Ouvir');
                t.botaoSom.classList.remove('ligado');
                t.controles.classList.remove('som-ligado');
                rotular(t.botaoFalar, 'Falar');
                t.botaoFalar.classList.remove('ligado');
                t.dizerSom('');
                t.dizerFalar('');
            }
            if (focoAqui && t.posicoes && !t.posicoesCarregadas) t.carregarPosicoes(cam);
            // Na tela inteira o mesmo botão serve para sair
            rotular(t.botaoTela, focoAqui && modo === 'imersivo' ? 'Sair da tela cheia' : 'Tela cheia');
            // Onde ficam os controles: na coluna (em pé / tablet deitado) ou dentro do quadro (monitor e imersivo)
            if (coluna && focoAqui) coluna.append(t.controles);
            else if (t.controles.parentNode !== t.raiz) t.raiz.append(t.controles);
            // Giro: no monitor, na faixa de controles; no celular e no tablet, por cima do vídeo
            if (t.pad) {
                if (compacto) { if (t.pad.parentNode !== t.raiz) t.raiz.append(t.pad); }
                else if (t.pad.parentNode !== t.controles) t.controles.insertBefore(t.pad, t.linhaPosicoes);
            }
            if (faixa && !focoAqui) faixa.append(t.raiz);
            else grade.append(t.raiz);
            t.conectar(focoAqui ? 'foco' : 'mini');
        }
        if (coluna) {
            if (faixa) coluna.append(faixa);
            grade.append(coluna);
        }
        if (modo === 'imersivo') {
            const t = st.tiles.get(st.foco);
            if (t) mostrarControlesImersivo(t);
        }
        if (!visiveis.length) grade.append(el('p', 'vazio', 'Nenhuma câmera configurada neste evento.'));
        atualizarBotoesLayout();
        aplicarControle();
    }

    function alternarFoco(id) {
        st.foco = st.foco === id ? null : id;
        if (!st.foco) sairTelaCheiaReal();
        montarGrade();
    }
    function fecharCamera() {
        st.foco = null;
        st.imersivoManual = false;
        sairTelaCheiaReal();
        montarGrade();
    }

    // ------------------------------------------------------------------ modo imersivo (câmera na tela inteira)
    // Celular deitado: entra sozinho ao girar. Em pé e no tablet: pelo botão Tela cheia. No iPad e no Android
    // também pede a tela cheia do navegador; no iPhone o Safari não deixa (a barra só some pela tela de início).
    function alternarImersivo() {
        const a = arranjo();
        if (!a.compacto) { alternarTelaCheia(); return; } // monitor: tela cheia do navegador
        if (a.imersivo) {
            if (st.imersivoManual) { st.imersivoManual = false; sairTelaCheiaReal(); montarGrade(); }
            else fecharCamera(); // celular deitado: sair = voltar para as câmeras
            return;
        }
        st.imersivoManual = true;
        entrarTelaCheiaReal();
        montarGrade();
    }
    let timerControles = null;
    function mostrarControlesImersivo(t) {
        t.raiz.classList.add('mostrar-controles');
        manterControlesImersivo(t);
    }
    /** Mantém os controles à vista por mais 4 s (a cada toque neles); depois somem sozinhos */
    function manterControlesImersivo(t) {
        clearTimeout(timerControles);
        if (!document.body.classList.contains('imersivo')) return;
        timerControles = setTimeout(() => {
            const ativo = document.activeElement;
            if (ativo && t.raiz.contains(ativo) && ativo.matches('input, select')) { manterControlesImersivo(t); return; }
            t.raiz.classList.remove('mostrar-controles');
        }, 4000);
    }
    function alternarControlesImersivo(t) {
        if (t.raiz.classList.contains('mostrar-controles')) {
            clearTimeout(timerControles);
            t.raiz.classList.remove('mostrar-controles');
        } else mostrarControlesImersivo(t);
    }

    function atualizarBotoesLayout() {
        for (const b of document.querySelectorAll('#layouts button[data-layout]')) {
            b.classList.toggle('ativo', b.dataset.layout === st.layout && !st.foco);
        }
        const grupo = $('layouts');
        grupo.querySelectorAll('button[data-pagina]').forEach(b => b.remove());
        const { paginas } = camerasDaPagina();
        if (paginas > 1 && !st.foco) {
            const ant = el('button', '', '‹');
            ant.dataset.pagina = '-1';
            ant.title = 'Página anterior (←)';
            const prox = el('button', '', `${st.pagina + 1}/${paginas} ›`);
            prox.dataset.pagina = '1';
            prox.title = 'Próxima página (→)';
            grupo.append(ant, prox);
        }
    }

    $('layouts').addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.pagina) {
            const { paginas } = camerasDaPagina();
            st.pagina = (st.pagina + Number(b.dataset.pagina) + paginas) % paginas;
        } else {
            st.layout = b.dataset.layout;
            st.pagina = 0;
            guardar('central_layout', st.layout);
        }
        st.foco = null;
        montarGrade();
    });

    $('telaCheia').addEventListener('click', alternarTelaCheia);
    const telaCheiaAtiva = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const podeTelaCheia = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
    const chamar = (fn, alvo) => { try { const r = fn?.call(alvo); r?.catch?.(() => {}); } catch { /* sem suporte */ } };
    function entrarTelaCheiaReal() {
        if (!podeTelaCheia || telaCheiaAtiva()) return;
        const raiz = document.documentElement;
        chamar(raiz.requestFullscreen || raiz.webkitRequestFullscreen, raiz);
    }
    function sairTelaCheiaReal() {
        if (telaCheiaAtiva()) chamar(document.exitFullscreen || document.webkitExitFullscreen, document);
    }
    function alternarTelaCheia() {
        if (telaCheiaAtiva()) sairTelaCheiaReal();
        else entrarTelaCheiaReal();
    }
    // Saiu da tela cheia pelo aparelho (gesto, Esc): sai também do modo imersivo pedido pelo botão
    for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
        document.addEventListener(ev, () => {
            if (!telaCheiaAtiva() && st.imersivoManual && podeTelaCheia) { st.imersivoManual = false; montarGrade(); }
        });
    }
    // iPhone: o Safari não põe a página em tela cheia. O caminho é adicioná-la à tela de início.
    if (!podeTelaCheia) {
        $('telaCheia').hidden = true;
        const instalada = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
        $('dicaTelaInicio').hidden = instalada;
    }

    // ------------------------------------------------------------------ menu e painel de alertas (celular)
    function fecharPaineis() {
        document.body.classList.remove('menu-aberto', 'lateral-aberta');
        $('abrirMenu').setAttribute('aria-expanded', 'false');
        $('abrirAlertas').setAttribute('aria-expanded', 'false');
        $('veu').hidden = true;
    }
    function abrirPainel(classe, botao) {
        const jaAberto = document.body.classList.contains(classe);
        fecharPaineis();
        if (jaAberto) return;
        document.body.classList.add(classe);
        botao.setAttribute('aria-expanded', 'true');
        $('veu').hidden = false;
    }
    $('abrirMenu').addEventListener('click', () => abrirPainel('menu-aberto', $('abrirMenu')));
    $('abaCameras').addEventListener('click', () => { fecharPaineis(); if (st.foco) fecharCamera(); });
    $('abrirAlertas').addEventListener('click', () => abrirPainel('lateral-aberta', $('abrirAlertas')));
    $('fecharLateral').addEventListener('click', fecharPaineis);
    $('veu').addEventListener('click', fecharPaineis);
    // Escolheu algo no menu: fecha (o controle de volume e afins não estão no menu)
    $('acoes').addEventListener('click', (e) => {
        if (document.body.classList.contains('compacto') && e.target.closest('button')) fecharPaineis();
    });

    document.addEventListener('keydown', (e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === 'Escape') {
            if (document.body.classList.contains('menu-aberto') || document.body.classList.contains('lateral-aberta')) fecharPaineis();
            else if (!$('modal').hidden) fecharModal();
            else if (document.body.classList.contains('imersivo')) alternarImersivo();
            else if (st.foco) { st.foco = null; montarGrade(); }
        } else if (e.key === 'f' || e.key === 'F') alternarTelaCheia();
        else if (e.key === 'a' || e.key === 'A') { st.layout = 'auto'; st.foco = null; montarGrade(); }
        else if (['1', '2', '3', '4'].includes(e.key)) { st.layout = ['1', '4', '9', '16'][Number(e.key) - 1]; st.pagina = 0; st.foco = null; guardar('central_layout', st.layout); montarGrade(); }
        else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            const { paginas } = camerasDaPagina();
            if (paginas > 1 && !st.foco) { st.pagina = (st.pagina + (e.key === 'ArrowRight' ? 1 : -1) + paginas) % paginas; montarGrade(); }
        }
    });

    // ------------------------------------------------------------------ caixas da IA
    async function cicloCaixas() {
        const visiveis = [...st.tiles.values()].filter(t => t.pc && t.cam.ia);
        let espera = st.foco ? 150 : 300;
        if (visiveis.length) {
            const foco = visiveis.filter(t => t.cam.id === st.foco).map(t => t.cam.id);
            const mini = visiveis.filter(t => t.cam.id !== st.foco).map(t => t.cam.id);
            try {
                const r = await api(`/caixas?foco=${foco.join(',')}&mini=${mini.join(',')}`, { signal: AbortSignal.timeout(3000) });
                const j = await r.json();
                st.motor = !!j.motor;
                for (const t of visiveis) {
                    const d = j.cameras?.[t.cam.id];
                    t.definirCaixas(d ? d.caixas : []);
                    for (const cx of (d?.caixas || [])) {
                        if (cx.pessoa && cx.pessoa.watchlist && cx.pessoa.alerta_ok !== false) alvoNaTela(t, cx.pessoa);
                    }
                }
            } catch {
                st.motor = false;
                espera = 2000;
            }
        } else {
            espera = 500;
        }
        setTimeout(cicloCaixas, espera);
    }

    /** Alvo visto no quadro ao vivo: a câmera pisca na hora (o alerta completo vem com a cena, abaixo) */
    function alvoNaTela(tile, pessoa) {
        tile.alertaAte = Date.now() + 6000;
        tile.raiz.classList.add('em-alerta');
        const chave = `${pessoa.id}:${tile.cam.id}`;
        const antes = st.alertados.get(chave) || 0;
        if (Date.now() - antes > ALERTA_REPETIR_MS && !silenciado(pessoa.id)) {
            st.alertados.set(chave, Date.now());
            som.alarme();
            abrirAlerta({
                pessoa, camera_id: tile.cam.id, camera: tile.cam.nome, ts: Date.now() / 1000, quadro: null
            });
        }
    }

    // ------------------------------------------------------------------ reconhecimentos e alertas
    async function cicloReconhecimentos() {
        try {
            const r = await api(`/reconhecimentos?desde=${st.desde}`, { signal: AbortSignal.timeout(5000) });
            const j = await r.json();
            if (j.motor) {
                if (j.inicio !== undefined && j.inicio !== st.inicioMotor) {
                    // Motor reiniciou: a numeração recomeçou
                    const primeiraVez = st.inicioMotor === null;
                    st.inicioMotor = j.inicio;
                    if (!primeiraVez) { st.desde = 0; }
                }
                for (const it of j.itens || []) {
                    st.desde = Math.max(st.desde, it.seq);
                    registrar(it);
                }
            }
        } catch { /* motor desligado: tenta de novo */ }
        setTimeout(cicloReconhecimentos, 1000);
    }

    function registrar(it) {
        for (const p of it.pessoas || []) {
            const marcado = !!(p.watchlist || p.bloqueado);
            // Possível alvo (sem confiança para alerta): entra na lista de reconhecimentos, sem alarme
            const alvo = marcado && p.alerta_ok !== false;
            const possivel = marcado && !alvo;
            const lista = alvo ? $('alertas') : $('reconhecimentos');
            // Guia: reconhecimentos agrupados por pessoa. A mesma pessoa de novo atualiza o item (sobe para o topo);
            // alerta de alvo continua um item por ocorrência.
            const chave = !alvo && (p.id || p.nome) ? `${possivel ? 'p' : 'r'}:${p.id || p.nome}` : null;
            const anterior = chave ? [...lista.children].find((x) => x.dataset && x.dataset.chave === chave) : null;
            const vezes = anterior ? Number(anterior.dataset.vezes || 1) + 1 : 1;
            if (anterior) anterior.remove();
            const item = el('div', `item${alvo ? ' alvo' : possivel ? ' possivel' : ''}`);
            if (chave) { item.dataset.chave = chave; item.dataset.vezes = String(vezes); }
            const img = el('img');
            img.alt = '';
            if (p.rosto) img.src = imagem(p.rosto);
            const txt = el('div', 'txt');
            txt.append(
                el('div', 'n', possivel ? `Possível ${p.watchlist ? 'alvo' : 'bloqueado'} · ${p.nome}`
                    : p.watchlist ? `Watchlist · ${p.nome}` : p.bloqueado ? `Bloqueado · ${p.nome}` : p.nome),
                el('div', 'd', `${it.camera} · ${hora(it.ts)} · ${Math.round((p.semelhanca || 0) * 100)}%`)
            );
            item.append(img, txt);
            if (vezes > 1) item.append(el('span', 'vezes', `${vezes} vezes`));
            item.addEventListener('click', () => {
                fecharPaineis();
                if (alvo) abrirAlerta({ pessoa: p, camera_id: it.camera_id, camera: it.camera, ts: it.ts, quadro: it.quadro, rosto: p.rosto });
                else if (st.tiles.has(it.camera_id) || st.cameras.some(c => c.id === it.camera_id)) { st.foco = it.camera_id; montarGrade(); }
            });
            lista.querySelector('.vazio')?.remove();
            lista.prepend(item);
            while (lista.children.length > MAX_ITENS) lista.lastChild.remove();
            if (alvo) {
                st.nAlertas++;
                $('contAlertas').textContent = String(st.nAlertas);
                $('contAlertasBarra').textContent = String(st.nAlertas);
                $('abrirAlertas').classList.add('tem-alvo');
            }
            else { st.nRec++; $('contRec').textContent = String(st.nRec); }

            // Alerta com a cena: só para reconhecimentos novos (não os de antes de abrir a Central)
            if (alvo && it.ts > st.abertaEm - 5) {
                const chave = `${p.id}:${it.camera_id}`;
                const tile = st.tiles.get(it.camera_id);
                if (tile) tile.alertaAte = Date.now() + 10000;
                const antes = st.alertados.get(chave) || 0;
                // Já alertado pelo quadro ao vivo: só completa o alerta aberto com a cena e o rosto
                if (st.modalAtual && st.modalAtual.pessoa.id === p.id && st.modalAtual.camera_id === it.camera_id && it.quadro) {
                    st.modalAtual.quadro = it.quadro;
                    st.modalAtual.rosto = p.rosto;
                    preencherModal(st.modalAtual);
                } else if (Date.now() - antes > ALERTA_REPETIR_MS && !silenciado(p.id)) {
                    st.alertados.set(chave, Date.now());
                    som.alarme();
                    abrirAlerta({ pessoa: p, camera_id: it.camera_id, camera: it.camera, ts: it.ts, quadro: it.quadro, rosto: p.rosto });
                }
            }
        }
    }

    // "Ciente": o operador já sabe deste alvo; por 5 min a janela não reabre para ele
    // (a câmera continua piscando e a lista continua registrando cada aparição)
    const CIENTE_MS = 5 * 60000;
    const cientes = new Map(); // pessoa_id → até quando
    const silenciado = (pessoaId) => (cientes.get(pessoaId) || 0) > Date.now();

    function abrirAlerta(a) {
        if (silenciado(a.pessoa.id)) return;
        if (st.modalAtual) {
            // Mesmo alvo já na tela ou na fila: não empilha repetidos
            if (st.modalAtual.pessoa.id === a.pessoa.id || st.filaAlertas.some(f => f.pessoa.id === a.pessoa.id)) return;
            st.filaAlertas.push(a);
            return;
        }
        st.modalAtual = a;
        preencherModal(a);
        $('modal').hidden = false;
        $('modalCiente').focus();
    }

    function preencherModal(a) {
        const p = a.pessoa;
        $('modalTitulo').textContent = p.watchlist ? 'Alvo da watchlist localizado' : 'Pessoa bloqueada detectada';
        $('modalNome').textContent = p.nome || 'Sem nome';
        $('modalMotivo').textContent = p.watchlist?.motivo || '';
        $('modalCamera').textContent = a.camera || '';
        $('modalHora').textContent = hora(a.ts);
        $('modalSemelhanca').textContent = p.semelhanca ? `${Math.round(p.semelhanca * 100)}%` : '—';
        $('modalNivel').textContent = p.watchlist?.nivel || (p.bloqueado ? 'bloqueado' : '—');
        const q = $('modalQuadro');
        q.hidden = !a.quadro;
        if (a.quadro) q.src = imagem(a.quadro);
        const rosto = $('modalRosto');
        rosto.hidden = !a.rosto;
        if (a.rosto) rosto.src = imagem(a.rosto);
    }

    function fecharModal(ciente) {
        if (ciente === true && st.modalAtual) cientes.set(st.modalAtual.pessoa.id, Date.now() + CIENTE_MS);
        $('modal').hidden = true;
        st.modalAtual = null;
        let prox;
        while ((prox = st.filaAlertas.shift()) && silenciado(prox.pessoa.id)) { /* descarta os já cientes */ }
        if (prox) abrirAlerta(prox);
    }
    $('modalCiente').addEventListener('click', () => fecharModal(true));
    $('modalVer').addEventListener('click', () => {
        const id = st.modalAtual?.camera_id;
        fecharModal(true);
        if (id && st.cameras.some(c => c.id === id)) { st.foco = id; montarGrade(); }
    });

    // ------------------------------------------------------------------ controle (giro e fala)
    // Uma tela por vez. Quem não tem o controle vê as câmeras, ouve e acompanha os alertas.
    function aplicarControle() {
        const c = st.controle;
        const botao = $('controle');
        const quem = c.quem || 'outra tela';
        botao.textContent = c.meu ? 'Liberar controle' : c.ocupado ? `Controle com ${quem}` : 'Assumir controle';
        botao.disabled = c.ocupado && !c.meu;
        botao.classList.toggle('ligado', c.meu);
        botao.title = c.meu ? 'Você está com o controle. Libere quando terminar.'
            : c.ocupado ? `${quem} está com o controle e precisa liberar.`
                : 'Assuma para girar a câmera e falar com ela.';
        $('operador').textContent = st.operador ? st.operador.nome : 'Acesso pela chave';
        $('operadorTopo').textContent = $('operador').textContent;
        for (const t of st.tiles.values()) {
            const bloqueado = !c.meu;
            // Os controles podem estar no quadro, na coluna do celular ou por cima do vídeo: trava em todos
            for (const area of [t.raiz, t.controles, t.pad]) {
                area?.querySelectorAll('.botao-falar, .ptz-botao, .ptz-vel, .ptz-posicoes, .ptz-ir, .ptz-nome, .ptz-gravar').forEach((x) => {
                    x.disabled = bloqueado;
                });
            }
            if (t.avisoGiro) t.avisoGiro.textContent = bloqueado ? 'Assuma o controle para girar' : '';
            if (t.botaoAssumir) {
                t.botaoAssumir.hidden = c.meu;
                t.botaoAssumir.disabled = c.ocupado && !c.meu;
                t.botaoAssumir.textContent = c.ocupado && !c.meu ? `Controle com ${quem}: giro e fala travados`
                    : 'Assumir o controle para girar e falar';
            }
            if (bloqueado && t.falando) t.alterarFalar(false); // perdeu o controle: para de falar
        }
    }

    // Sair: encerra a sessão no agente (o controle, se era desta tela, fica livre) e volta ao login
    $('sair').addEventListener('click', async () => {
        try { await fetch(`${API.replace(/\/api$/, '')}/sair`, { method: 'POST', cache: 'no-store' }); } catch { /* sai mesmo assim */ }
        location.href = '/central/entrar';
    });

    $('controle').addEventListener('click', async () => {
        const acao = st.controle.meu ? 'liberar' : 'assumir';
        try {
            const r = await api('/controle', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ acao }), signal: AbortSignal.timeout(4000)
            });
            const j = await r.json().catch(() => ({}));
            if (r.ok || j.ocupado !== undefined) st.controle = { meu: !!j.meu, ocupado: !!j.ocupado, quem: j.quem || null };
            if (!r.ok && j.erro) $('controle').title = j.erro;
        } catch { /* agente ocupado: tenta de novo no próximo ciclo */ }
        aplicarControle();
    });

    // ------------------------------------------------------------------ troca rápida de operador e inatividade
    const TEMPO_INATIVIDADE_PADRAO_MS = 15 * 60 * 1000; // 15 minutos
    let ultimoMovimento = Date.now();
    let bloqueado = false;

    function registrarAtividade() {
        if (!bloqueado) ultimoMovimento = Date.now();
    }
    ['pointermove', 'keydown', 'click', 'wheel', 'touchstart'].forEach(evt => {
        window.addEventListener(evt, registrarAtividade, { passive: true });
    });

    function bloquearPorInatividade() {
        if (bloqueado) return;
        bloqueado = true;
        const b = $('bloqueioInatividade');
        const opNome = $('bloqueioNomeOp');
        const pinInp = $('inputPinDesbloqueio');
        const err = $('erroDesbloqueio');
        if (opNome) opNome.textContent = st.operador?.nome || 'Operador da Central';
        if (err) { err.hidden = true; err.textContent = ''; }
        if (pinInp) { pinInp.value = ''; }
        if (b) {
            b.hidden = false;
            setTimeout(() => pinInp?.focus(), 50);
        }
    }

    function desbloquearTela() {
        bloqueado = false;
        ultimoMovimento = Date.now();
        const b = $('bloqueioInatividade');
        if (b) b.hidden = true;
    }

    setInterval(() => {
        if (!bloqueado && Date.now() - ultimoMovimento > TEMPO_INATIVIDADE_PADRAO_MS) {
            bloquearPorInatividade();
        }
    }, 10000);

    // Formulário de Desbloqueio
    const formDesbloqueio = $('formDesbloqueio');
    if (formDesbloqueio) {
        formDesbloqueio.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pinInp = $('inputPinDesbloqueio');
            const err = $('erroDesbloqueio');
            const val = (pinInp?.value || '').trim();
            if (!val) return;
            try {
                const r = await api('/desbloquear', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pin: val })
                });
                const j = await r.json();
                if (r.ok && j.ok) {
                    st.operador = j.operador;
                    desbloquearTela();
                    atualizarEstados();
                } else {
                    if (err) { err.hidden = false; err.textContent = j.erro || 'PIN incorreto.'; }
                }
            } catch {
                if (err) { err.hidden = false; err.textContent = 'Falha de comunicação com o agente.'; }
            }
        });
    }

    const btnBloqueioTrocarOp = $('btnBloqueioTrocarOp');
    if (btnBloqueioTrocarOp) {
        btnBloqueioTrocarOp.addEventListener('click', () => {
            abrirModalTrocaOperador();
        });
    }

    // Modal de Troca de Operador
    function abrirModalTrocaOperador() {
        const modal = $('modalTrocaOperador');
        const pinInp = $('inputTrocaPin');
        const err = $('erroTrocaOp');
        const loginCampo = $('campoTrocaLoginSenha');
        if (loginCampo) loginCampo.hidden = true;
        if (err) { err.hidden = true; err.textContent = ''; }
        if (pinInp) { pinInp.value = ''; }
        if (modal) {
            modal.hidden = false;
            setTimeout(() => pinInp?.focus(), 50);
        }
    }

    function fecharModalTrocaOperador() {
        const modal = $('modalTrocaOperador');
        if (modal) modal.hidden = true;
    }

    const btnTrocarOp = $('trocarOperador');
    if (btnTrocarOp) {
        btnTrocarOp.addEventListener('click', abrirModalTrocaOperador);
    }
    const btnCancelarTroca = $('btnCancelarTrocaOp');
    if (btnCancelarTroca) {
        btnCancelarTroca.addEventListener('click', fecharModalTrocaOperador);
    }

    const btnAlternarLogin = $('btnAlternarLogin');
    if (btnAlternarLogin) {
        btnAlternarLogin.addEventListener('click', () => {
            const loginCampo = $('campoTrocaLoginSenha');
            if (loginCampo) {
                loginCampo.hidden = !loginCampo.hidden;
                btnAlternarLogin.textContent = loginCampo.hidden ? 'Entrar com login e senha' : 'Entrar apenas com PIN rápido';
            }
        });
    }

    const formTrocaOperador = $('formTrocaOperador');
    if (formTrocaOperador) {
        formTrocaOperador.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pinInp = $('inputTrocaPin');
            const userInp = $('inputTrocaUsuario');
            const passInp = $('inputTrocaSenha');
            const err = $('erroTrocaOp');
            const pinVal = (pinInp?.value || '').trim();
            const userVal = (userInp?.value || '').trim();
            const passVal = (passInp?.value || '').trim();

            try {
                const r = await api('/trocar-operador', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pin: pinVal, usuario: userVal, senha: passVal })
                });
                const j = await r.json();
                if (r.ok && j.ok) {
                    st.operador = j.operador;
                    fecharModalTrocaOperador();
                    desbloquearTela();
                    atualizarEstados();
                } else {
                    if (err) { err.hidden = false; err.textContent = j.erro || 'Credenciais inválidas.'; }
                }
            } catch {
                if (err) { err.hidden = false; err.textContent = 'Erro ao processar troca de operador.'; }
            }
        });
    }

    window.addEventListener('keydown', (e) => {
        if (e.key === 't' || e.key === 'T') {
            if (!['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
                e.preventDefault();
                abrirModalTrocaOperador();
            }
        }
    });

    // ------------------------------------------------------------------ barra de estados
    function chip(txt, tipo, titulo) {
        const c = el('span', `chip ${tipo || ''}`, txt);
        if (titulo) c.title = titulo;
        return c;
    }

    function atualizarEstados() {
        aplicarControle();
        const tiles = [...st.tiles.values()].filter(t => t.pc);
        const vivas = tiles.filter(t => t.raiz.classList.contains('ao-vivo')).length;
        const chips = [
            chip(`Câmeras ao vivo ${vivas}/${tiles.length}`, vivas === tiles.length && tiles.length ? 'ok' : 'alerta'),
            chip('Vídeo direto (WebRTC)', 'ok', 'Sem passar pela internet'),
            st.motor === false ? chip('Motor de IA desligado', 'erro')
                : chip(`IA ${st.saude?.gpu ? 'na GPU' : 'ativa'}${st.saude?.ocupacao != null ? ` · ${Math.round(st.saude.ocupacao * 100)}%` : ''}`, st.motor ? 'ok' : '', st.saude?.perfil ? `Perfil ${st.saude.perfil}` : ''),
        ];
        if (st.watchlist) {
            const idade = st.watchlist.atualizada_em ? Math.round((Date.now() - st.watchlist.atualizada_em) / 60000) : null;
            chips.push(chip(`Watchlist: ${st.watchlist.alvos} alvo(s)`, idade === null || idade > 10 ? 'alerta' : 'ok',
                idade === null ? 'Lista ainda não recebida do servidor' : `Atualizada há ${idade} min`));
        }
        $('estados').replaceChildren(...chips);
    }

    async function cicloSaude() {
        try {
            const [s, e] = await Promise.all([
                api('/saude', { signal: AbortSignal.timeout(4000) }).then(r => r.json()),
                api('/estado', { signal: AbortSignal.timeout(4000) }).then(r => r.json())
            ]);
            st.saude = s.motor ? s : null;
            if (!s.motor) st.motor = false;
            st.watchlist = e.watchlist;
            if (e.controle) st.controle = e.controle;
            st.operador = e.operador || null;
            // Câmera nova ou removida no painel: refaz a grade
            const ids = (e.cameras || []).map(c => c.id).join(',');
            if (ids !== st.cameras.map(c => c.id).join(',')) {
                st.cameras = e.cameras || [];
                for (const [id, t] of st.tiles) if (!st.cameras.some(c => c.id === id)) { t.desconectar(); st.tiles.delete(id); }
                if (st.foco && !st.cameras.some(c => c.id === st.foco)) st.foco = null;
                montarGrade();
            }
        } catch { /* agente reiniciando */ }
        atualizarEstados();
        setTimeout(cicloSaude, 5000);
    }

    setInterval(() => {
        const agora = performance.now();
        for (const t of st.tiles.values()) if (t.pc || t.qualidade) t.vigiar(agora);
        $('relogio').textContent = new Date().toLocaleTimeString('pt-BR');
        $('relogioTopo').textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    }, 1000);
    setInterval(atualizarEstados, 2000);

    // ------------------------------------------------------------------ início
    async function iniciar() {
        aplicarArranjo(); // já no formato do aparelho antes de carregar as câmeras
        setTimeout(() => document.body.classList.add('pronto'), 400);
        atualizarBotaoSom();
        try {
            const e = await (await api('/estado')).json();
            st.cameras = e.cameras || [];
            st.watchlist = e.watchlist;
            if (e.controle) st.controle = e.controle;
            st.operador = e.operador || null;
        } catch { st.cameras = []; }
        montarGrade();
        atualizarEstados();
        cicloCaixas();
        cicloReconhecimentos();
        setTimeout(cicloSaude, 1000);
    }
    iniciar();
})();
