'use client';

/**
 * Lógica do formulário público de cadastro (estado, consulta do CPF, pré-cadastro, foto, documentos,
 * aceite LGPD e envio). Movida sem mudança de RegistrationForm.tsx para que o visual atual e o visual NZT
 * usem exatamente o mesmo comportamento e o mesmo envio.
 */
import { useState, useEffect, useRef } from 'react';
import api from '@/lib/api';
import { useTranslation } from 'react-i18next';
import { isValidCPF, maskCPF } from '@/utils/validators';

export interface BrandingData {
    evento_nome?: string;
    cor_primaria?: string;
    cor_secundaria?: string;
    logo_url?: string;
    banner_url?: string;
    politica_url?: string;
}

export interface RequiredFieldsConfig {
    nome?: boolean;
    cpf?: boolean;
    email?: boolean;
    nome_mae?: boolean;
    data_nascimento?: boolean;
    funcao?: boolean;
    foto?: boolean;
    documentos?: boolean;
    dias_trabalho?: boolean;
}

export interface TipoDocumento {
    id: string;
    nome: string;
    exige_validade: boolean;
}

/** Regras do evento: o mínimo barra o envio; os da função são pedidos e podem vir depois. */
export interface DocumentosEvento {
    minimo: TipoDocumento[];
    por_funcao: Record<string, TipoDocumento[]>;
    funcoes: string[];
}

export interface RegistrationFormProps {
    token: string;
    company: {
        id: string;
        nome: string;
        vagas: number;
        datas_disponiveis: string[];
        documentos?: DocumentosEvento;
    };
    branding?: BrandingData | null;
    requiredFields?: RequiredFieldsConfig | null;
    preFilledData?: {
        nome?: string;
        cpf?: string;
        email?: string;
        funcao?: string;
    } | null;
}


export interface UploadedDocument {
    name: string;
    type: string;
    base64: string;
    tipo_documento_id?: string;
    label?: string;
    data_validade?: string;
}

export const LIMITE_ARQUIVO = 3 * 1024 * 1024;
// Portal da empresa (login do responsável): documentos da empresa e acompanhamento da equipe
export const PORTAL_EMPRESA_URL = process.env.NEXT_PUBLIC_PORTAL_EMPRESA_URL || 'https://empresa.nzt.app.br';
// Mesma normalização do servidor ("  limpeza " → "LIMPEZA")
const normalizarFuncao = (f: string) => f.trim().replace(/\s+/g, ' ').toUpperCase();

const lerArquivo = (file: File): Promise<string> => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
});

type ApiErrorShape = {
    response?: {
        status?: number;
        data?: {
            error?: string;
        };
    };
};

const asApiError = (error: unknown): ApiErrorShape => {
    if (typeof error === 'object' && error !== null) {
        return error as ApiErrorShape;
    }

    return {};
};

