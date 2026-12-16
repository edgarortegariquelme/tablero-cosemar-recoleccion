/* t4 · Paso siguiente de los procesos sancionatorios (acciones/siguiente_sancion.js)
   Guarda principal (lección del proceso 7): nunca proponer el decreto del BA 178 sin cargos notificados (BA 176)
   y sin el plazo de descargos vencido (BA 177). Sale con código 1 si algo falla. */
const S = require('../acciones/siguiente_sancion.js');
let fallas = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fallas++; };
const meta = { PS99: { titulo: 'Caso de prueba', obligacion: 'OB-35' } };
let n = 0;
const ev = (hito, fecha, x) => Object.assign({ clave: 'SAN|PS99|' + hito + '|' + (++n), modulo: 'Sanción', entidad: 'PS99', hito, fecha, fechaTipo: 'Acto acreditado', verificacion: 'Acreditado', documento: hito + '.pdf' }, x || {});
const prop = (evs, hoy) => S.proponer(evs, hoy, meta).find(p => p.id === 'PS99');

// 1. Requerimiento con plazo (BA 144) vencido → iniciar cargos, nunca decreto
const req = [ev('manifold', '2026-06-05'), ev('requerimiento', '2026-06-05', { plazo: 5 })];
let p = prop(req, '2026-12-16');
ok(p.etapa === 'inicio', '1 requerimiento vencido → inicio (' + p.etapa + ')');
ok(p.documentos.some(d => /Oficio de cargos/.test(d.titulo)) && p.documentos.some(d => /Libro de Servicio/.test(d.titulo)), '1 trae oficio de cargos y texto del manifold');
ok(!p.documentos.some(d => /BA 178/.test(d.titulo)), '1 no trae memo del BA 178');

// 2. Comunicación con plazo pero sin monto ni informe → sigue siendo inicio
p = prop([ev('manifold', '2026-06-05'), ev('comunicacion_empresa', '2026-06-05')], '2026-12-16');
ok(p.etapa === 'inicio' && !p.cargosNotificados, '2 comunicación sin cargos vencida → inicio (' + p.etapa + ')');

// 3. Requerimiento en plazo → espera
p = prop([ev('manifold', '2026-12-15'), ev('requerimiento', '2026-12-15', { plazo: 5 })], '2026-12-16');
ok(p.etapa === 'espera' && p.documentos.length === 0, '3 requerimiento en plazo → espera (' + p.etapa + ')');

// 4. Informe firmado con monto → oficio (aún sin cargos notificados)
const inf = req.concat([ev('informe_tecnico', '2026-12-16', { monto: 1584, unidadMonto: 'UTM' })]);
p = prop(inf, '2026-12-16');
ok(p.etapa === 'oficio', '4 informe sin oficio → oficio (' + p.etapa + ')');

// 5. Oficio notificado el 17-12: en plazo el 28-12 (practicada 18-12, 5 hábiles con feriado 25-12), vencido el 29-12
const ofi = inf.concat([ev('oficio_cargos', '2026-12-17')]);
p = prop(ofi, '2026-12-28');
ok(p.etapa === 'espera' && p.plazo.vence === '2026-12-28', '5a descargos en plazo hasta 28-12 → espera (' + p.etapa + ', vence ' + p.plazo.vence + ')');
p = prop(ofi, '2026-12-29');
ok(p.etapa === 'memo178' && p.cargosNotificados, '5b plazo de descargos vencido → memo178 (' + p.etapa + ')');
ok(p.documentos.length === 2 && /Constancia/.test(p.documentos[0].titulo) && /BA 178/.test(p.documentos[1].titulo), '5c trae constancia y memo 178');
ok(/1\.584 UTM/.test(p.documentos[1].html) && /BA 189/.test(p.documentos[1].html) && /BA 190/.test(p.documentos[1].html), '5d memo con monto y regla 189/190 (>500 UTM)');

// 6. Descargos presentados → resolución 179, no 178
p = prop(ofi.concat([ev('respuesta_empresa', '2026-12-23')]), '2026-12-29');
ok(p.etapa === 'resolucion179', '6 descargos → resolución BA 179 (' + p.etapa + ')');

