import api from '../services/api';

/**
 * Vídeo ao vivo pela internet (servidor de mídia da VPS, WebRTC/WHEP). Quem assiste de fora pede o
 * endereço à API; a API manda o PC do evento publicar o sub-stream e devolve o link com token curto.
 */

/** Pede (ou renova) o vídeo pela internet da câmera: { url, expira_em }. Lança erro com a mensagem da API. */
export async function pedirVideoRemoto(camId) {
    const { data } = await api.get(`/cameras/${camId}/video-remoto`, { hideDefaultError: true, timeout: 30000 });
    return data;
}

const esperarIce = (pc, ms) => new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') return resolve();
    const fim = setTimeout(resolve, ms);
    pc.addEventListener('icegatheringstatechange', () => {
        if (pc.iceGatheringState === 'complete') { clearTimeout(fim); resolve(); }
    });
});

/**
 * Reprodução WHEP: envia a oferta SDP e aplica a resposta. Devolve o RTCPeerConnection (o chamador fecha).
 * aoReceberStream recebe o MediaStream com o vídeo.
 */
export async function abrirWhep(url, aoReceberStream) {
    const pc = new RTCPeerConnection({ iceServers: [] });
    pc.addTransceiver('video', { direction: 'recvonly' });
    pc.ontrack = (ev) => aoReceberStream(ev.streams[0] || new MediaStream([ev.track]));
    await pc.setLocalDescription(await pc.createOffer());
    await esperarIce(pc, 2000);
    let resposta;
    try {
        resposta = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/sdp' },
            body: pc.localDescription.sdp,
            cache: 'no-store'
        });
    } catch (err) {
        pc.close();
        throw err;
    }
    if (!resposta.ok) {
        pc.close();
        throw new Error(`WHEP ${resposta.status}`);
    }
    await pc.setRemoteDescription({ type: 'answer', sdp: await resposta.text() });
    return pc;
}
