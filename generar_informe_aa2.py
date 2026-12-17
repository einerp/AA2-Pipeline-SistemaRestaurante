from __future__ import annotations

import json
from pathlib import Path

from PIL import Image as PILImage
from reportlab.graphics.shapes import Drawing, Line, Polygon, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    Image,
    PageBreak,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ROOT = Path(__file__).resolve().parent
DOCS = ROOT / "docs" / "evidencias"
SALIDA = ROOT / "AA2_Pipeline_SistemaRestaurante.pdf"
acciones = json.loads((DOCS / "github-actions.json").read_text(encoding="utf-8"))
factura = json.loads((DOCS / "prueba-factura.json").read_text(encoding="utf-8"))
vercel_path = DOCS / "vercel.json"
vercel = json.loads(vercel_path.read_text(encoding="utf-8")) if vercel_path.exists() else None
assert acciones["conclusion"] == "success"
assert factura["total"] == 44280

FUENTES = ROOT / "fuentes"
pdfmetrics.registerFont(TTFont("Arial", str(FUENTES / "arial.ttf")))
pdfmetrics.registerFont(TTFont("Arial-Bold", str(FUENTES / "arialbd.ttf")))
pdfmetrics.registerFont(TTFont("Arial-Italic", str(FUENTES / "ariali.ttf")))
pdfmetrics.registerFont(TTFont("Arial-BoldItalic", str(FUENTES / "arialbi.ttf")))
pdfmetrics.registerFontFamily(
    "Arial", normal="Arial", bold="Arial-Bold", italic="Arial-Italic",
    boldItalic="Arial-BoldItalic",
)

NEGRO = colors.black
TEXTO = NEGRO
CLARO = colors.white
styles = getSampleStyleSheet()
body = ParagraphStyle(
    "Cuerpo", parent=styles["BodyText"], fontName="Arial", fontSize=11,
    leading=22, alignment=TA_LEFT, textColor=TEXTO, spaceAfter=8,
)
small = ParagraphStyle(
    "Pequeno", parent=body, fontSize=9.2, leading=12, spaceAfter=4,
)
caption = ParagraphStyle(
    "Caption", parent=small, fontName="Arial-Italic", alignment=TA_LEFT,
    textColor=NEGRO, spaceBefore=4, spaceAfter=7,
)
h1 = ParagraphStyle(
    "Titulo", parent=styles["Heading1"], fontName="Arial-Bold", fontSize=14,
    leading=18, textColor=NEGRO, spaceAfter=8, keepWithNext=True,
)
h2 = ParagraphStyle(
    "Subtitulo", parent=styles["Heading2"], fontName="Arial-Bold", fontSize=11,
    leading=15, textColor=NEGRO, spaceBefore=5, spaceAfter=5, keepWithNext=True,
)
code_style = ParagraphStyle(
    "Codigo", fontName="Arial", fontSize=7.5, leading=9.4, textColor=TEXTO,
    backColor=CLARO, borderPadding=7, spaceBefore=4, spaceAfter=7,
)
ref_style = ParagraphStyle(
    "Referencia", parent=body, leftIndent=1.27 * cm, firstLineIndent=-1.27 * cm,
    leading=22, spaceAfter=8,
)
story = []


def p(texto: str, estilo=body):
    story.append(Paragraph(texto, estilo))


def titulo(texto: str):
    story.append(Paragraph(texto, h1))


def subtitulo(texto: str):
    story.append(Paragraph(texto, h2))


def salto():
    story.append(PageBreak())


def codigo(texto: str):
    story.append(Preformatted(texto.strip("\n"), code_style))


def tabla(datos, anchos, estilo=small):
    convertido = [[Paragraph(str(celda), estilo) for celda in fila] for fila in datos]
    factor = min(1.0, (15.9 * cm) / sum(anchos))
    anchos = [ancho * factor for ancho in anchos]
    t = Table(convertido, colWidths=anchos, repeatRows=1, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (-1, 0), "Arial-Bold"),
        ("LINEABOVE", (0, 0), (-1, 0), 1.2, NEGRO),
        ("LINEBELOW", (0, 0), (-1, 0), 0.7, NEGRO),
        ("LINEBELOW", (0, -1), (-1, -1), 1.2, NEGRO),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(t)
    story.append(Spacer(1, 7))


