const { supabase } = require('../../config/supabase');
const logger = require('../../services/logger');
const { normalizarFuncao } = require('./documentoRequisitos.service');
const empresaResumo = require('./empresaResumo.service');
const { buscarTodos } = require('../../utils/buscarTodos');

/**
 * Regra de remuneração padrão e regras por função ({ "FUNÇÃO": regra_id }), normalizadas.
 * Só devolve o que veio no corpo (atualização parcial não apaga o que já existe).
 */
function camposRemuneracao({ regra_remuneracao_id, regras_por_funcao } = {}) {
    const out = {};
    if (regra_remuneracao_id !== undefined) out.regra_remuneracao_id = regra_remuneracao_id || null;
    if (regras_por_funcao !== undefined) {
        const limpo = {};
        Object.entries(regras_por_funcao || {}).forEach(([funcao, regraId]) => {
            const f = normalizarFuncao(funcao);
            if (f && regraId) limpo[f] = regraId;
        });
        out.regras_por_funcao = limpo;
    }
    return out;
}

/**
 * Evento da requisição (requireEvent). Toda operação por id é limitada a ele: o cliente de serviço
 * ignora RLS, então sem este filtro um usuário de um evento alcançaria empresas de outro.
 */
function eventoDaRequisicao(req, res) {
    const eventoId = req.event?.id;
    if (!eventoId) {
        res.status(400).json({ error: 'Selecione um evento para continuar.' });
        return null;
    }
    return eventoId;
}

// Termo de busca vai dentro de um filtro .or() do PostgREST: vírgula, parênteses e ponto mudariam o filtro
const termoSeguro = (q) => String(q || '').replace(/[,()*%\\.:]/g, ' ').trim().slice(0, 100);

