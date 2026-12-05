const { supabase } = require('../../config/supabase');
const logger = require('../../services/logger');
const eventService = require('./event.service');
const registroEncerramentoService = require('./registroEncerramento.service');
const websocketService = require('../../services/websocketService');
const ApiResponse = require('../../utils/apiResponse');

class EventoController {
    async list(req, res) {
        try {
            const supabaseClient = req.supabase || supabase;
            let data = await eventService.listAll(supabaseClient);

            // Operador com vínculo específico recebe apenas os eventos autorizados pelo administrador
            const userRole = req.user?.role || req.user?.nivel_acesso;
            if (userRole === 'operador') {
                const vinculoTipo = req.user?.vinculo_tipo || req.user?.permissions?.vinculo_tipo;
                const permitidos = req.user?.eventos_permitidos || req.user?.permissions?.eventos_permitidos;

                if (vinculoTipo === 'especifico' && Array.isArray(permitidos)) {
                    data = (data || []).filter(e => permitidos.includes(e.id));
                }
            }

            return ApiResponse.success(res, data);
        } catch (error) {
            logger.error('Erro ao listar eventos:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    async getById(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;
            const data = await eventService.getById(supabaseClient, id);

            return ApiResponse.success(res, data);
        } catch (error) {
            logger.error('Erro ao buscar evento por ID:', error.message);
            return ApiResponse.error(res, error.message, 404);
        }
    }

    async create(req, res) {
        try {
            const { nome, data_inicio } = req.body;

            if (!nome || !data_inicio) {
                return ApiResponse.error(res, 'Nome e data de início são obrigatórios', 400);
            }

            const payload = {
                descricao: '',
                local: '',
                capacidade_total: 0,
                datas_montagem: [],
                datas_evento: [],
                datas_desmontagem: [],
                horario_reset: '00:00:00',
                tipos_checkin: ['qrcode', 'barcode', 'manual'],
                tipos_checkout: ['qrcode', 'barcode', 'manual'],
                impressao_etiquetas: false,
                ...req.body
            };
            payload.impressao_etiquetas = !!payload.impressao_etiquetas;

            const supabaseClient = req.supabase || supabase;
            const data = await eventService.createEvent(supabaseClient, payload, req.user?.id);

            return ApiResponse.success(res, data, 201);
        } catch (error) {
            logger.error('Erro ao criar evento:', error.message);
            return ApiResponse.error(res, error.message, error.status || 500);
        }
    }

    async update(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;

            // 1. Verificar se a mudança é crítica para disparar alerta
            const isCriticalChange = req.body.config || req.body.status;

            const data = await eventService.updateEvent(supabaseClient, id, req.body);

            // 2. Disparar alerta WebSocket se for crítico
            if (isCriticalChange) {
                websocketService.emit('system:alert', {
                    type: 'CRITICAL_CONFIG_CHANGE',
                    severity: 'warning',
                    message: `Configuração crítica alterada no evento: ${data.nome}`,
                    details: {
                        event_id: id,
                        updated_by: req.user?.nome || 'Admin',
                        changes: Object.keys(req.body)
                    }
                }, 'system_admin');
            }

            return ApiResponse.success(res, data);
        } catch (error) {
            logger.error('Erro ao atualizar evento:', error.message);
            return ApiResponse.error(res, error.message, error.status || 500);
        }
    }

    // Envio de imagem da identidade do evento (logo ou capa), já recortada no painel.
    // Só grava o arquivo e devolve o link; quem salva no evento é o "Salvar" do formulário.
    async uploadImagemIdentidade(req, res) {
        try {
            const { tipo, imagem_base64 } = req.body || {};
            if (!['logo', 'banner', 'logo_original', 'banner_original'].includes(tipo)) {
                return ApiResponse.error(res, 'Tipo de imagem inválido.', 400);
            }
            const m = String(imagem_base64 || '').trim().match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
            if (!m) return ApiResponse.error(res, 'Envie uma imagem PNG, JPG ou WEBP.', 400);
            const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
            const ext = mime === 'image/png' ? 'png' : (mime === 'image/webp' ? 'webp' : 'jpg');
            const buffer = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
            const limite = tipo.endsWith('_original') ? 8 : 4;
            if (!buffer.length || buffer.length > limite * 1024 * 1024) {
                return ApiResponse.error(res, `A imagem deve ter no máximo ${limite} MB.`, 400);
            }
            const sufixo = Math.random().toString(36).slice(2, 8);
            const caminho = `eventos/identidade/${tipo}-${Date.now()}-${sufixo}.${ext}`;
            const { error } = await supabase.storage.from('avatars')
                .upload(caminho, buffer, { contentType: mime, upsert: false });
            if (error) {
                logger.error('Erro ao enviar imagem do evento:', error.message);
                return ApiResponse.error(res, 'Não foi possível salvar a imagem no armazenamento.');
            }
            const { data } = supabase.storage.from('avatars').getPublicUrl(caminho);
            return ApiResponse.success(res, { url: data?.publicUrl || '' }, 201);
        } catch (error) {
            logger.error('Erro ao enviar imagem do evento:', error.message);
            return ApiResponse.error(res, 'Erro ao enviar a imagem.');
        }
    }

