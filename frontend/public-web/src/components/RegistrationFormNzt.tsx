'use client';

import { useState } from 'react';
import PhotoCapture from './PhotoCapture';
import PhotoEditor from './PhotoEditor';
import { maskCPF } from '@/utils/validators';
import { useRegistrationForm, PORTAL_EMPRESA_URL, type RegistrationFormProps } from './useRegistrationForm';
import s from './cadastro-nzt.module.css';

/**
 * Formulário público no visual NZT (modelo D; telas 05 e 06 do guia).
 * Comportamento e envio são os do formulário atual: tudo vem de useRegistrationForm (mesma consulta de CPF,
 * mesmo pré-cadastro, mesma foto, mesmos documentos, mesmo aceite e o mesmo POST /public/register).
 * Só a apresentação muda: CPF → Seus dados → Foto do rosto → Função e dias → Revisão → Enviado.
 */

const ETAPAS = ['Seus dados', 'Foto do rosto', 'Função e dias', 'Revisão'];

const iniciais = (nome = '') => nome.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || 'E';
const dataCurta = (iso: string, ano = false) => {
    const [a, m, d] = iso.slice(0, 10).split('-');
    return ano ? `${d}/${m}/${a}` : `${d}/${m}`;
};
const diaDaSemana = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

export default function RegistrationFormNzt(props: RegistrationFormProps & { tema?: 'claro' | 'escuro' | null }) {
    const { company, branding, preFilledData, tema } = props;
    const f = useRegistrationForm(props);
    const {
        setStep, loading, error, erroRef, success, rawPhoto, setRawPhoto, errosCampo, topoRef, showLGPDModal, setShowLGPDModal,
        LGPD_TEXT, isRequired, emailObrigatorio, validarEtapa1, isVisible, formData, setFormData, docsPorTipo, setDocsPorTipo,
        funcaoOutra, setFuncaoOutra, preCadastro, etapaInicio, cpfJanela, setCpfJanela, cpfJanelaErro, setCpfJanelaErro,
        cpfJanelaBuscando, funcoesDoEvento, docsMinimos, docsDaFuncao, anexarPorTipo, consultarCpfNaJanela, corrigirCpf,
        handleInputChange, toggleDate, handleSubmit
    } = f;

    // Etapa da tela (1 a 4). O envio usa a etapa 2 do hook (a de hoje): as etapas 3 e 4 ficam nela.
    const [etapa, setEtapa] = useState(1);
    const [avisoEtapa, setAvisoEtapa] = useState('');
    const irPara = (n: number) => {
        setAvisoEtapa('');
        setEtapa(n);
        setStep(n >= 3 ? 2 : 1);
        topoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    // "Trocar" o CPF volta tudo para o início (o hook limpa os dados) e a tela recomeça na etapa 1
    const trocarCpf = () => { setAvisoEtapa(''); setEtapa(1); corrigirCpf(); };

    const datas = company.datas_disponiveis || [];
    const periodo = datas.length ? (datas.length === 1 ? dataCurta(datas[0], true) : `${dataCurta(datas[0])} a ${dataCurta(datas[datas.length - 1], true)}`) : null;
    const nomeEvento = branding?.evento_nome || 'Cadastro';
    const docsFaltando = docsMinimos.filter((t) => !docsPorTipo[t.id]).map((t) => t.nome);
    const podeEnviar = !loading && formData.dias_trabalho.length > 0 && formData.aceite_lgpd;

    const avancar = () => {
        if (etapa === 1) { if (validarEtapa1()) irPara(2); return; }
        if (etapa === 2) {
            if (!formData.foto_base64) { setAvisoEtapa('Tire ou envie a foto do rosto para continuar.'); return; }
            irPara(3);
            return;
        }
        if (etapa === 3) {
            const falta = [
                isRequired('funcao') && isVisible('funcao') && !formData.funcao.trim() ? 'escolha a função' : null,
                docsFaltando.length ? `anexe ${docsFaltando.join(' e ')}` : null,
                formData.dias_trabalho.length === 0 ? 'escolha pelo menos um dia' : null,
                !formData.aceite_lgpd ? 'aceite o termo de uso dos dados' : null
            ].filter(Boolean);
            if (falta.length) { setAvisoEtapa(`Para continuar, ${falta.join(', ')}.`); return; }
            irPara(4);
        }
    };

    // Enter em qualquer campo avança a etapa; só a Revisão envia (com o handleSubmit de hoje)
    const aoEnviar = (e: React.FormEvent<HTMLFormElement>) => {
        if (etapa < 4) { e.preventDefault(); avancar(); return; }
        handleSubmit(e);
    };

    const tituloEtapa = (
        <>
            <ol className={s.etapas} aria-label="Etapas do cadastro">
                {ETAPAS.map((rotulo, i) => (
                    <li key={rotulo} aria-current={etapa === i + 1 ? 'step' : undefined}
                        className={`${s.etapa} ${etapa === i + 1 ? s.etapaAtual : ''} ${etapa > i + 1 ? s.etapaFeita : ''}`}>
                        <span>{i + 1}</span>{rotulo}
                    </li>
                ))}
            </ol>
            <h2 className={s.titulo}>{ETAPAS[etapa - 1]}</h2>
        </>
    );

    let conteudo: React.ReactNode;
    if (success) {
        conteudo = (
            <div role="status">
                <h2 className={s.titulo} style={{ marginTop: 0 }}>Cadastro enviado</h2>
                <p style={{ margin: 0 }}>Seus dados e documentos foram enviados e agora estão em análise pela {company.nome} e pela organização do evento.</p>
                <p className={s.apagado}>Seus dados estão protegidos pela LGPD.</p>
            </div>
        );
    } else if (etapaInicio === 'instrucoes') {
        // Etapa CPF: a mesma consulta da janela de hoje, aqui direto no cartão
        conteudo = (
            <div>
                <h2 className={s.titulo} style={{ marginTop: 0 }}>Comece pelo seu CPF</h2>
                <p className={s.apagado} style={{ marginTop: -8 }}>Se a {company.nome} já enviou os seus dados, o nome e a função aparecem preenchidos.</p>
                <div className={s.campo}>
                    <label className={s.rotulo} htmlFor="cpf-inicio">CPF</label>
                    <input id="cpf-inicio" className={s.entrada} autoFocus inputMode="numeric" value={cpfJanela}
                        onChange={(e) => { setCpfJanela(maskCPF(e.target.value)); setCpfJanelaErro(''); }}
                        onKeyDown={(e) => { if (e.key === 'Enter' && cpfJanela.replace(/\D/g, '').length === 11 && !cpfJanelaBuscando) consultarCpfNaJanela(); }}
                        placeholder="000.000.000-00" aria-invalid={!!cpfJanelaErro} aria-describedby="cpf-inicio-ajuda" />
                    {cpfJanelaErro
                        ? <p role="alert" className={s.erroCampo}>{cpfJanelaErro}</p>
                        : <p id="cpf-inicio-ajuda" className={s.ajuda}>Use o CPF do seu documento. Pode digitar só os números.</p>}
                </div>
                <button type="button" className={`${s.botao} ${s.principal} ${s.largo}`} onClick={consultarCpfNaJanela}
                    disabled={cpfJanelaBuscando || cpfJanela.replace(/\D/g, '').length !== 11}>
                    {cpfJanelaBuscando ? 'Procurando…' : 'Continuar'}
                </button>
            </div>
        );
    } else {
        conteudo = (
            <form ref={topoRef} onSubmit={aoEnviar} noValidate style={{ scrollMarginTop: 16 }}>
                {tituloEtapa}
                {error && <div ref={erroRef} role="alert" className={`${s.aviso} ${s.avisoErro}`}>{error}</div>}
                {avisoEtapa && <div role="alert" className={`${s.aviso} ${s.avisoErro}`}>{avisoEtapa}</div>}

                {etapa === 1 && (
                    <>
                        <div className={s.campo}>
                            <label className={s.rotulo} htmlFor="cpf">CPF</label>
                            <div className={s.linha}>
                                <input id="cpf" name="cpf" className={s.entrada} value={formData.cpf} readOnly onChange={handleInputChange} />
                                {!preFilledData && <button type="button" className={s.botao} onClick={trocarCpf}>Trocar</button>}
                            </div>
                            {preCadastro === 'encontrado' && (
                                <div role="status" className={`${s.aviso} ${s.avisoOk}`} style={{ margin: '4px 0 0' }}>
                                    <strong>Encontramos o seu nome e a sua função</strong> enviados pela {company.nome}. Confira e preencha o restante.
                                </div>
                            )}
                        </div>
                        <div className={s.campo}>
                            <label className={s.rotulo} htmlFor="nome">Nome completo</label>
                            <input id="nome" name="nome" className={s.entrada} value={formData.nome} onChange={handleInputChange}
                                readOnly={!!preFilledData?.nome} placeholder="Nome completo como está no documento"
                                aria-invalid={!!errosCampo.nome} aria-describedby={errosCampo.nome ? 'erro-nome' : 'ajuda-nome'} />
                            {errosCampo.nome
                                ? <p id="erro-nome" className={s.erroCampo}>{errosCampo.nome}</p>
                                : <p id="ajuda-nome" className={s.ajuda}>Como está no seu documento com foto.</p>}
                        </div>
                        <div className={s.duas}>
                            {isVisible('data_nascimento') && (
                                <div className={s.campo}>
                                    <label className={s.rotulo} htmlFor="data_nascimento">Data de nascimento</label>
                                    <input id="data_nascimento" type="date" name="data_nascimento" className={s.entrada} value={formData.data_nascimento}
                                        onChange={handleInputChange} aria-invalid={!!errosCampo.data_nascimento}
                                        aria-describedby={errosCampo.data_nascimento ? 'erro-nascimento' : undefined} />
                                    {errosCampo.data_nascimento && <p id="erro-nascimento" className={s.erroCampo}>{errosCampo.data_nascimento}</p>}
                                </div>
                            )}
                            {isVisible('nome_mae') && (
                                <div className={s.campo}>
                                    <label className={s.rotulo} htmlFor="nome_mae">Nome da mãe</label>
                                    <input id="nome_mae" name="nome_mae" className={s.entrada} value={formData.nome_mae} onChange={handleInputChange}
                                        aria-invalid={!!errosCampo.nome_mae} aria-describedby={errosCampo.nome_mae ? 'erro-mae' : 'ajuda-mae'} />
                                    {errosCampo.nome_mae
                                        ? <p id="erro-mae" className={s.erroCampo}>{errosCampo.nome_mae}</p>
                                        : <p id="ajuda-mae" className={s.ajuda}>Usado só para confirmar que o CPF é seu.</p>}
                                </div>
                            )}
                        </div>
                        <div className={s.campo}>
                            <label className={s.rotulo} htmlFor="email">E-mail {!emailObrigatorio && <small>(opcional)</small>}</label>
                            <input id="email" type="email" name="email" className={s.entrada} value={formData.email} onChange={handleInputChange}
                                readOnly={!!preFilledData?.email} placeholder="seu.email@exemplo.com"
                                aria-invalid={!!errosCampo.email} aria-describedby={errosCampo.email ? 'erro-email' : undefined} />
                            {errosCampo.email && <p id="erro-email" className={s.erroCampo}>{errosCampo.email}</p>}
                        </div>
                        <button type="submit" className={`${s.botao} ${s.principal} ${s.largo}`}>Continuar para a foto</button>
                    </>
                )}

                {etapa === 2 && (
                    <>
                        <p className={s.apagado} style={{ marginTop: -8 }}>Rosto de frente, sem boné e sem óculos escuros, num lugar com luz. É com ela que você entra no evento.</p>
                        <div className={s.areaFoto}>
                            <PhotoCapture
                                onPhotoCaptured={(base64, source) => {
                                    if (base64 === null) { setFormData((prev) => ({ ...prev, foto_base64: null })); setRawPhoto(null); return; }
                                    // Mesma regra de hoje: selfie vai direto; arquivo passa pelo recorte
                                    if (source === 'camera') { setFormData((prev) => ({ ...prev, foto_base64: base64 })); setRawPhoto(null); }
                                    else setRawPhoto(base64);
                                }}
                                initialPhoto={formData.foto_base64}
                            />
                        </div>
                        {rawPhoto && (
                            <PhotoEditor image={rawPhoto}
                                onSave={(cropped) => { setFormData((prev) => ({ ...prev, foto_base64: cropped })); setRawPhoto(null); }}
                                onCancel={() => setRawPhoto(null)} />
                        )}
                        <div className={s.acoes} style={{ marginTop: 16 }}>
                            <button type="button" className={s.botao} onClick={() => irPara(1)}>Voltar</button>
                            <button type="submit" className={`${s.botao} ${s.principal}`} disabled={!formData.foto_base64}>Continuar para função e dias</button>
                        </div>
                    </>
                )}

                {etapa === 3 && (
                    <>
                        {isVisible('funcao') && (
                            <div className={s.campo}>
                                <label className={s.rotulo} htmlFor="funcao">Função</label>
                                {funcoesDoEvento.length > 0 && !preFilledData?.funcao && (
                                    <select id="funcao" className={s.entrada} value={funcaoOutra ? '__outra__' : formData.funcao}
                                        onChange={(e) => {
                                            const outra = e.target.value === '__outra__';
                                            setFuncaoOutra(outra);
                                            setFormData((prev) => ({ ...prev, funcao: outra ? '' : e.target.value }));
                                        }}>
                                        <option value="" disabled>Escolha a sua função</option>
                                        {funcoesDoEvento.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
                                        <option value="__outra__">Outra (digitar)</option>
                                    </select>
                                )}
                                {(funcoesDoEvento.length === 0 || funcaoOutra || preFilledData?.funcao) && (
                                    <input id={funcoesDoEvento.length > 0 && !preFilledData?.funcao ? undefined : 'funcao'} name="funcao" className={s.entrada}
                                        value={formData.funcao} onChange={handleInputChange} readOnly={!!preFilledData?.funcao}
                                        placeholder="Qual é a sua função no evento" aria-label="Função" />
                                )}
                            </div>
                        )}

                        {(docsMinimos.length > 0 || docsDaFuncao.length > 0) && (
                            <>
                                <h3 className={s.secao}>Documentos</h3>
                                <p className={s.ajuda}>Os marcados com * são necessários para enviar. Os outros são pedidos para a sua função e podem ir agora ou depois. PDF, JPG ou PNG, até 3 MB.</p>
                                <div>
                                    {[...docsMinimos.map((t) => ({ t, obrigatorio: true })), ...docsDaFuncao.map((t) => ({ t, obrigatorio: false }))].map(({ t, obrigatorio }) => {
                                        const anexo = docsPorTipo[t.id];
                                        return (
                                            <div key={t.id} className={s.doc}>
                                                <div style={{ minWidth: 0 }}>
                                                    <div>{t.nome}{obrigatorio && <span style={{ color: 'var(--deny)' }} aria-label="necessário"> *</span>}</div>
                                                    {anexo && <div className={s.anexado}>Anexado: {anexo.name}</div>}
                                                    {anexo && t.exige_validade && (
                                                        <label className={s.ajuda} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                                                            Válido até
                                                            <input type="date" className={s.entrada} style={{ minHeight: 36, width: 'auto' }} value={anexo.data_validade || ''}
                                                                onChange={(e) => setDocsPorTipo((prev) => ({ ...prev, [t.id]: { ...prev[t.id], data_validade: e.target.value } }))} />
                                                        </label>
                                                    )}
                                                </div>
                                                <label className={`${s.botao} ${s.arquivo}`}>
                                                    {anexo ? 'Trocar arquivo' : 'Anexar'}
                                                    <input type="file" accept=".pdf,.jpg,.jpeg,.png" aria-label={`Anexar ${t.nome}`} onChange={(e) => anexarPorTipo(t, e.target.files?.[0])} />
                                                </label>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        <h3 className={s.secao}>Dias de trabalho</h3>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                            <span className={s.ajuda}>{formData.dias_trabalho.length ? `${formData.dias_trabalho.length} dia(s) escolhido(s)` : 'Escolha os dias em que vai trabalhar.'}</span>
                            {datas.length > 1 && (
                                <button type="button" className={s.link} onClick={() => {
                                    const todas = datas.every((d) => formData.dias_trabalho.includes(d));
                                    setFormData((prev) => ({ ...prev, dias_trabalho: todas ? [] : [...datas] }));
                                }}>
                                    {datas.every((d) => formData.dias_trabalho.includes(d)) ? 'Limpar' : 'Escolher todos'}
                                </button>
                            )}
                        </div>
                        <div className={s.chips} role="group" aria-label="Dias de trabalho">
                            {datas.map((d) => {
                                const ativo = formData.dias_trabalho.includes(d);
                                return (
                                    <button key={d} type="button" aria-pressed={ativo} className={`${s.chip} ${ativo ? s.chipAtivo : ''}`} onClick={() => toggleDate(d)}>
                                        {diaDaSemana(d)}
                                    </button>
                                );
                            })}
                            {datas.length === 0 && <p className={s.ajuda}>Nenhum dia disponível neste convite. Fale com a {company.nome}.</p>}
                        </div>

                        <h3 className={s.secao}>Outros documentos <small className={s.apagado}>(opcional)</small></h3>
                        <p className={s.ajuda}>NRs, ASO e certificados. PDF, JPG ou PNG, até 3 MB cada.</p>
                        <label className={`${s.botao} ${s.arquivo}`} style={{ marginTop: 8 }}>
                            Escolher arquivos
                            <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" aria-label="Anexar outros documentos"
                                onChange={(e) => {
                                    // Mesma leitura do formulário de hoje
                                    Array.from(e.target.files || []).forEach((file) => {
                                        if (file.size > 3 * 1024 * 1024) { alert(`O arquivo ${file.name} ultrapassa o limite de 3MB.`); return; }
                                        const reader = new FileReader();
                                        reader.onloadend = () => setFormData((prev) => ({ ...prev, documentos: [...prev.documentos, { name: file.name, type: file.type, base64: reader.result as string }] }));
                                        reader.readAsDataURL(file);
                                    });
                                }} />
                        </label>
                        {formData.documentos.length > 0 && (
                            <div style={{ marginTop: 8 }}>
                                {formData.documentos.map((doc, idx) => (
                                    <div key={idx} className={s.doc}>
                                        <span style={{ overflowWrap: 'anywhere' }}>{doc.name}</span>
                                        <button type="button" className={s.link} style={{ color: 'var(--deny)' }}
                                            onClick={() => setFormData((prev) => ({ ...prev, documentos: prev.documentos.filter((_, i) => i !== idx) }))}>
                                            Remover
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        <h3 className={s.secao}>Uso dos seus dados</h3>
                        <label className={s.caixa}>
                            <input type="checkbox" checked={formData.aceite_lgpd} onChange={(e) => setFormData((prev) => ({ ...prev, aceite_lgpd: e.target.checked }))} />
                            <span>
                                Li e aceito a{' '}
                                <button type="button" className={s.link} onClick={(e) => { e.preventDefault(); setShowLGPDModal(true); }}>política de privacidade</button>.
                                Autorizo o uso da minha foto e dos documentos só para credenciamento e controle de acesso deste evento (Lei 13.709/2018).
                            </span>
                        </label>

                        <div className={s.acoes} style={{ marginTop: 20 }}>
                            <button type="button" className={s.botao} onClick={() => irPara(2)}>Voltar</button>
                            <button type="submit" className={`${s.botao} ${s.principal}`}>Revisar cadastro</button>
                        </div>
                    </>
                )}

                {etapa === 4 && (
                    <>
                        <p className={s.apagado} style={{ marginTop: -8 }}>Confira antes de enviar. Depois do envio, mudanças só pela {company.nome}.</p>
                        <dl className={s.resumo}>
                            {[
                                { rotulo: 'CPF', valor: formData.cpf, etapa: 1 },
                                { rotulo: 'Nome completo', valor: formData.nome, etapa: 1 },
                                isVisible('data_nascimento') ? { rotulo: 'Data de nascimento', valor: formData.data_nascimento ? dataCurta(formData.data_nascimento, true) : 'Não informada', etapa: 1 } : null,
                                isVisible('nome_mae') ? { rotulo: 'Nome da mãe', valor: formData.nome_mae || 'Não informado', etapa: 1 } : null,
                                { rotulo: 'E-mail', valor: formData.email || 'Não informado', etapa: 1 },
                                { rotulo: 'Foto do rosto', valor: formData.foto_base64 ? <img src={formData.foto_base64} alt="Sua foto" className={s.foto} /> : 'Sem foto', etapa: 2 },
                                isVisible('funcao') ? { rotulo: 'Função', valor: formData.funcao || 'Não informada', etapa: 3 } : null,
                                { rotulo: 'Dias', valor: [...formData.dias_trabalho].sort().map((d) => dataCurta(d)).join(', '), etapa: 3 },
                                {
                                    rotulo: 'Documentos',
                                    valor: [...docsMinimos, ...docsDaFuncao].filter((t) => docsPorTipo[t.id]).map((t) => t.nome).concat(formData.documentos.map((d) => d.name)).join(', ') || 'Nenhum anexado',
                                    etapa: 3
                                }
                            ].filter(Boolean).map((l) => l && (
                                <div key={l.rotulo}>
                                    <dt>{l.rotulo}</dt>
                                    <dd>{l.valor}</dd>
                                    <button type="button" className={`${s.link} ${s.alterar}`} onClick={() => irPara(l.etapa)} aria-label={`Alterar ${l.rotulo}`}>Alterar</button>
                                </div>
                            ))}
                        </dl>
                        <div className={s.acoes}>
                            <button type="button" className={s.botao} onClick={() => irPara(3)} disabled={loading}>Voltar</button>
                            <button type="submit" className={`${s.botao} ${s.principal}`} disabled={!podeEnviar}>{loading ? 'Enviando…' : 'Enviar cadastro'}</button>
                        </div>
                    </>
                )}
            </form>
        );
    }

    return (
        <div
            className={s.raiz}
            data-tema={tema || undefined}
            // Cor primária do evento (Eventos > Identidade visual) pinta a faixa do topo quando não há capa
            style={/^#[0-9a-f]{6}$/i.test(branding?.cor_primaria || '') ? ({ '--evento': branding?.cor_primaria } as React.CSSProperties) : undefined}
        >
            <header className={s.faixa} style={branding?.banner_url ? { backgroundImage: `linear-gradient(rgba(0,0,0,.45), rgba(0,0,0,.45)), url("${branding.banner_url}")` } : undefined}>
                <div className={s.faixaInterna}>
                    <div className={s.logo}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {branding?.logo_url ? <img src={branding.logo_url} alt={`Logo ${nomeEvento}`} /> : <span aria-hidden>{iniciais(nomeEvento)}</span>}
                    </div>
                    <div style={{ minWidth: 0 }}>
                        <p className={s.convite}>{company.nome} convidou você para trabalhar no</p>
                        <h1 className={s.evento}>{nomeEvento}</h1>
                        <p className={s.periodo}>{[periodo, typeof company.vagas === 'number' && Number.isFinite(company.vagas) ? `${company.vagas} ${company.vagas === 1 ? 'vaga' : 'vagas'}` : null].filter(Boolean).join(' · ')}</p>
                    </div>
                </div>
            </header>

            <main className={s.corpo}>
                <section className={s.cartao} aria-label="Cadastro">{conteudo}</section>
                <aside className={s.lateral} aria-label="Depois de enviar">
                    <h2>Depois de enviar</h2>
                    <ol>
                        <li>A {company.nome} e a organização conferem seus dados e documentos.</li>
                        <li>Com o cadastro aprovado, você fica liberado nos dias escolhidos.</li>
                        <li>No dia, é só olhar para a câmera na entrada. Leve um documento com foto.</li>
                    </ol>
                    <p className={s.apagado}>Dúvidas sobre o cadastro: fale com a {company.nome}, que enviou este convite.</p>
                    {!preFilledData && (
                        <p className={s.apagado}>É o responsável pela empresa? <a className={s.link} href={PORTAL_EMPRESA_URL}>Entre no portal da empresa</a>.</p>
                    )}
                </aside>
            </main>

            <footer className={s.rodape}>
                Credenciamento por NZT. <a className={s.link} href="/politica-de-privacidade">Como usamos seus dados</a>
            </footer>

            {showLGPDModal && (
                <div className={s.janela} role="dialog" aria-modal="true" aria-labelledby="lgpd-titulo">
                    <div className={s.cartao}>
                        <h2 id="lgpd-titulo" className={s.titulo} style={{ marginTop: 0 }}>Política de privacidade</h2>
                        <p>{LGPD_TEXT}</p>
                        <p>Ao fazer o credenciamento, você concorda que a sua imagem será usada para identificação nos pontos de acesso e no acompanhamento da sua empresa no evento.</p>
                        {branding?.politica_url && (
                            <p><a className={s.link} href={branding.politica_url} target="_blank" rel="noopener noreferrer">Ver os termos do evento</a></p>
                        )}
                        <div className={s.acoes}>
                            <button type="button" className={s.botao} onClick={() => setShowLGPDModal(false)}>Fechar</button>
                            <button type="button" className={`${s.botao} ${s.principal}`} onClick={() => { setFormData({ ...formData, aceite_lgpd: true }); setShowLGPDModal(false); }}>Li e aceito</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
