# Manual do PC do evento — instalar, ligar sozinho e controlar pelo painel

O **PC do evento** é o computador que fica no local, na mesma rede das câmeras e dos leitores. Nele rodam três programas:

- **Agente local:** liga o PC ao painel na nuvem. É por ele que o painel conversa com as câmeras, os leitores e a IA.
- **Motor de IA:** reconhece os rostos nas câmeras.
- **Retransmissor de vídeo:** leva o vídeo das câmeras à Central e ao painel.

Um quarto programa, o **vigia**, fica de olho nos três e religa o que cair (confere a cada 15 segundos). Tudo é ligado pelo arquivo `ligar-ia-facial.bat`, na pasta do sistema (ex.: `C:\Projetos\Projeto_A2_Eventos`).

> Regra de ouro: o painel só alcança o PC enquanto o **agente** estiver ligado. Por isso o PC precisa ligar tudo sozinho (seção 3). Com o PC desligado, nenhum botão do painel consegue religá-lo.

---

## 1. Antes de começar

- [ ] Windows 10 ou 11, ligado na **tomada** e no **cabo de rede** do evento (Wi-Fi só se não houver cabo).
- [ ] Pasta do sistema copiada para o PC (ex.: `C:\Projetos\Projeto_A2_Eventos`).
- [ ] Node.js instalado (o agente precisa dele).
- [ ] Usuário do Windows com senha de administrador em mãos (só para a instalação da seção 3).
- [ ] Acesso ao painel com perfil **administrador**.

---

## 2. Primeira vez: ligar o PC ao painel

### 2.1 Criar o agente no painel
1. No painel: **Configurações > Leitores e dispositivos > Agentes locais > Novo agente**.
2. Dê um nome que identifique o PC (ex.: "PC da portaria principal").
3. O painel mostra o conteúdo do arquivo `.env` **uma única vez**. Copie.
4. No PC do evento, crie o arquivo `backend\agent-local\.env` (dentro da pasta do sistema) e cole o conteúdo. Ele tem `VPS_URL`, `AGENT_TOKEN` e `AGENT_NAME`.

> O token é a senha do PC. Não envie por grupo aberto. Se vazar: desative o agente no painel (lixeira) e crie outro.

### 2.2 Ligar pela primeira vez
1. Dê dois cliques em `ligar-ia-facial.bat`.
2. Na primeira vez ele baixa o retransmissor de vídeo e o ffmpeg (cerca de 110 MB, conferidos pela assinatura). Espere terminar.
3. A janela mostra **[3/3] Agente local: LIGADO**.
4. No painel, em **Agentes locais**, o PC aparece como **CONECTADO**, com a versão do agente.

Para só conferir se o PC atende aos requisitos, sem ligar nada: `ligar-ia-facial.bat verificar`.

---

## 3. Deixar o PC ligando tudo sozinho

Faça uma vez em cada PC. Depois disso, ao ligar o computador, tudo sobe sozinho e o painel passa a controlar.

### 3.1 Tarefa automática do Windows
1. Menu Iniciar > digite **PowerShell** > botão direito > **Executar como administrador**.
2. Entre na pasta do sistema: `cd C:\Projetos\Projeto_A2_Eventos` (troque pelo caminho deste PC).
3. Instale a tarefa: `.\ligar-ia-facial.bat instalar-tarefa`
4. No fim, a janela mostra como a tarefa ficou. O certo é: **sem administrador: sim**, **sem limite de tempo: sim** e **se cair, tenta de novo: a cada PT1M**.
5. Para conferir depois: `schtasks /query /tn NZT-IA-Facial` deve mostrar **Pronto** ou **Em execução**.

Se aparecer **NÃO** em "sem limite de tempo" ou em "tenta de novo", corrija a tarefa no mesmo PowerShell de administrador, um comando por vez:
1. `$t = Get-ScheduledTask -TaskName NZT-IA-Facial`
2. `$t.Settings.ExecutionTimeLimit = 'PT0S'`
3. `$t.Settings.RestartCount = 999`
4. `$t.Settings.RestartInterval = 'PT1M'`
5. `$t | Set-ScheduledTask`

