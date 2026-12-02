GATE: OPEN 20 (rounds used up)

# Verificación de la entrega

Este informe corresponde a la entrega inicial. La adaptación azul y amarillo posterior se documenta en [BRANDING.md](BRANDING.md).

La aplicación compila y las 43 pruebas automatizadas pasan. La skill de diseño no otorgó aprobación final: conserva 20 hallazgos en la pantalla de acceso. No se crearon waivers ni se modificaron los verificadores.

## Resultados funcionales

| Comprobación               | Resultado                                             |
| -------------------------- | ----------------------------------------------------- |
| Pruebas automatizadas      | 43 correctas, 0 fallidas                              |
| TypeScript y build de Vite | Correctos                                             |
| Build con adaptador REST   | Correcto; sin servidor real conectado                 |
| Auditoría de dependencias  | 0 vulnerabilidades conocidas en la consulta realizada |
| HTTP del build             | 200 en raíz, ruta de inventario y capa de estilos     |
| Revisión de capturas       | Dashboard revisado a 1440, 1024, 820, 768 y 390 px    |

La prueba integrada entra desde la URL raíz sin sesión, inicia acceso, registra un equipo, reporta una falla, inicia y cierra mantenimiento, consulta reportes, activa una cuenta y comprueba el acceso limitado de un alumno. Se verificaron además unicidad, capacidad, persistencia, errores por campo, impresión de todos los registros filtrados y el mapeo de llamadas REST con fetch simulado.

## Revisión visual

En el recorrido automático del dashboard a 320 px no se detectó desbordamiento. Los controles de colisión, recorte de texto, contraste, nombres accesibles, etiquetas, objetivos táctiles y enlaces pasaron en la revisión de consistencia. Las capturas finales de los cinco tamaños se inspeccionaron visualmente. La vista móvil utiliza menú lateral desplegable y tablas convertidas en tarjetas.

Los controles de la skill están orientados a landing pages: exigen héroe comercial, una sección por pantalla, CTA de cierre, fotografías/efectos y contenedores de marketing. La solicitud de panel minimalista motivó conservar una estructura operativa, con sidebar, indicadores y formularios. Los hallazgos abiertos también incluyen la jerarquía de tamaños de los encabezados del acceso y el selector de rol de la demo, que el verificador contabiliza como un tercer estilo de botón. No se presentan estos controles como aprobados.

La herramienta independiente de layout terminó con un error interno al analizar la SPA (propiedad map indefinida). El gate sí completó sus tres rondas y dejó el resultado indicado al inicio. El copy-lint del dashboard produjo 0 FAIL y un WARN por indicadores numéricos: se conserva porque los conteos son datos de prueba solicitados, calculados desde el inventario, no cifras institucionales.

## Hallazgos abiertos del gate

Los identificadores y mensajes siguientes son el diagnóstico original de la herramienta; se conservan sin traducir para facilitar su reproducción. El contexto y las decisiones de diseño se explican arriba.

### 1. button-styles

- Ubicación: `(one screen)`
- Mensaje: 3 button styles on one screen: soft, fill #152133, outline #34445b ("CoordinaciÃ³n"); soft, fill #5ab9fc, outline #5ab9fc ("Iniciar sesiÃ³n"); soft, fill #203a54, outline #659dc9 ("Responsable"); the odd one out: "Responsable"
- Tamaños: 1440, 390

### 2. button-styles

- Ubicación: `(the page)`
- Mensaje: 3 button styles on the page: soft, fill #5ab9fc, outline #5ab9fc x1 ("Iniciar sesiÃ³n"); soft, fill #203a54, outline #659dc9 x1 ("Responsable"); soft, fill #152133, outline #34445b x3 ("CoordinaciÃ³n")
- Tamaños: 1440, 390

### 3. copy-headline

- Ubicación: `main#acceso > div.auth-form-wrap > h1 "Acceso al panel"`
- Mensaje: "Acceso al panel" does not name what is sold (gestion de laboratorios de computo, gestion, laboratorios, computo, from flags)
- Tamaños: 1440

### 4. copy-fact

- Ubicación: `main#acceso > div.auth-form-wrap > h1 "Acceso al panel"`
- Mensaje: the first screen holds no number, price, date, place, platform or genre
- Tamaños: 1440

### 5. copy-actions

- Ubicación: `div.auth-form-wrap > div.demo-access > div.demo-role-options > button:nth-of-type(2) "CoordinaciÃ³n"`
- Mensaje: 5 actions in the hero ("Iniciar sesiÃ³n", "Responsable", "CoordinaciÃ³n", "Docente", "Alumno"); at most 2
- Tamaños: 1440, 390

### 6. heading-scale

- Ubicación: `div.auth-page > aside.auth-aside > div.auth-intro > h2 "GestiÃ³n de laboratorios de cÃ³mputo."`
- Mensaje: an h2 at 43.2px, as large as the h1 (32px) or larger
- Tamaños: 1440

### 7. moment-none

- Ubicación: `(the page)`
- Mensaje: a software page (--type) deals no moment: every kind carries one, two on a long page (moments.md)
- Tamaños: 1440

