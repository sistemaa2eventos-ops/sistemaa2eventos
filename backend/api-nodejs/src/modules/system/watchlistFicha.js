'use strict';

/**
 * Ficha do alvo para os alertas da watchlist enviados aos agentes de campo (Telegram, WhatsApp, e-mail).
 *
 * Quem dispara o alerta (câmera, leitor/catraca, fiscalização) manda dados diferentes: a câmera e o
 * leitor não mandavam função, empresa nem pulseira, e a mensagem saía com "Não informada". Aqui a ficha
 * é montada a partir do cadastro (pessoa_id), do mesmo jeito venha o alerta de onde vier.
 *
 * Cada consulta é independente: se uma falhar, o campo sai vazio e o alerta segue (nunca trava o envio).
 * As fotos (cena e cadastro) viram bytes para irem como ARQUIVO nas mensagens, sem depender de link
 * público do Storage.
 */

const { supabase } = require('../../config/supabase');
const logger = require('../../services/logger');
const { baixarArquivo, BUCKETS_FOTO } = require('../../services/storageSeguro');
const { situacaoFiscal, areasDaPessoa } = require('../checkin/fiscalizacaoSituacao.service');

const FUSO = 'America/Sao_Paulo';
const LIMITE_LEGENDA = 1024;   // legenda de foto no Telegram
const LIMITE_MENSAGEM = 4096;  // mensagem de texto no Telegram
const TIMEOUT_FOTO_MS = 5000;

const ORIGEM = {
    camera_vigilancia: 'Câmera com IA',
    fiscalizacao: 'Fiscalização (abordagem)',
    checkin: 'Entrada (leitor/check-in)',
    checkout: 'Saída (leitor/check-out)',
};

// tipo_pessoa é texto livre no banco (ex.: "colaborador"): só a primeira letra maiúscula
const nomeDoTipo = (t) => {
    const texto = String(t || '').trim().replace(/_/g, ' ');
    return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : null;
};

