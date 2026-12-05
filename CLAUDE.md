# 🚀 PROTOCOLO PADRÃO DE DEPLOY — A2 Eventos

**Versão:** 2.0  
**Última Atualização:** 2026-04-23  
**Status:** Ativo em Produção

---

## 🛡️ GUARDIÃO DE INTEGRIDADE (OBRIGATÓRIO)

Antes de qualquer alteração, refatoração ou nova feature em código existente, siga o protocolo de **[GUARDIAN_SKILL.md](GUARDIAN_SKILL.md)** (raiz do projeto): primeiro o diagnóstico de fluxo e dependências, os alertas de risco e as opções A/B/C, e só depois de a usuária aprovar a abordagem escreva o código. Perguntas e leituras de código seguem normalmente.

---

## 🎯 SKILLS DISPONÍVEIS

Este projeto possui **skills customizadas** no Claude que podem ser invocadas via slash commands. Use quando precisar:

```
/deploy              ← Protocolo COMPLETO de deploy (este arquivo)
/quick-deploy        ← Referência RÁPIDA (1 página)
/system-map          ← Mapa do SISTEMA (onde está cada coisa)
/checklist           ← Checklist PASSO-A-PASSO (para imprimir)
/troubleshoot        ← Guia de TROUBLESHOOTING (problemas comuns)
```

**Como usar:**
1. Quando estiver trabalhando no Claude Code
2. Digite: `/deploy` ou `/quick-deploy` ou outro comando
3. Claude retornará automaticamente o protocolo correspondente

---

## 📋 ÍNDICE

