import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crearEvaluadorAutorizacion } from '../src/autorizacion/aplicacion/evaluador.ts'
import type {
  RepositorioEvaluacionAutorizacion, ResolucionRecurso, SolicitudAutorizacion,
} from '../src/autorizacion/aplicacion/evaluador.ts'
import type { AmbitoCanonico, LecturaAutorizacion, OperacionSoportada, PerfilEvaluacion } from '../src/autorizacion/dominio/evaluacion.ts'
import { compatibilidadSintetica, perfilSintetico, tipoSintetico, type ContextoSintetico } from './evaluador.fixture.ts'

const usuarioId = '00000000-0000-4000-8000-000000000001'
const laboratorioId = '00000000-0000-4000-8000-000000000002'
const areaId = '00000000-0000-4000-8000-000000000003'
const otraId = '00000000-0000-4000-8000-000000000004'
const ambito = { tipo: 'area', laboratorioId, areaId } as const satisfies AmbitoCanonico
const contexto = { habilitado: true, titularId: otraId }
const resuelto: ResolucionRecurso<ContextoSintetico> = { estado: 'resuelto', ambito, contexto }
const solicitud = { actor: { usuarioId }, accion: 'revisar', recurso: { tipo: tipoSintetico } }
const concesion = { id: 'concesion-fixture', revision: 2, rolId: 'rol-fixture', tipo: 'area', areaId,
  laboratorioId, aportaPermiso: true } as const
const lectura = {
  instante: '2026-12-11T00:00:00.000000Z',
  actor: 'activo',
  ambitoActivo: true,
  politica: { id: 'politica-fixture', numero: '1', activacion: '3', catalogoId: 'catalogo-fixture', ...compatibilidadSintetica },
  catalogo: { id: 'catalogo-fixture', numero: '2', huella: 'huella-fixture' },
  permiso: { id: 'permiso-fixture', estado: 'activo', ambito: 'ambos' },
  concesiones: [concesion],
} satisfies LecturaAutorizacion

function evaluar({
  cambios = {}, resolucion = resuelto, perfil = perfilSintetico, pedido = solicitud, leer,
}: {
  cambios?: Partial<LecturaAutorizacion>
  resolucion?: ResolucionRecurso<ContextoSintetico>
  perfil?: PerfilEvaluacion<ContextoSintetico>
  pedido?: SolicitudAutorizacion
  leer?: RepositorioEvaluacionAutorizacion['leer']
} = {}) {
  return crearEvaluadorAutorizacion(
    { resolver: async () => resolucion },
    { leer: leer ?? (async () => ({ ...lectura, ...cambios })) },
    perfil,
  ).evaluar(pedido)
}

test('permite una capacidad explícita y devuelve la evidencia de la decisión', async () => {
  const resultado = await evaluar()
  assert.deepEqual(resultado, { resultado: 'permitir', evidencia: {
    instante: lectura.instante, politica: lectura.politica, catalogo: lectura.catalogo,
    permisoId: lectura.permiso.id, ambito, revisiones: [{ id: concesion.id, revision: 2, rolId: concesion.rolId }],
  } })
})

for (const [nombre, cambios, motivo] of [
  ['actor inexistente', { actor: null }, 'actor_ausente'],
  ['actor deshabilitado', { actor: 'inactivo' }, 'actor_inactivo'],
  ['política ausente o suspendida', { politica: null }, 'politica_inactiva'],
  ['versión de guardas incompatible', { politica: { ...lectura.politica, guardas: 'desconocida' } }, 'politica_incompatible'],
  ['referencia de implementación incompatible', { politica: { ...lectura.politica, implementacion: 'desconocida' } }, 'politica_incompatible'],
  ['catálogo ausente', { catalogo: null }, 'catalogo_incompatible'],
  ['catálogo de otra política', { catalogo: { ...lectura.catalogo, id: 'otro' } }, 'catalogo_incompatible'],
  ['permiso inexistente', { permiso: null }, 'permiso_ausente'],
  ['permiso inactivo', { permiso: { ...lectura.permiso, estado: 'inactivo' } }, 'permiso_ausente'],
  ['permiso no aplicable a un área', { permiso: { ...lectura.permiso, ambito: 'laboratorio' } }, 'permiso_fuera_de_ambito'],
  ['ámbito inactivo', { ambitoActivo: false }, 'ambito_inactivo'],
  ['sin concesión explícita', { concesiones: [] }, 'concesion_insuficiente'],
  ['rol sin permiso requerido', { concesiones: [{ ...concesion, aportaPermiso: false }] }, 'concesion_insuficiente'],
  ['concesión de otra sede', { concesiones: [{ ...concesion, laboratorioId: otraId }] }, 'concesion_insuficiente'],
  ['concesión de otra área', { concesiones: [{ ...concesion, areaId: otraId }] }, 'concesion_insuficiente'],
  ['concesión de área sin área', { concesiones: [{ ...concesion, areaId: null }] }, 'concesion_insuficiente'],
] as const satisfies readonly (readonly [string, Partial<LecturaAutorizacion>, string])[]) {
  test(`deniega por ${nombre}`, async () => {
    const resultado = await evaluar({ cambios })
    assert.equal(resultado.resultado, 'denegar')
    assert.equal(resultado.motivo, motivo)
  })
}

