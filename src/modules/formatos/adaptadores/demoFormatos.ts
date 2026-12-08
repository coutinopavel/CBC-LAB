import { RegistroPlantillas } from '../dominio/RegistroPlantillas.ts'
import { catalogosDemostracion } from './catalogosDemostracion.ts'
import { RepositorioEnMemoria } from './RepositorioEnMemoria.ts'

export const plantillasDemo = new RegistroPlantillas(catalogosDemostracion)
export const registrosDemo = new RepositorioEnMemoria()

const archivos = import.meta.glob<string>('./especificaciones/*.demo.json', {
  eager: true,
  import: 'default',
  query: '?raw',
})

export const problemasPlantillas = Object.entries(archivos).flatMap(([ruta, texto]) => {
  const resultado = plantillasDemo.registrar(texto)
  if (resultado.valido) return []
  return resultado.problemas.map((problema) => ({
    ...problema,
    archivo: ruta.slice(ruta.lastIndexOf('/') + 1),
  }))
})
