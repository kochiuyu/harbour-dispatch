const test = require('node:test');
const assert = require('node:assert/strict');
const { bookings, decide, expectedNet, drawVisibility, mount } = require('../dist/simulations/harbour-light-show/exercise.js');

// Expected values come from reading each 20-second slot against the shared ferry study.
const cases = [
  { slots: [0, 50], crossings: [null, null], net: [5000, 3800, -2000] },
  { slots: [20, 50], crossings: [24, null], net: [-7000, 3800, -2000] },
  { slots: [20, 70], crossings: [24, 71], net: [-7000, -8200, -2000] }
];
const actions = ['run', 'delay', 'cancel'];
for (const [i, booking] of bookings.entries()) {
  test(`booking ${i + 1} settles all three choices against its own slots`, () => {
    const expected = cases[i];
    assert.deepEqual([booking.bookedStart, booking.reserveStart], expected.slots);
    for (const [j, action] of actions.entries()) {
      const result = decide(action, booking);
      assert.equal(result.start, expected.slots[j] ?? null);
      assert.equal(result.conflict, expected.crossings[j] ?? null);
      assert.equal(result.waiting, action === 'delay' ? 1200 : 0);
      assert.equal(result.cancellation, action === 'cancel' ? 2000 : 0);
      assert.equal(result.operating, action === 'cancel' ? 0 : 7000);
      assert.equal(result.net, expected.net[j]);
      assert.equal(result.net, result.fee - result.operating - result.waiting - result.cancellation);
    }
  });
}

function openExercise(random) {
  const control = () => ({ value: '', focus() {} });
  const submit = {};
  const form = { elements: { decision: control(), evidence: control() }, querySelector: () => submit };
  const events = { addEventListener(name, handle) { this[name] = handle; } };
  const language = { ...events, value: 'en' };
  const host = {
    ...events,
    querySelector(selector) { return selector === 'textarea' ? form.elements.evidence : control(); },
    querySelectorAll(selector) {
      if (selector === '[data-first-note]') {
        this.firstNotes = Array.from(this.innerHTML.matchAll(/<td data-first-note>/g), () => ({}));
        return this.firstNotes;
      }
      this.notes = Array.from(this.innerHTML.matchAll(/<td data-note>/g), () => ({}));
      return this.notes;
    }
  };
  mount(host, language, random);
  function draft(action, evidence) {
    form.elements.decision.value = action;
    form.elements.evidence.value = evidence;
    host.input({ target: { form } });
  }
  function click(action) {
    host.click({ target: { closest: () => ({ dataset: { action } }) } });
  }
  return { host, language, form, submit, draft, click, reveal: () => host.submit({ preventDefault() {}, target: form }) };
}

test('a result requires both a decision and nonblank evidence', () => {
  const { host, submit, draft, reveal } = openExercise();
  for (const [action, evidence] of [['run', '  \n'], ['', 'The booked slot is clear.']]) {
    draft(action, evidence);
    assert.equal(submit.disabled, true);
    reveal();
    assert.doesNotMatch(host.innerHTML, /class="show-outcome"/);
  }
  const evidence = '0–20 s is clear <map>';
  draft('run', evidence);
  assert.equal(submit.disabled, false);
  reveal();
  assert.match(host.innerHTML, /Show completed/);
  assert.deepEqual(host.notes, [{ textContent: evidence }]);
  assert.ok(!host.innerHTML.includes('<map>'));
  reveal();
  assert.equal(host.notes.length, 1);
});

test('the forecast, evidence drafts and comparisons stay with their booking across navigation and language changes', () => {
  const { host, language, form, draft, click, reveal } = openExercise();
  assert.match(host.innerHTML, /0–20 s/);
  assert.match(host.innerHTML, /50–70 s/);
  assert.doesNotMatch(host.innerHTML, /71–79 s/);
  draft('run', 'Clear at 0–20 s');
  reveal();
  click('replay');
  draft('delay', 'Backup is clear');
  click('next');
  assert.match(host.innerHTML, /Booking 2 of 3/);
  assert.equal(form.elements.evidence.value, '');
  click('next');
  assert.match(host.innerHTML, /70–90 s/);
  assert.match(host.innerHTML, /71–79 s/);
  assert.match(host.innerHTML, /<span>90<\/span>/);
  assert.equal(host.notes.length, 0);
  draft('delay', 'Crossing at 71 s');
  reveal();
  assert.match(host.innerHTML, /−HK\$8,200/);
  click('previous');
  click('previous');
  assert.equal(form.elements.evidence.value, 'Backup is clear');
  assert.match(host.innerHTML, /value="delay" required checked/);
  draft('delay', form.elements.evidence.value);
  reveal();
  for (const [lang, netLabel] of [['zh-HK', '淨收益'], ['zh-CN', '净收益'], ['en', 'Net result']]) {
    language.value = lang;
    language.change();
    assert.ok(host.innerHTML.includes(netLabel));
    assert.match(host.innerHTML, /<strong>−HK\$1,200<\/strong>/);
    assert.deepEqual(host.notes.map(cell => cell.textContent), ['Clear at 0–20 s', 'Backup is clear']);
  }
  click('next');
  assert.equal(host.notes.length, 0);
  click('next');
  assert.deepEqual(host.notes, [{ textContent: 'Crossing at 71 s' }]);
});

