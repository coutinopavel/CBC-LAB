import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import { perfilDemo, tipoRecursoDemo } from '../src/autorizacion/demo/aplicacion.ts'
import type { NuevaConcesion } from '../src/autorizacion/dominio/persistencia.ts'
import { crearPersistenciaAutorizacionPostgres } from '../src/autorizacion/infraestructura/postgres.ts'
import { insertarOrganizacion } from './autorizacion.postgres.ts'

export const referenciasDemo = { guardas: perfilDemo.versionGuardas, implementacion: perfilDemo.implementacion }
export const pasadoDemo = new Date('2000-01-01Z')
export const motivoDemo = 'Prueba sintética del piloto'

export async function politicasDemo(app: Pool) {
  const repo = crearPersistenciaAutorizacionPostgres(app, referenciasDemo)
  const [lector, editor, refuerzo, localSinPermiso, consultar, editar, catalogo, politica, vacia] =
    Array.from({length:9},randomUUID) as [string,string,string,string,string,string,string,string,string]
  for (const id of [lector,editor,refuerzo,localSinPermiso]) {
    await repo.crearRol({id, clave:'demo-' + id, nombre:'Rol sintético'})
  }
  for (const [id,accion] of [[consultar,'consultar'],[editar,'editar']] as const) {
    await repo.crearPermiso({id,accion,tipoRecurso:tipoRecursoDemo,modulo:'demo',ambito:'ambos'})
  }
  await repo.crearCatalogo(catalogo,[])
  await repo.crearPolitica({id:politica,catalogoId:catalogo,...referenciasDemo,
    relaciones:[{rolId:lector,permisoId:consultar},{rolId:editor,permisoId:editar},{rolId:refuerzo,permisoId:editar}]})
  await repo.crearPolitica({id:vacia,catalogoId:catalogo,...referenciasDemo,relaciones:[]})
  const activar = async (id: string) => repo.activarPolitica(id,(await repo.consultarActivacion())?.revision ?? null)
  await activar(politica)
  return { repo, lector, editor, refuerzo, localSinPermiso, politica, vacia, activar }
}

export async function recursoDemo(migrador: Pool, laboratorioId: string, areaId: string | null, id = randomUUID()) {
  await migrador.query(`
    INSERT INTO cbc_infra.demo_aut_recursos (id,laboratorio_id,area_id,contenido)
    VALUES ($1,$2,$3,'Texto sintético')
  `,[id,laboratorioId,areaId])
  return id
}

export async function escenarioDemo(migrador: Pool) {
  const f = await insertarOrganizacion(migrador)
  const areaVecina = randomUUID()
  await migrador.query(`INSERT INTO cbc_infra.organizacion_areas(id,laboratorio_id,nombre)
    VALUES ($1,$2,'Área sintética vecina')`, [areaVecina,f.sede])
  const [id, vecina, soloSede, remoto] = await Promise.all([
    recursoDemo(migrador,f.sede,f.area), recursoDemo(migrador,f.sede,areaVecina),
    recursoDemo(migrador,f.sede,null), recursoDemo(migrador,f.otraSede,f.otraArea),
  ]) as [string,string,string,string]
  const base = {usuarioId:f.actor,asignacionId:f.asignacion,laboratorioId:f.sede}
  return { f, base, id, vecina, soloSede, remoto,
    concesion: (rolId: string, cambios: Partial<NuevaConcesion> = {}): NuevaConcesion =>
      ({ ...base, rolId,id:randomUUID(),alcance:{tipo:'laboratorio'},inicio:pasadoDemo,fin:null,
        referencia:motivoDemo,...cambios }) }
}