def imagen(nombre: str, ancho=15.4 * cm, alto_max=9.2 * cm):
    ruta = DOCS / nombre
    with PILImage.open(ruta) as im:
        w, h = im.size
    escala = min(ancho / w, alto_max / h)
    story.append(Image(str(ruta), width=w * escala, height=h * escala))


def diagrama_pipeline():
    d = Drawing(470, 245)
    etiquetas = [
        ("1. Commit / PR", "Git + GitHub"),
        ("2. Dependencias", "npm ci"),
        ("3. Pruebas", "Node test"),
        ("4. Calidad", "Cobertura + audit"),
        ("5. Build", "Vite / dist"),
        ("6. Staging", "HTTP 200"),
        ("7. Integración", "GitHub–Vercel"),
        ("8. Producción", "Vercel Ready"),
    ]
    posiciones = [(5, 165), (123, 165), (241, 165), (359, 165),
                  (359, 55), (241, 55), (123, 55), (5, 55)]
    for i, ((titulo_caja, detalle), (x, y)) in enumerate(zip(etiquetas, posiciones)):
        d.add(Rect(x, y, 105, 52, fillColor=CLARO, strokeColor=NEGRO, strokeWidth=1.2))
        d.add(String(x + 52.5, y + 31, titulo_caja, fontName="Arial-Bold",
                     fontSize=8.5, fillColor=NEGRO, textAnchor="middle"))
        d.add(String(x + 52.5, y + 15, detalle, fontName="Arial",
                     fontSize=7.5, fillColor=TEXTO, textAnchor="middle"))
        if i < 3:
            nx, ny = posiciones[i + 1]
            d.add(Line(x + 105, y + 26, nx - 5, ny + 26, strokeColor=NEGRO))
            d.add(Polygon([nx - 5, ny + 26, nx - 12, ny + 30, nx - 12, ny + 22],
                          fillColor=NEGRO, strokeColor=NEGRO))
    d.add(Line(464, 165, 464, 112, strokeColor=NEGRO))
    d.add(Polygon([464, 107, 460, 115, 468, 115], fillColor=NEGRO, strokeColor=NEGRO))
    for i in range(4, 7):
        x, y = posiciones[i]
        nx, ny = posiciones[i + 1]
        d.add(Line(x, y + 26, nx + 110, ny + 26, strokeColor=NEGRO))
        d.add(Polygon([nx + 110, ny + 26, nx + 117, ny + 30, nx + 117, ny + 22],
                      fillColor=NEGRO, strokeColor=NEGRO))
    d.add(String(235, 232, "Las puertas de calidad preceden la entrega continua",
                 fontName="Arial-Bold", fontSize=9, fillColor=NEGRO, textAnchor="middle"))
    d.add(String(235, 20, "El commit y los artefactos conservan la trazabilidad",
                 fontName="Arial-Italic", fontSize=8, fillColor=NEGRO, textAnchor="middle"))
    d.scale(0.95, 0.95)
    d.width = 446.5
    d.height = 232.75
    return d


# Portada
story.append(Spacer(1, 2.2 * cm))
p("CORPORACIÓN UNIVERSITARIA TECNOLÓGICA DEL ORIENTE", ParagraphStyle(
    "Institucion", parent=body, fontName="Arial-Bold", fontSize=12,
    alignment=TA_CENTER, leading=16, textColor=NEGRO))
story.append(Spacer(1, 1.2 * cm))
story.append(HRFlowable(width="70%", thickness=1.5, color=NEGRO))
story.append(Spacer(1, 0.8 * cm))
p("AA2 — PROYECTO INTEGRADOR", ParagraphStyle(
    "PortadaTitulo", parent=body, fontName="Arial-Bold", fontSize=22,
    leading=28, alignment=TA_CENTER, textColor=NEGRO))
