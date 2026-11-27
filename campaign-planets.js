'use strict';
const terrain=require('./planet-terrain'),maps=require('./ship-map-core'),{randomUUID}=require('node:crypto');
const commands=new Set(['planetNpcMarker','planetType','planetPosition','planetPaint','planetHex','planetRegion','planetStart','planetMoveParty','planetLand','planetShop','planetRegenerate']);
const text=(v,max=5000)=>String(v||'').trim().slice(0,max);
function positiveDistance(metres){
 if(!Number.isFinite(metres)||metres<=0)throw Error('Hex distance must be a positive number of metres.');
 return metres;
}
function checkRegionDistance(metres,parentMetres){
 if(metres==null)return;
 positiveDistance(metres);
 if(metres>positiveDistance(parentMetres??terrain.defaultSurfaceMetres)/2)throw Error('Region hex distance cannot exceed half its parent surface hex distance.');
}
const state=c=>require('./campaign-navigation').state(c);
function context(c,b){const s=state(c),map=s.maps.find(m=>m.id===b.mapId),star=map?.stars.find(x=>x.id===b.starId),planet=star?.system?.find(p=>p.id===b.planetId&&p.kind==='planet'&&!p.destroyedAt);if(!planet)throw Error('Choose an intact planet.');return {s,map,star,planet};}
function surface(star,planet){star.surfaces||={};return star.surfaces[planet.id]||={seed:planet.id,size:planet.size||'large',gridVersion:2,hexes:{},regions:{}};}
function normalizeWorld(raw,seed,size='large',variant='temperate',standaloneRegion=false){
 raw=raw?.gridVersion===2?raw:require('./planet-grid-migration').resize({...raw,seed:raw?.seed||seed},variant).world;size=raw.size||size;
 const clean=(source,region=false)=>({seed:text(source?.seed,120)||seed,...(source?.arrivalContent?{arrivalContent:require('./content-arrivals').normalize(source.arrivalContent)}:{}),hexes:Object.fromEntries(Object.entries(source?.hexes||{}).filter(([key])=>terrain.validHex(key,region,size)).slice(0,terrain.count(region,size)).map(([key,h])=>[String(Number(key)),{...(!region&&h?.hexDistanceMetres!=null?{hexDistanceMetres:positiveDistance(h.hexDistanceMetres)}:{}),...(terrain.types.includes(h?.terrain)?{terrain:h.terrain}:{}),label:text(h?.label,80),description:text(h?.description),gmNotes:text(h?.gmNotes),city:!!h?.city,...(h?.landingStrip===true?{landingStrip:true}:{}),...(h?.npcMarkers?{npcMarkers:require('./planet-npc-markers').normalize(h.npcMarkers)}:{}),...(h?.arrivalContent?{arrivalContent:require('./content-arrivals').normalize(h.arrivalContent)}:{}),...(h?.attachments?{attachments:require('./planet-attachments').normalize(h.attachments)}:{}),...(h?.shop?{shop:require('./campaign-shops').normalize({...h.shop,active:false})}:{})}]))});
 const world={...clean(raw),...(raw?.hexDistanceMetres!=null?{hexDistanceMetres:positiveDistance(raw.hexDistanceMetres)}:{}),size,gridVersion:2,...(raw.legacyGrid?{legacyGrid:structuredClone(raw.legacyGrid)}:{}),...(raw.resizeBackup?{resizeBackup:structuredClone(raw.resizeBackup)}:{})};world.description=text(raw?.description);world.regions={};
 for(const [key,r]of Object.entries(raw?.regions||{}).filter(([k])=>terrain.validHex(k,false,size)).slice(0,terrain.count(false,size)))world.regions[String(Number(key))]={...clean(r,true),...(r?.hexDistanceMetres!=null?{hexDistanceMetres:positiveDistance(r.hexDistanceMetres)}:{}),name:text(r?.name,80)||'Region',uniform:r?.uniform===true,type:terrain.types.includes(r?.type)?r.type:'temperate'};
 if(!standaloneRegion)for(const [key,r] of Object.entries(world.regions))checkRegionDistance(r.hexDistanceMetres,terrain.surfaceMetres(world,key));
 return world;
}
function target(c,b){const ctx=context(c,b),world=surface(ctx.star,ctx.planet);if(b.regionId&&!terrain.validHex(b.regionId,false,ctx.planet.size))throw Error('Choose a valid region.');const region=b.regionId&&Object.hasOwn(world.regions,b.regionId)&&world.regions[b.regionId];if(b.regionId&&!region)throw Error('This region no longer exists.');return {...ctx,world,region,chart:region||world};}
function hexKey(value,region,size){if(!terrain.validHex(value,!!region,size))throw Error('Choose a hex inside this map.');return String(Number(value));}
function place(c,next,{prompt=true}={}){
 const s=state(c),before=s.party;s.visitedPlanets||=[];const visited=[next.mapId,next.starId,next.planetId].join('/');if(!s.visitedPlanets.includes(visited))s.visitedPlanets.push(visited);
 const ctx=target(c,next),chart=ctx.region||ctx.world,key=next.regionId?next.regionHex:next.hex;
 const visit=[next.mapId,next.starId,next.planetId,next.hex,next.regionId||'',next.regionHex||''].join('/');
 const old=before&&[before.mapId,before.starId,before.planetId,before.hex,before.regionId||'',before.regionHex||''].join('/');
 if(visit!==old||before?.awaitingLanding&&!next.awaitingLanding){delete s.shopArrival;const shop=chart.hexes[key]?.shop;if(prompt&&shop)s.shopArrival={id:randomUUID(),visit,shop:structuredClone(shop),label:chart.hexes[key].label||ctx.planet.name};}
 if(next.shipId&&!next.transport&&s.localPositions[next.shipId]){const p=s.localPositions[next.shipId];if(p.surfaceHex===undefined&&!next.awaitingLanding)Object.assign(p,{surfaceHex:next.hex,regionId:next.regionId||'',regionHex:next.regionHex});}
 require('./planet-boarding').reconcile(c,next);s.party={...next};
 s.navigation={mode:'surface',mapId:next.mapId,starId:next.starId,planetId:next.planetId,regionId:next.regionId||'',allowed:{surface:true,orbit:false,system:false,galaxy:false}};
 ctx.star.hidden=false;ctx.planet.hidden=false;for(const p of ctx.star.planets||[])if(p.name===ctx.planet.name)p.hidden=false;
}
function arrival(c,ship,{ownerId,transport=false,passengers=[]}={}){
 const s=state(c),p=s.localPositions[ship.id];if(!p)return;
 const prior=s.party?.planetId===p.planetId?s.party:null,{planet}=context(c,p),d=terrain.dimensions(false,planet.size),fallback=terrain.validHex('315',false,planet.size)?'315':terrain.hexAt(Math.floor(d.width/2),Math.floor(d.height/2),false,planet.size);
 s.surfaceReturnPolicy||=structuredClone(s.navigation);
 place(c,{mapId:p.mapId,starId:p.starId,planetId:p.planetId,hex:prior?.hex||fallback,regionId:prior?.regionId||'',regionHex:prior?.regionHex||'82',shipId:ship.id,transport,passengers,landingOwnerId:ownerId||'',awaitingLanding:!transport},{prompt:transport});
}
function depart(c,ship){const s=state(c);
 if(s.party?.transport)for(const id of s.party.passengers||[]){
  const loc=ship.characterLocations?.[id];
  if(s.characterWorldLocations?.[id]?.onFoot&&loc?.square!=null&&loc.environment!=='surface'){
   delete s.characterWorldLocations[id];delete (s.characterJourneys||{})[id];
  }
 }
 delete s.party;delete s.shopArrival;s.navigation={...(s.surfaceReturnPolicy||{}),mode:'orbit',mapId:s.localPositions[ship.id].mapId,starId:s.localPositions[ship.id].starId,planetId:s.localPositions[ship.id].planetId,allowed:{surface:true,orbit:true,system:true,galaxy:true}};delete s.surfaceReturnPolicy;}
