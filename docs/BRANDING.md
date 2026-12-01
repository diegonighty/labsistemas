GATE: OPEN 16 (rounds used up)

# Adaptación visual al ITPN

La actualización conserva la composición, la tipografía y las operaciones del panel. La paleta interpreta los colores del escudo proporcionado, con azul marino y un amarillo cálido de menor intensidad para los controles.

## Aplicación del color

| Elemento | Tratamiento |
| --- | --- |
| Fondo general | Azul casi negro `#0a1020` |
| Tarjetas | Azul marino `#121c30` |
| Acceso | Plano azul institucional profundo `#10264d` |
| Acciones principales y foco | Amarillo cálido `#e6c84f` |
| Navegación seleccionada | Fondo azul, texto claro y marcador amarillo |
| Identidad | Escudo original en cabecera, acceso, versión móvil y favicon |

Los estados operativos mantienen sus colores: verde para disponibilidad, ámbar para seguimiento y rojo para fallas. Los enlaces conservan un azul claro legible. El escudo se utiliza sin alterar su imagen original.

## Contraste y comprobaciones

| Combinación | Contraste calculado |
| --- | --- |
| Texto del botón principal sobre amarillo | 11,50:1 |
| Texto de navegación seleccionada sobre azul | 9,47:1 |
| Enlaces sobre tarjetas | 10,17:1 |
| Texto secundario sobre tarjetas | 7,19:1 |

El build de producción y las 43 pruebas automatizadas pasan. Se inspeccionaron capturas reales del panel de escritorio, la pantalla de acceso y el panel móvil a 390 px. El cambio no modifica el modelo de datos, los permisos ni el contrato REST.

La revisión de diseño conserva las limitaciones de los controles de landing pages para un dashboard operativo, descritas en ALCANCE_Y_TRAZABILIDAD.md. El gate cerró sus tres rondas con 16 hallazgos abiertos sobre estructura de landing, composición de formularios y jerarquía visual; no se presenta como aprobado. No se añadieron waivers. Se conserva la estructura del panel aceptada por el usuario.

## Diagnóstico del verificador

Se conserva el diagnóstico original de la herramienta para su reproducción.

### 1. copy-headline

- Ubicación: `main#acceso > div.auth-form-wrap > h1 "Crea tu cuenta institucional"`
- Mensaje original: "Crea tu cuenta institucional" does not name what is sold (gestion de laboratorios de computo, gestion, laboratorios, computo, from flags)

### 2. heading-scale

- Ubicación: `div.auth-page > aside.auth-aside > div.auth-intro > h2 "GestiÃ³n de laboratorios de cÃ³mputo."`
- Mensaje original: an h2 at 43.2px, as large as the h1 (32px) or larger

### 3. moment-none

- Ubicación: `(the page)`
- Mensaje original: a software page (--type) deals no moment: every kind carries one, two on a long page (moments.md)

### 4. hero-screen

- Ubicación: `main#acceso > div.auth-form-wrap "SGLC Â· ITPNRegistro de usuarioCrea tu cu"`
- Mensaje original: the hero ends at 920px on a 900px screen, 20px below the fold: it ends at the fold, 1px either way (SR-1)

### 5. section-height

- Ubicación: `main#acceso > footer.auth-footer "SGLC Â· ITPN VersiÃ³n de prueba Â· Datos fi"`
- Mensaje original: the section is 36px tall (0 screens), 864px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)

### 6. one-section

- Ubicación: `main#acceso > footer.auth-footer "SGLC Â· ITPN VersiÃ³n de prueba Â· Datos fi"`
- Mensaje original: the screen at scroll 136px (the top of section 2) shows 36px of section 2 beside section 1: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

### 7. one-section

- Ubicación: `div.auth-form-wrap > form.form > div.form-actions > button.btn.btn-primary "Solicitar cuenta"`
- Mensaje original: a band: a box 100% of the section wide on a ground of its own that holds only text: the section's own ground is the band (SR-4)

### 8. container-edges

- Ubicación: `div#root "Saltar al formularioSGLCITPN Â· Laborator"`
- Mensaje original: a <div> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)

### 9. container-edges

- Ubicación: `main#acceso > div.auth-form-wrap "SGLC Â· ITPNRegistro de usuarioCrea tu cu"`
- Mensaje original: the section needs exactly one in-flow child .wrap (it has 5 in-flow children, 0 .wrap) (SR-6)

### 10. container-edges

- Ubicación: `main#acceso > footer.auth-footer "SGLC Â· ITPN VersiÃ³n de prueba Â· Datos fi"`
- Mensaje original: the section needs exactly one in-flow child .wrap (it has 1 in-flow child, 0 .wrap) (SR-6)

### 11. container-edges

- Ubicación: `main#acceso > footer.auth-footer > span "VersiÃ³n de prueba Â· Datos ficticios"`
- Mensaje original: 1 text block starts on a left line at x 1211, 1211px from the container's left: text starts on the container's left, or on one split line (x 610, 732, 854) (SR-6)

### 12. container-edges

- Ubicación: `main#acceso > div.auth-form-wrap > span.auth-step "Registro de usuario"`
- Mensaje original: 10 text blocks start on a left line at x 880, 880px from the container's left: text starts on the container's left, or on one split line (x 610, 732, 854) (also "Crea tu cuenta institucional", "El responsable revisarÃ¡ tu solic", "Nombre completo *") (SR-6)

### 13. container-edges

- Ubicación: `main#acceso > div.auth-form-wrap > h1 "Crea tu cuenta institucional"`
- Mensaje original: the h1 starts 880px right of the container's left: every h1 and h2 starts on it, 2px either way (SR-6)

### 14. no-visual

- Ubicación: `main#acceso > div.auth-form-wrap "Crea tu cuenta institucional"`
- Mensaje original: no picture, effect or mock in this section; a feature section needs a visual

### 15. fold-action

- Ubicación: `div.auth-form-wrap > form.form > div.form-actions > button.btn.btn-primary`
- Mensaje original: the hero's main button "Solicitar cuenta" starts 109px below the first screen (844px tall): it is not seen on load

### 16. container

- Ubicación: `page`
- Mensaje original: no .wrap

