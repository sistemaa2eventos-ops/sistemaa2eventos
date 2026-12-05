// Primeiro descobre o visual escolhido pelo admin (atual, NZT escuro ou NZT claro); depois carrega o app,
// porque as cores e o tema são montados na primeira leitura de styles/tokens.js.
import { prepararVisual } from './styles/visualDoAdmin';

prepararVisual().finally(() => import('./bootstrap'));