test('the debrief waits for all three bookings and preserves first choices after replays', () => {
  const { host, draft, click, reveal } = openExercise();
  click('next');
  click('next');
  draft('cancel', 'Both slots occupied');
  reveal();
  click('previous');
  draft('delay', '50–70 s is clear <map>');
  reveal();
  assert.equal(host.firstNotes.length, 0);
  click('replay');
  draft('cancel', 'A different decision');
  reveal();
  click('previous');
  draft('run', '0–20 s is clear');
  reveal();
  assert.deepEqual(host.firstNotes.map(cell => cell.textContent),
    ['0–20 s is clear', '50–70 s is clear <map>', 'Both slots occupied']);
  const summary = host.innerHTML.split('id="debrief-title"')[1];
  assert.match(summary, /Booking 2<\/small>Delay to backup slot/);
  assert.match(summary, /HK\$3,800/);
  assert.ok(!summary.includes('<map>'));
});

test('expected net prices a ten-point improvement at exactly the cost of waiting', () => {
  const totals = chances => actions.map(action => expectedNet(action, chances));
  assert.deepEqual(totals(undefined), [200, 800, -2000]);
  assert.deepEqual(totals({ run: 60, delay: 69 }), [200, 80, -2000]);
  assert.deepEqual(totals({ run: 60, delay: 70 }), [200, 200, -2000]);
  assert.deepEqual(totals({ run: 60, delay: 71 }), [200, 320, -2000]);
  assert.deepEqual(totals({ run: 25, delay: 40 }), [-4000, -3400, -2000]);
});

test('each slot settles its own visibility outcome at the stated probability', () => {
  for (const [draws, expected] of [[[0.59, 0.75], [5000, -8200]], [[0.60, 0.74], [-7000, 3800]]]) {
    const weather = drawVisibility(() => draws.shift());
    for (const [i, action] of ['run', 'delay'].entries()) {
      const result = decide(action, bookings[0], weather);
      assert.equal(result.conflict, null);
      assert.equal(result.net, expected[i]);
      assert.equal(result.fee, expected[i] > 0 ? 12000 : 0);
      assert.equal(result.operating, 7000);
      assert.equal(result.waiting, action === 'delay' ? 1200 : 0);
    }
    const cancelled = decide('cancel', bookings[0], weather);
    assert.equal(cancelled.net, -2000);
    assert.equal(cancelled.poorVisibility, false);
  }
});

test('visibility is optional, hides untried outcomes and keeps the same weather and original evidence on replay', () => {
  const draws = [0.80, 0.70];
  const { host, language, draft, click, reveal } = openExercise(() => {
    assert.ok(draws.length, 'weather was drawn more than once per slot');
    return draws.shift();
  });
  assert.doesNotMatch(host.innerHTML, /data-action="visibility"/);
  for (const [i, action] of actions.entries()) {
    if (i) click('next');
    draft(action, 'First choice ' + i);
    reveal();
  }
  assert.equal(draws.length, 2);
  click('visibility');
  assert.equal(draws.length, 0);
  assert.match(host.innerHTML, /60%/);
  assert.match(host.innerHTML, /75%/);
  assert.doesNotMatch(host.innerHTML, /weather-comparison|Show interrupted|Show completed/);
  draft('run', '60% completion chance');
  reveal();
  assert.match(host.innerHTML, /Poor visibility interrupted/);
  assert.match(host.innerHTML, /−HK\$7,000/);
  assert.equal((host.innerHTML.match(/<td>Untried<\/td>/g) || []).length, 2);
  click('replay');
  draft('delay', '75% completion chance');
  reveal();
  assert.match(host.innerHTML, /Visibility held/);
  assert.match(host.innerHTML, /HK\$3,800/);
  click('back');
  assert.deepEqual(host.firstNotes.map(cell => cell.textContent), ['First choice 0', 'First choice 1', 'First choice 2']);
  click('visibility');
  for (const [lang, actual] of [['zh-HK', '實際淨收益'], ['zh-CN', '实际净收益'], ['en', 'Actual net']]) {
    language.value = lang;
    language.change();
    assert.ok(host.innerHTML.includes(actual));
    assert.deepEqual(host.notes.map(cell => cell.textContent), ['60% completion chance', '75% completion chance']);
  }
  click('replay');
  draft('run', 'Try the first slot again');
  reveal();
  assert.match(host.innerHTML, /Poor visibility interrupted/);
  assert.match(host.innerHTML, /<strong>HK\$0<\/strong>/);
});