p("Construcción de un pipeline CI/CD para Mesa Lista, un sistema de restaurante con facturación POS", ParagraphStyle(
    "PortadaSubtitulo", parent=body, fontName="Arial-Bold", fontSize=16,
    leading=22, alignment=TA_CENTER, textColor=TEXTO))
story.append(Spacer(1, 1.1 * cm))
story.append(HRFlowable(width="70%", thickness=1.5, color=NEGRO))
story.append(Spacer(1, 1.5 * cm))
p("<b>Estudiante:</b> Einer Plaza Prasca", ParagraphStyle(
    "DatosPortada", parent=body, fontSize=12, leading=20, alignment=TA_CENTER))
p("<b>Asignatura:</b> Gestión del Software", ParagraphStyle(
    "DatosPortada2", parent=body, fontSize=12, leading=20, alignment=TA_CENTER))
p("<b>Docente:</b> Carlos Carrascal Avendaño", ParagraphStyle(
    "DatosPortada3", parent=body, fontSize=12, leading=20, alignment=TA_CENTER))
p("<b>Unidad 3:</b> Automatización y entrega continua", ParagraphStyle(
    "DatosPortada4", parent=body, fontSize=12, leading=20, alignment=TA_CENTER))
story.append(Spacer(1, 1.3 * cm))
p("25 de noviembre de 2026", ParagraphStyle(
    "FechaPortada", parent=body, fontSize=12, alignment=TA_CENTER))
salto()

# 1
titulo("1. Introducción")
p("Los errores de cálculo, el inventario inconsistente y los fallos de autenticación afectan directamente la operación de un restaurante. Cuando las comprobaciones dependen exclusivamente de revisiones manuales, los defectos se detectan tarde y el costo de corrección aumenta. Por ello, este proyecto integra una aplicación funcional con un pipeline que verifica automáticamente cada cambio antes de su publicación, de acuerdo con los criterios de la actividad (Corporación Universitaria Tecnológica del Oriente, 2026b).")
p("La integración continua incorpora cambios pequeños a un repositorio compartido y los valida mediante construcción, pruebas y controles automáticos. La entrega continua mantiene el software en condiciones de ser publicado de forma repetible. Ambas prácticas fortalecen la colaboración, la trazabilidad y la detección temprana de errores (Corporación Universitaria Tecnológica del Oriente, 2026a).")
subtitulo("Objetivo general")
p("Diseñar, implementar y ejecutar un pipeline CI/CD para Mesa Lista, un sistema web de restaurante con categorías, productos, autenticación, inventario, punto de venta y facturación.")
subtitulo("Objetivos específicos")
p("• Automatizar pruebas, cobertura, seguridad, construcción y validación de staging.<br/>• Integrar GitHub, Supabase y Vercel con evidencias verificables.<br/>• Comprobar la operación transaccional del POS y documentar defectos y correcciones.")
subtitulo("Criterio de éxito")
p("La versión final debe superar las diez pruebas, alcanzar al menos 80 % de cobertura de líneas en las reglas POS, no presentar vulnerabilidades altas conocidas, construir correctamente, validar staging y disponer de un despliegue Vercel comprobado.")
salto()

# 2
titulo("2. Sistema desarrollado y alcance funcional")
p("Mesa Lista es una aplicación de una sola página desarrollada con Node.js 22, JavaScript, Vite y Bootstrap. Supabase proporciona autenticación y base de datos PostgreSQL. El sistema utiliza datos reales y no simula la persistencia en memoria.")
p("<b>Tabla 1. Módulos incluidos y comprobación</b>", caption)
tabla([
    ["Módulo", "Funcionalidad", "Validación"],
    ["Autenticación", "Registro, inicio y cierre de sesión.", "Usuario confirmado y sesión real."],
    ["Categorías", "Crear, editar y eliminar agrupaciones.", "Persistencia en Supabase."],
    ["Productos", "Precio, SKU, existencias y estado.", "Cinco productos demostrativos."],
    ["POS", "Carrito, cantidades, impuestos y total.", "Diez pruebas de reglas de negocio."],
    ["Facturación", "Cabecera, detalle e inventario.", "RPC transaccional y factura real."],
    ["Historial", "Consulta e impresión del comprobante.", "Factura #1 por COP 44.280."],
], [2.7 * cm, 7.0 * cm, 6.4 * cm])
subtitulo("Flujo representativo")
p("El usuario inicia sesión, administra el catálogo y abre una nueva venta. Al seleccionar productos, la interfaz actualiza el carrito y calcula subtotal, IVA académico y total. Al facturar, la función de base de datos valida existencias, registra la operación y descuenta inventario. Después, el historial permite abrir e imprimir el comprobante.")
subtitulo("Alcance académico")
p("El IVA se calcula como una regla demostrativa del ejercicio y no constituye una facturación electrónica fiscal. El propósito es evidenciar arquitectura, automatización, persistencia y control de calidad.")
salto()

