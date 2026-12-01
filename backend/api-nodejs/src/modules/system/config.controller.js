const { supabase } = require('../../config/supabase');
const logger = require('../../services/logger');
const { TIPOS_AREA, CONTROLA_ENTRADA_POR_TIPO } = require('../checkin/services/tipoArea');
const areasAcesso = require('../areas/areasAcesso.service');

class ConfigController {
    constructor() {
        this.getAreas = this.getAreas.bind(this);
        this.createArea = this.createArea.bind(this);
        this.deleteArea = this.deleteArea.bind(this);

        this.getPulseiras = this.getPulseiras.bind(this);
        this.createPulseira = this.createPulseira.bind(this);
        this.deletePulseira = this.deletePulseira.bind(this);

        this.getEtiquetas = this.getEtiquetas.bind(this);
        this.saveEtiquetas = this.saveEtiquetas.bind(this);
        this.clearCache = this.clearCache.bind(this);
    }

    // ==========================================
    // ÁREAS DO EVENTO
    // ==========================================
    async getAreas(req, res) {
        try {
            const evento_id = req.event?.id || req.query.evento_id;
            if (!evento_id) return res.status(400).json({ error: 'Contexto de evento não identificado' });

            const { data, error } = await supabase
                .from('evento_areas')
                .select('*')
                .eq('evento_id', evento_id)
                .order('nome_area', { ascending: true });

            if (error) throw error;
            res.json({ success: true, data });
        } catch (error) {
            logger.error('Erro ao listar áreas:', error);
            res.status(500).json({ error: 'Erro ao buscar áreas', details: error.message });
        }
    }

    async createArea(req, res) {
        try {
            const evento_id = req.event?.id || req.body.evento_id;
            const { nome_area, controla_entrada, tipo_area } = req.body;

            if (!nome_area) return res.status(400).json({ error: 'Nome da área é obrigatório' });
            if (!evento_id) return res.status(400).json({ error: 'Contexto de evento não identificado' });
            if (controla_entrada !== undefined && controla_entrada !== null && typeof controla_entrada !== 'boolean') {
                return res.status(400).json({ error: 'controla_entrada deve ser true ou false' });
            }
            if (tipo_area !== undefined && tipo_area !== null && !TIPOS_AREA.includes(tipo_area)) {
                return res.status(400).json({ error: `tipo_area deve ser um de: ${TIPOS_AREA.join(', ')}` });
            }

            // Área nova controla entrada (portão) por padrão; só grava o campo se foi informado.
            // Com tipo_area informado, o tipo manda em controla_entrada (uma só fonte de verdade).
            const linha = { evento_id, nome_area };
            if (typeof controla_entrada === 'boolean') linha.controla_entrada = controla_entrada;
            if (tipo_area) {
                linha.tipo_area = tipo_area;
                linha.controla_entrada = CONTROLA_ENTRADA_POR_TIPO[tipo_area];
            }

            const { data, error } = await supabase
                .from('evento_areas')
                .insert([linha])
                .select()
                .single();

            if (error) throw error;
            logger.info(`Nova área criada: ${nome_area} para o evento ${evento_id}`);
            areasAcesso.invalidar(req.event?.id || req.body?.evento_id || req.query?.evento_id);
            res.status(201).json({ success: true, data });
        } catch (error) {
            logger.error('Erro ao criar área:', error);
            res.status(500).json({ error: 'Erro ao criar área', details: error.message });
        }
    }

    async deleteArea(req, res) {
        try {
            const { id } = req.params;
            const { error } = await supabase.from('evento_areas').delete().eq('id', id);

            if (error) throw error;
            areasAcesso.invalidar(req.event?.id || req.body?.evento_id || req.query?.evento_id);
            res.json({ success: true, message: 'Área excluída com sucesso' });
        } catch (error) {
            logger.error('Erro ao excluir área:', error);
            res.status(500).json({ error: 'Erro ao excluir área. Ela pode estar em uso por pulseiras ou regras de acesso.' });
        }
    }