function canLaunch(c,ship){if(!ship)return false;require('./campaign-starmaps').travelRoom(c);return ship.currentHullHp>0&&!ship.destroyedAt&&maps.propulsion(ship).moveSpeed>0&&maps.capabilities(ship).some(x=>['hover','aerofoil'].includes(x.key)&&x.available)&&ship.ship.sicInventory.some(i=>maps.definition(i.type).landing&&maps.operational(i)&&(maps.definition(i.type).landing==='aerofoil'||!i.impaired)&&ship.ship.placements.some(p=>p.sicId===i.id))&&require('./ship-power').output(ship,require('./campaign-starmaps').travelRoom(c).units).en>=require('./ship-power').demand(ship);}
// A regional strip is one physical site, displayed on its parent surface hex.
function landingSite(world,hex){
 const key=String(hex),region=world?.regions?.[key],children=Object.entries(region?.hexes||{}).filter(([,h])=>h.landingStrip===true);
 if(children.length>1||children.length&&world?.hexes?.[key]?.landingStrip)throw Error('Only one Landing Strip is allowed per surface hex and Region.');
 if(children.length)return {hex:key,regionId:key,regionHex:children[0][0]};
 return world?.hexes?.[key]?.landingStrip?{hex:key,regionId:'',regionHex:''}:null;
}
function sameLandingSite(a,b){return !!a&&String(a.hex)===String(b.hex)&&String(a.regionId||'')===String(b.regionId||'')&&(!a.regionId||String(a.regionHex)===String(b.regionHex));}
function landingError(c,destination){
 const ship=c.starships.find(s=>s.id===destination.shipId);
 if(!ship)return 'The landing ship is unavailable. Select a valid ship before landing.';
 if(!canLaunch(c,ship))return 'Restore the ship hull, power, thrusters and landing equipment, then select a landing site again.';
 const {star,planet}=context(c,destination);
 if(maps.requiresLandingStrip(ship)&&!sameLandingSite(landingSite(star.surfaces?.[planet.id],destination.hex),destination))return 'This ship requires a Landing Strip. Select a marked strip, ask the GM to mark one, or restore eligible Hover Generators.';
 return '';
}
function command(c,b,auth){
 if(!commands.has(b.kind))return false;
 const {gm,characterId,combatActive}=auth;
 if(!gm&&b.kind!=='planetLand')throw Error('Only the GM may edit maps or move the party.');
 const {s,map,star,world,chart,region,planet}=target(c,b),size=planet.size;
 if(b.expectedSize&&b.expectedSize!==size)throw Error('This planet was resized. Reopen the map and try again.');
 if(b.kind==='planetNpcMarker')require('./planet-npc-markers').command(chart,b,value=>hexKey(value,region,size));
 if(b.kind==='planetType'){
  if(!terrain.types.includes(b.terrain))throw Error('Choose a planet type.');
  if(b.size!==undefined&&!Object.hasOwn(terrain.sizes,b.size))throw Error('Choose a planet size.');
  if(b.hexDistanceMetres!==undefined){
   const metres=b.hexDistanceMetres===null?terrain.defaultSurfaceMetres:positiveDistance(b.hexDistanceMetres);
   for(const [key,r] of Object.entries(world.regions))checkRegionDistance(r.hexDistanceMetres,world.hexes[key]?.hexDistanceMetres??metres);
  }
  if(b.size&&b.size!==size)require('./planet-grid-migration').changeSize(c,map,star,planet,b.size,b.confirmResize===true);
  if(b.hexDistanceMetres===null)delete surface(star,planet).hexDistanceMetres;
  else if(b.hexDistanceMetres!==undefined)surface(star,planet).hexDistanceMetres=b.hexDistanceMetres;
  if(b.description!==undefined)surface(star,planet).description=text(b.description);
  if(b.name!==undefined){const old=planet.name;planet.name=text(b.name,80)||'Unnamed Planet';for(const p of star.planets||[])if(p.name===old)p.name=planet.name;}
  planet.variant=b.terrain;
 }
 if(b.kind==='planetPosition'){
  if(combatActive)throw Error('End the encounter before repositioning planets.');
  if(!Number.isInteger(b.q)||!Number.isInteger(b.r)||Math.abs(b.q)>10000||Math.abs(b.r)>10000)throw Error('Choose a valid system hex.');
  planet.q=b.q;planet.r=b.r;
  for(const p of Object.values(s.localPositions||{}))if(p.mapId===map.id&&p.starId===star.id&&p.planetId===planet.id&&p.phase!=='system'){p.q=b.q;p.r=b.r;}
 }
 if(b.kind==='planetRegenerate')chart.seed=randomUUID();
 if(b.kind==='planetPaint'){
  if(!Array.isArray(b.edits)||!b.edits.length||b.edits.length>(terrain.count(region,size)))throw Error('Choose a valid terrain stroke.');
  const seen=new Set(),edits=b.edits.map(edit=>{const key=hexKey(edit.hex,region,size);if(seen.has(key))throw Error('A stroke contains duplicate hexes.');seen.add(key);if(edit.landingStrip!==undefined){if(typeof edit.landingStrip!=='boolean')throw Error('Choose a Landing Strip brush.');return {key,landingStrip:edit.landingStrip,expectedLandingStrip:edit.expectedLandingStrip,landingRegionHex:edit.landingRegionHex};}if(edit.city!==undefined){if(typeof edit.city!=='boolean')throw Error('Choose a city brush.');if(edit.expectedCity!==undefined&&!!chart.hexes[key]?.city!==edit.expectedCity)throw Error('This landmark has changed since the stroke.');return {key,city:edit.city};}if(edit.terrain!==''&&!terrain.types.includes(edit.terrain))throw Error('Choose a terrain type.');if(edit.expected!==undefined&&(chart.hexes[key]?.terrain||'')!==edit.expected)throw Error('This terrain has changed since the stroke. Paint it again instead.');return {key,terrain:edit.terrain};});
  // Validate the entire stroke before changing any authored hex.
  if(edits.some(e=>e.landingStrip!==undefined)){
   if(edits.some(e=>e.landingStrip===undefined))throw Error('Paint one kind of landmark at a time.');
   const candidate=structuredClone(world),target=region?candidate.regions[b.regionId]:candidate;
   for(const e of edits){
    const current=region?(target.hexes[e.key]?.landingStrip?{regionHex:e.key}:null):landingSite(candidate,e.key);
    if(e.expectedLandingStrip!==undefined&&Boolean(current)!==e.expectedLandingStrip)throw Error('This Landing Strip changed since the stroke.');
    if(region){
     if(e.landingStrip&&candidate.hexes[b.regionId]?.landingStrip)throw Error('This surface hex already has a Landing Strip. Erase it before placing one in its Region.');
     if(e.landingStrip&&Object.entries(target.hexes).some(([k,h])=>k!==e.key&&h.landingStrip))throw Error('Only one Landing Strip is allowed per Region. Erase the existing strip first.');
     target.hexes[e.key]={...target.hexes[e.key],landingStrip:e.landingStrip};
    }else{
     const child=e.landingRegionHex!==undefined&&e.landingRegionHex!==''?hexKey(e.landingRegionHex,true,size):current?.regionId?current.regionHex:null;
     if(e.landingStrip&&current?.regionId&&e.landingRegionHex===undefined)throw Error('This hex already represents its Region Landing Strip.');
     if(child!==null){
      const r=candidate.regions[e.key];if(!r)throw Error('The Landing Strip Region no longer exists.');
      if(e.landingStrip&&(candidate.hexes[e.key]?.landingStrip||Object.entries(r.hexes).some(([k,h])=>k!==child&&h.landingStrip)))throw Error('Only one Landing Strip is allowed per surface hex and Region.');
      if(current?.regionId&&current.regionHex!==child)throw Error('This Landing Strip changed since the stroke.');
      r.hexes[child]={...r.hexes[child],landingStrip:e.landingStrip};
     }else candidate.hexes[e.key]={...candidate.hexes[e.key],landingStrip:e.landingStrip};
    }
   }
   world.hexes=candidate.hexes;world.regions=candidate.regions;return true;
  }
  for(const edit of edits){const next={...chart.hexes[edit.key]};if(edit.city!==undefined)next.city=edit.city;else if(edit.terrain)next.terrain=edit.terrain;else delete next.terrain;if(Object.keys(next).length)chart.hexes[edit.key]=next;else delete chart.hexes[edit.key];}
 }
 if(b.kind==='planetHex'){
  const key=hexKey(b.hex,region,size),old=chart.hexes[key]||{},next={...old};
  if(b.hexDistanceMetres!==undefined){
   if(region)throw Error('Set the distance for all hexes in this Region in Edit Region.');
   const metres=b.hexDistanceMetres===null?null:positiveDistance(b.hexDistanceMetres);
   checkRegionDistance(world.regions[key]?.hexDistanceMetres,metres??world.hexDistanceMetres);
   if(metres===null)delete next.hexDistanceMetres;else next.hexDistanceMetres=metres;
  }
  if(b.terrain!==undefined){if(b.terrain&&!terrain.types.includes(b.terrain))throw Error('Choose a terrain type.');if(b.terrain)next.terrain=b.terrain;else delete next.terrain;}
  for(const prop of ['label','description','gmNotes'])if(b[prop]!==undefined)next[prop]=text(b[prop],prop==='label'?80:5000);
  if(b.city!==undefined)next.city=!!b.city;
  if(b.landingStrip!==undefined)throw Error('Use the Landing Strip or Erase Landing Strip map brush.');
  if(b.shopFile){if(b.shopFile.format!=='sa2shop'||b.shopFile.version!==1)throw Error('Choose a Save Shop file.');next.shop=require('./campaign-shops').normalize(b.shopFile.shop);next.shop.active=false;}
  if(b.shopId){const shop=require('./campaign-shops').state(c).list.find(x=>x.id===b.shopId);if(!shop)throw Error('Choose an existing shop.');next.shop=structuredClone(shop);next.shop.active=false;}
  if(b.removeShop)delete next.shop;
  if(b.attachments!==undefined)next.attachments=require('./planet-attachments').normalize(b.attachments);
  chart.hexes[key]=next;
 }
 if(b.kind==='planetRegion'){
  if(region)throw Error('Regions cannot contain further regions.');const key=hexKey(b.hex,false,size);
  checkRegionDistance(b.hexDistanceMetres,terrain.surfaceMetres(world,key));
  if(!world.regions[key]){if(Object.keys(world.regions).length>=terrain.count(false,size))throw Error('This planet already has a region for every hex.');world.regions[key]={name:text(b.name,80)||'New Region',seed:planet.id+'/'+key,type:terrain.terrain(world.seed,planet.variant,world.hexes,false,false,size)[Number(key)],uniform:true,hexes:{}};}
  else if(b.name!==undefined)world.regions[key].name=text(b.name,80)||'Region';
  if(b.hexDistanceMetres===null)delete world.regions[key].hexDistanceMetres;
  else if(b.hexDistanceMetres!==undefined)world.regions[key].hexDistanceMetres=b.hexDistanceMetres;
 }
 if(b.kind==='planetStart'||b.kind==='planetMoveParty'){
  if(combatActive)throw Error('End the encounter before relocating the party.');
  const hex=hexKey(region?b.regionId:b.hex,false,size),regionHex=region?hexKey(b.hex,true):'82';
  delete s.partyJourney;const next={mapId:b.mapId,starId:b.starId,planetId:planet.id,hex,regionId:region?b.regionId:'',regionHex,...(s.party?.planetId===planet.id?{shipId:s.party.shipId,transport:s.party.transport,passengers:s.party.passengers}:{})};
  for(const id of Object.keys(s.localJourneys||{}))if(c.starships.find(x=>x.id===id)?.controlType==='pc')delete s.localJourneys[id];
  if(b.kind==='planetStart'){s.startingSurface=structuredClone(next);delete s.surfaceReturnPolicy;}
  place(c,next);
 }
 if(b.kind==='planetLand'){
  if(combatActive)throw Error('Finish the encounter before selecting a landing site.');
  const p=s.party;if(!p?.awaitingLanding||p.planetId!==planet.id||p.starId!==b.starId||p.mapId!==b.mapId||region)throw Error('There is no landing site to select here.');
  if(!gm&&p.landingOwnerId!==characterId)throw Error('The player who began descent selects the landing hex.');
  const hex=hexKey(b.hex,false,size),destination={...p,hex,regionId:'',regionHex:'',...(landingSite(world,hex)||{}),awaitingLanding:false,landingOwnerId:''},error=landingError(c,destination);if(error)throw Error(error);require('./planet-travel').begin(c,destination,{kind:'landing',ownerId:characterId,duration:4});
 }
 if(b.kind==='planetShop'){
  const a=s.shopArrival;if(!a||a.id!==b.arrivalId)throw Error('This arrival prompt has already been handled.');
  if(b.open){const shops=require('./campaign-shops'),shop=structuredClone(a.shop),previous=shops.state(c).list.find(x=>x.id===shop.id),activatedHere=!previous?.active||previous?.planetArrival;shop.active=true;shops.manage(c,{operation:'save',shop});if(activatedHere)shops.state(c).list.find(x=>x.id===shop.id).planetArrival=true;}
  delete s.shopArrival;
 }
 return true;
}
function project(s,gm){
 for(const map of s.maps)for(const star of map.stars)for(const world of Object.values(star.surfaces||{})){delete world.legacyGrid;delete world.resizeBackup;}
 if(gm)return s;
 delete s.startingSurface;delete s.surfaceReturnPolicy;delete s.shopArrival;
 for(const map of s.maps)for(const star of map.stars){
  const ids=new Set((star.system||[]).filter(p=>p.kind==='planet').map(p=>p.id));
  for(const [id,world]of Object.entries(star.surfaces||{})){
   delete world.arrivalContent;for(const r of Object.values(world.regions||{}))delete r.arrivalContent;
   if(!ids.has(id)){delete star.surfaces[id];continue;}
   const clean=hexes=>Object.fromEntries(Object.entries(hexes||{}).map(([key,h])=>[key,Object.fromEntries(['terrain','label','description','city','landingStrip','npcMarkers'].filter(k=>h[k]!==undefined).map(k=>[k,h[k]]))]));
   // Public parent marker describes the same regional site without disclosing
   // the inactive Region's coordinates or other authored details.
   for(const [key,r]of Object.entries(world.regions||{}))if(Object.values(r.hexes||{}).some(h=>h.landingStrip===true))world.hexes[key]={...world.hexes[key],landingStrip:true};
   world.hexes=clean(world.hexes);
   for(const [key,r]of Object.entries(world.regions||{})){
    // Send the active region only; all other regions are small directory entries.
    if([s.aboardSurface,s.party].some(p=>p?.planetId===id&&p.regionId===key))r.hexes=clean(r.hexes);
    else world.regions[key]={name:r.name};
   }
  }
 }
 return s;
}
function resetModule(s,ships=[]){
 delete s.party;delete s.partyJourney;delete s.hoverJourneys;delete s.characterJourneys;delete s.travelRequests;delete s.viewEvent;delete s.visitedPlanets;delete s.shopArrival;delete s.surfaceReturnPolicy;
 if(s.startingSurface){
  s.party=structuredClone(s.startingSurface);s.navigation={mode:'surface',mapId:s.party.mapId,starId:s.party.starId,planetId:s.party.planetId,regionId:s.party.regionId||'',allowed:{surface:true,orbit:false,system:false,galaxy:false}};
  delete s.party.passengers;delete s.party.transport;delete s.party.shipId;
  const star=s.maps.find(m=>m.id===s.party.mapId)?.stars.find(x=>x.id===s.party.starId),planet=star?.system?.find(p=>p.id===s.party.planetId);
  if(planet)for(const ship of ships.filter(x=>x.controlType==='pc')){s.positions[ship.id]={mapId:s.party.mapId,q:star.q,r:star.r};s.localPositions[ship.id]={surfaceHex:s.party.hex,regionId:s.party.regionId||'',regionHex:s.party.regionHex,...(s.localPositions[ship.id]||{}),mapId:s.party.mapId,starId:star.id,planetId:planet.id,q:planet.q,r:planet.r,phase:'surface'};}
 }
}
module.exports={checkRegionDistance,command,context,surface,target,place,arrival,depart,project,resetModule,canLaunch,landingError,landingSite,sameLandingSite,normalizeWorld};