# 3
titulo("3. Arquitectura y datos")
p("La separación entre interfaz, reglas de negocio y persistencia facilita probar los cálculos sin depender del navegador. El módulo <font face='Arial'>src/lib/pos.js</font> concentra las operaciones del carrito; <font face='Arial'>src/lib/supabase.js</font> administra la conexión; y <font face='Arial'>src/main.js</font> coordina la presentación.")
p("<b>Tabla 2. Componentes de la solución</b>", caption)
tabla([
    ["Capa", "Tecnología", "Responsabilidad"],
    ["Presentación", "JavaScript y Bootstrap", "Formularios, catálogo, POS y comprobante."],
    ["Reglas", "Módulo JavaScript independiente", "Totales, cantidades e inventario."],
    ["Autenticación", "Supabase Auth", "Identidad y sesión del usuario."],
    ["Datos", "PostgreSQL de Supabase", "Cuatro tablas relacionadas."],
    ["Seguridad", "Row Level Security", "Aislamiento por usuario autenticado."],
    ["Entrega", "GitHub Actions y Vercel", "Validación y publicación continua."],
], [3.0 * cm, 5.1 * cm, 8.0 * cm])
subtitulo("Modelo relacional")
p("Las categorías y los productos contienen <font face='Arial'>usuario_id</font>. Una factura se relaciona con varios registros de detalle; cada detalle conserva el nombre y el precio del producto en el momento de la venta. Las claves foráneas mantienen la integridad y las restricciones evitan cantidades o precios inválidos.")
subtitulo("Configuración segura")
p("El navegador recibe únicamente la URL y la clave pública de Supabase. La clave <font face='Arial'>service_role</font>, las contraseñas y los tokens quedan excluidos del código, las capturas y el informe. El archivo <font face='Arial'>.env</font> está incluido en <font face='Arial'>.gitignore</font>.")
salto()

# 4
titulo("4. Diseño del pipeline CI/CD")
p("El flujo comienza con un evento de Git y ordena las verificaciones de menor a mayor alcance. Si una puerta falla, el trabajo dependiente no se ejecuta. La definición como código permite revisar el proceso con las mismas prácticas del proyecto (Smart, 2011).")
story.append(diagrama_pipeline())
p("Figura 1. Secuencia del pipeline y promoción controlada.", caption)
subtitulo("Política de integración")
p("Los eventos <i>push</i>, <i>pull request</i> y ejecución manual activan el flujo. El primer trabajo instala dependencias de forma reproducible, ejecuta pruebas, cobertura, auditoría y construcción. El segundo descarga el paquete generado y lo sirve temporalmente para validar staging.")
subtitulo("Entrega continua")
p("La integración GitHub–Vercel asocia el despliegue al repositorio y a la rama principal. Vercel construye y publica la versión, mientras GitHub conserva el commit y Actions conserva las evidencias de calidad. Las solicitudes de extracción no publican producción.")
salto()

