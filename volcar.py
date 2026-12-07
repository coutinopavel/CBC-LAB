import sys
from zipfile import BadZipFile

from docx import Document
from docx.opc.exceptions import PackageNotFoundError
from docx.table import Table
from lxml.etree import XMLSyntaxError

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
W14 = "{http://schemas.microsoft.com/office/word/2010/wordml}"

def texto(el):
    out = []
    for n in el.iter():
        if n.tag == W + "t" and n.text:
            out.append(n.text)
        elif n.tag == W + "tab":
            out.append(" ")
        elif n.tag == W14 + "checked":
            out.append("[X]" if n.get(W14 + "val") in ("1", "true") else "[ ]")
        elif n.tag == W + "checkBox":
            out.append("[CASILLA]")
    return "".join(out).strip()

def tabla_a_texto(el, d):
    t = Table(el, d)
    print("\n[TABLA]")
    for i, r in enumerate(t.rows, 1):
        vistas, celdas = [], []
        for c in r.cells:
            if any(c._tc is v for v in vistas):
                continue
            vistas.append(c._tc)
            celdas.append(texto(c._tc).replace("\n", " / "))
        print(f"fila {i}: " + " | ".join(celdas))
    print("[FIN TABLA]\n")

def main(args):
    uso = "Uso: python volcar.py <archivo.docx>"
    if args in (["-h"], ["--help"]):
        print(uso)
        return 0
    if len(args) != 1:
        print(uso, file=sys.stderr)
        return 2

    try:
        d = Document(args[0])
    except (PackageNotFoundError, BadZipFile, OSError, KeyError, ValueError, XMLSyntaxError):
        print("Error: no se pudo abrir el archivo como documento DOCX.", file=sys.stderr)
        return 1

    print("=== ENCABEZADOS Y PIES ===")
    for i, s in enumerate(d.sections, 1):
        for nombre, parte in (("ENCABEZADO", s.header), ("PIE", s.footer)):
            for el in parte._element.iterchildren():
                if el.tag == W + "p":
                    t = texto(el)
                    if t:
                        print(f"[{nombre} sec {i}] {t}")
                elif el.tag == W + "tbl":
                    tabla_a_texto(el, d)

    print("\n=== CUERPO ===")
    for el in d.element.body.iterchildren():
        if el.tag == W + "p":
            t = texto(el)
            if t:
                print(t)
        elif el.tag == W + "tbl":
            tabla_a_texto(el, d)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
