const test=require('node:test'),assert=require('node:assert/strict'),{CampaignApi}=require('../campaign-api');
async function fixture(){let stored,fail=false,onSave=null;const store={findByName:async()=>[],create:async c=>(stored=structuredClone(c),true),save:async c=>{if(fail)throw Error('disk offline');if(onSave)await onSave();stored=structuredClone(c);},get:async()=>structuredClone(stored)};const api=new CampaignApi({store});async function post(path,body){let result;await api.handle({method:'POST'},{},new URL('http://local/api/campaign/'+path),async()=>body,(_,status,payload)=>result={status,...payload});return result;}const created=await post('create',{name:'Combat death review',gmCode:'fixture-only'}),code=created.campaign.code,token=created.token,campaign=await api.campaign(code);campaign.characters=[{id:'pc',approved:true,character:{phase:'finalized',identity:{characterName:'Test Pilot',raceId:'human'},health:{current:10},experience:{available:2,totalGained:20}}}];await api.save(campaign);const encounter={units:[],starships:[],hasEngagedClock:true,encounterEndedAt:null};return {api,code,token,campaign,post,encounter,stored:()=>stored,fail:v=>fail=v,onSave:fn=>onSave=fn};}
const reviews=c=>c.privateNotes.filter(n=>n.kind==='death-review');
test('only the archived character session can collect its RIP notice after becoming a viewer',async()=>{
 const f=await fixture();
 const created=await f.post('v03/create',{name:'Private memorial fixture'});
 const code=created.campaign.code,gm=created.token,campaign=await f.api.campaign(code);
 const join=async name=>(await f.post('v03/join',{code,name})).token;
 const owner=await join('Pilot'),other=await join('Engineer'),viewer=await join('Observer');
 const createPc=async(token,name)=>{
  const character={phase:'finalized',health:{current:10},identity:{characterName:name,raceId:'human'}};
  const result=await f.post('v03/character/create',{code,token,character,password:'fixture'});
  assert.equal(result.status,200);
  return result.campaign.ownCharacterId;
 };
 const characterId=await createPc(owner,'Mara Venn');
 await createPc(other,'Second Pilot');
 const state=token=>f.api.state(campaign,token);
 const decision=(noteId,kind)=>f.post('character/death-decision',{code,token:gm,noteId,decision:kind,confirmCharacterId:characterId});
 const setHp=async value=>{
  campaign.characters.find(r=>r.id===characterId).character.health.current=value;
  await f.api.save(campaign);
 };
 await setHp(0);
 const first=reviews(campaign).at(-1).id;
 assert.equal(state(owner).pendingDeathNoticeId,undefined);
 assert.equal((await decision(first,'keep')).status,200);
 assert.equal(state(owner).role,'character');
 assert.equal(state(owner).pendingDeathNoticeId,undefined);
 await setHp(10);
 await setHp(0);
 const id=reviews(campaign).at(-1).id;
 assert.notEqual(id,first);
 f.fail(true);
 assert.equal((await decision(id,'confirm')).status,400);
 assert.equal(state(owner).role,'character');
 assert.equal(state(owner).pendingDeathNoticeId,undefined);
 f.fail(false);
 assert.equal((await decision(id,'confirm')).status,200);
 assert.equal(state(owner).role,'viewer');
 assert.equal(state(owner).ownCharacterId,null);
 assert.equal(state(owner).pendingDeathNoticeId,id);
 for(const token of [gm,other,viewer])assert.equal(state(token).pendingDeathNoticeId,undefined);
 const claim=token=>f.post('character/death-notice',{code,token,noticeId:id});
 assert.equal((await claim(viewer)).notice,null);
 assert.equal((await claim(gm)).status,403);
 assert.equal((await claim(other)).status,403);
 // A reconnect with the same player token uses the saved viewer session.
 f.api.sessions.delete(owner);
 assert.equal(state(owner).pendingDeathNoticeId,id);
 f.fail(true);
 assert.equal((await claim(owner)).status,500);
 assert.equal(state(owner).pendingDeathNoticeId,id);
 f.fail(false);
 const claims=await Promise.all([claim(owner),claim(owner)]);
 assert.ok(claims.every(result=>result.status===200));
 assert.deepEqual(claims.map(result=>result.notice).filter(Boolean),[{id,characterId,name:'Mara Venn'}]);
 assert.equal((await decision(id,'confirm')).status,200);
 assert.equal((await claim(owner)).notice,null);
 assert.equal(state(owner).pendingDeathNoticeId,undefined);
 assert.equal(f.stored().runtimeSessions[owner].pendingDeathNotice,undefined);
 assert.deepEqual(state(other).memorials.map(entry=>entry.name),['Mara Venn']);
 assert.equal(campaign.archivedCharacters.length,1);
});