# 5
titulo("5. Etapas, entradas y criterios de salida")
p("<b>Tabla 3. Definición operativa del pipeline</b>", caption)
tabla([
    ["Etapa", "Comando o mecanismo", "Criterio de salida"],
    ["Instalación", "npm ci", "Dependencias según package-lock.json."],
    ["Pruebas", "npm test", "Diez casos aprobados."],
    ["Cobertura", "npm run test:coverage", "Mínimo 80 % de líneas."],
    ["Seguridad", "npm audit --audit-level=high", "Sin vulnerabilidades altas."],
    ["Build", "npm run build", "Paquete dist/ generado."],
    ["Artefactos", "actions/upload-artifact", "Paquete y evidencias trazables."],
    ["Staging", "vite preview + curl + grep", "HTTP 200 y contenido Mesa Lista."],
    ["Producción", "Integración GitHub–Vercel", "Estado Ready y URL comprobada."],
], [2.5 * cm, 6.8 * cm, 6.8 * cm])
subtitulo("Manejo de errores")
p("Los comandos devuelven un código distinto de cero cuando incumplen el criterio. La directiva <font face='Arial'>needs</font> impide validar staging si la calidad falló. Los artefactos de evidencia se publican incluso cuando el trabajo falla, lo que facilita localizar la causa.")
subtitulo("Reproducibilidad")
p("Node.js 22 y el archivo de bloqueo fijan el entorno de ejecución. El paquete de staging no se reconstruye: se descarga del trabajo de calidad, de modo que se verifica exactamente el resultado que produjo el pipeline.")
salto()

# 6
titulo("6. Configuración real: calidad y pruebas")
p("El siguiente fragmento reproduce la parte esencial de <font face='Arial'>.github/workflows/ci-cd.yml</font>. Los permisos se limitan a lectura y el caché de npm reduce el tiempo sin cambiar las versiones instaladas.")
codigo("""
name: CI/CD Sistema Restaurante
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
permissions:
  contents: read
env:
  NODE_VERSION: "22"

jobs:
  calidad-pruebas:
    name: Calidad, pruebas, cobertura y seguridad
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: npm
      - run: npm ci
      - name: Pruebas unitarias
        run: |
          mkdir -p artifacts/evidencias
          npm test 2>&1 | tee artifacts/evidencias/pruebas-node.txt
      - run: npm run test:coverage
      - run: npm audit --audit-level=high
      - run: npm run build
      - uses: actions/upload-artifact@v4
        with:
          name: aplicacion-compilada
          path: dist/
""")
subtitulo("Justificación")
p("La secuencia impide construir una versión que no supere las reglas de negocio, el umbral de cobertura o la auditoría. El archivo YAML fue validado antes de publicar el commit y la ejecución remota confirmó su funcionamiento.")
salto()

# 7
titulo("7. Configuración real: staging y Vercel")
p("Staging depende explícitamente del trabajo de calidad. Después de descargar el paquete, un proceso temporal de Vite Preview queda disponible solo durante la comprobación y se cierra mediante una trampa de salida.")
codigo("""
staging:
  name: Validar paquete en staging
  needs: calidad-pruebas
  runs-on: ubuntu-latest
  environment: staging
  steps:
    - uses: actions/checkout@v4
    - uses: actions/download-artifact@v4
      with:
        name: aplicacion-compilada
        path: dist/
    - name: Servir paquete y comprobar disponibilidad
      run: |
        npx vite preview --host 127.0.0.1 --port 8080 &
        SERVER_PID=$!
        trap 'kill $SERVER_PID' EXIT
        curl --fail --silent http://127.0.0.1:8080/ > staging.html
        grep -q "Mesa Lista" staging.html
""")
subtitulo("Configuración del alojamiento")
codigo("""
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
""")
p("La reescritura permite que la aplicación de una sola página responda correctamente a las rutas del navegador. Las variables públicas de Supabase se configuran en Vercel y no se incorporan al repositorio.")
salto()

