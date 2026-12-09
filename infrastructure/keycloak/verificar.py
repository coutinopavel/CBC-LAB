"""Verifica el proveedor sintético local sin guardar ni imprimir credenciales o tokens."""

import argparse
import base64
import hashlib
import json
import os
import secrets
from html.parser import HTMLParser
from http.cookiejar import CookieJar, DefaultCookiePolicy
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlencode, urljoin, urlsplit
from urllib.request import HTTPCookieProcessor, HTTPRedirectHandler, ProxyHandler, Request, build_opener


class ErrorVerificacion(Exception):
    pass


class SinRedirecciones(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class FormularioIngreso(HTMLParser):
    accion = None

    def handle_starttag(self, tag, attrs):
        if tag == "form":
            atributos = dict(attrs)
            if atributos.get("id") == "kc-form-login":
                self.accion = atributos.get("action")


def consultar(navegador, url, datos=None, cabeceras=None):
    cuerpo = urlencode(datos).encode() if datos is not None else None
    solicitud = Request(url, data=cuerpo, headers=cabeceras or {})
    try:
        return navegador.open(solicitud, timeout=8)
    except HTTPError as error:
        return error


def exigir(condicion, mensaje):
    if not condicion:
        raise ErrorVerificacion(mensaje)


def verificar(entorno):
    puerto, puerto_web = {"dev": (18080, 3001), "pruebas": (18081, 3101)}[entorno]
    origen = f"http://127.0.0.1:{puerto}"
    emisor = origen + "/realms/cbc-lab-sintetico"
    retorno = f"http://127.0.0.1:{puerto_web}/api/v1/identidad/retorno"
    cliente = "cbc-lab-web-local"
    secreto = os.environ.get("CBC_ID_OIDC_SECRET")
    clave = os.environ.get("CBC_ID_DEMO_PASSWORD")
    exigir(secreto and clave, "faltan las credenciales sintéticas del cliente o del usuario")
    # El verificador solo solicita las rutas loopback comprobadas de este emisor.
    cookies = CookieJar(DefaultCookiePolicy(secure_protocols=("http", "https", "wss")))
    navegador = build_opener(ProxyHandler({}), SinRedirecciones(), HTTPCookieProcessor(cookies))

    with consultar(navegador, emisor + "/.well-known/openid-configuration") as respuesta:
        exigir(respuesta.code == 200, "el documento de descubrimiento no está disponible")
        metadatos = json.load(respuesta)
    exigir(metadatos.get("issuer") == emisor, "el emisor no coincide")
    exigir("S256" in metadatos.get("code_challenge_methods_supported", []), "S256 no se anuncia")
    for llave, termino in {
        "jwks_uri": "certs", "authorization_endpoint": "auth", "token_endpoint": "token",
    }.items():
        exigir(metadatos.get(llave) == f"{emisor}/protocol/openid-connect/{termino}", "endpoint inesperado")
    with consultar(navegador, metadatos["jwks_uri"]) as respuesta:
        exigir(respuesta.code == 200 and json.load(respuesta).get("keys"), "JWKS sin claves")
    print("Descubrimiento OIDC, emisor y JWKS verificados.")

    estado = secrets.token_urlsafe(32)
    verificador = secrets.token_urlsafe(48)
    resumen = hashlib.sha256(verificador.encode()).digest()
    desafio = base64.urlsafe_b64encode(resumen).rstrip(b"=").decode()
    parametros = {
        "client_id": cliente, "redirect_uri": retorno, "response_type": "code",
        "scope": "openid", "state": estado, "nonce": secrets.token_urlsafe(32),
    }
    autorizador = metadatos["authorization_endpoint"]

    with consultar(navegador, autorizador + "?" + urlencode(parametros)) as respuesta:
        ubicacion = urlsplit(respuesta.headers.get("Location", ""))
        exigir(respuesta.code == 400 or (
            respuesta.code in (302, 303) and parse_qs(ubicacion.query).get("error") == ["invalid_request"]
        ), "el cliente no exigió un desafío PKCE")

    parametros.update({"code_challenge": desafio, "code_challenge_method": "S256"})
    alterno = {**parametros, "redirect_uri": retorno + "-no-registrado"}
    with consultar(navegador, autorizador + "?" + urlencode(alterno)) as respuesta:
        exigir(respuesta.code == 400, "el proveedor no rechazó la URI no registrada")

    with consultar(navegador, autorizador + "?" + urlencode(parametros)) as respuesta:
        exigir(respuesta.code == 200, "el proveedor no entregó el formulario de ingreso")
        formulario = FormularioIngreso()
        formulario.feed(respuesta.read().decode())
    exigir(formulario.accion, "formulario de ingreso no encontrado")
    accion = urljoin(origen, formulario.accion)
    ruta = urlsplit(accion)
    exigir(
        (ruta.scheme, ruta.netloc) == ("http", f"127.0.0.1:{puerto}")
        and ruta.path == "/realms/cbc-lab-sintetico/login-actions/authenticate",
        "el formulario no pertenece al proveedor local esperado",
    )
    with consultar(navegador, accion, {"username": "usuario-sintetico", "password": clave}) as respuesta:
        exigir(respuesta.code in (302, 303), "el proveedor no aceptó el ingreso sintético")
        destino = urlsplit(respuesta.headers.get("Location", ""))
    retorno_recibido = destino._replace(query="", fragment="").geturl()
    exigir(retorno_recibido == retorno, "el callback no coincide")
    valores = parse_qs(destino.query)
    exigir(valores.get("state") == [estado] and valores.get("code") and "error" not in valores,
           "el callback no trajo un código ligado al estado")
    exigir(valores.get("iss") in (None, [emisor]), "el callback declaró otro emisor")

    credencial = base64.b64encode(f"{cliente}:{secreto}".encode()).decode()
    with consultar(navegador, metadatos["token_endpoint"], {
        "grant_type": "authorization_code", "code": valores["code"][0], "redirect_uri": retorno,
        "code_verifier": verificador,
    }, {"Authorization": "Basic " + credencial}) as respuesta:
        exigir(respuesta.code == 200, "el proveedor no aceptó el canje confidencial con PKCE")
        emision = json.load(respuesta)
        exigir(emision.get("id_token") and emision.get("access_token") and not emision.get("refresh_token"),
               "la emisión no coincide con el cliente sintético")
    print("Ingreso sintético y canje confidencial con PKCE S256 verificados. No se imprimieron tokens.")


if __name__ == "__main__":
    argumentos = argparse.ArgumentParser(description=__doc__)
    argumentos.add_argument("entorno", choices=("dev", "pruebas"))
    try:
        verificar(argumentos.parse_args().entorno)
    except ErrorVerificacion as error:
        raise SystemExit("Verificación de identidad fallida: " + str(error)) from None
    except (OSError, KeyError, ValueError, TypeError):
        raise SystemExit("Verificación de identidad fallida: transporte o respuesta inesperada.") from None
