const { supabase, uploadImage } = require('../../config/supabase');
const logger = require('../../services/logger');
const { fotoUrlAceitavel, documentoFotoAceitavel, formaCanonica } = require('../../services/storageSeguro');
const { ehPreCadastroPendente } = require('../planilha/planilha.service');
const { limitarAoPeriodoDoEvento } = require('../../utils/periodoEvento');

/** Valor aceito pela regra (novo e do nosso storage) vai na forma canônica; o resto (já gravado) fica igual. */
const canonicoSeNovo = (valor, aceitavel) => (valor && aceitavel(valor) ? formaCanonica(valor) : valor);

/**
 * A pessoa deste CPF no evento já tem exatamente este valor gravado na coluna? (CPF com ou sem máscara)
 * Reenvio do mesmo valor passa sem validar; só valor novo é validado.
 */
async function valorJaGravado(eventoId, cpf, coluna, valor) {
    const d = String(cpf || '').replace(/\D/g, '');
    if (!eventoId || !valor || d.length !== 11) return false;
    const formas = [d, d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')];
    const { data } = await supabase.from('pessoas').select(coluna).eq('evento_id', eventoId).in('cpf', formas).limit(5);
    return (data || []).some(p => p[coluna] === valor);
}

/**
 * foto_url e documento_foto vindos do cliente: valor novo só do nosso storage (ou data URI);
 * igual ao já gravado para este CPF no evento, passa. Devolve a mensagem de erro ou null.
 */
async function arquivosDoCadastroInvalidos(eventoId, cpf, { foto_url, documento_foto }) {
    if (!fotoUrlAceitavel(foto_url) && !(await valorJaGravado(eventoId, cpf, 'foto_url', foto_url))) {
        return 'Foto inválida: envie a selfie pelo próprio formulário.';
    }
    if (!documentoFotoAceitavel(documento_foto) && !(await valorJaGravado(eventoId, cpf, 'documento_foto', documento_foto))) {
        return 'Foto do documento inválida: envie o arquivo pelo próprio formulário.';
    }
    return null;
}
const qrGenerator = require('../../utils/qrGenerator');
const emailService = require('../../services/emailService');
const cacheService = require('../../services/cacheService');

/**
 * Registro de documento enviado pelo portal no formato real de pessoa_documentos.
 * O nome vem como "<TIPO>_<arquivo>" (ex.: RG_FRENTE_foto.jpg); o tipo vira o título.
 */
const documentoDoPortal = (doc, url, tipo = null) => {
    const nome = String(doc.label || doc.tipo || doc.name || 'Documento');
    const titulo = (tipo?.nome || doc.label || doc.tipo || nome.replace(/_[^_]*\.[a-z0-9]+$/i, '')).replace(/_/g, ' ').trim().toUpperCase() || 'DOCUMENTO';
    const validade = /^\d{4}-\d{2}-\d{2}$/.test(String(doc.data_validade || '')) ? doc.data_validade : null;
    return {
        titulo: titulo.substring(0, 255), tipo_doc: 'PORTAL', url_arquivo: url, status: 'pendente',
        tipo_documento_id: tipo?.id || null, data_validade: validade
    };
};

const semAcento = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const palavras = (t) => semAcento(t).split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Tipo de documento de um anexo do portal: o link novo manda tipo_documento_id; o portal da
 * empresa só nomeia o arquivo ("frente_foto.jpg"). Sem id, casa quando todas as palavras da
 * dica estão no nome de um único tipo ("frente" → "RG/CNH - Frente").
 */
const tipoDoAnexo = (doc, tipos) => {
    if (doc.tipo_documento_id) return tipos.find(t => t.id === doc.tipo_documento_id) || null;
    const dica = palavras(doc.label || doc.tipo || String(doc.name || '').split('_')[0]);
    if (!dica.length) return null;
    const candidatos = tipos.filter(t => { const nome = palavras(t.nome); return dica.every(p => nome.includes(p)); });
    return candidatos.length === 1 ? candidatos[0] : null;
};

/**
 * Regras de documentos para o portal: o mínimo ("todas as funções") barra o envio;
 * os da função são pedidos, mas a pessoa pode completar depois (fica pendente na Auditoria).
 */
const regrasDocumentosPortal = async (eventoId) => {
    const requisitos = require('../entities/documentoRequisitos.service');
    const config = await requisitos.getConfig(eventoId);
    const ativos = config.tipos.filter(t => t.ativo !== false);
    const resumo = (ids) => ativos.filter(t => (ids || []).includes(t.id)).map(t => ({ id: t.id, nome: t.nome, exige_validade: !!t.exige_validade }));
    const minimo = resumo(config.regras[requisitos.FUNCAO_PADRAO]);
    const por_funcao = {};
    for (const [funcao, ids] of Object.entries(config.regras)) {
        if (funcao === requisitos.FUNCAO_PADRAO) continue;
        por_funcao[funcao] = resumo(ids).filter(t => !minimo.some(m => m.id === t.id));
    }
    return { minimo, por_funcao, funcoes: Object.keys(por_funcao).sort(), tipos: ativos };
};

/** Nomes dos documentos mínimos que não vieram no envio (vazio = pode gravar). */
const minimoFaltando = (documentos, regras) => {
    const enviados = new Set((Array.isArray(documentos) ? documentos : [])
        .filter(d => d?.base64 && d?.name)
        .map(d => tipoDoAnexo(d, regras.tipos)?.id)
        .filter(Boolean));
    return regras.minimo.filter(t => !enviados.has(t.id)).map(t => t.nome);
};

const respostaMinimoFaltando = (res, faltando) => res.status(400).json({
    error: `Anexe ${faltando.length === 1 ? 'o documento' : 'os documentos'} ${faltando.join(' e ')} para enviar o cadastro.`,
    documentos_faltando: faltando
});

/** Grava os documentos do portal e recalcula a situação da pessoa. */
const salvarDocumentosPortal = async (pessoaId, documentos) => {
    if (!documentos.length || !pessoaId) return;
    const { data: gravados, error } = await supabase.from('pessoa_documentos').insert(documentos.map(d => ({ ...d, pessoa_id: pessoaId }))).select('id');
    if (error) {
        logger.error(`[Portal] Falha ao gravar ${documentos.length} documento(s) da pessoa ${pessoaId}: ${error.message}`);
        return;
    }
    require('../integracoes/drive.service').copiarEmSegundoPlano('pessoa', (gravados || []).map(d => d.id));
    await require('../entities/documento.service').sincronizarStatusPessoa(null, pessoaId);
};

/**
 * Envia os documentos do portal para o Storage. Se algum falhar, apaga os que já subiram e
 * devolve os nomes que faltaram: o cadastro não é gravado e a pessoa reenvia o formulário
 * (antes o cadastro saía sem o documento e ninguém ficava sabendo).
 */
const enviarDocumentosPortal = async (documentos, eventoId, cpfLimpo, tipos = []) => {
    const salvos = [], caminhos = [], falharam = [];
    for (const doc of (Array.isArray(documentos) ? documentos : [])) {
        if (!doc?.base64 || !doc?.name) continue;
        try {
            const buffer = Buffer.from(doc.base64.split(',')[1], 'base64');
            const ext = doc.name.split('.').pop().toLowerCase();
            const mimeType = ext === 'pdf' ? 'application/pdf' : (ext === 'png' ? 'image/png' : 'image/jpeg');
            // sem repetir a extensão (aso.pdf.pdf)
            const path = `event_${eventoId}/docs/${cpfLimpo}_${Date.now()}_${doc.name.replace(/\.[^.]*$/, '').replace(/[^a-zA-Z0-9]/g, '_')}.${ext}`;
            const upload = await uploadImage('documentos', path, buffer, mimeType);
            if (!upload.success) throw new Error(upload.error?.message || upload.error || 'falha no envio');
            salvos.push(documentoDoPortal(doc, upload.url, tipoDoAnexo(doc, tipos)));
            caminhos.push(path);
        } catch (err) {
            logger.error(`[Portal] Falha no upload do documento ${doc.name}: ${err.message || err}`);
            falharam.push(documentoDoPortal(doc, null).titulo);
        }
    }
    if (falharam.length && caminhos.length) {
        await supabase.storage.from('documentos').remove(caminhos).catch(() => {});
    }
    return { salvos, falharam };
};

const respostaDocumentosFalharam = (res, falharam) => res.status(502).json({
    error: falharam.length === 1
        ? `O documento ${falharam[0]} ainda não foi enviado. Tente de novo.`
        : `Os documentos ${falharam.join(', ')} ainda não foram enviados. Tente de novo.`,
    documentos_nao_enviados: falharam
});

/** Motivo para recusar cadastro público (empresa inativa ou evento encerrado). null = pode cadastrar. */
const motivoBloqueioCadastro = async (empresaId, eventoId) => {
    if (empresaId) {
        const { data: emp, error: empErr } = await supabase.from('empresas').select('ativo').eq('id', empresaId).maybeSingle();
        if (empErr) throw empErr;
        if (emp && emp.ativo === false) return 'Esta empresa está inativa neste evento. Procure a administração do evento.';
    }
    if (eventoId) {
        const { data: ev, error: evErr } = await supabase.from('eventos').select('status').eq('id', eventoId).maybeSingle();
        if (evErr) throw evErr;
        if (ev?.status === 'encerrado') return 'Este evento já foi encerrado. Não é possível fazer novos cadastros.';
    }
    return null;
};

/** Campos que o cadastro público de portal aceita (os que o formulário envia). O resto é descartado com aviso. */
const CAMPOS_CADASTRO_PORTAL = [
    'nome', 'cpf', 'data_nascimento', 'nome_mae', 'telefone', 'email', 'funcao', 'dias_trabalho',
    'aceite_lgpd', 'foto_base64', 'foto_url', 'documento_foto', 'documentos',
    'trabalho_area_tecnica', 'trabalho_altura'
];
const filtrarCamposCadastroPortal = (corpo) => {
    const limpo = {};
    const descartados = [];
    for (const [campo, valor] of Object.entries(corpo || {})) {
        if (CAMPOS_CADASTRO_PORTAL.includes(campo)) limpo[campo] = valor;
        else descartados.push(campo);
    }
    if (descartados.length) logger.warn(`[PortalPublico] Campos descartados do cadastro público: ${descartados.join(', ')}`);
    return limpo;
};

class PublicController {
    /**
     * Identidade pública do sistema (nome, logo, emblema e ícones PWA definidos em Configurações → Geral).
     * Cache curto em memória (60 s), invalidado ao salvar configurações.
     */
    async getSystemBranding(req, res) {
        try {
            const emCache = cacheService.get('system_branding_public');
            if (emCache) return res.json({ success: true, data: emCache });

            const { data } = await supabase
                .from('system_settings')
                .select('*')
                .eq('id', 1)
                .maybeSingle();

            const cfg = data?.config || {};
            const branding = {
                system_name: String(data?.system_name || cfg.system_name || 'NZT Eventos').trim() || 'NZT Eventos',
                logo_url: String(data?.logo_url ?? cfg.logo_url ?? '').trim(),
                emblem_url: String(data?.emblem_url ?? cfg.emblem_url ?? '').trim(),
                pwa_icon_general_url: String(data?.pwa_icon_general_url ?? cfg.pwa_icon_general_url ?? '').trim(),
                pwa_icon_producao_url: String(data?.pwa_icon_producao_url ?? cfg.pwa_icon_producao_url ?? '').trim(),
                pwa_icon_monitoramento_url: String(data?.pwa_icon_monitoramento_url ?? cfg.pwa_icon_monitoramento_url ?? '').trim(),
                audio_feedback_enabled: data?.audio_feedback_enabled !== false && cfg.audio_feedback_enabled !== false,
                performance_mode_enabled: Boolean(data?.performance_mode_enabled || cfg.performance_mode_enabled),
                offline_cache_enabled: data?.offline_cache_enabled !== false && cfg.offline_cache_enabled !== false,
                // Visual do painel escolhido pelo admin; null = ainda não escolhido (vale o padrão do build)
                visual_padrao: ['atual', 'nzt-escuro', 'nzt-claro'].includes(cfg.visual_padrao) ? cfg.visual_padrao : null
            };
            cacheService.set('system_branding_public', branding, 60000);
            return res.json({ success: true, data: branding });
        } catch (error) {
            logger.warn(`[Branding] Falha ao ler identidade do sistema: ${error.message}`);
            return res.json({
                success: true,
                data: {
                    system_name: 'NZT Eventos',
                    logo_url: '',
                    emblem_url: '',
                    pwa_icon_general_url: '',
                    pwa_icon_producao_url: '',
                    pwa_icon_monitoramento_url: '',
                    audio_feedback_enabled: true,
                    performance_mode_enabled: false,
                    offline_cache_enabled: true,
                    visual_padrao: null
                }
            });
        }
    }

    /**
     * Web App Manifest dinâmico gerado com base na identidade e ícones configurados
     */
    async getPwaManifest(req, res) {
        try {
            const { data } = await supabase.from('system_settings').select('*').eq('id', 1).maybeSingle();
            const cfg = data?.config || {};
            const sysName = String(data?.system_name || cfg.system_name || 'NZT Eventos').trim() || 'NZT Eventos';
            const iconGeral = String(data?.pwa_icon_general_url ?? cfg.pwa_icon_general_url ?? '').trim();
            const iconProducao = String(data?.pwa_icon_producao_url ?? cfg.pwa_icon_producao_url ?? '').trim();
            const iconMonitor = String(data?.pwa_icon_monitoramento_url ?? cfg.pwa_icon_monitoramento_url ?? '').trim();

            const icons = [
                { src: iconGeral || '/pwa-192x192-v2.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: iconGeral || '/pwa-512x512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: iconGeral || '/pwa-maskable-512x512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
            ];

            const shortcuts = [
                {
                    name: `Produção - ${sysName}`,
                    short_name: 'Produção',
                    description: 'Acesso rápido ao módulo operacional de produção',
                    url: '/producao',
                    icons: [{ src: iconProducao || iconGeral || '/pwa-192x192-v2.png', sizes: '192x192' }]
                },
                {
                    name: `Monitoramento - ${sysName}`,
                    short_name: 'Monitoramento',
                    description: 'Monitoramento de capacidade e portaria',
                    url: '/monitor',
                    icons: [{ src: iconMonitor || iconGeral || '/pwa-192x192-v2.png', sizes: '192x192' }]
                }
            ];

            const manifest = {
                name: `${sysName} Intelligent Control`,
                short_name: sysName,
                description: `Controle de acesso e credenciamento — ${sysName}`,
                theme_color: '#050B18',
                background_color: '#050B18',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                icons,
                shortcuts
            };

            res.setHeader('Content-Type', 'application/manifest+json');
            return res.json(manifest);
        } catch (error) {
            logger.warn(`[PWA] Falha ao gerar manifest dinâmico: ${error.message}`);
            return res.json({ name: 'NZT Eventos', short_name: 'NZT', start_url: '/' });
        }
    }
    /**
     * Obter dados da empresa pelo token (Publico)
     */
    async getCompanyByToken(req, res) {
        try {
            const { token } = req.params;
            
            const { data: empresa, error } = await supabase
                .from('empresas')
                .select(`
                    id, nome, datas_presenca, max_colaboradores, registration_token_expires_at, evento_id,
                    eventos (
                        nome, logo_url, identidade:config->identidade, campos_obrigatorios, politica_privacidade_url, datas_montagem, datas_evento, datas_desmontagem
                    )
                `)
                .eq('registration_token', token)
                .single();

            if (error || !empresa) {
                // Link vencido/apagado é uso normal do portal: aviso, não erro
                logger.warn({ err: error?.message }, '[PortalPublico] Convite de empresa não encontrado');
                return res.status(404).json({ error: 'Link de cadastro inválido ou inexistente. Gere um novo convite no painel admin.' });
            }

            logger.info(`[PortalPublico] Empresa identificada: ${empresa.nome} para o evento ${empresa.eventos?.nome}`);

            const evento = empresa.eventos;

            // Validar expiração
            if (empresa.registration_token_expires_at && new Date(empresa.registration_token_expires_at) < new Date()) {
                return res.status(403).json({ error: 'Este link de registro expirou. Solicite um novo convite ao administrador do evento.' });
            }

            const motivoBloqueio = await motivoBloqueioCadastro(empresa.id, empresa.evento_id);
            if (motivoBloqueio) return res.status(403).json({ error: motivoBloqueio });

            // --- ⚡ PERFORMANCE: Otimização de Contagem (Inscritos) ---
            const { count: totalPessoas } = await supabase
                .from('pessoas')
                .select('id', { count: 'exact', head: true })
                .eq('empresa_id', empresa.id);

            // Verificar se ainda há vagas
            const vagas = empresa.max_colaboradores > 0
                ? empresa.max_colaboradores - (totalPessoas || 0)
                : Infinity;

            // Montar array consolidados das datas do evento, caso a empresa não tenha datas fixas
            const eventDates = evento ? [
                ...(evento.datas_montagem || []),
                ...(evento.datas_evento || []),
                ...(evento.datas_desmontagem || [])
            ] : [];

            // Remover datas duplicadas do evento, e ordenar
            const allEventDates = [...new Set(eventDates)].sort();

            const branding = evento ? {
                evento_nome: evento.nome,
                cor_primaria: evento.identidade?.cor_primaria || null,
                cor_secundaria: evento.identidade?.cor_secundaria || null,
                logo_url: evento.logo_url || null,
                banner_url: evento.identidade?.banner_url || null,
                politica_url: evento.politica_privacidade_url || null
            } : null;

            const responseData = {
                success: true,
                company: {
                    id: empresa.id,
                    nome: empresa.nome,
                    vagas: vagas,
                    // Datas da empresa só dentro do período do evento (primeiro dia até o fim da desmontagem)
                    datas_disponiveis: (empresa.datas_presenca && empresa.datas_presenca.length > 0)
                        ? limitarAoPeriodoDoEvento(empresa.datas_presenca, evento)
                        : allEventDates
                },
                branding,
                requiredFields: evento?.campos_obrigatorios || null
            };
            // Documentos pedidos no formulário (mínimo obrigatório + por função); sem a lista de tipos interna
            const { tipos: _tipos, ...regrasDocs } = await regrasDocumentosPortal(empresa.evento_id);
            responseData.company.documentos = regrasDocs;

            cacheService.set(`company_${token}`, responseData);
            res.json(responseData);

        } catch (error) {
            logger.error('Erro em getCompanyByToken:', error);
            res.status(500).json({ error: 'Erro ao buscar dados da empresa' });
        }
    }

    /**
     * Obter a lista de colaboradores associados à empresa do token (Publico, ofuscado)
     */
    async getCompanyEmployeesByToken(req, res) {
        try {
            const { token } = req.params;
            
            // Encontrar empresa vinculada ao token público
            const { data: empresa, error: empresaError } = await supabase
                .from('empresas')
                .select('id, evento_id')
                .eq('registration_token', token)
                .single();

            if (empresaError || !empresa) {
                logger.warn(`🛑 Token 404 em getCompanyEmployeesByToken: ${token}`);
                return res.status(404).json({ error: 'Link corporativo inválido.' });
            }

            // Selecionar os colaboradores — usa select('*') para resiliência de schema
            const { data: rawEmployees, error: empError } = await supabase
                .from('pessoas')
                .select('*')
                .eq('empresa_id', empresa.id)
                .order('created_at', { ascending: false });

            if (empError) {
                logger.error('Supabase error in getCompanyEmployeesByToken:', JSON.stringify(empError));
                return res.status(500).json({ error: 'Erro ao buscar lista de credenciados', detail: empError.message, code: empError.code });
            }

            const employees = (rawEmployees || []).map(emp => ({
                id: emp.id,
                nome: emp.nome_completo || emp.nome || 'Sem nome',
                funcao: emp.funcao,
                status_acesso: emp.status_acesso
            }));

            return res.json({ success: true, employees });

        } catch (error) {
            logger.error('Erro em getCompanyEmployeesByToken:', error);
            res.status(500).json({ error: 'Erro ao buscar lista de credenciados', detail: error.message });
        }
    }

    /**
     * Obter dados de um colaborador pelo token de convite (Publico)
     */
    async getPersonByToken(req, res) {

        try {
            const { token } = req.params;

            const { data: pessoa, error } = await supabase
                .from('pessoas')
                .select(`
                    id, nome, cpf, email, funcao, registration_token_expires_at, evento_id, empresa_id,
                    eventos (
                        nome, logo_url, identidade:config->identidade, campos_obrigatorios, politica_privacidade_url
                    ),
                    empresas ( nome )
                `)
                .eq('registration_token', token)
                .single();

            if (error || !pessoa) {
                return res.status(404).json({ error: 'Convite individual inválido ou expirado.' });
            }

            // Validar expiração
            if (pessoa.registration_token_expires_at && new Date(pessoa.registration_token_expires_at) < new Date()) {
                return res.status(403).json({ error: 'Este link de convite expirou. Solicite um novo à sua empresa.' });
            }

            const evento = pessoa.eventos;
            const branding = evento ? {
                evento_nome: evento.nome,
                cor_primaria: evento.identidade?.cor_primaria || null,
                cor_secundaria: evento.identidade?.cor_secundaria || null,
                logo_url: evento.logo_url || null,
                banner_url: evento.identidade?.banner_url || null,
                politica_url: evento.politica_privacidade_url || null
            } : null;

            // Rota pública: quem tiver o link (encaminhado, vazado) não vê o CPF nem o e-mail inteiros (LGPD)
            const digitosCpf = String(pessoa.cpf || '').replace(/\D/g, '');
            const cpfMascarado = digitosCpf.length >= 2 ? `***.***.***-${digitosCpf.slice(-2)}` : null;
            const emailMascarado = pessoa.email
                ? String(pessoa.email).replace(/^(.{0,2})[^@]*(@.*)$/, '$1***$2')
                : null;

            res.json({
                success: true,
                isPreRegistered: true,
                pessoa: {
                    id: pessoa.id,
                    nome: pessoa.nome,
                    cpf: cpfMascarado,
                    email: emailMascarado,
                    funcao: pessoa.funcao,
                    empresa_nome: pessoa.empresas?.nome
                },
                branding,
                requiredFields: evento?.campos_obrigatorios || null
            });
        } catch (error) {
            logger.error('Erro em getPersonByToken:', error);
            res.status(500).json({ error: 'Erro ao validar convite individual' });
        }
    }

    /**
     * Gerar URL assinada para upload direto (Frontend -> Storage)
     */
    async generateUploadUrl(req, res) {
        try {
            const { token } = req.params;
            const { cpf } = req.body;
            const requestedBucket = req.body.bucket || 'selfies';
            const UPLOAD_BUCKETS = ['selfies', 'documentos'];
            const bucket = UPLOAD_BUCKETS.includes(requestedBucket) ? requestedBucket : 'selfies';

            if (!cpf) return res.status(400).json({ error: 'CPF é obrigatório para gerar URL.' });

            // 1. Validar Token (Pode ser de empresa ou convite individual)
            const { data: empresaContext } = await supabase
                .from('empresas')
                .select('id, evento_id')
                .eq('registration_token', token)
                .single();

            let eventoId = empresaContext?.evento_id;

            if (!empresaContext) {
                const { data: pessoaContext } = await supabase
                    .from('pessoas')
                    .select('id, evento_id')
                    .eq('registration_token', token)
                    .single();
                
                if (!pessoaContext) {
                    return res.status(404).json({ error: 'Link de registro inválido para upload.' });
                }
                eventoId = pessoaContext.evento_id;
            }

            const cleanCpf = cpf.replace(/\D/g, '');
            const fileName = `${cleanCpf}_${Date.now()}.jpg`;
            const path = `event_${eventoId}/${bucket}/${fileName}`;

            const { data, error } = await supabase
                .storage
                .from(bucket)
                .createSignedUploadUrl(path);

            if (error) throw error;

            // 4. Gerar URL pública para leitura posterior
            const { data: publicData } = supabase
                .storage
                .from(bucket)
                .getPublicUrl(path);

            res.json({
                success: true,
                uploadUrl: data.signedUrl,
                publicUrl: publicData.publicUrl,
                path: path,
                token: data.token
            });

        } catch (error) {
            logger.error('Erro em generateUploadUrl:', error);
            res.status(500).json({ error: 'Erro ao gerar URL de upload.' });
        }
    }

    async registerEmployee(req, res) {
        try {
            const { token } = req.params;
            const {
                nome,
                cpf,
                email,
                nome_mae,
                data_nascimento,
                funcao,
                dias_trabalho,
                foto_url,
                foto_base64,
                documentos,
                aceite_lgpd,
                tipo_pessoa,
                fases_acesso,
                documento_foto,
                trabalho_area_tecnica,
                trabalho_altura
            } = req.body;

            // Validar aceite LGPD - aceitar como boolean ou string 'true'
            const aceiteValido = aceite_lgpd === true || aceite_lgpd === 'true' || aceite_lgpd === 1 || aceite_lgpd === '1';
            if (!aceiteValido) {
                return res.status(400).json({ error: 'O aceite dos termos de privacidade (LGPD) é obrigatório.' });
            }

            // 1. Identificar Contexto do Token (Empresa ou Pessoa?)
            let context = null;
            let targetId = null;
            let activeContext = null;

            // Tenta Pessoa Primeiro (Convite Direto)
            const { data: pessoaContext } = await supabase
                .from('pessoas')
                .select('id, evento_id, empresa_id, registration_token_expires_at')
                .eq('registration_token', token)
                .single();

            if (pessoaContext) {
                context = 'PESSOA';
                targetId = pessoaContext.id;
                activeContext = pessoaContext;
            } else {
                // Tenta Empresa (Ficha Limpa)
                const { data: empresaContext } = await supabase
                    .from('empresas')
                    .select('id, evento_id, registration_token_expires_at, max_colaboradores')
                    .eq('registration_token', token)
                    .single();

                if (empresaContext) {
                    context = 'EMPRESA';
                    targetId = empresaContext.id;
                    activeContext = empresaContext;
                }
            }

            if (!context || !activeContext) {
                logger.warn(`[RegisterEmployee] Token não encontrado: ${token.substring(0, 8)}...`);
                return res.status(404).json({ error: 'Link de registro inválido ou expirado.' });
            }

            // Validar expiração
            if (activeContext.registration_token_expires_at && new Date(activeContext.registration_token_expires_at) < new Date()) {
                return res.status(403).json({ error: 'O link de registro expirou.' });
            }

            const eventoId = activeContext.evento_id;
            const empresaId = context === 'PESSOA' ? activeContext.empresa_id : activeContext.id;

            const motivoBloqueio = await motivoBloqueioCadastro(empresaId, eventoId);
            if (motivoBloqueio) return res.status(403).json({ error: motivoBloqueio });

            // 2. Validar CPF e Duplicidade (Apenas se for novo registro)
            const cpfLimpo = cpf.replace(/[^\d]/g, '');
            // Pré-cadastro da planilha desta empresa ainda não concluído: o envio completa esse registro
            let preCadastroId = null;
            if (context === 'EMPRESA') {
                const { data: existe } = await supabase
                    .from('pessoas')
                    .select('id, empresa_id, origem_cadastro, aceite_lgpd, created_by')
                    .eq('cpf', cpfLimpo)
                    .eq('evento_id', eventoId)
                    .maybeSingle();

                if (existe && ehPreCadastroPendente(existe, empresaId)) preCadastroId = existe.id;
                else if (existe) return res.status(400).json({ error: 'Este CPF já está cadastrado.' });

                // Verificar Limite (o pré-cadastro já ocupa a vaga dele)
                if (!preCadastroId && activeContext.max_colaboradores > 0) {
                    const { count } = await supabase
                        .from('pessoas')
                        .select('id', { count: 'exact', head: true })
                        .eq('empresa_id', empresaId);

                    if ((count || 0) >= activeContext.max_colaboradores) {
                        return res.status(403).json({ error: 'Limite de vagas atingido.' });
                    }
                }
            }

            // 2.5 Documento mínimo (regra "todas as funções", ex.: RG/CNH) antes de subir qualquer arquivo.
            // Só no link da empresa: o convite direto (PESSOA) completa um cadastro que já existe.
            const regrasDocs = await regrasDocumentosPortal(eventoId);
            if (context === 'EMPRESA') {
                const faltando = minimoFaltando(documentos, regrasDocs);
                if (faltando.length) return respostaMinimoFaltando(res, faltando);
            }

            // 3. Upload de Foto. foto_url e documento_foto do cliente: só data URI ou arquivo do nosso
            // storage; o mesmo valor já gravado para este CPF (convite que completa cadastro) passa.
            const erroArquivos = await arquivosDoCadastroInvalidos(eventoId, cpfLimpo, { foto_url, documento_foto });
            if (erroArquivos) return res.status(400).json({ error: erroArquivos });
            // Valor novo do storage vai na forma canônica (URL pública, sem query); igual ao gravado fica igual
            let finalFotoUrl = canonicoSeNovo(foto_url, fotoUrlAceitavel) || '';
            const documentoFotoFinal = canonicoSeNovo(documento_foto, documentoFotoAceitavel);
            if (!finalFotoUrl && foto_base64) {
                const buffer = Buffer.from(foto_base64.split(',')[1], 'base64');
                const uploadResult = await uploadImage('selfies', `event_${eventoId}/${cpfLimpo}_${Date.now()}.jpg`, buffer, 'image/jpeg');
                if (uploadResult.success) {
                    finalFotoUrl = uploadResult.url;
                } else {
                    logger.error('Falha no upload de foto pública:', uploadResult.error);
                }
            }

            // 4. Upload de Documentos
            const { salvos: documentosSalvos, falharam } = await enviarDocumentosPortal(documentos, eventoId, cpfLimpo, regrasDocs.tipos);
            if (falharam.length) return respostaDocumentosFalharam(res, falharam);
            // 4.5 Verificar se CPF já existe antes de inserir (Para evitar 500 de UNIQUE constraint)
            const { data: cpfExistente } = await supabase
                .from('pessoas')
                .select('id')
                .eq('evento_id', eventoId)
                .eq('cpf', cpfLimpo)
                .maybeSingle();

            if (cpfExistente && context === 'EMPRESA' && cpfExistente.id !== preCadastroId) {
                return res.status(409).json({ error: 'Este CPF já está cadastrado para este evento.' });
            }

            // 5. Descobrir schema real da tabela pessoas (nome vs nome_completo)
            //    Faz um select rápido para ver quais colunas existem
            const { data: schemaSample } = await supabase
                .from('pessoas')
                .select('*')
                .limit(1);

            const sampleKeys = schemaSample && schemaSample.length > 0 ? Object.keys(schemaSample[0]) : [];
            const hasNomeCompleto = sampleKeys.includes('nome_completo');
            const nameField = hasNomeCompleto ? 'nome_completo' : 'nome';
            logger.info(`[Schema] Tabela pessoas usa campo: ${nameField} (colunas: ${sampleKeys.slice(0, 10).join(', ')}...)`);

            // Salvar / Atualizar Pessoa (QR code NÃO é gerado aqui - apenas após aprovação)
            const rawPersonaData = {
                [nameField]: nome,
                cpf: cpfLimpo,
                email: email || null,
                nome_mae: nome_mae || null,
                data_nascimento: data_nascimento || null,
                funcao: funcao || null,
                foto_url: finalFotoUrl || null,
                documento_foto: documentoFotoFinal || null,
                qr_code: null,
                status_acesso: 'pendente',
                origem_cadastro: 'externo',
                tipo_pessoa: tipo_pessoa || 'colaborador',
                fases_acesso: fases_acesso || [],
                dias_acesso: dias_trabalho || [],
                dias_trabalho: dias_trabalho || [],
                trabalho_area_tecnica: trabalho_area_tecnica || false,
                trabalho_altura: trabalho_altura || false,
                aceite_lgpd: true,
                data_aceite_lgpd: new Date(),
                registration_token: null,
                registration_token_expires_at: null
            };

            // Filtrar apenas campos que existem na tabela (evita 400 por coluna inexistente)
            const personaData = {};
            const ignoredFields = [];
            for (const [key, value] of Object.entries(rawPersonaData)) {
                if (sampleKeys.length === 0 || sampleKeys.includes(key)) {
                    personaData[key] = value;
                } else {
                    ignoredFields.push(key);
                }
            }
            if (ignoredFields.length > 0) {
                logger.warn(`[Schema] Campos descartados do cadastro (não existem na tabela pessoas): ${ignoredFields.join(', ')}`);
            }

            let finalPessoaId = null;

            if (context === 'PESSOA' || preCadastroId) {
                // Convite individual ou pré-cadastro da planilha: completa o registro que já existe
                const idAlvo = preCadastroId || targetId;
                const { error: updErr } = await supabase
                    .from('pessoas')
                    .update(personaData)
                    .eq('id', idAlvo);
                if (updErr) throw updErr;
                finalPessoaId = idAlvo;
            } else {
                logger.info(`[INSERT] Tentando inserir: ${JSON.stringify(personaData).substring(0, 200)}...`);
                const { data: newPessoa, error: insErr } = await supabase
                    .from('pessoas')
                    .insert([{ ...personaData, evento_id: eventoId, empresa_id: empresaId }])
                    .select('id')
                    .single();

                logger.info(`[INSERT] Resultado: data=${JSON.stringify(newPessoa)}, error=${JSON.stringify(insErr)}`);

                if (insErr) {
                    logger.error(`[INSERT ERROR] Code: ${insErr.code} | Message: ${insErr.message} | Details: ${insErr.details}`);
                    return res.status(400).json({
                        error: insErr.code === '23505' ? 'Este CPF já está cadastrado.' : 'Erro ao criar registro de colaborador.',
                        detail: insErr.message,
                        code: insErr.code
                    });
                }
                
                if (!newPessoa) throw new Error('Falha ao obter ID da nova pessoa');
                finalPessoaId = newPessoa.id;
            }

            // 5.1. Garantir registro pivot pessoa_evento_empresa
            // Pessoas cadastradas via link não têm esse vínculo criado automaticamente,
            // o que as torna invisíveis na busca do check-in (searchPessoas filtra por pivot).
            const { data: pivotExistente } = await supabase
                .from('pessoa_evento_empresa')
                .select('id')
                .eq('pessoa_id', finalPessoaId)
                .eq('evento_id', eventoId)
                .maybeSingle();

            if (!pivotExistente) {
                const { error: pivotErr } = await supabase
                    .from('pessoa_evento_empresa')
                    .insert([{
                        pessoa_id: finalPessoaId,
                        empresa_id: empresaId,
                        evento_id: eventoId,
                        status_aprovacao: 'pendente',
                        cargo_funcao: funcao || nome
                    }]);
                if (pivotErr) {
                    logger.warn(`[Pivot] Falha ao criar vínculo pessoa_evento_empresa: ${pivotErr.message}`);
                } else {
                    logger.info(`[Pivot] Vínculo pessoa_evento_empresa criado para pessoa ${finalPessoaId}`);
                }
            }

            // 6. Vincular Documentos
            await salvarDocumentosPortal(finalPessoaId, documentosSalvos);

            // 7. Registro LGPD (não bloqueia o cadastro se falhar)
            try {
                const lgpdService = require('./lgpd.service');
                await lgpdService.recordConsent(finalPessoaId, eventoId, {
                    ip: req.ip,
                    userAgent: req.headers['user-agent']
                });
            } catch (lgpdErr) {
                logger.warn(`[LGPD] Falha ao registrar consentimento (não bloqueante): ${lgpdErr.message}`);
            }

            logger.info(`✅ Cadastro concluído via token (${context}): ${nome}`);

            // Enviar emails de notificação (não bloqueiam o cadastro)
            try {
                const { data: empresaData } = await supabase
                    .from('empresas')
                    .select('email, nome')
                    .eq('id', empresaId)
                    .single();

                // Confirmação para o colaborador
                if (email) {
                    emailService.sendRegistrationConfirmation(email, nome, empresaData?.nome || '')
                        .catch(e => logger.error('[EmailTrigger] Erro silencioso:', e));
                }

                // Notificação para a empresa
                if (empresaData?.email) {
                    await emailService.sendEmployeeInvite(
                        empresaData.email,
                        nome,
                        empresaData.nome,
                        `${process.env.PUBLIC_PORTAL_URL || 'http://localhost:3002'}`
                    ).catch(e => logger.warn('Erro ao enviar email de confirmação:', e.message));
                }
            } catch (emailErr) {
                logger.warn('Erro ao buscar email da empresa para notificação:', emailErr.message);
            }

            res.status(201).json({
                success: true,
                message: 'Cadastro concluído! A empresa foi notificada.',
                qr_code: null
            });

        } catch (error) {
            logger.error('Erro em registerEmployee (token):', error);
            res.status(500).json({ error: 'Erro interno ao processar cadastro.' });
        }
    }


    async validateInvite(req, res) {
        try {
            const { token } = req.params;
            const { data, error } = await supabase
                .from('empresas')
                .select('id, nome, evento_id, eventos(nome)')
                .eq('invite_token', token)
                .gt('invite_expires', new Date().toISOString())
                .single();

            if (error || !data) {
                return res.status(404).json({
                    error: 'Link inválido ou expirado.'
                });
            }
            res.json({ success: true, empresa: data });
        } catch (error) {
            logger.error('Erro em validateInvite:', error);
            res.status(500).json({ error: 'Erro ao validar convite' });
        }
    }

    async submitCadastro(req, res) {
        try {
            const { token, pessoa } = req.body;

            // Valida token
            const { data: empresa, error } = await supabase
                .from('empresas')
                .select('id, evento_id')
                .eq('invite_token', token)
                .gt('invite_expires', new Date().toISOString())
                .single();

            if (error || !empresa) {
                return res.status(403).json({ error: 'Link inválido ou expirado.' });
            }

            const motivoBloqueio = await motivoBloqueioCadastro(empresa.id, empresa.evento_id);
            if (motivoBloqueio) return res.status(403).json({ error: motivoBloqueio });

            // Documento mínimo do evento (ex.: RG/CNH frente e verso) antes de subir qualquer arquivo
            const regrasDocs = await regrasDocumentosPortal(empresa.evento_id);
            const faltando = minimoFaltando(pessoa?.documentos, regrasDocs);
            if (faltando.length) return respostaMinimoFaltando(res, faltando);

            // --- 🛡️ Upload de Foto Base64 Integrado ---
            let finalFotoUrl = null;
            if (pessoa.foto_base64) {
                const cpfLimpo = pessoa.cpf.replace(/[^\d]/g, '');
                const buffer = Buffer.from(pessoa.foto_base64.split(',')[1], 'base64');
                const uploadResult = await uploadImage(
                    'selfies',
                    `event_${empresa.evento_id}/${cpfLimpo}_${Date.now()}.jpg`,
                    buffer,
                    'image/jpeg'
                );
                if (uploadResult.success) {
                    finalFotoUrl = uploadResult.url;
                }
            }

            // Só campos de cadastro: bloqueado, ativo, status, id, evento_id etc. nunca vêm do cliente
            const cleanPessoa = filtrarCamposCadastroPortal(pessoa);
            delete cleanPessoa.foto_base64; // Remove huge payload part
            if (finalFotoUrl) cleanPessoa.foto_url = finalFotoUrl;
            // foto_url e documento_foto enviados pelo cliente: só data URI ou arquivo do nosso storage.
            // Igual ao já gravado para este CPF no evento (reenvio do lote) passa sem validar.
            const erroArquivos = await arquivosDoCadastroInvalidos(empresa.evento_id, cleanPessoa.cpf, cleanPessoa);
            if (erroArquivos) return res.status(400).json({ error: erroArquivos });
            if (cleanPessoa.foto_url) cleanPessoa.foto_url = canonicoSeNovo(cleanPessoa.foto_url, fotoUrlAceitavel);
            if (cleanPessoa.documento_foto) cleanPessoa.documento_foto = canonicoSeNovo(cleanPessoa.documento_foto, documentoFotoAceitavel);

            // --- 🛡️ Upload de Documentos Base64 Integrado ---
            const { salvos: documentosSalvos, falharam } = await enviarDocumentosPortal(
                cleanPessoa.documentos, empresa.evento_id, String(cleanPessoa.cpf || '').replace(/[^\d]/g, ''), regrasDocs.tipos
            );
            if (falharam.length) return respostaDocumentosFalharam(res, falharam);
            delete cleanPessoa.documentos;

            // 5. Gerar QR Code (Safety check)
            const cpfLimpo2 = cleanPessoa.cpf.replace(/[^\d]/g, '');
            const qrData = await qrGenerator.generate(cpfLimpo2);
            cleanPessoa.qr_code = qrData.code;

            // Salva pessoa como pendente
            const { data: insertedPessoa, error: insertError } = await supabase
                .from('pessoas')
                .insert({
                    ...cleanPessoa,
                    empresa_id: empresa.id,
                    evento_id: empresa.evento_id,
                    status: 'PENDENTE',
                    status_acesso: 'pendente',
                    origem: 'portal_empresa',
                    origem_cadastro: 'externo',
                    created_at: new Date().toISOString()
                })
                .select('id')
                .single();

            if (insertError) {
                logger.error('Erro DB cadastro:', insertError);
                return res.status(500).json({ error: 'Erro ao salvar cadastro. CPFs não podem ser duplicados.' });
            }

            // Salvar Documentos na Tabela associativa
            if (insertedPessoa) await salvarDocumentosPortal(insertedPessoa.id, documentosSalvos);

            res.json({
                success: true,
                message: 'Cadastro enviado! Aguarde aprovação da equipe.'
            });

        } catch (error) {
            logger.error('Erro fatal em submitCadastro:', error);
            res.status(500).json({ error: 'Erro fatal interno no cadastro.' });
        }
    }

    /**
     * Obter dados da empresa e lista de documentos corporativos pelo token (Público - Responsável da Empresa)
     */
    async getCompanyDocumentsByToken(req, res) {
        try {
            const { token } = req.params;

            const { data: empresa, error } = await supabase
                .from('empresas')
                // Cores e capa ficam em config.identidade (não são colunas de eventos)
                .select(`
                    id, nome, cnpj, servico, responsavel, registration_token_expires_at, evento_id,
                    eventos (
                        nome, logo_url, identidade:config->identidade, politica_privacidade_url
                    )
                `)
                .eq('registration_token', token)
                .single();

            // PGRST116 = nenhuma linha (token inexistente). Qualquer outro erro é falha real e não deve parecer link inválido.
            if (error && error.code !== 'PGRST116') {
                logger.error('Erro de banco em getCompanyDocumentsByToken:', error);
                return res.status(500).json({ error: 'Erro ao carregar documentos da empresa.' });
            }
            if (!empresa) {
                return res.status(404).json({ error: 'Link da empresa inválido ou inexistente. Solicite um novo link ao administrador do evento.' });
            }

            if (empresa.registration_token_expires_at && new Date(empresa.registration_token_expires_at) < new Date()) {
                return res.status(403).json({ error: 'Este link expirou. Solicite um novo convite ao administrador do evento.' });
            }

            const { data: documentos, error: docsErr } = await supabase
                .from('empresa_documentos')
                // notas_auditoria é interno da auditoria: não sai pelo link público da empresa
                .select('id, titulo, tipo_doc, status, data_inclusao, data_validade')
                .eq('empresa_id', empresa.id)
                .order('data_inclusao', { ascending: false });

            if (docsErr) throw docsErr;

            const evento = empresa.eventos;
            const branding = evento ? {
                evento_nome: evento.nome,
                cor_primaria: evento.identidade?.cor_primaria || null,
                cor_secundaria: evento.identidade?.cor_secundaria || null,
                logo_url: evento.logo_url || null,
                banner_url: evento.identidade?.banner_url || null,
                politica_url: evento.politica_privacidade_url || null
            } : null;

            res.json({
                success: true,
                company: {
                    id: empresa.id,
                    nome: empresa.nome,
                    cnpj: empresa.cnpj || '',
                    servico: empresa.servico || '',
                    responsavel: empresa.responsavel || ''
                },
                branding,
                documentos: documentos || []
            });
        } catch (error) {
            logger.error('Erro em getCompanyDocumentsByToken:', error);
            res.status(500).json({ error: 'Erro ao carregar documentos da empresa.' });
        }
    }

    /**
     * Enviar documentos corporativos da empresa pelo token (Público - Responsável da Empresa)
     * Passa pela auditoria documental (status='pendente') e copia para a pasta da empresa no Google Drive.
     */
    async uploadCompanyDocumentByToken(req, res) {
        try {
            const { token } = req.params;

            const { data: empresa, error } = await supabase
                .from('empresas')
                .select('id, nome, registration_token_expires_at, evento_id')
                .eq('registration_token', token)
                .single();

            if (error || !empresa) {
                return res.status(404).json({ error: 'Link da empresa inválido ou inexistente.' });
            }

            if (empresa.registration_token_expires_at && new Date(empresa.registration_token_expires_at) < new Date()) {
                return res.status(403).json({ error: 'Este link expirou. Solicite um novo convite ao administrador do evento.' });
            }

            const lista = Array.isArray(req.body?.documentos)
                ? req.body.documentos
                : (req.body?.base64 ? [req.body] : []);

            if (lista.length === 0) {
                return res.status(400).json({ error: 'Selecione ou fotografe ao menos um documento para enviar.' });
            }

            const documentoService = require('../entities/documento.service');
            const enviados = [];

            for (const item of lista) {
                if (!item?.base64 || !item?.name) continue;
                const base64Part = String(item.base64).includes(',') ? String(item.base64).split(',')[1] : String(item.base64);
                const buffer = Buffer.from(base64Part, 'base64');
                const ext = String(item.name).split('.').pop().toLowerCase();
                const mimetype = ext === 'pdf' || item.type === 'application/pdf'
                    ? 'application/pdf'
                    : (ext === 'png' || item.type === 'image/png' ? 'image/png' : 'image/jpeg');
                const extFinal = mimetype === 'application/pdf' ? 'pdf' : (mimetype === 'image/png' ? 'png' : 'jpg');
                const titulo = String(item.titulo || item.label || item.tipo_doc || item.name).trim().substring(0, 255) || 'Documento da Empresa';
                const tipo_doc = String(item.tipo_doc || 'CORPORATIVO').trim().substring(0, 100);
                const data_validade = /^\d{4}-\d{2}-\d{2}$/.test(String(item.data_validade || '')) ? item.data_validade : null;

                const gravado = await documentoService.uploadDocumento(supabase, {
                    entityType: 'empresa',
                    entityId: empresa.id,
                    titulo,
                    tipo_doc,
                    data_validade,
                    file: {
                        buffer,
                        mimetype,
                        originalname: `doc_empresa.${extFinal}`
                    }
                });
                enviados.push(gravado);
            }

            if (enviados.length === 0) {
                return res.status(400).json({ error: 'Nenhum arquivo válido foi identificado no envio.' });
            }

            res.status(201).json({
                success: true,
                message: enviados.length === 1
                    ? 'Documento enviado com sucesso! Ele está em análise pela auditoria documental.'
                    : `${enviados.length} documentos enviados com sucesso! Eles estão em análise pela auditoria documental.`,
                data: enviados
            });
        } catch (error) {
            logger.error('Erro em uploadCompanyDocumentByToken:', error);
            res.status(400).json({ error: error.message || 'Erro ao enviar documento da empresa.' });
        }
    }
}

module.exports = new PublicController();