# 8
titulo("8. Ejecución real en GitHub Actions")
p(f"El commit <font face='Arial'>{acciones['commit']}</font> activó la ejecución <font face='Arial'>{acciones['run_id']}</font>. El estado final fue <b>success</b>, con una duración total de {acciones['duracion_total_segundos']} segundos. La página de GitHub relaciona el resultado con la rama main y el evento push.")
imagen("05-github-actions-exitoso.png", alto_max=9.0 * cm)
p("Figura 2. Ejecución exitosa de calidad y staging en GitHub Actions.", caption)
p("<b>Tabla 4. Resultados observados</b>", caption)
tabla([
    ["Elemento", "Resultado"],
    ["Calidad, pruebas, cobertura y seguridad", "Exitoso; 25 segundos."],
    ["Validación del paquete en staging", "Exitoso; 13 segundos."],
    ["Artefactos", "aplicacion-compilada y evidencias-calidad."],
], [8.0 * cm, 8.1 * cm])
salto()

# 9
titulo("9. Pruebas unitarias y cobertura")
p("La suite se concentra en las reglas que determinan la exactitud de una venta. Se comprobaron agregación de productos, inmutabilidad del carrito, límites de inventario, eliminación por cantidad cero, redondeo, entradas inválidas, preparación de la factura y formato monetario.")
codigo("""
$ npm test
tests 10
pass 10
fail 0

$ npm run test:coverage
file          | line % | branch % | funcs %
src/lib/pos.js| 100.00 |    68.75 |  100.00
all files     | 100.00 |    68.75 |  100.00

$ npm audit --audit-level=high
found 0 vulnerabilities

$ npm run build
vite v7.3.8 building client environment for production...
✓ 111 modules transformed.
✓ built in 10.87s
""")
p("<b>Tabla 5. Puertas de calidad locales</b>", caption)
tabla([
    ["Indicador", "Umbral", "Obtenido", "Decisión"],
    ["Pruebas", "100 % aprobadas", "10 de 10", "Continuar"],
    ["Líneas", "≥ 80 %", "100 %", "Continuar"],
    ["Funciones", "Referencia", "100 %", "Continuar"],
    ["Vulnerabilidades", "0 altas", "0", "Continuar"],
], [4.0 * cm, 3.8 * cm, 3.8 * cm, 4.5 * cm])
p("La cobertura se mide sobre las reglas POS y no se presenta como cobertura total de la interfaz. Esta precisión evita confundir el porcentaje del módulo probado con la verificación de toda la aplicación.")
salto()

# 10
titulo("10. Defectos detectados y correcciones")
p("La revisión de la interfaz permitió identificar dos defectos reales antes del despliegue. El primero fue una referencia al icono inexistente <font face='Arial'>bi-utensils</font>; se sustituyó por <font face='Arial'>bi-egg-fried</font>. El segundo impedía guardar los formularios modales porque sus eventos se escuchaban en un contenedor que no los contenía.")
p("<b>Tabla 6. Correcciones verificadas</b>", caption)
tabla([
    ["Defecto", "Causa", "Corrección y comprobación"],
    ["Icono no visible", "Clase inexistente en Bootstrap Icons.", "Sustitución y nueva captura de login."],
    ["Modal sin envío", "Listener asociado a #app fuera del modal.", "Listener en document y persistencia comprobada."],
], [3.4 * cm, 5.6 * cm, 7.1 * cm])
subtitulo("Corrección del envío")
codigo("""
# Antes: el evento no alcanzaba los formularios del modal
app.addEventListener('submit', manejarFormulario);

# Después: document contiene tanto la vista como los modales
document.addEventListener('submit', manejarFormulario);
""")
p("Después de la corrección se creó una categoría y se comprobó que quedara almacenada. Finalmente se repitieron las diez pruebas, la cobertura, la auditoría y la construcción. Esta secuencia demuestra que una corrección debe seguirse de una verificación completa y no únicamente de una revisión visual.")
subtitulo("Prevención")
p("La separación de responsabilidades y las pruebas de interacción ayudan a detectar este tipo de regresiones. Para una evolución posterior se recomienda añadir pruebas automatizadas de navegador para registro, CRUD y facturación.")
salto()

