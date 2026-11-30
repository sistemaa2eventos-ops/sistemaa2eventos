'use strict';

/**
 * Gera o mediamtx.yml final a partir do modelo (mediamtx.yml), trocando ${VARIAVEL} pelo valor do
 * ambiente. O MediaMTX não lê variáveis dentro do YAML (só MTX_ para campos simples), e a lista de
 * usuários da API precisa da senha. Roda como serviço de inicialização do docker-compose.
 *
 * Uso: node gerar-config.js <modelo.yml> <saida.yml>
 * Falha (código 1, sem gerar arquivo) se alguma variável faltar ou tiver formato inválido.
 */

const fs = require('fs');

const [, , entrada, saida] = process.argv;
if (!entrada || !saida) {
    console.error('Uso: node gerar-config.js <modelo.yml> <saida.yml>');
    process.exit(2);
}

// Formato esperado de cada variável: impede que um valor estranho quebre o YAML
const REGRAS = {
    VIDEO_REMOTO_API_SENHA: /^[A-Za-z0-9_-]{24,128}$/,
    VIDEO_REMOTO_VPS_IP: /^(\d{1,3}\.){3}\d{1,3}$/,
    // Passphrase do SRT: o protocolo aceita de 10 a 79 caracteres
    VIDEO_REMOTO_SRT_SENHA: /^[A-Za-z0-9_-]{10,79}$/
};

const modelo = fs.readFileSync(entrada, 'utf8');
const nomes = [...new Set([...modelo.matchAll(/\$\{([A-Z0-9_]+)\}/g)].map(m => m[1]))];
const problemas = [];
for (const nome of nomes) {
    const valor = process.env[nome];
    if (!valor) problemas.push(`${nome} ausente`);
    else if (REGRAS[nome] && !REGRAS[nome].test(valor)) problemas.push(`${nome} com formato inválido`);
    else if (!REGRAS[nome]) problemas.push(`${nome}: sem regra de formato (incluir em REGRAS)`);
}
if (problemas.length) {
    console.error(`Configuração do servidor de mídia recusada: ${problemas.join('; ')}`);
    process.exit(1);
}

const final = modelo.replace(/\$\{([A-Z0-9_]+)\}/g, (_, nome) => process.env[nome]);
fs.writeFileSync(saida, final, { mode: 0o600 });
console.log(`Configuração gerada em ${saida} (${nomes.length} variáveis)`);
