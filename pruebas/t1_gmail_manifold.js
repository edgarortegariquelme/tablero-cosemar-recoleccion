/* Regresión del lector de Gmail (acciones/gmail.js · clasificar): casos reales que fallaron.
   - Manifold pág. 24 (Providencia 10492): la ITS lo cerró el 24-11-2026 respondiendo en el mismo hilo
     («se otorga V°B° al cierre… Estado: Cerrado. Fecha de cierre: 24/11/2026»), y el manifold quedó «Abierto».
   - Borradores del agente: no deben registrarse como correos.
   Uso: node pruebas/t1_gmail_manifold.js  (sale con código 1 si algo falla) */
const assert = require('assert');
const { clasificar } = require('../acciones/gmail.js');
const st = { correos: {}, manifolds: {}, rt: {}, vistos: [] }, nov = [];
const ITS = { nombre: 'Hernán Gómez', correo: 'hgomez@maho.cl' }, COS = { nombre: 'Jesús Maria Chinchayan', correo: 'jchinchayan@grupoebi.cl' };
const hilo = '1a20941754a80338';
const msgs = [
  { id: 'a', hilo, fecha: '2026-11-23T16:33:21Z', de: ITS, asunto: 'Solicitud de respuesta Providencia 10492', adjuntos: [],
    texto: 'Estimada Jesús:\n\nJunto con saludar, y en atención a la Providencia N° 010492/2026 ... Se solicita remitir, dentro de un plazo máximo de 5 días hábiles ... una respuesta formal.\nQueda respaldo de solicitud en manifold pag 24\n\nAtte.\n\nHernán Gómez\nITS' },
  { id: 'b', hilo, fecha: '2026-11-24T18:57:51Z', de: COS, asunto: 'RE: Solicitud de respuesta Providencia 10492', adjuntos: [],
    texto: 'Hernan\n\nSe envía informe técnico en respuesta a la Providencia.\n\nSaludos\n\n-----Mensaje original-----\nDe: hgomez@maho.cl\nQueda respaldo de solicitud en manifold pag 24' },
  { id: 'c', hilo, fecha: '2026-11-24T19:31:06Z', de: ITS, asunto: 'Re: Solicitud de respuesta Providencia 10492', adjuntos: [],
    texto: 'Estimada Jesus, con fecha 24 de noviembre de 2026, se recepciona informe técnico por parte de COSEMAR SpA, en respuesta a lo solicitado mediante Providencia N° 010492/2026, registrada en libro Manifold, página 24.\n\nEn virtud de los antecedentes entregados y las medidas correctivas informadas, se otorga V°B° al cierre de la solicitud, sin perjuicio de mantener la fiscalización del cumplimiento operacional en el sector.\n\nEstado: Cerrado.\n\nFecha de cierre: 24/11/2026.\nEl 2026-11-24 15:57, Jesús Maria Chinchayan escribió:\n> Hernan' }
];
let fallas = 0; const caso = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { fallas++; console.log('FALLA', n, '→', e.message); } };
msgs.slice(0, 1).forEach(m => clasificar(m, st, nov));
caso('el manifold 24 nace abierto', () => { assert.strictEqual(st.manifolds['2026-24'].estado, 'Abierto'); });
msgs.slice(1).forEach(m => clasificar(m, st, nov));
caso('el cierre de la ITS en el mismo hilo cierra el manifold 24', () => { assert.strictEqual(st.manifolds['2026-24'].estado, 'Cerrado'); assert.strictEqual(st.manifolds['2026-24'].cierre, '2026-11-24'); });
caso('no se crea un manifold duplicado', () => { assert.deepStrictEqual(Object.keys(st.manifolds), ['2026-24']); });
caso('el correo del hilo queda cerrado', () => { assert.strictEqual(st.correos[hilo].estado, 'Cerrado'); });
caso('hay una novedad de cierre', () => { assert.ok(nov.some(n => /cerrado el 24-11-2026/.test(n.texto))); });
// Cierre en un hilo nuevo que cita la página con coma («Manifold, página 24»)
const st2 = { correos: {}, manifolds: { '2026-24': { id: 'MF-2026-24', pagina: '24', motivo: 'x', estado: 'Abierto', respaldo: 'https://mail.google.com/mail/u/0/#all/otro' } }, rt: {}, vistos: [] };
clasificar(Object.assign({}, msgs[2], { hilo: 'nuevo', asunto: 'Cierre providencia' }), st2, []);
caso('cierre en otro hilo que cita «Manifold, página 24»', () => { assert.strictEqual(st2.manifolds['2026-24'].estado, 'Cerrado'); });
// Una solicitud de Cosemar no cierra nada aunque cite el manifold
const st3 = { correos: {}, manifolds: { '2026-24': { id: 'MF-2026-24', pagina: '24', motivo: 'x', estado: 'Abierto', respaldo: 'https://mail.google.com/mail/u/0/#all/' + hilo } }, rt: {}, vistos: [] };
clasificar(Object.assign({}, msgs[1], { texto: 'Solicitamos fecha de cierre: 30/11/2026 para el manifold pag 24' }), st3, []);
caso('un correo de Cosemar no cierra el manifold', () => { assert.strictEqual(st3.manifolds['2026-24'].estado, 'Abierto'); });
// TCXV-47 (27-11-2026): la ITS deja constancia «en el libro Manifold» sin página y fija «plazo máximo de 5 días».
const st4 = { correos: {}, manifolds: {}, rt: {}, vistos: [] }, h4 = '1a21d16679be1e12';
clasificar({ id: 't1', hilo: h4, fecha: '2026-11-27T12:58:53Z', de: ITS, asunto: 'Solicitud de investigación – Camión compactador PPU TCXV-47', adjuntos: [],
  texto: 'Estimada Jesús:\n\nSe solicita remitir a esta ITS el resultado de la investigación, junto\ncon los respectivos respaldos, en un plazo máximo de 5 días, sin\nperjuicio de adoptar medidas preventivas.\n\nSe deja constancia del presente requerimiento en el libro Manifold para\nsu respaldo y seguimiento.\n\nAtte.\n\nHernán Gómez\nITS' }, st4, []);
