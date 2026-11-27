'use strict';
const {randomUUID}=require('node:crypto'),terrain=require('./planet-terrain');
const commands=new Set(['planetTravelRequest','planetTravelDecision']);
const locationKey=p=>p&&[p.mapId,p.starId,p.planetId,p.hex,p.regionId||'',p.regionHex||''].join('/');
const route=terrain.route;
function notify(c,message,characterId,kind='system'){
 c.privateNotes||=[];const note={id:randomUUID(),kind,direction:characterId?'to-character':'to-gm',...(characterId?{characterId}:{}),message,createdAt:new Date().toISOString(),readAt:null};c.privateNotes.push(note);return note;
}
function begin(c,next,{kind='walk',ownerId='',duration}={}){
 const s=c.starmaps;if(s.partyJourney)throw Error('Wait for the party’s current journey to finish.');
 const {planet}=require('./campaign-planets').context(c,next),p=s.party,regional=!!next.regionId,r=route(kind==='landing'&&regional&&(p.regionId||'')!==next.regionId?next.regionHex:regional?p.regionHex:p.hex,regional?next.regionHex:next.hex,regional,planet.size),total=duration??Math.max(1.5,Math.min(120,r.distance*(regional?2:4)));
 s.partyJourney={id:randomUUID(),kind,from:structuredClone(p),to:structuredClone(next),route:r,total,remaining:total,clockAt:Date.now(),ownerId};
 s.viewEvent={id:s.partyJourney.id,kind};return s.partyJourney;
}
function onFoot(c,id){
 const s=c.starmaps,personal=s.characterWorldLocations?.[id];
 if(c.starships?.some(ship=>{const loc=ship.characterLocations?.[id];return loc&&loc.environment!=='surface'&&(loc.square!=null||loc.escapePodId);}))return null;
 if(personal)return personal.environment==='surface'?personal:null;
 const p=s.party;
 return p&&!p.awaitingLanding&&(!p.transport||p.passengers?.includes(id))?p:null;
}
function surfaceLocation(p){
 const {mapId,starId,planetId,hex,regionId='',regionHex=''}=p;
 return {environment:'surface',mapId,starId,planetId,hex,regionId,regionHex};
}
function startWalk(c,request,replace=false){
 const s=c.starmaps,id=request.characterId,from=onFoot(c,id);
 if(!from||locationKey(from)!==locationKey(request.from))throw Error('The party has moved since this request. Decline it and request a new destination.');
 const previous=s.characterJourneys?.[id];
 if(s.partyJourney||previous&&!replace)throw Error('Wait for current travel to finish.');
 const {world,planet,region}=require('./campaign-planets').target(c,request.to);
 const to=surfaceLocation(request.to),regional=!!region,key=regional?'regionHex':'hex';
 if(!terrain.validHex(to[key],regional,planet.size))throw Error('Choose a destination inside this map.');
 const record=c.characters.find(r=>r.id===id&&!r.memorial);
 if(!record)throw Error('This traveler is no longer available.');
 const speed=Number(record.character.computed?.moveSpeed??3);
 if(!Number.isFinite(speed)||speed<=0)throw Error('This character cannot walk.');
 if(previous&&locationKey(previous.to)===locationKey(to))return;
 let origin;
 if(previous){
  const {from:a,to:b}=previous.route,progress=terrain.walkFraction(previous.route,1-previous.remaining/previous.total);
  origin={q:a.q+(b.q-a.q)*progress,r:a.r+(b.r-a.r)*progress};
 }
 const path=route(from[key],to[key],regional,planet.size,origin);
 const metres=terrain.measureWalk(path,world,to.regionId,planet.size);
 const kmPerHour=8*(speed/3);
 const total=(metres/1000)*3600/kmPerHour;
 if(!Number.isFinite(total))throw Error('This walking distance is too large.');
 if(!total)throw Error('The traveler is already here.');
 (s.characterWorldLocations||={})[id]={...surfaceLocation(from),onFoot:true};
 (s.characterJourneys||={})[id]={id:request.id,to,route:path,size:planet.size,total,remaining:total,clockSeconds:require('./universe-clock').seconds(c)};
}
// Once all PCs have actually boarded this hull, its existing shared location can
// resume driving Leave Atmosphere and subsequent landings. No actor is moved here.
function regroupAboard(c,ship,arrival){
 const s=c.starmaps,party=s.party;
 if(!party||party.transport||party.mapId!==arrival.mapId||party.starId!==arrival.starId||party.planetId!==arrival.planetId)return;
 const roster=c.characters.filter(r=>!r.memorial);
 if(!roster.every(r=>{const loc=ship.characterLocations?.[r.id];return loc?.square!=null&&loc.environment!=='surface';}))return;
 Object.assign(party,{hex:arrival.hex,regionId:arrival.regionId,regionHex:arrival.regionHex,shipId:ship.id});
 for(const r of roster)if(s.characterWorldLocations[r.id]?.walkArrival===ship.id)delete s.characterWorldLocations[r.id];
}
// Only include journeys advanced by elapsed campaign time. Legacy landings and
// shared journeys still have their own timers.
function nextArrival(c){
 let next=null;
 for(const [id,trip] of Object.entries(c.starmaps?.characterJourneys||{})){
  if(!trip.id||!(trip.remaining>0)||!Number.isFinite(trip.remaining)||!onFoot(c,id)||!c.characters.some(r=>r.id===id&&!r.memorial))continue;
  if(!next||trip.remaining<next.remaining)next=trip;
 }
 for(const [id,j] of Object.entries(c.starmaps?.hoverJourneys||{})){
  const ship=c.starships.find(v=>v.id===id);
  if(ship&&j.remaining>0&&(!next||j.remaining<next.remaining)&&require('./surface-hover').capable(c,ship))next=j;
 }
 return next&&{id:next.id,remaining:next.remaining};
}
function advanceWalks(c,combat,skipping=false){
 const s=c.starmaps,clock=require('./universe-clock').seconds(c);let finished=require('./surface-hover').advance(c,combat,skipping);
 for(const [id,j] of Object.entries(s?.characterJourneys||{})){
  const elapsed=Math.max(0,clock-j.clockSeconds);j.clockSeconds=clock;
  const p=s.characterWorldLocations?.[id],traveler=c.characters.find(r=>r.id===id&&!r.memorial);
  if(!traveler||!p||!onFoot(c,id)){delete s.characterJourneys[id];finished=true;continue;}
  if(combat||!elapsed)continue;
  j.remaining=Math.max(0,Math.round((j.remaining-elapsed)*1e6)/1e6);
  const regional=!!j.to.regionId,key=regional?'regionHex':'hex';
  p[key]=j.remaining?terrain.routeHex(j.route,terrain.walkFraction(j.route,1-j.remaining/j.total),regional,j.size):j.to[key];
  if(j.remaining)continue;
  let message=(traveler.character.identity?.characterName||'Traveler')+' arrived at hex '+(Number(p[key])+1)+'.';
  let boardedShip;
  try{const ship=!s.party?.passengers?.includes(id)&&require('./planet-boarding').reconcile(c,p,id);
   if(ship){s.characterWorldLocations[id]={environment:'starship',starshipId:ship.id,walkArrival:ship.id};regroupAboard(c,ship,p);boardedShip=ship;message+=' Boarded '+ship.title+'.';}
  }catch(error){message+=' '+error.message;}
  const kind=skipping?'travel-skip-arrival':'system';
  const arrival=notify(c,message,id,kind);
  if(boardedShip)arrival.boardedShipId=boardedShip.id;
  notify(c,message,null,kind);delete s.characterJourneys[id];finished=true;
 }
 return finished;
}
function walkers(c,gm,id){
 const s=c.starmaps,rows=[];
 const vessel=!gm&&id&&c.starships?.find(ship=>ship.controlType==='pc'&&require('./surface-hover').aboard(ship,id));
 const landed=vessel&&s?.localPositions?.[vessel.id];
 const own=id&&(onFoot(c,id)||(landed?.phase==='surface'&&require('./surface-hover').publicSurface(c,landed)?landed:null));
 if(!s||s.partyJourney||(!gm&&!own))return rows;
 for(const r of c.characters||[]){
  if(r.memorial||(!gm&&r.approved===false&&r.id!==id))continue;
  const p=onFoot(c,r.id);if(!p)continue;
  if(!gm){
   if(p.mapId!==own.mapId||p.starId!==own.starId||p.planetId!==own.planetId||(p.regionId||'')!==(own.regionId||''))continue;
   const star=s.maps.find(m=>m.id===p.mapId)?.stars.find(x=>x.id===p.starId),planet=star?.system?.find(x=>x.id===p.planetId);
   if(!planet||planet.hidden||star.hidden||s.navigation?.allowed?.surface===false||star.planets?.some(x=>x.hidden&&x.name===planet.name))continue;
  }
  const j=s.characterJourneys?.[r.id],loc=surfaceLocation(p);
  const canBoard=!gm&&r.id===id&&require('./planet-boarding').canBoardAt(c,p,id);
  rows.push({...(canBoard?{canBoard:true}:{}),id:r.id,name:r.character?.identity?.characterName||'Traveler',icon:require('./token-art').character(r),...loc,...(j?{trip:{id:j.id,route:j.route,total:j.total,remaining:j.remaining}}:{})});
 }
 return rows;
}
function command(c,b,{gm,characterId,combatActive}){
 if(!commands.has(b.kind))return false;
 if(combatActive)throw Error('Finish combat before requesting surface travel.');
 const s=c.starmaps,planets=require('./campaign-planets');s.travelRequests||=[];
 if(b.kind==='planetTravelRequest'){
  if(gm||!c.characters.some(r=>r.id===characterId))throw Error('A linked player must request travel.');
  const p=onFoot(c,characterId),{region,planet}=planets.target(c,b);if(!p||p.awaitingLanding||p.mapId!==b.mapId||p.starId!==b.starId||p.planetId!==b.planetId||(p.regionId||'')!==(b.regionId||''))throw Error('Request a destination on the party’s current map.');
  if(s.partyJourney||Object.values(s.localJourneys||{}).some(j=>['ascend','descend'].includes(j.kind)))throw Error('Wait for current travel to finish.');
  if(!walkers(c,false,characterId).some(w=>w.id===characterId))throw Error('This map is unavailable for travel.');
  if(!terrain.validHex(b.hex,!!region,planet.size))throw Error('Choose a destination inside this map.');const hex=String(Number(b.hex));
  const from=surfaceLocation(p),to={...from,...(region?{regionHex:hex}:{hex})};
  startWalk(c,{id:randomUUID(),characterId,from,to},true);
  for(const old of s.travelRequests)if(old.characterId===characterId&&old.status==='pending')old.status='superseded';
 }else{
  if(!gm)throw Error('Only the GM can approve party travel.');const request=s.travelRequests.find(r=>r.id===b.requestId);if(!request||request.status!=='pending')throw Error('This request has already been resolved.');
  if(b.approve){if(Object.values(s.localJourneys||{}).some(j=>['ascend','descend'].includes(j.kind)))throw Error('Wait for current travel to finish.');startWalk(c,request);request.status='approved';}
  else request.status='declined';
  const note=c.privateNotes.find(n=>n.id===request.id);if(note)note.readAt=new Date().toISOString();notify(c,'Travel to '+request.label+' '+request.status+'.',request.characterId);
  if(b.approve)for(const other of s.travelRequests)if(other.status==='pending'&&other.characterId===request.characterId){other.status='superseded';const n=c.privateNotes.find(n=>n.id===other.id);if(n)n.readAt=new Date().toISOString();}
 }
 return true;
}
function tick(c,now,paused){
 const s=c.starmaps,j=s?.partyJourney;if(!j)return {changed:false,finished:false};const elapsed=Math.max(0,now-(j.clockAt??now));j.clockAt=now;if(paused||!elapsed)return {changed:false,finished:false};
 j.remaining=Math.max(0,j.remaining-elapsed/1000);
 if(j.remaining===0){
  // Cancel safely if a GM relocation replaced the starting location during travel.
  if(locationKey(s.party)===locationKey(j.from)){
   if(j.kind==='landing'){
    let error;try{error=require('./campaign-planets').landingError(c,j.to);}catch(e){error=e.message;}
    if(error){
     // The ship has not landed: retain the original selection/initiator and explain recovery.
     s.party={...s.party,awaitingLanding:true,landingOwnerId:j.ownerId||j.from.landingOwnerId||''};
     notify(c,'Landing could not complete: '+error,j.ownerId||null);if(j.ownerId)notify(c,'Landing could not complete: '+error,null);
     delete s.partyJourney;return {changed:true,finished:true};
    }
   }
   if(j.kind==='landing'){const p=s.localPositions[j.to.shipId];if(p)Object.assign(p,{surfaceHex:j.to.hex,regionId:j.to.regionId||'',regionHex:j.to.regionHex||''});}
   try{require('./campaign-planets').place(c,j.to);}catch(error){notify(c,'Surface travel could not complete: '+error.message);}
  }
  delete s.partyJourney;return {changed:true,finished:true};
 }
 return {changed:true,finished:false};
}
function forceAboard(c,ship,confirmed){
 const s=c.starmaps;if(!s.party||ship.controlType!=='pc')return;
 if(!confirmed)throw Error('Confirm moving the party aboard and leaving the current planet or region.');
 const maps=require('./ship-map-core'),layout=maps.buildLayout(ship.ship),pilot=c.characters.find(r=>(r.character.health?.current??1)>0);
 const seat=[...layout.footprint.entries()].flatMap(([square,cell])=>maps.definition(cell.type).bridge&&maps.operational(cell.item)?cell.stations.filter(st=>st.x===cell.column&&st.y===cell.row).map(st=>({square,station:st})):[]).find(seat=>!(c.npcRoster||[]).some(n=>n.location?.starshipId===ship.id&&n.location.square===seat.square&&n.location.mesh===seat.station.mesh));
 if(!seat||!pilot)throw Error('A free working Bridge station and conscious PC are required to relocate the party aboard.');
 const p=s.localPositions[ship.id]||{};s.localPositions[ship.id]={...p,...s.party,phase:'surface',surfaceHex:s.party.hex};
 for(const vessel of c.starships){for(const id of c.characters.map(r=>r.id))if(vessel.characterLocations?.[id])vessel.characterLocations[id].environment='surface';}
 delete s.characterWorldLocations;delete s.characterJourneys;
 require('./planet-boarding').reconcile(c,{...s.party,transport:false,awaitingLanding:false});
 const station=seat.station;
 ship.characterLocations[pilot.id]={environment:'starship',starshipId:ship.id,square:seat.square,mesh:station.mesh,stationed:true,stationSlot:station.slot??0};
 delete s.party;delete s.partyJourney;delete s.shopArrival;delete s.surfaceReturnPolicy;
 s.navigation={mode:'galaxy',allowed:{surface:true,orbit:true,system:true,galaxy:true}};s.viewEvent={id:randomUUID(),kind:'relocation'};
}
module.exports={onFoot,notify,nextArrival,advanceWalks,walkers,command,begin,tick,route,forceAboard,locationKey};