    async activate(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;
            const data = await eventService.setStatus(supabaseClient, id, 'ativo');

            return ApiResponse.success(res, data, 200);
        } catch (error) {
            logger.error('Erro ao ativar evento:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    async deactivate(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;
            const data = await eventService.setStatus(supabaseClient, id, 'encerrado');

            return ApiResponse.success(res, data, 200);
        } catch (error) {
            logger.error('Erro ao desativar evento:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    // Pasta (.zip) com empresas, pessoas, veículos, documentos e relatórios, para baixar antes de excluir.
    // Só leitura: a exclusão em si não muda.
    async registroEncerramento(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;
            const registro = await registroEncerramentoService.montarRegistroEncerramento(supabaseClient, id, {
                geradoPor: req.user?.nome || null
            });
            const pacote = registroEncerramentoService.gerarPacoteZip(registro);
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('Content-Type', 'application/zip');
            res.setHeader('Content-Disposition', `attachment; filename="${registroEncerramentoService.nomeDoArquivo(registro.evento?.nome)}"`);
            res.setHeader('Content-Length', pacote.length);
            return res.end(pacote);
        } catch (error) {
            logger.error('Erro ao gerar registro de encerramento do evento:', error.message);
            return ApiResponse.error(res, error.message, error.status || 500);
        }
    }

    async delete(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;
            await eventService.deleteEvent(supabaseClient, id);

            return ApiResponse.success(res, { message: 'Evento deletado com sucesso' });
        } catch (error) {
            logger.error('Erro ao deletar evento:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    async getQuotas(req, res) {
        try {
            const { id, empresa_id } = req.params;
            const supabaseClient = req.supabase || supabase;
            const data = await eventService.getQuotas(supabaseClient, id, empresa_id);

            return ApiResponse.success(res, data);
        } catch (error) {
            logger.error('Erro ao buscar quotas:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    async getStats(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;
            const data = await eventService.getStats(supabaseClient, id);

            return ApiResponse.success(res, data);
        } catch (error) {
            logger.error('Erro ao buscar stats do evento:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    async updateQuotas(req, res) {
        try {
            const { id, empresa_id } = req.params;
            const { quotas } = req.body;
            const supabaseClient = req.supabase || supabase;

            await eventService.updateQuotas(supabaseClient, id, empresa_id, quotas);

            return ApiResponse.success(res, { message: 'Cotas atualizadas!' });
        } catch (error) {
            logger.error('Erro ao atualizar quotas:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    async toggleModule(req, res) {
        try {
            const { id: evento_id } = req.params;
            const { module_key, is_enabled } = req.body;

            if (!module_key) {
                return ApiResponse.error(res, 'module_key é obrigatório', 400);
            }

            const supabaseClient = req.supabase || supabase;

            const data = await eventService.toggleModule(supabaseClient, evento_id, module_key, is_enabled);

            return ApiResponse.success(res, data);
        } catch (error) {
            logger.error('Erro ao alternar módulo:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    async listPresets(req, res) {
        try {
            const data = eventService.getPresets();
            return ApiResponse.success(res, data);
        } catch (error) {
            return ApiResponse.error(res, error.message);
        }
    }

    async applyPreset(req, res) {
        try {
            const { id } = req.params;
            const { preset_key } = req.body;
            const supabaseClient = req.supabase || supabase;

            const data = await eventService.applyPreset(supabaseClient, id, preset_key);

            // Alerta crítico de aplicação de preset
            websocketService.emit('system:alert', {
                type: 'PRESET_APPLIED',
                severity: 'info',
                message: `Perfil de Evento '${preset_key}' aplicado em: ${data.nome}`,
                details: { event_id: id }
            }, 'system_admin');

            return ApiResponse.success(res, data);
        } catch (error) {
            logger.error('Erro ao aplicar preset:', error.message);
            return ApiResponse.error(res, error.message);
        }
    }

    /**
     * Obter áreas de acesso de um evento (para seleção durante aprovação de pessoa)
     */
    async getAreas(req, res) {
        try {
            const { id } = req.params;
            const supabaseClient = req.supabase || supabase;

            const { data, error } = await supabaseClient
                .from('evento_areas')
                .select('id, nome_area')
                .eq('evento_id', id)
                .order('nome_area', { ascending: true });

            if (error) throw error;

            return ApiResponse.success(res, {
                data: data || [],
                total: (data || []).length
            });
        } catch (error) {
            logger.error('Erro ao obter áreas do evento:', error);
            return ApiResponse.error(res, error.message);
        }
    }
}

module.exports = new EventoController();