    async updateArea(req, res) {
        try {
            const { id } = req.params;
            const { nome_area, capacidade_maxima, controla_entrada, tipo_area } = req.body;
            const eventoId = req.event?.id;

            if (controla_entrada !== undefined && controla_entrada !== null && typeof controla_entrada !== 'boolean') {
                return res.status(400).json({ error: 'controla_entrada deve ser true ou false' });
            }
            if (tipo_area !== undefined && tipo_area !== null && !TIPOS_AREA.includes(tipo_area)) {
                return res.status(400).json({ error: `tipo_area deve ser um de: ${TIPOS_AREA.join(', ')}` });
            }

            const updateData = { atualizado_em: new Date() };
            if (nome_area !== undefined && nome_area !== null) updateData.nome_area = nome_area;
            if (capacidade_maxima !== undefined && capacidade_maxima !== null) updateData.capacidade_maxima = capacidade_maxima;
            if (typeof controla_entrada === 'boolean') updateData.controla_entrada = controla_entrada;
            if (tipo_area) {
                updateData.tipo_area = tipo_area;
                updateData.controla_entrada = CONTROLA_ENTRADA_POR_TIPO[tipo_area];
            }

            const { data, error } = await supabase
                .from('evento_areas')
                .update(updateData)
                .eq('id', id)
                .eq('evento_id', eventoId)
                .select()
                .single();

            if (error) throw error;
            areasAcesso.invalidar(req.event?.id || req.body?.evento_id || req.query?.evento_id);
            res.json({ success: true, data });
        } catch (error) {
            logger.error('Erro ao atualizar área:', error);
            res.status(500).json({ error: 'Erro ao atualizar área.' });
        }
    }

    // ==========================================
    // TIPOS DE PULSEIRAS E REGRAS
    // ==========================================
    async getPulseiras(req, res) {
        try {
            const evento_id = req.event?.id || req.query.evento_id;
            if (!evento_id) return res.status(400).json({ error: 'Contexto de evento não identificado' });

            const { data, error } = await supabase
                .from('evento_tipos_pulseira')
                .select(`
                    *,
                    pulseira_areas_permitidas (
                        area_id, 
                        evento_areas (nome_area)
                    )
                `)
                .eq('evento_id', evento_id)
                .order('numero_inicial', { ascending: true });

            if (error) {
                logger.error('Erro Supabase ao listar pulseiras:', error);
                
                // Fallback se a junção falhar
                if (error.message.includes('relation') || error.message.includes('join')) {
                    const { data: simpleData, error: simpleError } = await supabase
                        .from('evento_tipos_pulseira')
                        .select('*')
                        .eq('evento_id', evento_id)
                        .order('numero_inicial', { ascending: true });
                    
                    if (simpleError) throw simpleError;
                    return res.json({ success: true, data: simpleData });
                }
                
                throw error;
            }

            res.json({ success: true, data });
        } catch (error) {
            logger.error('Erro fatal ao listar tipos de pulseira:', error);
            res.status(500).json({ 
                error: 'Erro ao buscar pulseiras',
                message: error.message,
                details: error.details
            });
        }
    }

    async createPulseira(req, res) {
        try {
            const evento_id = req.event?.id || req.body.evento_id;
            const { nome_tipo, cor_hex, numero_inicial, numero_final, areas_permitidas, tipo_leitura, fase, data_especifica, hora_inicio, hora_fim } = req.body;

            if (!nome_tipo || typeof numero_inicial !== 'number' || typeof numero_final !== 'number') {
                return res.status(400).json({ error: 'Dados incompletos para a pulseira' });
            }

            if (numero_inicial > numero_final) {
                return res.status(400).json({ error: 'O número inicial não pode ser maior que o final' });
            }

            // Inserir a Pulseira Base com fase, data_especifica e janelas de horário
            const insertPayload = {
                evento_id,
                nome_tipo,
                cor_hex,
                numero_inicial,
                numero_final,
                tipo_leitura: tipo_leitura || 'qr_code'
            };
            if (fase) insertPayload.fase = fase;
            if (data_especifica) insertPayload.data_especifica = data_especifica;
            if (hora_inicio) insertPayload.hora_inicio = hora_inicio;
            if (hora_fim) insertPayload.hora_fim = hora_fim;

            let pulseira = null;
            let { data: createdPulseira, error: pulseiraErr } = await supabase
                .from('evento_tipos_pulseira')
                .insert([insertPayload])
                .select()
                .single();

            // Fallback gracioso caso a migration de fase/data_especifica/horarios ainda não tenha sido executada no banco
            if (pulseiraErr && (pulseiraErr.message?.includes('column') || pulseiraErr.code === '42703')) {
                // Não grava em silêncio: se o usuário escolheu fase/data/horário, o banco precisa da migration
                if ((fase && fase !== 'todas') || data_especifica || hora_inicio || hora_fim) {
                    return res.status(409).json({ error: 'Aplique a migration 20261111_pulseiras_fase_data.sql no Supabase para salvar fase, data e horário do lote.' });
                }
                delete insertPayload.fase;
                delete insertPayload.data_especifica;
                delete insertPayload.hora_inicio;
                delete insertPayload.hora_fim;
                const retry = await supabase
                    .from('evento_tipos_pulseira')
                    .insert([insertPayload])
                    .select()
                    .single();
                createdPulseira = retry.data;
                pulseiraErr = retry.error;
            }

            if (pulseiraErr) throw pulseiraErr;
            pulseira = createdPulseira;

            // Inserir as Associações com Áreas Permitidas
            if (areas_permitidas && Array.isArray(areas_permitidas) && areas_permitidas.length > 0) {
                const permits = areas_permitidas.map(area_id => ({
                    pulseira_id: pulseira.id,
                    area_id: area_id
                }));
                const { error: areaErr } = await supabase.from('pulseira_areas_permitidas').insert(permits);
                if (areaErr) logger.error('Erro ao vincular pulseira às áreas:', areaErr);
            }

            areasAcesso.invalidar(req.event?.id || req.body?.evento_id || req.query?.evento_id);
            res.status(201).json({ success: true, message: 'Pulseira configurada com sucesso', data: pulseira });
        } catch (error) {
            logger.error('Erro ao criar pulseira:', error.message || error);
            res.status(500).json({ error: 'Erro ao criar tipo de pulseira', details: error.message });
        }
    }

