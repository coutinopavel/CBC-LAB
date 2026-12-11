import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { crearPoolPostgres } from '../../apps/api/src/postgres/pool.ts'
import { leerConfiguracionPostgres } from '../../apps/api/src/postgres/configuracion.ts'
import { escenarioDemo, politicasDemo } from '../../apps/api/test/demo.fixture.ts'

const ruta = '/api/v1/demo/autorizacion/recursos'

export async function prepararDemoHttps(migrador, actor) {
  const app = crearPoolPostgres(leerConfiguracionPostgres(process.env,'app'),()=>{})
  try {
    const datos = await escenarioDemo(migrador)
    const politicas = await politicasDemo(app)
    const base = { asignacionId:randomUUID(), usuarioId:actor, laboratorioId:datos.f.sede }
    await migrador.query(`INSERT INTO cbc_infra.organizacion_asignaciones (id,usuario_id,laboratorio_id)
      VALUES ($1,$2,$3)`,[base.asignacionId,actor,base.laboratorioId])
    await politicas.repo.conceder(datos.concesion(politicas.lector,base))
    await politicas.repo.conceder(datos.concesion(politicas.editor,base))
    return {visible:datos.id, oculto:datos.remoto}
  } finally { await app.end() }
}

export async function comprobarDemoHttps(pagina, anonimo, origen, datos, csrf) {
  const actual = ruta + '/' + datos.visible
  const oculto = ruta + '/' + datos.oculto
  assert.equal((await anonimo.request.get(origen + actual)).status(),401)

  const leer = url => pagina.evaluate(async path => {
    const r = await fetch(path)
    return {estado:r.status, etag:r.headers.get('etag'), json:await r.json()}
  },url)
  const lista = await leer(ruta + '?limite=1')
  assert.equal(lista.estado,200)
  assert.equal(lista.json.total,3)
  assert.equal(lista.json.recursos.length,1)
  const denegado = await leer(oculto)
  const inexistente = await leer(ruta + '/' + randomUUID())
  assert.deepEqual([denegado.estado,denegado.json.codigo],[inexistente.estado,inexistente.json.codigo])
  assert.equal(denegado.estado,404)
  const previa = await leer(actual)
  assert.equal(previa.estado,200)
  assert.equal(previa.etag,'"1"')

  const cambiar = (csrfEnviado, ifMatch, body = {contenido:'Validado en Chromium'}) =>
    pagina.evaluate(async ({path,csrfEnviado,ifMatch,body}) => {
      const headers = {'Content-Type':'application/json'}
      if (csrfEnviado) headers['X-CSRF-Token']=csrfEnviado
      if (ifMatch) headers['If-Match']=ifMatch
      const r=await fetch(path,{method:'PATCH',headers,body:JSON.stringify(body)})
      return {estado:r.status,etag:r.headers.get('etag')}
    },{path:actual,csrfEnviado,ifMatch,body})

  assert.equal((await cambiar(undefined,'"1"')).estado,403)
  assert.equal((await cambiar(csrf,undefined)).estado,428)
  const origenInvalido = await pagina.request.patch(origen + actual,{
    headers:{Origin:'https://externo.test:3443','X-CSRF-Token':csrf,'If-Match':'"1"'},
    data:{contenido:'Solicitud sintética desde otro origen'},
  })
  assert.equal(origenInvalido.status(),403)
  assert.equal((await cambiar(csrf,'"1"',{contenido:'Inválido',usuarioId:randomUUID()})).estado,400)
  assert.deepEqual(await cambiar(csrf,'"1"'),{estado:200,etag:'"2"'})
  assert.equal((await cambiar(csrf,'"1"')).estado,412)
  const guardado = await leer(actual)
  assert.equal(guardado.json.contenido,'Validado en Chromium')
  assert.equal(guardado.json.revision,2)
}
