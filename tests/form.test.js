const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'simple-form.js'), 'utf8');

function setup(fetchResponse) {
  const button = { disabled: false, textContent: 'Enviar' };
  const feedback = { innerHTML: '', setAttribute(name, value) { this[name] = value; } };
  const form = {
    action: '/contato.html', innerHTML: '', reportValidity: () => true,
    querySelector: () => button, addEventListener(type, handler) { this.handler = handler; },
    appendChild(element) { this.alert = element; },
    get alert() { return this._alert; }, set alert(value) { this._alert = value; }
  };
  form.querySelector = (selector) => selector === '[role="alert"]' ? form.alert : button;
  let request;
  const context = {
    window: { fetch: true },
    document: { querySelector: () => form, createElement: () => feedback },
    FormData: class { constructor() { return [['form-name', 'contato'], ['nome', 'Ana']]; } },
    URLSearchParams,
    fetch: async (url, options) => { request = { url, options }; return fetchResponse(); }
  };
  vm.runInNewContext(source, context);
  new context.window.SimpleForm({ form: '.formphp', button: '#enviar', erro: 'Falha', sucesso: 'Enviado' });
  return { form, button, feedback, getRequest: () => request };
}

test('envia campos codificados e mostra sucesso somente após HTTP OK', async () => {
  const app = setup(() => ({ ok: true }));
  let prevented = false;
  await app.form.handler({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(app.getRequest().url, '/contato.html');
  assert.match(app.getRequest().options.body, /form-name=contato/);
  assert.equal(app.form.innerHTML, 'Enviado');
});

test('falha HTTP restaura o botão e permite nova tentativa', async () => {
  const app = setup(() => ({ ok: false, status: 500 }));
  await app.form.handler({ preventDefault() {} });
  assert.equal(app.button.disabled, false);
  assert.equal(app.button.textContent, 'Enviar');
  assert.equal(app.feedback.role, 'alert');
  assert.equal(app.feedback.innerHTML, 'Falha');
});

test('um envio pendente não gera requisições duplicadas', async () => {
  let resolve;
  let calls = 0;
  const app = setup(() => { calls += 1; return new Promise((done) => { resolve = done; }); });
  const first = app.form.handler({ preventDefault() {} });
  const second = app.form.handler({ preventDefault() {} });
  assert.equal(calls, 1);
  resolve({ ok: true });
  await Promise.all([first, second]);
});