    // ==========================================
    // CONFIGURAÇÕES DE CREDENCIAMENTO DINÂMICO
    // ==========================================

    async getRegistrationSettings(req, res) {
        try {
            const evento_id = req.event.id;
            const { data: evento, error } = await supabase
                .from('eventos')
                .select('registration:config->registration')
                .eq('id', evento_id)
                .single();

            if (error) throw error;

            // Fallback for fields
            const defaultFields = [
                { id: 'nome', label: 'Nome Completo', active: true, required: true },
                { id: 'cpf', label: 'CPF / Passaporte', active: true, required: true },
                { id: 'email', label: 'E-mail', active: true, required: true },
                { id: 'funcao', label: 'Cargo / Função', active: true, required: false },
                { id: 'empresa_id', label: 'Empresa', active: true, required: true },
                { id: 'data_nascimento', label: 'Data de Nascimento', active: false, required: false },
                { id: 'nome_mae', label: 'Nome da Mãe', active: false, required: false },
                { id: 'foto_url', label: 'Foto Biométrica', active: true, required: true }
            ];

            const registration = evento?.registration || {
                fields: {
                    Participante: [...defaultFields],
                    Expositor: [...defaultFields],
                    Staff: [...defaultFields]
                },
                auto_approve: true,
                double_optin: false,
                lgpd_text: 'Eu concordo com os termos de uso e política de privacidade.'
            };

            res.json({ success: true, data: registration });
        } catch (error) {
            logger.error('Erro ao buscar settings de credenciamento:', error);
            res.status(500).json({ error: 'Erro ao buscar configurações' });
        }
    }

    async updateRegistrationSettings(req, res) {
        try {
            const evento_id = req.event.id;
            const registration = req.body;

            // Buscar config atual
            const { data: evento, error: fetchErr } = await supabase
                .from('eventos')
                .select('config')
                .eq('id', evento_id)
                .single();

            if (fetchErr) throw fetchErr;

            const newConfig = {
                ...(evento.config || {}),
                registration: registration
            };

            const { error: updateErr } = await supabase
                .from('eventos')
                .update({ config: newConfig })
                .eq('id', evento_id);

            if (updateErr) throw updateErr;
            require('../../middleware/eventMiddleware').invalidarEvento(evento_id);

            res.json({ success: true, message: 'Configurações de credenciamento salvas!' });
        } catch (error) {
            logger.error('Erro ao salvar settings de credenciamento:', error);
            res.status(500).json({ error: 'Erro ao salvar configurações' });
        }
    }

    async deletePulseira(req, res) {
        try {
            const { id } = req.params;
            const { error } = await supabase.from('evento_tipos_pulseira').delete().eq('id', id);

            if (error) throw error;
            areasAcesso.invalidar(req.event?.id || req.body?.evento_id || req.query?.evento_id);
            res.json({ success: true, message: 'Pulseira excluída com sucesso' });
        } catch (error) {
            logger.error('Erro ao excluir pulseira:', error);
            res.status(500).json({ error: 'Erro ao excluir pulseira.' });
        }
    }