clasificar({ id: 't2', hilo: h4, fecha: '2026-11-27T15:23:18Z', de: COS, asunto: 'RE: Solicitud de investigación – Camión compactador PPU TCXV-47', adjuntos: [],
  texto: 'Hernan\n\nSe realizará la investigación de los hechos y se informará por esta vía.\n\n-----Mensaje original-----\nDe: hgomez@maho.cl\nSe deja constancia del presente requerimiento en el libro Manifold' }, st4, []);
const mf4 = Object.values(st4.manifolds);
caso('la respuesta de Cosemar «se informará por esta vía» queda en Revisar, no en Responder', () => { assert.strictEqual(st4.correos[h4].estado, 'Revisar'); });
const st7 = { correos: {}, manifolds: {}, rt: {}, vistos: [] };
clasificar({ id: 'q1', hilo: 'q', fecha: '2026-11-27T15:00:00Z', de: COS, asunto: 'RE: Informe mensual', adjuntos: [], texto: 'Hernan\n\n¿Pueden confirmar la recepción?\n\n-----Mensaje original-----\nSe solicita informe' }, st7, []);
caso('una respuesta de Cosemar que pregunta algo sí queda en Responder', () => { assert.strictEqual(st7.correos.q.estado, 'Responder'); });
clasificar({ id: 'q2', hilo: 'q2', fecha: '2026-11-27T15:00:00Z', de: COS, asunto: 'Solicitud de reunión', adjuntos: [], texto: 'Hernan, adjunto antecedentes.' }, st7, []);
caso('un correo nuevo de Cosemar con asunto «Solicitud» sigue en Responder', () => { assert.strictEqual(st7.correos.q2.estado, 'Responder'); });
caso('constancia en el libro Manifold sin página crea el manifold', () => { assert.strictEqual(mf4.length, 1); assert.strictEqual(mf4[0].estado, 'Abierto'); });
caso('toma el plazo de 5 días corridos (BA 7)', () => { assert.strictEqual(mf4[0].plazoDias, 5); assert.strictEqual(mf4[0].plazoUnidad, 'corridos'); });
// Providencia 12010 (manifold pág. 25): plazo en días hábiles; el seguimiento de la ITS no lo cierra ni lo duplica.
const st5 = { correos: {}, manifolds: {}, rt: {}, vistos: [] }, h5 = '1a20e4a7bb56813a';
clasificar({ id: 'p1', hilo: h5, fecha: '2026-11-24T16:01:27Z', de: ITS, asunto: 'Solicitud de investigación – Providencia N.º 12010 – Condominio Doña Olga', adjuntos: [],
  texto: 'Se solicita remitir una respuesta formal, con sus respectivos respaldos,\nen un plazo no superior a 5 días hábiles desde la recepción del presente\ncorreo, con la finalidad de dar respuesta a la providencia y gestionar\nel cierre del requerimiento.\nQueda respaldo en pag.25 manifold\n\nAtte.\nHernán Gómez' }, st5, []);
