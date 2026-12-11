import assert from 'node:assert/strict'
import { test } from 'node:test'
import { habilitarDemoAutorizacion } from '../src/configuracion.ts'

test('el piloto está deshabilitado por defecto y solo se habilita localmente con sesión segura', () => {
  assert.equal(habilitarDemoAutorizacion({NODE_ENV:'development'},true),false)
  assert.equal(habilitarDemoAutorizacion({NODE_ENV:'production',CBC_DEMO_AUTORIZACION:'false'},true),false)
  assert.equal(habilitarDemoAutorizacion({NODE_ENV:'development',CBC_DEMO_AUTORIZACION:'true'},true),true)
  assert.equal(habilitarDemoAutorizacion({NODE_ENV:'test',CBC_DEMO_AUTORIZACION:'true'},true),true)
  for (const [modo,seguro,flag] of [['production',true,'true'],['test',false,'true'],['test',true,'1']] as const) {
    assert.throws(()=>habilitarDemoAutorizacion({NODE_ENV:modo,CBC_DEMO_AUTORIZACION:flag},seguro),{name:'ErrorConfiguracion'})
  }
})