test('combina roles por capacidad completa sin sumar permiso y ámbito de concesiones distintas', async () => {
  const primerRol = { ...concesion, aportaPermiso: false }
  const segundaSede = { ...concesion, id: 'b', rolId: 'rol-b', laboratorioId: otraId }
  const negativo = await evaluar({ cambios: { concesiones: [primerRol, segundaSede] } })
  assert.equal(negativo.resultado, 'denegar')
  const positivo = await evaluar({ cambios: { concesiones: [
    primerRol, { ...segundaSede, laboratorioId }, { ...concesion, id: 'c', rolId: 'rol-c' },
  ] } })
  assert.equal(positivo.resultado, 'permitir')
  assert.deepEqual(positivo.evidencia.revisiones.map(c => c.id), ['b', 'c'])
})

test('permite usar la sede para ambos ámbitos y exige concesión de área si el permiso es exclusivo de área', async () => {
  const deSede = { ...concesion, tipo: 'laboratorio', areaId: null } as const
  assert.equal((await evaluar({ cambios: { concesiones: [deSede] } })).resultado, 'permitir')
  const permiso = { ...lectura.permiso, ambito: 'area' } as const
  assert.equal((await evaluar({ cambios: { concesiones: [deSede], permiso } })).resultado, 'denegar')
  assert.equal((await evaluar({ cambios: { permiso } })).resultado, 'permitir')
  assert.equal((await evaluar({ resolucion: { ...resuelto, ambito: { tipo: 'laboratorio', laboratorioId } } })).resultado,
    'denegar')
})

for (const resolucion of [{ estado: 'ausente' }, { estado: 'ambiguo' }, { ...resuelto, ambito: null }] as const) {
  test(`deniega ámbito ${resolucion.estado === 'resuelto' ? 'nulo' : resolucion.estado} incluso con un rol válido`, async () => {
    assert.deepEqual(await evaluar({ resolucion }), { resultado: 'denegar', motivo: 'ambito_no_resuelto' })
  })
}

test('deniega acción desconocida aun si una política contiene la capacidad', async () => {
  assert.deepEqual(await evaluar({ pedido: { ...solicitud, accion: 'otra' } }),
    { resultado: 'denegar', motivo: 'operacion_no_soportada' })
})

test('deniega si una guarda falla o carece de contexto', async () => {
  for (const context of [{ habilitado: true, titularId: usuarioId }, { habilitado: true }, { titularId: otraId }]) {
    const r = await evaluar({ resolucion: { ...resuelto, contexto: context } })
    assert.equal(r.resultado, 'denegar')
    assert.equal(r.motivo, 'guarda_incumplida')
  }
})

test('una ratificación elegible usa la revisión que entregó la instantánea actual', async () => {
  const r = await evaluar({ cambios: { concesiones: [{ ...concesion, revision: 4 }] } })
  assert.equal(r.resultado, 'permitir')
  assert.equal(r.evidencia.revisiones[0]?.revision, 4)
})

test('la ausencia de candidatas se deniega, aun con puesto o designación reservada ajenos al contrato', async () => {
  const cambios = { concesiones: [], puesto: 'fixture', superusuario: true }
  assert.equal((await evaluar({ cambios })).resultado, 'denegar')
})

test('los fallos del repositorio o del resolutor se traducen a un resultado técnico sin diagnóstico', async () => {
  const fallar = async () => { throw new Error('Diagnóstico sintético') }
  const esperado = { resultado: 'no_evaluable', motivo: 'dependencia_no_disponible' }
  assert.deepEqual(await evaluar({ leer: fallar }), esperado)
  assert.deepEqual(await crearEvaluadorAutorizacion({ resolver: fallar }, { leer: fallar }, perfilSintetico)
    .evaluar(solicitud), esperado)
})

