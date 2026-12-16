    const parkRows=[
      ['tech','Hong Kong Science Park','香港科學園','香港科学园'],
      ['baytech','Cyberport','數碼港','数码港']
    ].map(([id,...names])=>{
      const option=finderForParks.querySelector('option[value="'+id+'"]');
      const nav=$(id+'-tour'),picker=$(id+'-stop');
      if(!option||!nav||!picker)return null;
      option.translate=false;
      nav.querySelector('a')?.remove();
      return {option,names,nav,picker};
    }).filter(Boolean);
    finderForParks.firstElementChild.after(...parkRows.map(row=>row.option));
    function updateParkLinks(){
      const lang=document.documentElement.lang;
      const i=lang==='zh-HK'?1:lang==='zh-CN'?2:0;
      for(const {option,names,nav,picker} of parkRows){
        option.textContent=names[i]+[' · Overview',' · 總覽',' · 总览'][i];
        const label=names[i]+[' · Building tour',' · 建築導覽',' · 建筑导览'][i];
        picker.setAttribute('aria-label',label);
        for(const arrow of nav.querySelectorAll('[data-step]')){
          arrow.title=(arrow.dataset.step==='back'?['Previous stop','上一站','上一站']:['Next stop','下一站','下一站'])[i];
          arrow.setAttribute('aria-label',arrow.title);
        }
      }
    }
    updateParkLinks();
    new MutationObserver(updateParkLinks).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
