/**
 * Modelos prontos de crachás, credenciais e etiquetas.
 *
 * Desenhados em milímetros e pontos reais, dentro da margem de segurança de 3 mm e com cores de
 * impressão fixas (alto contraste: térmica, PVC e adesivo). O layout guarda "px do editor"
 * (3 px = 1 mm), então os helpers abaixo convertem. Nunca usar cores do tema do painel aqui.
 */

const PX = 3; // px do editor por mm
const mm = (v) => Math.round(v * PX * 100) / 100;
const pt = (v) => Math.round((v / (72 / 25.4)) * PX * 100) / 100;

/** Monta a lista do fundo para a frente: [tipo, x, y, largura, altura (mm), propriedades]. */
const montar = (prefixo, itens) => itens.map(([type, x, y, w, h, props = {}], i) => {
    const el = { id: `${prefixo}_${i + 1}`, type, x: mm(x), y: mm(y), width: mm(w), height: mm(h), zIndex: 10 + i, ...props };
    if (props.fontPt != null) { el.fontSize = pt(props.fontPt); delete el.fontPt; }
    for (const campo of ['borderWidth', 'borderRadius', 'padding', 'letterSpacing']) {
        if (props[`${campo}Mm`] != null) { el[campo] = mm(props[`${campo}Mm`]); delete el[`${campo}Mm`]; }
    }
    return el;
});

const texto = (content, fontPt, extra = {}) => ({ content, fontPt, fontFamily: 'arial', color: '#000000', textAlign: 'center', verticalAlign: 'middle', autoAjuste: true, ...extra });
const titulo = (content, fontPt, extra = {}) => texto(content, fontPt, { fontWeight: 'bold', textTransform: 'uppercase', ...extra });
const faixa = (cor) => ({ forma: 'retangulo', backgroundColor: cor, borderWidth: 0 });

const AZUL = '#1E3A8A';
const GRAFITE = '#374151';
const ESCURO = '#111827';

