const test = require('node:test');
const assert = require('node:assert/strict');
const {CampaignApi} = require('../campaign-api');
const maps = require('../ship-map-core');
const galaxy = require('../campaign-starmaps');

test('only a PC at an open landed hatch can exit to the exact current Region hex', async () => {
  const saved = new Map();
  const api = new CampaignApi({store:{get:async id=>saved.get(id), save:async c=>saved.set(c.code,c), create:async c=>(saved.set(c.code,c),true), findByName:async()=>[]}});
  async function post(path, body) {
    let response;
    await api.handle({method:'POST'}, {}, new URL('http://test/api/campaign/'+path), async()=>body, (_,status,data)=>{response={status,data};});
    return response;
  }
  const demo = (await post('showcase/start', {})).data;
  const c = await api.campaign(demo.code), s=c.starmaps;
  const ship=c.starships.find(h=>h.id===s.party.shipId), p=s.localPositions[ship.id];
  const [guest,pilot]=demo.players;
  c.elapsedMinutes=0;
  delete s.characterWorldLocations;
  galaxy.command(c,{...p,shipId:ship.id,kind:'planetMoveParty',hex:p.surfaceHex,receipt:crypto.randomUUID()},{gm:true});
  const [square,cell]=[...maps.buildLayout(ship.ship).footprint].find(([,v])=>maps.definition(v.type).bridge&&v.stations.some(st=>st.x===v.column&&st.y===v.row));
  ship.characterLocations[pilot.id]={environment:'starship',square,mesh:cell.stations.find(st=>st.x===cell.column&&st.y===cell.row).mesh,stationed:true};
  const loc=ship.characterLocations[guest.id], hatch=ship.ship.airlocks.find(a=>a.square===loc.square);
  assert.ok(hatch);
  const world=s.maps[0].stars[0].surfaces[p.planetId],regionId=Object.keys(world.regions)[0];
  world.regions[regionId].hexes['65'].landingStrip=true;
  const command=(who,landedAction,extra={})=>post('starship/landed-airlock',{code:c.code,token:who.token,characterId:who.id,starshipId:ship.id,airlockId:hatch.id,landedAction,...extra});
  assert.equal((await command(guest,'leave')).status,409);
  assert.equal((await command(pilot,'open')).status,200);
  assert.equal((await command(pilot,'leave')).status,409);
  galaxy.command(c,{...p,shipId:ship.id,kind:'hoverSurface',hex:regionId,regionId:'',receipt:crypto.randomUUID()},{characterId:pilot.id});
  assert.equal((await command(guest,'open')).status,409);
  c.elapsedMinutes+=s.hoverJourneys[ship.id].total/60+1;
  require('../planet-travel').advanceWalks(c,false);
  assert.deepEqual([p.regionId,p.regionHex],[regionId,'65']);
  assert.equal((await command(guest,'leave')).status,409);
  assert.equal((await command(guest,'open',{site:{surfaceHex:'wrong'}})).status,409);
  const opened=await command(guest,'open');
  assert.equal(opened.status,200);
  const publicShip=opened.data.campaign.starships.find(h=>h.id===ship.id);
  const markup=maps.surfaceMarkup(maps.buildLayout(publicShip.ship),hatch.square);
  assert.match(markup,/aria-label="Airlock open"/);
  assert.doesNotMatch(markup,/sa-vacuum-flow/);
  assert.equal(opened.data.campaign.combatActive,false);
  assert.equal(require('../ship-breaches').hazards(ship).length,0);
  assert.equal((await command(guest,'open')).status,200);
  const retained=structuredClone(ship.characterLocations[pilot.id]);
  assert.equal((await command(guest,'leave')).status,200);
  assert.equal((await command(guest,'leave')).status,409);
  assert.deepEqual(ship.characterLocations[pilot.id],retained);
  for(const [gm,id] of [[true,null],[false,guest.id]]){
    const walker=galaxy.view(c,gm,id).walkers.find(w=>w.id===guest.id);
    assert.deepEqual([walker.planetId,walker.hex,walker.regionId,walker.regionHex],[p.planetId,regionId,regionId,'65']);
  }
  assert.equal(ship.characterLocations[guest.id].square,null);
  p.phase='orbit';
  assert.equal((await command(pilot,'open')).status,409);
  const space=await post('starship/airlock',{code:c.code,token:pilot.token,characterId:pilot.id,starshipId:ship.id,airlockId:hatch.id,confirmed:true});
  assert.equal(space.status,200);
  assert.match(maps.surfaceMarkup(maps.buildLayout(space.data.campaign.starships.find(h=>h.id===ship.id).ship),hatch.square),/sa-vacuum-flow/);
});
