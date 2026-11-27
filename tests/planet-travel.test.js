const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const galaxy=require('../campaign-starmaps'),travel=require('../planet-travel'),boarding=require('../planet-boarding'),motion=require('../planet-motion');
function fixture(){const ship=require('../showcase-starters')('pc','pc',['nova','orion']),c={showcase:true,starships:[ship],characters:['nova','orion'].map(id=>({id,character:{identity:{characterName:id},attributes:{},health:{current:30}}})),npcRoster:[],privateNotes:[]};galaxy.seedShowcase(c);boarding.startExplore(c);const p=c.starmaps.party;return {c,ship,p,send:(kind,extra={},gm=true)=>galaxy.command(c,{kind,...p,...extra,receipt:randomUUID()},{gm,characterId:'nova',combatActive:false})};}
test('direct surface travel is deduplicated, timed, reload-safe and boards only on arrival',()=>{
 const f=fixture(),hex=f.c.starmaps.localPositions.pc.surfaceHex;
 f.send('planetTravelRequest',{hex},false);assert.equal(f.c.starmaps.travelRequests.length,0);assert.equal(f.c.privateNotes.length,0);
 const j=f.c.starmaps.characterJourneys.nova;f.send('planetTravelRequest',{hex},false);assert.equal(f.c.starmaps.characterJourneys.nova,j);
 assert.throws(()=>f.send('planetTravelDecision',{requestId:j.id,approve:true},false),/Only the GM/);
 assert.throws(()=>f.send('planetTravelDecision',{requestId:j.id,approve:true}),/already been resolved/);
 assert.equal(boarding.atShip(f.c,f.ship),false);
 f.c.elapsedMinutes=10;travel.advanceWalks(f.c,true);assert.equal(j.remaining,j.total);
 const copy=structuredClone(f.c);copy.elapsedMinutes+=j.total/60;travel.advanceWalks(copy,false);
 assert.equal(copy.starmaps.characterJourneys.nova,undefined);assert.equal(boarding.atShip(copy,copy.starships[0]),false);
 assert.equal(copy.starships[0].characterLocations.nova.environment,'starship');assert.equal(copy.starships[0].characterLocations.orion.environment,'surface');
});
test('stale destinations cannot be approved; declines leave the party in place',()=>{
 const f=fixture(),r={id:'old-request',from:{...f.p},to:{...f.p,hex:'12'},characterId:'nova',label:'Hex 13',status:'pending'};
 f.c.starmaps.travelRequests=[r];f.send('planetMoveParty',{hex:'13'});assert.throws(()=>f.send('planetTravelDecision',{requestId:r.id,approve:true}),/party has moved/);f.send('planetTravelDecision',{requestId:r.id,approve:false});assert.equal(f.c.starmaps.party.hex,'13');assert.equal(r.status,'declined');
});
test('wrapping planet path and bounded regional speed are deterministic',()=>{
 assert.equal(travel.route('0','1289').distance,1);assert.equal(travel.route('0','14',true).distance,14);
 const f=fixture();const base={...f.p,hex:'10'};f.c.starmaps.party=base;const j=travel.begin(f.c,{...base,hex:'12'});assert.equal(j.total,8);delete f.c.starmaps.partyJourney;f.c.starmaps.party={...base,regionId:'10',regionHex:'10'};assert.equal(travel.begin(f.c,{...f.c.starmaps.party,regionHex:'12'}).total,4);
});
test('a replacement walk starts at its fractional position and leaves other travelers and failed courses intact',()=>{
 const {c,p,send}=fixture(),s=c.starmaps;
 send('planetMoveParty',{hex:'100'});
 const go=(id,hex)=>travel.command(c,{...s.party,kind:'planetTravelRequest',hex},{gm:false,characterId:id});
 go('nova','106');go('orion','105');c.elapsedMinutes=31;travel.advanceWalks(c,false);
 const old=s.characterJourneys.nova,other=structuredClone(s.characterJourneys.orion),occupied=s.characterWorldLocations.nova.hex;
 const terrain=require('../planet-terrain'),before=terrain.routePoint(old.route,1-old.remaining/old.total,false,old.size);
 assert.throws(()=>go('nova','999999'),/inside this map/);assert.equal(s.characterJourneys.nova,old);
 go('nova','98');const next=s.characterJourneys.nova;
 assert.notEqual(next.id,old.id);
 assert.deepEqual(terrain.routePoint(next.route,0,false,next.size),before);
 assert.equal(s.characterWorldLocations.nova.hex,occupied);assert.deepEqual(s.characterJourneys.orion,other);
 assert.equal(c.privateNotes.length,0);c.elapsedMinutes+=next.remaining/60;travel.advanceWalks(c,false);
 assert.equal(s.characterWorldLocations.nova.hex,'98');assert.ok(s.characterJourneys.orion);
 assert.ok(c.privateNotes.every(n=>!n.message.includes('hex 107')));
});
test('configured walking distance uses personal speed and snapshots the journey already in progress',()=>{
 const {c,send}=fixture(),s=c.starmaps,terrain=require('../planet-terrain');
 send('planetMoveParty',{hex:'100'});
 const {world}=require('../campaign-planets').target(c,s.party);
 const go=(id,hex)=>travel.command(c,{...s.party,kind:'planetTravelRequest',hex},{gm:false,characterId:id});
 c.characters[1].character.computed={moveSpeed:6};
 go('nova','101');go('orion','101');
 assert.equal(s.characterJourneys.nova.total,3600);assert.equal(s.characterJourneys.orion.total,1800);
 world.hexDistanceMetres=4000;world.hexes['101']={hexDistanceMetres:8000};
 c.elapsedMinutes=15;travel.advanceWalks(c,false);
 assert.equal(s.characterJourneys.nova.remaining,2700);
 go('nova','102');
 const next=s.characterJourneys.nova;
 assert.equal(next.total,4950); // 0.25 and 0.5 hex at 4 km, one full hex at 8 km.
 const before=terrain.walkFraction(next.route,450/next.total);
 assert.ok(Math.abs(before-0.25/1.75)<1e-8);
 c.elapsedMinutes+=450/60;travel.advanceWalks(c,false);
 go('nova','103');
 assert.equal(s.characterJourneys.nova.route.from.q,next.route.from.q+0.25);
 const r=terrain.route('0','1',true);world.regions['100']={hexDistanceMetres:22};
 assert.ok(Math.abs(terrain.measureWalk(r,world,'100')/8000*3600-9.9)<1e-9);
 world.regions['100'].hexDistanceMetres=80;
 assert.equal(terrain.measureWalk(r,world,'100')/8000*3600,36);
});
test('travel across the planet seam survives reload and boards the saved ship at arrival',()=>{
 const f=fixture();f.send('planetMoveParty',{hex:'1170'});f.c.starmaps.localPositions.pc.surfaceHex='4799';
 f.send('planetTravelRequest',{hex:'4799'},false);
 const j=f.c.starmaps.characterJourneys.nova;assert.equal(j.route.distance,1);assert.equal(j.total,3600);
 const saved=structuredClone(f.c);saved.elapsedMinutes=60;travel.advanceWalks(saved,false);
 assert.equal(saved.starmaps.party.hex,'1170');assert.equal(saved.starmaps.characterWorldLocations.nova.starshipId,'pc');
 assert.equal(saved.starships[0].characterLocations.nova.environment,'starship');
});
test('forced GM reposition requires confirmation and seats a PC on the bridge',()=>{
 const f=fixture(),map=f.c.starmaps.maps[0];assert.throws(()=>f.send('position',{mapId:map.id,shipId:'pc',q:2,r:3}),/Confirm/);assert.ok(f.c.starmaps.party);
 f.send('position',{mapId:map.id,shipId:'pc',q:2,r:3,forceParty:true});assert.equal(f.c.starmaps.party,undefined);assert.equal(galaxy.canPilot(f.c,f.ship,'nova'),true);assert.equal(f.c.starmaps.navigation.mode,'galaxy');assert.ok(f.ship.characterLocations.orion.square!==null);
});
test('landing decelerates and completes exactly on the destination; hover/aerofoil differ',()=>{
 const start=motion.surface(0,true),half=motion.surface(.5,true),late=motion.surface(.75,true),end=motion.surface(1,true);assert.ok(half.y-start.y>late.y-half.y);assert.ok(end.y===0);assert.equal(end.scale,1);assert.ok(motion.surface(1,false,'hover').y===0);assert.ok(motion.surface(1,false,'aerofoil').y<0);assert.deepEqual(motion.orbit(0),motion.orbit(0));
});
test('city strokes preserve terrain and lore, and undo checks concurrent landmark changes',()=>{
 const f=fixture();f.send('planetHex',{hex:'10',terrain:'desert',description:'Market',gmNotes:'Secret'});f.send('planetPaint',{edits:[{hex:'10',city:true,expectedCity:false}]});const h=f.c.starmaps.maps[0].stars[0].surfaces[f.p.planetId].hexes['10'];assert.equal(h.terrain,'desert');assert.equal(h.description,'Market');assert.equal(h.city,true);assert.throws(()=>f.send('planetPaint',{edits:[{hex:'10',city:false,expectedCity:false}]}),/changed/);f.send('planetPaint',{edits:[{hex:'10',city:false,expectedCity:true}]});assert.equal(h.gmNotes,'Secret');
});

