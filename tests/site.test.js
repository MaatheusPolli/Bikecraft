const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const pages = ['index.html', 'sobre.html', 'produtos.html', 'portfolio.html', 'contato.html'];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('build publica apenas os arquivos estáticos necessários', () => {
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, env: { ...process.env, URL: '', SITE_URL: '' } });
  for (const file of [...pages, 'css/style.css', 'js/script.js', 'img/og-image.png', 'favicon.ico']) {
    assert.ok(fs.existsSync(path.join(root, 'dist', file)), file);
  }
  for (const file of ['enviar.php', 'config.php', '.env.example', 'PHPMailer', 'sendgrid-php']) {
    assert.ok(!fs.existsSync(path.join(root, 'dist', file)), file);
  }
  assert.match(read('netlify.toml'), /publish\s*=\s*"dist"/);
});

test('build local mostra formulários de demonstração sem envio', () => {
  for (const file of ['contato.html', 'produtos.html']) {
    assert.match(read(file), /class="[^"]*formphp" inert>/);
    const html = read(path.join('dist', file));
    assert.match(html, /Demonstração visual/);
    assert.match(html, /<button[^>]+disabled/);
    assert.doesNotMatch(html, /data-netlify="true"/);
  }
  assert.doesNotMatch(read('dist/index.html'), /http:\/\/bikcraft\.com/);
});

test('build rejeita URL pública insegura', () => {
  assert.throws(() => execFileSync(process.execPath, ['scripts/build.js'], {
    cwd: root, env: { ...process.env, URL: 'http://example.netlify.app', SITE_URL: '' }, stdio: 'pipe'
  }));
});

test('os dois formulários são reconhecidos pelo Netlify e têm envio acessível', () => {
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, env: { ...process.env, URL: 'https://example.netlify.app', SITE_URL: '' } });
  for (const file of ['contato.html', 'produtos.html']) {
    const html = read(path.join('dist', file));
    assert.match(html, /data-netlify="true"/);
    assert.match(html, /name="form-name"/);
    assert.match(html, /method="POST"/);
    assert.doesNotMatch(html, /Demonstração visual/);
    assert.doesNotMatch(html, /<button[^>]+disabled/);
    assert.doesNotMatch(html, /action="\.\/enviar\.php"/);
  }
  assert.match(read('js/simple-form.js'), /addEventListener\(["']submit["']/);
});

test('metadados apontam para o deploy e todas as páginas têm URL própria', () => {
  execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, env: { ...process.env, URL: 'https://example.netlify.app', SITE_URL: '' } });
  for (const file of pages) {
    const html = read(path.join('dist', file));
    const url = file === 'index.html' ? '/' : `/${file}`;
    assert.ok(html.includes(`https://example.netlify.app${url}`), file);
    assert.ok(html.includes('https://example.netlify.app/img/og-image.png'), file);
    assert.ok(html.includes(`<link rel="canonical" href="https://example.netlify.app${url}">`), file);
    assert.ok(html.includes('<meta property="og:image:width" content="300">'), file);
    assert.ok(html.includes('<meta property="og:image:height" content="300">'), file);
    assert.doesNotMatch(html, /http:\/\/bikcraft\.com/);
  }
});

test('Lighthouse coleta as cinco páginas', () => {
  const config = JSON.parse(read('lighthouserc.json'));
  assert.equal(config.ci.collect.url.length, 5);
  assert.ok(config.ci.collect.numberOfRuns >= 3);
  for (const category of ['performance', 'accessibility', 'best-practices']) {
    assert.equal(config.ci.assert.assertions[`categories:${category}`][0], 'error');
  }
  for (const file of pages) {
    assert.ok(config.ci.collect.url.some((url) => url.endsWith(file)));
  }
});

test('conteúdo público não oferece contatos ou links genéricos como se fossem da marca', () => {
  for (const file of pages) {
    const html = read(file);
    assert.doesNotMatch(html, /http:\/\/(?:facebook|instagram|twitter|google)\.com/);
    assert.doesNotMatch(html, /(?:contato|orcamento)@bikcraft\.com|21 23232|93223|Botafago/i);
    assert.doesNotMatch(html, /cotidiana cotidiana|No mundo atual, a contínua expansão/i);
  }
});