clasificar({ id: 'p2', hilo: h5, fecha: '2026-11-27T13:37:52Z', de: ITS, asunto: 'Re: Solicitud de investigación – Providencia N.º 12010', adjuntos: [],
  texto: 'Se mantiene el plazo originalmente otorgado, cuyo vencimiento\ncorresponde al 1 de diciembre de 2026.\nMientras no se cuente con dichos antecedentes, la observación\npermanecerá abierta.\nSe deja respaldo en Manifold para su control y seguimiento.' }, st5, []);
caso('manifold 25 con plazo de 5 días hábiles', () => { assert.strictEqual(st5.manifolds['2026-25'].plazoDias, 5); assert.strictEqual(st5.manifolds['2026-25'].plazoUnidad, 'hábiles'); });
caso('el seguimiento «permanecerá abierta» no cierra ni duplica', () => { assert.deepStrictEqual(Object.keys(st5.manifolds), ['2026-25']); assert.strictEqual(st5.manifolds['2026-25'].estado, 'Abierto'); });
// Informes que las tareas de Claude envían a Edgar (27 y 28-11-2026) no son correos del contrato.
const st6 = { correos: {}, manifolds: {}, rt: {}, vistos: [] }, YO = { nombre: 'edgar ortega riquelme', correo: 'edgar.ortega.riquelme@gmail.com' };
['Agente Cosemar · 27-11-2026', 'Agente Cosemar · 28-11 · plazo ITS por el TCXV-47 (vence 02-12)', 'Mantenimiento tablero Cosemar · 30-11'].forEach((a, i) =>
  clasificar({ id: 'i' + i, hilo: 'inf' + i, fecha: '2026-11-28T10:24:00Z', de: YO, asunto: a, adjuntos: [], texto: 'Edgar, informe de la ejecución programada. Manifold pág. 28 ... plazo de 5 días' }, st6, []));
caso('los informes del agente no se registran como correos ni manifolds', () => { assert.deepStrictEqual(st6.correos, {}); assert.deepStrictEqual(st6.manifolds, {}); });
clasificar({ id: 'i9', hilo: 'inf9', fecha: '2026-11-28T10:24:00Z', de: COS, asunto: 'Agente Cosemar · consulta', adjuntos: [], texto: 'Hernan, consulta' }, st6, []);
caso('un correo de Cosemar con asunto parecido sí se registra', () => { assert.ok(st6.correos.inf9); });