test('hover burn strengthens with thrust, crossfades without blank frames and respects reduced motion',()=>{
 const low=motion.hover(.25,0),high=motion.hover(2.25,0);
 assert.ok(high.opacity>low.opacity);assert.ok(high.scale>low.scale);assert.equal(motion.hover(0,0).opacity,0);
 for(let t=0;t<2;t+=.025)for(let corner=0;corner<4;corner++){const p=motion.hover(2.25,t,corner);assert.ok(p.mix>=0&&p.mix<=1);assert.ok(p.opacity>0&&p.opacity<=1);assert.ok(p.scale>0);}
 assert.notEqual(motion.hover(1,0,0).mix,motion.hover(1,0,1).mix);
 assert.deepEqual(motion.hover(1,0,0,true),motion.hover(1,10,3,true));
});

const maps=require('../ship-map-core');

function runway(ship){
 const hover=ship.ship.sicInventory.find(i=>maps.definition(i.type).landing==='hover');hover.disabled=true;
 assert.ok(maps.propulsion(ship).moveSpeed>=5,'The approved starter meets the Aerofoil minimum without extra propulsion');
 ship.ship.sicInventory.push({id:'test-aerofoil',type:'decent-aerofoil',status:'installed'},{id:'test-wheels',type:'land-wheels',status:'installed'});
 ship.ship.placements.push({sicId:'test-aerofoil',cell:ship.ship.gridCells[0]},{sicId:'test-wheels',mountCells:Array.from({length:maps.gridColumns(ship.ship)*maps.gridRows(ship.ship)},(_,n)=>n).filter(n=>maps.exteriorPlacement(ship.ship,'land-wheels',n,'test-wheels')).slice(0,4)});
 return hover;
}

