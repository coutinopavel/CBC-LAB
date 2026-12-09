import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { createServer } from 'node:http'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { leerConfiguracionIdentidad, rutasIdentidad } from '../src/identidad/configuracion.ts'
import { crearProveedorOidc } from '../src/identidad/infraestructura/oidc.ts'

const registro = {
  CBC_OIDC_ISSUER: 'http://127.0.0.1:18081/realms/sintetico',
  CBC_OIDC_ORIGIN: 'http://127.0.0.1:3101/',
  CBC_OIDC_REDIRECT_URI: 'http://127.0.0.1:3101' + rutasIdentidad.retorno,
  CBC_OIDC_CLIENT_ID: 'cliente-sintetico',
  CBC_OIDC_CLIENT_SECRET: 'credencial-sintetica',
  CBC_OIDC_HTTP_LOCAL: 'true',
}

test('configuración OIDC explícita, URI exacta, HTTPS y destinos locales', () => {
  assert.equal(leerConfiguracionIdentidad({}), undefined)
  assert.equal(leerConfiguracionIdentidad(registro)?.seguro, false)
  assert.equal(leerConfiguracionIdentidad({
    ...registro,
    CBC_OIDC_ISSUER: 'https://proveedor.example.invalid/id',
    CBC_OIDC_ORIGIN: 'https://cbc.example.invalid/',
    CBC_OIDC_REDIRECT_URI: 'https://cbc.example.invalid' + rutasIdentidad.retorno,
    CBC_OIDC_HTTP_LOCAL: 'false',
  })?.seguro, true)
  for (const variante of [
    { CBC_OIDC_HTTP_LOCAL: 'false' },
    { CBC_OIDC_CLIENT_SECRET: '' },
    { CBC_OIDC_ISSUER: 'http://proveedor.example.invalid/id' },
    { CBC_OIDC_ISSUER: 'http://127.0.0.1/id?otra=1' },
    { CBC_OIDC_REDIRECT_URI: 'http://127.0.0.1:3101/callback' },
    { CBC_OIDC_REDIRECT_URI: 'http://127.0.0.1:3102' + rutasIdentidad.retorno },
    { CBC_OIDC_LOGIN_DESTINATION: '//proveedor.example.invalid' },
    { CBC_OIDC_LOGOUT_DESTINATION: '/%5cproveedor.example.invalid' },
  ]) {
    assert.throws(() => leerConfiguracionIdentidad({ ...registro, ...variante }), { name: 'ErrorConfiguracion' })
  }
})

type Caso = 'correcto' | 'emisor' | 'audiencia' | 'nonce' | 'firma' | 'vencido' |
  'iat' | 'azp' | 'jwks' | 'pkce' | 'proveedor' | 'descubrimiento' | 'destino' | 'redireccion'

const encode = (valor: unknown) => Buffer.from(JSON.stringify(valor)).toString('base64url')
const llaves = generateKeyPairSync('rsa', { modulusLength: 2048 })
const otraLlave = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey

