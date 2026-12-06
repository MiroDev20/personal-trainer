const byId = (id) => document.getElementById(id);
function addText(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}
function addImage(parent, file, alt, className, loading = 'lazy') {
  const image = document.createElement('img');
  image.src = 'design/' + file;
  image.alt = alt;
  image.className = className;
  image.loading = loading;
  parent.append(image);
  return image;
}
for (const plan of content.plans) {
  const card = addText(byId('plan-list'), 'article', '');
  card.className = 'card';
  addImage(card, plan.image, plan.imageAlt, 'card__image');
  addText(card, 'small', plan.mode);
  addText(card, 'h3', plan.title);
  addText(card, 'p', plan.text);
  const select = document.querySelector('[name="modalidad"]');
  select.add(new Option(plan.title, plan.title));
  const link = addText(card, 'a', 'Ask about this plan');
  link.href = '#asesoria';
  link.setAttribute('aria-label', 'Ask about: ' + plan.title);
  link.addEventListener('click', () => { select.value = plan.title; });
}
for (const resource of content.resources) {
  const card = addText(byId('resource-list'), 'article', '');
  card.className = 'card';
  addImage(card, resource.image, resource.imageAlt, 'card__image');
  addText(card, 'h3', resource.title);
  addText(card, 'p', resource.text);
  const link = addText(card, 'a', 'Download TXT');
  link.href = 'assets/' + resource.file;
  link.download = resource.file;
  link.setAttribute('aria-label', 'Download ' + resource.title + ' as TXT');
}
const channelDialog = byId('channel-dialog');
for (const link of content.links) {
  const item = addText(byId('social-list'), 'li', '');
  let control;
  if (link.url && /^(https:\/\/|mailto:)/i.test(link.url)) {
    control = addText(item, 'a', '');
    control.href = link.url;
  } else {
    control = addText(item, 'button', '');
    control.type = 'button';
    control.setAttribute('aria-haspopup', 'dialog');
    control.addEventListener('click', () => {
      byId('channel-title').textContent = link.label;
      byId('channel-description').textContent = link.description;
      byId('channel-contact').hidden = !['WhatsApp', 'Email'].includes(link.label);
      channelDialog.showModal();
    });
  }
  control.className = 'social-link';
  addImage(control, link.icon, '', 'social-link__icon', 'eager');
  addText(control, 'span', link.label);
}
byId('channel-contact').addEventListener('click', () => channelDialog.close());
const timerForm = byId('timer-form');
const start = byId('start');
const fields = [...timerForm.querySelectorAll('input')];
const tickAudio = byId('timer-tick');
const bellAudio = byId('timer-bell');
const soundButton = byId('timer-sound');
const soundError = byId('timer-sound-error');
const soundRequests = new WeakMap();
let phases = [];
let index = 0;
let remaining = 30000;
let deadline = null;
let interval;
let soundEnabled = true;
function playSound(audio) {
  if (!soundEnabled) return;
  const request = (soundRequests.get(audio) || 0) + 1;
  soundRequests.set(audio, request);
  audio.play().catch((error) => {
    if (soundRequests.get(audio) !== request) return;
    console.error('Unable to play the timer sound.', error);
    soundError.textContent = 'Sound could not play. Check your browser and device settings.';
  });
}
function stopSounds() {
  for (const audio of [tickAudio, bellAudio]) {
    soundRequests.set(audio, (soundRequests.get(audio) || 0) + 1);
  }
  tickAudio.pause();
  bellAudio.pause();
  tickAudio.currentTime = 0;
  bellAudio.currentTime = 0;
}
function playBell() {
  if (!soundEnabled) return;
  bellAudio.currentTime = 0;
  playSound(bellAudio);
}
soundButton.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundButton.setAttribute('aria-pressed', String(soundEnabled));
  soundButton.textContent = soundEnabled ? 'Sound on' : 'Sound off';
  soundError.textContent = '';
  if (!soundEnabled) {
    stopSounds();
  } else if (deadline !== null) {
    playSound(tickAudio);
  }
});
function render(status, round, rounds) {
  const roundText = 'Round ' + round + ' of ' + rounds;
  if (byId('phase-label').textContent !== status) byId('phase-label').textContent = status;
  if (byId('phase-round').textContent !== roundText) byId('phase-round').textContent = roundText;
  const seconds = Math.ceil(remaining / 1000);
  const time = [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':');
  if (byId('time').textContent !== time) byId('time').textContent = time;
}
function unlock() {
  clearInterval(interval);
  deadline = null;
  stopSounds();
  fields.forEach(field => { field.disabled = false; });
  start.querySelector('span').textContent = 'Start';
  start.dataset.state = 'start';
}
function tick(now = performance.now()) {
  const previousIndex = index;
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
    render('Complete', rounds, rounds);
    return;
  }
  if (index !== previousIndex) playBell();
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
    stopSounds();
    start.querySelector('span').textContent = 'Resume';
    start.dataset.state = 'start';
    render('Paused · ' + phases[index].label, phases[index].round, phases.at(-1).round);
    return;
  }
  const starting = !phases.length;
  if (starting) {
    const [work, rest, rounds] = fields.map(field => field.valueAsNumber);
    if (!timerForm.reportValidity()) return;
    for (let round = 1; round <= rounds; round += 1) {
      phases.push({ label: 'Activity', round, length: work * 1000 });
      if (round < rounds) phases.push({ label: 'Rest', round, length: rest * 1000 });
    }
    index = 0;
    remaining = phases[0].length;
    fields.forEach(field => { field.disabled = true; });
  }
  deadline = now + remaining;
  soundError.textContent = '';
  if (starting) playBell();
  playSound(tickAudio);
  start.querySelector('span').textContent = 'Pause';
  start.dataset.state = 'pause';
  interval = setInterval(() => tick(), 100);
  tick(now);
});
function ready() {
  if (!timerForm.checkValidity()) return;
  remaining = fields[0].valueAsNumber * 1000;
  render('Ready', 1, fields[2].valueAsNumber);
}
timerForm.addEventListener('input', ready);
byId('reset').addEventListener('click', () => {
  unlock();
  phases = [];
  index = 0;
  if (!timerForm.checkValidity()) timerForm.reset();
  ready();
});
