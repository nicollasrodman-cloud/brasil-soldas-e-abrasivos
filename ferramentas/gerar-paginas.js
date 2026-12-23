// Builds one page per product, the product list, the 404 page and the sitemap out of app.js and index.html.
// Vercel runs it on every publish (vercel.json), so the pages always match the catalog.
// By hand: node ferramentas/gerar-paginas.js [output folder]
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.resolve(process.argv[2] || root);
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const exists = file => fs.existsSync(path.join(root, file));
function write(file, text) {
  const target = path.join(out, file);
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.writeFileSync(target, text);
}
function cut(text, start, end) {
  const from = text.indexOf(start), to = text.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`Não achei o trecho entre "${start}" e "${end}"`);
  return text.slice(from + start.length, to);
}
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Codes such as "GBH 2-24 D" and "127/220 V" never split at the hyphen or slash.
const whole = text => esc(text).replace(/\S+[-–\/]\S+/g, '<span class="whole">$&</span>');
const slug = text => normalize(text).replace(/ /g, '-');
// Words of a text, with "¼" read as 1 and 4.
const wordsOf = text => tokens(text.replace(/[¼-¾⅐-⅞]/g, fraction => ' ' + fraction.normalize('NFKD')));

const {products, normalize, tokens, relatedProducts, siteUrl, productPath, productUrl, askLink, productLinkCard} = new Function(
  `${cut(read('app.js'), '', '// === PAGE CODE BELOW')}
  return {products, normalize, tokens, relatedProducts, siteUrl, productPath, productUrl, askLink, productLinkCard};`)();

// Header, footer, cart and versions come from the home page, so a change there reaches every page.
const home = read('index.html');
const top = cut(home, '<body>', '<main>').replaceAll('href="#"', 'href="/"').replaceAll('href="#catalogo"', 'href="/#catalogo"');
const bottom = cut(home, '</main>', '</body>').replaceAll('href="#"', 'href="/"');
const stylesheet = home.match(/<link rel="stylesheet"[^>]*>/)[0];
// The label comes after the photo inside each category button.
const categories = [...home.matchAll(/data-category="([^"]+)">(?:<span class="filter-photo.*?<\/span>)?([^<]+)</g)].map(([, key, label]) => ({key, label})).filter(c => c.key !== 'Todos');
if (!categories.length) throw new Error('Nenhuma categoria encontrada no index.html');
const categoryLabel = p => categories.find(c => c.key === p.category)?.label || p.category;