> Por que importa: sem isso, o Windows encerra o vigia depois de **72 horas** (no 3º dia de evento) e o PC para de se religar sozinho.

### 3.2 Entrar no Windows sem digitar senha
A tarefa sobe quando alguém **entra no Windows**. Se o PC ligar e ficar na tela de senha, nada sobe.
1. Tecle `Win + R`, digite `netplwiz` e Enter.
2. Desmarque **"Os usuários devem digitar um nome de usuário e uma senha para usar este computador"** e clique em OK.
3. Digite a senha do usuário duas vezes.
4. No Windows 11, se essa opção não aparecer: **Configurações > Contas > Opções de entrada** > desligue **"Para maior segurança, permitir apenas a entrada do Windows Hello..."** e repita.

> Faça isso só no PC dedicado ao evento: ele passa a entrar sem senha.

### 3.3 Energia
- **Configurações > Sistema > Energia**: na tomada, **nunca** suspender e **nunca** desligar a tela.
- Pause as atualizações automáticas do Windows nos dias do evento.
- Opcional, na BIOS do PC: **Restore on AC Power Loss > Power On** (religa sozinho depois de queda de luz).

### 3.4 Teste final
Reinicie o PC e não toque em nada. Em até 2 minutos, o painel deve mostrar o PC como **CONECTADO** em Agentes locais.

---

## 4. No dia a dia: controlar o PC pelo painel

Em **Configurações > Leitores e dispositivos > Agentes locais**, cada PC conectado tem estes botões (só administrador; cada uso fica registrado com nome e horário):

| Botão | O que faz | Quanto tempo |
|---|---|---|
| **Reiniciar** | Reinicia o agente e o motor de IA, já com a versão que estiver na pasta do PC. É o mesmo que rodar `ligar-ia-facial.bat`. | Volta em até 30 s |
| **Pausar** | Desliga câmeras, vídeo, gravação, IA e Central. **Os leitores continuam funcionando** e o PC continua ligado ao painel. A pausa continua mesmo se o PC reiniciar. | Na hora |
| **Retomar** | Liga de novo tudo o que a pausa desligou, como o evento estava configurado. | Alguns segundos |
| **Central** | Escolhe quem pode abrir a Central de Monitoramento: só este PC, a rede local do evento ou o Tailscale. | Na hora |

O selo ao lado do nome mostra **CONECTADO**, **EM PAUSA** ou **DESCONECTADO**.

Quando usar:
- **Atualizou a pasta do sistema no PC** (versão nova): Reiniciar.
- **Câmeras ou IA travadas**: Reiniciar.
- **Fim do dia ou intervalo longo**, sem precisar de câmeras: Pausar. No dia seguinte, Retomar.
- **PC aparece DESCONECTADO**: o painel não alcança o PC (seção 7).

---

## 5. Abrir a Central de outro aparelho (celular, tablet, outro computador)

No painel: **Monitor > Câmeras > Central em tempo real**. O botão abre o endereço certo para o aparelho:
- no próprio PC do evento: o endereço do próprio PC;
- de outro aparelho: o endereço da **rede local** ou do **Tailscale**, conforme o botão **Central** em Agentes locais.

Se o modo for **"Só este PC"**, o botão avisa que é preciso trocar o modo para abrir de outro aparelho.

### 5.1 Rede local
- Funciona só com o aparelho no **mesmo Wi-Fi ou cabo** do PC.
- O endereço muda quando muda a rede (ex.: `http://192.168.1.129:8766/central/`).
- No **iPhone com Chrome**: ative **Ajustes > Privacidade e Segurança > Rede Local > Chrome**. Sem isso, o Chrome não abre endereços da rede local. O Safari não precisa.