const escapar = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const dataHora = (v) => {
    if (!v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toLocaleString('pt-BR', { timeZone: FUSO });
};

const formatarCpf = (cpf) => {
    const d = String(cpf || '').replace(/\D/g, '');
    return d.length === 11 ? d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : (cpf || null);
};

const formatarTelefone = (tel) => {
    const d = String(tel || '').replace(/\D/g, '');
    if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
    if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    return tel || null;
};

const valor = (v) => (v === undefined || v === null || v === '' ? null : v);

/** Executa a consulta; falha vira null (e um aviso no log sem dados pessoais) */
async function seguro(rotulo, fn) {
    try {
        return await fn();
    } catch (err) {
        logger.warn(`[Watchlist] ficha do alerta: falha ao ler ${rotulo}: ${err.message}`);
        return null;
    }
}

const COLUNAS_PESSOA = 'id, nome_completo, nome_credencial, cpf, telefone, funcao, tipo_pessoa, numero_pulseira, '
    + 'foto_url, ativo, status_acesso, bloqueado, tipo_pulseira_id, evento_id, empresas(nome, cnpj)';

/**
 * @param {object} watchlistItem linha da watchlist (motivo, nivel_alerta, adicionado_por, created_at)
 * @param {object} contexto o que quem disparou mandou (pessoa_id, evento_id, area, dispositivo, semelhanca…)
 */
async function montarFicha(watchlistItem = {}, contexto = {}) {
    const eventoId = contexto.evento_id || null;

    const [pessoa, evento, cadastrante] = await Promise.all([
        contexto.pessoa_id ? seguro('cadastro', async () => {
            const { data, error } = await supabase.from('pessoas').select(COLUNAS_PESSOA).eq('id', contexto.pessoa_id).maybeSingle();
            if (error) throw error;
            return data;
        }) : null,
        eventoId ? seguro('evento', async () => {
            const { data, error } = await supabase.from('eventos').select('nome').eq('id', eventoId).maybeSingle();
            if (error) throw error;
            return data;
        }) : null,
        watchlistItem.adicionado_por ? seguro('quem cadastrou', async () => {
            const { data, error } = await supabase.from('perfis').select('nome_completo, email').eq('id', watchlistItem.adicionado_por).maybeSingle();
            if (error) throw error;
            return data;
        }) : null,
    ]);

    const eventoDaPessoa = pessoa?.evento_id || eventoId;
    const [situacao, areas] = pessoa && eventoDaPessoa ? await Promise.all([
        seguro('situação de hoje', () => situacaoFiscal(supabase, eventoDaPessoa, pessoa)),
        seguro('áreas liberadas', () => areasDaPessoa(supabase, eventoDaPessoa, pessoa)),
    ]) : [null, null];

    const dispositivo = contexto.dispositivo || null;
    const semelhanca = typeof contexto.semelhanca === 'number' ? Math.round(contexto.semelhanca * 100) : null;

    return {
        nome: valor(pessoa?.nome_completo) || valor(contexto.nome) || valor(watchlistItem.nome) || 'Alvo monitorado',
        nome_credencial: valor(pessoa?.nome_credencial),
        cpf: formatarCpf(pessoa?.cpf || watchlistItem.cpf || contexto.cpf),
        telefone: formatarTelefone(pessoa?.telefone),
        funcao: valor(pessoa?.funcao) || valor(contexto.funcao),
        tipo_pessoa: nomeDoTipo(pessoa?.tipo_pessoa),
        empresa: valor(pessoa?.empresas?.nome) || valor(contexto.empresa_nome),
        empresa_cnpj: valor(pessoa?.empresas?.cnpj),
        foto_url: valor(pessoa?.foto_url) || valor(contexto.foto_url),

        evento: valor(evento?.nome),
        origem: ORIGEM[contexto.tipo] || valor(contexto.tipo) || 'Monitoramento',
        area: valor(contexto.area),
        localizacao: valor(contexto.localizacao) || valor(contexto.area),
        dispositivo_nome: valor(dispositivo?.nome) || valor(contexto.terminal),
        dispositivo_ip: valor(dispositivo?.ip),
        dispositivo_fabricante: valor(dispositivo?.fabricante),
        horario: valor(contexto.horario) || dataHora(new Date()),
        semelhanca,
        operador_nome: valor(contexto.operador_nome),

        situacao: situacao ? {
            credenciado: situacao.credenciado,
            motivo_nao_credenciado: situacao.motivo_nao_credenciado,
            dentro_do_evento: situacao.dentro_do_evento,
            entrada_hoje: situacao.entrada_hoje ? {
                horario: dataHora(situacao.entrada_hoje.horario),
                forma: situacao.entrada_hoje.forma,
                operador: situacao.entrada_hoje.usuario_nome,
            } : null,
            pulseira: situacao.pulseira ? {
                numero: situacao.pulseira.numero,
                tipo: situacao.pulseira.tipo_nome,
                colocada_em: dataHora(situacao.pulseira.colocada_em),
            } : null,
            pulseira_anterior: situacao.pulseira_anterior ? {
                numero: situacao.pulseira_anterior.numero,
                colocada_em: dataHora(situacao.pulseira_anterior.colocada_em),
                ainda_dentro: situacao.pulseira_anterior.ainda_dentro,
            } : null,
        } : null,
        // Sem a situação de hoje, vale a pulseira do cadastro (ou a que o fiscal leu)
        numero_pulseira: situacao?.pulseira?.numero || valor(pessoa?.numero_pulseira) || valor(contexto.numero_pulseira),
        areas: Array.isArray(areas) ? areas.map(a => a.nome_area).filter(Boolean) : null,

        watchlist: {
            motivo: valor(watchlistItem.motivo) || 'Alvo em monitoramento ativo',
            nivel: String(watchlistItem.nivel_alerta || 'alto').toUpperCase(),
            cadastrado_por: valor(cadastrante?.nome_completo) || valor(cadastrante?.email),
            cadastrado_em: dataHora(watchlistItem.created_at),
        },
    };
}

/** Seções da ficha como [rótulo, valor]; linhas sem valor ficam de fora */
function secoes(f) {
    const s = f.situacao;
    const simNao = (b) => (b === true ? 'Sim' : b === false ? 'Não' : null);
    let pulseiraHoje = null;
    if (s?.pulseira) {
        pulseiraHoje = [s.pulseira.numero, s.pulseira.tipo && `(${s.pulseira.tipo})`, s.pulseira.colocada_em && `desde ${s.pulseira.colocada_em}`]
            .filter(Boolean).join(' ');
    }
    let pulseiraAnterior = null;
    if (s?.pulseira_anterior) {
        pulseiraAnterior = `${s.pulseira_anterior.numero}, de ${s.pulseira_anterior.colocada_em || 'outro dia'}, não devolvida`
            + (s.pulseira_anterior.ainda_dentro ? ' (ainda dentro)' : '');
    }
    const entrada = s?.entrada_hoje
        ? [s.entrada_hoje.horario, s.entrada_hoje.forma && `· ${s.entrada_hoje.forma}`, s.entrada_hoje.operador && `por ${s.entrada_hoje.operador}`]
            .filter(Boolean).join(' ')
        : (s ? 'Sem entrada hoje' : null);
    const dispositivo = [f.dispositivo_nome, f.dispositivo_ip && `(${f.dispositivo_ip})`, f.dispositivo_fabricante && `[${f.dispositivo_fabricante}]`]
        .filter(Boolean).join(' ') || null;

    const lista = [
        { titulo: 'Onde foi visto', linhas: [
            ['Local', f.localizacao],
            ['Dispositivo', dispositivo],
            ['Origem', f.origem],
            ['Horário', f.horario],
            ['Semelhança', f.semelhanca !== null ? `${f.semelhanca}%` : null],
            ['Responsável', f.operador_nome],
            ['Evento', f.evento],
        ] },
        { titulo: 'Cadastro', linhas: [
            ['Nome', f.nome],
            ['Nome no crachá', f.nome_credencial && f.nome_credencial !== f.nome ? f.nome_credencial : null],
            ['CPF', f.cpf],
            ['Telefone', f.telefone],
            ['Função', f.funcao],
            ['Tipo', f.tipo_pessoa],
            ['Empresa', f.empresa && (f.empresa_cnpj ? `${f.empresa} (CNPJ ${f.empresa_cnpj})` : f.empresa)],
        ] },
        { titulo: 'Situação de hoje', linhas: [
            ['Credenciado', s ? (s.credenciado ? 'Sim' : `Não (${s.motivo_nao_credenciado})`) : null],
            ['Dentro do evento', simNao(s?.dentro_do_evento)],
            ['Entrada', entrada],
            ['Pulseira', pulseiraHoje || f.numero_pulseira || (s ? 'Sem pulseira em uso' : null)],
            ['Pulseira pendente', pulseiraAnterior],
            ['Áreas liberadas', f.areas ? (f.areas.length ? f.areas.join(', ') : 'Nenhuma') : null],
        ] },
        { titulo: 'Watchlist', linhas: [
            ['Motivo', f.watchlist.motivo],
            ['Nível', f.watchlist.nivel],
            ['Cadastrado por', f.watchlist.cadastrado_por],
            ['Cadastrado em', f.watchlist.cadastrado_em],
        ] },
    ];
    return lista
        .map(sec => ({ titulo: sec.titulo, linhas: sec.linhas.filter(([, v]) => v !== null && v !== undefined && v !== '') }))
        .filter(sec => sec.linhas.length);
}

const cortar = (texto, limite) => (texto.length > limite ? `${texto.slice(0, limite - 3)}...` : texto);

/**
 * Mensagens em HTML do Telegram: legenda curta (vai com a foto, até 1024) e detalhes (segunda mensagem).
 * Juntas, sem foto, viram uma mensagem só.
 */
function mensagemTelegram(f) {
    const linhasLegenda = [
        '🚨 <b>ALERTA DE SEGURANÇA: ALVO IDENTIFICADO</b>',
        '',
        `👤 <b>${escapar(f.nome)}</b>`,
        f.cpf && `🆔 <b>CPF:</b> ${escapar(f.cpf)}`,
        `🚨 <b>Nível:</b> ${escapar(f.watchlist.nivel)}`,
        `⚠️ <b>Motivo:</b> ${escapar(f.watchlist.motivo)}`,
        '',
        f.localizacao && `📍 <b>Local:</b> ${escapar(f.localizacao)}`,
        f.dispositivo_nome && `📹 <b>Dispositivo:</b> ${escapar(f.dispositivo_nome)}`,
        `⏰ <b>Horário:</b> ${escapar(f.horario)}`,
        f.semelhanca !== null && `🎯 <b>Semelhança:</b> ${f.semelhanca}%`,
        f.situacao && `🚪 <b>Dentro do evento:</b> ${f.situacao.dentro_do_evento ? 'Sim' : 'Não'}`,
        f.numero_pulseira && `🏷️ <b>Pulseira:</b> ${escapar(f.numero_pulseira)}`,
    ].filter(l => l !== null && l !== undefined && l !== false);

    const blocos = secoes(f).map(sec =>
        `<b>— ${escapar(sec.titulo.toUpperCase())} —</b>\n` + sec.linhas.map(([r, v]) => `<b>${escapar(r)}:</b> ${escapar(v)}`).join('\n'));

    return {
        legenda: cortar(linhasLegenda.join('\n'), LIMITE_LEGENDA),
        detalhes: cortar(`📋 <b>FICHA COMPLETA: ${escapar(f.nome)}</b>\n\n${blocos.join('\n\n')}`, LIMITE_MENSAGEM),
    };
}

/** Texto puro (WhatsApp): a mesma mensagem, sem as marcações */
function textoSimples(mensagem) {
    const semHtml = (t) => String(t || '').replace(/<[^>]*>/g, '')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    return `${semHtml(mensagem.legenda)}\n\n${semHtml(mensagem.detalhes)}`;
}

/** data URI de imagem → Buffer (ou null) */
function bufferDeDataUri(texto) {
    const m = /^data:image\/[\w.+-]+;base64,(.+)$/is.exec(String(texto || ''));
    return m ? Buffer.from(m[1], 'base64') : null;
}

/**
 * Fotos do alerta como bytes: cena da câmera (ou recorte do rosto) e foto do cadastro.
 * @returns {Promise<Array<{ nome: string, legenda: string, buffer: Buffer }>>}
 */
async function fotosDoAlerta(contexto = {}, ficha = {}) {
    const fotos = [];
    const cena = bufferDeDataUri(contexto.foto_capturada) || bufferDeDataUri(contexto.face_crop);
    if (cena) fotos.push({ nome: 'cena.jpg', legenda: 'Captura no local', buffer: cena });

    const fotoCadastro = ficha.foto_url || contexto.foto_url;
    if (fotoCadastro) {
        const buffer = bufferDeDataUri(fotoCadastro) || await seguro('foto do cadastro', () =>
            baixarArquivo(fotoCadastro, { buckets: BUCKETS_FOTO, timeoutMs: TIMEOUT_FOTO_MS }));
        if (buffer?.length) fotos.push({ nome: 'cadastro.jpg', legenda: 'Foto do cadastro', buffer });
    }
    return fotos;
}

module.exports = { montarFicha, secoes, mensagemTelegram, textoSimples, fotosDoAlerta, escapar, bufferDeDataUri };