test('legacy player session receives the same private notice once',async()=>{
 const f=await fixture(),owner=f.api.newSession(f.code,'character','pc');
 f.campaign.characters[0].character.health.current=0;
 await f.api.save(f.campaign);
 const id=reviews(f.campaign)[0].id;
 await f.post('character/death-decision',{code:f.code,token:f.token,noteId:id,decision:'confirm',confirmCharacterId:'pc'});
 assert.equal(f.api.state(f.campaign,owner).pendingDeathNoticeId,id);
 const claim=()=>f.post('character/death-notice',{code:f.code,token:owner,noticeId:id});
 assert.deepEqual((await claim()).notice,{id,characterId:'pc',name:'Test Pilot'});
 assert.equal((await claim()).notice,null);
});

test('combat persistence publishes one private death review and retains explicit archive confirmation',async()=>{
 const f=await fixture();f.campaign.characters[0].character.health.current=0;let broadcasts=0;const original=f.api.broadcast.bind(f.api);f.api.broadcast=async(...args)=>{broadcasts++;return original(...args);};
 await f.api.saveEncounter(f.code,f.encounter);assert.equal(reviews(f.campaign).length,1);assert.equal(reviews(f.stored()).length,1);assert.equal(f.campaign.characters[0].deathReviewPending,true);assert.equal(broadcasts,1);
 const note=reviews(f.campaign)[0];assert.equal(note.requestStatus,'pending');assert.equal(f.campaign.characters.length,1);assert.equal(f.campaign.memorials?.length||0,0);
 await f.api.saveEncounter(f.code,f.encounter);await f.api.save(f.campaign);assert.equal(reviews(f.campaign).length,1);
 const restored=structuredClone(f.stored());f.api.campaignCache.set(f.code,restored);await f.api.saveEncounter(f.code,f.encounter);assert.equal(reviews(restored).length,1);
 const player=f.api.newSession(f.code,'character','another-pc'),view=f.api.state(restored,player);assert(!JSON.stringify(view).includes(note.id),'Another character must not receive the death review');
 const body={code:f.code,token:f.token,noteId:note.id,decision:'confirm'};assert.equal((await f.post('character/death-decision',body)).status,400);assert.equal(restored.characters.length,1);
 assert.equal((await f.post('character/death-decision',{...body,confirmCharacterId:'pc'})).status,200);const final=await f.api.campaign(f.code);assert.equal(final.characters.length,0);assert.equal(final.archivedCharacters[0].id,'pc');assert.equal(final.memorials.length,1);
});
test('failed combat storage publishes neither review nor flag; retry creates it once',async()=>{
 const f=await fixture();f.campaign.characters[0].character.health.current=0;f.fail(true);let broadcasts=0;f.api.broadcast=async()=>broadcasts++;
 await assert.rejects(f.api.saveEncounter(f.code,f.encounter),/disk offline/);assert.equal(reviews(f.campaign).length,0);assert(!f.campaign.characters[0].deathReviewPending);assert.equal(broadcasts,0);assert.equal(reviews(f.stored()).length,0);
 f.fail(false);await f.api.saveEncounter(f.code,f.encounter);assert.equal(reviews(f.campaign).length,1);assert.equal(broadcasts,1);
});
test('combat review gates eligibility and does not overwrite live character changes during storage',async()=>{
 for(const patch of [{approved:false},{phase:'draft'},{hp:1}]){const f=await fixture(),r=f.campaign.characters[0];r.character.health.current=patch.hp??0;if(patch.approved===false)r.approved=false;if(patch.phase)r.character.phase=patch.phase;await f.api.saveEncounter(f.code,f.encounter);assert.equal(reviews(f.campaign).length,0);}
 const f=await fixture(),r=f.campaign.characters[0];r.character.health.current=0;f.onSave(async()=>{r.character.health.current=7;r.character.privateNote='preserve concurrent edit';});await f.api.saveEncounter(f.code,f.encounter);assert.equal(r.character.health.current,7);assert.equal(r.character.privateNote,'preserve concurrent edit');assert.equal(reviews(f.campaign).length,1);assert(r.deathReviewPending);
});
