import api from '../services/api';
import { visorDisponivel } from './visorLocal';

/**
 * Endereço da Central em tempo real para quem está abrindo. O botão do Monitor tinha localhost fixo, que do
 * celular ou de outro computador abre o próprio aparelho. Agora:
 *  - no próprio PC do evento (o agente responde em 127.0.0.1): localhost;
 *  - Central em modo Tailscale: o endereço 100.x do PC (funciona em qualquer rede com o Tailscale ligado);
 *  - Central em modo rede local: o IP do PC na rede do evento;
 *  - Central só no PC: não há endereço para outro aparelho (a tela explica onde mudar).
 */
export const CENTRAL_LOCALHOST = 'http://localhost:8766/central/';

/** Escolhe, entre os endereços que o agente informou, o que serve fora do PC do evento (ou null) */
export function escolherEnderecoCentral({ acesso, enderecos = [] } = {}) {
    const fora = (enderecos || []).filter((e) => !/\/\/(localhost|127\.0\.0\.1)[:/]/.test(e));
    const primeiro = (re) => fora.find((e) => re.test(e));
    if (acesso === 'tailscale') return primeiro(/\/\/100\./) || fora[0] || null;
    if (acesso === 'rede') {
        // Rede de verdade primeiro; 172.16–31 costuma ser placa virtual (WSL/Hyper-V) em agente antigo
        return primeiro(/\/\/192\.168\./) || primeiro(/\/\/10\./) || primeiro(/\/\/172\.(1[6-9]|2\d|3[01])\./) || fora[0] || null;
    }
    return null;
}

/** Resolve o endereço: { url } ou { erro } (mensagem para a tela) */
export async function resolverEnderecoCentral() {
    const [noPc, resposta] = await Promise.all([
        visorDisponivel().catch(() => false),
        api.get('/cameras/central-endereco', { hideDefaultError: true, timeout: 12000 })
            .then((r) => r.data)
            .catch((err) => ({ erro: err.response?.data?.error || 'Não foi possível consultar o PC do evento.' }))
    ]);
    if (noPc) return { url: CENTRAL_LOCALHOST };
    if (resposta?.erro) return { erro: `Central em tempo real: ${resposta.erro}.` };
    const url = escolherEnderecoCentral(resposta);
    if (url) return { url };
    return {
        erro: 'A Central está configurada para abrir só no PC do evento. Para abrir de outro aparelho, escolha "Rede local" ou "Tailscale" em Dispositivos > Agentes locais > Central.'
    };
}