// 7. Decreto → publicación; notificación vencida → firmeza; firme → cobro; con derivación → verificar
const dec = ofi.concat([ev('sin_descargos', '2026-12-29'), ev('memo_secmun', '2026-12-30'), ev('decreto_multa', '2027-01-08', { monto: 1584, unidadMonto: 'UTM' })]);
ok(prop(dec, '2027-01-08').etapa === 'publicacion', '7a decreto → publicación');
const notif = dec.concat([ev('notificacion', '2027-01-11')]);
ok(prop(notif, '2027-01-12').etapa === 'espera', '7b reposición en plazo → espera');
ok(prop(notif, '2027-01-25').etapa === 'firmeza', '7c reposición vencida → firmeza');
ok(prop(dec.concat([ev('decreto_firme', '2027-01-26')]), '2027-01-26').etapa === 'cobro', '7d firme → cobro');
ok(prop(dec.concat([ev('decreto_firme', '2027-01-26'), ev('derivacion_cobro', null, { verificacion: 'Por verificar' })]), '2027-01-26').etapa === 'verificar_cobro', '7e derivación citada → verificar, no duplicar memo');

// 8. Barrido: ninguna etapa memo178 sin cargos notificados y plazo vencido, en todos los escenarios anteriores
const escenarios = [req, inf, ofi, dec, notif];
['2026-06-10', '2026-12-16', '2026-12-28', '2026-12-29', '2027-02-01'].forEach(h => escenarios.forEach(e => {
  const q = prop(e, h); if (q.etapa === 'memo178' && !(q.cargosNotificados && q.plazo && (q.plazo.estado === 'vencido' || q.ultimo === 'sin_descargos'))) ok(false, '8 memo178 prematuro ' + h);
}));
ok(true, '8 barrido sin memo178 prematuro');

// 9. Datos reales
const reales = S.proponer(S.libro(), '2026-12-16');
const r = id => reales.find(x => x.id === id) || {};
// Aislar la prueba de la fórmula del estado cambiante del expediente.
const simularReq = (fechaTipo, verificacion) => S.proponer(S.libro().map(e =>
  e.entidad === 'PS07' && e.hito === 'requerimiento' ? {...e,fechaTipo,verificacion} : e
), '2026-12-16').find(x=>x.id==='PS07');
const archivo = simularReq('Fecha de archivo','Reportado');
ok(archivo.etapa === 'revisar' && !archivo.plazo.vence && !archivo.documentos.length, '9a fecha de archivo sin vencimiento ni cargo');
ok(simularReq('Acto acreditado','Reportado').etapa === 'revisar', '9a reporte sin acreditación requiere revisión');
const notificado = simularReq('Acto acreditado','Acreditado');
ok(notificado.etapa === 'inicio' && notificado.documentos.some(d => /1\.584 UTM/.test(d.titulo)), '9a requerimiento acreditado y vencido habilita borrador por 1.584 UTM');
ok(!reales.some(x => x.etapa === 'memo178'), '9b ningún proceso real con memo178');
['PS01', 'PS02', 'PS04', 'PS06'].forEach(id => ok(r(id).etapa === 'cerrado', '9c ' + id + ' cerrado sin propuesta'));
ok(reales.every(x => x.documentos.every(d => !/undefined|NaN|\[object/.test(d.html))), '9d borradores sin undefined/NaN');

// 10. Selección: fuera de horario no envía; dedup por clave
const t = reales.filter(x => x.id !== 'PS07' && x.documentos.length).concat(notificado);
ok(S.seleccionar(t, {}, '2026-12-19T15:00:00Z').enviar.length === 0, '10a sábado: no envía');
ok(S.seleccionar(t, {}, '2026-12-16T15:00:00Z').enviar.length === t.length, '10b día hábil 12h: envía las nuevas');
const env = {}; t.forEach(x => env[x.clave] = '2026-12-16');
ok(S.seleccionar(t, env, '2026-12-16T15:00:00Z').enviar.length === 0, '10c ya enviadas: no repite');

console.log(fallas ? fallas + ' FALLAS' : 'TODO OK');
process.exit(fallas ? 1 : 0);