# 11
titulo("11. Supabase: autenticación y seguridad de datos")
p("El proyecto utiliza Supabase Auth para registrar usuarios y validar correo y contraseña. La sesión de demostración fue confirmada y las consultas devolvieron tres categorías, cinco productos y las facturas pertenecientes al usuario.")
p("<b>Tabla 7. Controles de base de datos</b>", caption)
tabla([
    ["Control", "Aplicación"],
    ["RLS habilitado", "Todas las tablas operativas."],
    ["Políticas por usuario", "auth.uid() debe coincidir con usuario_id."],
    ["Privilegios", "Uso del esquema y CRUD para authenticated."],
    ["Integridad", "Claves foráneas y restricciones de valores."],
    ["Secretos", "Sin service_role ni contraseñas en GitHub."],
], [5.2 * cm, 10.9 * cm])
subtitulo("Ajuste de privilegios")
p("La primera prueba de conexión devolvió el error PostgreSQL 42501: <i>permission denied for table categorias</i>. RLS estaba habilitado, pero el rol autenticado no tenía privilegios de tabla. Se añadieron permisos explícitos sin desactivar RLS ni exponer datos entre cuentas.")
codigo("""
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
public.categorias, public.productos,
public.facturas, public.detalle_factura
to authenticated;
""")
p("La corrección distingue dos controles complementarios: los privilegios autorizan la operación y las políticas RLS determinan qué filas puede afectar cada usuario.")
salto()

# 12
titulo("12. Facturación POS y comprobación transaccional")
p("La función RPC <font face='Arial'>crear_factura</font> valida el usuario, los productos y las existencias; calcula importes; inserta cabecera y detalles; y descuenta inventario dentro de una transacción. Si alguna operación falla, PostgreSQL revierte el conjunto.")
p(f"La prueba real emitió la factura <b>#{factura['factura']}</b> con tres artículos, subtotal de <b>COP {factura['subtotal']}</b>, impuesto de <b>COP {factura['impuesto']}</b> y total de <b>COP {factura['total']}</b>. Las existencias de limonada, café y bandeja paisa disminuyeron de 30, 25 y 15 a 29, 24 y 14, respectivamente.")
imagen("04-factura-imprimible.png", alto_max=8.3 * cm)
p("Figura 3. Comprobante de la factura real almacenada en Supabase.", caption)
p("La interfaz también calculó COP 37.800 para un carrito posterior de tres productos. Esa operación se utilizó para evidenciar el carrito y no se contó como una factura adicional.")
salto()

# 13
titulo("13. Despliegue de producción en Vercel")
if vercel and vercel.get("estado") == "Ready":
    p(f"Vercel publicó la aplicación en <font face='Arial'>{vercel['url']}</font>. El estado observado fue <b>Ready</b> y la URL devolvió HTTP {vercel['http_status']}. Además, el contenido descargado contiene el título Mesa Lista.")
    if (DOCS / "06-vercel-ready.png").exists():
        imagen("06-vercel-ready.png", alto_max=8.7 * cm)
        p("Figura 4. Despliegue de producción en estado Ready.", caption)
    p("<b>Tabla 8. Validación externa</b>", caption)
    tabla([
        ["Comprobación", "Resultado"],
        ["Estado Vercel", vercel["estado"]],
        ["Respuesta HTTP", str(vercel["http_status"])],
        ["Título", "Mesa Lista | Restaurante"],
        ["Autenticación", "Supabase configurado mediante variables públicas."],
    ], [6.2 * cm, 9.9 * cm])
else:
    p("El despliegue externo debe verificarse antes de la entrega final. Esta sección no utiliza una URL deducida: únicamente se incorporará una dirección devuelta por Vercel y comprobada mediante una solicitud HTTP.")
    p("<b>Tabla 8. Criterios pendientes de evidencia</b>", caption)
    tabla([
        ["Criterio", "Evidencia requerida"],
        ["Estado", "Ready en el panel de Vercel."],
        ["Disponibilidad", "Respuesta HTTP 200 de la URL pública."],
        ["Contenido", "Título Mesa Lista en el paquete desplegado."],
        ["Conexión", "Variables públicas de Supabase en Production."],
    ], [6.2 * cm, 9.9 * cm])