### 5.2 Tailscale (recomendado: funciona em qualquer rede)
O Tailscale cria uma rede particular entre os aparelhos da mesma conta. O PC ganha um endereço fixo (`100.x.x.x`) que **não muda** quando o evento muda de local, e a Central abre até pelo 4G.
1. Instale o **Tailscale** no PC do evento e entre com a conta da equipe.
2. Instale o app **Tailscale** no celular ou tablet e entre com a **mesma conta**. Exit Node: **None**.
3. No painel: **Agentes locais > Central > Tailscale**.
4. No aparelho, com o Tailscale ligado, use **Monitor > Central em tempo real**, ou digite o endereço mostrado na janela da Central, **com** `http://` na frente (ex.: `http://100.70.235.77:8766/central/`).

> No modo Tailscale, a Central deixa de atender pelo IP da rede local. Quem for abrir precisa do Tailscale ligado na mesma conta.

### 5.3 Sem a barra do navegador (iPhone)
O iPhone não deixa sites ocuparem a tela inteira pelo Safari. Para usar a Central e o painel sem a barra: abra o endereço no **Safari** > **Compartilhar > Adicionar à Tela de Início** e use pelo ícone. Ao girar o celular, a câmera aberta ocupa a tela inteira.

---

## 6. Mudar o evento de local ou de rede

| O quê | Em outra rede | O que fazer |
|---|---|---|
| Vídeo no painel | Continua funcionando | Nada |
| Central pelo Tailscale | Continua o mesmo endereço | Nada |
| Central pela rede local | O endereço muda | Abrir pelo botão **Central em tempo real** e refazer o ícone da tela de início |
| Câmeras e leitores | O IP de cada um pode mudar | Usar IP fixo nos equipamentos ou reserva de IP no roteador; senão, corrigir o cadastro |

> O mais seguro é levar o **próprio roteador** do evento: PC, câmeras e leitores ficam sempre na mesma rede, com os mesmos IPs, em qualquer local. Só a saída para a internet muda.

---

## 7. Problemas comuns

| Sintoma | O que fazer |
|---|---|
| PC **DESCONECTADO** no painel | Confira se o PC está ligado, com internet e com o Windows aberto. No PC, rode `ligar-ia-facial.bat`. Se continuar, veja `logs\ia-facial\agente-*-erros.log` |
| Reiniciar e o PC não volta em 1 minuto | No PC, rode `ligar-ia-facial.bat`. Confira a tarefa automática (seção 3.1) |
| Botões Reiniciar e Pausar apagados | Agente antigo: rode `ligar-ia-facial.bat` uma vez no PC. Depois o próprio Reiniciar cuida das atualizações |
| Câmeras pararam e o selo diz **EM PAUSA** | Toque em **Retomar** |
| Central não abre no celular | Use o botão **Central em tempo real**; digite o endereço com `http://`; no Chrome do iPhone, ative a permissão **Rede Local** (seção 5.1); no modo Tailscale, ligue o app |
| Tailscale do PC sem endereço `100.x` ("Starting" ou "NoState") | PowerShell como administrador: `net stop Tailscale` e depois `net start Tailscale`. Abra o app Tailscale e faça o login |
| PC ligou mas nada subiu | Ficou na tela de senha do Windows: configure a entrada automática (seção 3.2) |

---

## 8. Comandos de referência

Rode na pasta do sistema. Os marcados com (admin) pedem o PowerShell como administrador.

| Comando | Para quê |
|---|---|
| `ligar-ia-facial.bat` | Liga tudo e deixa o vigia rodando (reinicia o que estiver desatualizado) |
| `ligar-ia-facial.bat verificar` | Só confere os requisitos do PC |
| `ligar-ia-facial.bat parar` | Desliga vigia, motor de IA e agente (o painel perde o contato) |
| `ligar-ia-facial.bat instalar-tarefa` | (admin) Liga tudo sozinho ao entrar no Windows |
| `ligar-ia-facial.bat remover-tarefa` | (admin) Remove a tarefa automática |
| `schtasks /query /tn NZT-IA-Facial` | Mostra se a tarefa existe e o estado dela |
| `schtasks /run /tn NZT-IA-Facial` | Liga a tarefa agora, sem reiniciar o PC |
| `abrir-central.bat` | Abre a Central no próprio PC do evento |