function landingFixture(){
 const f=fixture();runway(f.ship);const s=f.c.starmaps,planet=require('../campaign-planets'),p=s.localPositions.pc;delete s.partyJourney;delete p.surfaceHex;
 s.party={...f.p,shipId:f.ship.id,transport:false,awaitingLanding:true,landingOwnerId:'nova',regionId:''};
 const ctx=planet.context(f.c,s.party);planet.surface(ctx.star,ctx.planet).hexes['100']={landingStrip:true};
 f.send('planetLand',{...s.party,hex:'100'},false);return {...f,world:ctx.star.surfaces[ctx.planet.id]};
}
test('strip removal midlanding keeps ship and selection, explains recovery, and permits retry after reload',()=>{
 const f=landingFixture(),s=f.c.starmaps,j=s.partyJourney,oldHex=s.party.hex;f.world.hexes['100'].landingStrip=false;
 travel.tick(f.c,j.clockAt+5000,true);assert.equal(j.remaining,4);
 const c=JSON.parse(JSON.stringify(f.c));travel.tick(c,j.clockAt+9000,false);assert.equal(c.starmaps.partyJourney,undefined);assert.equal(c.starmaps.party.awaitingLanding,true);assert.equal(c.starmaps.party.hex,oldHex);assert.equal(c.starmaps.party.landingOwnerId,'nova');assert.equal(c.starmaps.localPositions.pc.surfaceHex,undefined);assert.equal(c.starships.length,1);
 assert.ok(c.privateNotes.some(n=>n.characterId==='nova'&&/Landing could not complete.*Landing Strip/.test(n.message)));assert.ok(c.privateNotes.some(n=>n.direction==='to-gm'&&/Landing could not complete/.test(n.message)));
 const count=c.privateNotes.length;travel.tick(c,j.clockAt+10000,false);assert.equal(c.privateNotes.length,count,'no repeated notice');
 const ctx=require('../campaign-planets').context(c,c.starmaps.party);ctx.star.surfaces[ctx.planet.id].hexes['100'].landingStrip=true;
 galaxy.command(c,{kind:'planetLand',...c.starmaps.party,hex:'100',receipt:randomUUID()},{gm:false,characterId:'nova',combatActive:false});const retry=c.starmaps.partyJourney;travel.tick(c,retry.clockAt+4000,false);assert.equal(c.starmaps.localPositions.pc.surfaceHex,'100');assert.equal(c.starmaps.party.awaitingLanding,false);
});
test('landing equipment failure retains retry state; restored Hover permits an unmarked site',()=>{
 const f=landingFixture();f.ship.ship.sicInventory.find(i=>i.id==='test-aerofoil').disabled=true;const j=f.c.starmaps.partyJourney;travel.tick(f.c,j.clockAt+4000,false);assert.equal(f.c.starmaps.party.awaitingLanding,true);assert.ok(f.c.privateNotes.some(n=>/Restore the ship/.test(n.message)));
 f.ship.ship.sicInventory.find(i=>maps.definition(i.type).landing==='hover').disabled=false;
 f.send('planetLand',{...f.c.starmaps.party,hex:'101'},false);const next=f.c.starmaps.partyJourney;travel.tick(f.c,next.clockAt+4000,false);assert.equal(f.c.starmaps.localPositions.pc.surfaceHex,'101');
});


