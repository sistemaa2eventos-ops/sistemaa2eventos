# Vídeo ao vivo pela internet (servidor de mídia na VPS)

**Para quem é:** quem vai subir o serviço na VPS e configurar o PC do evento.
**Estado:** implementado e testado localmente (agente, API, painel, MediaMTX real e Chromium). **Não está no ar.**

## Como funciona

1. Quem está fora do evento abre a câmera em tela grande no painel.
2. A API (`GET /api/cameras/:id/video-remoto`) manda o PC do evento publicar o **sub-stream** daquela câmera
   (copiado do go2rtc, sem recodificar, sem áudio) no servidor de mídia da VPS.
3. O painel toca o vídeo por WebRTC (WHEP) direto do servidor de mídia. O PC do evento só faz **conexão de saída**.
4. Quem para de olhar por 90 s faz a publicação parar. O PC também para sozinho se não receber renovação em 120 s.

Limites: só a câmera em **tela grande** vai ao vivo pela internet; as miniaturas continuam em imagem
(1 a cada 2 s). Até **16 câmeras** podem ser publicadas ao mesmo tempo (`VIDEO_REMOTO_MAX`), mas cada uma usa
banda de **envio** do evento (sub-stream, ~0,3 a 1 Mbit/s, conferir no evento).

## Peças

| Peça | Arquivo | Função |
|---|---|---|
| Publicador (PC do evento) | `backend/agent-local/src/videoRemoto.js` | ffmpeg por câmera, limite, prazo |
| Comandos do agente | `backend/agent-local/src/agent.js` | `video_remoto_publicar`, `_parar`, `_status` |
| Tokens e autorização | `backend/api-nodejs/src/services/videoRemotoToken.js` | HMAC por câmera; decisão do MediaMTX |
| Sessão (quem pede) | `backend/api-nodejs/src/services/videoRemotoSessao.js` | publica, espera pronto, varre inativos |
| Rota de autorização (interna) | `backend/api-nodejs/src/modules/system/videoRemoto.routes.js` | `POST /api/video-remoto/auth` |
| Servidor de mídia | `infra/video-remoto/mediamtx.yml` (modelo) + `gerar-config.js` | MediaMTX 1.21.4 |
| Gateway | `gateway/nginx.conf` | `video.nzt.app.br` (só WHEP); `/api/video-remoto/auth` → 404 no painel |
| Compose | `docker-compose.yml` | serviços `video-remoto-config` e `video-remoto` |
| Painel | `components/cameras/CameraVideo.jsx`, `utils/videoRemoto.js` | WHEP na tela grande; cai para imagem |

## Variáveis (`backend/api-nodejs/.env`)

Esse arquivo é lido pela API e pelo serviço de configuração do servidor de mídia.

| Variável | Exemplo / regra |
|---|---|
| `VIDEO_REMOTO_SEGREDO` | 32+ caracteres aleatórios. Sem ele, **nada** é permitido (nem publicar, nem assistir). |
| `VIDEO_REMOTO_API_SENHA` | 24 a 128 caracteres `[A-Za-z0-9_-]`. Senha da API de status do MediaMTX. |
| `VIDEO_REMOTO_VPS_IP` | IP público da VPS (anunciado aos navegadores). |
| `VIDEO_REMOTO_INGEST` | `host:8554`, o endereço que o PC do evento alcança (IP da VPS). |
| `VIDEO_REMOTO_WHEP_BASE` | `https://video.nzt.app.br` |
| `VIDEO_REMOTO_API` | `http://video-remoto:9997` (rede interna do Docker) |
| `VIDEO_REMOTO_API_USUARIO` | `api` (opcional) |

No PC do evento, opcional: `VIDEO_REMOTO_MAX` (padrão 16).

Gerar segredos: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.

## Antes de subir (ações fora do código)

