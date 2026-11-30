import React from 'react';
import { Computer as PcIcon, CloudSync as ControleIcon } from '@mui/icons-material';
import ManualEquipamentos from './ManualEquipamentos';
import { cores } from '../styles/tokens';
// O mesmo arquivo é o manual do repositório: editar ali muda esta tela no próximo deploy
import manual from '../conteudo/MANUAL_PC_EVENTO.md?raw';

const INDICADORES = [
    { titulo: 'Instalação', valor: 'Uma vez por PC', icone: <PcIcon />, cor: cores.secundariaClara, rodape: 'Agente, tarefa automática e entrada no Windows' },
    { titulo: 'Controle remoto', valor: 'Pelo painel', icone: <ControleIcon />, cor: cores.sucesso, rodape: 'Reiniciar, pausar e abrir a Central' }
];

/** Manual do PC do evento: instalar, deixar ligando sozinho e controlar pelo painel */
const ManualPcEvento = () => (
    <ManualEquipamentos
        manual={manual}
        subtitulo="Passo a passo para instalar o PC do evento, deixá-lo ligando tudo sozinho e controlá-lo pelo painel."
        indicadores={INDICADORES}
    />
);

export default ManualPcEvento;
