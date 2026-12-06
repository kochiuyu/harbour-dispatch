(() => {
  'use strict';
  const languages = ['en', 'zh-HK', 'zh-CN'];
  const page = new URL(location.href);
  const pick = document.getElementById('language');
  const frame = document.getElementById('lesson-map');
  const switches = [...document.querySelectorAll('[data-place]')];
  const available = switches.map(button => button.dataset.place);
  const requested = page.searchParams.get('map');
  let place = available.includes(requested) ? requested : frame?.dataset.initial;
  const fullMap = document.getElementById('full-map');
  let saved;
  try { saved = localStorage.getItem('harbour.language'); } catch {}

  function preferred() {
    const tag = (navigator.languages || [navigator.language]).find(value => /^(en|zh)\b/i.test(value)) || 'en';
    if (!/^zh/i.test(tag)) return 'en';
    return /hant|-(hk|tw|mo)\b/i.test(tag) && !/hans/i.test(tag) ? 'zh-HK' : 'zh-CN';
  }

  function render() {
    const lang = pick.value;
    document.documentElement.lang = lang;
    const heading = document.querySelector('h1 [data-copy="' + lang + '"]').textContent;
    document.title = heading + ' · Harbour Dispatch';
    for (const a of document.querySelectorAll('[data-nav]')) {
      const url = new URL(a.href);
      url.searchParams.set('lang', lang);
      a.href = url.href;
    }
    if (!frame) return;
    for (const button of switches) button.setAttribute('aria-pressed', String(button.dataset.place === place));
    const url = new URL(fullMap.href);
    url.hash = '';
    url.searchParams.set('lang', lang);
    const selected = switches.find(button => button.dataset.place === place);
    url.searchParams.set('place', selected?.dataset.study || place);
    fullMap.href = url.href + '#scene';
    url.searchParams.set('lessonMap', '1');
    if (place === 'dispatch' && selected?.dataset.study) url.searchParams.set('airTaxi', '1');
    frame.title = heading;
    if (frame.src !== url.href) frame.src = url.href;
  }

  function replaceURL() {
    try { history.replaceState(null, '', page.href); } catch {}
  }
  window.addEventListener('message', event => {
    if (!frame || event.source !== frame.contentWindow) return;
    const localFile = location.protocol === 'file:' && (event.origin === 'null' || event.origin === 'file://');
    if (event.origin !== location.origin && !localFile) return;
    const {type, height} = event.data || {};
    if (type === 'harbour-study-height' && Number.isInteger(height) && height >= 200 && height <= 4000) {
      frame.style.height = height + 'px';
    }
  });
  for (const button of switches) button.onclick = () => {
    if (place === button.dataset.place) return;
    place = button.dataset.place;
    page.searchParams.set('map', place);
    replaceURL();
    render();
  };
  pick.onchange = () => {
    try { localStorage.setItem('harbour.language', pick.value); } catch {}
    page.searchParams.set('lang', pick.value);
    replaceURL();
    render();
  };
  pick.value = [page.searchParams.get('lang'), saved].find(value => languages.includes(value)) || preferred();
  render();
})();
