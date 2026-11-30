#!/bin/sh
# Prepara o servidor de mídia (roda no serviço video-remoto-config, a cada deploy):
#   1. gera /config/mediamtx.yml a partir do modelo (falha se faltar variável no .env);
#   2. gera o certificado do RTSPS só se ainda não existir, ou se o IP da VPS mudou;
#   3. copia a parte PÚBLICA do certificado para /publico (a API lê e manda ao agente).
# A chave privada fica só em /config, que só o servidor de mídia monta.
set -eu

node /modelo/gerar-config.js /modelo/mediamtx.yml /config/mediamtx.yml

IP="${VIDEO_REMOTO_VPS_IP}"
precisa=0
if [ ! -s /config/server.crt ] || [ ! -s /config/server.key ] || [ "$(cat /config/server.ip 2>/dev/null || true)" != "$IP" ]; then
    precisa=1
fi

if [ "$precisa" = "1" ]; then
    command -v openssl > /dev/null 2>&1 || apk add --no-cache openssl > /dev/null
    openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3650 \
        -subj "/CN=nzt-video-remoto" -addext "subjectAltName=IP:${IP}" \
        -keyout /config/server.key -out /config/server.crt 2> /dev/null
    chmod 600 /config/server.key
    chmod 644 /config/server.crt
    printf '%s' "$IP" > /config/server.ip
    echo "Certificado do RTSPS gerado para ${IP} (válido por 10 anos)"
else
    echo "Certificado do RTSPS mantido"
fi

cp /config/server.crt /publico/server.crt
chmod 644 /publico/server.crt
