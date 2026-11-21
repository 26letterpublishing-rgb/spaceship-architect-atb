const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(path.join(os.homedir(), '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));
const sensors = require('../ship-sensors');

function encounter() {
  const ships = [['own','Lantern','pc'], ['ally','Escort','pc'], ['enemy','Cinderwake','gm'], ['neutral','Relay','neutral'], ['hidden','Distant ship','gm']]
    .map(([id,title,controlType]) => ({id,title,controlType,ship:{gridCells:[42],placements:[],sicInventory:[]}}));
  const [own,ally,enemy,neutral] = ships;
  const state = {starships:ships,shipPositions:ships.map((s,i)=>({id:s.id,q:i*4,r:i%2})),log:[],units:[]};
  for (const ship of [ally,enemy,neutral]) sensors.detect(state,own,ship);
  // These two layouts were previously analyzed. The enemy was subsequently lost.
  for (const ship of [ally,enemy]) own.sensorState.analyses[ship.id] = {layout:structuredClone(ship.ship)};
  Object.assign(own.sensorState.contacts.enemy,{level:'last-known',title:'Last Known Location'});
  return state;
}

async function assertMap(root,expected) {
  assert.equal(await root.getByRole('switch',{name:'Ship callouts'}).count(),0);
  const markers = root.locator('[data-space-ship]');
  assert.deepEqual(await markers.evaluateAll(nodes=>nodes.map(n=>n.dataset.spaceShip)),Object.keys(expected));
  const colors = {ALLY:'rgb(255, 226, 119)',UNKNOWN:'rgb(190, 140, 255)',HOSTILE:'rgb(255, 101, 109)'};
  for (const [id,label] of Object.entries(expected)) {
    const callout = root.locator('[data-space-ship="'+id+'"] [data-ship-callout]');
    assert.equal(await callout.isVisible(),true,id+' label visible');
    assert.equal(await callout.locator('text').textContent(),label);
    assert.equal(await callout.evaluate(n=>getComputedStyle(n).color),colors[label]);
  }
}

async function mount(page,state,role) {
  await page.evaluate(({state,role})=>{
    window.SACombatBridge = {mode:()=>role,state:()=>state};
    SASpaceMap.update(document.getElementById('host'),state.starships,state.shipPositions,{observer:state.starships.find(s=>s.id===state.sensorObserverId)});
  },{state,role});
}

async function checkRole(browser,url,out,role) {
  const state = encounter(), [own,,enemy] = state.starships;
  const projected = () => role==='pc' ? sensors.view(state,own.id) : state;
  const expected = {own:'ALLY',ally:'ALLY',enemy:role==='pc'?'UNKNOWN':'HOSTILE',neutral:'UNKNOWN'};
  if (role==='gm') expected.hidden = 'HOSTILE';
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(url);
  await page.evaluate(()=>localStorage.setItem('sa-ship-callouts-v1','false'));
  await page.reload(); // The obsolete value exists before the production script loads.
  const main = page.locator('#host');
  await mount(page,projected(),role);
  await assertMap(main,expected);
  const glow = main.getByRole('button',{name:'Ship glow colors'});
  assert.equal(await glow.count(),role==='gm'?1:0);
  if (role==='gm') {
    await glow.click();
    await page.locator('.ship-glow-picker').getByRole('button',{name:'Close'}).click();
  }
  await page.screenshot({path:path.join(out,role+'-inline.png')});
  await main.getByRole('button',{name:'Enlarge space map'}).click();
  const dialog = page.getByRole('dialog',{name:'Space map'});
  await assertMap(dialog,expected);
  await dialog.getByRole('button',{name:'Zoom in enlarged map'}).click();
  assert.ok(await dialog.locator('svg').getAttribute('data-user-view-box'));
  await dialog.getByRole('button',{name:'Fit Contacts'}).click();
  assert.equal(await dialog.locator('svg').getAttribute('data-user-view-box'),null);
  if (role==='pc') {
    sensors.detect(state,own,enemy);
    const view = projected();
    await mount(page,view,role);
    await page.evaluate(v=>SASpaceMap.refresh(v.starships,v.shipPositions,v.starships[0]),view);
    expected.enemy = 'HOSTILE';
    await assertMap(dialog,expected);
  }
  await page.screenshot({path:path.join(out,role+'-enlarged.png')});
  await dialog.getByRole('button',{name:'Close',exact:true}).click();
  assert.equal(await dialog.count(),0);
  await assertMap(main,expected);
  await page.reload();
  await mount(page,projected(),role);
  await assertMap(main,expected);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sa-ship-callouts-v1')),'false');
  if (role==='gm') {
    await page.evaluate(v=>{document.getElementById('host').innerHTML=SASpaceMap.markup(v.starships,v.shipPositions,true);},state);
    assert.equal(await main.locator('[data-ship-callout]').count(),0);
    assert.equal(await main.locator('[data-space-id]').count(),2*state.starships.length);
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

(async()=>{
  const out = fs.mkdtempSync(path.join(os.tmpdir(),'sa-callouts-'));
  const root = pathToFileURL(path.resolve(__dirname,'..')+path.sep).href;
  const file = path.join(out,'fixture.html');
  fs.writeFileSync(file,'<!doctype html><meta charset="utf-8"><base href="'+root+'"><link data-space-map-style rel="stylesheet" href="space-map.css"><link rel="stylesheet" href="health-display.css"><style>body{background:#101b28;color:white;margin:20px}</style><div id="host"></div><script src="ship-distances.js"></script><script src="ship-map-core.js"></script><script src="health-display.js"></script><script src="space-map.js"></script>');
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    for (const role of ['pc','gm']) await checkRole(browser,pathToFileURL(file).href,out,role);
    console.log('PC and GM callouts passed. Screenshots in '+out);
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});

