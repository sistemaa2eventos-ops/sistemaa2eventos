import api from '../services/api';

/**
 * Vídeo direto do PC do evento para um aparelho na mesma rede (ex.: celular no Wi-Fi do evento, pelo PWA).
 * A página é https e não pode chamar o http do PC; então a combinação (SDP) vai pela API, que repassa ao
 * agente. O vídeo em si vai direto pela rede local, sem passar pela VPS.
 *
 * Fora da rede do evento a conexão não abre. Para não fazer cada câmera esperar à toa, o resultado fica
 * guardado: depois de uma falha, as próximas aberturas vão direto pelo caminho da internet por um tempo.
 */
const ESQUECE_FALHA_MS = 10 * 60 * 1000;
export const PRAZO_REDE_MS = 5000;

let estado = { alcanca: null, em: 0 };

/** Vale a pena tentar a rede local agora? (não tentou ainda, já deu certo ou a última falha é antiga) */
export function tentarRede() {
    if (typeof RTCPeerConnection === 'undefined') return false;
    if (estado.alcanca === false && Date.now() - estado.em < ESQUECE_FALHA_MS) return false;
    return true;
}

export function marcarRede(alcanca) {
    estado = { alcanca, em: Date.now() };
}

/**
 * Abre o WebRTC pela rede do evento. Devolve o RTCPeerConnection (quem chama fecha).
 * Lança erro se a API ou o PC recusarem (agente antigo, PC desconectado, câmera fora do retransmissor).
 */
export async function abrirWebrtcRede(camId, qualidade, aoReceber) {
    // Sem servidor STUN: só os endereços da rede local contam (é justamente o caminho que se quer)
    const pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' });
    try {
        pc.addTransceiver('video', { direction: 'recvonly' });
        pc.ontrack = (e) => {
            try { e.receiver.jitterBufferTarget = 0; } catch { /* navegador sem suporte */ }
            try { e.receiver.playoutDelayHint = 0; } catch { /* navegador sem suporte */ }
            aoReceber(e.streams[0] || new MediaStream([e.track]));
        };
        await pc.setLocalDescription(await pc.createOffer());
        await new Promise((ok) => {
            if (pc.iceGatheringState === 'complete') return ok();
            const prazo = setTimeout(ok, 800);
            pc.addEventListener('icegatheringstatechange', () => {
                if (pc.iceGatheringState === 'complete') { clearTimeout(prazo); ok(); }
            });
        });
        const { data } = await api.post(`/cameras/${camId}/webrtc-rede`,
            { sdp: pc.localDescription.sdp, qualidade },
            { hideDefaultError: true, timeout: 20000 });
        await pc.setRemoteDescription({ type: 'answer', sdp: data.sdp });
        return pc;
    } catch (err) {
        pc.close();
        throw err;
    }
}
