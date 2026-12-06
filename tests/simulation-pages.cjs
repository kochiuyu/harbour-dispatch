const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {modes} = require('../dist/teaching-studies.js');

const directory = path.join(__dirname, '../dist/simulations');
const labels = ['en', 'zh-HK', 'zh-CN'];
const read = file => fs.readFileSync(path.join(directory, file), 'utf8');
const lessons = [...read('index.html').matchAll(/<li><a data-nav href="([^"]+)"/g)].map(match => match[1]);

test('the directory has nine distinct destinations, with one playable desk and eight classroom previews', () => {
  assert.equal(new Set(lessons).size, 8);
  assert.match(read('index.html'), /data-game href="\.\.\/index\.html"/);
  const headings = new Set();
  for (const file of lessons) {
    const html = read(file);
    const heading = html.match(/<h1>(.*?)<\/h1>/)[1];
    headings.add(heading);
    const prompt = html.match(/<p class="lead">(.*?)<\/p>/)[1];
    for (const lang of labels) {
      for (const copy of [heading, prompt]) assert.ok(copy.includes('data-copy="'+lang+'"'), file);
    }
    const ids = [...html.matchAll(/data-(?:initial|place)="study-([a-z]+)-(\d+)"/g)];
    assert.ok(ids.length > 0);
    for (const [, kind, index] of ids) assert.ok(modes.find(mode => mode.key === kind)?.options[Number(index)], file);
    assert.match(html, /id="full-map" href="\.\.\/\.\.\/index.html\?place=study-/);
  }
  assert.equal(headings.size, lessons.length);
});

function openLesson(address, gameHref) {
  const location = new URL(address);
  const fullMap = {href: new URL(gameHref, location).href};
  const frame = {dataset:{initial:'study-flight-0'}, style:{}, contentWindow:{}};
  const buttons = ['study-flight-0', 'study-parcel-2'].map(place => ({
    dataset:{place}, setAttribute(key, value){this[key] = value;}
  }));
  const pick = {};
  const document = {
    documentElement:{}, getElementById:id => ({language:pick, 'lesson-map':frame, 'full-map':fullMap})[id],
    querySelectorAll:selector => selector === '[data-place]' ? buttons : [],
    querySelector:() => ({textContent:'Air taxi'})
  };
  const handlers = {};
  const context = {
    URL, location, document, navigator:{languages:['en']},
    localStorage:{getItem:()=>'en',setItem(){}},
    history:{replaceState:(_, unused, href)=>{location.href = href;}},
    window:{addEventListener:(name, fn)=>{handlers[name]=fn;}}
  };
  vm.runInNewContext(read('pages.js'), context);
  return {buttons, pick, frame, fullMap, location, message:handlers.message};
}

test('lesson links retain language and selected comparison on refresh and reject unrelated study links', () => {
  const address = 'https://example.com/sub/dist/simulations/harbour-air-taxi/index.html?lang=zh-HK&map=study-trail-0';
  const game = '../../index.html?place=study-flight-0#scene';
  const page = openLesson(address, game);
  assert.equal(page.pick.value, 'zh-HK');
  assert.equal(new URL(page.frame.src).searchParams.get('place'), 'study-flight-0');
  page.buttons[1].onclick();
  page.pick.value = 'zh-CN';
  page.pick.onchange();
  const reopened = openLesson(page.location.href, game);
  assert.equal(reopened.frame.src, page.frame.src);
  assert.equal(reopened.buttons[1]['aria-pressed'], 'true');
  assert.deepEqual(Object.fromEntries(new URL(reopened.frame.src).searchParams), {place:'study-parcel-2',lang:'zh-CN',lessonMap:'1'});
  assert.equal(new URL(reopened.fullMap.href).searchParams.has('lessonMap'), false);
});

test('the offline map and full-map link both resolve next to the extracted directory', () => {
  const page = openLesson('file:///C:/Teaching/simulations/harbour-air-taxi/index.html',
    '../../Harbour-Dispatch-Split-Shift.html?place=study-flight-0#scene');
  for (const link of [page.frame.src, page.fullMap.href]) assert.equal(new URL(link).pathname, '/C:/Teaching/Harbour-Dispatch-Split-Shift.html');
  const event = {source:page.frame.contentWindow,origin:'null',data:{type:'harbour-study-height',height:866}};
  page.message({...event,source:{}});
  assert.equal(page.frame.style.height, undefined);
  page.message(event);
  assert.equal(page.frame.style.height, '866px');
});
