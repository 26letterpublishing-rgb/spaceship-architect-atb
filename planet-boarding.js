'use strict';
const maps=require('./ship-map-core'),terrain=require('./planet-terrain');
function atShip(c,ship,party=c.starmaps?.party){
 const p=c.starmaps?.localPositions?.[ship?.id];
 return !!(party&&!party.transport&&!party.awaitingLanding&&p?.phase==='surface'&&p.mapId===party.mapId&&p.starId===party.starId&&p.planetId===party.planetId&&String(p.surfaceHex)===String(party.hex)&&(p.regionId||'')===(party.regionId||'')&&(!p.regionId||String(p.regionHex)===String(party.regionHex)));
}
function landedAirlock(c,ship,unit,body){
 const s=c.starmaps,p=s?.localPositions?.[ship?.id],loc=ship?.characterLocations?.[unit?.characterId];
 const hatch=ship?.ship.airlocks?.find(a=>a.id===body.airlockId);
 if(p?.phase!=='surface'||p.surfaceHex==null||s.hoverJourneys?.[ship.id]||s.localJourneys?.[ship.id]||s.partyJourney)
  throw Error('Wait until the ship is parked on the surface.');
 if(body.site && !['mapId','starId','planetId','surfaceHex','regionId','regionHex'].every(k=>String(body.site[k]??'')===String(p[k]??'')))
  throw Error('The ship has moved. Select the airlock again.');
 if(!hatch||!loc||loc.square==null||loc.environment==='surface'||loc.escapePodId||unit?.location?.starshipId!==ship.id||unit.currentHp<=0||ship.characterWalks?.[unit.characterId])
  throw Error('Stop at the airlock or operate a working Bridge station.');
 const atHatch=loc.square===hatch.square;
 if(!atHatch&&!require('./ship-breaches').canRemote(ship,unit))throw Error('Stand at this airlock or operate a working Bridge station.');
 const open=p.openGroundAirlocks||[];
 switch(body.landedAction){
  case 'open':
   if(!open.includes(hatch.id))p.openGroundAirlocks=[...open,hatch.id];
   return 'Airlock open on the surface.';
  case 'close':
   p.openGroundAirlocks=open.filter(id=>id!==hatch.id);
   return 'Airlock closed.';
  case 'leave':
   if(!atHatch||!open.includes(hatch.id))throw Error('Stand at this open airlock to leave the ship.');
   if(loc.carriedBy||loc.carryingId)throw Error('Set the carried character down before leaving.');
   (s.characterWorldLocations||={})[unit.characterId]={environment:'surface',onFoot:true,mapId:p.mapId,starId:p.starId,planetId:p.planetId,hex:String(p.surfaceHex),regionId:p.regionId||'',regionHex:p.regionId?String(p.regionHex):''};
   ship.characterLocations[unit.characterId]={environment:'surface',planetId:p.planetId,starshipId:'',square:null,mesh:4,stationed:false};
   return 'You left the ship.';
  default: throw Error('Choose an airlock action.');
 }
}
function terrainAt(c,ship){
 const p=c.starmaps?.localPositions?.[ship.id];if(p?.phase!=='surface')return null;
 const star=c.starmaps.maps.find(m=>m.id===p.mapId)?.stars.find(s=>s.id===p.starId),planet=star?.system?.find(o=>o.id===p.planetId),world=star?.surfaces?.[p.planetId];if(!planet)return null;
 const region=p.regionId&&world?.regions?.[p.regionId],chart=region||world,key=region?p.regionHex:p.surfaceHex;
 return terrain.terrain(chart?.seed||planet.id,region?region.type:planet.variant,chart?.hexes,!!region,region?.uniform,planet.size)[Number(key)]||planet.variant;
}
function plannedArrivals(c,ship,ids){
 const arrivals=[];
 if(ship){
  const layout=maps.buildLayout(ship.ship),airlock=ship.ship.airlocks?.find(a=>layout.hull.has(a.square)),origin=airlock?.square??[...layout.hull][0],columns=maps.gridColumns(ship.ship);
  const distance=s=>Math.abs(s%columns-origin%columns)+Math.abs(Math.floor(s/columns)-Math.floor(origin/columns));
  const squares=[...layout.hull].filter(s=>!layout.footprint.get(s)?.blocked).sort((a,b)=>distance(a)-distance(b)||a-b);
  for(const id of ids){
   const old=ship.characterLocations?.[id];if(old&&old.environment!=='surface'&&old.square!=null)continue;
   let destination;
   for(const square of squares){const cell=layout.footprint.get(square);for(const mesh of [4,3,5,1,7,0,2,6,8]){
    if(cell?.stations.some(s=>s.x===cell.column&&s.y===cell.row&&s.mesh===mesh))continue;
    const busy=Object.entries(ship.characterLocations||{}).filter(([other,l])=>other!==id&&l.environment!=='surface'&&l.square===square&&l.mesh===mesh).length+(c.npcRoster||[]).filter(n=>n.location?.starshipId===ship.id&&n.location.square===square&&n.location.mesh===mesh).length+arrivals.filter(a=>a.location.square===square&&a.location.mesh===mesh).length;
    if(busy<2){destination={environment:'starship',starshipId:ship.id,square,mesh,stationed:false,stationSlot:null};break;}
   }if(destination)break;}
   if(!destination)return null;
   arrivals.push({id,location:destination});
  }
 }
 return arrivals;
}
function canBoardAt(c,position,id){
 const s=c.starmaps;
 if(!position||s.partyJourney)return false;
 const ship=c.starships.find(v=>v.controlType==='pc'&&atShip(c,v,position));
 if(!ship||s.hoverJourneys?.[ship.id]||s.localJourneys?.[ship.id]||
    !require('./surface-hover').publicSurface(c,s.localPositions[ship.id]))return false;
 return Boolean(plannedArrivals(c,ship,[id])?.length);
}
function reconcile(c,party,characterId){
 if(!party||party.transport||party.awaitingLanding)return;
 const ids=characterId?[characterId]:(c.characters||[]).map(r=>r.id).filter(id=>!c.starmaps.characterWorldLocations?.[id]);
 // Ships acquired during a surface-start adventure arrive with the party.
 if(!characterId)for(const vessel of c.starships.filter(s=>s.controlType==='pc'))if(!c.starmaps.localPositions?.[vessel.id]){const star=c.starmaps.maps.find(m=>m.id===party.mapId)?.stars.find(s=>s.id===party.starId),planet=star?.system?.find(p=>p.id===party.planetId);if(planet){c.starmaps.localPositions||={};c.starmaps.localPositions[vessel.id]={mapId:party.mapId,starId:party.starId,planetId:party.planetId,q:planet.q,r:planet.r,phase:'surface',surfaceHex:party.hex,regionId:party.regionId||'',regionHex:party.regionHex};}}
 const ship=c.starships.find(s=>s.controlType==='pc'&&atShip(c,s,party));
 const arrivals=plannedArrivals(c,ship,ids);
 if(!arrivals)throw Error('There is not enough free interior space for the party to board. Free space near the airlock first.');
 for(const s of c.starships){s.characterLocations||={};for(const id of ids){
  if(s===ship)continue;
  if(s.crewCharacterIds?.includes(id)||s.characterLocations[id]){s.characterLocations[id]={environment:'surface',planetId:party.planetId,starshipId:'',square:null,mesh:4,stationed:false};delete (s.characterWalks||{})[id];}
 }}
 if(ship){for(const a of arrivals){ship.characterLocations[a.id]=a.location;delete (ship.characterWalks||{})[a.id];}ship.crewCharacterIds=[...new Set([...(ship.crewCharacterIds||[]),...ids])];party.shipId=ship.id;}
 return ship;
}
function startExplore(c){
 const map=c.starmaps.maps[0],star=map.stars[0],planet=star.system.find(p=>p.kind==='planet'),world=star.surfaces[planet.id],ship=c.starships.find(s=>s.controlType==='pc');if(!ship)return;
 const hex=String(Object.keys(world.regions)[0]),{row,column}=terrain.cell(hex,false,planet.size),shipHex=terrain.hexAt(Math.min(terrain.dimensions(false,planet.size).width-1,column+5),row,false,planet.size);
 world.hexes[shipHex]={terrain:'temperate',label:'Starship Landing Field',description:'Your working starship is parked here. Walk here to board at its airlock.'};
 c.starmaps.localPositions||={};c.starmaps.localPositions[ship.id]={mapId:map.id,starId:star.id,planetId:planet.id,q:planet.q,r:planet.r,phase:'surface',surfaceHex:shipHex};
 require('./campaign-planets').place(c,{mapId:map.id,starId:star.id,planetId:planet.id,hex,regionId:'',regionHex:'82',shipId:ship.id,transport:false});
}
// Fresh Explore rooms use real individual positions; saved campaigns never pass through here.
function seedExploreWalkers(c){
 const p=c.starmaps.party,ship=c.starships.find(s=>s.id===p.shipId);
 const {planet}=require('./campaign-planets').context(c,p);
 const star=c.starmaps.maps.find(m=>m.id===p.mapId).stars.find(s=>s.id===p.starId);
 const world=star.surfaces[p.planetId],landing=c.starmaps.localPositions[ship.id].surfaceHex;
 const {row,column}=terrain.cell(landing,false,planet.size);
 const direction=column>=3?-1:1;
 const offset=n=>terrain.hexAt(column+n*direction,row,false,planet.size);
 const destination=offset(1);
 const starts=[offset(2),offset(3)];
 for(const hex of [destination,...starts])world.hexes[hex]={...world.hexes[hex],terrain:'temperate'};
 const locations=c.starmaps.characterWorldLocations||={};
 c.characters.slice(0,2).forEach((pc,i)=>{
   locations[pc.id]={environment:'surface',onFoot:true,mapId:p.mapId,starId:p.starId,planetId:p.planetId,hex:starts[i],regionId:'',regionHex:''};
   reconcile(c,locations[pc.id],pc.id);
 });
 c.universeClock={...c.universeClock,sessionActive:true,paused:false};
}
module.exports={atShip,canBoardAt,landedAirlock,terrainAt,reconcile,startExplore,seedExploreWalkers};
