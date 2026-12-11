const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const pages = ['index.html', 'sobre.html', 'produtos.html', 'portfolio.html', 'contato.html'];
const siteUrl = (process.env.SITE_URL || process.env.URL || '').replace(/\/$/, '');
if (siteUrl && !/^https:\/\/[a-z0-9.-]+(?:\/[^?#]*)?$/i.test(siteUrl)) {
  throw new Error('Defina SITE_URL ou URL com o endereço HTTPS público antes do build.');
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output);
for (const folder of ['css', 'js', 'img']) {
  fs.cpSync(path.join(root, folder), path.join(output, folder), { recursive: true });
}
fs.copyFileSync(path.join(root, 'favicon.ico'), path.join(output, 'favicon.ico'));
for (const page of pages) {
  const source = fs.readFileSync(path.join(root, page), 'utf8');
  const route = page === 'index.html' ? '/' : `/${page}`;
  let html;
  if (siteUrl) {
    html = source
      .replace(/http:\/\/bikcraft\.com(?:\/[^"']*)?/g, (match) => match.includes('og-image.png') ? `${siteUrl}/img/og-image.png` : `${siteUrl}${route}`)
      .replace('<meta name="viewport"', `<link rel="canonical" href="${siteUrl}${route}">\n\t\t<meta property="og:image:width" content="300">\n\t\t<meta property="og:image:height" content="300">\n\t\t<meta name="viewport"`)
      .replace(/\s*<p class="form-demo-notice">[^<]*<\/p>/g, '')
      .replace(' inert>', '>')
      .replace(/(<button[^>]+) disabled>/g, '$1>');
  } else {
    html = source
      .replace(/\s*<meta property="og:(?:url|image)"[^>]*>/g, '')
      .replace(' data-netlify="true"', '')
      .replace(' netlify-honeypot="leaveblank"', '');
  }
  fs.writeFileSync(path.join(output, page), html);
}
