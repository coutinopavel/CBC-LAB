import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const inventoryMarker = '# Archivos internos de CBC-LAB (también usados por Vite)'
const gitignore = readFileSync(new URL('./.gitignore', import.meta.url), 'utf8')
const inventory = gitignore.split(inventoryMarker)[1]

if (!inventory?.trim()) {
  throw new Error('Falta el inventario de archivos internos en .gitignore.')
}

const internalPaths = inventory
  .split(/\r?\n/)
  .filter((line) => line.startsWith('/'))
  .map((line) => {
    const path = line.replace(/[\\[\]{}()!+@]/g, '\\$&')
    // Solo las entradas de directorio usan comodines del inventario.
    if (path.endsWith('/')) return '**' + path + '**'
    return '**' + path.replace(/[*?]/g, '\\$&')
  })

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      deny: [
        // Vite reemplaza sus valores predeterminados al configurar deny.
        '**/.env',
        '**/.env.*',
        '**/*.{crt,pem,key,p12,pfx,cer,der}',
        '**/.npmrc',
        '**/.yarnrc.yml',
        '**/.git/**',
        ...internalPaths,
      ],
    },
  },
})
