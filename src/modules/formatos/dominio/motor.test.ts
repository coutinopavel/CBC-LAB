// @vitest-environment node
import { describe, expect, it } from 'vitest'
import temperatura from '../adaptadores/especificaciones/temperatura.demo.json?raw'
import inventario from '../adaptadores/especificaciones/inventario.demo.json?raw'
import { catalogosDemostracion } from '../adaptadores/catalogosDemostracion.ts'
import { RepositorioEnMemoria } from '../adaptadores/RepositorioEnMemoria.ts'
import { agregarFila, editarCampo, filasDe, iniciarCaptura, quitarFila, validarCaptura } from './captura.ts'
import { validarEspecificacion } from './esquema.ts'
import type { Especificacion } from './modelo.ts'
import { RegistroPlantillas } from './RegistroPlantillas.ts'

function esquema(raw = temperatura): Especificacion {
  const resultado = validarEspecificacion(raw, catalogosDemostracion)
  if (!resultado.valido) throw new Error(JSON.stringify(resultado.problemas))
  return resultado.especificacion
}

function secuencia() {
  let siguiente = 0
  return () => 'fila-' + ++siguiente
}

describe('Especificaciones y registro', () => {
  it('acepta ambas plantillas, preserva versiones y detecta duplicados', () => {
    const registro = new RegistroPlantillas(catalogosDemostracion)
    const original = esquema()
    expect(registro.registrar(original).valido).toBe(true)
    expect(registro.registrar(temperatura).valido).toBe(false)
    expect(registro.registrar(inventario).valido).toBe(true)
    original.plantilla.nombre = 'cambio externo'
    original.plantilla.versionEspecificacion = 2
    expect(registro.registrar(original).valido).toBe(true)
    expect(registro.enumerar()).toHaveLength(3)
    expect(registro.consultar('demo-temperatura', 1)?.plantilla.nombre).toContain('Registro de temperatura')
    expect(registro.consultar('demo-temperatura', 2)?.plantilla.nombre).toBe('cambio externo')
    expect(registro.consultar('demo-temperatura', 3)).toBeUndefined()
    expect(Object.isFrozen(registro.consultar('demo-temperatura', 1)?.plantilla)).toBe(true)
  })

  it.each([
    ['{ inválido', 'JSON'],
    ['{}', 'Versión'],
    [temperatura.replace('"versionEsquema": 1', '"versionEsquema": 9'), 'Versión'],
    [temperatura.replace('"versionEspecificacion": 1', '"versionEspecificacion": 0'), 'entero positivo'],
    [temperatura.replace('"tipo": "fecha"', '"tipo": "desconocido"'), 'Tipo de campo'],
    [temperatura.replace('"tipo": "fecha"', '"tipo": ["fecha"]'), 'Tipo de campo'],
    [temperatura.replace('"id": "hora"', '"id": "fecha"'), 'duplicado'],
    [temperatura.replace('"catalogo": "equipos_demo"', '"catalogo": "inexistente"'), 'catálogo'],
    [temperatura.replace('"campo": "notar"', '"campo": "ausente"'), 'referencia'],
    [inventario.replace('"minimoFilas": 1', '"minimoFilas": 1000000'), 'límite inferior'],
    [temperatura.replace('"minimo": -40', '"minimo": 90'), 'mínimo'],
    [temperatura.replace('"operador": "mayor"', '"operador": "desconocido"'), 'operador'],
    [temperatura.replace('"operador": "mayor"', '"operador": "contiene"'), 'compatible'],
    [temperatura.replace('"campo": "notar"', '"campo": "nota"').replace('"ambito": "registro", "campo": "nota" }, "valor": true', '"ambito": "registro", "campo": "nota" }, "valor": "texto"'), 'circular'],
  ])('rechaza una especificación alterada (%#)', (raw, motivo) => {
    const resultado = validarEspecificacion(raw, catalogosDemostracion)
    expect(resultado.valido).toBe(false)
    if (!resultado.valido) expect(resultado.problemas.map((p) => p.mensaje).join(' ')).toContain(motivo)
  })
})