function page({address, title, description, image = 'assets/compartilhar.jpg', imageAlt = 'Brasil Soldas e Abrasivos', heading = title, body = '', main, robots = 'index,follow,max-image-preview:large', trail, footer = bottom}) {
  const url = siteUrl + address;
  const structured = trail && {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: trail.map(([name, item], index) => ({'@type': 'ListItem', position: index + 1, name, item: siteUrl + item})),
  };
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<base href="/">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#f5cb19"><meta name="robots" content="${robots}">
${address === null ? '' : `<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Brasil Soldas e Abrasivos">
<meta property="og:title" content="${esc(heading)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${siteUrl + image}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt)}">
<meta name="twitter:card" content="summary_large_image">
`}${stylesheet}${structured ? `\n<script type="application/ld+json">${JSON.stringify(structured).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body${body}>${top.replaceAll('href="#contato"', `href="${address || '/'}#contato"`)}${main}
${footer.trim()}
</body></html>
`;
}

// Text under the Google result: whole sentences while they fit, plus what the product is for when there is room.
function summary(text, use, ending, limit = 158) {
  const room = limit - ending.length - 1;
  let result = '';
  for (const sentence of text.split(/(?<=\.)\s+/)) {
    if ((result + ' ' + sentence).trim().length > room) break;
    result = (result + ' ' + sentence).trim();
  }
  if (!result) result = text.slice(0, room).replace(/\s+\S*$/, '').replace(/(\s+(de|com|em|e|para|sobre|\d+))+$/, '').replace(/[,;:]$/, '') + '…';
  else if (result.length < 70 && `${result} ${use}.`.length <= room) result += ` ${use}.`;
  return `${result} ${ending}`;
}

function productPage(p) {
  const several = p.variants.length > 1, first = p.variants[0];
  const [name, ...rest] = p.name.split(' – ');
  // The highlight is for a real measure, not for "medida a confirmar" nor for words already in the name.
  const named = wordsOf(`modelo ${name}`);
  const measure = [first.label, p.measure].find(text => !/confirm|consult/i.test(text) && !wordsOf(text).every(word => named.includes(word))) || '';
  // "Eletrodo OK 48.04 – 2,50 mm · 17 kg": the measure stands out on its own line instead of appearing twice.
  const suffix = wordsOf(rest.join(' ')), said = wordsOf(measure);
  const repeated = !several && suffix.length > 0 && suffix.every(word => said.includes(word) || ['l', 't', 'mm', 'kg'].includes(word));
  const facts = [['Marca', p.brand], ['Uso', p.application]];
  // The range of sizes, unless the details below already say it.
  const detailed = wordsOf(p.specs.join(' '));
  if (several && !wordsOf(p.measure).every(word => detailed.includes(word))) facts.push([p.measureLabel || 'Medida', p.measure]);
  const notes = [];
  for (const spec of p.specs) {
    const [, label, value] = spec.match(/^([^:]+): (.+)$/) || [];
    if (!label) notes.push(spec);
    else if (!facts.some(([, known]) => known === value)) facts.push([label, value]);
  }
  const firstSpecs = (first.specs || []).slice(0, 2);
  const label = p.variantLabel || 'Medida';
  const choice = several ? `
<label class="product-choice${p.variants.some(v => v.label.length > 20) ? ' long' : ''}">${esc(label)}<select data-variant="${p.id}" autocomplete="off">${p.variants.map(v => `<option value="${esc(v.id)}">${esc(v.label)}</option>`).join('')}</select></label>
<ul class="product-choice-specs" data-product-specs${firstSpecs.length ? '' : ' hidden'}>${firstSpecs.map(spec => `<li>${esc(spec)}</li>`).join('')}</ul>` : '';
  const related = relatedProducts(p);
  const category = categoryLabel(p), group = `produtos/#${slug(category)}`;
  const photo = `assets/links/${p.image}.jpg`;
  return page({
    address: productPath(p),
    title: `${p.name} em São Luís – MA | Brasil Soldas`,
    heading: p.name,
    description: summary(tokens(p.description).includes(tokens(p.name)[0]) ? p.description : `${p.name}. ${p.description}`, p.application, 'Peça o orçamento pelo WhatsApp. Loja em São Luís – MA.'),
    // Without its own picture (ferramentas/fotos-do-link.py) the shared link shows the store's.
    ...(exists(photo) ? {image: photo, imageAlt: p.name} : {}),
    trail: [['Início', ''], ['Produtos', 'produtos/'], [p.name, productPath(p)]],
    body: ` data-product="${p.id}"`,
    footer: bottom.replace(/(<a class="whatsapp-fixed" href=")[^"]*"/, (_, start) => `${start}${esc(askLink(p))}" data-ask`),
    main: `<main class="product-page container">
<div class="crumbs" role="navigation" aria-label="Você está em"><a href="/">Início</a><a href="produtos/">Produtos</a><a href="${group}">${esc(category)}</a></div>
<div class="product-sheet">
<div class="product-photo clean"><img src="assets/${first.image || p.image}.webp" alt="${esc(p.name)}" width="1100" height="1100" fetchpriority="high" decoding="async"></div>
<div class="product-info">
<h1>${whole(repeated ? name : p.name)}${several || !measure ? '' : ` <span class="product-measure">${whole(measure)}</span>`}</h1>${choice}
<div class="product-actions"><a class="btn yellow" href="${esc(askLink(p))}" target="_blank" rel="noopener" data-ask>Pedir orçamento no WhatsApp</a><button class="btn outline" data-add="${p.id}">Adicionar ao orçamento</button></div>
<p class="price-note">Preço e disponibilidade sob consulta.</p>
<h2>Sobre o produto</h2>
<p>${esc(p.description)}</p>
<dl class="product-table">${facts.map(([term, value]) => `<div><dt>${esc(term)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>${notes.length ? `
<ul class="product-notes">${notes.map(note => `<li>${esc(note)}</li>`).join('')}</ul>` : ''}
<button class="detail-share" data-copy-product="${p.id}">Copiar link do produto</button>
</div>
</div>${related.length ? `
<section class="product-more"><h2>Produtos parecidos</h2><div class="related-grid">${related.map(productLinkCard).join('')}</div></section>` : ''}
</main>`,
  });
}

function listPage() {
  const groups = categories.map(({key, label}) => ({label, items: products.filter(p => p.category === key)}));
  const known = new Set(categories.map(c => c.key));
  groups.push({label: 'Outros', items: products.filter(p => !known.has(p.category))});
  const filled = groups.filter(group => group.items.length);
  return page({
    address: 'produtos/',
    title: 'Todos os produtos | Brasil Soldas e Abrasivos, São Luís – MA',
    description: `Lista dos ${products.length} produtos da loja: ${filled.slice(0, 5).map(g => g.label.toLowerCase().replace('bosch', 'Bosch')).join(', ')} e mais. Peça o orçamento pelo WhatsApp.`,
    trail: [['Início', ''], ['Produtos', 'produtos/']],
    main: `<main class="product-list container">
<div class="crumbs" role="navigation" aria-label="Você está em"><a href="/">Início</a></div>
<h1>Todos os produtos</h1>
${filled.map(group => `<section id="${slug(group.label)}"><h2>${esc(group.label)}</h2><ul>${group.items.map(p => `<li><a href="${productPath(p)}">${esc(p.name)}</a></li>`).join('')}</ul></section>`).join('\n')}
</main>`,
  });
}

const missingPage = () => page({
  address: null,
  title: 'Página não encontrada | Brasil Soldas e Abrasivos',
  description: 'Esta página não existe mais. Veja a lista de produtos da Brasil Soldas e Abrasivos.',
  robots: 'noindex',
  main: `<main class="product-list container">
<h1>Esta página não existe</h1>
<p>O produto pode ter mudado de nome ou saído do catálogo.</p>
<div class="empty-actions"><a class="btn yellow" href="produtos/">Ver todos os produtos</a><a class="btn black" href="https://wa.me/5598999653838?text=${encodeURIComponent('Olá! Procuro um produto que não encontrei no site. Podem me ajudar?')}" target="_blank" rel="noopener">Perguntar no WhatsApp</a></div>
<section class="product-more" id="lost-products" hidden><h2>Pode ser um destes</h2><div class="related-grid"></div></section>
</main>`,
});

const addresses = new Set();
for (const p of products) {
  if (addresses.has(productPath(p))) { console.warn(`Nome repetido, página mantida só para o primeiro: ${p.name}`); continue; }
  addresses.add(productPath(p));
  write(productPath(p) + 'index.html', productPage(p));
}
write('produtos/index.html', listPage());
write('404.html', missingPage());
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', 'bio/', 'produtos/', ...addresses].map(address => `  <url><loc>${siteUrl}${address}</loc></url>`).join('\n')}
</urlset>
`);
console.log(`${addresses.size} páginas de produto, lista, 404 e sitemap criados.`);
