// HTML extraido -> Markdown final. Compartido por popup.js y test.html.
window.toMarkdown = (page) => {
  const td = new TurndownService({
    headingStyle: 'atx', hr: '---', bulletListMarker: '-', codeBlockStyle: 'fenced', emDelimiter: '_',
  });
  td.use(turndownPluginGfm.gfm);
  td.remove(['script', 'style', 'noscript']);

  const tidy = (s) => s
    .replace(/​|­/g, '')       // zero-width / soft hyphen
    .replace(/[ \t]+$/gm, '')            // espacios al final de linea
    .replace(/\\([_[\]])/g, '$1')        // escapes ruidosos para leer: \\_ \\[ \\]
    .replace(/(\d)\\\./g, '$1.')
    .replace(/ · [•‣▪◦∙‧] ?/g, ' · ')    // red: bullet de celda que ya trae separador
    .replace(/ +([.,;:!?])/g, '$1')      // el span inline deja " ." suelto
    .replace(/^---$(\s*^---$)+/gm, '---')  // hr repetidos
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Cromo de la app (Notion y compania): no es contenido. Las clases de Notion estan
  // ofuscadas, asi que se filtra por linea exacta. Ampliar esta lista si aparece mas.
  const CHROME = /^(?:Properties|\d+ more (?:property|properties)|Embed anything.*|[←→] ?.{1,20}|.{1,20} ?[←→])$/;
  const ONLY_SYMBOLS = /^[^\x00-\x7F]{1,4}$/; // linea que es solo emoji/simbolo (ℹ️), nunca sintaxis markdown
  const dropChrome = (s) => s.split('\n')
    .filter((line) => !CHROME.test(line.trim()) && !ONLY_SYMBOLS.test(line.trim()))
    .join('\n');

  const norm = (s) => s.replace(/[\\*_`#]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

  let body = tidy(dropChrome(td.turndown(new DOMParser().parseFromString(page.html, 'text/html').body)));

  // la pagina ya trae su propio H1: no lo repetimos
  const first = body.match(/^#{1,6} (.+)$/m);
  if (first && norm(first[1]) === norm(page.title)) body = body.replace(first[0], '').trimStart();

  return `# ${page.title}\n\nFuente: ${page.url}\n\n---\n\n${body}\n`;
};
