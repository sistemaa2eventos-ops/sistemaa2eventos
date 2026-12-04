import {
    Event as EventIcon, Place as AreaIcon, FactCheck as RegrasIcon, ViewModule as CredIcon, Article as DocsIcon,
    Watch as PulseiraIcon, Label as EtiquetaIcon, Face as LeitorIcon, Videocam as CameraIcon, DirectionsCar as CarIcon,
    Extension as ComunicacaoIcon, Webhook as WebhookIcon, Tune as GeralIcon, VerifiedUser as PerfisIcon,
    Security as SegurancaIcon, Schedule as CronIcon, Translate as IdiomaIcon, Storage as BancoIcon,
    Description as LogsIcon, TableChart as PlanilhaIcon
} from '@mui/icons-material';

/**
 * Telas de configuração, nos mesmos grupos do menu lateral: um caminho só para cada tela.
 * Usado pela página Configurações e pela moldura das telas /config/* no visual NZT.
 *
 * escopo diz o que a tela grava (conferido no servidor):
 *  - 'evento': só o evento em foco (tabelas com evento_id ou eventos.config)
 *  - 'sistema': todos os eventos (system_settings id=1, perfis, chaves, modelos de câmera)
 *  - 'misto': parte de cada um (ex.: rotinas automáticas, comunicação)
 *  - 'pagina': não é configuração gravada (manuais, auditoria, lista de eventos)
 */
export const GRUPOS_CONFIGURACOES = [
    {
        titulo: 'Evento', itens: [
            { nome: 'Eventos', curto: 'Eventos', texto: 'Criar, ativar e escolher o evento ativo', rota: '/eventos', icone: EventIcon, escopo: 'pagina' },
            { nome: 'Áreas', curto: 'Áreas', texto: 'Áreas de acesso e capacidade', rota: '/config/areas', icone: AreaIcon, escopo: 'evento' },
            { nome: 'Regras de acesso', curto: 'Regras de acesso', texto: 'Anti-passback, saída automática e lotação', rota: '/config/checkin', icone: RegrasIcon, escopo: 'sistema' },
            { nome: 'Credenciamento', curto: 'Credenciamento', texto: 'Campos do formulário de pré-cadastro', rota: '/config/credenciamento', icone: CredIcon, escopo: 'evento' },
            { nome: 'Documentos', curto: 'Documentos', texto: 'Documentos obrigatórios por função', rota: '/config/documentos', icone: DocsIcon, escopo: 'evento' },
            { nome: 'Planilha de participantes', curto: 'Planilha', texto: 'Modelo de importação e exportação das empresas', rota: '/config/planilha', icone: PlanilhaIcon, escopo: 'evento' }
        ]
    },
    {
        titulo: 'Credenciais físicas', itens: [
            { nome: 'Pulseiras', curto: 'Pulseiras', texto: 'Lotes, cores e áreas liberadas', rota: '/config/pulseiras', icone: PulseiraIcon, escopo: 'evento' },
            { nome: 'Etiquetas e crachás', curto: 'Etiquetas e crachás', texto: 'Layout e impressão no check-in', rota: '/config/etiquetas', icone: EtiquetaIcon, escopo: 'evento' }
        ]
    },
    {
        titulo: 'Equipamentos', itens: [
            { nome: 'Leitores e dispositivos', curto: 'Leitores', texto: 'Leitores faciais, agente local e confiança do rosto', rota: '/config/dispositivos', icone: LeitorIcon, escopo: 'evento' },
            { nome: 'Câmeras e IA facial', curto: 'Câmeras e IA', texto: 'Câmeras IP e motor de reconhecimento', rota: '/config/cameras', outrasRotas: ['/config/ia-facial'], icone: CameraIcon, escopo: 'evento' },
            { nome: 'Modelos de câmera', curto: 'Modelos de câmera', texto: 'Endereço RTSP de cada fabricante (câmera nova sem código)', rota: '/config/modelos-camera', icone: CameraIcon, escopo: 'sistema' },
            { nome: 'Manual de equipamentos', curto: 'Manual de equipamentos', texto: 'Guia de bancada, montagem e correção de rede e CFTV', rota: '/manual-equipamentos', icone: DocsIcon, escopo: 'pagina' },
            { nome: 'Manual do PC do evento', curto: 'Manual do PC', texto: 'Instalar, ligar sozinho com o Windows e controlar pelo painel', rota: '/manual-pc-evento', icone: DocsIcon, escopo: 'pagina' },
            { nome: 'Veículos', curto: 'Veículos', texto: 'Leitura de placas', rota: '/config/veiculos', icone: CarIcon, escopo: 'sistema' }
        ]
    },
    {
        titulo: 'Comunicação', itens: [
            { nome: 'Comunicação & Integrações', curto: 'Comunicação', texto: 'E-mail, Telegram, WhatsApp, alertas e Google Drive', rota: '/config/comunicacao', icone: ComunicacaoIcon, escopo: 'misto' },
            { nome: 'Webhooks e chaves de API', curto: 'Webhooks e chaves', texto: 'Integração com outros sistemas', rota: '/config/webhooks', icone: WebhookIcon, escopo: 'sistema' }
        ]
    },
    {
        titulo: 'Sistema', itens: [
            { nome: 'Geral', curto: 'Geral', texto: 'Identidade institucional e limiar de alerta de lotação', rota: '/config/geral', icone: GeralIcon, escopo: 'sistema' },
            { nome: 'Perfis de acesso', curto: 'Perfis de acesso', texto: 'Módulos e tela inicial padrão dos operadores', rota: '/config/permissoes', icone: PerfisIcon, escopo: 'sistema' },
            { nome: 'Segurança', curto: 'Segurança', texto: 'Duração do login, proteções e revogação de sessões', rota: '/config/seguranca', icone: SegurancaIcon, escopo: 'sistema' },
            { nome: 'Rotinas automáticas', curto: 'Rotinas', texto: 'Fechamento do dia e relatório diário', rota: '/config/cron', icone: CronIcon, escopo: 'misto' },
            { nome: 'Idiomas', curto: 'Idiomas', texto: 'Idioma padrão', rota: '/config/idiomas', icone: IdiomaIcon, escopo: 'sistema' },
            { nome: 'Banco de dados', curto: 'Banco de dados', texto: 'Conexão e sincronização', rota: '/config/banco-dados', icone: BancoIcon, escopo: 'sistema' },
            { nome: 'Auditoria e logs', curto: 'Auditoria e logs', texto: 'Ações dos usuários e registros técnicos', rota: '/audit-logs', icone: LogsIcon, escopo: 'pagina' }
        ]
    }
];

/** Grupo e item da rota atual (ou { grupo: null, item: null } para telas fora da lista) */
export const localizarConfiguracao = (caminho) => {
    for (const grupo of GRUPOS_CONFIGURACOES) {
        const item = grupo.itens.find((i) => i.rota === caminho || (i.outrasRotas || []).includes(caminho));
        if (item) return { grupo, item };
    }
    return { grupo: null, item: null };
};
