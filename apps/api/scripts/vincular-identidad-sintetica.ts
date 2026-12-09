import { crearPoolPostgres } from '../src/postgres/pool.ts'
import { leerConfiguracionPostgres } from '../src/postgres/configuracion.ts'

async function vincular() {
  const destino = leerConfiguracionPostgres(process.env, 'migraciones')
  const [usuarioId, sujeto] = process.argv.slice(2)
  const emisor = destino.entorno === 'pruebas'
    ? 'http://127.0.0.1:18081/realms/cbc-lab-sintetico'
    : 'http://127.0.0.1:18080/realms/cbc-lab-sintetico'
  if (!usuarioId || !sujeto || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(usuarioId) ||
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(sujeto)) {
    throw new Error('Se requiere el UUID del usuario interno sintético y el sujeto UUID de Keycloak.')
  }

  const pool = crearPoolPostgres(destino, () => { process.exitCode = 1 })
  try {
    const resultado = await pool.query(`
      INSERT INTO cbc_infra.identidad_vinculos (usuario_id, emisor, sujeto)
      SELECT id, $2, $3 FROM cbc_infra.organizacion_usuarios
      WHERE id = $1::uuid AND nombre LIKE 'Usuario sintético%' AND estado = 'activo'
      ON CONFLICT (emisor, sujeto) DO NOTHING
    `, [usuarioId, emisor, sujeto])
    if (resultado.rowCount !== 1) throw new Error('Vínculo no creado.')
    console.log('Vínculo sintético creado.')
  } finally {
    await pool.end()
  }
}

vincular().catch(() => {
  console.error('No se pudo crear el vínculo sintético. Verifica el entorno, el usuario y la unicidad del vínculo.')
  process.exitCode = 1
})
