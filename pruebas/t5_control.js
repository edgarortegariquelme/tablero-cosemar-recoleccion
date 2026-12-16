// Regresión sin red, credenciales, cambios de expediente ni envío de correo.
const assert = require('node:assert/strict');
const M = require('../motor/motor');
const {desdeLectura} = require('../acciones/drive');
assert.equal(desdeLectura({desde:'2026-11-20'}),'2026-11-20');
assert.equal(desdeLectura({desde:'2026-12-14',leido:'2026-12-16T14:03:24Z'}),'2026-12-16');
assert.equal(desdeLectura({inicio:'2026-12-16T03:45:00Z',leido:'2026-12-16T04:02:00Z'}),'2026-12-15');
assert.equal(desdeLectura({inicio:'2026-12-16T04:01:00Z'}),'2026-12-16');
assert.equal(desdeLectura({inicio:'2026-07-01T04:30:00Z'}),'2026-06-30');
const S = require('../acciones/siguiente_sancion');
const R = require('../acciones/recordatorio_its');
const G = require('../acciones/gmail');
const A = require('../acciones/alertas');
const fecha = '2026-12-16';
const doc = nombre => M.clasificar({id:'demo',nombre,ruta:'PROCESOS SANCIONATORIOS/99. PRUEBA',fecha:'2026-11-19',enlace:'respaldo'});
for (const [txt, valor] of [['1.584',1584],['1584',1584],['1.584,00',1584],['5',5],['15,5',15.5],['1.58',undefined]]) {
  const c = doc('Informe técnico proceso sancionatorio 99 '+txt+' UTM.pdf');
  assert.equal(c.monto, valor,txt); assert.equal(c.modulo,'Revisión');
}
for (const n of ['BORRADOR OFICIO DE CARGOS','SUPERADO INFORME','CONSTANCIA SIN DESCARGOS','MAIL coordinación visita','DECRETO FIRME LA MULTA']) {
  const c=doc(n+' PROCESO SANCIONATORIO 99.pdf');
  assert.equal(M.aplicar([],c,fecha).registro.modulo,'Revisión',n);
}
const ev=(hito,fecha,verificacion='Acreditado')=>({clave:'SAN|PS99|'+hito,entidad:'PS99',modulo:'Sanción',fecha,fechaTipo:'Acto acreditado',hito,verificacion,documento:hito+'.pdf'});
const prop=xs=>S.proponer(xs,fecha,{PS99:{titulo:'Prueba'}})[0];
const inf={...ev('informe_tecnico','2026-11-04'),monto:1584,unidadMonto:'UTM'};
const sin=ev('sin_descargos','2026-12-15');
for(const xs of [[sin],[inf,ev('oficio_cargos','2026-12-14'),sin],[inf,ev('comunicacion_empresa','2026-11-20')],[inf,ev('oficio_cargos','2026-11-20','Reportado')],[inf,ev('oficio_cargos','2026-11-20'),ev('respuesta_empresa','2026-11-23'),sin]]) {
  assert.notEqual(prop(xs).etapa,'memo178');
}
assert.equal(prop([inf,ev('oficio_cargos','2026-11-20'),sin]).etapa,'memo178');
const p5=prop([ev('decreto_final','2026-11-25'),ev('derivacion_cobro',null,'Por verificar')]);
assert.equal(p5.etapa,'verificar_cobro'); assert.equal(p5.documentos.length,0);
const ps=prop([ev('decreto_multa','2026-10-08'),{...ev('notificacion','2026-11-20','Reportado'),fechaTipo:'Fecha de archivo'}]);
assert.equal(ps.documentos.length,0);
for (const texto of ['no se ha cerrado','no se cierra','no subsanado','¿está cerrado?','se cierra cuando llegue el informe','cerrado si se aprueba','pendiente','> cerrado']) {
  assert.ok(!R.cierresDeRecordatorio('pág. 28: '+texto).some(r=>r.cerrado),texto);
  const st={correos:{},manifolds:{'2026-28':{estado:'Abierto',respaldo:'https://mail.google.com/mail/u/0/#all/test'}},rt:{}};
  G.clasificar({fecha:'2026-12-16T15:00:00Z',asunto:'Manifold página 28',hilo:'test',texto,de:{correo:'hgomez@maho.cl'},adjuntos:[]},st,[]);
  assert.equal(st.manifolds['2026-28'].estado,'Abierto');
}
assert.equal(R.cierresDeRecordatorio('MF-2026-28: cerrado\nMF-2026-28: abierto').length,0);
assert.equal(R.cierresDeRecordatorio('MF-2026-28: cerrado')[0].cerrado,true);
const st={correos:{},manifolds:{},rt:{}};
const msg={fecha:'2026-12-04T15:00:00Z',asunto:'INFORME POR LOS SERVICIOS MES DE NOVIEMBRE 2026',hilo:'test',texto:'Informe',de:{correo:'usuario@grupoebi.cl'},adjuntos:[]};
G.clasificar(msg,st,[]);G.clasificar({...msg,asunto:'Re: '+msg.asunto,fecha:'2026-12-07T15:00:00Z',de:{correo:'usuario@maho.cl'}},st,[]);
assert.equal(st.correos.test.informe.fecha,'2026-12-04');
console.log('Reglas de montos, cargos, cobro, cierres y recepción de informes OK');
if(process.argv.includes('--corte-2026')) {
  const calc=id=>A.alertas(fecha,id);
  const ciclos=calc('c_ciclo'), c=ciclos.find(x=>x.clave==='rec|2026-11');
  assert.equal(c.pasos.informe_trabajos.fecha,'2026-12-04');
  assert.equal(c.espera.hasta,'2027-01-31');
  assert.equal(c.pagoLimite,null);
  assert.equal(ciclos.find(x=>x.clave==='df|2026-11').ocLimite,null);
  assert.ok(!ciclos.some(x=>x.egreso));
  const egresos=calc('c_egresos');
  const matriz=calc('c_matriz_pagos');
  assert.equal(matriz.filter(x=>x.pago===1 && /^2026-0[1-9]$/.test(x.periodo)).length,9);
  assert.ok(!matriz.some(x=>x.pago===2));
  assert.equal(matriz.find(x=>x.periodo==='2026-10').pago,0);
  assert.equal(matriz.find(x=>x.periodo==='2026-11').informe_trabajos,2);
  assert.equal(egresos.length,48); assert.equal(egresos.filter(x=>x.verificado).length,0);
  const df=calc('c_df_resumen')[0], p=calc('c_presupuesto');
  assert.equal(df.diferencia,-2);assert.equal(df.sinMemo,175574673);
  assert.equal(p[1].deficit,260752512);assert.equal(p[2].deficit,1150626280);assert.equal(p[2].sinIPC,1083090286);
  const sanc=calc('c_sanciones'), alertas=calc('c_alertas');
  const req=S.proponer(S.libro(),fecha).find(x=>x.id==='PS07');
  assert.equal(req.etapa,'revisar'); assert.ok(!req.plazo.vence && !req.documentos.length);
  assert.ok(!sanc.find(s=>s.id==='PS03').firme);
  assert.match(sanc.find(s=>s.id==='PS05').siguiente,/onciliar/);
  assert.ok(!alertas.some(a=>/debe entregar el informe de noviembre|sin recurso|descontar la multa del proceso 3/.test(a.texto)));
  assert.ok(ciclos.find(x=>x.clave==='rec|2026-10').memoPagoBloqueado);
  console.log('Corte 16-12 OK',JSON.stringify({df,p,alertas:alertas.length}));
}
