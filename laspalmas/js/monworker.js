// Esculpe los monumentos fuera del hilo principal.
import { MON, Mb } from './monuments.js';
import { singular } from './singular.js';
onmessage = ({ data: [i, y] }) => { let m; if (i >= MON.length) m = singular(i - MON.length, y); else { m = new Mb(); MON[i][3](m); } const p = new Float32Array(m.p), n = new Float32Array(m.n), k = new Float32Array(m.k), x = new Uint32Array(m.i); postMessage({ i, p, n, k, x }, [p.buffer, n.buffer, k.buffer, x.buffer]); };
