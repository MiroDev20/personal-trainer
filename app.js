const byId = (id) => document.getElementById(id);
function addText(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}
for (const plan of content.plans) {
  const card = addText(byId('plan-list'), 'article', '');
  card.className = 'card';
  addText(card, 'small', plan.mode);
  addText(card, 'h3', plan.title);
  addText(card, 'p', plan.text);
  const select = document.querySelector('[name="modalidad"]');
  select.add(new Option(plan.title, plan.title));
  const link = addText(card, 'a', 'Consultar este plan');
  link.href = '#asesoria';
  link.setAttribute('aria-label', 'Consultar: ' + plan.title);
  link.addEventListener('click', () => { select.value = plan.title; });
}
for (const resource of content.resources) {
  const card = addText(byId('resource-list'), 'article', '');
  card.className = 'card';
  addText(card, 'h3', resource.title);
  addText(card, 'p', resource.text);
  const link = addText(card, 'a', 'Descargar TXT');
  link.href = 'assets/' + resource.file;
  link.download = resource.file;
  link.setAttribute('aria-label', 'Descargar ' + resource.title + ' en TXT');
}
const channelDialog = byId('channel-dialog');
for (const link of content.links) {
  const item = addText(byId('social-list'), 'li', '');
  if (link.url && /^(https:\/\/|mailto:)/i.test(link.url)) {
    addText(item, 'a', link.label).href = link.url;
  } else {
    const button = addText(item, 'button', link.label);
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    addText(button, 'small', 'Demo');
    button.addEventListener('click', () => {
      byId('channel-title').textContent = link.label;
      byId('channel-description').textContent = link.description;
      byId('channel-contact').hidden = !['WhatsApp', 'Correo'].includes(link.label);
      channelDialog.showModal();
    });
  }
}
byId('channel-contact').addEventListener('click', () => channelDialog.close());
for (const form of document.querySelectorAll('.contact-form')) {
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.reset();
    form.querySelector('.result').textContent = 'Datos de prueba validados. No se envió ningún mensaje.';
  });
}
const timerForm = byId('timer-form');
const start = byId('start');
const fields = [...timerForm.querySelectorAll('input')];
let phases = [];
let index = 0;
let remaining = 30000;
let deadline = null;
let interval;
function render(status, round, rounds) {
  const phase = status + ' · Ronda ' + round + ' de ' + rounds;
  if (byId('phase').textContent !== phase) byId('phase').textContent = phase;
  const seconds = Math.ceil(remaining / 1000);
  const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  if (byId('time').textContent !== time) byId('time').textContent = time;
}
function unlock() {
  clearInterval(interval);
  deadline = null;
  fields.forEach(field => { field.disabled = false; });
  start.textContent = 'Iniciar';
}
function tick(now = performance.now()) {
  while (now >= deadline && index + 1 < phases.length) {
    index += 1;
    deadline += phases[index].length;
  }
  remaining = Math.max(0, deadline - now);
  const phase = phases[index];
  const rounds = phases.at(-1).round;
  if (remaining === 0) {
    unlock();
    phases = [];
    render('Completado', rounds, rounds);
    return;
  }
  render(phase.label, phase.round, rounds);
}
timerForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const now = performance.now();
  if (deadline !== null) {
    tick(now);
    if (deadline === null) return;
    clearInterval(interval);
    deadline = null;
    start.textContent = 'Continuar';
    render('En pausa · ' + phases[index].label, phases[index].round, phases.at(-1).round);
    return;
  }
  if (!phases.length) {
    const [work, rest, rounds] = fields.map(field => field.valueAsNumber);
    if (!timerForm.reportValidity()) return;
    for (let round = 1; round <= rounds; round += 1) {
      phases.push({ label: 'Actividad', round, length: work * 1000 });
      if (round < rounds) phases.push({ label: 'Descanso', round, length: rest * 1000 });
    }
    index = 0;
    remaining = phases[0].length;
    fields.forEach(field => { field.disabled = true; });
  }
  deadline = now + remaining;
  start.textContent = 'Pausar';
  interval = setInterval(() => tick(), 100);
  tick(now);
});
function ready() {
  if (!timerForm.checkValidity()) return;
  remaining = fields[0].valueAsNumber * 1000;
  render('Listo', 1, fields[2].valueAsNumber);
}
timerForm.addEventListener('input', ready);
byId('reset').addEventListener('click', () => {
  unlock();
  phases = [];
  index = 0;
  if (!timerForm.checkValidity()) timerForm.reset();
  ready();
});