1. [Arquitetura Geral](#arquitetura-geral)
2. [Checklist Pré-Deploy](#checklist-pré-deploy)
3. [Processo de Atualização](#processo-de-atualização)
4. [Build & Deploy Docker](#build--deploy-docker)
5. [Verificação Pós-Deploy](#verificação-pós-deploy)
6. [Variáveis de Ambiente](#variáveis-de-ambiente)
7. [Serviços Externos](#serviços-externos)
8. [Troubleshooting](#troubleshooting)

---

## 🏗️ ARQUITETURA GERAL

```
┌─────────────────────────────────────────────────────────────────┐
│                        INTERNET / USUARIOS                       │
└────────────────────────────┬────────────────────────────────────┘
                             │
                  ┌──────────▼──────────┐
                  │   CLOUDFLARE DNS   │
                  │ painel.nzt.app.br  │
                  └──────────┬──────────┘
                             │ (Proxy HTTP/HTTPS)
                  ┌──────────▼──────────┐
                  │  HOSTINGER / VPS   │
                  │  (IP: X.X.X.X)     │
                  └──────────┬──────────┘
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
        │         ┌──────────▼──────────┐         │
        │         │   NGINX Gateway     │         │
        │         │  (porta 80/443)     │         │
        │         │  /etc/nginx/        │         │
        │         └────────┬─────────────┘         │
        │                  │                       │
        │  ┌───────────────┼───────────────┐      │
        │  │               │               │      │
        │  ▼               ▼               ▼      │
        │ ┌──────┐    ┌──────┐       ┌──────┐    │
        │ │Backend│   │Fronte│       │Device│    │
        │ │3001   │   │3000  │       │Push  │    │
        │ └──┬───┘    └──┬───┘       └──┬───┘    │
        │    │          │               │        │
        │    └──────────┴───────────────┘        │
        │              │                         │
        └──────────────┼─────────────────────────┘
                       │
        ┌──────────────▼──────────────┐
        │  SUPABASE (PostgreSQL)      │
        │  + Auth + Storage           │
        │  https://supabase.io        │
        └─────────────────────────────┘
```

### **Componentes**

| Componente | Porta | Container | Acesso | Função |
|-----------|-------|-----------|--------|--------|
| **Nginx** | 80/443 | nginx | `painel.nzt.app.br` | Proxy reverso, SSL/TLS |
| **Backend API** | 3001 | a2-eventos-api | `localhost:3001` | Node.js/Express, Supabase |
| **Frontend Web** | 3000 | a2-eventos-web | `localhost:3000` | React, Material-UI |
| **Device Push** | 80 | (Backend) | `/api/intelbras/*` | Webhooks Intelbras/Hikvision |
| **Supabase** | 443 | (Cloud) | API Externa | PostgreSQL + Auth |

---

## ✅ CHECKLIST PRÉ-DEPLOY

**Execute em ordem, antes de fazer qualquer mudança:**

### **1. Verificar Ambiente Local**
```bash
# 1.1 - Verificar Docker
docker --version                    # Deve ser 20.10+
docker-compose --version            # Deve ser 1.29+

# 1.2 - Verificar Git
git status                          # Sem mudanças não-commitadas
git log --oneline -5                # Verificar commits recentes

# 1.3 - Verificar Node/npm (se compilar localmente)
node --version                      # v18+
npm --version                       # v8+
```

### **2. Verificar Supabase (Cloud)**
```bash
# 2.1 - Testar Conectividade
curl -s https://[project-id].supabase.co/rest/v1/system_settings \
  -H "apikey: YOUR_ANON_KEY" | jq '.data | length'
# Deve retornar um número (contagem de linhas)

# 2.2 - Verificar se as variáveis de ambiente estão corretas
echo $SUPABASE_URL
echo $SUPABASE_ANON_KEY
# Não deve estar vazio
```

### **3. Verificar Serviços Externos**
```bash
# 3.1 - Testar DNS (Cloudflare)
nslookup painel.nzt.app.br
# Deve resolver para o IP do Hostinger

# 3.2 - Testar HTTPS (Cloudflare)
curl -s -o /dev/null -w "%{http_code}" https://painel.nzt.app.br
# Deve retornar 200-404 (não 502/503)

# 3.3 - Testar acesso SSH Hostinger
ssh user@seu-ip-hostinger
# Deve conectar sem erros
```

### **4. Verificar Containers Atuais**
```bash
# 4.1 - Listar containers
docker ps -a

# 4.2 - Verificar se há containers parados
docker ps --filter "status=exited"

# 4.3 - Ver uso de espaço
docker system df
```

### **5. Backup do Estado Atual**
```bash
# 5.1 - Anotar versão atual
docker ps --format "{{.Names}}: {{.Image}}"

# 5.2 - Fazer backup do .env (se houver)
cp .env .env.backup.$(date +%Y%m%d_%H%M%S)

# 5.3 - Git log atual
git log --oneline -1 > deployment.log
```

---

## 🔄 PROCESSO DE ATUALIZAÇÃO

**Siga rigorosamente nesta ordem:**

### **Fase 1: Preparação (5 min)**

```bash
# 1. Confirmar que está na branch correta
git branch -v
# Deve estar em: * master ou main

# 2. Trazer últimas mudanças do remoto
git fetch origin

# 3. Ver o que vai ser deployado
git log --oneline origin/master..master
# Se vazio: já está atualizado
# Se há commits: eles vão subir

# 4. Verificar se há mudanças locais não-commitadas
git status
# Se houver, fazer commit ou stash:
git add .
git commit -m "Descrição da mudança"
```

### **Fase 2: Análise de Mudanças (3 min)**

```bash
# 1. Ver quais arquivos vão mudar
git diff --name-status origin/master..master

# 2. Se mudanças no docker-compose.yml ou .env.example:
git diff docker-compose.yml
git diff .env.example

# 3. Se mudanças no backend (api-nodejs):
git diff a2-eventos/backend/api-nodejs/src/

# 4. Se mudanças no frontend (web-admin):
git diff a2-eventos/frontend/web-admin/src/
```

### **Fase 3: Stop Seguro (2 min)**

```bash
# 1. Parar containers gracefully
docker-compose down

# 2. Esperar 5 segundos
sleep 5

# 3. Confirmar que pararam
docker ps
# Não deve listar nenhum container ativo

# 4. Limpar volumes dangling (opcional, cuidado!)
# docker volume prune -f  # ⚠️ SÓ SE TEM BACKUP DO DB
```

### **Fase 4: Atualizar Código (2 min)**

```bash
# 1. Puxar código do git
git pull origin master

# 2. Verificar se há dependências novas
# Backend
diff <(git show HEAD:a2-eventos/backend/api-nodejs/package.json) \
     a2-eventos/backend/api-nodejs/package.json

# Frontend
diff <(git show HEAD:a2-eventos/frontend/web-admin/package.json) \
     a2-eventos/frontend/web-admin/package.json
```

### **Fase 5: Preparar Variáveis (3 min)**

```bash
# 1. Verificar se .env.example mudou
git diff .env.example

# 2. Se mudou, atualizar .env com novos campos
# NÃO sobrescrever arquivo inteiro, apenas adicionar novos campos

# 3. Validar .env críticos:
grep "SUPABASE_URL" .env       # Não vazio
grep "SUPABASE_ANON_KEY" .env  # Não vazio
grep "API_URL" .env             # Deve conter seu domínio
grep "NODE_ENV" .env            # Deve ser "production"
```

---

## 🐳 BUILD & DEPLOY DOCKER

**Este é o coração do deploy. Execute exatamente assim:**

### **Passo 1: Limpeza Completa**

```bash
# 1. Parar tudo
docker-compose down

# 2. Remover imagens antigas (libera espaço)
docker image prune -af

# 3. Remover networks dangling
docker network prune -f

# 4. Verificar espaço livre
df -h
# Deve ter >5GB livres

# 5. Ver tamanho dos dados
du -sh .
du -sh a2-eventos/
```

### **Passo 2: Build Fresh**

```bash
# 1. Fazer build sem cache (garante versão nova)
docker-compose build --no-cache

# ⏳ ESPERE: 10-15 minutos
# Você verá:
#   Building a2-eventos-api...
#   Building a2-eventos-web...
#   Building nginx...
#
# Quando terminar, verá:
#   Successfully tagged a2-eventos-api:latest
#   Successfully tagged a2-eventos-web:latest

# 2. Verificar que as imagens foram criadas
docker images | grep a2-eventos
# Deve listar 3 imagens: api, web, nginx
```

### **Passo 3: Iniciar Serviços**

```bash
# 1. Subir em background
docker-compose up -d

# 2. Verificar status
docker-compose ps
# Status deve ser: "Up X seconds"

# 3. Esperar 15 segundos (tempo de inicialização)
sleep 15

# 4. Ver logs
docker-compose logs --tail=20
```

### **Passo 4: Verificar Saúde**

```bash
# 1. Backend respondendo
curl -s http://localhost:3001/health | jq .

# 2. Frontend respondendo
curl -s http://localhost:3000 | head -20

# 3. Nginx respondendo
curl -s http://localhost:80 | head -20

# 4. Ver logs detalhados
docker logs a2-eventos-api --tail=50
docker logs a2-eventos-web --tail=50
docker logs nginx --tail=50
```

---

## ✔️ VERIFICAÇÃO PÓS-DEPLOY

**Execute todos os testes nesta ordem:**

### **Nível 1: Containers & Conectividade**

```bash
# 1.1 - Todos containers rodando?
docker-compose ps
# Verificar: Status = Up, todos sem "Exit Code"

# 1.2 - Ports corretas?
netstat -tlnp | grep -E ':(80|443|3000|3001)'
# Deve listar 4 portas

# 1.3 - Networks conectadas?
docker network ls
docker network inspect a2-eventos_default
# Todos containers devem estar na rede
```

### **Nível 2: Serviços Internos**

```bash
# 2.1 - Backend Health
curl -s http://localhost:3001/health | jq .
# Esperado: { "status": "ok" }

# 2.2 - Frontend carregando
curl -s http://localhost:3000 | grep -q "DOCTYPE"
# Se retornar sucesso, frontend está ok

# 2.3 - Nginx como proxy
curl -s -I http://localhost/api/health
# Esperado: HTTP/1.1 200 OK
```

### **Nível 3: Conexões Externas**

```bash
# 3.1 - Supabase
curl -s https://[project-id].supabase.co/rest/v1/system_settings?limit=1 \
  -H "apikey: $SUPABASE_ANON_KEY" | jq '.data | length'
# Deve retornar um número

# 3.2 - DNS (Cloudflare)
nslookup painel.nzt.app.br
# Deve resolver

# 3.3 - HTTPS via Cloudflare
curl -s -I https://painel.nzt.app.br
# Esperado: HTTP/2 200 ou 301/302 (redirect)

# 3.4 - Latência
time curl -s https://painel.nzt.app.br/api/health | jq .
# Deve ser <2 segundos
```

### **Nível 4: Funcionalidades Críticas**

```bash
# 4.1 - Login (sem credenciais - deve retornar erro)
curl -s -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{}' | jq .
# Esperado: algum erro (não 500)

# 4.2 - Criar dispositivo (teste token)
curl -s -X POST http://localhost:3001/dispositivos/test-connection \
  -H "Content-Type: application/json" \
  -d '{"ip_address":"192.168.1.1","porta":80}' | jq .
# Esperado: { "success": false, "error": "..." }

# 4.3 - Supabase queries funcionando
curl -s http://localhost:3001/api/eventos \
  -H "Authorization: Bearer YOUR_TOKEN" | jq .
# Esperado: { "data": [...] } ou erro de auth (não 500)
```

### **Nível 5: Logs & Monitoramento**

```bash
# 5.1 - Ver últimas 100 linhas de cada container
echo "=== BACKEND ===" && docker logs a2-eventos-api --tail=100
echo "=== FRONTEND ===" && docker logs a2-eventos-web --tail=100
echo "=== NGINX ===" && docker logs nginx --tail=100

# 5.2 - Procurar por erros críticos
docker logs a2-eventos-api | grep -i "error\|failed\|critical"
docker logs a2-eventos-api | grep -i "connection refused"
docker logs a2-eventos-api | grep -i "timeout"

# 5.3 - Procurar por warnings
docker logs a2-eventos-api | grep -i "warn"

# 5.4 - Monitorar em tempo real
docker-compose logs -f --tail=20
# Pressione Ctrl+C para sair
```

### **Resultado Esperado**

```
✅ Todos containers em "Up" status
✅ curl http://localhost:3001/health = 200
✅ curl http://localhost:3000 = 200
✅ curl https://painel.nzt.app.br = 200/301
✅ curl Supabase API = 200
✅ Nenhum "error" nos logs
```

---

## 🔐 VARIÁVEIS DE AMBIENTE

**Arquivo:** `.env` (na raiz do projeto)

### **Obrigatórias - Supabase**

```bash
# Obtém em: https://supabase.io → Settings → API
SUPABASE_URL=https://[project-id].supabase.co
SUPABASE_ANON_KEY=eyJ...seu-token...

# Obtém em: https://supabase.io → Settings → Service Role Key
SUPABASE_SERVICE_ROLE_KEY=eyJ...service-role-token...
```

### **Obrigatórias - Domínio**

```bash
# Seu domínio (Cloudflare + Hostinger)
API_URL=https://painel.nzt.app.br
PUBLIC_API_HOST=painel.nzt.app.br
PUBLIC_API_PORT=443
SERVER_IP=painel.nzt.app.br
SERVER_PORT=443
```

### **Email - SMTP**

```bash
# Gmail (configure no painel depois)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_EMAIL=sistemaa2eventos@gmail.com
SMTP_USER=sistemaa2eventos@gmail.com
SMTP_PASS=<app-password-do-gmail>  # Gere em: myaccount.google.com → Security → App passwords
```

### **Node Environment**

```bash
NODE_ENV=production
PORT=3001
JWT_SECRET=sua-chave-secreta-aleatorios
LOG_LEVEL=info
```

### **Hardware/Intelbras**

```bash
INTELBRAS_DEFAULT_USER=admin
INTELBRAS_DEFAULT_PASS=<SENHA_DO_EQUIPAMENTO>
HARDWARE_CALLBACK_PORT=443
```

---

## 🌐 SERVIÇOS EXTERNOS

### **1. Supabase (Banco de Dados)**

**Status:**
```bash
curl -s https://status.supabase.io/api/v2/components.json | \
  jq '.components[] | select(.name | contains("API")) | {name, status}'
```

**Verificações:**
- ✅ URL: https://[seu-projeto].supabase.co
- ✅ Auth habilitada
- ✅ Política RLS ativa
- ✅ Backup automático configurado
- ✅ API rates não atingidas

**Contato:** support@supabase.io

---

### **2. Cloudflare (DNS + CDN + SSL)**

**Verificações:**
```bash
# Verificar DNS
dig painel.nzt.app.br +short
# Deve retornar IP do Hostinger

# Verificar certificado SSL
openssl s_client -connect painel.nzt.app.br:443 -servername painel.nzt.app.br < /dev/null
# Issuer deve ser: Cloudflare Inc
```

**Configuração Necessária:**
- ✅ DNS A record → IP Hostinger
- ✅ SSL/TLS Mode: Full (não Flexible)
- ✅ Auto Https Rewrite: ON
- ✅ Always HTTPS: ON
- ✅ Cache: Bypass API routes

**Dashboard:** https://dash.cloudflare.com/

---

### **3. Hostinger (VPS)**

**Acesso:**
```bash
ssh -i ~/.ssh/id_rsa user@seu-ip-hostinger
# ou
ssh user@seu-ip-hostinger
# Senha: verificar no painel Hostinger
```

**Verificações:**
```bash
# Espaço em disco
df -h

# Uso de memória
free -h

# Processos
ps aux | grep docker

# Portas abertas
sudo netstat -tlnp

# UFW Firewall
sudo ufw status
```

**Configuração Necessária:**
- ✅ UFW libera: 22 (SSH), 80 (HTTP), 443 (HTTPS)
- ✅ Docker instalado
- ✅ Docker-compose instalado
- ✅ Espaço em disco: >20GB

**Dashboard:** https://hpanel.hostinger.com/

---

## 🆘 TROUBLESHOOTING

### **Erro 1: "Unable to connect to Docker daemon"**

```bash
# Solução: Iniciar Docker daemon
sudo systemctl start docker
# ou
sudo /Applications/Docker.app/Contents/MacOS/Docker &  # Mac
```

### **Erro 2: "Port 80 already in use"**

```bash
# Verificar o que está usando a porta
sudo lsof -i :80

# Liberar (matar processo)
sudo kill -9 <PID>

# ou mudar porta no docker-compose.yml
ports:
  - "8080:80"  # em vez de 80:80
```

### **Erro 3: "Cannot connect to Supabase"**

```bash
# Verificar credenciais
echo $SUPABASE_URL
echo $SUPABASE_ANON_KEY

# Testar conectividade
curl -s $SUPABASE_URL/rest/v1/ping

# Se tiver erro 401: atualizar SUPABASE_ANON_KEY no painel
# Se tiver erro 503: Supabase pode estar em manutenção
```

### **Erro 4: "502 Bad Gateway" no Nginx**

```bash
# Ver logs do Nginx
docker logs nginx --tail=50

# Verificar se backend está rodando
docker logs a2-eventos-api --tail=20
curl http://localhost:3001/health

# Reiniciar stack
docker-compose restart
```

### **Erro 5: "Timeout: Terminal não respondeu"**

```bash
# Aumentar timeout em device.controller.js
# Veja: linha 320, aumentar de 15000ms para 25000ms

# Ou verificar conectividade com dispositivo
ping 192.168.1.17
telnet 192.168.1.17 80
```

### **Erro 6: "Supabase URL or Anon Key missing"**

```bash
# Verificar .env
cat .env | grep SUPABASE

# Se vazio, adicionar (copiar de Supabase Dashboard)
# Reconstruir containers para aplicar
docker-compose build --no-cache && docker-compose up -d
```

### **Erro 7: "CORS error no frontend"**

```bash
# Verificar se API_URL está correto no frontend
# Arquivo: a2-eventos/frontend/web-admin/src/services/api.js

# Ou verificar CORS no backend
# Arquivo: a2-eventos/backend/api-nodejs/src/app.js

# Depois rebuildar frontend
docker-compose build a2-eventos-web --no-cache
docker-compose up -d
```

---

## 📊 REFERÊNCIA RÁPIDA

### **Comandos Mais Usados**

```bash
# Iniciar
docker-compose up -d

# Parar
docker-compose down

# Ver logs (tempo real)
docker-compose logs -f

# Rebuildar
docker-compose build --no-cache

# Executar comando em container
docker-compose exec a2-eventos-api npm test

# Ver status
docker-compose ps

# Limpar sistema
docker system prune -af
```

### **URLs Importantes**

| Serviço | URL | Notas |
|---------|-----|-------|
| Frontend | https://painel.nzt.app.br | Via Cloudflare |
| Backend | https://painel.nzt.app.br/api | Via Nginx proxy |
| Supabase | https://[project].supabase.co | Cloud |
| Intelbras | http://192.168.1.17 | Rede local |

### **Contatos & Suporte**

| Serviço | Contato |
|---------|---------|
| Supabase | support@supabase.io |
| Cloudflare | support@cloudflare.com |
| Hostinger | https://hpanel.hostinger.com/support |
| Intelbras | https://suporte.intelbras.com.br |

---

## 📝 HISTORICO DE DEPLOYMENTS

**Registre cada deploy aqui:**

```
2026-12-05 - Deploy 060327d (portais e cadastro público seguem o visual escolhido pelo admin)
├─ Mudanças: produtor, empresa e cadastro rodam em domínio próprio e nunca liam visual_padrao (só o painel
│            guardava): visualDoAdmin.js + bootstrap.jsx perguntam /api/public/branding antes da 1ª tela
│            (2,5 s; sem resposta abre no padrão); troca do admin recarrega 1x nos primeiros segundos ou vale na
│            próxima abertura; gateway expõe só GET /api/public/branding em produtor e empresa; CSP da empresa
│            libera imagens de *.supabase.co (logo/capa do evento eram bloqueados); botão de tema do produtor
│            some com escolha do admin; cadastro: faixa com a cor do evento e "null vagas" corrigido
├─ Commits: 892adc1 (run 47543415187 falhou no teste tokensSincronizados: doAdmin só no produtor; nada publicado)
│           e 060327d (doAdmin nos 3 tokens)
├─ Status: ✅ OK (GitHub Actions run 47543613598); branding 200 nos 4 domínios (nzt-escuro), POST 403, outras
│          rotas da API seguem fechadas em produtor/empresa, bundles novos com a leitura do visual
├─ Testes: backend 895 ✅; gateway nginx -t ✅; builds dos 3 apps ✅; navegador com API simulada: 3 apps x
│          (claro, escuro, atual) corretos, troca posterior aplicada, offline abre em 0,5 s; celular real NÃO testado
└─ Rollback: tag antes-deploy-20261205-portais-visual (1deec9b)

2026-12-05 - Deploy d32cce2 (identidade visual do evento, logo/capa com editor, datas no celular, busca de participantes)
├─ Mudanças: cor_primaria, cor_secundaria e banner_url NÃO são colunas de eventos (salvar dava "schema cache"):
│            agora em eventos.config.identidade (identidadeEvento.js), API devolve no topo como antes; convite
│            individual, link da empresa e perfil do portal da empresa pediam essas colunas (quebrados) e passam a
│            ler identidade:config->identidade; POST /api/eventos/identidade/imagem (admin, bucket avatars);
│            painel: arrastar/soltar, clique, Ctrl+V ou link + editor (recorte, mover, zoom, girar, espelhar,
│            estender com fundo, brilho/contraste/saturação), original guardado; cores com código #RRGGBB;
│            datas das fases em grade (sobrepunham no celular); Participantes: busca mostrava lista vazia
├─ Migrations: nenhuma
├─ Status: ✅ OK (GitHub Actions run 47541759407); /eventos 200, /api/ready ok, upload sem login 401
├─ Testes: backend 895 ✅ (5 novos); lint e build do painel ✅; navegador com API simulada (390 px sem
│          sobreposição em 78 datas; soltar logo → editor → envio → salvar com identidade; busca "ana")
│          envio real ao bucket e cadastro público com capa NÃO testados
└─ Rollback: tag antes-deploy-20261205-evento-identidade (287cbfc)

2026-12-05 - Deploy 4dfe262 (editor de crachás e etiquetas: precisão em mm, encaixe e 8 modelos novos)
├─ Mudanças: arraste só após 4 px (clique não move); encaixe ao vivo em papel, centro, margem e outros elementos;
│            grade em mm; Shift trava eixo, Alt solta; redimensionar encaixa e mantém proporção; papel sem a borda de
│            1 px que deslocava o editor; editor desenha com etiquetaRender (igual à impressão); medidas em mm/pt com
│            vírgula; setas 0,1 mm (Shift 1 mm); margem de segurança (papel_config.margem_mm); desfazer/refazer,
│            copiar/colar/recortar, girar 90°, mais propriedades; 8 modelos em mm com miniatura; {ultimo_nome},
│            {iniciais}, {hora}; paleta de impressão fixa; layout salvo continua em px do editor
├─ Migrations: nenhuma
├─ Status: ✅ OK (GitHub Actions run 47539239744); /config/etiquetas 200, /api/ready 200, chunk ConfigEtiquetas
│          com os modelos novos e margem_mm
├─ Testes: frontend 14 ✅ (8 novos: precisao.test.mjs); backend 890 ✅; impressão de 6 layouts idêntica antes e
│          depois; navegador com API simulada (clique, encaixe, setas, desfazer, campo em mm, colar, salvar);
│          impressora real NÃO testada
└─ Rollback: tag antes-deploy-20261205-etiquetas-editor (5de9b9f)

2026-12-05 - Deploy 62595fd (crachá com fundo branco de novo; NZT claro legível; confirmações do painel)
├─ Mudanças: ab454be: código de barras e QR do crachá saíam com fundo PRETO desde 05311b4 (27/11, em produção):
│            `fill={cores.textoForte}` dentro de texto de SVG → cor inválida → preto; etiquetaRender.js e
│            modelosPreProntos.js voltam às cores fixas, prévia com papel branco. 62595fd: varredura de 47 rotas
│            x 3 visuais (PC e 375 px); textoSobre/doVisual em corLegada; fundos escuros fixos, texto preto em
│            botões, rosa/lilás, WhatsApp, planta, régua e definir senha legíveis no NZT claro; 7 window.confirm
│            e 2 window.prompt viram janela do painel; título 44 px no NZT; cartão do evento com números
│            inteiros; auditoria não cai sem paginação; mais contraste em 3 pontos do visual atual
├─ Migrations: nenhuma
├─ Status: ✅ OK (GitHub Actions run 47519741897); painel, empresa e produtor 200, /api/ready 200; chunk
│          etiquetaService publicado com os 2 fundos brancos e sem cor do tema no SVG
├─ Testes: backend 890 ✅ (4 novos: etiquetaCoresFixas); lint e build de painel e portais ✅; varredura de
│          novo: atual e NZT escuro sem achados, NZT claro só o "REC" sobre vídeo; impressora real NÃO testada
├─ Atenção: crachás com código de barras/QR impressos entre 27/11 e 05/12 podem não ler
└─ Rollback: tag antes-deploy-20261205-varredura (7cf229c)

2026-12-05 - Deploy c70f9a2 (Fases 1 e 2 do visual NZT; admin escolhe o visual do painel)
├─ Mudanças: 49 commits (fase-1-confianca + fase-2 blocos 1 a 4 + fim da Fase 2): visual NZT claro e escuro em
│            painel, portais, cadastro público e Central, aditivo; Configurações > Geral > "Visual do painel"
│            (atual / NZT escuro / NZT claro, vale para todos na próxima abertura; só a tela de login recarrega);
│            chave visual_padrao em system_settings.config, devolvida por /public/branding; botão de tema saiu
│            do menu do operador; ?direcao=/?tema= viram teste só da aba; Stack+Grid com useFlexGap (cartões
│            que passavam da borda, também no visual atual); cores fixas via corLegada
├─ Migrations: nenhuma (supabase/scripts/limpeza_dados_teste_20261201.sql só versionado, NÃO executado)
├─ Status: ✅ OK (GitHub Actions run 47512814226); painel, empresa e produtor 200, /api/ready 200,
│          /api/public/branding com visual_padrao null (todos no visual atual até o admin escolher),
│          PUT /api/settings 401 sem login, bundle novo no ar
├─ Testes: backend 886 ✅ (3 novos); lint e build de painel, portais e site público ✅; navegador com API
│          simulada; leitor, tablet e celular reais NÃO testados
├─ Agente: Central com visual novo só depois do ligar-ia-facial.bat no PC do evento
└─ Rollback: tag antes-deploy-20261205-visual-nzt (5371397)

2026-12-01 - Deploy 7d82489 (áreas: regra única por pulseira ou função)
├─ Mudanças: com pulseira, só as áreas do tipo de pulseira; sem pulseira, as da função (+ "todas as funções"),
│            pelo rosto; sem liberação avulsa por pessoa (aprovação não grava mais áreas); areasAcesso.service
│            usado por sync/reset/diagnóstico dos leitores, check-in por área, fiscalização, ficha e busca;
│            Configurações > Áreas ganha "Quem entra em cada área"; ficha mostra áreas previstas e origem;
│            corrigido filtro por coluna inexistente (áreas da pulseira nunca apareciam na ficha/fiscalização)
├─ Migrations: 20261201_areas_por_funcao.sql aplicada pela usuária antes do push (conferida: tabela, funções,
│              gatilhos, RLS)
├─ Status: ✅ OK (GitHub Actions run 46567350343); painel 200, /api/ready ok, rotas novas 401 sem login,
│          chunk ConfigAreas com a seção nova
├─ Testes: backend 866 ✅ (13 novos); lint e build do painel ✅; navegador e leitor real NÃO testados
└─ Rollback: tag antes-deploy-20261201-areas-funcao (628a88b)

2026-11-30 - Deploy dfc93d7 (menu sem botão "Operador", logo menor, indicadores do dashboard em uma linha)
├─ Mudanças: sai o botão que recolhia o cartão do operador (modo recolhido usava Avatar sem importar);
│            com o menu recolhido o operador fica no canto superior direito (chip abre o menu), no celular
│            só a foto; logo 104 px alinhada ao menu; FaixaIndicadores: 7 indicadores numa faixa única,
│            sempre em uma linha (rola na horizontal quando não cabe); títulos Empresas/Participantes curtos
├─ Status: ✅ OK (GitHub Actions run 46534785143); painel 200, /api/ready 200, chunk Dashboard com a faixa
├─ Testes: build e lint do painel ✅; navegador com API simulada em 11 larguras (360 a 2560, menu aberto e
│          recolhido): uma linha, números alinhados, nenhum título cortado; conferido pela usuária em produção
│          (30/11); celular/tablet reais NÃO testados
└─ Rollback: tag antes-deploy-20261130-menu-dashboard (5e6100d)

2026-11-30 - Deploy 9e1b062 (Manual do PC do evento no painel)
├─ Mudanças: /manual-pc-evento (Configurações > Equipamentos e botão "Manual do PC" em Agentes locais) com
│            agente/.env, tarefa automática (+ correção do limite de 72 h), entrada automática no Windows,
│            Reiniciar/Pausar/Retomar, Central por rede local e Tailscale, troca de rede, problemas e comandos;
│            ligar-ia-facial.ps1 instalar-tarefa garante as regras e confere no fim (0b43d2f, [skip ci])
├─ Status: ✅ OK (GitHub Actions run 46520976372); /manual-pc-evento 200, chunk com o conteúdo
└─ Rollback: tag antes-deploy-20261130-manual-pc (0b43d2f)

2026-11-30 - Deploy abb2f6d (reiniciar e pausar o PC do evento pelo painel)
├─ Mudanças: Agentes locais ganha Reiniciar (agente encerra motor e sai; vigia religa em até 15 s com o código
│            do disco; sem vigia, o agente liga um) e Pausar/Retomar (desliga câmeras, go2rtc, gravação,
│            publicação, motor e Central; leitores seguem; .pausado no PC sobrevive a reinício); selo EM PAUSA;
│            POST /api/agentes/:id/reiniciar e /:id/pausa (só admin, auditados); agente 3.5.0
├─ Status: ✅ OK (GitHub Actions run 46515997150); painel 200, /api/ready ok (API reiniciada)
├─ Testes: backend 853 ✅ (6 novos das rotas); agente 45 ✅; contagem de vigias testada neste PC (1);
│          Reiniciar conferido pela usuária (30/11): pedido 18:32:25, agente de volta 18:32:45; pausar/retomar
│          não aparecem nos logs (não confirmados por log)
└─ Rollback: tag antes-deploy-20261130-controle-pc (aec0b8b)

2026-11-30 - Deploy dd536d9 (botão "Central em tempo real" abre o endereço certo)
├─ Mudanças: o botão do Monitor tinha localhost fixo; agora GET /api/cameras/central-endereco pergunta ao agente
│            o modo e os endereços, e o painel abre localhost (no PC do evento), Tailscale ou IP da rede local;
│            em "só este PC" explica onde mudar; agente tira placas virtuais (WSL/Hyper-V) da lista
├─ Status: ✅ OK (GitHub Actions run 46512010886); API reiniciada (uptime 38 s), painel 200, chunk Monitor novo
├─ Testes: backend 847 ✅ (4 novos); escolha de endereço conferida com os endereços reais; agente 45 ✅;
│          conferido pela usuária no iPhone pelo Tailscale (30/11)
└─ Rollback: tag antes-deploy-20261130-botao-central (9c10eba)

2026-11-30 - 87f7200 (Central: redesenho para celular e tablet) [skip ci, só agente local]
├─ Mudanças: abas embaixo (Câmeras/Alertas/Menu), indicadores inteiros, controles em linhas, Giro sobreposto
│            (zoom à esquerda, setas à direita), celular deitado = tela inteira automática com controles que
│            somem em 4 s, tablet deitado com coluna de controles, cores NZT; monitor sem mudança
├─ Central pelo Tailscale (modo "tailscale" desde 30/11): http://pc-do-adorno:8766/central/ (100.70.235.77)
├─ Testes: navegador com API simulada (390x844, 844x390, 820x1180, 1180x820, 1440x900); agente 45 ✅;
│          iPhone/iPad reais NÃO testados
└─ Rollback: tag antes-20261130-central-redesenho (79ae906); PC do evento pega pelo ligar-ia-facial.bat

2026-11-30 - Deploy 9e9f1ff (Central para celular e tablet; tela cheia no painel)
├─ Mudanças: Central com 3 arranjos (monitor igual; compacto até 1200 px ou celular deitado; em pé com câmeras
│            empilhadas), câmera aberta com controles abaixo (em pé) ou em gaveta (deitado), menu e painel de
│            alertas no celular (antes sumiam), toque 44 px, áreas seguras, metas de web app (tela de início no
│            iPhone); barra do monitor menor quebra em 2 linhas; painel: botão de tela cheia na câmera expandida
│            no celular/tablet (iPad/Android janela inteira; iPhone vídeo nativo)
├─ Status: ✅ OK (GitHub Actions run 46499309616); painel 200, chunk Monitor com o código novo, /api/ready ok
│          (uma leitura "degraded" passageira do banco logo após o deploy, normal nas seguintes)
├─ Testes: Central em navegador com API simulada (390x844, 844x390, 820x1180, 1180x820, 1280, 1440, 1920);
│          agente 45 ✅; build do painel ✅; iPhone/iPad reais NÃO testados
├─ Agente: Central é lida do disco (neste PC já vale ao recarregar); PC de evento precisa do ligar-ia-facial.bat
└─ Rollback: tag antes-deploy-20261130-telas-moveis (2dc0ba2)

2026-11-30 - Deploy 89b7e24 (correções do vídeo: rede local e vídeo pela internet)
├─ Mudanças: webrtc_rede ia pelo canal de vídeo do agente (só aceita gravacao_ler) e era sempre recusado → canal
│            principal; middleware de forçar HTTPS redirecionava http://api:3001/api/video-remoto/auth e o MediaMTX
│            negava TODA publicação/leitura desde 07:28 (vídeo pela internet nunca funcionou após 7649f90) →
│            middleware/forcarHttps.js com o caminho interno isento
├─ Status: ✅ OK (GitHub Actions run 46490483798); auth interna 401 sem redirect, outras rotas internas 302,
│          /api/video-remoto/auth de fora 404, painel 200, /api/ready ok
├─ Testes: backend 843 ✅ (5 novos do forcarHttps)
├─ Achado: iPhone com Chrome precisa da permissão "Rede Local" para abrir a Central (Safari abre)
└─ Rollback: tag antes-deploy-20261130-video-correcoes (ff24c19)

2026-11-30 - Deploy 769676e (câmeras ao vivo pela rede local no celular / PWA)
├─ Mudanças: celular no Wi-Fi do evento caía no caminho da internet (visor local é 127.0.0.1; https não chama http da LAN);
│            oferta WebRTC vai pela API (POST /api/cameras/:id/webrtc-rede → comando webrtc_rede do agente 3.4.0) e o
│            vídeo vai direto pela rede; tela grande e miniaturas; selo "Ao vivo pela rede local"; fora da rede ou com
│            agente antigo volta ao WHEP/imagem (falha lembrada por 10 min)
├─ Status: ✅ OK (GitHub Actions run 46475337203: nginx, testes e deploy); painel 200, /api/ready 200, rota nova 401 sem login,
│          chunk CameraVideo em produção com o código novo
├─ Testes: backend 838 ✅ (7 novos); agente 45 ✅; go2rtc de teste anuncia o IP da LAN e conectou por ele; celular real NÃO testado
├─ Agente: o PC do evento precisa do ligar-ia-facial.bat (agente 3.4.0)
└─ Rollback: tag antes-deploy-20261130-video-rede (fa7e5df)

2026-11-30 - Deploy f54daae (watchlist: ficha completa do alvo nos alertas; fotos como arquivo)
├─ Mudanças: watchlistFicha.js monta a ficha pelo cadastro (câmera e leitor mandavam "Não informada"): onde foi visto
│            (dispositivo, IP, semelhança), cadastro (telefone, empresa/CNPJ, tipo), situação de hoje (dentro, entrada,
│            pulseira, pendente, áreas), watchlist (quem cadastrou e quando); Telegram: álbum cena + foto do cadastro
│            enviado como arquivo (sem link público do bucket snapshots) + ficha em 2ª mensagem; e-mail com as mesmas
│            seções e fotos dentro da mensagem; WhatsApp com a ficha em texto
├─ Status: ✅ OK (GitHub Actions run 46376986816: nginx, testes e deploy); painel 200, /api/ready ok, /api/watchlist 401 sem login
├─ Testes: backend 831 ✅ (15 novos); envio real ao Telegram/e-mail/WhatsApp NÃO testado (só simulado)
├─ Pendente: bucket snapshots ainda público (o painel do admin master usa o link); WHATSAPP_API_URL/KEY na VPS não conferidos
└─ Rollback: tag antes-deploy-20261130-watchlist-ficha (866b619)

2026-11-30 - Deploy 7649f90 (vídeo pela internet: ingestão criptografada SRT + RTSPS, credencial por sessão)
├─ Mudanças: PC do evento publica por SRT (8890/udp, AES-256, latência fixa); se a rede bloquear UDP, cai para
│            RTSPS (8322/tcp) conferindo o certificado do servidor; RTSP sem criptografia desligado (8554 fechada);
│            credencial de publicação nova a cada pedido (2 min) e sem segundo publicador no mesmo caminho;
│            agente com parada limpa, memória de falha do SRT (10 min) e máscara de streamid/passphrase;
│            compose publica 8189/udp (antes a mídia WebRTC só saía por TCP); preparar.sh gera config e certificado
├─ Segredos: VIDEO_REMOTO_SRT_SENHA criado no GitHub e gravado no .env pelo deploy
├─ Firewall (Hostinger nzt-firewall): + 8890/udp, + 8322/tcp, − 8554/tcp
├─ Status: ✅ OK (GitHub Actions run 46373778229); de fora: RTSPS com o certificado nzt-video-remoto (IP da VPS),
│          SRT recusa passphrase errada, 8554 sem resposta, WHEP sem token 401, auth interna 404, /api/ready 200
├─ Testes: agente 45 ✅; backend 816 ✅; integração local com MediaMTX, API, agente e ffmpeg reais (SRT, queda para
│          RTSPS com UDP bloqueado, certificado falso recusado) e Chromium; conferido pela usuária fora da rede (30/11)
├─ Agente: o PC do evento precisa do ligar-ia-facial.bat (agente antigo não entende o pedido novo)
├─ Pendente: medir atraso e banda de envio em evento real; ver no log se o transporte foi srt ou rtsps
└─ Rollback: tag antes-deploy-20261130-video-srt (c35fa85)

2026-11-30 - Deploys 85821c6, b742bfe, d80a67a (vídeo ao vivo pela internet, primeira versão)
├─ Mudanças: MediaMTX 1.21.4 na VPS (video-remoto + video-remoto-config); video.nzt.app.br (só WHEP) no gateway;
│            /api/video-remoto/auth bloqueado no painel; câmera em tela grande fora do PC do evento toca por WebRTC;
│            agente publica o sub-stream sob demanda (limite 16); workflow grava VIDEO_REMOTO_* no .env a partir dos
│            segredos do GitHub; deploy.sh sobe o servidor de mídia (o quick só subia SERVICOS_APP: dava 502)
├─ Infra: DNS video.nzt.app.br (Cloudflare, proxied); firewall + 8554/tcp, + 8189/tcp e udp; 5 segredos no GitHub
├─ Junto: 960e9e2 (empresas: editar e excluir como primeiras ações), aprovado pela usuária
├─ Status: ✅ OK (GitHub Actions run 46369888105, depois de b742bfe corrigir a regex do nginx que barrou o run anterior)
├─ Documentação: docs/video-remoto.md
└─ Rollback: tag antes-deploy-20261130-video-remoto (3b9c5e7)

2026-11-30 - Deploy c35fa85 (Central: tela de bloqueio não aparece mais ao abrir)
├─ Mudanças: central.css ganha .bloqueio-inatividade[hidden] { display: none; } (o display:flex vencia o hidden;
│            a tela "Central Bloqueada" abria com "Operador ativo: --" e o PIN não a fechava)
├─ Status: ✅ OK (GitHub Actions run 46372548432: testes, nginx e deploy); painel 200, /api/ready ok
├─ Agente: Central é lida do disco; o PC do evento precisa do código novo (ligar-ia-facial.bat) e recarregar a página
├─ Testes: conferido pela usuária na Central (30/11): tela de bloqueio não aparece mais ao abrir
└─ Rollback: tag antes-deploy-20261130-central-bloqueio (76af782)

2026-11-26 - Deploy 4a63c8f (uma linha de Cache-Control nas páginas dos front-ends)
├─ Mudanças: "expires -1" saiu do nginx do painel, do portal do produtor e do portal da empresa (gerava um
│            segundo "Cache-Control: no-cache" ao lado do no-store); comportamento de cache igual (no-store)
├─ Status: ✅ OK (GitHub Actions run 45926181556); painel, config.js, produtor, empresa e domínio raiz 200 com
│          um único Cache-Control; /api/ready ok
└─ Rollback: tag antes-deploy-20261127-cache-header (ba813ce)

2026-11-26 - Deploy 8fd2d6a (imagens em Node 24)
├─ Mudanças: API, site público (Next.js 16) e build do painel e dos portais em node:24-alpine (Node 20 sem suporte
│            desde 30/04/2026); produção passa a usar a mesma versão dos testes do CI
├─ Status: ✅ OK (GitHub Actions run 45917421314); imagens reconstruídas sobre node:24-alpine; containers healthy;
│          painel, produtor, empresa e cadastro 200; /api/ready ok (database ok, redis ok)
└─ Rollback: tag antes-deploy-20261127-node24 (9ecb721)

2026-11-26 - Deploy 9ecb721 (CI valida o nginx antes do deploy; cabeçalhos HSTS e X-XSS-Protection)
├─ Mudanças: job "Validar configurações do nginx" (nginx -t no gateway com a imagem real e nos 3 front-ends);
│            o deploy só roda se testes E validação passarem; actions/checkout e setup-node v5; npm ci com cache;
│            HSTS sem "preload"; X-XSS-Protection "0" (OWASP)
├─ Status: ✅ OK (GitHub Actions run 45917279680); 4 configurações validadas no log; painel, produtor, empresa 200
├─ Observação: o HSTS que chega ao navegador é o da Cloudflare (max-age=31536000), não o do gateway
└─ Rollback: tag antes-deploy-20261127-ci-nginx (6ae93aa)

2026-11-26 - Deploy 81e44ef (segredo próprio do portal da empresa; cabeçalhos do domínio empresa no gateway)
├─ Mudanças: PORTAL_EMPRESA_SEGREDO (GitHub Secret, gravado no .env da VPS pelo deploy se ainda não existir);
│            portal não usa mais JWT_SECRET nem SUPABASE_JWT_SECRET; segredo ausente ou curto (<32) derruba só o portal;
│            gateway: empresa.nzt.app.br com CSP própria (sem a CSP do painel), frame-ancestors none, noindex,
│            Cache-Control no-store na API do portal; cabeçalhos duplicados removidos do nginx do portal
├─ Efeito: sessões do portal e chaves de acesso já geradas deixam de valer; gerar chave nova no painel para cada empresa
├─ Status: ✅ OK (GitHub Actions run 45914553842); empresa.nzt.app.br 200 com cada cabeçalho uma vez;
│          /api/portal-empresa/perfil 401 sem login; painel /api/ready 200
├─ Testes: backend 794 ✅ (2 testes do portal ajustados ao segredo novo + 1 novo: sem segredo não há fallback)
├─ Não verificado: presença do segredo no .env da VPS (sem acesso SSH aqui); o primeiro login ou a geração de chave confirma
└─ Rollback: tag antes-deploy-20261127-portal-seguranca (6ae15f2)

2026-11-26 - Deploy f0d4364 (senha padrão de equipamento fora dos scripts e docs; guardião de integridade)
├─ Mudanças: scripts de teste e arquivos de diagnóstico leem INTELBRAS_DEFAULT_PASS do ambiente (sem senha literal);
│            documentação usa <SENHA_DO_EQUIPAMENTO>; .playwright-mcp/ no .gitignore; GUARDIAN_SKILL.md e
│            DESIGN_SKILL.md versionados; CLAUDE.md aponta para o guardião. Sem mudança de código de produção
│            (commits 8f1b2f8 e f0d4364)
├─ Status: ✅ OK (GitHub Actions run 45910156901: testes e deploy na VPS); /api/ready 200, /eventos 200, empresa.nzt.app.br 200
├─ Testes: backend 793 ✅ (local, antes do push)
├─ Pendência: trocar a senha dos equipamentos que ainda usam o padrão de fábrica (ação da usuária); a senha antiga
│            continua no histórico do git
└─ Rollback: tag antes-deploy-20261126-seguranca (c04f4bd)

2026-11-26 - Deploy 1efebf6 (portal da empresa, planilha de participantes, pendências de documentos)
├─ Mudanças: portal da empresa (empresa.nzt.app.br: login e-mail + chave, participantes, documentos, solicitações
│            aprovadas no painel); planilha por evento (modelo, importar/exportar por empresa); documentos
│            obrigatórios por função e para empresas; autorizado só com documentação validada; reset expira liberações
├─ Migrations: 20261126_portal_empresa.sql (aplicada pela usuária antes do push)
├─ Status: ✅ OK (GitHub Actions run 45907799278); painel.nzt.app.br/api/ready 200; rotas novas 401 sem login
├─ DNS: empresa.nzt.app.br criado na Cloudflare (26/11) e resolvendo; https://empresa.nzt.app.br responde 200
├─ Testes: backend 793 ✅; build do painel, portal da empresa e site público ✅; navegador testado só em localhost
└─ Rollback: tag antes-deploy-20261126-portal-empresa (977a22b)


2026-11-25 - Deploy 977a22b (perf Supabase: menos egress e polling ocioso)
├─ Mudanças: health/eventMiddleware deixam de ler eventos.config (504 KB) a cada minuto; plantas baixas em base64
│            saem para bucket público de CDN; backoff adaptativo na fila de sync dos leitores e no loop de câmera IA;
│            pula atualização redundante de ping e checagem leve de capacidade; índices de FK, RLS (initplan e
│            isolamento por tenant), revoga RPC pública nas funções de trigger
├─ Migrations: 20261125b_otimizacao_supabase_leve.sql (aplicada pela usuária)
├─ Status: ✅ OK (GitHub Actions run 45744765290); /api/ready 200
├─ Testes: não registrados no commit
└─ Rollback: commit f68e636 (sem tag)
```

### Situação em 2026-11-26 (revisão do guardião: repositório, GitHub, DNS e migrations)

- **Código:** produção em 1efebf6 (run 45907799278 ✅). Local e origin em `master`, sem diferença. Árvore limpa após os commits deste dia.
- **Migrations:** 20261123_empresa_pessoa_varios_eventos, 20261125b_otimizacao_supabase_leve e 20261126_portal_empresa
  confirmadas como aplicadas pela usuária (26/11). Não há mais migration pendente registrada.
- **DNS:** empresa.nzt.app.br resolve (Cloudflare) e responde 200. painel.nzt.app.br/api/ready 200.
- **Segurança:** a senha padrão de equipamento saiu de todos os arquivos versionados (scripts e documentação passam a
  ler `INTELBRAS_DEFAULT_PASS` do ambiente). Ainda faltam: trocar a senha nos equipamentos que usam o padrão de fábrica,
  e a senha permanece no histórico antigo do git.
- **Pendências de teste com pessoa real (herdadas de 17/11):** quiosque bloqueado, câmera com IA vinculada à estação,
  3 testes de pulseira.
- **Telas grandes (1efebf6):** PermissoesAcesso.jsx, ConfigGeral.jsx, Empresas.jsx foram testadas pela usuária antes do deploy desta data.

```
2026-11-25 - Deploy 098cae8 (registro de encerramento vira pasta .zip: empresas, pessoas, veículos, documentos, relatórios)
├─ Mudanças: GET /api/eventos/:id/registro-encerramento devolve .zip (CSV por assunto + evento.json + LEIA-ME.txt);
│            acessos, pulseiras e Central saíram do registro; utils/zipSimples.js (zip sem dependência)
├─ Status: ✅ OK (GitHub Actions run 45744119288); /eventos 200, /api/ready ok, rota nova 401 sem login
├─ Testes: backend 750 ✅ (13 do registro); zip validado com Python zipfile; lint e build do painel ✅;
│          download no navegador e evento real NÃO testados
└─ Rollback: tag antes-deploy-20261125-registro-zip (6d9caa0)


2026-11-25 - Deploy 81fdceb (baixar registro do evento antes de excluir)
├─ Mudanças: GET /api/eventos/:id/registro-encerramento (só admin, leitura); diálogo ExcluirEventoDialog: baixa
│            JSON (evento, empresas, pessoas, vínculos, acessos, pulseiras, pendências, auditoria da Central);
│            "Excluir definitivamente" só libera após o download; sem segredos (face, foto, QR, tokens)
├─ Status: ✅ OK (GitHub Actions run 45718131121); /eventos 200, /api/ready ok, rota nova 401 sem login
├─ Testes: backend 744 ✅ (7 novos); lint e build do painel ✅; download real no navegador NÃO testado
├─ Limite: a trava é só no painel; DELETE /api/eventos/:id segue aceito direto pela API
└─ Rollback: tag antes-deploy-20261125-registro-encerramento (8f92376)


2026-11-25 - Deploy b921f8b (criar operador da Central: campo errado em vermelho em vez de botão apagado)
├─ Mudanças: AbaOperadoresCentral: botão sempre clicável, motivo no campo (login com @/acento/espaço, senha < 8);
│            login tira acento e troca espaço por ponto; sem preenchimento automático do navegador
├─ Status: ✅ OK (GitHub Actions run 45715842615); /monitor 200, /api/ready ok
└─ Rollback: tag antes-deploy-20261125-operador-form (caa23bb)


2026-11-25 - Deploy 0ebf90b (Central: login por operador e registro de atividades; controle assumir/liberar; som)
├─ Mudanças: Central local (localhost:8766/central) troca a chave por login/senha de operador (chave só vale com
│            o evento sem operadores); controle assumir/liberar (giro e fala só com o controle, solta após 10 min);
│            ouvir com volume e medidor; Monitor > "Operadores da Central" (só admin): cadastro e registro com CSV;
│            /api/central-operadores; agente guarda hashes (login sem internet) e fila de registros no disco;
│            painel só visualiza (giro saiu do Monitor); f958b3b ([skip ci]) foi junto
├─ Migrations: 20261125_central_operadores.sql aplicada pela usuária antes do push
├─ Status: ✅ OK (GitHub Actions run 45713760321); /monitor 200, /api/ready ok, /api/central-operadores 401 sem login
├─ Testes: backend 737 ✅ (6 novos); agente 30 ✅; lint e build do painel ✅; NÃO testado com a API real no navegador
├─ Agente: PC do evento precisa rodar ligar-ia-facial.bat; fala na Mercusys (Tapo) ainda recusada (401)
└─ Rollback: tag antes-deploy-20261125-central-operadores (3e71fec)


2026-11-24 - Deploy 702f7b9 (credenciamento: caixa da pulseira vazia; leitura automática para com a ficha aberta)
├─ Mudanças: ModalCredenciamento começa com a caixa da pulseira vazia (não copia o número do cadastro);
│            useCheckin ignora credenciamento_abrir enquanto a ficha está aberta (não reabre nem apaga a digitação)
├─ Status: ✅ OK (GitHub Actions run 45496739042); /checkin 200
├─ Testes: navegador com API simulada (caixa vazia); leitor real e evento do socket NÃO testados
└─ Rollback: tag antes-deploy-20261124-credenciamento-pulseira (6291119)


2026-11-24 - Deploy deb3bd8 (cartão do registro usa a situação de hoje)
├─ Mudanças: GET /checkin/situacao/:pessoa_id (mesma regra da fiscalização); PessoaCardDialog (Check-in, Check-out,
│            janela de registros, dashboard) mostra credencial, presença, pulseira em uso hoje e pulseira de outro
│            dia não devolvida; sem pulseira nem status do cadastro antigo
├─ Status: ✅ OK (GitHub Actions run 45494417351); /checkin 200; /api/checkin/situacao sem login 401
├─ Testes: backend 731 ✅; navegador com API simulada (cartão do registro)
└─ Rollback: tag antes-deploy-20261124-cartao-registro (5a067a1)


2026-11-24 - Deploy f2d012c (ficha do participante na fiscalização usa a situação de hoje)
├─ Mudanças: FiscalizacaoPessoaModal sem busca no cadastro (não misturava pulseira/check-in de outro dia);
│            mostra credencial, presença de hoje (com forma e operador), pulseira em uso, pulseira de outro dia
│            não devolvida (manda ao credenciamento se ainda dentro), movimentos e áreas; telefone no payload
├─ Status: ✅ OK (GitHub Actions run 45493050432); /fiscalizacao 200
├─ Testes: backend 730 ✅; navegador com API simulada (pessoa ainda dentro com pulseira de outro dia; pendente)
└─ Rollback: tag antes-deploy-20261124-ficha-fiscal (e53a8dc)


2026-11-24 - Deploy a09e5de (fiscalização: credencial, presença de hoje, pulseira de outro dia)
├─ Mudanças: libera só credenciado, dentro do evento (último movimento de hoje é entrada, com ou sem pulseira)
│            e pulseira em uso hoje; pulseira de outro dia não devolvida aparece com data e forma do check-in
│            e, se ainda dentro, manda ao credenciamento (status pulseira_dia_anterior); pulseira devolvida,
│            perdida ou com saída real fica oculta; forma do registro (facial, manual com operador, pulseira);
│            movimentos de hoje; áreas; tela cheia funcional; fiscalizacaoSituacao.service.js
├─ Commits: b64030f (primeira versão) e a09e5de; 473e30e (produção v1.3.0) foi junto no push
├─ Status: ✅ OK (GitHub Actions run 45488044703); /checkin 200, /fiscalizacao 200
├─ Testes: backend 730 ✅; navegador com API simulada (pulseira de outro dia ainda dentro; entrada manual sem pulseira)
└─ Rollback: tag antes-deploy-20261124-fiscalizacao (89b09b3)


2026-11-24 - Deploy ab4fd8b (busca por qualquer dado; número inteiro no campo; câmera só ícone)
├─ Mudanças: searchPessoas busca nome, nome do crachá, CPF (com ou sem pontuação), e-mail, telefone, documento,
│            passaporte, função, tipo, pulseira e empresa (nome/CNPJ traz todos da empresa); sem acento;
│            várias palavras = todas precisam bater; ordem alfabética (limite 200); vínculos com buscarTodos;
│            UniversalPulseiraInput: câmera vira ícone dentro da caixa, chip do lote sobe para a linha do título;
│            Check-in "Buscar pessoa", Check-out "Buscar pessoa ou bipar a pulseira"; lista com contagem e função
├─ Status: ✅ OK (GitHub Actions run 45481702290); /checkin 200, /api/pessoas/search 401 sem login
├─ Testes: backend 719 ✅ (7 novos); navegador com API simulada (CPF de 11 dígitos inteiro no campo)
└─ Rollback: tag antes-deploy-20261124-busca-qualquer-dado (97eecdf)

2026-11-24 - Deploy a8eaa40 (check-out direto pela pulseira)
├─ Mudanças: Checkout.jsx: pulseira da própria pessoa bipada ou lida pela câmera registra a saída na hora (sem
│            ficha); número digitado abre ConferenciaSaidaDialog com codigoInicial e Enter registra; CPF, QR do
│            crachá e nome abrem a ficha vazia; abrirConferenciaPorCodigo(codigo, { abrir }); ajuda atualizada
├─ Status: ✅ OK (GitHub Actions run 45455245873); /checkout 200
├─ Testes: navegador com API simulada (bipe direto, digitado + Enter, CPF, código inexistente); sem leitor real
└─ Rollback: tag antes-deploy-20261124-checkout-direto (fa52d27)

2026-11-24 - Deploy 0db0dec (tela verde/vermelha de resultado na frente da ficha)
├─ Mudanças: FeedbackOverlay de Checkin.jsx e Checkout.jsx em tela inteira (position fixed, zIndex.modal + 2,
│            pointerEvents none); antes ficava atrás do Dialog da ficha
├─ Status: ✅ OK (GitHub Actions run 45452845978); painel 200
└─ Rollback: tag antes-deploy-20261124-overlay-resultado (21ca1fe)

2026-11-24 - Deploy 21ca1fe (pendência de pulseira: só entrada com pulseira; motivo grava)
├─ Mudanças: buscarStatusPulseira usa a última entrada COM pulseira; qualquer saída real resolve (a automática
│            do fechamento de turno não), devolvida/perdida em pulseira_vinculos também; hoje em fuso local;
│            dataCheckin em ISO UTC; POST /pulseiras/pendencia com mensagens claras e motivo obrigatório
├─ Status: ✅ OK (GitHub Actions run 45450994925); /api/ready ok, /api/pulseiras/status 401 sem login
├─ Testes: backend 712 ✅ (6 novos)
└─ Rollback: tag antes-deploy-20261124-pendencia-pulseira (3dcfe5c)

2026-11-24 - Deploy 3dcfe5c (Pilar 3 corrigido: documentação pendente barra a entrada; liberar hoje na ficha)
├─ Mudanças: checagem única (recusarSeDocumentacaoPendente) em credenciar-pulseira, pulseira/checkin,
│            leitor-rapido, checkin/manual e checkin/qrcode; só barra com documentos exigidos para a função
│            (regras_ativas) e sem liberação do dia (documento_liberacoes) nem do turno (liberacao_manual_ate);
│            saída nunca barrada; operador de check-in libera hoje com motivo na ficha; data em fuso local
│            (getHojeLocal); rotina noturna que apagava liberações removida (histórico mantido)
├─ Migrations: 20261124_documento_liberacoes.sql e 20261124b_documento_liberacoes_data.sql aplicadas pela usuária
├─ Status: ✅ OK (GitHub Actions run 45448109626); /api/ready ok, rotas /api/audit/pessoas/* 401 sem login
├─ Testes: backend 706 ✅ (5 novos); lint e build do painel ✅; NÃO testado no navegador com pessoa real
└─ Rollback: tag antes-deploy-20261124-pilar3-correcao (e43ebff)
   Antes (mesmo dia): a36b03f Pilar 3 original (pendente entrava pelo credenciamento; data em UTC) e
   e43ebff layout Etapa | Lote | pulseira em linha inteira (run 45442259862, rollback antes-deploy-20261124-layout-pulseira)

2026-11-24 - Deploy e82cd60 (Pilar 1: QR do participante abre a ficha no check-in)
├─ Mudanças: GET /checkin/qrcode/validar/:pessoa_id; Checkin.jsx reconhece "pessoa-{uuid}" e abre a ficha
├─ Status: ✅ OK (GitHub Actions); /api/ready ok
└─ Rollback: tag antes-deploy-20261124-pilar1-qrcode (b6d25f1)

2026-11-24 - Deploy 3b7a0de (Pilar 2: pulseira com pendência de dias anteriores + motivo)
├─ Mudanças: tabela pulseiras_pendencia (pessoa_id, evento_id, numero, data_checkin, motivo);
│            função buscarStatusPulseira {emUso, pendencia}; endpoints GET/POST pulseiras/status;
│            layout ModalCredenciamento: Fase | Lote | Número (sem sobreposição);
│            renderização condicional: pulseira TODAY vs pendência anterior + TextField motivo
├─ Migrations: 20261124_pulseiras_pendencia.sql aplicada (com RLS por perfis)
├─ Status: ✅ OK (GitHub Actions run 45432308823); painel 200, /api/ready 200 (database ok, redis ok)
├─ Testes: backend 701 ✅
└─ Rollback: tag antes-deploy-20261124-pulseira-pendencia (3b7a0de)

2026-11-24 - Deploy da4e092 (pulseira por lote, tipo de área, vigilância com CPF)
├─ Mudanças: pulseiraLote.js (outraPessoaNoLote, loteAtivoDaPulseira); bloqueioPorTipoArea para checkin/checkout;
│            type_pulseira_id como chave de lote; 8 testes novos (lote, áreas, watchlist, permissões);
│            checkAnyPermission() para testes multi-sessão; monitor/watchlist seguros por evento;
│            conteudoAjuda.js, useMonitor.js, Monitor.jsx atualizados; ia-servidor/package-lock.json
├─ Migrations: 20261119f_area_geral_livre.sql aplicada (tabela areas_tipo, 3 tipos padrão)
├─ Status: ✅ OK (GitHub Actions run 45425295015); painel 200, /api/ready 200, /api/checkin/stats/realtime 401 sem token
├─ Testes: backend 701 ✅ ; frontend build ✅ (Vite)
└─ Rollback: tag antes-deploy-20261124-pulseira-areas (da4e092)

2026-11-23 - Deploy f957895 (revisão de segurança, empresa/pessoa em vários eventos, relatórios, dependências)
├─ Mudanças: empresas limitadas ao evento (getById/update/delete/convite); admin não altera Admin Master;
│            /auth/users sem evento só vê o próprio perfil; LPR e Hikvision exigem token do dispositivo
│            (HIKVISION_PERMITIR_IP=true reativa por IP); sessão do operador usa o usuário logado; link público
│            mascara CPF/e-mail; fechar turno manual exige evento (antes fechava TODOS) + POST /eventos/:id/reset-manual;
│            /excel/import/pessoas, relatório diário (Cron) e seletor de áreas corrigidos; alias /api/pulseira removido;
│            /access/stats/realtime exige um módulo (dashboard/monitor/checkin/checkout/fiscalização);
│            buscarTodos com páginas em paralelo (150 mil registros: ~16-20 s → ~4-5 s); pagamento por CPF com a
│            pessoa em 2 eventos; express 4.22.3, uuid 11, mssql 12, react-router 7.18 (0 vulnerabilidades de produção)
├─ Migrations: 20261119g_tipo_area.sql (aplicada); 20261123_empresa_pessoa_varios_eventos.sql PENDENTE (usuária aplica)
├─ Status: ✅ OK (GitHub Actions run 45133849825); painel 200, /api/ready 200, rotas novas 401 sem login,
│          LPR sem token 401, Hikvision sem token 401, /api/pulseira 404
├─ Testes: backend 701 (estado do commit isolado: 566); navegador: login e redirecionamentos do React Router 7
└─ Rollback: tag antes-deploy-20261123-seguranca (f2f2b5d)
   Antes (mesmo dia): fd00f2c/f2f2b5d tipo de área + ficha no reconhecimento facial (rollback antes-deploy-20261123-tipo-area)

2026-11-19 - Deploy 09a7565 (Módulo de Produção v1.1 — tag producao-v1.1.0 + diagnóstico de voz na Central)
├─ Mudanças: ficha visual de materiais (até 6 fotos, assinatura visual HSV/bordas, cor, formato, composição e
│            palavras-chave IA); regras automáticas de ação no vídeo (contar entrada/saída, monitorar presença,
│            alertar divergência e saída indevida); rastreador real em vídeo gravado/câmera ao vivo com captura de
│            quadro-chave; PATCH /api/producao/materiais/:id e GET /api/producao/materiais/catalogo-visao
├─ Status: ✅ OK (GitHub Actions run 44635985641); /producao 200, /api/ready 200, /api/producao/materiais/catalogo-visao 401
├─ Versão: tag producao-v1.1.0 (09a7565)
└─ Rollback: tag antes-deploy-20261119-producao-v1.1 (181ce18)

2026-11-19 - Deploy d2a14f8 (Módulo de Produção v1 — tag producao-v1.0.0)
├─ Mudanças: módulo /producao (áreas, tarefas, plantas PDF/SVG/PNG com camadas e fases Montagem/Evento/Desmontagem,
│            Gantt, materiais, presença e relatórios PDF); portal isolado /portal-produtor (scrypt/JWT, sem conta NZT)
│            e modo celular PWA offline; + controle de reentrada por etapa e etiquetas no mesmo commit
├─ Migrations: 20261119b_modulo_producao.sql (23 tabelas, aplicada no Supabase)
├─ Status: ✅ OK (GitHub Actions run 44621979276); /producao e /portal-produtor 200, /api/ready 200, API /api/producao/* ativa
├─ Versão: tag producao-v1.0.0 (d2a14f8)
└─ Rollback: tag antes-deploy-20261119-producao-v1 (5a598dd)

2026-11-19 - Deploy 181ce18 (áudio da câmera na Central: faixas juntas no mesmo fluxo; botão Falar)
├─ Mudanças: central/central.js: vídeo e áudio num único MediaStream (antes uma faixa substituía a outra);
│            aviso "Sem som da câmera"; botão Falar (microfone do PC, sendrecv) com confirmação de alto-falante
├─ Agente: sem mudança de versão (a Central é lida do disco a cada pedido: basta recarregar a página)
├─ Status: ✅ OK (GitHub Actions run 44633085595); painel 200, API 401
├─ Testes: navegador com servidor simulado (botões e reconexão com áudio); som e alto-falante com câmera real NÃO testados
└─ Rollback: tag antes-deploy-20261119-audio (ed09115)

2026-11-19 - Deploy ed09115 (desligar o motor de IA pelo painel; tarefa NZT-IA-Facial sem administrador)
├─ Mudanças: scripts/ligar-ia-facial.ps1: tarefa com RunLevel Limited (antes Highest: motor elevado não era encerrável);
│            parar-motor confere e sai com código 2 se não encerrar; agent.js registra o erro
├─ Ação do usuário: 1x, como administrador, `ligar-ia-facial.bat instalar-tarefa`; depois reiniciar o PC
├─ Status: ✅ OK (GitHub Actions run 44630143285); painel 200
└─ Rollback: tag antes-deploy-20261119-motor-desligar (4b35545)

2026-11-19 - Deploy 4b35545 (giro e som na Central de Monitoramento; avisos do retransmissor)
├─ Mudanças: Central (agent-local/central): tela grande com setas/zoom/posições (POST /central/api/camera/:id/ptz)
│            e botão "Ouvir" (áudio via WebRTC; go2rtc converte o áudio do principal para Opus);
│            vigilância envia ptz {ip, porta} por câmera; video.js avisa "porta 1984 em uso por outro programa";
│            ligar-ia-facial.ps1 avisa go2rtc/agente estranho ou sem permissão de leitura
├─ Agente: 3.3.0 — PC do evento roda ligar-ia-facial.bat (sem "como administrador")
├─ Status: ✅ OK (GitHub Actions run 44628572846); painel 200, API 401
├─ Testes: agente 19 (3 novos); backend 632 (suíte completa verde); Central testada no navegador com servidor simulado
│          (setas, posições, áudio pede faixa de áudio). Som com câmera real NÃO testado.
└─ Rollback: tag antes-deploy-20261119-central-ptz (5a598dd)

2026-11-19 - Deploy 5a598dd (giro ONVIF, visão noturna)
├─ Mudanças: câmera com giro (cameras_ip.ptz_ativo/ptz_porta, porta ONVIF 2020); PainelGiro na tela grande do Monitor
│            (setas que seguem enquanto apertadas, zoom, velocidade, posições salvas); POST /api/cameras/:id/ptz;
│            GET /api/cameras/:id/ptz/presets; Diagnosticar confere o giro; selo "Visão noturna" (useVisaoNoturna.js)
├─ Migrations: 20261119e_cameras_ptz.sql aplicada pela usuária em 19/11 (antes do teste com a MC210, firmware 1.4.5)
├─ Agente: 3.2.0 (comando http aceita POST) — PC do evento precisa de ligar-ia-facial.bat
├─ Status: ✅ OK (GitHub Actions run 44619992829); painel 200, rotas novas 401 sem login
├─ Testes: 11 novos (onvif/ptz, sem câmera real); lint e build ok; setas testadas no navegador com API simulada
│          5 suítes de pulseira/permissão falham desde antes: dependem de checkAnyPermission em auth.js (trabalho sem commit)
└─ Rollback: tag antes-deploy-20261119-ptz (ccb4190)
   Pendente: Fase 3 (seguir pessoa automaticamente) e forçar dia/noite — aguardam teste com a MC210 real.

2026-11-19 - Deploy ccb4190 (manual de equipamentos dentro do painel)
├─ Mudanças: página /manual-equipamentos (índice, busca, imprimir), botão "Manual" em Dispositivos e Câmeras;
│            manual agora em frontend/web-admin/src/conteudo/MANUAL_EQUIPAMENTOS.md (docs/ só aponta para lá)
├─ Status: ✅ OK (GitHub Actions run 44605166946); /manual-equipamentos 200, página no bundle
└─ Rollback: tag antes-deploy-20261119-manual (803d31d)

2026-11-19 - Deploy 803d31d (chave da Central pelo painel)
├─ Mudanças: Agentes locais > Central: "Mostrar chave" e "Gerar nova chave" (derruba as entradas abertas);
│            POST /api/agentes/:id/central/chave (só admin, auditado, sem cache)
├─ Status: ✅ OK (GitHub Actions run 44602075902); painel 200, rota nova 401 sem login
└─ Rollback: tag antes-deploy-20261119-central-chave (3d7637c)

2026-11-19 - Deploy 3d7637c (Central: quem abre escolhido no painel)
├─ Mudanças: Agentes locais > botão "Central": só este PC / rede local / Tailscale, aplicado sem reiniciar,
│            gravado no PC (backend/agent-local/.central-acesso.json); .env antigo vale sem escolha no painel;
│            GET/PUT /api/agentes/:id/central (troca só admin, auditada)
├─ Agente: precisa de ligar-ia-facial.bat no PC do evento (agente antigo: botão desativado)
├─ Status: ✅ OK (GitHub Actions run 44589766281); painel 200, rota nova 401 sem login
├─ Testes: agente 15 (2 novos, troca real de servidor); backend 339; tela com API simulada
└─ Rollback: tag antes-deploy-20261119-central-acesso (de2b8df)

2026-11-19 - Deploy de2b8df (Diagnosticar câmera + Testar rede do evento)
├─ Mudanças: "Diagnosticar" da câmera (cameraDiagnostico.service.js: cadastro, PC do evento, retransmissor,
│            ping/porta, imagem, miniatura, IA, gravação) em Configurações > Câmeras e Gerenciar câmeras;
│            cartão "Testar rede do evento" em Dispositivos (POST /api/agentes/rede-testar, ping + até 10 portas)
├─ Agente: 3.1.0 com comando rede_testar — PC do evento precisa rodar ligar-ia-facial.bat; agente antigo
│          responde "versão antiga" no teste de rede (o resto do diagnóstico funciona)
├─ Status: ✅ OK (GitHub Actions run 44587748062); painel 200, rotas novas 401 sem login
├─ Testes: 339 do backend (11 novos); telas testadas no navegador com API simulada; sem câmera real
└─ Rollback: tag antes-deploy-20261119-diag-camera (43bf6ed)

2026-11-19 - Deploy 903c5f8 (empresa bloqueada nos leitores, endereço dos leitores no painel, esvaziar leitor)
├─ Mudanças: empresa com ativo=false suspende os funcionários nos leitores (gatilho na fila); cartão
│            "Endereço do servidor para os leitores" por evento + padrão (Config online em branco usa o salvo);
│            botão "Esvaziar leitor" (admin, fim do evento) — leitor esvaziado não recebe ninguém até um Sync
├─ Migrations: 20261119d_fila_sync_empresa.sql PENDENTE (usuária aplica; precisa da 20261119_fila_sync_leitores)
├─ Status: ✅ OK (GitHub Actions run 44553264913); painel 200, /api/pessoas 401, rota nova 401 sem login
├─ Testes: 325 do backend; tela testada no navegador com API simulada; NÃO testado com leitor real
└─ Rollback: tag antes-deploy-20261119-empresa-leitores (6511e4d)

2026-11-19 - Deploys do dia anterior a 903c5f8 (mesma sessão): 77aa7b6 Central de Monitoramento local,
│            c687206 IA no sub-stream, deb557a fila no banco para os leitores (20261119_fila_sync_leitores.sql),
│            0774798 bloqueado fica suspenso no leitor + docs/MANUAL_EQUIPAMENTOS.md,
│            6511e4d Diagnosticar leitor + modelos de câmera (20261119b_modelos_camera.sql). Migrations aplicadas.
└─ Rollback: tags antes-deploy-20261118-central, antes-deploy-20261119-fase1, -fila-leitores, -suspensao, -modelos

2026-11-12 - Deploy 5e6b336 (3 modos de IA do evento: local, híbrido e central remota)
├─ Mudanças: SeletorArquiteturaIa.jsx (cards com cenário, vantagens, requisitos e passos) na barra de câmeras do
│            evento; ia_onde aceita 'direto_servidor'; voltar para 'local' libera o evento no servidor central
├─ Migrations: 20261112_arquitetura_ia_tres_modos.sql (aplicada; conferido em 17/11)
├─ Status: ✅ OK (GitHub Actions run 43147230217)
├─ Atenção: 'direto_servidor' passou a funcionar em f25ee11 (17/11)
├─ Rollback: tag antes-deploy-20261111j (d5edb1f)
└─ Próximo: implementar o modo central remota de verdade ou esconder o card até lá

2026-11-12 - Deploy d5edb1f (tarefa agendada do motor de IA no Windows)
├─ Mudanças: ligar-ia-facial.ps1 com Register-ScheduledTask compatível e reserva via schtasks
├─ Status: ✅ OK (GitHub Actions run 43130199920); só script do PC do evento, nada muda na VPS
└─ Rollback: commit anterior 26732c8

2026-11-12 - Deploy 26732c8 (idiomas, SMTP e segredos só para admin_master)
├─ Mudanças: I18nextProvider na raiz, ConfigIdiomas com cards e troca automática de idioma (26732c8); teste de
│            SMTP aceita senha vazia e usa a gravada (a553e1d); senhas e tokens das configurações visíveis e
│            editáveis só pelo admin_master (c78234f)
├─ Status: ✅ OK (GitHub Actions run 43111691512)
└─ Rollback: tag antes-deploy-20261111i (c78234f) ou commit 19b5e23

2026-11-12 - Deploy 19b5e23 (configurações: segredos não voltam ao navegador)
├─ Mudanças: settings.controller não devolve segredos; telas de Câmeras, Comunicação, Cron e Webhooks salvam só o
│            campo alterado, pedem confirmação e mostram o erro
├─ Status: ✅ OK (GitHub Actions run 43109551454)
└─ Rollback: commit anterior 6ef973d

2026-11-12 - Deploy 6ef973d (idiomas + corrigir pulseira no check-in)
├─ Mudanças: motor de idiomas ligado (pt-BR, en, es, de) em dashboard, menu, operador e login (6ef973d);
│            AcoesPulseiraCheckin.jsx na tela de check-in: trocar número, desfazer lançamento errado, marcar
│            devolvida ou perdida (5db36d7)
├─ Status: ✅ OK (GitHub Actions run 43108453962)
└─ Rollback: tag antes-deploy-20261111h (94820d1)

2026-11-12 - Deploy 94820d1 (fiscalização: horário do check-in sem 3 h de diferença)
├─ Mudanças: Fiscalizacao.jsx lê o horário do check-in como UTC
├─ Status: ✅ OK (GitHub Actions run 43103212211)
└─ Rollback: commit anterior 053315f

2026-11-12 - Deploy 053315f (pulseiras: desfazer lançamento errado; empresa da época nos relatórios)
├─ Mudanças: RPC anular_ultimo_lancamento_pulseira (restaura a pulseira anterior com a mesma hora de entrada ou
│            desfaz perdida/devolvida); pulseira anulada não bloqueia o número; histórico de troca de empresa
│            (pessoa_empresa_historico) usado em acessos, vínculos e relatórios (ponto, resumo, fechamento, logs,
│            estatísticas); troca de lote tira as áreas exclusivas do lote antigo; credenciamento mostra erro ao gravar
├─ Migrations: 20261112c_pulseira_correcao_empresa.sql (aplicada pela usuária antes)
├─ Status: ✅ OK (run manual 43098168407, 15 min; o run de push 43096686493 ficou preso em "queued")
├─ Testes: turnosEmpresa.test.js novo
└─ Rollback: commit anterior 5aae9a1 (b71d30d)

2026-11-12 - Deploy b71d30d (editor de crachás: seleção por área, grupos, escala em bloco, arte como camada e grade visível)
├─ Mudanças: seleção por área arrastando o mouse (marquee), alças e botões de escala em bloco (-10%/+10%),
│            agrupamento com Ctrl+G/Ctrl+Shift+G e Z-Index contíguo, exclusão em lote com Delete, arte do
│            evento como camada com Z-Index real (trazer para frente, enviar para trás), filtro na impressão
│            física e modal de credenciamento para "Só referência", grade visível com 4 cores/intensidade,
│            e layout do editor reorganizado em 3 janelas padrão NZT
├─ Status: ✅ OK (GitHub Actions run 43091066819); /health 200, banco conectado, painel 200
├─ Testes: 6 testes unitários em camadas.test.mjs passaram; Jest do backend 15 suítes / 58 testes OK
├─ Rollback: tag antes-deploy-20261111-etiquetas-editor-v2 (1234b64)
└─ Próximo: testar fluxo completo com arte de cliente real e crachás pré-impressos no credenciamento

2026-11-12 - Deploy 8941cf5 (modo de tela: normal, tela cheia, quiosque bloqueado)
├─ Mudanças: Usuários > "Modo de tela"; quiosque bloqueado restringe à página escolhida e exige senha de
│            administrador ou supervisor para sair (POST /api/auth/quiosque/desbloquear, sem criar sessão);
│            o botão de sair do check-in respeita o bloqueio; Admin Master nunca fica restrito
├─ Status: ✅ OK (GitHub Actions run 43088982000); /health 200, banco conectado, painel 200, rota 400 sem dados
├─ Teste: NÃO verificado com operador real nesta sessão (fluxo de bloqueio e desbloqueio com senha)
├─ Rollback: tag antes-deploy-20261112f (f7394b7)
└─ Próximo: testar um operador em quiosque; depois, quiosque com bloqueio em Monitor e Câmeras já cobertos (página)

2026-11-12 - Deploy f7394b7 (página inicial escolhida por quem administra)
├─ Mudanças: Usuários > "Página inicial ao entrar" (vazio = primeira página permitida); a escolha só vale
│            se o usuário ainda tem acesso à página; sem migration
├─ Status: ✅ OK (GitHub Actions run 43087119496); /health 200, banco conectado, painel 200
├─ Rollback: tag antes-deploy-20261112e (c009bb4)
└─ Próximo: etapa 3 (quiosque com bloqueio em Check-in, Check-out, Monitor e Câmeras)

2026-11-12 - Deploy 40cdccd (acesso: operador só opera os eventos da lista; dashboard opcional)
├─ Mudanças: operador só troca entre eventos da sua lista (supervisor global mantém todos; admin inalterado);
│            dashboard deixa de ser obrigatório (padrão desligado para operador novo); página "/" sem
│            dashboard leva à primeira página permitida
├─ Migrations: 20261112b_operadores_eventos_permitidos.sql (aplicada pela usuária antes do deploy)
├─ Status: ✅ OK (GitHub Actions run 43084748734); /health 200, banco conectado, rota protegida 401
├─ Testes: 58 testes do backend passam (6 novos de permissão de evento)
├─ Rollback: tag antes-deploy-20261112d (2b853b7)
└─ Próximo: etapa 2 (página inicial escolhida por quem administra) e etapa 3 (quiosque com bloqueio)

2026-11-12 - Deploy 2b853b7 (motor de IA sob demanda + servidor de IA central)
├─ Mudanças: motor do PC do evento liga só com câmera em IA ou leitor com confirmação da IA
│            (interruptor do painel continua mandando); servidor de IA central em backend/ia-servidor
│            (ligar-servidor-ia.bat); escolha "Onde roda o reconhecimento" por evento
├─ Migrations: 20261112_servidores_ia.sql (aplicada pela usuária antes)
├─ Status: ✅ OK (GitHub Actions run 43057206758); /health 200, banco conectado
├─ Rollback: tag antes-deploy-20261112b (b7617ed)
└─ Próximo: PC do evento precisa do ligar-ia-facial.bat para pegar o agente novo; teste com câmera real

2026-11-11 - Deploy b43ba55 (pulseiras: janelas de uso, fase e devolução; crachás)
├─ Mudanças: lote de pulseira só vale na fase/data/horário do momento (novo loteSelecao.js; janela que vira
│            a noite); fora disso check-in e credenciamento respondem 403; "Marcar como Devolvida" no
│            credenciamento corrigido (rota /pulseiras/encerrar); lote com fase/horário sem a migration
│            responde 409 (sem gravar em silêncio); notas_auditoria saiu do link público da empresa;
│            ingresso de mídia do rate limiter com assinatura conferida; duplicidade sem maybeSingle;
│            editor visual de crachás (ConfigEtiquetas)
│            (o commit já estava no origin quando foi feita a revisão; a mensagem não descreve tudo)
├─ Migrations: 20261111_pulseiras_fase_data.sql (aplicada pela usuária depois do deploy, antes do teste)
├─ Status: ✅ OK (GitHub Actions run 43032376325, "Deploy Automático")
├─ Teste: NÃO verificado nesta sessão. painel.nzt.app.br/health devolve a página do painel e /api/health dá 404;
│          conferir "database connected" e as rotas de pulseira nos logs do container a2-eventos-api
├─ Rollback: tag antes-deploy-20261111g (1e1db48)
└─ Próximo: rodar os 3 testes de pulseira (janela, devolução, lotes sobrepostos) antes do evento

2026-11-11 - Deploy 8d56b76 (estação por câmera com IA, sem leitor)
├─ Mudanças: janela da estação (check-in/check-out) escolhe leitor (opcional) e/ou câmeras com IA;
│            sessoes_operador.camera_ids; câmera reconhece → conferência/saída na estação;
│            estação ativa filtrada pelo evento em foco (estação antiga de outro evento quebrava o vínculo)
│            (a parte principal saiu junto no commit c69702c da outra sessão, pulseiras)
├─ Migrations: 20261111c_sessao_cameras.sql (aplicada pela usuária antes)
├─ Status: ✅ OK (GitHub Actions run 43027395448)
├─ Teste: /health 200 (uptime 31 s), sessao/ativa 401 sem login; sem teste com câmera real
├─ Rollback: tag antes-deploy-20261111f (419a75a); antes de c69702c: antes-deploy-20261111e (1bb3314)
└─ Próximo: vincular Webcam PC Local na Baia 01 e testar com pessoa cadastrada

2026-11-11 - Deploy 3f75232 (câmeras com IA vinculadas à estação de check-in/check-out)
├─ Mudanças: câmera com IA reconhecida avisa as estações vinculadas (config.cameras_vinculadas
│            do dispositivo) pelo mesmo evento credenciamento_abrir do leitor; repete no máx. 1x/20 s
├─ Status: ✅ OK (GitHub Actions run 43021383533; "Deploy para VPS" não confirmado pelo log)
├─ Teste: /health 200 (uptime 42 s, banco conectado), rotas novas 401 sem login; sem teste com câmera real
├─ Rollback: tag antes-deploy-20261111c (7a83205)
└─ Próximo: testar com câmera IA + estação vinculada antes de usar em portaria

2026-11-11 - Deploy 29fd7f1 (webcam pelo retransmissor)
├─ Mudanças: webcam USB / OBS local fechado via go2rtc (H.264, teto ~0,9 Mbit/s); go2rtc chama
│            ffmpeg pelo PATH (caminho com espaço quebrava foto/reserva); fecha filhos ao parar
├─ Status: ✅ OK (GitHub Actions run 42978325639)
├─ Teste: /health 200 (uptime 42 s), rotas novas 401 sem login; webcam testada no PC local
├─ Rollback: tag antes-deploy-20261111b (bb678ec)
└─ Próximo: rodar ligar-ia-facial.bat no PC do evento para o agente pegar a versão nova

2026-11-11 - Deploy be7de3a (câmeras sob demanda)
├─ Mudanças: vídeo das câmeras via go2rtc no agente (sem motor de IA), IA por câmera
│            (só monitorar / ao assistir / 24 h), chave do motor por evento, gravação local
│            no PC do evento, leitor + confirmação 1:1 da IA, leitor como câmera; motor só em
│            127.0.0.1 com chave interna, biometria via API (sem service role no PC), ingresso
│            de vídeo de 2 min no lugar do token na URL
├─ Migrations: 20261111_cameras_modos_gravacao.sql PENDENTE (usuária aplica no Supabase;
│              código funciona sem ela; cria índice em pessoas → fora do horário de evento)
├─ Status: ✅ OK (GitHub Actions run 42974560986; 1ª tentativa SSH timeout, rerun ok)
├─ Teste: /health 200 (database connected), rotas novas 401 sem login, painel 200
├─ Rollback: tag antes-deploy-20261111 (d23719e)
└─ Próximo: aplicar migration; no PC do evento rodar ligar-ia-facial.bat (baixa go2rtc/ffmpeg
            com SHA-256 e reinicia motor e agente na versão nova)

2026-10-30 - Deploy 23ff24f (relatórios, etapas 1–5)
├─ Mudanças: Excel das abas, aba Ponto, diárias/fechamento por regra de remuneração,
│            histórico de pulseiras, Dashboard "operação de hoje" (fluxo, lotação, alertas)
├─ Migrations: regras de remuneração + 20261030_historico_pulseiras.sql (aplicadas antes)
├─ Status: ✅ OK (GitHub Actions run 41083746108, deploy.sh quick)
├─ Tempo: ~2min
├─ Teste: 6 containers healthy, rotas novas 401 sem login, dados reais lidos no container
├─ Rollback: tag antes-deploy-20261030 (859c57f) + imagens :859c57f na VPS
└─ Próximo: cadastrar regras de remuneração; conferir 2 leitores offline

2026-04-23 - Deploy #42
├─ Mudanças: Timeout dispositivo 5s→15s, debug logging
├─ Status: ✅ OK
├─ Tempo: 20min
├─ Teste: Intelbras online mode funcionando
└─ Próximo: Registrar face no terminal

2026-04-22 - Deploy #41
├─ Mudanças: Fix SMTP verify endpoint
├─ Status: ✅ OK
├─ Tempo: 15min
└─ Teste: SMTP Gmail testando com sucesso
```

---

**Última verificação:** 2026-12-05  
**Próxima revisão:** Quando adicionar novos serviços externos
