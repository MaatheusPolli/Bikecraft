window.SimpleForm = class {
  constructor(config) {
    this.form = document.querySelector(config.form);
    if (!this.form) return;
    this.button = this.form.querySelector(config.button);
    this.error = config.erro;
    this.success = config.sucesso;
    this.form.addEventListener('submit', (event) => this.send(event));
  }

  async send(event) {
    if (!window.fetch) return;
    event.preventDefault();
    if (this.button.disabled) return;
    if (!this.form.reportValidity()) return;
    this.button.disabled = true;
    this.button.textContent = 'Enviando...';
    try {
      const data = new FormData(this.form);
      const response = await fetch(this.form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(data).toString()
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      this.form.innerHTML = this.success;
    } catch (error) {
      this.button.disabled = false;
      this.button.textContent = 'Enviar';
      let feedback = this.form.querySelector('[role="alert"]');
      if (!feedback) {
        feedback = document.createElement('div');
        feedback.setAttribute('role', 'alert');
        this.form.appendChild(feedback);
      }
      feedback.innerHTML = this.error;
    }
  }
};
