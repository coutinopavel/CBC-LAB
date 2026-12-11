import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { setTimeout as esperar } from 'node:timers/promises'
import type { Pool, PoolClient } from 'pg'
import { crearPilotoAutorizacion } from '../src/autorizacion/demo/aplicacion.ts'
import type { EdicionCoordinada } from '../src/autorizacion/demo/aplicacion.ts'
import { crearAlmacenDemoPostgres } from '../src/autorizacion/demo/postgres.ts'
import { crearPersistenciaAutorizacionPostgres } from '../src/autorizacion/infraestructura/postgres.ts'
import { escenarioDemo, motivoDemo, pasadoDemo, politicasDemo, referenciasDemo } from './demo.fixture.ts'

const contenido = 'Cambio sintético'

function barrera() {
  let resolve!: () => void
  const promise = new Promise<void>(fin => { resolve = fin })
  return { promise, resolve }
}

async function observar(pool: Pool, condicion: 'espera_a' | 'bloqueada', pid: number) {
  const sql = condicion === 'espera_a'
    ? 'SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE $1::integer = ANY(pg_blocking_pids(pid))) AS espera'
    : 'SELECT cardinality(pg_blocking_pids($1)) > 0 AS espera'
  const hasta = Date.now() + 420
  while (Date.now() < hasta) {
    if ((await pool.query<{espera:boolean}>(sql,[pid])).rows[0]?.espera) return
    await esperar(5)
  }
  assert.fail('No se observó el bloqueo esperado')
}

async function pid(c: PoolClient) {
  return (await c.query<{pid:number}>('SELECT pg_backend_pid() AS pid')).rows[0]!.pid
}

async function esperarReloj(migrador: Pool, fin: Date) {
  const reloj = Date.now() + 1400
  while (Date.now() < reloj) {
    if ((await migrador.query<{cumplido:boolean}>('SELECT clock_timestamp() >= $1 AS cumplido',[fin])).rows[0]?.cumplido) return
    await esperar(8)
  }
  assert.fail('PostgreSQL no alcanzó el límite temporal esperado')
}

