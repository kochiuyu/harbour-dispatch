/* Localize the presentation while keeping the simulator's names, IDs and saved moves canonical. */
const HarbourLanguage = (() => {
  const supported=['en','zh-HK','zh-CN'];
  const preference='harbour.language';
  const exact=new Map(), patterns=[];
  const types={n:'\\d+',k:'\\d+',m:'\\d+',t:'\\d{1,2}:\\d{2}',u:'\\d{1,2}:\\d{2}',
    p:'[−-]?HK\\$\\d+',q:'[−-]?HK\\$\\d+',code:'[\\dA-F]{6}',verb:'is|are',dir:'N|NE|E|SE|S|SW|W|NW'};
  const escape=s=>s.replace(/[.*+?^\x24{}()|[\]\\]/g,'\\$&');
  const messages=typeof module!=='undefined'&&module.exports?require('./zh.js'):HarbourMessages;
  const network=typeof module!=='undefined'&&module.exports?require('./mtr-data.js'):HarbourMtrData;
  const areas=typeof module!=='undefined'&&module.exports?require('./station-areas.js'):HarbourStationAreas;
  const highways=typeof module!=='undefined'&&module.exports?require('./highway-data.js'):HarbourHighwayData;
  const transit=typeof module!=='undefined'&&module.exports?require('./rail-paths.js'):HarbourTrackData;
  for(const [en,hk,cn] of Object.values(transit.stops)){
    exact.set(en.toLowerCase(),{'zh-HK':hk,'zh-CN':cn});
    if(en.endsWith(' Terminus'))exact.set(en.slice(0,-9).toLowerCase(),{'zh-HK':hk.replace(/總站$/,''),'zh-CN':cn.replace(/总站$/,'')});
  }
  for(const [en,hk,cn] of highways.names)exact.set(en.toLowerCase(),{'zh-HK':hk,'zh-CN':cn});
  for(const buildings of Object.values(areas.landmarks))for(const {en,hk,cn} of buildings){
    exact.set(en.toLowerCase(),{'zh-HK':hk,'zh-CN':cn});
  }
  for(const {en,hk,cn} of Object.values(network.stations)){
    exact.set(en.toLowerCase(),{'zh-HK':hk,'zh-CN':cn});
  }
  const tunnelMessages=typeof module!=='undefined'&&module.exports?require('./tunnel-guide.js').messages:
    (typeof HarbourTunnelGuide==='undefined'?[]:HarbourTunnelGuide.messages);
  for(const [source,hk,cn] of [...messages,...tunnelMessages]){
    const translations={'zh-HK':hk,'zh-CN':cn};
    if(!source.includes('{')){exact.set(source.toLowerCase(),translations);continue}
    const fields=[];
    const parts=source.split(/(\{\w+\}|\[s\])/);
    const expression=parts.map(part=>{
      if(part==='[s]')return 's?';
      if(!part.startsWith('{'))return escape(part);
      const field=part.slice(1,-1);
      fields.push(field);
      return '('+(types[field]||'.+?')+')';
    }).join('');
    patterns.push({match:new RegExp('^'+expression+'$','i'),fields,translations,
      specificity:source.replace(/\{\w+\}/g,'').length});
  }
  patterns.sort((a,b)=>b.specificity-a.specificity);
  function preferred(languages){
    for(const language of languages){
      const tag=language.toLowerCase();
      if(/^zh(?:-|$)/.test(tag)){
        if(tag.includes('hant'))return 'zh-HK';
        if(tag.includes('hans'))return 'zh-CN';
        return /-(hk|mo|tw)(-|$)/.test(tag)?'zh-HK':'zh-CN';
      }
      if(/^en(?:-|$)/.test(tag))return 'en';
    }
    return 'en';
  }
  function phrase(value,lang){
    if(lang==='en'||!value)return value;
    const hit=exact.get(value.toLowerCase());
    if(hit)return hit[lang];
    // Compose independent sentences and the game's labelled facts before matching templates.
    const sentences=value.split(/(?<=[.!?])\s+(?=[A-Za-z0-9−])/);
    if(sentences.length>1)return sentences.map(s=>phrase(s,lang)).join('');
    if(value==='.')return '。';
    if(value.endsWith('.'))return phrase(value.slice(0,-1),lang)+'。';
    if(value.includes('·'))return value.split('·').map(s=>phrase(s.trim(),lang)).join(' · ');
    for(const [separator,joiner] of [[' ↔ ',' ↔ '],[' — ',' — '],[' + ',' ＋ '],[' − ',' − ']]){
      if(value.includes(separator))return value.split(separator).map(s=>phrase(s,lang)).join(joiner);
    }
    if(/^[☆★] /.test(value))return value.slice(0,2)+phrase(value.slice(2),lang);
    if(!/[A-Za-z]/.test(value)||/^[−-]?HK\$\d+$/.test(value))return value;
    for(const {match,fields,translations} of patterns){
      const found=match.exec(value);
      if(!found)continue;
      const args=Object.fromEntries(fields.map((field,i)=>[field,phrase(found[i+1],lang)]));
      return translations[lang].replace(/\{(\w+)\}/g,(_,key)=>args[key]);
    }
    for(const [separator,joiner] of [[' and ','及'],[', ','、']]){
      if(value.includes(separator))return value.split(separator).map(s=>phrase(s,lang)).join(joiner);
    }
    return value;
  }
  let locale='en';
  const memo=new Map();
  function translate(source){
    if(locale==='en'||!source||!source.trim())return source;
    if(memo.has(source))return memo.get(source);
    const translated=source.replace(/^(\s*)([\s\S]*?)(\s*)$/,(_,before,body,after)=>
      before+phrase(body.replace(/\s+/g,' '),locale)+after);
    // Keep frequent camera headings and simulation times inexpensive during long sessions.
    if(memo.size>=3000)memo.clear();
    memo.set(source,translated);
    return translated;
  }
  const textSource=new WeakMap(), attrSource=new WeakMap();
  const attrs=['aria-label','aria-valuetext','title','alt','label'];
  const skip='script,style,[translate="no"]';
  function paintText(node){
    const last=textSource.get(node);
    const source=last&&last.shown===node.data?last.source:node.data;
    if(!source.trim())return;
    const shown=translate(source);
    if(node.data!==shown)node.data=shown;
    if(shown!==source)textSource.set(node,{source,shown});
    else textSource.delete(node);
  }
  function paintAttr(el,attr){
    const value=el.getAttribute(attr);
    if(value===null)return;
    let entries=attrSource.get(el);
    const last=entries?.get(attr);
    const source=last&&last.shown===value?last.source:value;
    const shown=translate(source);
    if(value!==shown)el.setAttribute(attr,shown);
    if(shown!==source){
      if(!entries){entries=new Map();attrSource.set(el,entries)}
      entries.set(attr,{source,shown});
    }else entries?.delete(attr);
  }
  function paint(node){
    if(node.nodeType===Node.TEXT_NODE){paintText(node);return}
    if(node.nodeType!==Node.ELEMENT_NODE||node.matches(skip))return;
    for(const attr of attrs)if(node.hasAttribute(attr))paintAttr(node,attr);
    for(const child of node.childNodes)paint(child);
  }
  let observer;
  function watch(){
    if(locale==='en')return;
    const settings={subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs};
    observer.observe(document.body,settings);
    observer.observe(document.querySelector('title'),settings);
  }
  function init(){
    const select=document.getElementById('language');
    observer=new MutationObserver(changes=>{
      for(const change of changes){
        const el=change.target.nodeType===Node.ELEMENT_NODE?change.target:change.target.parentElement;
        if(!el?.isConnected||el.closest(skip))continue;
        if(change.type==='attributes')paintAttr(el,change.attributeName);
        else if(change.type==='characterData')paintText(change.target);
        else for(const child of change.addedNodes)if(child.isConnected)paint(child);
      }
    });
    function apply(next){
      observer.disconnect();
      locale=next;memo.clear();
      document.documentElement.lang=locale;select.value=locale;
      const directory=document.getElementById('simulation-directory');
      if(directory){const link=new URL(directory.href,location.href);link.searchParams.set('lang',locale);directory.href=link.href}
      const diagram=document.querySelector('a[data-td-route]');
      if(diagram)diagram.href=HarbourHighways.diagramUrl(diagram.dataset.tdRoute,locale);
      paint(document.querySelector('title'));paint(document.body);watch();
    }
    const query=new URL(location.href).searchParams.get('lang');
    let saved;
    try{saved=localStorage.getItem(preference)}catch{}
    apply(supported.includes(query)?query:supported.includes(saved)?saved:preferred(navigator.languages||[navigator.language||'en']));
    select.onchange=()=>{
      apply(select.value);
      try{localStorage.setItem(preference,locale)}catch{}
      const url=new URL(location.href);
      url.searchParams.set('lang',locale);
      try{history.replaceState(history.state,'',url)}catch{}
    };
  }
  return {init,translate,preferred,phrase};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=HarbourLanguage;
