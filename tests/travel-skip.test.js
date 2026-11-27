'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {CampaignApi}=require('../campaign-api'),travel=require('../planet-travel'),terrain=require('../planet-terrain'),clock=require('../universe-clock');

async function fixture({ties=false}={}){
 const records=new Map();let combat=false;
 const api=new CampaignApi({store:{get:async id=>records.get(id),save:async c=>records.set(c.code,structuredClone(c)),create:async c=>(records.set(c.code,c),true),findByName:async()=>[]},canPassTime:()=>!combat,liveEncounter:()=>combat?{running:true,units:[]}:null});
 const post=async(route,body)=>{let result;await api.handle({method:'POST'},{},new URL('http://test/api/campaign/'+route),async()=>body,(_,status,data)=>{result={status,data};});return result;};
 const {data:demo}=await post('showcase/start',{}),c=await api.campaign(demo.code);
 c.universeClock={sessionActive:true};c.roomOpen=true;
 const client={token:demo.gmToken,response:{write(){}}};api.clients.set(c.code,new Set([client]));
 const s=c.starmaps,p=s.party,star=s.maps[0].stars.find(star=>star.id===p.starId),regionId=Object.keys(star.surfaces[p.planetId].regions)[0],ids=demo.players.slice(0,2).map(pc=>pc.id);
 s.characterWorldLocations={};const pos=terrain.cell(p.hex);
 for(const [i,id] of ids.entries()){
  const isRegion=ties||i===1,from=isRegion?{...p,hex:regionId,regionId,regionHex:'82'}:{...p};
  s.characterWorldLocations[id]={...from,environment:'surface'};c.characters.find(r=>r.id===id).character.computed.moveSpeed=3;
  const hex=isRegion?(i?'83':'81'):terrain.hexAt(pos.column+1,pos.row,false);
  travel.command(c,{...from,hex,kind:'planetTravelRequest'},{characterId:id});
 }
 assert.deepEqual(s.travelRequests,[]);
 const next=()=>travel.nextArrival(c);
 return {api,c,ids,next,post,demo,combat:value=>combat=value};
}

test('ordinary Pause settles the fraction of a tick and a quick Resume never counts the paused interval',async t=>{
 const {api,c,ids,post,demo}=await fixture();
 let now=Date.now();t.mock.method(Date,'now',()=>now);
 const remaining=()=>c.starmaps.characterJourneys[ids[0]].remaining;
 const session=operation=>post('universe',{code:c.code,token:demo.gmToken,action:'session',operation,expectedSession:c.sessionNumber});
 await api.tickUniverse(c,now);const before=remaining();
 now+=250;assert.equal((await session('pause')).status,200);assert.equal(remaining(),before-.25);
 now+=450;assert.equal((await session('resume')).status,200);assert.equal(remaining(),before-.25);
 now+=150;await api.tickUniverse(c,now);assert.equal(remaining(),before-.4);
});

test('changing a regional destination during Next Arrival invalidates only the old target',async()=>{
 const {api,c,ids,next}=await fixture(),s=c.starmaps,old=next().id;
 await api.startTravelSkip(c,old,1000);await api.tickUniverse(c,2250);
 const long=structuredClone(s.characterJourneys[ids[0]]),p=s.characterWorldLocations[ids[1]];
 const halfway=terrain.routePoint(s.characterJourneys[ids[1]].route,.25,true);
 travel.command(c,{...p,kind:'planetTravelRequest',hex:'81'},{characterId:ids[1]});
 const replacement=s.characterJourneys[ids[1]];
 assert.deepEqual(terrain.routePoint(replacement.route,0,true),halfway);
 assert.notEqual(next().id,old);assert.deepEqual(s.characterJourneys[ids[0]],long);
 await api.tickUniverse(c,2300);assert.equal(api.clockPacket(c).rate,1);
 assert.equal(api.travelSkips.has(c.code),false);assert.equal(replacement.remaining,replacement.total);
 assert.equal(c.privateNotes.filter(n=>n.kind==='travel-skip-arrival').length,0);
});