export const MODELOS_SISTEMA = [
    {
        id: 'cr80v_classico',
        nome: 'Crachá PVC vertical · clássico',
        categoria: 'cracha',
        descricao: 'Faixa com o evento, foto 24 × 30 mm, nome, função, empresa e QR de acesso.',
        papel_config: { layout: 'cr80_vertical', width: 54, height: 86, corFundo: '#FFFFFF', margem_mm: 3 },
        elementos: montar('cv', [
            ['shape', 0, 0, 54, 13, { ...faixa(AZUL), nome: 'Faixa do topo' }],
            ['text', 3, 3, 48, 7, titulo('{evento}', 9, { color: '#FFFFFF', nome: 'Evento' })],
            ['foto', 15, 16, 24, 30, { content: '{foto_url}', borderRadiusMm: 2, borderWidthMm: 0.4, borderColor: AZUL, objectFit: 'cover' }],
            ['text', 3, 48, 48, 8, titulo('{nome_pessoa}', 16, { nome: 'Nome' })],
            ['text', 3, 56, 48, 5, titulo('{funcao}', 8.5, { fontWeight: 600, color: AZUL, nome: 'Função' })],
            ['text', 3, 61.5, 48, 4.5, texto('{empresa}', 7.5, { color: GRAFITE, nome: 'Empresa' })],
            ['qrcode', 19, 67, 16, 16, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }]
        ])
    },
    {
        id: 'cr80v_faixa_funcao',
        nome: 'Crachá PVC vertical · faixa de função',
        categoria: 'cracha',
        descricao: 'Foto redonda e faixa colorida no rodapé com a função: a portaria identifica de longe.',
        papel_config: { layout: 'cr80_vertical', width: 54, height: 86, corFundo: '#FFFFFF', margem_mm: 3 },
        elementos: montar('cf', [
            ['foto', 14, 5, 26, 26, { content: '{foto_url}', circular: true, borderWidthMm: 0.5, borderColor: ESCURO, objectFit: 'cover' }],
            ['text', 3, 33, 48, 8, titulo('{nome_pessoa}', 15, { nome: 'Nome' })],
            ['text', 3, 41, 48, 5, texto('{empresa}', 8, { color: GRAFITE, nome: 'Empresa' })],
            ['qrcode', 19, 48, 17, 17, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }],
            ['text', 0, 69, 54, 17, titulo('{funcao}', 13, { color: '#FFFFFF', backgroundColor: '#B91C1C', paddingMm: 2, nome: 'Faixa da função' })]
        ])
    },
    {
        id: 'cr80h_lateral',
        nome: 'Crachá PVC horizontal',
        categoria: 'cracha',
        descricao: 'Foto à esquerda, dados ao centro e QR à direita. Barra lateral com a cor do evento.',
        papel_config: { layout: 'cr80_horizontal', width: 86, height: 54, corFundo: '#FFFFFF', margem_mm: 3 },
        elementos: montar('ch', [
            ['shape', 0, 0, 4, 54, { ...faixa(AZUL), nome: 'Barra lateral' }],
            ['foto', 8, 6, 24, 30, { content: '{foto_url}', borderRadiusMm: 2, borderWidthMm: 0.4, borderColor: AZUL, objectFit: 'cover' }],
            ['text', 36, 6, 47, 8, titulo('{nome_pessoa}', 14, { textAlign: 'left', nome: 'Nome' })],
            ['text', 36, 14.5, 47, 5, titulo('{funcao}', 8.5, { textAlign: 'left', fontWeight: 600, color: AZUL, nome: 'Função' })],
            ['text', 36, 20, 47, 4.5, texto('{empresa}', 7.5, { textAlign: 'left', color: GRAFITE, nome: 'Empresa' })],
            ['line', 36, 27, 27, 1, { borderColor: '#9CA3AF', borderWidthMm: 0.3 }],
            ['text', 8, 40, 52, 6, titulo('{evento}', 8, { textAlign: 'left', color: GRAFITE, nome: 'Evento' })],
            ['qrcode', 66, 31, 17, 17, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }]
        ])
    },
    {
        id: 'credencial_100x150',
        nome: 'Credencial 100 × 150 mm (Zebra)',
        categoria: 'credencial',
        descricao: 'Cabeçalho escuro, foto grande, nome em destaque, QR de 30 mm e número da pulseira.',
        papel_config: { layout: 'zebra_tlp2844', width: 100, height: 150, corFundo: '#FFFFFF', margem_mm: 3 },
        elementos: montar('cz', [
            ['shape', 0, 0, 100, 22, { ...faixa(ESCURO), nome: 'Cabeçalho' }],
            ['text', 5, 3.5, 90, 10, titulo('{evento}', 16, { color: '#FFFFFF', nome: 'Evento' })],
            ['text', 5, 13.5, 90, 6, texto('CREDENCIAL', 9, { color: '#FFFFFF', letterSpacingMm: 0.8, autoAjuste: false })],
            ['foto', 30, 27, 40, 48, { content: '{foto_url}', borderRadiusMm: 3, borderWidthMm: 0.5, borderColor: ESCURO, objectFit: 'cover' }],
            ['text', 5, 78, 90, 12, titulo('{nome_pessoa}', 24, { nome: 'Nome' })],
            ['text', 5, 90, 90, 7, titulo('{funcao}', 13, { fontWeight: 600, color: AZUL, nome: 'Função' })],
            ['text', 5, 97, 90, 6, texto('{empresa}', 10, { color: GRAFITE, nome: 'Empresa' })],
            ['qrcode', 35, 106, 30, 30, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }],
            ['text', 5, 139, 90, 6, texto('Pulseira {pulseira}', 9, { color: GRAFITE, nome: 'Pulseira' })]
        ])
    },
    {
        id: 'festival_100x140',
        nome: 'Credencial festival 100 × 140 mm',
        categoria: 'credencial',
        descricao: 'Selo grande com a função, foto, QR e código de barras da pulseira lado a lado.',
        papel_config: { layout: 'festival_100x140', width: 100, height: 140, corFundo: '#FFFFFF', margem_mm: 3 },
        elementos: montar('fe', [
            ['shape', 0, 0, 100, 16, { ...faixa('#6D28D9'), nome: 'Faixa do topo' }],
            ['text', 4, 3, 92, 10, titulo('{evento}', 15, { color: '#FFFFFF', nome: 'Evento' })],
            ['text', 4, 19, 92, 11, titulo('{nome_pessoa}', 22, { nome: 'Nome' })],
            ['text', 4, 30, 92, 6, texto('{empresa}', 10, { color: GRAFITE, nome: 'Empresa' })],
            ['foto', 32, 39, 36, 44, { content: '{foto_url}', borderRadiusMm: 3, borderWidthMm: 0.5, borderColor: '#6D28D9', objectFit: 'cover' }],
            ['text', 10, 87, 80, 12, titulo('{funcao}', 16, { color: '#FFFFFF', backgroundColor: '#6D28D9', borderRadiusMm: 6, paddingMm: 2, nome: 'Selo da função' })],
            ['qrcode', 6, 104, 30, 30, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }],
            ['barcode', 42, 107, 52, 24, { content: '{pulseira}', exibirTexto: true, color: '#000000' }]
        ])
    },
    {
        id: 'adesiva_100x50',
        nome: 'Etiqueta adesiva 100 × 50 mm',
        categoria: 'etiqueta',
        descricao: 'Nome, função e empresa à esquerda; QR à direita; código de barras da pulseira embaixo.',
        papel_config: { layout: 'adesiva_100x50', width: 100, height: 50, corFundo: '#FFFFFF', margem_mm: 3 },
        elementos: montar('ad', [
            ['text', 4, 4, 62, 10, titulo('{nome_pessoa}', 18, { textAlign: 'left', nome: 'Nome' })],
            ['text', 4, 14.5, 62, 6, titulo('{funcao}', 10, { textAlign: 'left', fontWeight: 600, color: GRAFITE, nome: 'Função' })],
            ['text', 4, 20.5, 62, 5, texto('{empresa}', 9, { textAlign: 'left', color: GRAFITE, nome: 'Empresa' })],
            ['barcode', 4, 28, 58, 18, { content: '{pulseira}', exibirTexto: true, color: '#000000' }],
            ['qrcode', 70, 6, 26, 26, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }],
            ['text', 68, 35, 29, 6, titulo('{evento}', 7, { color: GRAFITE, nome: 'Evento' })]
        ])
    },
    {
        id: 'pequena_60x40',
        nome: 'Etiqueta pequena 60 × 40 mm',
        categoria: 'etiqueta',
        descricao: 'Só o essencial: nome, função e QR de acesso. Boa para pulseira de papel ou adesivo.',
        papel_config: { layout: 'pequena_60x40', width: 60, height: 40, corFundo: '#FFFFFF', margem_mm: 2 },
        elementos: montar('pq', [
            ['text', 3, 2.5, 54, 8, titulo('{nome_pessoa}', 13, { nome: 'Nome' })],
            ['text', 3, 10.5, 54, 5, titulo('{funcao}', 8, { fontWeight: 600, color: GRAFITE, nome: 'Função' })],
            ['qrcode', 21, 17, 18, 18, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }]
        ])
    },
    {
        id: 'termica_pb_100x150',
        nome: 'Credencial térmica só preto 100 × 150 mm',
        categoria: 'credencial',
        descricao: 'Sem foto e sem cor: feita para impressora térmica. Moldura, função em tarja preta, QR e barras.',
        papel_config: { layout: 'zebra_tlp2844', width: 100, height: 150, corFundo: '#FFFFFF', margem_mm: 3 },
        elementos: montar('tp', [
            ['shape', 3, 3, 94, 144, { forma: 'retangulo', semPreenchimento: true, borderWidthMm: 0.6, borderColor: '#000000', borderRadiusMm: 3, nome: 'Moldura' }],
            ['text', 8, 8, 84, 8, titulo('{evento}', 12, { nome: 'Evento' })],
            ['line', 8, 18, 84, 1, { borderColor: '#000000', borderWidthMm: 0.4 }],
            ['text', 8, 23, 84, 14, titulo('{nome_pessoa}', 26, { nome: 'Nome' })],
            ['text', 8, 39, 84, 10, titulo('{funcao}', 14, { color: '#FFFFFF', backgroundColor: '#000000', borderRadiusMm: 1.5, nome: 'Tarja da função' })],
            ['text', 8, 51, 84, 6, texto('{empresa}', 11, { nome: 'Empresa' })],
            ['qrcode', 30, 61, 40, 40, { content: '{qr_code}', color: '#000000', lockAspectRatio: true }],
            ['barcode', 15, 105, 70, 24, { content: '{pulseira}', exibirTexto: true, color: '#000000' }],
            ['text', 8, 132, 84, 6, texto('CPF {cpf_parcial}', 9, { nome: 'CPF parcial' })]
        ])
    }
];

const LOCAL_STORAGE_KEY = 'nzt_modelos_etiquetas_personalizados';

export const lerModelosSalvos = () => {
    try {
        const salvos = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '[]');
        return Array.isArray(salvos) ? salvos : [];
    } catch {
        return [];
    }
};

export const salvarModeloPersonalizado = (nome, descricao, papel_config, elementos) => {
    const novos = lerModelosSalvos();
    const novoModelo = {
        id: `custom_${Date.now()}`,
        nome: nome || 'Meu Modelo Personalizado',
        categoria: 'personalizado',
        descricao: descricao || 'Modelo criado e salvo pelo usuário.',
        dataCriacao: new Date().toLocaleDateString('pt-BR'),
        papel_config: { ...papel_config },
        elementos: [...elementos]
    };
    novos.unshift(novoModelo);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(novos));
    return novoModelo;
};

export const excluirModeloPersonalizado = (id) => {
    const atuais = lerModelosSalvos().filter(m => m.id !== id);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(atuais));
    return atuais;
};
