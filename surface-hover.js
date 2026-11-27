'use strict';
const terrain = require('./planet-terrain');
const ships = require('./ship-map-core');
const planets = require('./campaign-planets');
const clock = require('./universe-clock');

// Playtest calibration. Physical mileage per campaign hex has not been established.
const PLAYTEST_HALF_WIDTH_SECONDS = 600;
function duration(distance, size, speed, regional) {
  const halfWidth = terrain.dimensions(false, size).width / 2;
  return PLAYTEST_HALF_WIDTH_SECONDS * distance / halfWidth * (6 / speed) / (regional ? 100 : 1);
}
function aboard(ship, id) {
  const loc = ship.characterLocations?.[id];
  return loc?.square != null && loc.environment !== 'surface' && !loc.escapePodId;
}
function capable(c, ship) {
  if (ship.ship.fieldState?.dockedIn || !planets.canLaunch(c, ship)) return false;
  const generator = ships.installedItems(ship.ship).find(item => ships.definition(item.type).landing === 'hover');
  return !!generator && ships.operational(generator) && !generator.impaired && !generator.impairmentPoints &&
    !['impaired','disabled'].includes(generator.status) && ships.capabilities(ship).some(cap => cap.key === 'hover' && cap.available);
}
function publicSurface(c, p) {
  const s = c.starmaps, nav = s.navigation;
  const star = s.maps.find(m => m.id === p.mapId)?.stars.find(v => v.id === p.starId);
  const planet = star?.system?.find(v => v.id === p.planetId && v.kind === 'planet');
  return planet && !planet.hidden && !planet.destroyedAt && !star.hidden && !star.planets?.some(v => v.hidden && v.name === planet.name) &&
    nav?.allowed?.surface !== false && (nav?.allowed?.galaxy !== false || (nav.mapId === p.mapId && nav.starId === p.starId)) &&
    (nav?.allowed?.system !== false || (nav.starId === p.starId && nav.planetId === p.planetId));
}
function pilotEligible(c, ship, id) {
  const p = c.starmaps.localPositions?.[ship.id];
  return p?.phase === 'surface' && ship.controlType === 'pc' && aboard(ship, id) &&
    require('./campaign-starmaps').canPilot(c, ship, id) && publicSurface(c, p) && capable(c, ship);
}
function start(c, ship, b, auth) {
  const s = c.starmaps, p = s.localPositions[ship.id];
  if (auth.gm || !pilotEligible(c, ship, auth.characterId)) throw Error('Use a working Bridge aboard a landed ship with operational Hover Generators.');
  if (s.hoverJourneys?.[ship.id] || s.journeys[ship.id] || s.partyJourney || s.party?.awaitingLanding ||
      ['activating','traveling'].includes(ship.ship.warpState?.phase)) throw Error('Wait for current travel to finish.');
  const regional = !!b.regionId;
  if (p.mapId !== b.mapId || p.starId !== b.starId || p.planetId !== b.planetId ||
      (regional && (b.regionId !== p.regionId || b.regionId !== p.surfaceHex))) throw Error('Choose a destination on the current surface or occupied Region.');
  const {planet, world} = planets.target(c, b);
  if (b.expectedSize && b.expectedSize !== (planet.size || 'large')) throw Error('This map changed size. Select the destination again.');
  const from = regional ? p.regionHex : p.surfaceHex;
  if (!terrain.validHex(from, regional, planet.size) || !terrain.validHex(b.hex, regional, planet.size)) throw Error('Choose a hex inside the map.');
  const to = String(Number(b.hex)), route = terrain.route(from, to, regional, planet.size);
  if (!route.distance) throw Error('The ship already occupies that hex.');
  const total = duration(route.distance, planet.size, ships.propulsion(ship).moveSpeed, regional);
  // A marked regional runway and its Planet marker describe one physical destination.
  const site = regional ? {hex:p.surfaceHex, regionId:p.regionId, regionHex:to} :
    planets.landingSite(world, to) || {hex:to, regionId:'', regionHex:''};
  const follows = s.party?.shipId === ship.id && require('./planet-boarding').atShip(c, ship);
  s.characterWorldLocations ||= {};
  for (const pc of c.characters) {
    if (aboard(ship, pc.id)) {
      const prior=s.characterWorldLocations[pc.id];
      if ((!follows || prior) && prior?.starshipId !== ship.id) s.characterWorldLocations[pc.id] = {environment:'starship', starshipId:ship.id};
    } else if (follows && !s.characterWorldLocations[pc.id] && require('./planet-travel').onFoot(c, pc.id)) {
      const {mapId,starId,planetId,hex,regionId,regionHex} = s.party;
      s.characterWorldLocations[pc.id] = {environment:'surface',onFoot:true,mapId,starId,planetId,hex,regionId,regionHex};
    }
  }
  delete p.openGroundAirlocks;
  (s.hoverJourneys ||= {})[ship.id] = {id:b.receipt, route, regionId:regional ? p.regionId : '', site,
    size:planet.size, total, remaining:total, clockSeconds:clock.seconds(c), follows};
}
function advance(c, held, skipping) {
  const s = c.starmaps, now = clock.seconds(c);
  let changed = false;
  for (const [id, j] of Object.entries(s?.hoverJourneys || {})) {
    const ship = c.starships.find(v => v.id === id), p = s.localPositions[id];
    if (!ship || p?.phase !== 'surface' || !capable(c, ship)) {
      delete s.hoverJourneys[id]; changed = true; continue;
    }
    const elapsed = Math.max(0, now - j.clockSeconds);
    j.clockSeconds = now;
    if (held || !elapsed) continue;
    const follows = j.follows && s.party?.shipId === id && require('./planet-boarding').atShip(c,ship);
    j.remaining = Math.max(0, Math.round((j.remaining - elapsed) * 1e6) / 1e6);
    const hex = terrain.routeHex(j.route, 1 - j.remaining / j.total, !!j.regionId, j.size);
    if (j.regionId) p.regionHex = hex;
    else if (p.surfaceHex !== hex) Object.assign(p, {surfaceHex:hex,regionId:'',regionHex:''});
    if (!j.remaining) Object.assign(p, {surfaceHex:j.site.hex,regionId:j.site.regionId,regionHex:j.site.regionHex});
    if (follows) Object.assign(s.party, {hex:p.surfaceHex,regionId:p.regionId || '',regionHex:p.regionHex || ''});
    if (!j.remaining) {
      const message = ship.title + ' arrived at hex ' + (Number(j.regionId ? p.regionHex : p.surfaceHex) + 1) + '.';
      const notify = require('./planet-travel').notify, kind = skipping ? 'travel-skip-arrival' : 'system';
      notify(c,message,null,kind);
      for (const pc of c.characters) if (aboard(ship,pc.id)) notify(c,message,pc.id,kind);
      delete s.hoverJourneys[id]; changed = true;
    }
  }
  return changed;
}
function packet(c, gm, characterId) {
  const s=c.starmaps, rows={};
  for(const [id,j] of Object.entries(s?.hoverJourneys || {})) {
    const p=s.localPositions[id], ship=c.starships.find(v=>v.id===id);
    if(!ship || !p || (!gm && (ship.controlType!=='pc' || !publicSurface(c,p)))) continue;
    const viewer=s.characterWorldLocations?.[characterId] || s.party;
    const regionVisible=gm || aboard(ship,characterId) || (viewer?.planetId===p.planetId && viewer.regionId===p.regionId);
    rows[id]={partyAboard:!!(j.follows && s.party?.shipId===id && require('./planet-boarding').atShip(c,ship)),surfaceHex:p.surfaceHex, ...(regionVisible?{regionId:p.regionId||'',regionHex:p.regionHex||''}:{}),
      ...(!gm && aboard(ship,characterId) ? {viewerAboard:true} : {}),
      ...(!j.regionId || regionVisible ? {trip:{id:j.id,route:j.route,regional:!!j.regionId,total:j.total,remaining:j.remaining}} : {})};
  }
  return rows;
}
module.exports={publicSurface,duration,aboard,capable,pilotEligible,start,advance,packet};
