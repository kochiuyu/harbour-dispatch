  if(new URLSearchParams(location.search).get('museumGuide')==='1'){
    for(const site of MuseumTour.sites){
      const preset=MuseumTour.all[site.id];
      if(preset && places[site.id])places[site.id]={...places[site.id],...preset};
    }
  }