async function simularProveedor(contexto: TestContext, caso: Caso) {
  let emisor: string
  const servidor = createServer(async (req, res) => {
    const json = (cuerpo: unknown, estado = 200) => {
      res.writeHead(estado, { 'Content-Type': 'application/json' }).end(JSON.stringify(cuerpo))
    }
    if (req.url === '/fixture/.well-known/openid-configuration') {
      json({
        issuer: caso === 'descubrimiento' ? emisor + '/alterno' : emisor,
        authorization_endpoint: emisor + '/autorizar',
        token_endpoint: caso === 'destino' ? 'http://127.0.0.1:1/fuera' : emisor + '/token',
        jwks_uri: emisor + '/jwks',
        code_challenge_methods_supported: ['S256'],
        id_token_signing_alg_values_supported: ['RS256'],
      })
    } else if (req.url === '/fixture/token') {
      if (caso === 'proveedor') return json({}, 503)
      if (caso === 'redireccion') {
        res.writeHead(307, { Location: emisor + '/fuera' }).end()
        return
      }
      const contenido: Buffer[] = []
      for await (const parte of req) contenido.push(Buffer.from(parte))
      const codigo = new URLSearchParams(Buffer.concat(contenido).toString()).get('code_verifier')
      if (caso === 'pkce' || codigo !== 'verificador-sintetico') return json({ error: 'invalid_grant' }, 400)

      const ahora = Math.floor(Date.now() / 1000)
      const datos = encode({
        sub: 'identidad-sintetica', iss: caso === 'emisor' ? emisor + '/alterno' : emisor,
        aud: caso === 'audiencia' ? 'otro-cliente' : registro.CBC_OIDC_CLIENT_ID,
        azp: caso === 'azp' ? 'otro-cliente' : registro.CBC_OIDC_CLIENT_ID,
        nonce: caso === 'nonce' ? 'nonce-distinto' : 'nonce-local',
        iat: caso === 'iat' ? ahora + 300 : ahora - 60,
        exp: caso === 'vencido' ? ahora - 30 : ahora + 120,
      })
      const paraFirmar = encode({ alg: 'RS256', kid: 'fixture-rsa' }) + '.' + datos
      const firma = sign('RSA-SHA256', Buffer.from(paraFirmar), caso === 'firma' ? otraLlave : llaves.privateKey)
      json({ access_token: 'acceso-sintetico', token_type: 'Bearer', id_token: paraFirmar + '.' + firma.toString('base64url') })
    } else if (req.url === '/fixture/jwks') {
      json(caso === 'jwks' ? {} : { keys: [{ ...llaves.publicKey.export({ format: 'jwk' }), kid: 'fixture-rsa' }] },
        caso === 'jwks' ? 503 : 200)
    } else {
      json({}, 404)
    }
  })
  await new Promise<void>((resolve) => servidor.listen(0, '127.0.0.1', resolve))
  contexto.after(() => new Promise<void>((resolve) => servidor.close(() => resolve())))
  const direccion = servidor.address()
  assert.ok(direccion && typeof direccion !== 'string')
  emisor = 'http://127.0.0.1:' + direccion.port + '/fixture'
  const config = leerConfiguracionIdentidad({ ...registro, CBC_OIDC_ISSUER: emisor })
  assert.ok(config)
  return { proveedor: crearProveedorOidc(config), config }
}

const prelogin = { estadoHash: '', navegadorHash: '', verificador: 'verificador-sintetico', nonce: 'nonce-local' }

test('adaptador OIDC acepta un ID token válido firmado y entrega solo identidad verificada', async (contexto) => {
  const { proveedor, config } = await simularProveedor(contexto, 'correcto')
  const enlace = await proveedor.preparar('estado', 'nonce-local', prelogin.verificador)
  assert.equal(enlace.searchParams.get('code_challenge_method'), 'S256')
  const datos = await proveedor.verificar(new URL(config.retorno.href + '?code=ficticio&state=estado'), 'estado', prelogin)
  assert.equal(datos.sujeto, 'identidad-sintetica')
  assert.equal(datos.emisor, config.emisor.href)
  assert.deepEqual(Object.keys(datos).sort(), ['autenticarHasta', 'emisor', 'oidc', 'sujeto'])
})

for (const caso of ['emisor', 'audiencia', 'nonce', 'firma', 'vencido', 'iat', 'azp', 'pkce', 'jwks',
  'proveedor', 'descubrimiento', 'destino', 'redireccion'] as const) {
  test('adaptador OIDC controla el escenario sintético ' + caso, async (contexto) => {
    const { proveedor, config } = await simularProveedor(contexto, caso)
    const rechazo = ['jwks', 'proveedor', 'descubrimiento', 'destino', 'redireccion'].includes(caso)
      ? 'identidad_no_disponible' : 'solicitud_identidad_invalida'
    await assert.rejects(
      proveedor.verificar(new URL(config.retorno.href + '?code=ficticio&state=estado'), 'estado', prelogin),
      { codigo: rechazo },
    )
  })
}
