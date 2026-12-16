/* Regla del recordatorio de cierre de manifolds a la ITS (acciones/recordatorio_its.js) y lectura de su respuesta (acciones/gmail.js). */
const assert = require('assert'), R = require('../acciones/recordatorio_its.js'), { clasificar } = require('../acciones/gmail.js');
let fallas = 0; const caso = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { fallas++; console.log('FALLA', n, '→', e.message); } };
const MF = [
  { id: 'MF-2026-28', fecha: '2026-06-05', pagina: '28', motivo: 'Resolución sanitaria', tipo: 'Requerimiento', vence: '2026-06-12', estado: 'Abierto', respaldo: 'https://x/1' },
  { id: 'MF-2026-X6168', fecha: '2026-12-14', pagina: '?', motivo: 'Maniobra de viraje', tipo: 'Por clasificar', vence: null, estado: 'Abierto', respaldo: 'https://x/2' },
  { id: 'MF-2026-X9999', fecha: '2026-12-15', pagina: '?', motivo: 'Recién anotado', tipo: 'Requerimiento', vence: '2026-12-22', estado: 'Abierto' },
  { id: 'MF-2026-X738e', fecha: '2026-12-03', pagina: '4 (DF)', motivo: 'Disposición final · folio 4', tipo: 'Requerimiento', estado: 'Abierto' },
  { id: 'MF-2026-Xcaed', fecha: '2026-12-02', pagina: '?', motivo: 'Constancia interna', tipo: 'Gestión interna', estado: 'Abierto' },
  { id: 'MF-2026-24', fecha: '2026-11-23', pagina: '24', motivo: 'Providencia 10492', tipo: 'Requerimiento', estado: 'Cerrado' }
];
const miercoles10 = new Date('2026-12-16T13:00:00Z'), sabado = new Date('2026-12-19T13:00:00Z'), noche = new Date('2026-12-16T23:30:00Z');
const s1 = R.seleccionar(MF, {}, miercoles10);
caso('incluye manifolds de recolección vencidos o con 5 días o más', () => { assert.deepStrictEqual(s1.items.map(m => m.id).sort(), ['MF-2026-28']); });
caso('excluye los recién anotados, los de disposición final, los internos y los cerrados', () => { assert.ok(!s1.items.some(m => /X9999|X738e|Xcaed|-24$/.test(m.id))); });
caso('el viraje entra al cumplir 5 días (19-12 es sábado: el lunes 21-12)', () => { const s = R.seleccionar(MF, {}, new Date('2026-12-21T13:00:00Z')); assert.ok(s.items.some(m => m.id === 'MF-2026-X6168')); });
caso('no se envía fin de semana ni fuera de 08:00–18:00', () => { assert.strictEqual(R.seleccionar(MF, {}, sabado).enviar, false); assert.strictEqual(R.seleccionar(MF, {}, noche).enviar, false); });
caso('no repite antes de 7 días; sí al séptimo', () => { assert.strictEqual(R.seleccionar(MF, { 'MF-2026-28': '2026-12-10' }, miercoles10).enviar, false); assert.strictEqual(R.seleccionar(MF, { 'MF-2026-28': '2026-12-09' }, miercoles10).enviar, true); });
caso('el correo lista los manifolds y explica cómo responder', () => { const h = R.correo(s1.items, s1.hoy, 'https://app'); assert.ok(/MF-2026-28/.test(h) && /cerrado/.test(h) && /Vencido el 12-06-2026/.test(h)); });
const resp = R.cierresDeRecordatorio('MF-2026-X6168: cerrado\nMF-2026-28: abierto, falta la resolución\npág. 25: se da por cerrado\nSaludos');
caso('lee la respuesta línea por línea', () => { assert.deepStrictEqual(resp.map(x => [x.id || x.pagina, x.cerrado]), [['MF-2026-X6168', true], ['MF-2026-28', false], ['25', true]]); });
// Lector de Gmail: respuesta de la ITS al recordatorio
const ITS = { nombre: 'Hernán Gómez', correo: 'hgomez@maho.cl' };
const st = { correos: {}, manifolds: { 'k1': { id: 'MF-2026-X6168', pagina: '?', motivo: 'viraje', estado: 'Abierto', respaldo: 'https://mail.google.com/mail/u/0/#all/hv' } }, rt: {}, vistos: [] }, nov = [];
clasificar({ id: 'r1', hilo: 'hrec', fecha: '2026-12-17T14:00:00Z', de: ITS, para: 'encargado@gmail.com', asunto: 'RE: ' + R.ASUNTO, adjuntos: [],
  texto: 'Edgar:\nMF-2026-X6168: cerrado\nMF-2026-28: abierto, falta la resolución sanitaria\n\nEl 16-12-2026, Control Cosemar escribió:\n> MF-2026-28: cerrado' }, st, nov);
caso('la respuesta de la ITS cierra el manifold indicado', () => { assert.strictEqual(st.manifolds.k1.estado, 'Cerrado'); assert.strictEqual(st.manifolds.k1.cierre, '2026-12-17'); });
caso('el que sigue abierto no se cierra (ni por el texto citado)', () => { assert.ok(!Object.values(st.manifolds).some(m => m.id === 'MF-2026-28' && m.estado === 'Cerrado')); });
caso('el recordatorio no crea correos ni manifolds nuevos', () => { assert.deepStrictEqual(Object.keys(st.correos), []); assert.deepStrictEqual(Object.keys(st.manifolds), ['k1']); });
caso('el cierre llega como novedad', () => { assert.ok(nov.some(n => /cerró MF-2026-X6168/.test(n.texto))); });
const st2 = { correos: {}, manifolds: {}, rt: {}, vistos: [] };
clasificar({ id: 'r2', hilo: 'hrec2', fecha: '2026-12-16T13:00:00Z', de: { nombre: 'edgar', correo: 'encargado@gmail.com' }, para: 'encargado@gmail.com,hgomez@maho.cl', asunto: R.ASUNTO, adjuntos: [], texto: 'Hernán: MF-2026-28 ... responde «MF-2026-28: cerrado» · Manifold pág. 28' }, st2, []);
caso('el propio recordatorio no entra como correo ni manifold', () => { assert.deepStrictEqual(st2.correos, {}); assert.deepStrictEqual(st2.manifolds, {}); });
const st3 = { correos: {}, manifolds: {}, rt: {}, vistos: [] };
clasificar({ id: 'r3', hilo: 'hrec3', fecha: '2026-12-17T14:00:00Z', de: ITS, asunto: 'RE: ' + R.ASUNTO, adjuntos: [], texto: 'pág. 28: se da por cerrado' }, st3, []);
caso('un cierre de un manifold curado queda como marca de cierre', () => { const m = Object.values(st3.manifolds)[0]; assert.ok(m && m.soloCierre && m.estado === 'Cerrado' && m.pagina === '28'); });
if (fallas) { console.log(fallas + ' falla(s)'); process.exit(1); } else console.log('todas las pruebas del recordatorio a la ITS pasan');