### 8. hero-screen

- Ubicación: `main#acceso > div.auth-form-wrap "SGLC Â· ITPNBienvenido al SGLCAcceso al p"`
- Mensaje: the hero ends at 813px on a 900px screen, 87px above the fold: it ends at the fold, 1px either way (SR-1)
- Tamaños: 1440

### 9. hero-screen

- Ubicación: `main#acceso > footer.auth-footer "SGLC Â· ITPN VersiÃ³n de prueba Â· Datos fi"`
- Mensaje: 31px of the next section shows on the first screen (from 869px on a 900px screen): nothing below the hero shows at load (SR-1)
- Tamaños: 1440

### 10. section-height

- Ubicación: `main#acceso > footer.auth-footer "SGLC Â· ITPN VersiÃ³n de prueba Â· Datos fi"`
- Mensaje: the section is 36px tall (0 screens), 864px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)
- Tamaños: 1440

### 11. one-section

- Ubicación: `main#acceso > footer.auth-footer "SGLC Â· ITPN VersiÃ³n de prueba Â· Datos fi"`
- Mensaje: the screen at scroll 29px (the top of section 1) shows 36px of section 2 beside section 1: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)
- Tamaños: 1440

### 12. one-section

- Ubicación: `div.auth-form-wrap > form.form > div.form-actions > button.btn.btn-primary "Iniciar sesiÃ³n"`
- Mensaje: a band: a box 100% of the section wide on a ground of its own that holds only text: the section's own ground is the band (and 1 more like it: "Prueba la aplicaciÃ³nSele") (SR-4)
- Tamaños: 1440

### 13. container-edges

- Ubicación: `div#root "Saltar al formularioSGLCITPN Â· Laborator"`
- Mensaje: a <div> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)
- Tamaños: 1440

### 14. container-edges

- Ubicación: `main#acceso > div.auth-form-wrap "SGLC Â· ITPNBienvenido al SGLCAcceso al p"`
- Mensaje: the section needs exactly one in-flow child .wrap (it has 6 in-flow children, 0 .wrap) (SR-6)
- Tamaños: 1440

### 15. container-edges

- Ubicación: `main#acceso > footer.auth-footer "SGLC Â· ITPN VersiÃ³n de prueba Â· Datos fi"`
- Mensaje: the section needs exactly one in-flow child .wrap (it has 1 in-flow child, 0 .wrap) (SR-6)
- Tamaños: 1440

### 16. container-edges

- Ubicación: `main#acceso > footer.auth-footer > span "VersiÃ³n de prueba Â· Datos ficticios"`
- Mensaje: 1 text block starts on a left line at x 1211, 1211px from the container's left: text starts on the container's left, or on one split line (x 610, 732, 854) (SR-6)
- Tamaños: 1440

### 17. container-edges

- Ubicación: `main#acceso > div.auth-form-wrap > span.auth-step "Bienvenido al SGLC"`
- Mensaje: 5 text blocks start on a left line at x 880, 880px from the container's left: text starts on the container's left, or on one split line (x 610, 732, 854) (also "Acceso al panel", "Ingresa tus credenciales para co", "Correo o clave institucional *") (SR-6)
- Tamaños: 1440

### 18. container-edges

- Ubicación: `main#acceso > div.auth-form-wrap > h1 "Acceso al panel"`
- Mensaje: the h1 starts 880px right of the container's left: every h1 and h2 starts on it, 2px either way (SR-6)
- Tamaños: 1440

### 19. no-visual

- Ubicación: `main#acceso > div.auth-form-wrap "Acceso al panel"`
- Mensaje: no picture, effect or mock in this section; a feature section needs a visual
- Tamaños: 390

### 20. container

- Ubicación: `page`
- Mensaje: no .wrap
- Tamaños: 1440, 390

## Rendimiento del build

El verificador de rendimiento completó tres cargas por tamaño en 1440 y 390 px: **0 FAIL y 3 WARN**. La transferencia medida fue de aproximadamente 386 KiB y no hubo solicitudes rotas. El desplazamiento acumulado de layout fue 0,002 en escritorio y 0,000 en móvil. Son mediciones sintéticas locales con CPU; no representan rendimiento de campo en Vercel.

Se conservan los avisos por un escudo sin atributos HTML width/height (uno por cada tamaño) y por resolución superior a la necesaria en escritorio. Su tamaño visual queda fijado en CSS. No se alteró el escudo extraído del documento.

## Límites de la validación

La revisión visual documentada aquí corresponde a la fase inicial del frontend. Posteriormente se implementó Express y se conectó SQL Server local; sus pruebas HTTP y SQL reales se documentan en [server/VERIFICACION.md](../server/VERIFICACION.md). Las pruebas unitarias del adaptador frontend usan respuestas simuladas. No se envían correos ni se hizo un despliegue en Vercel; no se afirman pruebas de carga o disponibilidad institucional.

La tipografía está empaquetada localmente y el escudo proviene del documento. No hay fotografías, testimonios ni contactos inventados de la institución. Los registros operativos y las cuentas son ficticios.