test('regional strip landing persists the exact site, and erased or moved destinations cannot teleport the ship',()=>{
 const f=landingFixture(),s=f.c.starmaps;delete s.partyJourney;delete f.world.hexes['100'].landingStrip;
 f.send('planetRegion',{hex:'100',name:'Runway Region'});f.send('planetPaint',{regionId:'100',edits:[{hex:'82',landingStrip:true}]});
 f.send('planetLand',{...s.party,hex:'100'},false);assert.equal(s.partyJourney.to.regionId,'100');assert.equal(s.partyJourney.to.regionHex,'82');assert.equal(s.partyJourney.total,4);
 const c=JSON.parse(JSON.stringify(f.c)),j=c.starmaps.partyJourney;travel.tick(c,j.clockAt+4000,false);
 assert.equal(c.starmaps.localPositions.pc.regionId,'100');assert.equal(c.starmaps.localPositions.pc.regionHex,'82');assert.equal(c.starmaps.party.regionHex,'82');assert.equal(boarding.atShip(c,c.starships[0]),true);
 const old=s.partyJourney;f.send('planetPaint',{regionId:'100',edits:[{hex:'82',landingStrip:false}]});f.send('planetPaint',{regionId:'100',edits:[{hex:'83',landingStrip:true}]});travel.tick(f.c,old.clockAt+4000,false);assert.equal(s.party.awaitingLanding,true);assert.equal(s.localPositions.pc.surfaceHex,undefined);
});

