/* Regresión del cruce de cierres (acciones/cruce_cierres.js). Caso real: bono SUBDERE 2026 (16-12-2026). */
const assert = require('assert'), { posiblesCierres } = require('../acciones/cruce_cierres.js');
let fallas = 0; const caso = (n, f) => { try { f(); console.log('ok  ', n); } catch (e) { fallas++; console.log('FALLA', n, '→', e.message); } };
const temas = [
  { id: 'subdere', texto: 'Rendición y cierre del bono SUBDERE 2026', fecha: '2026-11-09' },
  { id: 'gps', texto: 'Consulta sobre autorización de acceso a datos del sistema GPS de la flota (Contrato ID 3447-86-LR23)', fecha: '2026-11-30' },
  { id: 'garita', texto: 'Puesto de trabajo para funcionario municipal en la garita de báscula', fecha: '2026-09-02' }
];
const docs = [
  { documento: '2344.2026 MEMO_Cierre_Rendicion_Bono_SUBDERE_2026_COSEMAR.docx', fecha: '2026-11-30', respaldo: 'x' },
  { documento: '2026-11 - rendicion final bono subdere 2026 cosemar.pdf', fecha: '2026-11-30', respaldo: 'y' },
  { documento: '2211.2026 MEMO FINANZAS PIDE OC OCTUBRE 2026.docx', fecha: '2026-11-05', respaldo: 'z' },
  { documento: 'DECRETO cierre proceso multa 5.pdf', fecha: '2026-12-01', respaldo: 'w' },
  { documento: 'Memo cierre bono SUBDERE 2025.docx', fecha: '2025-12-01', respaldo: 'v' }
];
const r = posiblesCierres(temas, docs);
caso('el memo de cierre y la rendición final marcan el bono SUBDERE', () => { assert.ok(r.subdere); assert.ok(r.subdere.comun.includes('subdere')); });
caso('un documento sin palabra de cierre no marca nada', () => { assert.ok(!Object.values(r).some(m => /PIDE OC/.test(m.documento))); });
caso('un cierre de otro tema no marca temas ajenos', () => { assert.ok(!r.gps); assert.ok(!r.garita); });
caso('un documento anterior al tema no lo marca', () => { const x = posiblesCierres([{ id: 's', texto: 'bono SUBDERE', fecha: '2026-11-09' }], [docs[4]]); assert.ok(!x.s); });
if (fallas) { console.log(fallas + ' falla(s)'); process.exit(1); } else console.log('todas las pruebas del cruce de cierres pasan');
