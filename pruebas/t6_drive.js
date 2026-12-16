// Puente y consumidor reales con Drive en memoria. Sin red, permisos ni correo.
const assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm');
const {leerPaginas} = require('../acciones/drive');
const fuente = fs.readFileSync(require.resolve('../acciones/puente_gmail.gs'), 'utf8');
async function probar(total) {
  const guardados = new Map(), raiz = { getId:()=> 'raiz', getName:()=> 'carpeta' };
  function iterador(i) {
    return { hasNext:()=> i < total, getContinuationToken:()=>String(i), next(){
      const id = String(++i);
      return { getId:()=>id, getName:()=>id, getUrl:()=>'', getLastUpdated:()=>new Date(0),
        getParents:()=>({hasNext:()=>true,next:()=>raiz}) };
    }};
  }
  const entorno = {
    DriveApp:{searchFiles:()=>iterador(0),continueFileIterator:t=>iterador(Number(t))},
    Utilities:{getUuid:require('crypto').randomUUID}, CacheService:{getScriptCache:()=>({
      get:k=>guardados.get(k),put:(k,v)=>guardados.set(k,v)})}
  };
  vm.runInNewContext(fuente,entorno);
  const pedir = async u=>({ok:true,json:async()=>entorno.drive_('2026-12-16','raiz',u.searchParams.get('pagina'))});
  const lista = await leerPaginas(new URL('https://prueba.invalid'),pedir);
  assert.equal(lista.length,total);
  assert.equal(new Set(lista.map(x=>x.id)).size,total);
  assert.equal(guardados.size,Math.max(0,Math.ceil(total/400)-1));
  if (guardados.size) {
    const pag = [...guardados.keys()][0].slice(6);
    assert.ok(entorno.drive_('2026-12-16','otra',pag).error);
    guardados.clear();
    await assert.rejects(leerPaginas(new URL('https://prueba.invalid/?pagina='+pag),pedir),/no completó/);
  }
}
(async()=>{
  for (const n of [0,1,399,400,401,800,803]) await probar(n);
  const simular = j=>leerPaginas(new URL('https://prueba.invalid'),async()=>({ok:true,json:async()=>j}));
  assert.equal((await simular({revisados:399,archivos:[]})).length,0);
  await assert.rejects(simular({revisados:400,archivos:[]}),/parcial/);
  await assert.rejects(simular({revisados:400,archivos:[],siguiente:require('crypto').randomUUID()}),/parcial/);
  await assert.rejects(simular({archivos:[]}),/incompleta/);
  console.log('Drive OK: límites de lote, compatibilidad, caducidad, carpeta, repetición y errores.');
})().catch(e=>{ console.error(e); process.exitCode=1; });
