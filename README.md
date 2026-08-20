# Extract to MD

Extension de Chrome: pasa cualquier pagina a Markdown (texto + headings + listas +
tablas + imagenes), lista para pegarle a un agente. Sirve en cualquier sitio; esta
afinada con Notion como caso de prueba.

## Instalar

1. `chrome://extensions` -> activar **Modo de desarrollador**.
2. **Cargar descomprimida** -> elegir esta carpeta.
3. Fijar el icono en la barra (opcional).

## Usar

Clic en el icono (o `Ctrl+Shift+M` / `Cmd+Shift+M`, que abre el popup con el foco en
**Copiar**: atajo + Enter y ya lo tenes en el portapapeles). El popup extrae y muestra el
Markdown (editable):

- **Copiar** -> al portapapeles.
- **Descargar .md** -> un archivo, imagenes como URL.
- **Descargar .zip** -> `pagina.md` + `images/` con las imagenes bajadas y las rutas reescritas a relativas.

El desplegable elige **que** se extrae y se recuerda entre usos:

- **Auto**: el contenedor de contenido (`main`, `article`, `.notion-page-content`...), sin nav ni menus.
- **Pagina completa**: todo el `body`, incluidos header, footer y aside.
- **Seleccion**: solo lo que tengas seleccionado con el mouse (no barre ni despliega nada, es instantaneo).

La barra de estado muestra el contenedor usado (`main`, `article`, `main.notion-frame`,
`body`...), los caracteres de texto, las imagenes y cuantos bloques colapsados se desplegaron.

## Como extrae (extract.js)

1. **Despliega** `<details>` cerrados y acordeones (`[aria-expanded=false]` dentro de
   contenedores toggle/accordion/collapse). No toca menus ni botones sueltos.
2. **Recorre los contenedores con scroll propio** (hasta 2, 40 pantallas cada uno) y
   vuelve a la posicion original. Notion y compania no scrollean la ventana sino un div
   interno (`.notion-scroller`): sin esto las imagenes lazy y las filas de las tablas
   nunca se piden y la coleccion queda en "No results". Ademas resuelve `data-src` y
   `srcset` (`currentSrc`).
3. **Descarta ruido**: nodos con `display:none` / `visibility:hidden`, `aria-hidden`,
   scripts/estilos/iframes, controles de formulario, iconos <=32x32 y emojis. Ademas `nav`
   y los roles de navegacion/banner/complementary salvo en modo *pagina completa*, y
   `header`/`footer`/`aside`/`form` solo si hubo que caer al `body`.
4. **Elige contenedor**: el mas grande entre `main`, `article`, `[role=main]`,
   `.notion-page-content`, `#content`, `.markdown-body`; si ninguno tiene >200 chars, `body`.
5. **Normaliza para Markdown**: grids ARIA (`role=table/row/cell`: Airtable, AG-Grid) y
   vistas de tabla de Notion (`*table-view*` con divs `*-row*` / `*-cell*`) -> `<table>`
   real; listas hechas con divs (`bulleted_list`, `numbered_list`, `to_do`) -> `<ul>`/`<ol>`;
   dividers -> `<hr>`; URLs a absolutas. Los "empty state" ("No results") se descartan.

6. **Espera** a que el DOM deje de crecer (max 4s) antes de leerlo, para SPAs y tablas
   que cargan async.
7. **Aplana links** que envuelven divs (bookmarks tipo Figma/Notion): quedan en una linea,
   `[Etapas del proyecto · www.figma.com](url)`, en vez de partidos en varias.
8. **Divs que se pintan inline** (chips, mentions, codigo de Notion) -> `<span>`, si no
   Turndown los trata como bloque y parte la frase en tres.
9. **Listas anidadas**: convierte de adentro hacia afuera, para que los sub-bullets
   queden dentro del `<li>` padre y no como parrafos indentados.
10. **Celdas**: guarda el `innerText` de cada celda (el unico que distingue dos chips
    apilados, `Hash · Hyperlink`, de los fragmentos de una misma frase) y pone la fila de
    encabezado primero, porque Notion la renderiza al final (es sticky).

`md.js` (compartido por el popup y el check) hace el HTML -> Markdown con Turndown +
plugin GFM, descarta las lineas de cromo de la app (`Properties`, `2 more properties`,
`← Anterior`, `Siguiente →`, lineas que son solo un emoji: las clases de Notion estan
ofuscadas, asi que el filtro es por linea exacta y se amplia editando `CHROME` en md.js)
y despues limpia: no repite el H1 de la pagina si es igual al title, saca
zero-width spaces, lineas de solo espacios, `---` repetidos, saltos triples y los escapes
mas ruidosos (`001\_` -> `001_`, `2\.` -> `2.`, `\[c_Estado\]` -> `[c_Estado]`).

No usa Readability: en apps hechas con divs (Notion, Confluence, Jira) poda secciones
enteras. Medido en una pagina de Notion: Readability 2.163 chars de texto y 0 headings;
este extractor 3.745 chars, 11 headings, 8 bullets, la tabla de properties y las 2
capturas. El PDF de "Imprimir" daba 3.597 chars desordenados en 8 paginas con
cabeceras/pies intercalados.

## Check

    open test.html

o headless:

    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu \
      --virtual-time-budget=8000 --dump-dom "file://$PWD/test.html"

`test-modes.html` es el segundo check (5 casos): verifica que *pagina completa* incluya
nav y footer y que *seleccion* traiga solo lo seleccionado.

Corre el mismo pipeline (`extract.js` + Turndown) sobre una pagina de prueba con nav,
footer, contenido oculto, icono, tabla HTML, grid ARIA, listas en divs, lista anidada,
divider, toggle cerrado, un link hecho de divs y un contenedor con scroll interno cuyas
filas cargan al scrollearlo (como una base de datos de Notion), encabezado despues de los
datos, chips apilados, bullets dentro de una celda y un div inline en medio de una frase.
33 checks, imprime PASS/FAIL y el
Markdown resultante. Usa `md.js`, o sea verifica exactamente lo que produce el popup.

## Estructura

    manifest.json   MV3
    extract.js      inyectado: despliega, carga lazy, limpia, normaliza -> {title, url, html, mode}
    md.js           HTML -> Markdown (Turndown + GFM) + filtro de cromo + limpieza final
    icons/          icono de la extension (16/32/48/128)
    popup.js        UI: copiar / .md / .zip (JSZip)
    lib/            turndown.js, turndown-plugin-gfm.js, jszip.min.js
    test.html       check del pipeline (+ img/logo.png, icon.png de fixture)
    test-modes.html check de los modos pagina completa / seleccion

## Notion

Si la pagina es tuya en Notion, `... -> Export -> Markdown & CSV` sigue siendo mejor
(exporta desde la fuente, no desde el DOM). La extension es para todo lo demas: Jira,
Confluence, docs de proveedores, blogs, cualquier pagina sin export.

## Licencia

MIT — ver [LICENSE](LICENSE).

Librerias incluidas en `lib/`, todas MIT y con su copyright original:

- [Turndown](https://github.com/mixmark-io/turndown) 7.2.0 — (c) Dom Christie
- [turndown-plugin-gfm](https://github.com/mixmark-io/turndown-plugin-gfm) 1.0.2 — (c) Dom Christie
- [JSZip](https://github.com/Stuk/jszip) 3.10.1 — (c) Stuart Knightley
