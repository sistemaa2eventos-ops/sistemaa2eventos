# Vídeo ao vivo pela internet (servidor de mídia na VPS)

**Para quem é:** quem mantém o serviço na VPS e configura o PC do evento.
**Estado:** no ar desde 30/11/2026 (deploy d80a67a). Transporte criptografado (SRT + RTSPS) nesta versão.

## Como funciona

1. Quem está fora do evento abre a câmera em tela grande no painel.
2. A API (`GET /api/cameras/:id/video-remoto`) manda o PC do evento publicar o **sub-stream** daquela câmera
   (copiado do go2rtc, sem recodificar, sem áudio) no servidor de mídia da VPS, com uma **credencial nova**
   que vale 2 minutos.
3. O painel toca o vídeo por WebRTC (WHEP) direto do servidor de mídia. O PC do evento só faz **conexão de saída**.
4. Quem para de olhar por 90 s faz a publicação parar. O PC também para sozinho se não receber renovação em 120 s.

### Transporte do PC do evento até a VPS (sempre criptografado)

| Ordem | Protocolo | Porta | Por quê |
|---|---|---|---|
| 1 | **SRT** com AES-256 (passphrase) | 8890/udp | Retransmite o que se perde e descarta o que chega tarde: não acumula atraso com banda apertada. |
| 2 | **RTSPS** (TLS) | 8322/tcp | Reserva quando a rede do contratante bloqueia UDP. O agente só aceita o certificado deste servidor. |

O RTSP sem criptografia está **desligado**. Se o SRT não conectar nos primeiros 8 s, o agente passa para RTSPS e,
por 10 minutos, as próximas câmeras já começam pelo RTSPS.

Limites: só a câmera em **tela grande** vai ao vivo pela internet; as miniaturas continuam em imagem
(1 a cada 2 s). Até **16 câmeras** ao mesmo tempo (`VIDEO_REMOTO_MAX`), cada uma usando banda de **envio**
do evento (sub-stream, ~0,3 a 1 Mbit/s, conferir no evento).

## Peças

| Peça | Arquivo | Função |
|---|---|---|
| Publicador (PC do evento) | `backend/agent-local/src/videoRemoto.js` | ffmpeg por câmera; SRT → RTSPS; parada limpa; limite e prazo |
| Comandos do agente | `backend/agent-local/src/agent.js` | `video_remoto_publicar`, `_parar`, `_status` |
| Credenciais e autorização | `backend/api-nodejs/src/services/videoRemotoToken.js` | credencial de publicação por sessão; token de reprodução |
| Sessão (quem pede) | `backend/api-nodejs/src/services/videoRemotoSessao.js` | monta os destinos, espera pronto, varre inativos |
| Rota de autorização (interna) | `backend/api-nodejs/src/modules/system/videoRemoto.routes.js` | `POST /api/video-remoto/auth` |
| Servidor de mídia | `infra/video-remoto/mediamtx.yml` (modelo), `gerar-config.js`, `preparar.sh` | MediaMTX 1.21.4 |
| Gateway | `gateway/nginx.conf` | `video.nzt.app.br` (só WHEP); `/api/video-remoto/auth` → 404 no painel |
| Compose | `docker-compose.yml` | `video-remoto-config` (gera config e certificado) e `video-remoto` |
| Deploy | `deploy.sh`, `.github/workflows/deploy.yml` | sobe o servidor de mídia; grava as variáveis no `.env` |
| Painel | `components/cameras/CameraVideo.jsx`, `utils/videoRemoto.js` | WHEP na tela grande; cai para imagem |

## Variáveis

Ficam nos **segredos do GitHub** (Settings → Secrets and variables → Actions). O deploy grava cada uma em
`backend/api-nodejs/.env` na VPS se a linha não existir. Para **trocar** um valor: mudar o segredo no GitHub,
apagar a linha no `.env` da VPS e fazer um deploy.

| Segredo / variável | Regra |
|---|---|
| `VIDEO_REMOTO_SEGREDO` | 32+ caracteres aleatórios. Sem ele, **nada** é permitido (nem publicar, nem assistir). |
| `VIDEO_REMOTO_API_SENHA` | 24 a 128 caracteres `[A-Za-z0-9_-]`. Senha da API de status do MediaMTX. |
| `VIDEO_REMOTO_SRT_SENHA` | 10 a 79 caracteres `[A-Za-z0-9_-]`. Passphrase AES do SRT. |
| `VIDEO_REMOTO_VPS_IP` | IP público da VPS (anunciado aos navegadores e gravado no certificado do RTSPS). |
| `VIDEO_REMOTO_INGEST` | Host que o PC do evento alcança (IP da VPS). Uma porta no fim (valor antigo `:8554`) é ignorada. |
| `VIDEO_REMOTO_WHEP_BASE` | `https://video.nzt.app.br` |
| `VIDEO_REMOTO_API`, `VIDEO_REMOTO_API_USUARIO` | Fixos, gravados pelo deploy (`http://video-remoto:9997`, `api`). |