// Puente de Apps Script desactualizado (versión 1, sin filtro de borradores): se avisa una sola vez y queda en el informe.
(async () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'puente-')), estado = path.join(tmp, 'gmail.json');
  fs.writeFileSync(estado, JSON.stringify({ desde: '2026-11-28', correos: {}, manifolds: {}, rt: {}, vistos: [] }));
  const env = { GMAIL_PUENTE_URL: process.env.GMAIL_PUENTE_URL, GMAIL_ESTADO: process.env.GMAIL_ESTADO, GMAIL_PRUEBA: process.env.GMAIL_PRUEBA };
  process.env.GMAIL_PUENTE_URL = 'https://script.google.com/macros/s/ABC_def-123/exec?k=' + 'a'.repeat(64); process.env.GMAIL_ESTADO = estado; delete process.env.GMAIL_PRUEBA;
  delete require.cache[require.resolve('../acciones/gmail.js')];
  const G = require('../acciones/gmail.js'), fetch0 = global.fetch; let version;
  global.fetch = async () => ({ ok: true, json: async () => Object.assign({ mensajes: [] }, version ? { version } : {}) });
  try {
    version = undefined; const r1 = await G.ingestar(), r2 = await G.ingestar();
    caso('puente v1: aviso en el informe de la corrida', () => { assert.ok(/versión 1/.test(r1.aviso)); assert.ok(r2.aviso); });
    caso('puente v1: la novedad por correo sale una sola vez', () => { assert.strictEqual(r1.novedades.filter(n => n.tipo === 'Sistema').length, 1); assert.strictEqual(r2.novedades.length, 0); });
    version = 2; const r3 = await G.ingestar();
    caso('puente v2: sin aviso y se limpia la marca', () => { assert.strictEqual(r3.aviso, null); assert.ok(!JSON.parse(fs.readFileSync(estado, 'utf8')).avisoPuente); });
  } finally {
    global.fetch = fetch0; Object.keys(env).forEach(k => env[k] === undefined ? delete process.env[k] : process.env[k] = env[k]); fs.rmSync(tmp, { recursive: true, force: true });
  }
  fin();
})();
function fin() {
// Cierres reales que el lector no tomaba (revisión del 10-12-2026)
const st6 = { correos: {}, manifolds: { '2026-25': { id: 'MF-2026-25', pagina: '25', motivo: 'Providencia 12010', estado: 'Abierto', respaldo: 'https://mail.google.com/mail/u/0/#all/' + h5 } }, rt: {}, vistos: [] };
clasificar({ id: 'p3', hilo: h5, fecha: '2026-12-09T11:41:49Z', de: ITS, para: 'jchinchayan@grupoebi.cl', asunto: 'Re: Solicitud de investigación – Providencia N.º 12010', adjuntos: [],
  texto: 'Jesús: Junto con saludar, se acusa recibo del acta de entrega del contenedor y del respaldo fotográfico correspondiente al día 04-12-2026. En atención a los antecedentes informados, se da por atendida la solicitud.' }, st6, []);
caso('«se da por atendida» cierra el manifold 25', () => { assert.strictEqual(st6.manifolds['2026-25'].estado, 'Cerrado'); assert.strictEqual(st6.manifolds['2026-25'].cierre, '2026-12-09'); });
const st7 = { correos: {}, manifolds: { 'x': { id: 'MF-2026-X1e12', pagina: '?', motivo: 'TCXV-47', estado: 'Abierto', respaldo: 'https://mail.google.com/mail/u/0/#all/' + h4 } }, rt: {}, vistos: [] };
clasificar({ id: 't3', hilo: h4, fecha: '2026-12-02T13:47:29Z', de: ITS, para: 'jchinchayan@grupoebi.cl', asunto: 'Re: Solicitud de investigación – Camión compactador PPU TCXV-47', adjuntos: [],
  texto: 'Jesús: Junto con saludar, y tras revisar el informe técnico de fecha 01 de diciembre de 2026, esta ITS acoge las medidas correctivas y preventivas implementadas por la empresa, dando por cerrada la solicitud.' }, st7, []);
caso('«acoge las medidas… dando por cerrada» cierra el TCXV-47', () => { assert.strictEqual(st7.manifolds['x'].estado, 'Cerrado'); });
caso('«queda por cerrar» no cierra', () => { const st = { correos: {}, manifolds: { y: { id: 'Y', pagina: '?', motivo: 'y', estado: 'Abierto', respaldo: 'https://mail.google.com/mail/u/0/#all/hy' } }, rt: {}, vistos: [] };
  clasificar({ id: 'y1', hilo: 'hy', fecha: '2026-12-05T10:00:00Z', de: ITS, para: 'jchinchayan@grupoebi.cl', asunto: 'Re: y', adjuntos: [], texto: 'La observación queda por cerrar hasta recibir los respaldos.' }, st, []);
  assert.strictEqual(st.manifolds.y.estado, 'Abierto'); });
// Correo interno del municipio que menciona el manifold: no crea un manifold
const st8 = { correos: {}, manifolds: {}, rt: {}, vistos: [] };
clasificar({ id: 'i1', hilo: 'hint', fecha: '2026-11-30T19:19:55Z', de: ITS, para: 'eortega@maho.cl,gmellado@maho.cl', asunto: 'Solicitud de inicio de procedimiento de multa – Cosemar SpA', adjuntos: [],
  texto: 'Estimado Edgar: adjunto informe técnico de respaldo para solicitar el inicio del procedimiento de multa. Queda respaldo en manifold pag 28.' }, st8, []);
caso('correo interno ITS → Edgar no crea manifold', () => { assert.deepStrictEqual(Object.keys(st8.manifolds), []); });
// Informes del agente a Edgar no se registran como correos
const st9 = { correos: {}, manifolds: {}, rt: {}, vistos: [] };
clasificar({ id: 'a1', hilo: 'hag', fecha: '2026-12-04T10:00:00Z', de: { nombre: 'edgar ortega riquelme', correo: 'edgar.ortega.riquelme@gmail.com' }, asunto: 'Informe agente Cosemar · 04-12-2026 · medición', adjuntos: [], texto: 'Resumen del agente' }, st9, []);
clasificar({ id: 'a2', hilo: 'hag2', fecha: '2026-12-07T10:00:00Z', de: { nombre: 'edgar ortega riquelme', correo: 'edgar.ortega.riquelme@gmail.com' }, asunto: 'Agente Cosemar · informe 07-12-2026', adjuntos: [], texto: 'Resumen del agente' }, st9, []);
caso('los informes del agente no entran como correos', () => { assert.deepStrictEqual(Object.keys(st9.correos), []); });
// Informes del agente con asunto «Cosemar · …» enviados desde el Gmail de Edgar a sí mismo (14 y 15-12-2026)
const st10 = { correos: {}, manifolds: {}, rt: {}, vistos: [] }, YO2 = { nombre: 'edgar ortega riquelme', correo: 'encargado@gmail.com' };
['Cosemar · Informe 15-12 · viraje (plazo lunes 21-12)', 'Cosemar · Urgente: manifold por viraje, plazo lunes 21-12-2026', 'Cosemar · decisión hoy: reemplazo del 940', 'Cosemar · informe agente 14-12-2026 (solo lectura)'].forEach((a, i) =>
  clasificar({ id: 'q' + i, hilo: 'hq' + i, fecha: '2026-12-15T10:00:00Z', de: YO2, asunto: a, adjuntos: [], texto: 'Edgar, informe de la ejecución. Manifold pág. 30, plazo de 5 días.' }, st10, []));
caso('los informes «Cosemar · …» del agente no entran como correos ni manifolds', () => { assert.deepStrictEqual(st10.correos, {}); assert.deepStrictEqual(st10.manifolds, {}); });
clasificar({ id: 'q9', hilo: 'hq9', fecha: '2026-12-15T10:00:00Z', de: YO2, para: 'jchinchayan@grupoebi.cl', asunto: 'Consulta sobre autorización de acceso a datos del sistema GPS', adjuntos: [], texto: 'Estimado, solicitamos confirmar.' }, st10, []);
caso('un correo de Edgar a Cosemar sí se registra', () => { assert.ok(st10.correos.hq9); });
if (fallas) { console.log(fallas + ' falla(s)'); process.exit(1); } else console.log('todas las pruebas del lector de Gmail pasan');
}
