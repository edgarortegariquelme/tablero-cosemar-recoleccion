/* Cruce de cierres: documentos de Drive que podrían cerrar un tema que la app aún muestra abierto.
   Caso que lo originó (16-12-2026): el memo 2344/2026 «Cierre rendición bono SUBDERE» y la rendición final de Cosemar
   entraron a Drive el 30-11, el lector los dejó «por clasificar» y el correo del bono siguió «Esperando a Cosemar».
   Regla: un documento cuyo nombre indica cierre (cierre, rendición final, devolución, acta de entrega, finiquito, da por cerrado,
   resuelve, rechaza/acoge reposición) y que comparte una palabra distintiva con el tema abierto, posterior a la fecha del tema,
   marca el tema «Revisar cierre» con el enlace al documento. No cierra solo: la confirmación es del encargado. */
const DOC_CIERRE = /cierre|cierra|rendici[oó]n\s*(?:anual\s*)?final|devoluci[oó]n|reintegro|acta\s*(?:de\s*)?(?:entrega|recepci)|finiquit|da\s*por\s*cerrad|resuelve|acoge|rechaza|subsana|regulariza/i;
// Palabras demasiado comunes en este contrato para identificar un tema.
const COMUNES = new Set(('solicitud respuesta cosemar contrato servicio servicios informe informa estado pendiente recoleccion recolección ' +
  'municipalidad municipal hospicio residuos solidos sólidos domiciliarios memo memorandum oficio correo documento antecedentes ' +
  'proceso procesos cierre rendicion rendición devolucion devolución final anual sobre desde hasta para entre según segun ' +
  'empresa trabajo trabajos camion camión móvil movil vehiculo vehículo revision revisión tecnica técnica ' +
  'noviembre diciembre octubre septiembre agosto julio junio enero febrero marzo abril mayo').split(' '));
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[_.\-–—·()]/g, ' ');
// Palabras distintivas de un texto: ≥5 letras no comunes, o códigos con dígitos (TCXV47, 3447-86, 12010). Los años solos no cuentan.
function claves(t) {
  const out = new Set();
  norm(t).split(/\s+/).forEach(w => {
    w = w.replace(/[^a-z0-9ñ]/g, '');
    if (!w || COMUNES.has(w)) return;
    if (/^\d{4}$/.test(w) && +w >= 2020 && +w <= 2035) return;
    if (/\d/.test(w) ? w.length >= 3 : w.length >= 5) out.add(w);
  });
  return out;
}
/* temas: [{ id, texto, fecha }]; docs: [{ documento, fecha, respaldo }] → { [id]: { documento, fecha, respaldo, comun } } (el más reciente). */
function posiblesCierres(temas, docs) {
  const res = {};
  const candidatos = (docs || []).filter(d => DOC_CIERRE.test(norm(d.documento).replace(/\s+/g, ' ')));
  (temas || []).forEach(t => {
    const kt = claves(t.texto);
    candidatos.forEach(d => {
      if (t.fecha && d.fecha && d.fecha < t.fecha) return;
      const comun = [...claves(d.documento)].filter(w => kt.has(w));
      if (!comun.length) return;
      if (!res[t.id] || (d.fecha || '') > (res[t.id].fecha || '')) res[t.id] = { documento: d.documento, fecha: d.fecha, respaldo: d.respaldo, comun };
    });
  });
  return res;
}
module.exports = { posiblesCierres, claves, DOC_CIERRE };