test('regional and planetary walks share elapsed time, retain independent locations and respect map audiences',()=>{
 const {c,p}=fixture(),s=c.starmaps,terrain=require('../planet-terrain');
 const world=s.maps[0].stars[0].surfaces[p.planetId],regionId=Object.keys(world.regions)[0],at=terrain.cell(p.hex);
 c.characters[1].character.computed={moveSpeed:6};
 s.characterWorldLocations={orion:{...p,hex:regionId,regionId,regionHex:'82',environment:'surface'}};
 for(const [id,hex] of [['nova',terrain.hexAt(at.column+1,at.row)],['orion','83']]){
  travel.command(c,{kind:'planetTravelRequest',...(s.characterWorldLocations[id]||p),hex},{gm:false,characterId:id});
 }
 assert.deepEqual(s.travelRequests,[]);
 assert.equal(s.characterJourneys.nova.total,3600);assert.equal(s.characterJourneys.orion.total,18);
 assert.deepEqual(travel.walkers(c,false,'nova').map(w=>w.id),['nova']);assert.equal(travel.walkers(c,true).length,2);
 assert.deepEqual(travel.walkers(c,false),[]);assert.equal(galaxy.view(c,false,'nova').characterJourneys,undefined);
 c.elapsedMinutes=.2;travel.advanceWalks(c,false);assert.equal(s.characterWorldLocations.orion.regionHex,'83');
 assert.equal(s.characterJourneys.orion.remaining,6);assert.equal(s.characterJourneys.nova.remaining,3588);
 c.elapsedMinutes+=20;travel.advanceWalks(c,true);assert.equal(s.characterJourneys.orion.remaining,6);
 c.elapsedMinutes+=.1;travel.advanceWalks(c,false);assert.equal(s.characterJourneys.orion,undefined);
 assert.equal(s.characterJourneys.nova.remaining,3582);
});
test('separate walks to the same ship regroup only after the last traveler boards',()=>{
 const {c,p,ship}=fixture(),s=c.starmaps,hex=s.localPositions.pc.surfaceHex;
 c.characters[1].character.computed={moveSpeed:6};
 for(const id of ['nova','orion'])travel.command(c,{kind:'planetTravelRequest',...p,hex},{gm:false,characterId:id});
 assert.deepEqual(s.travelRequests,[]);
 c.elapsedMinutes=s.characterJourneys.orion.total/60;travel.advanceWalks(c,false);
 assert.equal(ship.characterLocations.orion.environment,'starship');assert.equal(ship.characterLocations.nova.environment,'surface');
 assert.equal(boarding.atShip(c,ship),false);
 c.elapsedMinutes=s.characterJourneys.nova.total/60;travel.advanceWalks(c,false);
 assert.equal(boarding.atShip(c,ship),true);assert.equal(s.characterWorldLocations.nova,undefined);
 assert.equal(ship.characterLocations.orion.environment,'starship');assert.equal(ship.characterLocations.nova.environment,'starship');
 const count=c.privateNotes.length;travel.advanceWalks(c,false);assert.equal(c.privateNotes.length,count);
});
test('a legacy shared journey still boards the whole attached party',()=>{
 const {c,p,ship}=fixture(),j=travel.begin(c,{...p,hex:c.starmaps.localPositions.pc.surfaceHex});
 travel.tick(c,j.clockAt+j.total*1000,false);assert.equal(c.starmaps.partyJourney,undefined);
 assert.equal(ship.characterLocations.nova.environment,'starship');assert.equal(ship.characterLocations.orion.environment,'starship');
});
test('universe ticks hold walks through combat and publish the same role-filtered markers as reload',async()=>{
 const {c,p,send}=fixture();c.code='WALK';c.roomOpen=true;c.universeClock={sessionActive:true};
 let combat=false;
 const {CampaignApi}=require('../campaign-api');
 const api=new CampaignApi({store:{},canPassTime:()=>!combat,liveEncounter:()=>({running:true,units:[]})});
 const clients=[['gm',null],['character','nova'],['viewer',null]].map(([role,id])=>{
  const events={};let event;
  const response={write(line){
   if(line.startsWith('event: '))event=line.slice(7).trim();
   if(line.startsWith('data: '))events[event]=JSON.parse(line.slice(6));
  }};
  return {role,id,events,token:api.newSession(c.code,role,id),response};
 });
 api.clients.set(c.code,new Set(clients));
 send('planetTravelRequest',{hex:String(Number(p.hex)+1)},false);
 assert.equal(c.starmaps.travelRequests.length,0);
 const j=c.starmaps.characterJourneys.nova;
 await api.tickUniverse(c,1000);await api.tickUniverse(c,2000);assert.equal(j.remaining,j.total-1);
 combat=true;await api.tickUniverse(c,3000);await api.tickUniverse(c,4000);
 assert.equal(clients[1].events['surface-walks'].rate,0);assert.equal(j.remaining,j.total-1);
 combat=false;await api.tickUniverse(c,4500);await api.tickUniverse(c,5500);assert.equal(j.remaining,j.total-2);
 for(const {events,role,id} of clients)assert.deepEqual(events['surface-walks'].walkers,galaxy.view(c,role==='gm',id).walkers);
 assert.deepEqual(clients[2].events['surface-walks'].walkers,[]);
});