Opcionais na API: `VIDEO_REMOTO_SRT_PORTA` (8890), `VIDEO_REMOTO_RTSPS_PORTA` (8322),
`VIDEO_REMOTO_SRT_LATENCIA_MS` (300), `VIDEO_REMOTO_CA_ARQ` (`/video-remoto/server.crt`).
No PC do evento, opcional: `VIDEO_REMOTO_MAX` (padrão 16). O PC não precisa de outra variável: destino,
credencial e certificado vêm da API a cada pedido.

## Certificado do RTSPS

`preparar.sh` gera um certificado próprio (EC P-256, 10 anos, SAN = IP da VPS) na primeira vez, e de novo se o
IP mudar. A chave privada fica só no volume `video_remoto_cfg` (servidor de mídia). A parte pública vai para o
volume `video_remoto_pub`, que a API monta somente leitura e manda ao agente; o agente grava em
`backend/agent-local/.video-remoto-ca.pem` e o ffmpeg só aceita esse certificado (`-tls_verify 1 -ca_file`).
Para trocar o certificado: apagar os volumes `video_remoto_cfg` e `video_remoto_pub` e fazer um deploy.

## Infraestrutura

- **DNS (Cloudflare):** `video.nzt.app.br` → IP da VPS, proxied. Só a sinalização HTTP passa pela Cloudflare.
- **Firewall da VPS (Hostinger, `nzt-firewall`):** 22, 80, 443, `8890/udp`, `8322/tcp`, `8189/tcp`, `8189/udp`.
  A `8554/tcp` (RTSP sem criptografia) foi fechada.

## Verificação

- `docker compose ps`: `video-remoto` Up; `video-remoto-config` Exited (0).
- Log do `video-remoto`: `[RTSPS] started ... :8322` e `[SRT] started ... :8890`; sem listener em 8554.
- `openssl s_client -connect <IP>:8322` mostra o certificado `CN=nzt-video-remoto` com o IP da VPS.
- `https://video.nzt.app.br/evXXX-camYYY/whep` sem token → 401; `https://painel.nzt.app.br/api/video-remoto/auth` → 404.
- No painel, fora da rede do evento: câmera em tela grande mostra "Ao vivo pela internet".

## Riscos que continuam

- 🟡 **A passphrase do SRT é a mesma para todos os eventos.** Quem tiver acesso a um PC de evento pode
  ler a passphrase; para decifrar o vídeo de outro evento ainda precisaria capturar o tráfego daquela rede.
  Trocar a passphrase (segredo no GitHub) depois de um PC sair de controle.
- 🟡 **O `streamid` do SRT (com a credencial de publicação) vai sem criptografia no início da conexão.**
  A credencial vale 2 minutos e o servidor não aceita um segundo publicador no mesmo caminho, então quem a
  capturar não derruba nem substitui a câmera que está no ar.
- 🟡 **Log do gateway:** o token da reprodução vai na URL. O log de acesso dessa rota está desligado; a Cloudflare
  pode registrar a URL.
- 🟡 **Banda:** sem limite de bitrate no PC (cópia sem recodificar). Quem define o número de câmeras é a banda de envio.
- 🟡 **Sem TURN:** se o navegador não alcançar a porta 8189 da VPS (rede corporativa com bloqueio), não há vídeo.
- 🟡 **Overlay de IA** (caixas) não aparece no vídeo ao vivo pela internet.
- 🟢 Nada é gravado na VPS; o servidor só repassa.

## Testes feitos (30/11/2026)

- Agente: `npm test` em `backend/agent-local`: 45 passando (SRT → RTSPS, memória da falha do SRT, parada limpa,
  certificado, máscara de senha/streamid/passphrase).
- API: `npx jest` (suíte completa), inclui `videoRemoto.test.js` (20 casos: credencial por sessão, adulteração,
  destinos, certificado).
- `preparar.sh` no `node:24-alpine` real: gera, mantém, gera de novo com IP novo, recusa sem passphrase.
- Integração local com MediaMTX 1.21.4 real, sessão real da API, publicador real do agente e ffmpeg:
  - SRT: pronto em 4,1 s; 75 s publicando com renovações (um único ffmpeg); parada limpa libera o caminho
    na hora; republicação 4,7 s depois.
  - UDP bloqueado: SRT falha, cai para RTSPS com o certificado conferido, pronto em 9,2 s.
  - Servidor recusa: passphrase errada, sem passphrase, credencial errada, RTSPS com certificado falso.
  - RTSP sem criptografia: porta fechada.
  - Chromium real assistindo o vídeo vindo por SRT: 1280×720, 15 fps, 0 pacotes perdidos, buffer ~9 ms.
- **Não medido:** atraso e perda pela internet real do evento. Medir no primeiro evento.

## Histórico

- 30/11/2026 (85821c6, d80a67a): primeira versão, ingestão em RTSP/TCP sem criptografia, senha fixa por câmera.
- 30/11/2026 (esta versão): SRT com AES-256 + RTSPS com certificado conferido; credencial por sessão (2 min);
  sem segundo publicador; parada limpa; 8189/udp publicada no compose (antes só TCP).
