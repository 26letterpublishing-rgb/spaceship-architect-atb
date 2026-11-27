const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {CampaignApi}=require('../campaign-api'),maps=require('../ship-map-core'),terrain=require('../planet-terrain');
const galaxy=require('../campaign-starmaps'),travel=require('../planet-travel'),hover=require('../surface-hover'),boarding=require('../planet-boarding');

async function fixture(){
 const saved=new Map(),api=new CampaignApi({store:{get:async id=>saved.get(id),save:async c=>saved.set(c.code,c),create:async c=>(saved.set(c.code,c),true),findByName:async()=>[]}});
 let demo;await api.handle({method:'POST'},{},new URL('http://test/api/campaign/showcase/start'),async()=>({}),(_,status,d)=>{assert.equal(status,200);demo=d});
 const c=await api.campaign(demo.code),s=c.starmaps,ship=c.starships.find(v=>v.controlType==='pc'),p=s.localPositions[ship.id],ids=demo.players.map(x=>x.id);
 const send=(kind,body,auth)=>galaxy.command(c,{...p,shipId:ship.id,kind,...body,receipt:randomUUID()},auth||{characterId:ids[0]});
 // Set up the shared party boarding case; individual walkers are added by each test.
 delete s.characterWorldLocations;
 send('planetMoveParty',{hex:p.surfaceHex},{gm:true});
 const [square,cell]=[...maps.buildLayout(ship.ship).footprint].find(([,v])=>maps.definition(v.type).bridge&&v.stations.some(st=>st.x===v.column&&st.y===v.row));
 ship.characterLocations[ids[0]]={starshipId:ship.id,environment:'starship',square,mesh:cell.stations.find(st=>st.x===cell.column&&st.y===cell.row).mesh,stationed:true};
 const world=s.maps[0].stars[0].surfaces[p.planetId],regionId=Object.keys(world.regions)[0];world.regions[regionId].hexes['65'].landingStrip=true;
 c.elapsedMinutes=0;
 return {c,s,ship,p,ids,send,regionId,clock:n=>{c.elapsedMinutes+=n/60;travel.advanceWalks(c,false)}};
}
test('Hover calibrates half of each planet at Move 6 to ten minutes; regional scale is 1/100',()=>{
 for(const size of ['large','small','moon']){const width=terrain.dimensions(false,size).width;assert.equal(hover.duration(width/2,size,6,false),600);assert.equal(hover.duration(width/2,size,6,true),6);assert.equal(hover.duration(width/2,size,3,false),1200);}
});
test('actual hull reaches the exact regional strip carrying its occupants; an independent walker keeps their own route',async()=>{
 const {c,s,ship,p,ids,send,regionId,clock}=await fixture();
 const walker=ids[1],from={...s.party,environment:'surface',onFoot:true};ship.characterLocations[walker]={environment:'surface',square:null};
 s.characterWorldLocations={[walker]:from};s.characterJourneys={};
 send('planetTravelRequest',{regionId:'',hex:String(Number(p.surfaceHex)+1)},{characterId:walker});
 assert.deepEqual(s.travelRequests,[]);
 const walk=s.characterJourneys[walker],initial=walk.remaining,ashoreHex=from.hex,pilot=structuredClone(ship.characterLocations[ids[0]]);
 send('hoverSurface',{regionId:'',hex:regionId});
 const first=s.hoverJourneys[ship.id],total=first.total;assert.equal(travel.nextArrival(c).id,first.id);
 clock(total/2);assert.notEqual(p.surfaceHex,from.hex);assert.notEqual(p.surfaceHex,regionId);
 assert.equal(hover.packet(c,false,ids[0])[ship.id].surfaceHex,p.surfaceHex);
 clock(total/2);assert.deepEqual([p.phase,p.surfaceHex,p.regionId,p.regionHex],['surface',regionId,regionId,'65']);
 assert.equal(s.party.hex,p.surfaceHex);assert.equal(s.party.regionHex,'65');assert.deepEqual(ship.characterLocations[ids[0]],pilot);
 assert.equal(walk.remaining,Math.round((initial-total)*1e6)/1e6);assert.equal(from.hex,ashoreHex);assert.equal(ship.characterLocations[walker].environment,'surface');
 send('hoverSurface',{regionId,hex:'67'});const j=s.hoverJourneys[ship.id];c.elapsedMinutes+=30;travel.advanceWalks(c,true);assert.equal(j.remaining,j.total);
 clock(j.total);assert.equal(p.regionHex,'67');assert.equal(p.surfaceHex,regionId);assert.equal(boarding.atShip(c,ship,{...s.party,regionHex:'65'}),false);assert(boarding.atShip(c,ship));
 send('leavePlanet',{});require('../campaign-navigation').advance(c,20);assert.equal(p.phase,'orbit');
});
test('normal party disembark and boarding follow the exact child hex after a hover move',async()=>{
 const {ship,s,p,ids,send,regionId,clock}=await fixture();
 send('hoverSurface',{regionId:'',hex:regionId});clock(s.hoverJourneys[ship.id].total);
 send('planetMoveParty',{regionId,hex:'64'},{gm:true});
 assert.equal(ship.characterLocations[ids[0]].environment,'surface');assert.equal(p.regionHex,'65');
 send('planetMoveParty',{regionId:'',hex:regionId},{gm:true});
 assert.equal(ship.characterLocations[ids[0]].environment,'surface','parent hex alone cannot board');
 send('planetMoveParty',{regionId,hex:'65'},{gm:true});assert.equal(ship.characterLocations[ids[0]].environment,'starship');
});
test('regional route details follow the active region and visibility in both full and incremental views',async()=>{
 const {c,s,ship,p,ids,send,regionId,clock}=await fixture();
 send('hoverSurface',{regionId:'',hex:regionId});clock(s.hoverJourneys[ship.id].total);
 ship.characterLocations[ids[1]]={environment:'surface',square:null};
 s.characterWorldLocations[ids[1]]={...s.party,environment:'surface',hex:'100',regionId:'',regionHex:''};
 send('hoverSurface',{regionId,hex:'67'});
 for(const view of [hover.packet(c,false,ids[1]),galaxy.view(c,false,ids[1]).surfaceHovers]){
  assert.equal(view[ship.id].surfaceHex,regionId);assert.equal(view[ship.id].trip,undefined);assert.equal(view[ship.id].regionHex,undefined);
 }
 assert(hover.packet(c,false,ids[0])[ship.id].trip);
 s.maps[0].stars[0].hidden=true;assert.deepEqual(hover.packet(c,false,ids[0]),{});assert.deepEqual(galaxy.view(c,false,ids[0]).surfaceHovers,{});
});
test('invalid Bridge, power, equipment, destination hierarchy and active combat cannot move the ship',async()=>{
 const {c,s,ship,p,ids,send,regionId}=await fixture(),before=structuredClone(p),to={hex:regionId,regionId:''};
 assert.throws(()=>send('hoverSurface',to,{characterId:ids[1]}),/Bridge/);
 assert.throws(()=>send('hoverSurface',to,{characterId:ids[0],combatActive:true}),/combat/);
 assert.throws(()=>send('hoverSurface',{...to,hex:'-1'}),/hex/);
 assert.throws(()=>send('hoverSurface',{regionId,hex:'42'}),/Region/);
 const g=ship.ship.sicInventory.find(v=>maps.definition(v.type).landing==='hover');
 for(const damage of [{disabled:true},{impairmentPoints:1},{status:'disabled'}]){Object.assign(g,damage);assert.throws(()=>send('hoverSurface',to),/Hover/);delete g[Object.keys(damage)[0]];}
 const mounts=ship.ship.placements.find(v=>v.sicId===g.id),validMounts=mounts.mountCells;
 mounts.mountCells=validMounts.slice(0,3);assert.throws(()=>send('hoverSurface',to),/Hover/);mounts.mountCells=validMounts;
 const reactors=ship.ship.sicInventory.filter(v=>maps.definition(v.type).output>0);
 assert(reactors.length);for(const v of reactors)v.disabled=true;
 assert.throws(()=>send('hoverSurface',to),/power/);for(const v of reactors)v.disabled=false;
 assert.deepEqual(p,before);assert.deepEqual(s.hoverJourneys||{},{});
 send('hoverSurface',to);assert.throws(()=>send('leavePlanet',{}),/finish/);
 g.disabled=true;travel.advanceWalks(c,false);assert.deepEqual(p,before);assert.deepEqual(s.hoverJourneys,{});
});

