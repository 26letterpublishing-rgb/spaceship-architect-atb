'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function harness(){
 const window={},sandbox={window,performance:{now:()=>10},cancelAnimationFrame(){},document:{hidden:true}};
 const source=fs.readFileSync(require.resolve('../planet-surfaces-ui.js'),'utf8').replace('window.SAPlanetSurfaces={','window.testSurface={drawWalkers,packetSignature,setActive:a=>active=a};window.SAPlanetSurfaces={');vm.runInNewContext(source,sandbox);
 const args={mapId:'m',starId:'s',planetId:'p',regionId:''},state={code:'room',role:'gm',ownCharacterId:'pc',characters:[],npcRoster:[],shops:{list:[]},starships:[],combatActive:false,starmaps:{maps:[{id:'m',name:'Sector',stars:[{id:'s',name:'Star',system:[{id:'p',name:'Planet',size:'large'}],surfaces:{p:{hexes:{},regions:{}}}},{id:'else',description:'old',surfaces:{other:{hexes:{}}}}]}],navigation:{mode:'surface'},localPositions:{},partyJourney:{id:'journey',kind:'walk',from:{hex:'0'},to:{hex:'1'},total:20,remaining:20,clockAt:0}}};
 const host={classList:{contains:()=>true}},c={host,state,data:state.starmaps,ships:[]},active={svg:{isConnected:true},c,args,stamp:0,packetSignature:window.testSurface.packetSignature(state,args)};window.testSurface.setActive(active);
 return {window,state,args,host,c,active,signature:s=>window.testSurface.packetSignature(s,args),retain:s=>window.SAPlanetSurfaces.retainPacket(s,host)};
}
test('unrelated star description/chart changes retain DOM and refresh context references',()=>{
 const h=harness(),next=structuredClone(h.state);next.starmaps.maps[0].stars[1].description='new';next.starmaps.maps[0].stars[1].surfaces.other.hexes[1]={terrain:'desert'};
 assert.equal(h.retain(next),true);assert.equal(h.c.state,next);assert.equal(h.c.data,next.starmaps);assert.equal(h.c.map,next.starmaps.maps[0]);assert.equal(h.active.stamp,10);
});
for(const [name,change]of Object.entries({
 terrain:s=>s.starmaps.maps[0].stars[0].surfaces.p.hexes[0]={terrain:'water'},
 region:s=>s.starmaps.maps[0].stars[0].surfaces.p.regions[0]={name:'Town'},
 planet:s=>s.starmaps.maps[0].stars[0].system[0].name='Renamed',
 star:s=>s.starmaps.maps[0].stars[0].name='Renamed',
 sector:s=>s.starmaps.maps[0].name='Renamed',
 permissions:s=>s.starmaps.navigation.allowed={surface:false},
 role:s=>s.role='pc',operator:s=>s.ownCharacterId='other',room:s=>s.code='other',
 crew:s=>s.characters.push({id:'pc',character:{identity:{characterName:'Renamed'}}}),
 npc:s=>s.npcRoster.push({id:'npc',characterName:'Renamed'}),shops:s=>s.shops.list.push({id:'shop'}),
 ship:s=>s.starships.push({id:'ship',controlType:'pc',ship:{sicInventory:[]}}),
 party:s=>s.starmaps.party={planetId:'p',hex:'3'},
 visibility:s=>s.starmaps.maps[0].stars[0].surfaces.p.hexes[0]={gmNotes:'private'},
 journey:s=>s.starmaps.partyJourney.to.hex='2',
 travelControls:s=>s.starmaps.launchableShipIds=['ship'],
 event:s=>s.starmaps.viewEvent={id:'focus'},combat:s=>s.combatActive=true,
 unknownMapField:s=>s.starmaps.futurePermission=false
}))test(name+' invalidates before any stale-context reuse',()=>{const h=harness(),next=structuredClone(h.state);change(next);assert.equal(h.retain(next),false);assert.equal(h.c.state,h.state);});
test('countdown-only packets retain terrain but supply live timing; routes stay invalidating',()=>{const h=harness(),next=structuredClone(h.state);next.starmaps.partyJourney.remaining=12;next.starmaps.partyJourney.clockAt=100;assert.equal(h.retain(next),true);assert.equal(h.c.data.partyJourney.remaining,12);next.starmaps.partyJourney.id='next';assert.equal(h.retain(next),false);});
test('detached and uncertain views fall back; cache is only active view',()=>{const h=harness();h.active.svg.isConnected=false;assert.equal(h.retain(h.state),null);h.active.svg.isConnected=true;const missing=structuredClone(h.state);missing.starmaps.maps=[];assert.equal(h.retain(missing),false);const cyclic=structuredClone(h.state);cyclic.starmaps.loop=cyclic;assert.equal(h.retain(cyclic),false);});
test('packet reuse is not called from explicit draw/recovery paths',()=>{const source=fs.readFileSync(require.resolve('../campaign-starmaps-ui.js'),'utf8');assert.equal((source.match(/retainPacket\(/g)||[]).length,1);assert.ok(source.indexOf('retainPacket(')>source.indexOf('function update(next,key)'));const surface=fs.readFileSync(require.resolve('../planet-surfaces-ui.js'),'utf8');assert.match(surface,/catch\(error\)\{c.draw\(\);c.status/);});

test('Planet and Region draw authorized individual tokens without a grouped pin in legacy and missing-location packets',()=>{
 const window={SAPlanetTerrain:require('../planet-terrain'),SATokenArt:require('../token-art'),SACampaignNavigationUI:{decorateNavigation(){}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../planet-surfaces-ui.js'),'utf8'),{window,cancelAnimationFrame(){},performance:{now:()=>0}});
 const planet={id:'p',size:'moon',name:'Harbor',variant:'temperate'},star={id:'s',system:[planet],surfaces:{p:{hexes:{'4':{label:'Starship Landing Field'}},regions:{'4':{name:'Pier',hexes:{'8':{landingStrip:true}}}}}}},map={id:'m',stars:[star]};
 for(const role of ['gm','character'])for(const regionId of ['','4'])for(const missing of [false,true]){
   const party={mapId:'m',starId:'s',planetId:'p',regionId,hex:'4',regionHex:'8'},data={party,maps:[map],characterWorldLocations:{mara:{...party,environment:'surface'},kip:{...party,environment:'surface'}}};
   if(missing){delete party.hex;for(const p of Object.values(data.characterWorldLocations)){delete p.hex;delete p.regionHex;}}
   const state={role,starmaps:data,characters:[{id:'mara',character:{identity:{raceId:'human',characterName:'Mara'}}},{id:'kip',character:{identity:{characterName:'Kip'}}}]};
   let markup='';const captured=new Error('SVG captured'),canvas={set innerHTML(value){markup=value;throw captured;}};
   const controls={append(){},insertAdjacentHTML(){}},host={classList:{add(){},toggle(){}},querySelector:s=>s==='.planet-chart-canvas'?canvas:controls};
   assert.throws(()=>window.SAPlanetSurfaces.render({host,state,data,ships:[],esc:String,button(){}},{map,star,planet,view:{regionId}}),e=>e===captured);
   assert.doesNotMatch(markup,/class="planet-party-token"|href="#pt-pin"/);
   if(missing)assert.doesNotMatch(markup,/<title>(Mara|Kip)<\/title>/);
   else{assert.match(markup,/crew-atlas-human-v1.webp/);assert.match(markup,/>K<\/text>/);}
   assert.match(markup,regionId?/data-landing-strip/:/Starship Landing Field/);
 }
});
test('own trip ETA omits all zero units and uses singular and plural correctly',()=>{
 const window={};const source=fs.readFileSync(require.resolve('../planet-surfaces-ui.js'),'utf8').replace('window.SAPlanetSurfaces={','window.arrivalText=arrivalText;window.SAPlanetSurfaces={');
 vm.runInNewContext(source,{window});
 for(const [seconds,label] of [[0,''],[.2,'Arrival in 1 second'],[10,'Arrival in 10 seconds'],[3600,'Arrival in 1 hour'],[3601,'Arrival in 1 hour 1 second'],[172920,'Arrival in 2 days 2 minutes']]){
  assert.equal(window.arrivalText(seconds),label);
 }
});
test('a refresh after removal of the active trip clears the visible personal ETA',()=>{
 const h=harness();
 h.active.arrivalLabel={textContent:'Arrival in 8 seconds',hidden:false};
 h.active.svg.querySelector=()=>({});
 h.window.testSurface.drawWalkers(h.active,false,{rate:1,elapsed:0});
 assert.equal(h.active.arrivalLabel.textContent,'');
 assert.equal(h.active.arrivalLabel.hidden,true);
});
test('walking human artwork leads with the feet and Kabuto retains its heading in both directions',()=>{
 const h=harness(),terrain=require('../planet-terrain');
 h.window.SAPlanetTerrain=terrain;
 h.window.SATokenArt=require('../token-art');
 h.active.planet={size:'large'};
 h.c.esc=String;
 const facing={dataset:{},setAttribute(name,value){this[name]=value;}};
 const token={dataset:{},setAttribute(){},lastElementChild:{setAttribute(){}},querySelector:()=>facing};
 const layer={children:[token]};
 h.active.svg.querySelector=()=>layer;
 for(const [from,to,angle] of [['0','1',0],['1','0',180]]){
  for(const [race,offset] of [['human',-90],['kabuto',90]]){
   for(const variant of [0,1]){
    h.c.data.walkers=[{...h.args,id:'walker',name:'Walker',hex:from,icon:{race,variant},
     trip:{id:'walk',route:terrain.route(from,to),remaining:10,total:10}}];
    h.window.testSurface.drawWalkers(h.active,false,{rate:1,elapsed:0});
    assert.equal(facing.transform,'rotate('+(angle+offset)+' 16 16)');
   }
  }
 }
});
test('Move Lines follow the remaining route, including both directions across the planet seam',()=>{
 const terrain=require('../planet-terrain'),window={SAPlanetTerrain:terrain};
 const source=fs.readFileSync(require.resolve('../planet-surfaces-ui.js'),'utf8').replace('window.SAPlanetSurfaces={','window.remainingWalkPath=remainingWalkPath;window.SAPlanetSurfaces={');
 vm.runInNewContext(source,{window});
 function segments(from,to,regional,fraction){
  const route=terrain.route(from,to,regional,'moon'),pos=terrain.routePoint(route,fraction,regional,'moon');
  const d=window.remainingWalkPath(route,fraction,pos,regional,'moon',0,0);
  return Array.from(d.matchAll(/M([^ ]+) ([^L]+)L([^ ]+) ([^M]+)/g),m=>m.slice(1).map(Number));
 }
 for(const [a,b] of [['0','29'],['29','0']]){
  const parts=segments(a,b,false,0);
  assert.equal(parts.length,2);
  const length=parts.reduce((sum,[x1,y1,x2,y2])=>sum+Math.hypot(x2-x1,y2-y1),0);
  assert.ok(Math.abs(length-48.5)<.01);
  const shortened=segments(a,b,false,.75);
  assert.equal(shortened.length,1);
  assert.ok(Math.abs(shortened[0][2]-shortened[0][0])<13);
 }
 assert.deepEqual(segments('0','1',true,.5),[[50.25,30,74.5,30]]);
 assert.deepEqual(segments('0','1',true,1),[]);
});
test('only projected active walks at the displayed map scale get a Move Line',()=>{
 const h=harness(),terrain=require('../planet-terrain');
 h.window.SAPlanetTerrain=terrain;h.window.SATokenArt=require('../token-art');
 h.active.planet={size:'large'};h.c.esc=String;
 const token=()=>({dataset:{},setAttribute(){},lastElementChild:{setAttribute(){}},querySelector:()=>null});
 h.active.svg.querySelector=()=>({children:Array.from({length:5},token)});
 h.active.moveLineLayer={children:[]};
 const walker=(id,regionId='')=>({...h.args,id,name:id,regionId,hex:'7',regionHex:'1',icon:{race:'human'},
  trip:{id,route:terrain.route('1','2',Boolean(regionId)),remaining:10,total:10}});
 h.c.data.walkers=[walker('surface'),walker('regional','7'),{...walker('elsewhere'),planetId:'else'},
  {...walker('idle'),trip:null}];
 function lines(){h.window.testSurface.drawWalkers(h.active,false,{rate:0,elapsed:0});return h.active.moveLineLayer.innerHTML;}
 assert.equal(lines(),'<path data-walk-route="surface"/>');
 h.active.args.regionId='7';assert.equal(lines(),'<path data-walk-route="regional"/>');
 h.c.data.walkers=[];assert.equal(lines(),'');
});
