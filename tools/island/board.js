      if(typeof window.createHarbourOrbit==='function'&&document.documentElement.dataset.page==='explorer'){
        const labels=[['Ride tram','Pause','Resume','Exit'],['乘搭電車','暫停','繼續','離開'],['乘坐电车','暂停','继续','退出']][lang];
        document.getElementById('island-board')?.remove();
        const ride=document.createElement('button');
        ride.id='island-board';ride.textContent=labels[0];
        document.getElementById('scene').append(ride);ride.type='button';
        ride.onclick=()=>{
          const ids=tramRouteById.get(route||'4007/2');
          const terminal=i=>tramTerminal(ids.at(i),0);
          let candidates=R.services.filter(s=>s.mode==='tram');
          if(route||!stop)candidates=candidates.filter(s=>s.origin===terminal(0)&&s.dest===terminal(-1));
          let best=Infinity,service,index=0;
          const [x,z]=stop?tramPoint(stop):[0,0];
          for(const s of candidates)for(const [i,[id,d]] of s.stops.entries()){
            const p=R.point(s.track,d),score=stop?Math.hypot(p.x-x,p.z-z):i;
            if(score<best){best=score;service=s;index=i}
          }
          if(!service)return;
          const scene=document.getElementById('scene');
          scene.islandRequest={service,index,labels,key:selected,routeLabel:tramCopy.route[lang]};
          const view=document.getElementById('view-3d');
          if(view.getAttribute('aria-pressed')!=='true')view.click();
          scene.dispatchEvent(new Event('islandride'));
          scene.scrollIntoView({block:'center'});
        };
      }
