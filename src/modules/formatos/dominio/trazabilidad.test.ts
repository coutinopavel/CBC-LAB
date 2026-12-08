// @vitest-environment node
import { describe, expect, it } from 'vitest'
import trazabilidad from '../adaptadores/especificaciones/trazabilidad.demo.json?raw'
import temperatura from '../adaptadores/especificaciones/temperatura.demo.json?raw'
import inventario from '../adaptadores/especificaciones/inventario.demo.json?raw'
import { catalogosDemostracion } from '../adaptadores/catalogosDemostracion.ts'
import { validarCaptura } from './captura.ts'
import { validarEspecificacion } from './esquema.ts'
import { RegistroPlantillas } from './RegistroPlantillas.ts'

describe('Plantilla sintética de trazabilidad', () => {
  it('registra las tres especificaciones de esquema v1 y conserva las dos anteriores sin metadatos nuevos', () => {
    const registro = new RegistroPlantillas(catalogosDemostracion)
    for (const json of [temperatura, inventario, trazabilidad]) {
      expect(registro.registrar(json).valido).toBe(true)
    }
    expect(registro.enumerar()).toHaveLength(3)
    expect(registro.consultar('demo-temperatura', 1)?.plantilla.metadatosDocumentales).toBeUndefined()
    expect(registro.consultar('demo-inventario', 1)?.plantilla.metadatosDocumentales).toBeUndefined()
    expect(registro.consultar('demo-trazabilidad-001', 1)?.plantilla).toMatchObject({
      versionEspecificacion: 1,
      metadatosDocumentales: { referenciaProvisional: 'DEMO-TRAZABILIDAD-001', fechaAprobacion: null },
    })
    expect(registro.consultar('demo-trazabilidad-001', 1)?.plantilla.codigoDocumental).toBeUndefined()
  })

  it('comprueba la referencia y la fecha opcionalmente desconocida del encabezado', () => {
    const fecha = '"fechaAprobacion": null'
    expect(validarEspecificacion(trazabilidad.replace(fecha, '"fechaAprobacion": "2040-02-29"')).valido).toBe(true)

    for (const [entrada, ruta] of [
      [trazabilidad.replace('"DEMO-TRAZABILIDAD-001"', '""'), 'referenciaProvisional'],
      [trazabilidad.replace(fecha, '"fechaAprobacion": "2040-02-30"'), 'fechaAprobacion'],
    ]) {
      const resultado = validarEspecificacion(entrada)
      expect(resultado.valido).toBe(false)
      if (!resultado.valido) expect(resultado.problemas[0].ruta).toBe('plantilla.metadatosDocumentales.' + ruta)
    }
  })

  it('valida tipos por fila sin introducir obligatoriedad, mínimo de filas ni unicidad de unidad', () => {
    const resultado = validarEspecificacion(trazabilidad)
    if (!resultado.valido) throw new Error(JSON.stringify(resultado.problemas))
    const spec = resultado.especificacion
    const base = { campos: { observacion_general: 'Primera línea\nSegunda línea' }, filasPorBloque: {} }
    expect(validarCaptura(spec, base).problemas).toEqual([])

    const valores = { campos: base.campos, filasPorBloque: { eventos: [
      { idFila: 'a', valores: { unidad: 'Unidad demo', fecha_evento: '2040-02-29', responsable: 'responsable-demo-a' } },
      { idFila: 'b', valores: { unidad: 'Unidad demo', fecha_evento: '2040-02-30', responsable: 'fuera-de-demo' } },
    ] } }
    const captura = validarCaptura(spec, valores)
    expect(captura.problemas).toMatchObject([
      { idFila: 'b', campo: 'responsable', codigo: 'opcion' },
      { idFila: 'b', campo: 'fecha_evento', codigo: 'tipo' },
    ])
    expect(captura.valores.filasPorBloque.eventos.map(({ idFila }) => idFila)).toEqual(['a', 'b'])
    expect(captura.valores.campos).toEqual(base.campos)
  })
})