export function registrarPruebasDemo(app: Pool, migrador: Pool) {
  test('autorización transaccional sintética con PostgreSQL real', async t => {
    const almacen = crearAlmacenDemoPostgres(app)
    const piloto = crearPilotoAutorizacion(almacen)
    const p = await politicasDemo(app)
    const repositorio = (cliente: PoolClient) => crearPersistenciaAutorizacionPostgres(cliente, referenciasDemo)
    const oculto = {codigo:'recurso_no_encontrado'}
    const inicial = async () => {
      const e = await escenarioDemo(migrador)
      const grant = e.concesion(p.editor)
      await p.repo.conceder(grant)
      return { ...e, grant }
    }
    const revision = async (id: string) => (await migrador.query<{revision:number; contenido:string}>(
      'SELECT revision,contenido FROM cbc_infra.demo_aut_recursos WHERE id=$1',[id],
    )).rows[0]
    const revocar = (cliente: PoolClient, id: string) => repositorio(cliente).revisarConcesion({
      id, accion:'revocar', revisionEsperada:1, referencia:motivoDemo,
    })
    const modificarCon = (envolver: (contexto: EdicionCoordinada) => EdicionCoordinada) =>
      crearPilotoAutorizacion({ ...almacen, coordinar: (actor,id,operar) =>
        almacen.coordinar(actor,id,edicion => operar(envolver(edicion))) }).modificar

    await t.test('privilegios de la rutina y columnas del recurso acotados al piloto', async () => {
      const {rows:[info]} = await migrador.query(`
        SELECT pg_get_userbyid(p.proowner) AS propietario, r.rolsuper, p.prosecdef, p.proconfig,
          has_function_privilege('public',p.oid,'EXECUTE') AS publica,
          has_function_privilege('cbc_app',p.oid,'EXECUTE') AS runtime
        FROM pg_proc p JOIN pg_roles r ON r.oid=p.proowner
        WHERE p.oid='cbc_infra.demo_aut_coordinar(uuid,uuid)'::regprocedure
      `)
      assert.deepEqual(info,{propietario:'cbc_migraciones',rolsuper:false,prosecdef:true,
        proconfig:['search_path=pg_catalog, pg_temp'],publica:false,runtime:true})
      const {rows:[acl]}=await app.query(`
        SELECT has_any_column_privilege(current_user,'cbc_infra.aut_politica_comun','UPDATE') AS politica,
          has_any_column_privilege(current_user,'cbc_infra.organizacion_puestos_sedes','UPDATE') AS disponibilidad,
          has_column_privilege(current_user,'cbc_infra.demo_aut_recursos','laboratorio_id','UPDATE') AS traslado,
          has_column_privilege(current_user,'cbc_infra.demo_aut_recursos','revision','UPDATE') AS revision
      `)
      assert.deepEqual(acl,{politica:false,disponibilidad:false,traslado:false,revision:false})
      await assert.rejects(app.query('SELECT cbc_infra.demo_aut_coordinar(NULL,$1)',[randomUUID()]),{code:'22023'})
      assert.deepEqual((await app.query('SELECT cbc_infra.demo_aut_coordinar($1,$2) AS ids',[randomUUID(),randomUUID()])).rows,
        [{ids:[]}])
    })

    await t.test('la rutina ignora una relación temporal homónima en la sesión migradora', async () => {
      const e=await inicial()
      const c=await migrador.connect()
      try {
        await c.query('BEGIN')
        await c.query('CREATE TEMP TABLE demo_aut_recursos (id uuid) ON COMMIT DROP')
        await c.query('SET LOCAL search_path = pg_temp, public')
        const {rows}=await c.query('SELECT cbc_infra.demo_aut_coordinar($1,$2) AS ids',[e.f.actor,e.id])
        assert.deepEqual(rows,[{ids:[e.grant.id]}])
      } finally { await c.query('ROLLBACK'); c.release() }
      assert.equal((await revision(e.id))?.revision,1)
    })

    await t.test('colección filtra antes de paginar y ni puesto ni sede conceden permisos', async () => {
      const e = await escenarioDemo(migrador)
      const puesto = randomUUID()
      await p.repo.crearPuesto({id:puesto,clave:'puesto-'+puesto,nombre:'Puesto sintético',
        descripcion:'',distribucion:'pendiente'})
      await p.repo.crearOcupacion({...e.base,id:randomUUID(),puestoId:puesto,alcance:{tipo:'laboratorio'},
        inicio:pasadoDemo,fin:null})
      assert.equal((await piloto.listar(e.f.actor,1,1)).total,0)
      const adscripcionId=randomUUID()
      await p.repo.crearAdscripcion({...e.base,id:adscripcionId,areaId:e.f.area,inicio:pasadoDemo,fin:null})
      await p.repo.conceder(e.concesion(p.lector,{alcance:{tipo:'area',areaId:e.f.area,adscripcionId}}))
      assert.equal((await piloto.consultar(e.f.actor,e.id)).id,e.id)
      for (const id of [e.vecina,e.soloSede,e.remoto,randomUUID()]) await assert.rejects(piloto.consultar(e.f.actor,id),oculto)
      await assert.rejects(piloto.modificar(e.f.actor,e.id,1,contenido),oculto)
      const asignacionRemota={usuarioId:e.f.actor,laboratorioId:e.f.otraSede,asignacionId:e.f.asignacionOtraSede}
      await p.repo.conceder(e.concesion(p.editor,asignacionRemota))
      await p.repo.conceder(e.concesion(p.localSinPermiso))
      await assert.rejects(piloto.modificar(e.f.actor,e.id,1,contenido),oculto)
      await p.repo.conceder(e.concesion(p.editor))
      assert.equal((await piloto.modificar(e.f.actor,e.vecina,1,contenido)).revision,2)
      await assert.rejects(piloto.modificar(e.f.actor,e.vecina,1,contenido),{codigo:'revision_obsoleta'})
      const primera = await piloto.listar(e.f.actor,1,1)
      const segunda = await piloto.listar(e.f.actor,2,1)
      assert.deepEqual([primera.total,segunda.total], [1,1])
      assert.equal(primera.recursos[0]?.id,e.id)
      assert.deepEqual(segunda.recursos,[])
    })

    for (const decision of ['COMMIT','ROLLBACK'] as const) {
      await t.test(`revocación toma la asignación primero y termina con ${decision}`, async () => {
        const e = await inicial()
        const c = await app.connect()
        try {
          const bloqueo = await pid(c)
          await c.query('BEGIN')
          await revocar(c,e.grant.id)
          const escritura = piloto.modificar(e.f.actor,e.id,1,contenido).catch((error:unknown)=>error)
          try {
            await observar(migrador,'espera_a',bloqueo)
          } finally { await c.query(decision) }
          const resultado = await escritura
          if (decision==='COMMIT') {
            assert.deepEqual((resultado as {codigo:string}).codigo,oculto.codigo)
            assert.equal((await revision(e.id))?.revision,1)
          } else {
            assert.equal((await revision(e.id))?.revision,2)
          }
        } finally {
          await c.query('ROLLBACK')
          c.release()
        }
      })
    }

    for (const rollback of [false,true]) {
      await t.test(`escritura ordenada primero con ${rollback ? 'rollback' : 'commit'} hace esperar la revocación`, async () => {
        const e = await inicial()
        const escritor = await app.connect()
        const bloqueo = await pid(escritor)
        await escritor.query('BEGIN')
        let revocacion: Promise<unknown> | undefined
        try {
          const editar = modificarCon(edicion => ({...edicion, escribir:async (...argumentos) => {
            const respuesta = await edicion.escribir(...argumentos)
            revocacion = revocar(escritor,e.grant.id).catch((error:unknown)=>error)
            await observar(migrador,'bloqueada',bloqueo)
            if (rollback) throw new Error('Revertir demostración')
            return respuesta
          }}))
          if (rollback) await assert.rejects(editar(e.f.actor,e.id,1,contenido),/Revertir demostración/)
          else assert.equal((await editar(e.f.actor,e.id,1,contenido)).revision,2)
          assert.equal(await revocacion,2)
          await escritor.query('COMMIT')
          await assert.rejects(piloto.modificar(e.f.actor,e.id,rollback ? 1 : 2,contenido),oculto)
          assert.equal((await revision(e.id))?.revision,rollback ? 1 : 2)
        } finally {
          await escritor.query('ROLLBACK')
          escritor.release()
        }
      })
    }

    for (const cambio of ['politica','actor','asignacion','traslado'] as const) {
      await t.test(`${cambio} confirmado antes de reevaluar impide el efecto anterior`, async () => {
        const e = await inicial()
        const c = await migrador.connect()
        try {
          const bloqueador = await pid(c)
          const esperada = cambio === 'politica' ? (await p.repo.consultarActivacion())?.revision ?? null : null
          await c.query('BEGIN')
          switch (cambio) {
            case 'politica': await repositorio(c).activarPolitica(p.vacia,esperada); break
            case 'actor': await c.query("UPDATE cbc_infra.organizacion_usuarios SET estado='inactivo' WHERE id=$1",[e.f.actor]); break
            case 'asignacion': await c.query("UPDATE cbc_infra.organizacion_asignaciones SET estado='inactivo' WHERE id=$1",[e.f.asignacion]); break
            case 'traslado': await c.query('UPDATE cbc_infra.demo_aut_recursos SET laboratorio_id=$2,area_id=$3 WHERE id=$1',
              [e.id,e.f.otraSede,e.f.otraArea]); break
          }
          const escritura = piloto.modificar(e.f.actor,e.id,1,contenido).catch((error:unknown)=>error)
          try { await observar(migrador,'espera_a',bloqueador) } finally { await c.query('COMMIT') }
          assert.equal((await escritura as {codigo:string}).codigo,oculto.codigo)
          assert.deepEqual(await revision(e.id),{revision:cambio==='traslado' ? 2 : 1,contenido:'Texto sintético'})
        } finally {
          await c.query('ROLLBACK')
          c.release()
          if (cambio==='politica') await p.activar(p.politica)
        }
      })
    }

    async function conOcupacion() {
      const e=await escenarioDemo(migrador)
      const puesto=randomUUID(), ocupacionId=randomUUID()
      const grant=e.concesion(p.editor,{ocupacionId})
      await p.repo.crearPuesto({id:puesto,clave:'puesto-'+puesto,nombre:'Puesto sintético',descripcion:'',distribucion:'confirmada'})
      const registrar=()=>migrador.query(`INSERT INTO cbc_infra.organizacion_puestos_sedes
        (puesto_id,laboratorio_id,estado,referencia) VALUES ($1,$2,'activo',$3)`,[puesto,e.f.sede,motivoDemo])
      await registrar()
      await p.repo.crearOcupacion({...e.base,id:ocupacionId,puestoId:puesto,alcance:{tipo:'laboratorio'},inicio:pasadoDemo,fin:null})
      await p.repo.conceder(grant)
      return { ...e, grant, puesto, registrar, retirar:(c:PoolClient)=>c.query(`
        UPDATE cbc_infra.organizacion_puestos_sedes SET estado='inactivo' WHERE puesto_id=$1 AND laboratorio_id=$2
      `,[puesto,e.f.sede]) }
    }

    await t.test('disponibilidad retirada primero invalida; una fila nueva sin bloqueo no sustenta la decisión', async () => {
      const e=await conOcupacion()
      const c=await migrador.connect()
      try {
        const bloqueador=await pid(c)
        await c.query('BEGIN')
        await e.retirar(c)
        const escritura=piloto.modificar(e.f.actor,e.id,1,contenido).catch((error:unknown)=>error)
        try { await observar(migrador,'espera_a',bloqueador) } finally { await c.query('COMMIT') }
        assert.equal((await escritura as {codigo:string}).codigo,oculto.codigo)
      } finally { await c.query('ROLLBACK'); c.release() }
      assert.equal((await revision(e.id))?.revision,1)
      // Simula el supuesto excepcional de aprovisionamiento técnico de una fila ausente.
      await migrador.query('DELETE FROM cbc_infra.organizacion_puestos_sedes WHERE puesto_id=$1 AND laboratorio_id=$2',
        [e.puesto,e.f.sede])
      const editar=crearPilotoAutorizacion({...almacen,coordinar:(actor,id,operar)=>almacen.coordinar(actor,id,async edicion=>{
        assert.deepEqual(edicion.soportesProtegidos,[])
        await e.registrar()
        return operar(edicion)
      })}).modificar
      await assert.rejects(editar(e.f.actor,e.id,1,contenido),oculto)
      assert.equal((await revision(e.id))?.revision,1)
    })

    for (const cambio of ['politica','disponibilidad'] as const) {
      await t.test(`${cambio} espera el efecto protegido que ya adquirió los bloqueos`, async () => {
        const e=await conOcupacion()
        const escritor=await (cambio === 'politica' ? app : migrador).connect()
        const escritorPid=await pid(escritor)
        const esperada=(await p.repo.consultarActivacion())?.revision ?? null
        let pendiente: Promise<unknown> | undefined
        try {
          await escritor.query('BEGIN')
          const editar=modificarCon(edicion=>({...edicion,escribir:async (...args)=>{
            const respuesta=await edicion.escribir(...args)
            pendiente=(cambio==='politica' ? repositorio(escritor).activarPolitica(p.vacia,esperada)
              : e.retirar(escritor)).catch((error:unknown)=>error)
            await observar(migrador,'bloqueada',escritorPid)
            return respuesta
          }}))
          assert.equal((await editar(e.f.actor,e.id,1,contenido)).revision,2)
          assert.ok(await pendiente && !((await pendiente) instanceof Error))
          await escritor.query('COMMIT')
          await assert.rejects(piloto.modificar(e.f.actor,e.id,2,contenido),oculto)
          assert.equal((await revision(e.id))?.revision,2)
        } finally {
          await escritor.query('ROLLBACK')
          escritor.release()
          if (cambio==='politica') await p.activar(p.politica)
        }
      })
    }

    await t.test('dos escrituras sobre una revisión producen un efecto; recursos independientes progresan', async () => {
      const e = await inicial()
      const otra = await inicial()
      const primera = barrera()
      const segundo = barrera()
      const pausado = modificarCon(edicion=>({...edicion,escribir:async (...args)=>{
        primera.resolve()
        await segundo.promise
        return edicion.escribir(...args)
      }}))
      const pendiente = pausado(e.f.actor,e.id,1,contenido)
      try {
        await primera.promise
        assert.equal((await piloto.modificar(otra.f.actor,otra.id,1,contenido)).revision,2)
      } finally { segundo.resolve() }
      assert.equal((await pendiente).revision,2)
      const resultados = await Promise.allSettled([
        piloto.modificar(e.f.actor,e.id,2,contenido),piloto.modificar(e.f.actor,e.id,2,contenido),
      ])
      assert.equal(resultados.filter(x=>x.status==='fulfilled').length,1)
      assert.equal(resultados.find(x=>x.status==='rejected')?.reason.codigo,'revision_obsoleta')
      assert.equal((await revision(e.id))?.revision,3)
    })

    await t.test('timeout de fila revierte y una petición nueva puede confirmar', async () => {
      const e = await inicial()
      const c = await migrador.connect()
      try {
        await c.query('BEGIN')
        await c.query('SELECT id FROM cbc_infra.demo_aut_recursos WHERE id=$1 FOR UPDATE',[e.id])
        await assert.rejects(piloto.modificar(e.f.actor,e.id,1,contenido),{code:'55P03'})
      } finally { await c.query('ROLLBACK'); c.release() }
      assert.equal((await revision(e.id))?.revision,1)
      assert.equal((await piloto.modificar(e.f.actor,e.id,1,contenido)).revision,2)
    })

    await t.test('después de evaluar, un soporte vencido no se sustituye por una concesión futura', async () => {
      const e=await escenarioDemo(migrador)
      const fin = (await migrador.query<{fin:Date}>("SELECT clock_timestamp()+interval '450 milliseconds' AS fin")).rows[0]!.fin
      await p.repo.conceder(e.concesion(p.editor,{fin}))
      await p.repo.conceder(e.concesion(p.editor,{inicio:fin}))
      const editar = modificarCon(edicion=>({...edicion,escribir:async (...args)=>{
        await esperarReloj(migrador,fin)
        return edicion.escribir(...args)
      }}))
      await assert.rejects(editar(e.f.actor,e.id,1,contenido),oculto)
      assert.equal((await revision(e.id))?.revision,1)
      assert.equal((await piloto.modificar(e.f.actor,e.id,1,contenido)).revision,2)
    })

    await t.test('cancelar una escritura bloqueada libera la transacción sin efecto', async () => {
      const e=await inicial()
      const c=await migrador.connect()
      try {
        const bloqueador=await pid(c)
        await c.query('BEGIN')
        await c.query('SELECT id FROM cbc_infra.demo_aut_recursos WHERE id=$1 FOR UPDATE',[e.id])
        const pendiente=piloto.modificar(e.f.actor,e.id,1,contenido).catch((error:unknown)=>error)
        await observar(migrador,'espera_a',bloqueador)
        const {rows:[bloqueado]}=await migrador.query<{pid:number}>(`
          SELECT pid FROM pg_stat_activity WHERE $1::integer=ANY(pg_blocking_pids(pid)) AND usename='cbc_app'
        `,[bloqueador])
        assert.ok(bloqueado)
        const {rows:[cancelado]}=await app.query<{ok:boolean}>('SELECT pg_cancel_backend($1) AS ok',[bloqueado.pid])
        assert.equal(cancelado?.ok,true)
        assert.equal((await pendiente as {code:string}).code,'57014')
      } finally { await c.query('ROLLBACK'); c.release() }
      assert.equal((await revision(e.id))?.revision,1)
      assert.equal((await piloto.modificar(e.f.actor,e.id,1,contenido)).revision,2)
    })

    await t.test('un efecto ordenado antes del vencimiento confirma aun si el permiso vence antes del commit', async () => {
      const e=await escenarioDemo(migrador)
      const fin = (await migrador.query<{fin:Date}>("SELECT clock_timestamp()+interval '400 milliseconds' AS fin")).rows[0]!.fin
      await p.repo.conceder(e.concesion(p.editor,{fin}))
      const editar = modificarCon(edicion=>({...edicion,escribir:async (...args)=>{
        const resultado = await edicion.escribir(...args)
        assert.ok(resultado)
        await esperarReloj(migrador,fin)
        return resultado
      }}))
      assert.equal((await editar(e.f.actor,e.id,1,contenido)).revision,2)
      await assert.rejects(piloto.modificar(e.f.actor,e.id,2,contenido),oculto)
    })

    await t.test('otro soporte ya evaluado puede sostener la escritura si vence el primero', async () => {
      const e=await escenarioDemo(migrador)
      const fin = (await migrador.query<{fin:Date}>("SELECT clock_timestamp()+interval '400 milliseconds' AS fin")).rows[0]!.fin
      await p.repo.conceder(e.concesion(p.editor,{fin}))
      await p.repo.conceder(e.concesion(p.refuerzo))
      const editar = modificarCon(edicion=>({...edicion,escribir:async (...args)=>{
        assert.equal(args[2].length,2)
        await esperarReloj(migrador,fin)
        return edicion.escribir(...args)
      }}))
      assert.equal((await editar(e.f.actor,e.id,1,contenido)).revision,2)
    })

    await t.test('vencimiento durante la espera del recurso se observa en la reevaluación', async () => {
      const e=await escenarioDemo(migrador)
      const c=await migrador.connect()
      try {
        const bloqueador=await pid(c)
        await c.query('BEGIN')
        await c.query('SELECT id FROM cbc_infra.demo_aut_recursos WHERE id=$1 FOR UPDATE',[e.id])
        const fin=(await migrador.query<{fin:Date}>("SELECT clock_timestamp()+interval '220 milliseconds' AS fin")).rows[0]!.fin
        await p.repo.conceder(e.concesion(p.editor,{fin}))
        const intento=piloto.modificar(e.f.actor,e.id,1,contenido).catch((error:unknown)=>error)
        try {
          await observar(migrador,'espera_a',bloqueador)
          await esperarReloj(migrador,fin)
        } finally { await c.query('COMMIT') }
        assert.equal((await intento as {codigo:string}).codigo,oculto.codigo)
        assert.equal((await revision(e.id))?.revision,1)
      } finally { await c.query('ROLLBACK'); c.release() }
    })

    await t.test('excepción del evaluador tras coordinar; sin cambios ni concesión por error', async () => {
      const e=await inicial()
      const editar=modificarCon(edicion=>({...edicion,lector:{ leer:async()=>{ throw new Error('Fallo sintético') } }}))
      await assert.rejects(editar(e.f.actor,e.id,1,contenido),{codigo:'demo_no_disponible'})
      assert.equal((await revision(e.id))?.revision,1)
      assert.equal((await piloto.modificar(e.f.actor,e.id,1,contenido)).revision,2)
    })
  })
}
