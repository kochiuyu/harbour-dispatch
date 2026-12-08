/* Tsuen Wan Riviera Park: dated map outlines only, no pedestrian routing. */
const HarbourRivieraPark=(()=>{
  'use strict';
  const mapped=typeof module==='undefined'?HarbourRivieraParkData:require('./riviera-park-data.js');
  const id='tsuen-wan-riviera-park';
  // Open over the sports courts towards Rambler Channel; leave the western
  // coastline and views of the separate park to the north intact.
  const site={id,name:'Tsuen Wan Riviera Park',point:[-9478,8021],zoom:8,detailZoom:7.6,bearing:61,tilt:62,lookHeight:.5,
    detail:'This waterfront park beside Riviera Gardens is separate from Tsuen Wan Park. Find the natural-turf pitch, four tennis courts and the mapped full-size basketball court. Surface colours are illustrative; outlines © OpenStreetMap contributors (ODbL).'};
  const source='https://www.lcsd.gov.hk/en/parks/twrp/index.html';
  const styles={'riviera-turf-pitch':['#849d70',.009,0],'riviera-tennis-court':['#86a2a1',.009,0],
    'riviera-basketball-court':['#ac967f',.009,0]};
  const data={[id]:{bounds:mapped.bounds,chartBoundary:mapped.boundary.ring,chartAreaStroke:'#647b69',
    areas:mapped.features.map(({kind,ring})=>[kind,[ring]]),lines:[],points:[],trees:[]}};
  return {id,site,source,data,styles};
})();
if(typeof module!=='undefined')module.exports=HarbourRivieraPark;