export function useRegistrationForm({ token, company, requiredFields, preFilledData }: RegistrationFormProps) {
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const erroRef = useRef<HTMLDivElement>(null);
    const [success, setSuccess] = useState(false);

    // O aviso fica no topo do formulário: no celular, quem clicou em Enviar lá embaixo não o veria
    useEffect(() => {
        if (error) erroRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [error]);
    const [rawPhoto, setRawPhoto] = useState<string | null>(null);
    // Erros da etapa 1, mostrados abaixo de cada campo
    const [errosCampo, setErrosCampo] = useState<Record<string, string>>({});
    const topoRef = useRef<HTMLFormElement>(null);
    const etapaAnteriorRef = useRef(step);

    // Ao trocar de etapa, volta ao topo do formulário (no celular o botão fica lá embaixo)
    useEffect(() => {
        if (etapaAnteriorRef.current !== step) {
            etapaAnteriorRef.current = step;
            topoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }, [step]);
    const [showLGPDModal, setShowLGPDModal] = useState(false);
    const { t } = useTranslation('common');

    const LGPD_TEXT = `O tratamento de dados pessoais e biometria facial é realizado com a finalidade exclusiva de segurança, identificação em pontos de acesso, prevenção a fraudes e gestão da equipe no evento. Os dados cadastrais e a foto poderão ser visualizados pela empresa contratante responsável pelo seu credenciamento e pela organização do evento, sendo armazenados em ambiente seguro e sem compartilhamento com terceiros para fins comerciais, nos termos da Lei 13.709/2018 (LGPD).`;

    // Helper: campo é obrigatório? nome e cpf = SEMPRE obrigatórios
    const isRequired = (field: keyof RequiredFieldsConfig): boolean => {
        if (field === 'nome' || field === 'cpf') return true; // Travados
        if (!requiredFields) return true; // Sem config = tudo obrigatório (legado)
        return requiredFields[field] !== false;
    };

    // E-mail: só é obrigatório quando o evento marca explicitamente (eventos sem configuração seguem opcional)
    const emailObrigatorio = requiredFields?.email === true;

    // Etapa 1: confere os campos antes de avançar (o botão não envia o formulário, então o "required" do HTML não age)
    const validarEtapa1 = (): boolean => {
        const erros: Record<string, string> = {};
        if (!formData.nome.trim()) erros.nome = 'Preencha o nome completo para continuar.';
        const email = formData.email.trim();
        if (emailObrigatorio && !email) erros.email = 'Preencha o e-mail para continuar.';
        else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.email = 'Confira o e-mail: falta o @ ou o domínio.';
        if (isVisible('data_nascimento') && isRequired('data_nascimento') && !formData.data_nascimento) {
            erros.data_nascimento = 'Preencha a data de nascimento para continuar.';
        }
        if (isVisible('nome_mae') && isRequired('nome_mae') && !formData.nome_mae.trim()) {
            erros.nome_mae = 'Preencha o nome da mãe para continuar.';
        }
        setErrosCampo(erros);
        const primeiro = Object.keys(erros)[0];
        if (primeiro) {
            const el = document.querySelector<HTMLInputElement>(`[name="${primeiro}"]`);
            el?.focus();
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return false;
        }
        return true;
    };

    // Helper: campo deve ser exibido?
    const isVisible = (field: keyof RequiredFieldsConfig): boolean => {
        if (field === 'nome' || field === 'cpf' || field === 'email') return true; // Sempre visíveis
        return isRequired(field);
    };

    const [formData, setFormData] = useState({
        nome: preFilledData?.nome || '',
        cpf: preFilledData?.cpf || '',
        email: preFilledData?.email || '',
        nome_mae: '',
        data_nascimento: '',
        funcao: preFilledData?.funcao || '',
        dias_trabalho: [] as string[],
        foto_base64: null as string | null,
        documentos: [] as UploadedDocument[],
        aceite_lgpd: false
    });

    // Um anexo por tipo de documento pedido (id do tipo → arquivo)
    const [docsPorTipo, setDocsPorTipo] = useState<Record<string, UploadedDocument>>({});
    const [funcaoOutra, setFuncaoOutra] = useState(false);

    // Pré-cadastro da planilha da empresa: com o CPF, os dados enviados pela empresa aparecem para conferir.
    // Achado o pré-cadastro, o CPF fica travado; o resto pode ser corrigido antes de enviar.
    const [preCadastro, setPreCadastro] = useState<'nenhum' | 'buscando' | 'encontrado'>('nenhum');
    const cpfConsultadoRef = useRef('');

    // Entrada pelo link da empresa: instruções → janela do CPF (consulta) → formulário
    const [etapaInicio, setEtapaInicio] = useState<'instrucoes' | 'formulario'>(preFilledData ? 'formulario' : 'instrucoes');
    const [cpfJanelaAberta, setCpfJanelaAberta] = useState(false);
    const [cpfJanela, setCpfJanela] = useState('');
    const [cpfJanelaErro, setCpfJanelaErro] = useState('');
    const [cpfJanelaBuscando, setCpfJanelaBuscando] = useState(false);
    const regrasDocs = company.documentos;
    const funcoesDoEvento = regrasDocs?.funcoes || [];
    const docsMinimos = regrasDocs?.minimo || [];
    const docsDaFuncao = regrasDocs?.por_funcao?.[normalizarFuncao(formData.funcao || '')] || [];

    const anexarPorTipo = async (tipo: TipoDocumento, file: File | undefined) => {
        if (!file) return;
        if (file.size > LIMITE_ARQUIVO) {
            setError(`O arquivo ${file.name} ultrapassa o limite de 3MB.`);
            return;
        }
        const base64 = await lerArquivo(file);
        setDocsPorTipo(prev => ({
            ...prev,
            [tipo.id]: { name: file.name, type: file.type, base64, tipo_documento_id: tipo.id, label: tipo.nome, data_validade: prev[tipo.id]?.data_validade }
        }));
    };


    // Janela do CPF: consulta a planilha uma vez. Achou → preenche nome e função; não achou → formulário do zero;
    // já cadastrado pela empresa → avisa e não abre o formulário.
    const consultarCpfNaJanela = async () => {
        const digitos = cpfJanela.replace(/\D/g, '');
        if (!isValidCPF(digitos)) { setCpfJanelaErro('Digite um CPF válido.'); return; }
        setCpfJanelaBuscando(true);
        setCpfJanelaErro('');
        try {
            const { data } = await api.post(`/public/company/${token.trim()}/pre-cadastro`, { cpf: digitos });
            if (data?.status === 'ja_cadastrado') {
                setCpfJanelaErro('Não foi possível continuar com este CPF. Fale com quem enviou o convite.');
                return;
            }
            cpfConsultadoRef.current = digitos;
            const dados = data?.encontrado ? data.dados || {} : null;
            if (dados) {
                // Só nome e função (o que a planilha traz); o restante a pessoa preenche
                setFormData(prev => ({
                    ...prev,
                    cpf: maskCPF(digitos),
                    nome: dados.nome_completo || prev.nome,
                    funcao: dados.funcao || prev.funcao
                }));
                if (dados.funcao && funcoesDoEvento.length > 0 && !funcoesDoEvento.includes(dados.funcao)) setFuncaoOutra(true);
                setPreCadastro('encontrado');
            } else {
                setFormData(prev => ({ ...prev, cpf: maskCPF(digitos) }));
                setPreCadastro('nenhum');
            }
            setCpfJanelaAberta(false);
            setEtapaInicio('formulario');
        } catch (err) {
            const msg = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
            setCpfJanelaErro(msg || 'Não foi possível consultar agora. Tente de novo.');
        } finally {
            setCpfJanelaBuscando(false);
        }
    };

    // Limpa o que veio da planilha e volta para a janela do CPF
    const descartarPreCadastro = () => {
        cpfConsultadoRef.current = '';
        setPreCadastro('nenhum');
        setFuncaoOutra(false);
        setFormData(prev => ({ ...prev, cpf: '', nome: '', email: '', nome_mae: '', data_nascimento: '', funcao: '' }));
    };

    const corrigirCpf = () => {
        descartarPreCadastro();
        setCpfJanela('');
        setCpfJanelaErro('');
        setEtapaInicio('instrucoes');
        setCpfJanelaAberta(true);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value: rawValue } = e.target;
        if (name === 'cpf') return; // CPF é informado na janela inicial e não muda aqui

        setFormData(prev => ({ ...prev, [name]: rawValue }));
        if (errosCampo[name]) setErrosCampo(prev => { const n = { ...prev }; delete n[name]; return n; });
    };

    const toggleDate = (date: string) => {
        setFormData(prev => {
            const current = prev.dias_trabalho;
            const updated = current.includes(date)
                ? current.filter(d => d !== date)
                : [...current, date];
            return { ...prev, dias_trabalho: updated };
        });
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError('');

        if (step === 1) {
            if (formData.foto_base64 && validarEtapa1()) setStep(2);
            return;
        }

        // Documento mínimo do evento (ex.: RG/CNH): sem ele o cadastro não é enviado
        const faltando = docsMinimos.filter(t => !docsPorTipo[t.id]).map(t => t.nome);
        if (faltando.length) {
            setError(`Anexe ${faltando.length === 1 ? 'o documento' : 'os documentos'} ${faltando.join(' e ')} para enviar o cadastro.`);
            return;
        }
        // Sem o aceite LGPD o cadastro não é enviado (o botão já fica desabilitado; esta é a segunda barreira)
        if (!formData.aceite_lgpd) {
            setError('Aceite os termos LGPD para enviar o cadastro.');
            return;
        }
        setLoading(true);

        try {
            const cleanCpf = formData.cpf.replace(/\D/g, '');
            let photoUrl = '';

            // 1. Obter URL pré-assinada se houver foto
            if (formData.foto_base64) {
                try {
                    const cleanToken = token?.trim();
                    const { data: urlData } = await api.post(`/public/generate-upload-url/${cleanToken}`, {
                        cpf: cleanCpf
                    });

                    if (urlData.success && urlData.uploadUrl) {
                        const base64Data = formData.foto_base64.split(',')[1];
                        const byteCharacters = atob(base64Data);
                        const byteNumbers = new Array(byteCharacters.length);
                        for (let i = 0; i < byteCharacters.length; i++) {
                            byteNumbers[i] = byteCharacters.charCodeAt(i);
                        }
                        const byteArray = new Uint8Array(byteNumbers);
                        const blob = new Blob([byteArray], { type: 'image/jpeg' });

                        const uploadRes = await fetch(urlData.uploadUrl, {
                            method: 'PUT',
                            body: blob,
                            headers: { 'Content-Type': 'image/jpeg' }
                        });

                        if (!uploadRes.ok) {
                            throw new Error('Falha crítica na transmissão da biometria facial.');
                        }

                        photoUrl = urlData.publicUrl || urlData.uploadUrl.split('?')[0];
                    }
                } catch (err: unknown) {
                    // Auditoria: Erro na foto agora é fatal para evitar cadastros sem biometria
                    const msg = err instanceof Error ? err.message : 'Erro ao processar sua foto facial. Tente novamente.';
                    setError(msg);
                    setLoading(false);
                    return;
                }
            } else if (isRequired('foto')) {
                setError('A foto biometria é obrigatória.');
                setLoading(false);
                return;
            }

            // Validação de CPF Real
            if (!isValidCPF(cleanCpf)) {
                setError('O CPF informado é inválido.');
                setLoading(false);
                return;
            }

            const payloadData: {
                nome: string;
                cpf: string;
                email: string;
                nome_mae: string;
                data_nascimento: string;
                funcao: string;
                dias_trabalho: string[];
                foto_base64: string | null;
                documentos: UploadedDocument[];
                aceite_lgpd: boolean;
                foto_url?: string;
            } = {
                ...formData,
                cpf: cleanCpf,
                // Documentos pedidos (com o tipo) + outros anexos livres; só os da função atual
                documentos: [
                    ...[...docsMinimos, ...docsDaFuncao].map(t => docsPorTipo[t.id]).filter(Boolean),
                    ...formData.documentos
                ],
                aceite_lgpd: formData.aceite_lgpd === true  // Só vai true se o aceite foi marcado
            };

            // Se obteve photoUrl via direct upload, remove o base64 gigante do payload
            if (photoUrl) {
                payloadData.foto_url = photoUrl;
                payloadData.foto_base64 = null;
            }

            // 4. Cadastrar
            const cleanToken = token?.trim();
            await api.post(`/public/register/${cleanToken}`, payloadData);

            setSuccess(true);
        } catch (err: unknown) {
            console.error('Registration error:', err);
            const apiError = asApiError(err);
            
            if (apiError.response?.status === 404) {
                setError('Este link de cadastro expirou ou foi revogado. Por favor, solicite um novo convite ao administrador.');
            } else if (apiError.response?.status === 403) {
                setError('Acesso negado. Sua conta pode ter sido bloqueada ou o limite de vagas foi atingido.');
            } else {
                setError(apiError.response?.data?.error || 'Erro ao realizar cadastro. Verifique os campos e tente novamente.');
            }
        } finally {
            setLoading(false);
        }
    };

    return {
        step, setStep, loading, error, setError, erroRef, success, rawPhoto, setRawPhoto, errosCampo, topoRef, showLGPDModal, setShowLGPDModal, t, LGPD_TEXT, isRequired, emailObrigatorio, validarEtapa1, isVisible, formData, setFormData, docsPorTipo, setDocsPorTipo, funcaoOutra, setFuncaoOutra, preCadastro, etapaInicio, cpfJanelaAberta, setCpfJanelaAberta, cpfJanela, setCpfJanela, cpfJanelaErro, setCpfJanelaErro, cpfJanelaBuscando, funcoesDoEvento, docsMinimos, docsDaFuncao, anexarPorTipo, consultarCpfNaJanela, corrigirCpf, handleInputChange, toggleDate, handleSubmit
    };
}

export type RegistrationFormState = ReturnType<typeof useRegistrationForm>;
