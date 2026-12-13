const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {modes} = require('../dist/teaching-studies.js');

const directory = path.join(__dirname, '../dist/simulations');
const labels = ['en', 'zh-HK', 'zh-CN'];
const read = file => fs.readFileSync(path.join(directory, file), 'utf8');
const entries = [...read('index.html').matchAll(/<li><a data-nav href="([^"]+)"/g)].map(match => match[1]);

// Nine shared lesson pages plus the self-contained Operator document.
const lessons = entries.filter(file => file !== 'operator/index.html');

test('Operator launches and downloads the same standalone file in three languages', () => {
  assert.equal(entries.length, 10);
  assert.equal(entries.filter(file => file === 'operator/index.html').length, 1);
  assert.match(read('index.html'), /href="operator\/index.html" download="Operator.html"/);
  const html = read('operator/index.html');
  assert.doesNotMatch(html, /<script[^>]+src=|<iframe|<link |fetch\(/);
  assert.match(html, /href="\.\.\/index.html"/);
  for (const lang of labels) assert.ok(html.includes('value="' + lang + '"'));
});

test('the directory has the playable lessons and each map study links to its own page', () => {
  assert.equal(new Set(lessons).size, 9);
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
    const taxi = file.startsWith('harbour-air-taxi/');
    if (taxi) {
      const cases = html.slice(html.indexOf('</h1>'), html.indexOf('<p class="lead">'));
      assert.deepEqual([...cases.matchAll(/data-case-route="(\w+)"/g)].map(match => match[1]), ['SZX', 'MFM']);
      for (const button of cases.matchAll(/<button[^>]*>(.*?)<\/button>/g)) {
        for (const lang of labels) assert.ok(button[1].includes('data-copy="'+lang+'"'));
      }
      assert.doesNotMatch(html, /tutorial\.html/);
      assert.match(html, /data-nav href="planner.html"/);
      const planner = read('harbour-air-taxi/planner.html');
      assert.match(planner, /src="market-desk\.js\?v=/);
      assert.match(planner, /data-nav href="index.html"/);
      assert.doesNotMatch(planner, /tutorial\.html/);
      assert.equal(fs.existsSync(path.join(directory, 'harbour-air-taxi/tutorial.html')), false);
      continue;
    }
    if (file.startsWith('harbour-light-show/')) {
      assert.match(html, /data-stage-src="\.\.\/\.\.\/index.html\?showStage=1"/);
      assert.doesNotMatch(html, /id="(?:show-exercise|lesson-map|full-map)"|class="traffic-study"/);
      const {show} = require('../dist/study-data.js');
      const {showStations} = require('../dist/teaching-studies.js');
      const seats = Object.fromEntries([...html.matchAll(/data-seat="(\w+)" cx="(-?\d+)" cy="(\d+)"/g)]
        .map(([,name,x,y]) => [name,[Number(x),Number(y)]]));
      const expected = Object.fromEntries(Object.entries(showStations).map(([key,seat]) => [key,[seat.east,seat.south]]));
      assert.deepEqual(seats,{...expected,avenue:show.avenue,central:show.central});
      assert.ok(html.includes('class="locator-show" transform="translate('+show.centre.join(' ')+')"'));
      continue;
    }
    if (file.startsWith('the-peak-show/')) {
      assert.match(html, /id="park-show"/);
      assert.match(html, /place=outdoor-repulse-bay/);
      assert.doesNotMatch(html, /showStage|id="lesson-map"/);
      continue;
    }
    const ids = [...html.matchAll(/data-(?:initial|place)="study-([a-z]+)-(\d+)"/g)];
    assert.ok(ids.length > 0);
    for (const [, kind, index] of ids) assert.ok(modes.find(mode => mode.key === kind)?.options[Number(index)], file);
    assert.match(html, /id="full-map" href="\.\.\/\.\.\/index.html\?place=study-/);
  }
  assert.equal(headings.size, lessons.length);
});

test('the landing page gives each playable simulation one illustrated, translated launch card', () => {
  const menu = read('index.html');
  const cards = [...menu.matchAll(/<li><a [^>]*href="([^"]+)" class="launch-card"[^>]*>([\s\S]*?)<\/a><\/li>/g)];
  assert.deepEqual(cards.map(card => card[1]), ['../index.html', 'operator/index.html', 'harbour-air-taxi/index.html', 'harbour-light-show/index.html', 'the-peak-show/index.html', 'mountain-rescue/index.html']);
  for (const [, , markup] of cards) {
    const image = markup.match(/<img [^>]*src="([^"]+)"/)[1];
    assert.ok(fs.statSync(path.join(directory, image)).size > 0, image);
    for (const lang of labels) {
      // Each student can read the lesson name, decision and launch action.
      assert.equal(markup.split('data-copy="' + lang + '"').length - 1, 3);
    }
  }
  assert.equal((menu.match(/class="explorer-link"/g) || []).length, 1);
  const beachCard = cards.find(card => card[1] === 'the-peak-show/index.html')[2];
  assert.match(beachCard, /class="cover cover-repulse-bay" src="covers\/repulse-bay\.webp"/);
  assert.match(beachCard, /Repulse Bay drone show/);
  assert.match(beachCard, /illustrative show on Repulse Bay beach/);
  assert.match(beachCard, /淺水灣無人機表演/);
  assert.match(beachCard, /淺水灣泳灘/);
  assert.match(beachCard, /浅水湾无人机表演/);
  assert.match(beachCard, /浅水湾泳滩/);
  assert.match(cards.find(card => card[1] === 'harbour-light-show/index.html')[2], /covers\/light-show\.webp/);
  const previews = menu.match(/<details class="preview-list">([\s\S]*?)<\/details>/)[1];
  assert.equal((previews.match(/<li>/g) || []).length, 5);
});

test('the menu groups the playable lessons and loads each exercise with its own dependencies', () => {
  const directoryHtml = read('index.html');
  const [playable, previews] = directoryHtml.split('>Map previews</span>');
  assert.ok(previews);
  for (const file of lessons) {
    const lesson = read(file);
    const show = file.startsWith('harbour-light-show/');
    const park = file.startsWith('the-peak-show/');
    const rescue = file.startsWith('mountain-rescue/');
    const isPlayable = show || park || rescue || file.startsWith('harbour-air-taxi/');
    assert.equal(playable.includes('href="' + file + '"'), isPlayable);
    assert.equal(previews.includes('href="' + file + '"'), !isPlayable);
    assert.ok(lesson.includes(isPlayable ? '>Playable simulation<' : '>Map preview<'));
    if (!isPlayable) {
      assert.doesNotMatch(lesson, /exercise\.js/);
      continue;
    }
    assert.ok(lesson.includes(show ? 'id="performance"' : park ? 'id="park-show"' : rescue ? 'id="rescue"' : 'id="airport-market"'));
    const assets = [...lesson.matchAll(/(?:src|href)="([^"]+)\?v=[a-f0-9]+"/g)].map(m => m[1]);
    for (const asset of assets) assert.ok(read(path.join(path.dirname(file), asset)).length);
    const scripts = assets.filter(asset => asset.endsWith('.js')).map(asset => path.basename(asset));
    const expectedScripts = show ? ['pages.js', 'economics.js', 'festival.js', 'performance.js']
      : rescue ? ['pages.js','study-data.js','service.js','copy.js','regions.js','year-model.js','year-copy.js',
        'days-model.js','days-copy.js','missions.js','mission-copy.js','class-model.js','class-copy.js','classroom.js','exercise.js']
      : park ? ['pages.js', 'economics.js', 'long-show.js', 'show.js']
      : ['pages.js', 'market.js', 'market-copy.js', 'airport-region.js', 'airport-map.js', 'fare-shift.js', 'flight-window.js', 'pricing.js'];
    assert.deepEqual(scripts, expectedScripts);
    assert.ok(assets.includes(show || park || rescue ? 'exercise.css' : 'market.css'));
  }
});

test('the homepage opens the menu while old place, embedded map and shift links keep their destinations', () => {
  const html = fs.readFileSync(path.join(directory, '../../index.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  for (const [suffix, route] of [
    ['', 'dist/simulations/'], ['?lang=zh-HK', 'dist/simulations/'],
    ['?place=outdoor-lion-rock-country-park&lang=zh-CN#scene', 'dist/'],
    ['?lessonMap=1&place=study-show-1', 'dist/'], ['#challenge-mode', 'dist/']
  ]) {
    const base = 'https://example.com/harbour-dispatch/';
    const before = new URL(base + suffix);
    let after;
    const location = {href:before.href, search:before.search, hash:before.hash, replace:url => { after = new URL(url); }};
    vm.runInNewContext(script, {location, URL, URLSearchParams});
    assert.equal(after.pathname, new URL(route, base).pathname);
    assert.equal(after.hash, before.hash);
    after.searchParams.delete('v');
    assert.equal(after.search, before.search);
  }
});

function openLesson(address, gameHref, live=false) {
  const location = new URL(address);
  const fullMap = {href: new URL(gameHref, location).href};
  const frame = {dataset:{initial:'study-flight-0'}, style:{}, contentWindow:{}};
  const buttons = ['study-flight-0', 'study-parcel-2'].map(place => ({
    dataset:{place}, setAttribute(key, value){this[key] = value;}
  }));
  if (live) {
    frame.dataset.initial = 'dispatch';
    buttons.unshift({dataset:{place:'dispatch',study:'study-flight-0'},setAttribute(key, value){this[key] = value;}});
  }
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

test('the live desk uses the mapped pier crossing and restores it after a static study', () => {
  const page = openLesson('file:///C:/Teaching/index.html', 'game.html?place=study-flight-0#scene', true);
  const liveURL = page.frame.src;
  assert.equal(new URL(liveURL).searchParams.get('airTaxi'), '1');
  assert.equal(new URL(liveURL).searchParams.get('place'), 'study-flight-0');
  assert.equal(new URL(page.fullMap.href).searchParams.has('airTaxi'), false);
  page.buttons[2].onclick();
  assert.equal(new URL(page.frame.src).searchParams.has('airTaxi'), false);
  page.buttons[0].onclick();
  assert.equal(page.frame.src, liveURL);
  assert.equal(page.buttons[0]['aria-pressed'], 'true');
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