test('a five-second Skip advances the common clock to the 36-second arrival and leaves the planet walker at one percent',async()=>{
 const {api,c,ids,next}=await fixture(),trips=c.starmaps.characterJourneys;
 await api.startTravelSkip(c,next().id,1000);
 assert.equal(api.clockPacket(c).rate,7.2);
 await api.tickUniverse(c,3500);
 assert.equal(clock.seconds(c),18);assert.equal(trips[ids[0]].remaining,3582);assert.equal(trips[ids[1]].remaining,18);
 // A late scheduler tick must stop at the arrival rather than overshooting.
 await api.tickUniverse(c,6400);
 assert.equal(clock.seconds(c),36);assert.equal(trips[ids[0]].remaining,3564);assert.equal(trips[ids[1]],undefined);
 assert.equal(api.clockPacket(c).rate,1);assert.equal(api.clockPacket(c).skipRemaining,undefined);
 await api.tickUniverse(c,7400);assert.equal(trips[ids[0]].remaining,3563);
 assert.equal(c.privateNotes.filter(n=>n.kind==='travel-skip-arrival'&&n.direction==='to-gm').length,1);
});
test('cold loading preserves the identity, recipient and kind of each Skip arrival notice',async()=>{
 const {api,c,next}=await fixture({ties:true});
 await api.startTravelSkip(c,next().id,1000);await api.tickUniverse(c,6000);
 const stored=JSON.stringify(c),cold=new CampaignApi({store:{get:async()=>JSON.parse(stored)}});
 const notices=campaign=>campaign.privateNotes.filter(n=>n.kind==='travel-skip-arrival').map(n=>[n.id,n.direction,n.characterId||null,n.message]);
 const expected=notices(c);assert.equal(expected.length,4);assert.deepEqual(notices(await cold.campaign(c.code)),expected);
});
test('ties complete together and a stale or empty skip cannot advance a second journey',async()=>{
 const {api,c,next}=await fixture({ties:true}),target=next().id;
 await api.startTravelSkip(c,target,1000);
 await assert.rejects(api.startTravelSkip(c,target,1000),/already accelerated/);
 await api.tickUniverse(c,6000);assert.equal(next(),null);
 assert.equal(c.privateNotes.filter(n=>n.kind==='travel-skip-arrival'&&n.direction==='to-gm').length,2);
 await assert.rejects(api.startTravelSkip(c,target,6000),/next arrival has changed/);
 assert.equal(clock.seconds(c),36);
});
test('paused or interrupted acceleration cannot catch up after the hold or after the selected trip disappears',async()=>{
 const {api,c,ids,next,combat,post}=await fixture(),trips=c.starmaps.characterJourneys;
 const forbidden=await post('universe',{code:c.code,token:api.newSession(c.code,'character',ids[0]),action:'skipTravel',arrivalId:next().id});
 assert.equal(forbidden.status,403);
 c.universeClock.paused=true;await assert.rejects(api.startTravelSkip(c,next().id,1000),/Resume/);
 c.universeClock.paused=false;await api.startTravelSkip(c,next().id,2000);
 await api.tickUniverse(c,4000);const remaining=trips[ids[0]].remaining;
 combat(true);await api.tickUniverse(c,14000);assert.equal(trips[ids[0]].remaining,remaining);assert.equal(api.clockPacket(c).skipRemaining,undefined);
 combat(false);await api.tickUniverse(c,15000);await api.tickUniverse(c,16000);assert.equal(trips[ids[0]].remaining,remaining-1);
 await api.startTravelSkip(c,next().id,16000);delete trips[ids[1]];
 await api.tickUniverse(c,17000);assert.equal(trips[ids[0]].remaining,remaining-1);
 assert.equal(api.clockPacket(c).rate,1);assert.equal(c.privateNotes.filter(n=>n.kind==='travel-skip-arrival').length,0);
});
test('disconnecting the GM ends acceleration and Pass Time cannot double-advance an active skip',async()=>{
 const {api,c,next,post,demo}=await fixture();
 const clients=api.clients.get(c.code);
 await api.startTravelSkip(c,next().id,1000);await api.tickUniverse(c,2000);
 const prior=clock.seconds(c);
 const result=await post('time/pass',{code:c.code,token:demo.gmToken,amount:1,unit:'minutes',requestId:'ordinary-pass-during-skip'});
 assert.equal(result.status,400);assert.match(result.data.error,/Skip Travel Time/);assert.equal(clock.seconds(c),prior);
 api.clients.delete(c.code);await api.tickUniverse(c,20000);
 assert.equal(clock.seconds(c),prior);assert.equal(api.clockPacket(c).rate,0);
 api.clients.set(c.code,clients);await api.tickUniverse(c,21000);await api.tickUniverse(c,22000);
 assert.equal(api.clockPacket(c).rate,1);assert.equal(clock.seconds(c),prior+1);
});