test('a landed occupant receives only local ashore walkers and their own ship ETA',async()=>{
 const {c,s,ship,p,ids,send,regionId}=await fixture();
 const [pilot,walker]=ids;
 ship.characterLocations[walker]={environment:'surface',square:null};
 const ground={...s.party,environment:'surface',onFoot:true,regionId:'',regionHex:''};
 s.characterWorldLocations={[walker]:ground};
 send('hoverSurface',{regionId:'',hex:regionId});
 for(const rows of [travel.walkers(c,false,pilot),galaxy.view(c,false,pilot).walkers])
  assert.deepEqual(rows.map(w=>w.id),[walker]);
 assert.equal(hover.packet(c,false,pilot)[ship.id].viewerAboard,true);
 assert.equal(hover.packet(c,false,walker)[ship.id].viewerAboard,undefined);
 ground.regionId=regionId;ground.regionHex='65';
 assert.deepEqual(travel.walkers(c,false,pilot),[]);
 p.regionId=regionId;p.regionHex='64';
 assert.equal(travel.walkers(c,false,pilot)[0].regionHex,'65');
 const ashoreView={starmaps:galaxy.view(c,false,walker),starships:[ship],ownCharacterId:walker};
 assert.equal(require('../campaign-location').locate(ashoreView).regionHex,'65');
 s.maps[0].stars[0].hidden=true;
 assert.deepEqual(travel.walkers(c,false,pilot),[]);
});
