const test = require('node:test');
const assert = require('node:assert/strict');
const maps = require('../ship-map-core');
const snapshots = require('../ship-floorplan-snapshot');
const { CampaignApi } = require('../campaign-api');

function smallShip() {
  return { id: 'finish-test', title: 'Finish Test', confirmedOnce: true,
    gridCells: [21, 22, 41, 42], sicInventory: [], placements: [], groupCredits: 8000 };
}

test('only approved finishes on full squares persist, with hallway as the implicit default', () => {
  const ship = smallShip();
  const legacyKey = snapshots.signature(ship);
  assert.equal(Object.keys(maps.floorFinishes).length, 10);
  for (const [id, [, file]] of Object.entries(maps.floorFinishes)) {
    const painted = { ...ship, floorFinishes: { 21: id, 22: '../other.png', 41: 'constructor', 55: id } };
    assert.deepEqual(maps.savedFloorFinishes(painted), { 21: id });
    const layout = maps.buildLayout(painted);
    assert.ok(maps.surfaceMarkup(layout, 21).includes(file));
    assert.doesNotMatch(maps.surfaceMarkup(layout, 22), /sa-floor-finish/);
    assert.notEqual(snapshots.signature(painted), legacyKey);
    assert.equal(maps.hullHp(painted), maps.hullHp(ship));
  }
  assert.equal(snapshots.signature({ ...ship, floorFinishes: {} }), legacyKey);
});

test('equipment hides underlying finish and resizing follows the physical hull square', () => {
  const ship = { ...smallShip(), floorFinishes: { 21: 'bathroom' },
    placements: [{ sicId: 'item', cell: 21 }], sicInventory: [{ id: 'item', type: 'life-support' }] };
  assert.doesNotMatch(maps.surfaceMarkup(maps.buildLayout(ship), 21), /sa-floor-finish/);
  const enlarged = maps.resizeZone(ship, 30, 30, 2, 2);
  const remapped = maps.remapSquare(21, ship, enlarged);
  assert.deepEqual(enlarged.floorFinishes, { [remapped]: 'bathroom' });
  assert.equal(enlarged.placements[0].cell, remapped);
  assert.deepEqual(ship.floorFinishes, { 21: 'bathroom' });
});

test('authorized construction save and cold campaign load retain or reset exact squares at no cost', async () => {
  const records = new Map();
  const store = {
    get: async code => structuredClone(records.get(code)),
    create: async campaign => { records.set(campaign.code, structuredClone(campaign)); return true; },
    save: async campaign => records.set(campaign.code, structuredClone(campaign)),
    findByName: async () => []
  };
  let api = new CampaignApi({ store, storageMode: 'test' });
  async function post(path, body, status = 200) {
    let result;
    await api.handle({ method: 'POST' }, {}, new URL('http://fixture/api/campaign/' + path), async () => body,
      (_, code, value) => { assert.equal(code, status, JSON.stringify(value)); result = value; });
    return result;
  }
  const created = await post('create', { name: 'Finish fixture', gmCode: 'finish-gm' }, 201);
  const auth = { code: created.campaign.code, token: created.token };
  const ship = smallShip();
  const original = (await post('starship/link', { ...auth, controlType: 'pc', starship: ship }, 201)).starship.ship;
  assert.equal(original.floorFinishes, undefined);
  const changed = (await post('starship/save', { ...auth, starship: { ...original, floorFinishes: { 21: 'living-quarters', 22: 'hazard', 42: 'outside.png', 99: 'bathroom' } } })).starship.ship;
  assert.deepEqual(changed.floorFinishes, { 21: 'living-quarters', 22: 'hazard' });
  for (const key of ['groupCredits', 'gridCells', 'placements', 'sicInventory']) assert.deepEqual(changed[key], original[key]);
  const cold = new CampaignApi({store, storageMode: 'test'});
  assert.deepEqual((await cold.campaign(auth.code)).starships[0].ship.floorFinishes, changed.floorFinishes);
  const reset = (await post('starship/save', { ...auth, starship: { ...changed, floorFinishes: {} } })).starship.ship;
  assert.equal(reset.floorFinishes, undefined);
  assert.equal(reset.currentHullHp, changed.currentHullHp);
});