class EmpresaController {
    async list(req, res) {
        try {
            const eventoId = req.event?.id;
            if (!eventoId) return res.status(400).json({ error: 'Selecione um evento para continuar.' });

            let query = supabase
                .from('empresas')
                .select('*')
                .eq('evento_id', eventoId);

            // Busca opcional da tela de Empresas; sem ela a lista sai inteira (cadastro de pessoas e veículos usam assim)
            const termo = termoSeguro(req.query.search);
            if (termo) {
                query = query.or(`nome.ilike.%${termo}%,cnpj.ilike.%${termo}%,responsavel.ilike.%${termo}%`);
            }

            const { data, error } = await query;

            if (error) throw error;
            res.json({ success: true, data });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

    async search(req, res) {
        try {
            const { q } = req.query;
            const evId = req.event?.id;
            if (!evId) return res.status(400).json({ error: 'Selecione um evento para continuar.' });

            let query = supabase.from('empresas').select('*').eq('evento_id', evId);

            const termo = termoSeguro(q);
            if (termo) {
                query = query.or(`nome.ilike.%${termo}%,cnpj.ilike.%${termo}%`);
            }

            const { data, error } = await query.limit(50);
            if (error) throw error;

            res.json({ success: true, data });
        } catch (error) {
            logger.error('Erro na busca de empresas:', error);
            res.status(500).json({ error: 'Erro interno ao realizar busca' });
        }
    }

    async create(req, res) {
        try {
            const { nome, cnpj, servico, email, email_convite, responsavel, telefone } = req.body;
            
            // Só o evento validado pelo requireEvent: corpo e cabeçalho não escolhem outro evento
            const evento_id = req.event?.id;

            if (!evento_id) {
                return res.status(400).json({ error: 'Falta vincular evento ativo para criar empresa.' });
            }

            const token = require('crypto').randomUUID();
            const emailPrincipal = email || email_convite || '';

            const { data, error } = await supabase
                .from('empresas')
                .insert([{
                    nome,
                    cnpj,
                    servico,
                    email: emailPrincipal,
                    telefone: telefone || null,
                    responsavel,
                    evento_id,
                    max_colaboradores: req.body.max_colaboradores || 0,
                    datas_presenca: req.body.datas_presenca || [],
                    observacao: req.body.observacao || '',
                    ...camposRemuneracao(req.body),
                    registration_token: token,
                    created_by: req.user?.id
                }])
                .select();

            if (error) throw error;
            const novaEmpresa = data[0];

            // Se houver e-mail cadastrado para o responsável, envia automaticamente o convite com os 2 links (colaboradores + documentação da empresa)
            const emailDestino = (email_convite || email || '').trim();
            if (emailDestino && novaEmpresa?.registration_token) {
                const portalBase = (process.env.PUBLIC_PORTAL_URL || 'https://cadastro.nzt.app.br').replace(/\/+$/, '');
                const linkEquipe = `${portalBase}/register/${novaEmpresa.registration_token}`;
                const emailService = require('../../services/emailService');
                // Empresa nova com e-mail do responsável: a chave do portal nasce agora e vai no convite
                (async () => {
                    let acesso = null;
                    if (novaEmpresa.email) {
                        acesso = await require('../portalEmpresa/portalEmpresaAdmin.service')
                            .gerarChave(evento_id, novaEmpresa.id).catch(() => null);
                    }
                    await emailService.sendCompanyInvite(
                        emailDestino,
                        novaEmpresa.nome,
                        linkEquipe,
                        acesso,
                        novaEmpresa.responsavel,
                        req.event?.nome || null
                    );
                })().catch(err => logger.warn(`⚠️ [EmpresaCreate] Falha ao enviar e-mail de convite automático: ${err.message}`));
            }

            res.status(201).json({ success: true, data: novaEmpresa });
        } catch (error) {
            logger.error('Erro ao criar empresa:', error.message);
            res.status(500).json({ error: error.message });
        }
    }

    // Buscar empresa por ID
    async getById(req, res) {
        try {
            const { id } = req.params;
            const eventoId = eventoDaRequisicao(req, res);
            if (!eventoId) return;
            const { data, error } = await supabase
                .from('empresas')
                .select('*')
                .eq('id', id)
                .eq('evento_id', eventoId)
                .maybeSingle();
            if (error) throw error;
            if (!data) return res.status(404).json({ error: 'Empresa não encontrada neste evento.' });
            res.json({ success: true, data });
        } catch (error) {
            logger.error('Erro ao buscar empresa:', error);
            res.status(500).json({ error: error.message });
        }
    }

    // Participantes da empresa no evento, com o movimento de hoje e a situação documental de cada um
    async participantesResumo(req, res) {
        try {
            const { id } = req.params;
            const eventoId = eventoDaRequisicao(req, res);
            if (!eventoId) return;
            const { data: empresa, error } = await supabase
                .from('empresas').select('id, nome').eq('id', id).eq('evento_id', eventoId).maybeSingle();
            if (error) throw error;
            if (!empresa) return res.status(404).json({ error: 'Empresa não encontrada neste evento.' });
            const resultado = await empresaResumo.resumoParticipantes(eventoId, id);
            res.json({ success: true, data: { empresa, ...resultado } });
        } catch (error) {
            logger.error('Erro ao montar resumo de participantes da empresa:', error);
            res.status(500).json({ error: 'Erro ao carregar os participantes da empresa.' });
        }
    }

    // Atualizar empresa
    async update(req, res) {
        try {
            const { id } = req.params;
            const camposPermitidos = [
                'nome', 'cnpj', 'servico', 'tipo_operacao', 'email',
                'responsavel', 'responsavel_legal', 'telefone',
                'max_colaboradores', 'datas_presenca', 'observacao', 'ativo'
            ];
            const filtrados = {};
            camposPermitidos.forEach(campo => {
                if (req.body[campo] !== undefined) filtrados[campo] = req.body[campo];
            });
            if (!filtrados.email && req.body.email_convite) {
                filtrados.email = req.body.email_convite;
            }
            const updates = { ...filtrados, ...camposRemuneracao(req.body) };
            const eventoId = eventoDaRequisicao(req, res);
            if (!eventoId) return;
            const { data, error } = await supabase
                .from('empresas')
                .update(updates)
                .eq('id', id)
                .eq('evento_id', eventoId)
                .select();
            if (error) throw error;
            if (!data?.length) return res.status(404).json({ error: 'Empresa não encontrada neste evento.' });
            res.json({ success: true, data: data[0] });
        } catch (error) {
            logger.error('Erro ao atualizar empresa:', error);
            res.status(500).json({ error: error.message });
        }
    }

    // Deletar empresa (recusa se houver participante vinculado)
    async delete(req, res) {
        try {
            const { id } = req.params;
            const eventoId = eventoDaRequisicao(req, res);
            if (!eventoId) return;

            // Participantes pelo vínculo direto (pessoas.empresa_id) e pelo vínculo do evento (pivô).
            // Erro na contagem vira 500: sem saber quantos há, não exclui.
            const [porEmpresa, porPivo] = await Promise.all([
                buscarTodos(supabase.from('pessoas').select('id').eq('empresa_id', id)),
                buscarTodos(supabase.from('pessoa_evento_empresa').select('pessoa_id').eq('empresa_id', id))
            ]);
            if (porEmpresa.error) throw porEmpresa.error;
            if (porPivo.error) throw porPivo.error;
            const participantes = new Set([
                ...(porEmpresa.data || []).map(p => p.id),
                ...(porPivo.data || []).map(v => v.pessoa_id)
            ].filter(Boolean));
            if (participantes.size > 0) {
                const n = participantes.size;
                return res.status(409).json({
                    error: `Esta empresa tem ${n} participante(s) vinculado(s). Remova ou transfira os participantes antes de excluir.`
                });
            }

            const { data, error } = await supabase
                .from('empresas')
                .delete()
                .eq('id', id)
                .eq('evento_id', eventoId)
                .select('id');
            if (error) throw error;
            if (!data?.length) return res.status(404).json({ error: 'Empresa não encontrada neste evento.' });
            res.json({ success: true, message: 'Empresa deletada com sucesso' });
        } catch (error) {
            logger.error('Erro ao deletar empresa:', error);
            res.status(500).json({ error: error.message });
        }
    }

    /**
     * Gerar novo link de cadastro para a empresa
     */
    async refreshToken(req, res) {
        try {
            const { id } = req.params;
            const eventoId = eventoDaRequisicao(req, res);
            if (!eventoId) return;
            const newToken = require('crypto').randomUUID();

            const { data, error } = await supabase
                .from('empresas')
                .update({ registration_token: newToken })
                .eq('id', id)
                .eq('evento_id', eventoId)
                .select()
                .maybeSingle();

            if (error) throw error;
            if (!data) return res.status(404).json({ error: 'Empresa não encontrada neste evento.' });
            res.json({ success: true, token: newToken, data });
        } catch (error) {
            res.status(500).json({ error: 'Erro ao gerar token' });
        }
    }

    /**
     * Enviar convite por e-mail para o responsável da empresa (com link de colaboradores + link de documentação da empresa)
     */
    async sendInviteEmail(req, res) {
        try {
            const { id } = req.params;
            const eventoId = eventoDaRequisicao(req, res);
            if (!eventoId) return;
            const { data: empresa, error } = await supabase
                .from('empresas')
                .select('*, eventos(nome)')
                .eq('id', id)
                .eq('evento_id', eventoId)
                .maybeSingle();

            if (error || !empresa) {
                return res.status(404).json({ error: 'Empresa não encontrada.' });
            }

            // Destino sempre o e-mail cadastrado da empresa (req.body.email é ignorado)
            const emailDestino = (empresa.email || '').trim();
            if (!emailDestino) {
                return res.status(400).json({ error: 'Esta empresa não possui e-mail cadastrado. Informe um e-mail no cadastro da empresa.' });
            }

            let token = empresa.registration_token;
            if (!token) {
                token = require('crypto').randomUUID();
                await supabase.from('empresas').update({ registration_token: token }).eq('id', id).eq('evento_id', eventoId);
            }

            const portalBase = (process.env.PUBLIC_PORTAL_URL || 'https://cadastro.nzt.app.br').replace(/\/+$/, '');
            const linkEquipe = `${portalBase}/register/${token}`;

            // Portal da empresa: login (e-mail do responsável) + chave; sem chave ainda, gera agora
            const portalAdmin = require('../portalEmpresa/portalEmpresaAdmin.service');
            let acesso = await portalAdmin.obterAcesso(eventoId, id);
            if (!acesso.chave && acesso.login) acesso = await portalAdmin.gerarChave(eventoId, id);

            const emailService = require('../../services/emailService');
            const enviado = await emailService.sendCompanyInvite(
                emailDestino,
                empresa.nome,
                linkEquipe,
                acesso.chave ? acesso : null,
                empresa.responsavel,
                empresa.eventos?.nome || req.event?.nome || null
            );

            if (!enviado) {
                return res.status(502).json({ error: 'Não foi possível enviar o e-mail pelo servidor SMTP. Verifique as configurações de e-mail.' });
            }

            res.json({
                success: true,
                message: `Convite enviado com sucesso para ${emailDestino}!`,
                link: linkEquipe,
                portal_url: acesso.url
            });
        } catch (error) {
            logger.error('Erro ao enviar convite por e-mail:', error);
            res.status(500).json({ error: 'Erro ao enviar convite por e-mail.' });
        }
    }
}

module.exports = new EmpresaController();