    async updatePulseira(req, res) {
        try {
            const { id } = req.params;
            const eventoId = req.event?.id;
            const { nome_tipo, cor_hex, numero_inicial, numero_final, areas_permitidas, tipo_leitura, prefixo_codigo, alerta_duplicidade, tempo_confirmacao_checkout, fase, data_especifica, hora_inicio, hora_fim } = req.body;

            // Validar range
            if (numero_inicial && numero_final && numero_inicial > numero_final) {
                return res.status(400).json({ error: 'O número inicial não pode ser maior que o final' });
            }

            // Atualizar pulseira (usar !== undefined para aceitar valores 0 e string vazia)
            const updateData = { atualizado_em: new Date() };
            if (nome_tipo !== undefined) updateData.nome_tipo = nome_tipo;
            if (cor_hex !== undefined) updateData.cor_hex = cor_hex;
            if (fase !== undefined) updateData.fase = fase;
            if (data_especifica !== undefined) updateData.data_especifica = data_especifica ? data_especifica : null;
            if (hora_inicio !== undefined) updateData.hora_inicio = hora_inicio ? hora_inicio : null;
            if (hora_fim !== undefined) updateData.hora_fim = hora_fim ? hora_fim : null;
            if (numero_inicial !== undefined) updateData.numero_inicial = numero_inicial;
            if (numero_final !== undefined) updateData.numero_final = numero_final;
            if (tipo_leitura !== undefined) updateData.tipo_leitura = tipo_leitura;
            if (prefixo_codigo !== undefined) updateData.prefixo_codigo = prefixo_codigo;
            if (alerta_duplicidade !== undefined) updateData.alerta_duplicidade = alerta_duplicidade;
            if (tempo_confirmacao_checkout !== undefined) updateData.tempo_confirmacao_checkout = tempo_confirmacao_checkout;

            let { data: pulseira, error: pulseiraErr } = await supabase
                .from('evento_tipos_pulseira')
                .update(updateData)
                .eq('id', id)
                .eq('evento_id', eventoId)
                .select()
                .single();

            // Fallback gracioso caso as colunas fase/data_especifica/horarios ainda não existam no banco
            if (pulseiraErr && (pulseiraErr.message?.includes('column') || pulseiraErr.code === '42703')) {
                if ((fase && fase !== 'todas') || data_especifica || hora_inicio || hora_fim) {
                    return res.status(409).json({ error: 'Aplique a migration 20261111_pulseiras_fase_data.sql no Supabase para salvar fase, data e horário do lote.' });
                }
                delete updateData.fase;
                delete updateData.data_especifica;
                delete updateData.hora_inicio;
                delete updateData.hora_fim;
                const retry = await supabase
                    .from('evento_tipos_pulseira')
                    .update(updateData)
                    .eq('id', id)
                    .eq('evento_id', eventoId)
                    .select()
                    .single();
                pulseira = retry.data;
                pulseiraErr = retry.error;
            }

            if (pulseiraErr) throw pulseiraErr;

            // Atualizar áreas permitidas se fornecidas
            if (areas_permitidas !== undefined) {
                logger.info(`🔄 Atualizando áreas para pulseira ${id}:`, { areas_permitidas });

                // Remover áreas existentes
                const { error: deleteErr } = await supabase.from('pulseira_areas_permitidas').delete().eq('pulseira_id', id);
                if (deleteErr) logger.warn(`⚠️ Erro ao deletar áreas antigas:`, deleteErr);

                // Inserir novas áreas
                if (Array.isArray(areas_permitidas) && areas_permitidas.length > 0) {
                    const permits = areas_permitidas.map(area_id => ({
                        pulseira_id: id,
                        area_id: area_id
                    }));
                    logger.info(`📌 Inserindo ${permits.length} áreas:`, permits);
                    const { error: insertErr } = await supabase.from('pulseira_areas_permitidas').insert(permits);
                    if (insertErr) {
                        logger.error(`❌ Erro ao inserir áreas: ${JSON.stringify(insertErr)}`);
                        throw insertErr;
                    } else {
                        logger.info(`✅ Áreas inseridas com sucesso`);
                    }
                }
            }

            areasAcesso.invalidar(req.event?.id || req.body?.evento_id || req.query?.evento_id);
            res.json({ success: true, message: 'Pulseira atualizada com sucesso', data: pulseira });
        } catch (error) {
            logger.error('❌ Erro ao atualizar pulseira:', {
                message: error.message,
                details: error.details,
                hint: error.hint,
                code: error.code,
                fullError: JSON.stringify(error)
            });
            res.status(500).json({
                error: 'Erro ao atualizar pulseira.',
                details: error.message,
                hint: error.hint
            });
        }
    }

