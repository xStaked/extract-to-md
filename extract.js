// Se inyecta en la pestaña. El valor de la expresion final (una promesa) es lo
// que recibe el popup en injectionResults[0].result. Tambien queda en
// window.__x2md para poder testear el pipeline desde test.html.
window.__x2md = (async () => {
  const MODE = window.__x2mdMode || 'auto'; // auto | full | selection
  const DROP = 'data-x2md-drop';
  const TEXT = 'data-x2md-text';
  const INLINE = 'data-x2md-inline';
  const MIN_CHARS = 200;
  const ICON_PX = 32;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // Cromo de la app: sidebar, breadcrumb, menus. En Notion los items de la sidebar
  // tambien traen aria-expanded y viven dentro de un <a>: un click ahi navega a otra
  // pagina y el extractor termina leyendo la que no es. Aca no se toca ni se scrollea.
  const CHROME = `a[href], nav, [role="navigation"], [role="menu"], [role="menubar"], [role="tablist"],
    [class*="sidebar" i], [class*="side-bar" i], [class*="topbar" i], [class*="navbar" i],
    [class*="breadcrumb" i], [class*="menu" i]`;

  // --- 1. abrir contenido colapsado (solo acordeones/toggles, no menus) -------
  const expand = () => {
    let n = 0;
    document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; n++; });
    const inToggle = '[class*="toggle" i], [class*="accordion" i], [class*="collaps" i], [class*="expand" i]';
    for (const el of document.querySelectorAll('[aria-expanded="false"]')) {
      if (n > 60) break;
      if (el.closest(inToggle) && !el.closest(CHROME)) { try { el.click(); n++; } catch (e) {} }
    }
    return n;
  };

  // --- 2. recorrer los contenedores con scroll propio -------------------------
  // Notion, Confluence y compania no scrollean la ventana sino un div interno
  // (.notion-scroller): sin esto las imagenes lazy y las filas de las tablas
  // nunca se piden y queda el "No results".
  const scrollers = () => [document.scrollingElement, ...document.querySelectorAll('div, main, section')]
    .filter((el) => el && el.scrollHeight > el.clientHeight + 200 && el.clientHeight >= 100 &&
                    /auto|scroll|overlay/.test(getComputedStyle(el).overflowY) && !el.closest(CHROME))
    .sort((a, b) => b.scrollHeight - a.scrollHeight)
    .slice(0, 2);

  const sweep = async () => {
    for (const el of scrollers()) {
      const from = el.scrollTop;
      const step = Math.max(el.clientHeight - 100, 200);
      const end = Math.min(el.scrollHeight, from + step * 40); // techo: 40 pantallas por contenedor
      for (let y = 0; y < end; y += step) {
        el.scrollTop = y;
        el.dispatchEvent(new Event('scroll')); // hay sitios que escuchan scroll, no IntersectionObserver
        await sleep(80);
      }
      el.scrollTop = from;
      await sleep(150);
    }
    document.querySelectorAll('img[data-src]:not([src]), img[data-original]:not([src])').forEach((img) => {
      img.src = img.dataset.src || img.dataset.original;
    });
    await sleep(250);
  };

  // --- 2b. esperar a que el DOM deje de crecer (SPAs, tablas async) -----------
  const settle = async (max = 4000) => {
    let prev = -1, waited = 0;
    while (waited < max) {
      const size = document.getElementsByTagName('*').length;
      if (size === prev) break;
      prev = size;
      await sleep(400);
      waited += 400;
    }
    return waited;
  };

  // --- 3. marcar en el DOM vivo lo invisible y los iconos ---------------------
  const markJunk = () => {
    for (const el of document.body.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') el.setAttribute(DROP, '');
      else if (el.tagName === 'DIV' && cs.display.startsWith('inline')) el.setAttribute(INLINE, '');
    }
    for (const img of document.images) {
      const box = img.getBoundingClientRect();
      const tiny = box.width > 0 && box.width <= ICON_PX && box.height <= ICON_PX;
      if (tiny || /custom_emoji|\/emoji|sprite|spacer|1x1\./i.test(img.currentSrc || img.src)) {
        img.setAttribute(DROP, '');
      } else if (img.currentSrc) {
        img.setAttribute('src', img.currentSrc); // la variante que realmente cargo
      }
    }
    // celdas de grid: innerText solo existe con layout, y es el unico que separa
    // los valores apilados ("Hash" + "Hyperlink") de los fragmentos de una misma frase
    const cells = document.querySelectorAll('[role="cell"], [role="gridcell"], [role="columnheader"], [role="rowheader"], [class*="-cell"]');
    for (const c of [...cells].slice(0, 3000)) {
      const text = c.innerText.trim()
        .replace(/^[ \t]*[•‣▪◦∙·‧–-]\s*/gm, '') // el bullet (indentado) de la celda: el separador lo ponemos nosotros
        .replace(/\s*\n+\s*/g, ' · ')
        .replace(/\s+/g, ' ');
      if (text) c.setAttribute(TEXT, text);
    }
    // links que envuelven divs: guardamos su texto de una linea para no romper el md
    for (const a of document.links) {
      if (a.children.length && !a.querySelector(`img:not([${DROP}]), table`)) {
        // juntamos los textos hoja: los links de "bookmark" apilan divs/spans
        const leaves = [...a.querySelectorAll('*')].filter((el) => !el.children.length)
          .map((el) => el.textContent.trim()).filter(Boolean);
        const text = (leaves.length ? [...new Set(leaves)].join(' · ') : a.innerText)
          .trim().replace(/\s*\n+\s*/g, ' · ');
        if (text) a.setAttribute(TEXT, text);
      }
    }
  };

  // --- 4. elegir el contenedor de contenido ----------------------------------
  const CANDIDATES = 'main, article, [role="main"], .notion-page-content, #content, .markdown-body';
  const pickRoot = () => {
    const best = [...document.querySelectorAll(CANDIDATES)]
      .filter((el) => !el.hasAttribute(DROP))
      .sort((a, b) => b.innerText.length - a.innerText.length)[0];
    return best && best.innerText.trim().length >= MIN_CHARS
      ? { root: best, mode: best.tagName.toLowerCase() + (best.className ? '.' + String(best.className).split(/\s+/)[0] : '') }
      : { root: document.body, mode: 'body' };
  };

  // --- 5. limpiar y normalizar el clon --------------------------------------
  const NOISE = `script, style, noscript, iframe, template, svg, canvas, button, select, input,
    textarea, [role="dialog"], [role="tooltip"], [role="menu"], [aria-hidden="true"], [hidden],
    [${DROP}], [class*="notion-topbar"], [class*="notion-overlay"], [class*="collection-filter"],
    [class*="collection-sort"], [class*="view-tab"], [class*="cursor-listener"],
    [class*="table_of_contents"], [class*="empty-state"]`;
  const NOISE_NAV = `nav, [role="navigation"], [role="banner"], [role="contentinfo"],
    [role="complementary"]`; // salvo en modo "pagina completa"
  const NOISE_BODY = 'header, footer, aside, form'; // solo si no hubo main/article

  const clean = (root, isBody) => {
    const clone = root.cloneNode(true);
    clone.querySelectorAll(NOISE).forEach((n) => n.remove());
    if (MODE !== 'full') clone.querySelectorAll(NOISE_NAV).forEach((n) => n.remove());
    if (isBody) clone.querySelectorAll(NOISE_BODY).forEach((n) => n.remove());

    clone.querySelectorAll(`div[${INLINE}]`).forEach((d) => {
      const span = document.createElement('span');
      span.append(...d.childNodes);
      d.replaceWith(span);
    });

    // grids hechos con divs -> <table> real (ARIA: Airtable, AG-Grid; y vistas de Notion)
    const toTable = (src, rowSel, cellSel) => {
      const all = [...src.querySelectorAll(rowSel)].filter((r) => !r.querySelector(rowSel));
      if (!all.length) return;
      // Notion renderiza la fila de encabezado despues de los datos (es sticky)
      const isHead = (r) => /header/i.test(r.className) || !!r.querySelector('[role="columnheader"]');
      const heads = all.filter(isHead);
      const rows = heads.length ? [...heads, ...all.filter((r) => !isHead(r))] : all;
      const table = document.createElement('table');
      rows.forEach((r, i) => {
        const tr = document.createElement('tr');
        r.querySelectorAll(cellSel).forEach((c) => {
          const head = heads.length ? isHead(r) : i === 0;
          const cell = document.createElement(head ? 'th' : 'td');
          cell.textContent = c.getAttribute(TEXT) || c.textContent.trim().replace(/\s+/g, ' ');
          tr.appendChild(cell);
        });
        if (tr.children.length) table.appendChild(tr);
      });
      if (table.children.length) src.replaceWith(table); else src.remove();
    };

    clone.querySelectorAll('[role="table"], [role="grid"], [role="treegrid"]').forEach((src) => {
      if (!src.closest('table')) toTable(src, '[role="row"]', '[role="cell"], [role="gridcell"], [role="columnheader"], [role="rowheader"]');
    });
    // vistas de tabla de Notion: divs con clases *-row / *-cell, sin roles ARIA
    clone.querySelectorAll('[class*="table-view"]').forEach((src) => {
      if (!src.closest('table') && !src.className.includes('-row') && !src.className.includes('-cell')) {
        toTable(src, '[class*="-row"]', '[class*="-cell"]');
      }
    });

    // listas hechas con divs (Notion & co) -> <ul>/<ol> reales
    [...clone.querySelectorAll('[class*="bulleted_list"], [class*="numbered_list"], [class*="to_do"]')]
      .reverse() // los hijos primero: asi el padre se lleva el <ul> anidado adentro del <li>
      .forEach((el) => {
        const li = document.createElement('li');
        li.append(...el.childNodes);
        const numbered = /numbered/.test(el.className);
        const list = document.createElement(numbered ? 'ol' : 'ul');
        list.dataset.x2md = '1'; // solo juntamos entre si las listas que creamos aca
        // Notion guarda el numero que muestra en una custom property: es la unica
        // fuente de verdad de si la secuencia sigue (3, 4, 5) o reinicia en 1.
        if (numbered) {
          const marker = li.querySelector('[style*="--pseudoBefore--content"]');
          const n = marker && marker.style.getPropertyValue('--pseudoBefore--content').match(/\d+/);
          if (n) list.setAttribute('start', n[0]);
        }
        list.appendChild(li);
        el.replaceWith(list);
      });
    // juntar listas hermanas para que no salga un bullet por lista
    clone.querySelectorAll('ul[data-x2md], ol[data-x2md]').forEach((list) => {
      let sib = list.nextElementSibling;
      while (sib && sib.tagName === list.tagName && sib.dataset.x2md) {
        const after = sib.nextElementSibling;
        list.append(...sib.children);
        sib.remove();
        sib = after;
      }
    });

    clone.querySelectorAll(`a[${TEXT}]`).forEach((a) => {
      a.textContent = a.getAttribute(TEXT);
      a.removeAttribute(TEXT);
    });

    clone.querySelectorAll('[class*="divider"]').forEach((el) => {
      if (!el.textContent.trim()) el.replaceWith(document.createElement('hr'));
    });

    // URLs absolutas: el .md se lee fuera de la pagina
    clone.querySelectorAll('img[src]').forEach((el) => el.setAttribute('src', el.src));
    clone.querySelectorAll('a[href]').forEach((el) => el.setAttribute('href', el.href));

    return clone.innerHTML;
  };

  // la seleccion del usuario, si hay: se clona tal cual, sin heuristicas
  const pickSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const box = document.createElement('div');
    for (let i = 0; i < sel.rangeCount; i++) box.appendChild(sel.getRangeAt(i).cloneContents());
    return box.textContent.trim() ? box : null;
  };

  // --- pipeline --------------------------------------------------------------
  let expanded = 0;
  if (MODE !== 'selection') { // la seleccion ya esta visible: no hace falta barrer
    expanded = expand();
    await sweep();
    await settle();
  }
  try {
    markJunk();
    let root = MODE === 'selection' ? pickSelection() : null;
    let mode = root ? 'selección' : null;
    if (!root && MODE === 'full') { root = document.body; mode = 'página completa'; }
    if (!root) ({ root, mode } = pickRoot());
    return { title: document.title || location.hostname, url: location.href, mode, expanded, html: clean(root, mode === 'body') };
  } finally {
    document.querySelectorAll(`[${DROP}], [${TEXT}], [${INLINE}]`).forEach((el) => {
      el.removeAttribute(DROP);
      el.removeAttribute(TEXT);
      el.removeAttribute(INLINE);
    });
  }
})();