subtitulo("Trazabilidad")
p("La evidencia final conserva la URL real, el estado, la respuesta HTTP y su relación con el repositorio. No se incluyen tokens, cookies ni valores de autenticación.")
salto()

# 14
titulo("14. Conclusiones y buenas prácticas")
p("El proyecto convirtió criterios de calidad en verificaciones repetibles. Las diez pruebas, el 100 % de cobertura de líneas del módulo POS, la ausencia de vulnerabilidades y la construcción correcta fueron comprobados localmente y mediante GitHub Actions. Staging validó el paquete generado y la integración con Vercel completó el proceso de entrega.")
p("La factura real demostró que la automatización no se limita al pipeline: la base de datos también protege la consistencia de la operación. La transacción evita que una venta parcialmente registrada descuente inventario de forma incorrecta. Las políticas RLS y la configuración de secretos reducen riesgos de exposición.")
p("<b>Tabla 9. Prácticas implementadas</b>", caption)
tabla([
    ["Práctica", "Aplicación"],
    ["Pipeline como código", "Workflow YAML versionado con la aplicación."],
    ["Puertas bloqueantes", "Pruebas, cobertura y auditoría antes de staging."],
    ["Artefactos trazables", "Paquete y evidencias asociados al commit."],
    ["Seguridad", "RLS, privilegios mínimos y secretos fuera de Git."],
    ["Mejora continua", "Defectos corregidos y verificación repetida."],
], [5.0 * cm, 11.1 * cm])
subtitulo("Trabajo futuro")
p("Se recomienda añadir pruebas end-to-end, protección de la rama principal, monitoreo y procedimientos de reversión. La automatización apoya el criterio del equipo, pero no lo reemplaza; DevOps combina cultura, colaboración y herramientas (Davis & Daniels, 2016).")
p("En síntesis, CI/CD redujo las actividades manuales propensas a error y proporcionó evidencia objetiva para decidir si una versión podía avanzar. El aprendizaje principal es que la velocidad de entrega solo es útil cuando está acompañada por calidad, seguridad y trazabilidad (Corporación Universitaria Tecnológica del Oriente, 2026a).")
salto()

# 15
titulo("Referencias")
p("Corporación Universitaria Tecnológica del Oriente. (2026a). <i>Automatización y entrega continua</i> [Material de estudio de la Unidad 3, Gestión del Software].", ref_style)
p("Corporación Universitaria Tecnológica del Oriente. (2026b). <i>Guía de aprendizaje: Gestión del Software</i> [Actividad AA2, Unidad 3].", ref_style)
p("Davis, J., & Daniels, K. (2016). <i>Effective DevOps: Building a culture of collaboration, affinity, and tooling at scale</i>. O’Reilly Media.", ref_style)
p("Smart, J. F. (2011). <i>Jenkins: The definitive guide</i>. O’Reilly Media.", ref_style)
subtitulo("Material complementario entregado")
p("El repositorio y el archivo ZIP incluyen el código Node.js, las pruebas, el esquema SQL, el workflow de GitHub Actions, las capturas y los archivos JSON de evidencia. El informe no contiene contraseñas, tokens ni claves privadas.")
subtitulo("Repositorio")
p("https://github.com/einerp/AA2-Pipeline-SistemaRestaurante", small)


def numero_pagina(canvas, doc):
    canvas.saveState()
    canvas.setFont("Arial", 11)
    canvas.setFillColor(NEGRO)
    canvas.drawRightString(A4[0] - 2.54 * cm, A4[1] - 1.27 * cm, str(doc.page))
    canvas.restoreState()


doc = SimpleDocTemplate(
    str(SALIDA), pagesize=A4, rightMargin=2.54 * cm, leftMargin=2.54 * cm,
    topMargin=2.54 * cm, bottomMargin=2.54 * cm,
    title="AA2 — Pipeline CI/CD para Mesa Lista",
    author="Einer Plaza Prasca", subject="Gestión del Software — CI/CD",
)
doc.build(story, onFirstPage=numero_pagina, onLaterPages=numero_pagina)
print(SALIDA)
