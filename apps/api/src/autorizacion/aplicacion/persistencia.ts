import type { RepositorioAutorizacion } from './repositorio.ts'
import type { Asignacion } from '../dominio/persistencia.ts'
import {
  comprobarAlcance, comprobarClave, comprobarId, comprobarIntervalo, comprobarReferencia,
  ErrorPersistenciaAutorizacion,
} from '../dominio/persistencia.ts'

function comprobarAsignacion(a: Asignacion) {
  comprobarIds(a.asignacionId, a.usuarioId, a.laboratorioId)
}

function comprobarIds(...ids: string[]) {
  ids.forEach(comprobarId)
}

function comprobarEtiqueta(nombre: string, maximo = 120) {
  if (!nombre.trim() || [...nombre].length > maximo) throw new ErrorPersistenciaAutorizacion('entrada_invalida')
}

export function crearPersistenciaAutorizacion(repositorio: RepositorioAutorizacion): RepositorioAutorizacion {
  return {
    async crearRol(datos) {
      comprobarId(datos.id)
      comprobarClave(datos.clave)
      comprobarEtiqueta(datos.nombre)
      if (datos.clave === 'superusuario') throw new ErrorPersistenciaAutorizacion('entrada_invalida')
      return repositorio.crearRol(datos)
    },
    async consultarRol(id) {
      comprobarId(id)
      return repositorio.consultarRol(id)
    },
    async cambiarEstadoRol(id, estado) {
      comprobarId(id)
      await repositorio.cambiarEstadoRol(id, estado)
    },
    async crearPermiso(datos) {
      comprobarId(datos.id)
      for (const clave of [datos.tipoRecurso, datos.accion, datos.modulo]) comprobarClave(clave)
      if (!['laboratorio', 'area', 'ambos'].includes(datos.ambito)) {
        throw new ErrorPersistenciaAutorizacion('entrada_invalida')
      }
      return repositorio.crearPermiso(datos)
    },
    async consultarPermiso(id) {
      comprobarId(id)
      return repositorio.consultarPermiso(id)
    },
    async crearPuesto(datos) {
      comprobarId(datos.id)
      comprobarClave(datos.clave)
      comprobarEtiqueta(datos.nombre)
      if ([...datos.descripcion].length > 500) throw new ErrorPersistenciaAutorizacion('entrada_invalida')
      return repositorio.crearPuesto(datos)
    },
    async consultarPuesto(id) {
      comprobarId(id)
      return repositorio.consultarPuesto(id)
    },
    async editarPuesto(id, nombre, descripcion, estado) {
      comprobarId(id)
      comprobarEtiqueta(nombre)
      if ([...descripcion].length > 500) throw new ErrorPersistenciaAutorizacion('entrada_invalida')
      await repositorio.editarPuesto(id, nombre, descripcion, estado)
    },
    async crearAdscripcion(datos) {
      comprobarAsignacion(datos)
      comprobarIds(datos.id, datos.areaId)
      comprobarIntervalo(datos)
      await repositorio.crearAdscripcion(datos)
    },
    async crearOcupacion(datos) {
      comprobarAsignacion(datos)
      comprobarIds(datos.id, datos.puestoId)
      comprobarAlcance(datos.alcance)
      comprobarIntervalo(datos)
      await repositorio.crearOcupacion(datos)
    },
    async crearCatalogo(id, sugerencias) {
      comprobarId(id)
      for (const { puestoId, rolId } of sugerencias) comprobarIds(puestoId, rolId)
      await repositorio.crearCatalogo(id, sugerencias)
    },
    async consultarCatalogo(id) {
      comprobarId(id)
      return repositorio.consultarCatalogo(id)
    },
    async crearPolitica(datos) {
      comprobarIds(datos.id, datos.catalogoId)
      for (const ref of [datos.guardas, datos.implementacion]) {
        if (!/^[A-Za-z0-9_.:-]{1,120}$/.test(ref)) throw new ErrorPersistenciaAutorizacion('entrada_invalida')
      }
      for (const { rolId, permisoId } of datos.relaciones) comprobarIds(rolId, permisoId)
      await repositorio.crearPolitica(datos)
    },
    async consultarPolitica(id) {
      comprobarId(id)
      return repositorio.consultarPolitica(id)
    },
    async activarPolitica(id, esperada) {
      if (id !== null) comprobarId(id)
      if (esperada !== null && !/^[1-9][0-9]{0,18}$/.test(esperada)) {
        throw new ErrorPersistenciaAutorizacion('entrada_invalida')
      }
      return repositorio.activarPolitica(id, esperada)
    },
    async consultarActivacion() {
      return repositorio.consultarActivacion()
    },
    async conceder(datos) {
      comprobarAsignacion(datos)
      comprobarIds(datos.id, datos.rolId)
      if (datos.ocupacionId !== undefined) comprobarId(datos.ocupacionId)
      comprobarAlcance(datos.alcance)
      comprobarIntervalo(datos)
      comprobarReferencia(datos.referencia)
      return repositorio.conceder(datos)
    },
    async revisarConcesion(datos) {
      comprobarId(datos.id)
      comprobarReferencia(datos.referencia)
      if (!Number.isInteger(datos.revisionEsperada) || datos.revisionEsperada < 1 || datos.revisionEsperada > 2147483647) {
        throw new ErrorPersistenciaAutorizacion('entrada_invalida')
      }
      if (datos.accion === 'reprogramar') comprobarIntervalo(datos)
      return repositorio.revisarConcesion(datos)
    },
    async listarVigentes(usuarioId, laboratorioId) {
      comprobarIds(usuarioId, laboratorioId)
      return repositorio.listarVigentes(usuarioId, laboratorioId)
    },
    async consultarHistorial(id, laboratorioId) {
      comprobarIds(id, laboratorioId)
      return repositorio.consultarHistorial(id, laboratorioId)
    },
  }
}
