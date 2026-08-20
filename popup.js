const $ = (id) => document.getElementById(id);
const out = $('out');
const status = $('status');
const scope = $('scope');
const chips = $('chips');
const buttons = [$('copy'), $('md'), $('zip'), scope];

let slug = 'pagina';

const setBusy = (busy, msg, error) => {
  buttons.forEach((b) => (b.disabled = busy));
  if (msg !== undefined) status.textContent = msg;
  status.classList.toggle('error', !!error);
};

// Marca el boton un momento: la accion se llama igual que su resultado.
const flash = (button, label) => {
  const original = button.textContent;
  button.textContent = label;
  button.classList.add('done');
  setTimeout(() => { button.textContent = original; button.classList.remove('done'); }, 1400);
};

// Recuento de estructura: es como se ve de un vistazo si la extraccion trajo
// las tablas y los titulos, que es donde fallan las paginas tipo Notion.
const countStructure = (md) => {
  const n = (re) => (md.match(re) || []).length;
  return [
    [n(/^#{1,6} /gm), 'títulos'],
    [n(/^\s*[-*] /gm), 'viñetas'],
    [n(/^\| --- \|/gm), 'tablas'],
    [n(/!\[/g), 'imágenes'],
  ];
};

const showChips = (md) => {
  chips.innerHTML = '';
  for (const [count, label] of countStructure(md)) {
    const li = document.createElement('li');
    li.textContent = `${count} ${label}`;
    li.className = count ? '' : 'zero';
    chips.appendChild(li);
  }
  chips.hidden = false;
};

const slugify = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
   .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'pagina';

async function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  try {
    await chrome.downloads.download({ url, filename, saveAs: false });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
}

// ![alt](url) o ![alt](<url con espacios>), con title opcional
const IMG_RE = /!\[[^\]]*\]\(\s*<?([^)>\s]+)>?(?:\s+"[^"]*")?\s*\)/g;

async function buildZip(md) {
  const urls = [...new Set([...md.matchAll(IMG_RE)].map((m) => m[1]))];
  const zip = new JSZip();
  const folder = zip.folder('images');
  let n = 0, failed = 0;

  for (const url of urls) {
    setBusy(true, `Bajando imagen ${n + 1}/${urls.length}…`);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const blob = await res.blob();
      const ext = (url.split('?')[0].match(/\.(png|jpe?g|gif|webp|svg|avif|bmp)$/i)?.[1]
                   || (blob.type.split('/')[1] || 'png').split('+')[0]).toLowerCase();
      const name = `img-${String(++n).padStart(3, '0')}.${ext}`;
      folder.file(name, blob);
      md = md.split(url).join(`images/${name}`);
    } catch (e) {
      failed++;
      console.warn('imagen no descargada:', url, e);
    }
  }

  zip.file(`${slug}.md`, md);
  setBusy(true, 'Comprimiendo…');
  await download(await zip.generateAsync({ type: 'blob' }), `${slug}.zip`);
  return { ok: n, failed };
}

async function extract() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const target = { tabId: tab.id };
  await chrome.scripting.executeScript({ target, func: (m) => { window.__x2mdMode = m; }, args: [scope.value] });
  const [injected] = await chrome.scripting.executeScript({ target, files: ['extract.js'] });
  const page = injected?.result;
  if (!page?.html) throw new Error('Chrome no deja leer esta página; probá en una pestaña normal');

  slug = slugify(page.title);
  $('filename').textContent = `${slug}.md`;
  const md = toMarkdown(page);

  out.value = md;
  const chars = md.replace(/!\[[^\]]*\]\([^)]*\)/g, '').length;
  setBusy(false, `${page.mode} · ${chars.toLocaleString('es')} caracteres${page.expanded ? ` · ${page.expanded} bloques desplegados` : ''}`);
  showChips(md);
}

$('copy').onclick = async (e) => {
  await navigator.clipboard.writeText(out.value);
  flash(e.target, 'Copiado');
};

$('md').onclick = async (e) => {
  setBusy(true, 'Guardando el archivo…');
  await download(new Blob([out.value], { type: 'text/markdown' }), `${slug}.md`);
  setBusy(false, `Guardado ${slug}.md`);
  flash(e.target, 'Guardado');
};

$('zip').onclick = async (e) => {
  const button = e.target;
  try {
    const { ok, failed } = await buildZip(out.value);
    setBusy(false, `Guardado ${slug}.zip · ${ok} imágenes${failed ? ` · ${failed} no se pudieron bajar` : ''}`);
    flash(button, 'Guardado');
  } catch (err) {
    setBusy(false, `No se pudo armar el zip: ${err.message}`, true);
  }
};

const run = () => {
  out.value = '';
  $('filename').textContent = '';
  chips.hidden = true;
  setBusy(true, scope.value === 'selection' ? 'Leyendo la selección…' : 'Recorriendo la página…');
  extract()
    .then(() => $('copy').focus()) // con Ctrl+Shift+M + Enter copias sin tocar el mouse
    .catch((e) => setBusy(false, `No se pudo extraer: ${e.message}`, true));
};

scope.value = localStorage.scope || 'auto';
scope.onchange = () => { localStorage.scope = scope.value; run(); };
run();