1. **DNS (Cloudflare):** registro `video.nzt.app.br` → IP da VPS, **proxied** (nuvem laranja). Só a sinalização HTTP passa
   pela Cloudflare; o vídeo UDP/TCP 8189 vai direto ao IP da VPS.
2. **Firewall da VPS:** liberar `8554/tcp` (ingestão) e `8189/tcp` e `8189/udp` (mídia). O Docker ignora o UFW para
   portas publicadas: a proteção é a autenticação, não o firewall (ver riscos).
3. **Variáveis:** preencher as seis de cima em `backend/api-nodejs/.env` na VPS.
4. **Deploy:** só depois da sua aprovação (protocolo `/deploy`). Migrations: nenhuma.
5. **PC do evento:** reiniciar `ligar-ia-facial.bat` para pegar o agente novo, e configurar `VIDEO_REMOTO_INGEST` igual à VPS.

## Verificação depois do deploy

- `docker compose ps`: `video-remoto` Up; `video-remoto-config` Exited (0).
- Abrir uma câmera em tela grande de **fora** da rede do evento: deve aparecer "Ao vivo pela internet".
- `https://video.nzt.app.br/evXXX-camYYY/whep` sem token → 401 (nunca 200 sem token).
- `https://painel.nzt.app.br/api/video-remoto/auth` → **404**.
- Medir o atraso no celular fora da rede do evento e a banda de envio do evento.

## Riscos conhecidos (ler antes de usar com pessoas reais)

- 🔴 **Ingestão em RTSP sem criptografia** (TCP 8554). O vídeo atravessa a internet do evento sem TLS. A senha de
  publicação vale só para aquela câmera e é derivada do segredo, mas o **vídeo** fica exposto no trajeto.
  Correção recomendada: RTSPS (TLS) no MediaMTX, com certificado da VPS. Pendência.
- 🔴 **Porta de ingestão aberta na internet.** Qualquer um pode tentar publicar; só entra quem tem a senha derivada
  do segredo. O servidor de mídia não limita tentativas (o gateway limita só HTTP).
- 🟡 **Log do gateway:** o token da reprodução vai na URL. O log de acesso dessa rota está desligado; a Cloudflare
  pode registrar a URL (fora do nosso controle).
- 🟡 **Banda:** sem limite de bitrate no PC (cópia sem recodificar). Quem define o número de câmeras é a banda de envio.
- 🟡 **Sem TURN:** se o navegador não alcançar UDP/TCP 8189 da VPS (rede corporativa com bloqueio), não há vídeo.
- 🟡 **Overlay de IA** (caixas) não aparece no vídeo ao vivo pela internet.
- 🟢 Nada é gravado na VPS; o servidor só repassa.

## Testes feitos (30/11/2026)

- Agente: `npm test` em `backend/agent-local`: 42 passando (inclui publicação, limite, prazo, senha fora do log).
- API: `npx jest`: 812 passando, inclui `videoRemoto.test.js` (16 casos).
- Painel: `vite build` ok.
- MediaMTX 1.21.4 real (local): publicação com senha certa entra (H.264, 1280×720); senha errada e anônimo são
  recusados; WHEP sem token 401; com token válido a autorização passa; API de status com senha certa 200, errada 401.
- Navegador Chromium real (localhost): WHEP 201, vídeo tocando a 15 fps, buffer de recepção ~8 ms.
  **Isso não mede a internet real**: o atraso fora do evento precisa ser medido no próprio evento.
- Não testado: gateway nginx (sem Docker aqui), VPS, DNS, rede real do evento, celular fora da rede.

## Achados durante os testes (já corrigidos)

- MediaMTX **não substitui `${VAR}` no YAML** e não aplica `MTX_AUTHINTERNALUSERS` como lista. Por isso o modelo é
  renderizado por `gerar-config.js`, que falha se faltar variável.
- Com `authMethod: internal` o MediaMTX nunca chama a API de autorização. Usa-se `authMethod: http`.
- Usuário anônimo com permissões internas contornaria a API. A lista interna tem só `any`, sem permissões.