test('el resolver solo recibe tipo y referencia, incluso si la entrada incluye una sede', async () => {
  const recurso = { ...solicitud.recurso, id: otraId, laboratorioId: otraId }
  const r = await crearEvaluadorAutorizacion({
    resolver: async dato => {
      assert.deepEqual(dato, { tipo: tipoSintetico, id: otraId })
      return resuelto
    },
  }, { leer: async () => lectura }, perfilSintetico).evaluar({ ...solicitud, recurso })
  assert.equal(r.resultado, 'permitir')
})

const conGuardas = { tipoRecurso: tipoSintetico, accion: 'revisar', modo: 'con_guardas' } as const
const declaradoSinGuardas = { tipoRecurso: tipoSintetico, accion: 'revisar', modo: 'sin_guardas' } as const

test('permite una operación declarada sin guardas aunque el contexto esté vacío', async () => {
  const r = await evaluar({
    perfil: { ...perfilSintetico, operaciones: [declaradoSinGuardas], guardas: new Map() },
    resolucion: { ...resuelto, contexto: {} },
  })
  assert.equal(r.resultado, 'permitir')
})

for (const [caso, operacion] of [
  ['identificador de guarda desconocido', { ...conGuardas, guardas: ['desconocida'] }],
  ['guarda repetida', { ...conGuardas, guardas: ['habilitado', 'habilitado'] }],
  ['lista de guardas obligatorias vacía', { ...conGuardas, guardas: [] }],
  ['lista de guardas obligatorias ausente', conGuardas],
  ['modo ausente', { tipoRecurso: tipoSintetico, accion: 'revisar' }],
  ['modo sin guardas con una lista accidental', { ...declaradoSinGuardas, guardas: ['habilitado'] }],
] as const) {
  test(`rechaza un perfil con ${caso} antes de la lectura`, async () => {
    // La comprobación de frontera también se aplica a objetos que no respetan los tipos.
    const perfil = { ...perfilSintetico, operaciones: [operacion as unknown as OperacionSoportada] }
    let lecturas = 0
    const r = await evaluar({ perfil, leer: async () => {
      lecturas += 1
      return lectura
    } })
    assert.deepEqual(r, { resultado: 'denegar', motivo: 'perfil_invalido' })
    assert.equal(lecturas, 0)
  })
}

test('rechaza pares duplicados aunque una configuración sea más permisiva', async () => {
  const perfil = { ...perfilSintetico, operaciones: [...perfilSintetico.operaciones, declaradoSinGuardas] }
  assert.deepEqual(await evaluar({ perfil }), { resultado: 'denegar', motivo: 'perfil_invalido' })
})

for (const [campo, valor] of [['versionGuardas', ''], ['implementacion', 'referencia inválida'],
  ['versionGuardas', 'x'.repeat(121)]] as const) {
  test(`rechaza una referencia de perfil inválida aun si la política coincide en ${campo} (${valor.length})`, async () => {
    const politica = { ...lectura.politica, [campo === 'versionGuardas' ? 'guardas' : campo]: valor }
    const r = await evaluar({ perfil: { ...perfilSintetico, [campo]: valor }, cambios: { politica } })
    assert.deepEqual(r, { resultado: 'denegar', motivo: 'perfil_invalido' })
  })
}

test('las mutaciones del perfil, operaciones y mapa después de componer no alteran la decisión', async () => {
  const ids: [string, ...string[]] = ['habilitado']
  const operacion = { ...conGuardas, guardas: ids }
  const operaciones: OperacionSoportada[] = [operacion]
  const guardas = new Map(perfilSintetico.guardas)
  const perfil = { ...perfilSintetico, operaciones, guardas }
  const evaluador = crearEvaluadorAutorizacion(
    { resolver: async () => ({ ...resuelto, contexto: { habilitado: false } }) },
    { leer: async () => lectura },
    perfil,
  )

  ids.pop()
  guardas.set('habilitado', () => true)
  operaciones.splice(0, 1, declaradoSinGuardas)
  perfil.implementacion = 'otra'
  perfil.versionGuardas = 'otra'
  const r = await evaluador.evaluar(solicitud)
  assert.equal(r.resultado, 'denegar')
  assert.equal(r.motivo, 'guarda_incumplida')
})

test('una guarda que lanza una excepción deniega el efecto con un resultado técnico genérico', async () => {
  const guardas = new Map(perfilSintetico.guardas)
  guardas.set('habilitado', () => { throw new Error('Diagnóstico de prueba') })
  assert.deepEqual(await evaluar({ perfil: { ...perfilSintetico, guardas } }),
    { resultado: 'no_evaluable', motivo: 'dependencia_no_disponible' })
})