describe('Captura y visibilidad', () => {
  const generar = secuencia()
  const especificacion = esquema()
  const verificar = (campos: Record<string, string | boolean | number>) => validarCaptura(
    especificacion, { campos, filasPorBloque: {} }, catalogosDemostracion,
  )

  it('distingue cero, falso y ausencia, y valida números, opciones, calendario y hora', () => {
    const correctos = { fecha: '2028-02-29', hora: '00:00', equipo: 'demo-azul', temperatura: '0,0', notar: false }
    const resultado = verificar(correctos)
    expect(resultado.problemas).toEqual([])
    expect(resultado.valores.campos).toMatchObject({ temperatura: 0, notar: false })
    expect(verificar({}).problemas).toHaveLength(4)
    expect(verificar({ ...correctos, fecha: '2026-02-29', hora: '24:00', temperatura: 81, equipo: 'sin-opcion', nota: 'nota sintética' })
      .problemas.map((p) => p.codigo)).toEqual(['tipo', 'tipo', 'opcion', 'limite'])
  })

  it('omite valores y errores ocultos y evalúa las condiciones combinadas', () => {
    const base = { fecha: '2028-02-29', hora: '16:00', equipo: 'demo-azul', temperatura: 20, notar: false }
    expect(verificar({ ...base, nota: 'x' }).valores.campos).not.toHaveProperty('nota')
    expect(verificar({ ...base, temperatura: 31 }).problemas).toMatchObject([{ campo: 'nota', codigo: 'obligatorio' }])
    expect(verificar({ ...base, temperatura: -1 }).problemas).toMatchObject([{ campo: 'nota', codigo: 'obligatorio' }])
    expect(verificar({ ...base, notar: true, nota: 'nota sintética' }).valores.campos.nota).toBe('nota sintética')
  })

  it('conserva identidad por fila, evita exceder límites y devuelve errores por ID', () => {
    const spec = esquema(inventario)
    const tabla = spec.bloques[1]
    let valores = iniciarCaptura(spec, generar)
    const primera = filasDe(valores, tabla.id)![0]
    expect(quitarFila(valores, tabla, primera.idFila)).toBe(valores)
    for (let i = 0; i < 6; i++) valores = agregarFila(valores, tabla, generar)
    expect(filasDe(valores, tabla.id)).toHaveLength(5)
    const segunda = filasDe(valores, tabla.id)![1]
    valores = editarCampo(valores, { bloque: tabla.id, idFila: segunda.idFila, campo: 'cantidad' }, '0')
    valores = editarCampo(valores, { bloque: tabla.id, idFila: segunda.idFila, campo: 'reservado' }, true)
    valores = editarCampo(valores, { bloque: tabla.id, idFila: segunda.idFila, campo: 'marcas' }, ['azul'])
    expect(validarCaptura(spec, valores).problemas).toContainEqual(expect.objectContaining({ idFila: segunda.idFila, campo: 'motivo' }))
    valores = editarCampo(valores, { bloque: tabla.id, idFila: segunda.idFila, campo: 'motivo' }, 'muestra')
    expect(validarCaptura(spec, valores).problemas).toContainEqual(expect.objectContaining({ idFila: segunda.idFila, codigo: 'dependencia' }))
    valores = quitarFila(valores, tabla, primera.idFila)
    expect(filasDe(valores, tabla.id)?.[0]).toMatchObject({ idFila: segunda.idFila, valores: { cantidad: '0' } })
  })

  it('detecta IDs de fila duplicados, mínimos, enteros fraccionarios y opciones múltiples inválidas', () => {
    const spec = esquema(inventario)
    const valores = iniciarCaptura(spec, generar)
    const fila = filasDe(valores, 'articulos')![0]
    const conErrores = { ...fila, valores: { articulo: 'cubos', cantidad: '1.25', marcas: ['azul', 'azul'] } }
    expect(validarCaptura(spec, { ...valores, filasPorBloque: { articulos: [] } }).problemas)
      .toContainEqual(expect.objectContaining({ bloque: 'articulos', codigo: 'filas' }))
    expect(validarCaptura(spec, { ...valores, filasPorBloque: { articulos: [conErrores, fila] } }).problemas)
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ campo: 'cantidad', codigo: 'tipo' }),
        expect.objectContaining({ campo: 'marcas', codigo: 'opcion' }),
        expect.objectContaining({ bloque: 'articulos', codigo: 'duplicado' }),
      ]))
  })
})

it('el repositorio mantiene sede y versión al editar y detecta una revisión desactualizada', async () => {
  const repo = new RepositorioEnMemoria(secuencia(), () => new Date('2040-01-01T00:00:00Z'))
  const base = { campos: { lectura: 0 }, filasPorBloque: {} }
  const registro = await repo.crear({
    idLaboratorio: 'sede-a', plantilla: { idInterno: 'demo', versionEspecificacion: 1 }, valores: base,
  })
  expect(await repo.listar('sede-b')).toEqual([])
  expect(await repo.listar('sede-a')).toEqual([registro])
  const editado = await repo.actualizar(registro.idRegistro, 1, { ...base, campos: { lectura: 2 } })
  expect(editado).toMatchObject({ estado: 'borrador', revision: 2, idLaboratorio: 'sede-a', plantilla: { versionEspecificacion: 1 } })
  expect(await repo.consultar(registro.idRegistro)).toEqual(editado)
  await expect(repo.actualizar(registro.idRegistro, 1, base)).rejects.toThrow('cambió')
})
