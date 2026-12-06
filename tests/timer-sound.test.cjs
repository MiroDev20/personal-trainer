const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function createTimer() {
    const calls = [];
    const elements = new Map();
    let now = 0;
    let tick;
    let shouldFail = false;
    let shouldDefer = false;
    const pending = [];

    function element(id) {
        if (!elements.has(id)) {
            const listeners = {};
            elements.set(id, {
                id,
                dataset: {},
                textContent: '',
                currentTime: 0,
                addEventListener(type, handler) {
                    listeners[type] = handler;
                },
                dispatch(type) {
                    listeners[type]({ preventDefault() {} });
                },
                setAttribute(name, value) {
                    this[name] = value;
                },
                play() {
                    calls.push(`play:${id}`);
                    if (shouldDefer) {
                        return new Promise((resolve, reject) => {
                            pending.push({ resolve, reject });
                        });
                    }
                    return shouldFail ? Promise.reject(new Error('Audio blocked')) : Promise.resolve();
                },
                pause() {
                    calls.push(`pause:${id}`);
                }
            });
        }

        return elements.get(id);
    }

    const fields = [5, 5, 2].map((valueAsNumber) => ({ valueAsNumber, disabled: false }));
    const form = element('timer-form');
    const buttonLabel = { textContent: '' };
    form.querySelectorAll = () => fields;
    form.reportValidity = () => true;
    form.checkValidity = () => true;
    element('start').querySelector = () => buttonLabel;

    const context = {
        content: { plans: [], resources: [], links: [] },
        document: {
            getElementById: element,
            querySelectorAll: () => []
        },
        console: { error() {} },
        performance: { now: () => now },
        setInterval(callback) {
            tick = callback;
            return 1;
        },
        clearInterval() {}
    };

    const script = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
    vm.runInNewContext(script, context);

    return {
        element,
        calls,
        fields,
        advanceTo(value) {
            now = value;
            tick();
        },
        failPlayback() {
            shouldFail = true;
        },
        deferPlayback(value) {
            shouldDefer = value;
        },
        rejectPending(error) {
            pending.splice(0).forEach(({ reject }) => reject(error));
        }
    };
}

test('plays a bell at each phase start and stops ticking when paused or muted', () => {
    const timer = createTimer();
    const form = timer.element('timer-form');
    form.dispatch('submit');
    assert.deepEqual(timer.calls.splice(0), ['play:timer-bell', 'play:timer-tick']);
    assert.equal(timer.element('phase-label').textContent, 'Activity');

    timer.advanceTo(5001);
    assert.deepEqual(timer.calls.splice(0), ['play:timer-bell']);
    assert.equal(timer.element('phase-label').textContent, 'Rest');

    timer.advanceTo(10001);
    assert.deepEqual(timer.calls.splice(0), ['play:timer-bell']);
    assert.equal(timer.element('phase-label').textContent, 'Activity');
    assert.equal(timer.element('phase-round').textContent, 'Round 2 of 2');

    form.dispatch('submit');
    assert.deepEqual(timer.calls.splice(0), ['pause:timer-tick', 'pause:timer-bell']);
    form.dispatch('submit');
    assert.deepEqual(timer.calls.splice(0), ['play:timer-tick']);

    timer.element('timer-sound').dispatch('click');
    assert.deepEqual(timer.calls.splice(0), ['pause:timer-tick', 'pause:timer-bell']);
    assert.equal(timer.element('timer-sound')['aria-pressed'], 'false');
    timer.advanceTo(15001);
    assert.deepEqual(timer.calls.splice(0), ['pause:timer-tick', 'pause:timer-bell']);
    assert.equal(timer.element('phase-label').textContent, 'Complete');
});

test('reports audio playback failures without stopping the timer', async () => {
    const timer = createTimer();
    timer.failPlayback();
    timer.element('timer-form').dispatch('submit');
    await Promise.resolve();

    assert.match(timer.element('timer-sound-error').textContent, /Sound could not play/);
    assert.equal(timer.element('phase-label').textContent, 'Activity');
    assert.equal(timer.fields.every((field) => field.disabled), true);
});

test('ignores a playback failure from a request interrupted before resuming', async () => {
    const timer = createTimer();
    const form = timer.element('timer-form');
    timer.deferPlayback(true);
    form.dispatch('submit');
    form.dispatch('submit');
    timer.deferPlayback(false);
    form.dispatch('submit');

    const error = new Error('Playback was interrupted');
    error.name = 'AbortError';
    timer.rejectPending(error);
    await Promise.resolve();

    assert.equal(timer.element('timer-sound-error').textContent, '');
    assert.equal(timer.element('phase-label').textContent, 'Activity');
});