    // ==========================================
    // ETIQUETAS E CRACHÁS (LAYOUT)
    // ==========================================
    async getEtiquetas(req, res) {
        try {
            const evento_id = req.event?.id || req.query.evento_id;
            const { data, error } = await supabase
                .from('evento_etiqueta_layouts')
                .select('*')
                .eq('evento_id', evento_id)
                .maybeSingle();

            if (error) {
                // Se a tabela não existir ou outro erro, retornar null graciosamente
                logger.warn('Aviso ao buscar layout da etiqueta:', error.message);
                return res.json({ success: true, data: null });
            }

            // O painel decide imprimir no check-in por esta opção do evento
            const { data: evento } = await supabase.from('eventos').select('impressao_etiquetas').eq('id', evento_id).maybeSingle();
            res.json({ success: true, data: data || null, imprimir_no_checkin: !!evento?.impressao_etiquetas });
        } catch (error) {
            logger.error('Erro ao buscar layout da etiqueta:', error);
            res.json({ success: true, data: null }); // Não crashar por falta de layout
        }
    }

    /**
     * Dados para imprimir a etiqueta de uma pessoa no navegador do operador:
     * os valores dos marcadores do layout e o QR já desenhado (o painel não tem biblioteca de QR).
     */
    async getEtiquetaPessoa(req, res) {
        try {
            const evento_id = req.event?.id || req.query.evento_id;
            const { data: pessoa, error } = await supabase
                .from('pessoas')
                .select('id, nome_completo, nome_credencial, cpf, funcao, qr_code, numero_pulseira, foto_url, empresas(nome), eventos(nome)')
                .eq('id', req.params.pessoaId)
                .eq('evento_id', evento_id)
                .maybeSingle();
            if (error) throw error;
            if (!pessoa) return res.status(404).json({ error: 'Pessoa não encontrada neste evento.' });

            let qr_imagem = null;
            if (pessoa.qr_code) {
                qr_imagem = await require('qrcode').toDataURL(pessoa.qr_code, { margin: 1, width: 300, errorCorrectionLevel: 'M' });
            }
            const cpf = String(pessoa.cpf || '').replace(/\D/g, '');
            res.json({
                success: true,
                data: {
                    nome_pessoa: pessoa.nome_credencial || pessoa.nome_completo || '',
                    nome_completo: pessoa.nome_completo || '',
                    empresa: pessoa.empresas?.nome || '',
                    funcao: pessoa.funcao || '',
                    cpf: cpf.length === 11 ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : (pessoa.cpf || ''),
                    pulseira: pessoa.numero_pulseira || '',
                    evento: pessoa.eventos?.nome || '',
                    data: new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
                    qr_code: pessoa.qr_code || '',
                    qr_imagem,
                    foto_url: pessoa.foto_url || null
                }
            });
        } catch (error) {
            logger.error('Erro ao montar etiqueta da pessoa:', error.message || error);
            res.status(500).json({ error: 'Falha ao montar a etiqueta.' });
        }
    }

    async saveEtiquetas(req, res) {
        try {
            const evento_id = req.event?.id || req.body.evento_id;
            const { papel_config, elementos } = req.body;

            if (!papel_config || !elementos) {
                return res.status(400).json({ error: 'Dados insuficientes para layout' });
            }

            // Upsert (atualiza se existe, cria se nao)
            const { data, error } = await supabase
                .from('evento_etiqueta_layouts')
                .upsert(
                    { evento_id, papel_config, elementos, updated_at: new Date() },
                    { onConflict: 'evento_id' }
                )
                .select()
                .single();

            if (error) throw error;

            res.json({ success: true, message: 'Layout de etiqueta salvo!', data });
        } catch (error) {
            logger.error('Erro ao salvar layout de etiqueta:', error.message || error);
            res.status(500).json({ error: `Falha ao salvar configuração: ${error.message || 'Verifique se a tabela evento_etiqueta_layouts existe no Supabase'}` });
        }
    }

    // ==========================================
    // MANUTENÇÃO E CACHE
    // ==========================================
    async clearCache(req, res) {
        try {
            const cacheService = require('../../services/cacheService');
            cacheService.clear();

            logger.info(`🧹 Cache limpo via Admin por ${req.user?.email || 'Sistema'}`);
            res.json({ success: true, message: 'Fila de cache invalidada com sucesso. Os dados serão recarregados do banco no próximo acesso.' });
        } catch (error) {
            logger.error('Erro ao limpar cache:', error);
            res.status(500).json({ error: 'Falha ao processar limpeza de cache' });
        }
    }
}

module.exports = new ConfigController();
