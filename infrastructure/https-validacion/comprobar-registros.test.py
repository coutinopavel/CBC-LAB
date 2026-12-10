"""Prueba de regresión del filtro con valores desechables, sin Docker."""
import json
import secrets
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class Registros(unittest.TestCase):
    def comprobar(self, tipo, texto, clave):
        with tempfile.TemporaryDirectory() as directorio:
            entorno = Path(directorio) / "entorno"
            entorno.write_text(f"CBC_PG_APP_PASSWORD={clave}\n")
            return subprocess.run(
                [sys.executable, str(Path(__file__).with_name("comprobar-registros.py")), str(entorno), tipo],
                input=texto, text=True, capture_output=True, check=False,
            )

    def test_evento_sanitizado(self):
        clave = secrets.token_hex(32)
        resultado = self.comprobar("validacion", 'validacion | {"escenario":"ejemplo","correcto":true}\n', clave)
        self.assertEqual(resultado.returncode, 0)
        self.assertEqual(json.loads(resultado.stdout.splitlines()[-1])["incumplimientos"], 0)

    def test_diagnostico_de_conexion_y_credencial(self):
        clave = secrets.token_hex(32)
        for servicio in ["postgres", "keycloak", "validacion"]:
            resultado = self.comprobar(servicio, "auxiliar | password: '" + clave + "'\n", clave)
            self.assertEqual(resultado.returncode, 1)
            self.assertEqual(json.loads(resultado.stdout)["incumplimientos"], 1)
            self.assertNotIn(clave, resultado.stdout + resultado.stderr)

    def test_traza_de_navegador_y_cabeceras(self):
        clave = secrets.token_hex(32)
        for texto in [
            "validacion | stack de Playwright al procesar una URL",
            "postgres | Set-Cookie: '" + secrets.token_urlsafe(32) + "'",
            "keycloak | logout_token=" + secrets.token_urlsafe(32),
        ]:
            servicio = texto.split()[0]
            resultado = self.comprobar(servicio, texto + "\n", clave)
            self.assertEqual(resultado.returncode, 1)
            self.assertNotIn(texto, resultado.stdout + resultado.stderr)


if __name__ == "__main__":
    unittest.main()
