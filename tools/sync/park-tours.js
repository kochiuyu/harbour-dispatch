    const parkRows=[
      ['tech','Hong Kong Science Park','香港科學園','香港科学园'],
      ['baytech','Cyberport','數碼港','数码港']
    ].map(([id,...names])=>{
      const option=finderForParks.querySelector('option[value="'+id+'"]');
      const nav=$(id+'-tour'),picker=$(id+'-stop');
      if(!option||!nav||!picker)return null;
      option.translate=false;
      nav.querySelector('a')?.remove();
      const button=document.createElement('button');
      button.type='button';
      button.id=id+'-buildings';
      button.setAttribute('aria-controls',nav.id);
      button.style.cssText='flex:1 1 150px;min-height:40px;white-space:normal;padding:6px 10px;border:1px solid #99b7ac;border-radius:6px;background:#f8f5df;color:#143f37;font:600 14px/1.3 system-ui;cursor:pointer';
      function indicate(){
        button.setAttribute('aria-pressed',String(!nav.hidden));
        button.style.background=nav.hidden?'#f8f5df':'#ffdc87';
      }
      new MutationObserver(indicate).observe(nav,{attributes:true,attributeFilter:['hidden']});
      indicate();
      button.onclick=()=>{
        if(nav.hidden)focusPlace(id);
        picker.focus({preventScroll:true});
        nav.scrollIntoView({block:'nearest',inline:'nearest'});
      };
      parkLinks.append(button);
      return {option,button,names,nav,picker};
    }).filter(Boolean);
    finderForParks.firstElementChild.after(...parkRows.map(row=>row.option));
    finderForParks.parentNode.append(parkLinks);
    function updateParkLinks(){
      const lang=document.documentElement.lang;
      const i=lang==='zh-HK'?1:lang==='zh-CN'?2:0;
      for(const {option,button,names,nav,picker} of parkRows){
        option.textContent=names[i]+[' · Overview',' · 總覽',' · 总览'][i];
        button.textContent=names[i]+[' · Building tour',' · 建築導覽',' · 建筑导览'][i];
        picker.setAttribute('aria-label',button.textContent);
        for(const arrow of nav.querySelectorAll('[data-step]')){
          arrow.title=(arrow.dataset.step==='back'?['Previous stop','上一站','上一站']:['Next stop','下一站','下一站'])[i];
          arrow.setAttribute('aria-label',arrow.title);
        }
      }
    }
    updateParkLinks();
    new MutationObserver(updateParkLinks).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
