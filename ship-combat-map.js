(function () {
  const dialog = document.querySelector("#combatMapDialog");
  const openButton = document.querySelector("#openCombatMap");
  const closeButton = document.querySelector("#closeCombatMap");
  const shipSelect = document.querySelector("#combatMapShip");
  const title = document.querySelector("#combatMapTitle");
  const status = document.querySelector("#combatMapStatus");
  const roster = document.querySelector("#combatMapRoster");
  const grid = document.querySelector("#combatMapGrid");
  const confirm = document.querySelector("#confirmCombatMove");
  const cancel = document.querySelector("#cancelCombatMove");
  const stop = document.querySelector("#stopCombatTravel");
  const leaveStation = document.querySelector("#leaveCombatStation");
  const panButtons = [...document.querySelectorAll("[data-combat-map-pan]")];
  const viewInputs = [...document.querySelectorAll("[data-combat-map-view]")];
  const stats = document.querySelector("#combatMapStats");
  const initiativePanel = document.querySelector("#initiativePanel");
  const playerPanel = document.querySelector("#playerPanel");
  const activePanel = document.querySelector("#activePanel");
  const turnDialog = document.querySelector("#turnDialog");
  let combatState = null;
  let mode = "welcome";
  let myUnitId = "";
  let selectedUnitId = "";
  let selectedShipId = "";
  let interaction = "view";
  let preview = null,routeMode='direct',waypoints=[];
  function waypointLabels(columns,minCol=0,minRow=0){
    if(routeMode!=='custom')return '';
    return waypoints.map((p,i)=>{const x=p.square%columns-minCol+((p.mesh%3)+.5)/3,y=Math.floor(p.square/columns)-minRow+(Math.floor(p.mesh/3)+.5)/3;return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" fill="white" stroke="#07120e" stroke-width=".04" paint-order="stroke" font-size=".22">${i+1}</text>`;}).join('');
  }
  function routeControls(){return `<nav class="map-action-modes" aria-label="Movement route"><button type="button" data-crew-route="direct" aria-pressed="${routeMode==='direct'}">Direct Route</button><button type="button" data-crew-route="custom" aria-pressed="${routeMode==='custom'}">Custom Route</button><button type="button" data-crew-clear>Clear Route</button></nav>`;}
  let moveSubmitting = false;
  let moveError = "";
  const confirmHomes=new WeakMap();
  function positionMoveConfirm(host,button,viewport){
    if(!host||!button||!viewport)return;
    if(!confirmHomes.has(button))confirmHomes.set(button,{parent:button.parentElement,next:button.nextSibling});
    const moving=interaction==='move';
    button.classList.toggle('interior-move-confirm',moving);
    const home=confirmHomes.get(button);
    if(!moving){home.bottom?.remove();home.bottom=null;if(home.parent?.isConnected&&button.parentElement!==home.parent)home.parent.insertBefore(button,home.next?.parentElement===home.parent?home.next:null);button.hidden=false;button.style.removeProperty('left');button.style.removeProperty('top');return;}
    // Retain a camera-independent confirmation for dropdown destinations. Both
    // controls submit through the original button and its existing guards.
    if(home.parent?.isConnected&&!home.bottom){
      const bottom=button.ownerDocument.createElement('button');bottom.type='button';
      bottom.className='primary';bottom.dataset.bottomConfirmMove='';bottom.dataset.uiSound='none';
      bottom.addEventListener('click',()=>button.click());
      home.parent.insertBefore(bottom,home.next?.parentElement===home.parent?home.next:null);
      home.bottom=bottom;
    }
    if(home.bottom){home.bottom.textContent=button.textContent;home.bottom.disabled=button.disabled||moveSubmitting||!(preview?.locked&&preview.path?.length&&preview.color!=='red');home.bottom.setAttribute('aria-busy',String(moveSubmitting));}
    if(button.parentElement!==host)host.append(button);
    button.hidden=!(preview?.locked&&preview.path?.length&&preview.color!=='red');
    if(button.hidden)return;
    const target=viewport.querySelector(`[data-map-square="${preview.square}"][data-map-mesh="${preview.mesh}"]`);
    if(!target){button.hidden=true;return;}
    const v=viewport.getBoundingClientRect(),t=target.getBoundingClientRect(),h=host.getBoundingClientRect();
    const inset=parseFloat(viewport.style.getPropertyValue('--interior-bottom-inset'))||0,size=56,gap=8;
    const scale=h.width/(host.offsetWidth||h.width)||1;
    const controls=host.querySelector?.('.inline-map-move-controls')?.getBoundingClientRect();
    const visibleBottom=controls&&controls.top>v.top&&controls.top<v.bottom?Math.min(v.bottom-inset,controls.top):v.bottom-inset;
    const maxX=v.right-size-gap,maxY=visibleBottom-size-gap;
    const x=Math.max(v.left+gap,Math.min(maxX,t.right+gap<=maxX?t.right+gap:t.left-size-gap));
    const y=Math.max(v.top+gap,Math.min(maxY,t.top+t.height/2-size/2));
    button.style.left=(x-h.left)/scale+'px';button.style.top=(y-h.top)/scale+'px';
    button.setAttribute('aria-label',button.textContent.trim());
  }
  function positionLegacyConfirm(){
    if(dialog.classList.contains('hidden'))return;
    positionMoveConfirm(dialog.querySelector('.combat-map-panel')||dialog,confirm,grid.parentElement);
  }
  function positionInlineConfirm(host){positionMoveConfirm(host,host?.querySelector('[data-inline-confirm-move]'),host?.querySelector('.inline-map-viewport'));}
  let expandedMap = null;
  let moveViewportOwner = null;
  let moveViewportResize = null;
  const layouts=new WeakMap();
  function layoutFor(ship){
    if(!layouts.has(ship))layouts.set(ship,window.SAShipMap.buildLayout(ship));
    return layouts.get(ship);
  }
  const esc = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  function componentPreview(layout,owner=document){
      // Consoles may live in the parent GM/PC document; reuse the same floorplan styles there.
      for(const name of ['ship-combat-map.css','ship-map-presentation.css','ship-floorplan-snapshot.css']){
        const link=[...document.querySelectorAll('link[rel="stylesheet"]')].find(link=>link.href.includes(name))||{href:new URL(name,location.href).href};
        if([...owner.querySelectorAll('link[rel="stylesheet"]')].some(existing=>existing.href===link.href))continue;
        const copy=owner.createElement('link');copy.rel='stylesheet';copy.href=link.href;copy.dataset.interiorMapStyles='';owner.head.append(copy);
      }
      return inlineMapMarkup({ship:layout||{},controlType:"gm"},false,true);
    }
  // Standalone Console Debug needs only this read-only renderer, not Combat DOM/listeners.
  if(!dialog){window.SACombatMap={...window.SACombatMap,componentPreview};return;}
  const fullRouteControls=document.createElement('div');dialog.querySelector('.combat-map-top-actions').prepend(fullRouteControls);
  const mapView = {...window.SAShipMap.loadViewPreferences(),hull:false};
  window.SAShipMap.onViewPreferences(prefs=>{Object.assign(mapView,prefs);renderInlineMaps(document,true);});

  function stationAt(ship, square, mesh) {
    const sic = layoutFor(ship?.ship || {}).footprint.get(Number(square));
    return sic?.stations?.find((station) => station.x === sic.column && station.y === sic.row && station.mesh === Number(mesh)) || null;
  }

  function reservedStationDestination(unit) {
    if (unit?.timedAction?.kind !== "move" || !unit.timedAction.stationOnArrival) return null;
    if (Array.isArray(unit.travelRoute) && unit.travelRoute.length) return unit.travelRoute.at(-1);
    return unit.timedAction.destination || null;
  }

  function stationDestinationOccupied(ship, square, mesh, unitId = selectedUnitId) {
    return (combatState?.units || []).some((entry) => {
      if (entry.id === unitId) return false;
      const reserved = reservedStationDestination(entry);
      if (reserved) {
        return reserved.starshipId === ship?.id
          && Number(reserved.square) === Number(square)
          && Number(reserved.mesh) === Number(mesh);
      }
      return entry.location?.starshipId === ship?.id
        && Number(entry.location.square) === Number(square)
        && Number(entry.location.mesh) === Number(mesh);
    });
  }

  function stationOccupant(ship, square, mesh) {
    return (combatState?.units || []).find((entry) => entry.location?.starshipId === ship?.id
      && Number(entry.location.square) === Number(square)
      && Number(entry.location.mesh) === Number(mesh)) || null;
  }

  function stationMarkers(ship, sic, square) {
    if (!sic?.stations?.length) return "";
    return sic.stations
      .filter((station) => station.x === sic.column && station.y === sic.row)
      .map((station) => {
        const occupant = stationOccupant(ship, square, station.mesh);
        if (!mapView.stations && !occupant) return "";
        const name = occupant?.characterName || "";
        const label = occupant ? `${name} stationed at ${sic.label}` : `${sic.label} station`;
        return `<i ${window.SATokenArt.attributes(occupant||{})} data-fallen="${Boolean(occupant&&Number(occupant.currentHp)<=0)}" data-ship-ai="${Boolean(occupant?.shipAi)}" class="combat-station-marker ${occupant ? "occupied" : ""}" style="left:${(((station.mesh % 3) + .5) / 3) * 100}%;top:${((Math.floor(station.mesh / 3) + .5) / 3) * 100}%;${occupant ? `--token-color:${esc(occupant.color || "#39e58f")}` : ""}" title="${esc(label)}" aria-label="${esc(label)}">${occupant ? `` : ""}</i>`;
      }).join("");
  }

  function tokenShift(units, unit) {
    const occupants = units.filter((entry) => !movementPresentation(entry)
      && Number(entry.location?.square) === Number(unit.location?.square)
      && Number(entry.location?.mesh) === Number(unit.location?.mesh))
      .sort((left, right) => String(left.id).localeCompare(String(right.id)));
    if (occupants.length < 2) return 0;
    return occupants.findIndex((entry) => entry.id === unit.id) === 0 ? -7 : 7;
  }

  const bridge = () => window.SACombatBridge;
  const ships = () => combatState?.starships || [];
  const selectedShip = () => ships().find((entry) => entry.id === selectedShipId) || null;
  const selectedUnit = () => combatState?.units?.find((entry) => entry.id === selectedUnitId) || null;
  const nodeId = (square, mesh) => Number(square) * 9 + Number(mesh);
  const decodeNode = (id) => ({ square: Math.floor(id / 9), mesh: id % 9 });

  function setInlineMoveSelecting(enabled) {
    document.body.classList.toggle("inline-ship-move-selecting", enabled);
    const setImportant = (node, property, value) => node?.style.setProperty(property, value, "important");
    if (enabled) {
      setImportant(playerPanel, "visibility", "hidden");
      setImportant(activePanel, "visibility", "hidden");
      setImportant(turnDialog, "display", "none");
    } else {
      [playerPanel, activePanel].forEach((node) => node?.style.removeProperty("visibility"));
      turnDialog?.style.removeProperty("display");
      ["display", "position", "width", "max-height", "margin", "overflow", "transform"].forEach((property) => initiativePanel?.style.removeProperty(property));
    }
    if (!enabled) {
      document.querySelectorAll(".ship-combat-lane").forEach((lane) => {
        lane.classList.remove("inline-move-target");
        lane.style.removeProperty("display");
      });
    }
  }

  function clearMoveSelection() {
    moveViewportOwner?.removeEventListener('resize',moveViewportResize);
    moveViewportOwner=null;moveViewportResize=null;
    document.querySelectorAll('[data-inline-ship-map]').forEach(host=>host.style.removeProperty('--movement-map-height'));
    closeExpandedMap();
    preview = null;waypoints=[];
    moveSubmitting = false;
    moveError = "";
    interaction = "view";
    setInlineMoveSelecting(false);
  }

  function requestAppRender() {
    bridge()?.requestRender?.();
  }

  function footprint(ship) {
    return layoutFor(ship?.ship || {}).footprint;
  }

  function locationFor(unit, ship = selectedShip()) {
    if (!unit?.location || unit.location.starshipId !== ship?.id || !Number.isInteger(Number(unit.location.square))) return null;
    return { square: Number(unit.location.square), mesh: Math.max(0, Math.min(8, Number(unit.location.mesh) || 0)) };
  }

  function unitIsCrew(unit, ship) {
    return Boolean(unit?.characterId && ship?.crewCharacterIds?.includes(unit.characterId));
  }

  function crossingAllowed(ship, layout, unit, fromSquare, toSquare) {
    const edge = layout.edge(fromSquare, toSquare);
    if (edge.kind === "none") return true;
    if (edge.kind !== "door") return false;
    return ship.ship.doorStates?.[edge.key] === "open" || unitIsCrew(unit, ship) || mode === "gm";
  }

  function neighbors(ship, layout, unit, node, rowLimit) {
    const { square, mesh } = decodeNode(node);
    if (layout.footprint.get(square)?.blocked) return [];
    const row = Math.floor(mesh / 3);
    const col = mesh % 3;
    const result = [];
    const local = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of local) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < 3 && nc >= 0 && nc < 3) { result.push(nodeId(square, nr * 3 + nc)); continue; }
      const columns=layout.columns;
      const squareRow = Math.floor(square / columns);
      const squareCol = square % columns;
      const nextRow = squareRow + (nr < 0 ? -1 : nr > 2 ? 1 : 0);
      const nextCol = squareCol + (nc < 0 ? -1 : nc > 2 ? 1 : 0);
      if (nextRow < 0 || nextRow >= rowLimit || nextCol < 0 || nextCol >= columns) continue;
      const nextSquare = nextRow * columns + nextCol;
      if (!ship.ship.gridCells.includes(nextSquare)) continue;
      if (layout.footprint.get(nextSquare)?.blocked) continue;
      const nextMesh = (nr < 0 ? 2 : nr > 2 ? 0 : nr) * 3 + (nc < 0 ? 2 : nc > 2 ? 0 : nc);
      if (!window.SAShipMap.meshStepAllowed(layout,{square,mesh},{square:nextSquare,mesh:nextMesh})) continue;
      if (crossingAllowed(ship, layout, unit, square, nextSquare)) result.push(nodeId(nextSquare, nextMesh));
    }
    return result;
  }

  function findPath(unit, destination, ship = selectedShip()) {
    const start = locationFor(unit, ship);
    if (!ship || !start || !ship.ship.gridCells.includes(destination.square)) return [];
    const startNode = nodeId(start.square, start.mesh);
    const endNode = nodeId(destination.square, destination.mesh);
    if (startNode === endNode) return [];
    const layout = layoutFor(ship.ship);
    const queue = [startNode];
    const rowLimit=window.SAShipMap.gridRows(ship);
    const parent = new Map([[startNode, null]]);
    while (queue.length) {
      const node = queue.shift();
      if (node === endNode) break;
      for (const next of neighbors(ship, layout, unit, node, rowLimit)) if (!parent.has(next)) { parent.set(next, node); queue.push(next); }
    }
    if (!parent.has(endNode)) return null;
    const path = [];
    for (let node = endNode; node !== startNode; node = parent.get(node)) path.push(decodeNode(node));
    path.reverse();
    let previous = start;
    return path.map((point) => {
      const crossing = point.square !== previous.square; const edge = crossing ? layout.edge(previous.square, point.square) : { kind: "none", key: "" };
      const requiresDoor = edge.kind === "door" && ship.ship.doorStates?.[edge.key] !== "open";
      previous = point;
      return requiresDoor ? { ...point, doorKey: edge.key } : point;
    });
  }

  function completeLocation(ship, point) {
    const sic = layoutFor(ship?.ship || {}).footprint.get(point.square);
    return { environment: "starship", starshipId: ship.id, square: point.square, mesh: point.mesh, sicId: sic?.sicId || "", stationed: false, stationSlot: null, doorKey: point.doorKey || "" };
  }

  function chooseDestination(square, mesh, locked = false) {
    const unit = selectedUnit();
    const ship = selectedShip();
    if (!unit || !ship) return;
    if(moveSubmitting||routeMode==='custom'&&!locked)return;
    moveError='';
    if (!locked && preview && preview.square === square && preview.mesh === mesh) return;
    if (layoutFor(ship.ship).footprint.get(Number(square))?.blocked) {
      preview = { square, mesh, path: [], color: "red", locked };
      confirm.disabled = true;
      status.textContent = "The engine core blocks movement through that square.";
      renderGrid();
      return;
    }
    const station = stationAt(ship, square, mesh);
    const occupied = (combatState?.units || []).filter((entry) => entry.id !== unit.id && entry.location?.starshipId === ship.id && Number(entry.location.square) === square && Number(entry.location.mesh) === mesh).length;
    if (station && stationDestinationOccupied(ship, square, mesh, unit.id)) {
      moveError='That station is already occupied.';
      preview = { square, mesh, path: [], station, color: "red", locked };
      confirm.disabled = true;
      status.textContent = "That station is already occupied.";
      renderGrid();
      return;
    }
    if (occupied >= 2) {
      moveError='That location already holds two characters.';
      preview = { square, mesh, path: [], color: "red", locked }; confirm.disabled = true;
      status.textContent = "That location already holds two characters."; renderGrid(); return;
    }
    if (mode === "gm" && interaction === "relocate") {
      preview = { square, mesh, path: [{ square, mesh }], color: "green", locked };
      confirm.disabled = !locked;
      status.textContent = `Relocate ${unit.characterName || "combatant"} to this location.`;
      renderGrid();
      return;
    }
    let path;
    if(routeMode==='custom'){
      const last=waypoints.at(-1),start=last?{...unit,location:completeLocation(ship,last)}:unit;
      const segment=findPath(start,{square,mesh});
      if(!segment?.length){moveError=segment===null?'No legal path reaches that point. Choose another point.':'That point is already selected.';status.textContent=moveError;return;}
      waypoints.push({square,mesh,segment});path=waypoints.flatMap(p=>p.segment);
    }else path=findPath(unit,{square,mesh});
    const moveSpeed = Math.max(1, Number(unit.moveSpeed) || 1)*(window.SAShipMap.gravityEnabled(ships().find(s=>s.id===unit.location?.starshipId))?1:.5);
    preview = { square, mesh, path, station, locked, color: path === null ? "red" : path.length <= moveSpeed ? "green" : "yellow" };
    confirm.disabled = !locked || path === null || !path.length;
    confirm.textContent = boardingLink(ship,{square}) ? "Board other ship" : "Confirm Move";confirm.classList.toggle("airlock-board-button",Boolean(boardingLink(ship,{square})));
    status.textContent = path === null ? "No legal path reaches that location." : !path.length ? "That character is already there." : locked ? station ? `${path.length} unit route selected. Station here.` : `${path.length} unit route selected. Confirm the move.` : path.length <= moveSpeed ? `${path.length} unit${path.length === 1 ? "" : "s"}: click to select.` : `${path.length} units: click to select ${Math.ceil(path.length / moveSpeed)} automatic Move actions.`;
    renderGrid();
    positionLegacyConfirm();
  }

  function boundaryMarkup(ship, layout, square) {
    return window.SAShipMap.boundaryMarkup(layout, square, {
      isOpen: (key) => ship.ship.doorStates?.[key] === "open"
        || (combatState?.units || []).some((unit) => movementPresentation(unit)?.openDoorKeys.has(key)),
      doorAttributes: (key) => ({ "data-combat-door": key, title: (ship.ship.doorDamage?.[key]>=3?"Broken open":"Door — "+(ship.ship.doorDamage?.[key]||0)+"/3 breach points")+". Attack through Fire Gun or Melee; threshold 40 for Brig cell doors, otherwise 10." }),
    });
  }

  function pointCoordinates(point,columns=20) {
    return { x: point.square % columns + ((point.mesh % 3) + .5) / 3, y: Math.floor(point.square / columns) + (Math.floor(point.mesh / 3) + .5) / 3 };
  }

  function movementPresentation(unit) {
    if(unit?.carriedBy){const carrier=(combatState?.units||[]).find(u=>u.id===unit.carriedBy&&!u.carriedBy);if(carrier){const moving=movementPresentation(carrier);if(moving)return {...moving,x:moving.x+.15,walking:false};}}
    const columns=window.SAShipMap.gridColumns(ships().find(s=>s.id===unit?.location?.starshipId));
    const coords=point=>pointCoordinates(point,columns);
    return window.SACombatArena.movement(unit,coords,window.SAShipMap.gravityEnabled(ships().find(s=>s.id===unit.location?.starshipId)));
  }

  function replaceLegacyGrid(markup) {
    const previous=document.activeElement;
    const owned=previous&&grid.contains(previous);
    const square=previous?.dataset?.mapSquare,mesh=previous?.dataset?.mapMesh;
    grid.innerHTML=markup;
    // Only recover focus lost by this synchronous replacement. Never take it
    // back from another control or an independently opened prompt.
    if(!owned||previous.isConnected||dialog.classList.contains('hidden')||
       (document.activeElement!==document.body&&document.activeElement!==previous))return;
    const replacement=[...grid.querySelectorAll('[data-map-square][data-map-mesh]')]
      .find(node=>node.dataset.mapSquare===square&&node.dataset.mapMesh===mesh&&!node.disabled);
    if(replacement)replacement.focus({preventScroll:true});
    else{grid.tabIndex=-1;grid.focus({preventScroll:true});}
  }

  function renderGrid() {
    // The inline/enlarged view owns its own grid; refresh this one when opened.
    if(dialog.classList.contains("hidden"))return;
    const ship = selectedShip();
    if (!ship) { replaceLegacyGrid(""); return; }
    const hull = new Set(ship.ship.gridCells || []);
    const footprints = footprint(ship);
    const layout = layoutFor(ship.ship);
    const routeNodes = new Set((preview?.path || []).map((point) => `${point.square}:${point.mesh}`));
    const units = (combatState?.units || []).filter((unit) => unit.location?.starshipId === ship.id);
    grid.classList.toggle("show-labels", mapView.labels);
    grid.classList.toggle("hull-view", mapView.hull);
    viewInputs.forEach(input => { const key=input.dataset.combatMapView; input.disabled=window.SAShipMap.viewDisabled(mapView,key); input.checked=Boolean(mapView[key])&&!input.disabled; });
    grid.classList.toggle("high-resolution", mapView.highResolution);
    grid.classList.toggle("show-combat-mesh", mapView.combatMesh);
    grid.classList.toggle("show-walls", mapView.walls);
    grid.classList.toggle("show-stations", mapView.stations);
    const columns=layout.columns,rows=layout.rows;
    grid.style.gridTemplateColumns=`repeat(${columns},var(--cell-size))`;grid.style.width="max-content";grid.style.gridTemplateRows=`repeat(${rows},var(--cell-size))`;grid.style.aspectRatio=`${columns} / ${rows}`;
    const cellMarkup = Array.from({ length: rows*columns }, (_, square) => {
      const sic = footprints.get(square);
      const classes = ["combat-map-square", hull.has(square) ? "hull" : "", sic ? "sic" : "", preview?.square === square ? `preview-${preview.color}` : ""].filter(Boolean).join(" ");
      const style = sic ? `--sic-basic-color:${sic.color || "#197a6f"};${mapView.highResolution && sic.image ? window.SAShipMap.floorplanStyle(sic.type, sic.column, sic.row,sic) : ""}` : "";
      const tokens = units.filter((unit) => Number(unit.location.square) === square && !stationAt(ship, square, unit.location.mesh) && !movementPresentation(unit)).map((unit) => {
        const mesh = Math.max(0, Math.min(8, Number(unit.location.mesh) || 0));
        const left = ((mesh % 3) + .5) / 3 * 100;
        const top = (Math.floor(mesh / 3) + .5) / 3 * 100;
        return `<i ${window.SATokenArt.attributes(unit)} data-fallen="${Number(unit.currentHp)<=0}" data-security-droid="${Boolean(unit.securityDroid)}" data-ship-ai="${Boolean(unit.shipAi)}" class="combat-token ${unit.location.stationed ? "stationed" : ""} ${unit.id === myUnitId ? "is-self" : ""}" style="left:${left}%;top:${top}%;--token-offset-x:${tokenShift(units, unit)}px;--token-color:${esc(unit.color || "#39e58f")}" title="${esc(unit.characterName)}"></i>`;
      }).join("");
      const mesh = hull.has(square) ? `<div class="combat-mesh">${Array.from({ length: 9 }, (_, index) => {
        const occupiedStation = stationAt(ship, square, index) && stationDestinationOccupied(ship, square, index);
        return `<button type="button" class="${routeNodes.has(`${square}:${index}`) ? "route-node " : ""}${occupiedStation ? "station-occupied" : ""}" data-map-square="${square}" data-map-mesh="${index}" aria-label="${occupiedStation ? "Station occupied" : "Map location"}"></button>`;
      }).join("")}</div>` : "";
      const stations = stationMarkers(ship, sic, square);
      const destination = preview?.square === square ? `<i class="combat-map-preview-dot ${preview.color}" style="left:${(((preview.mesh % 3) + .5) / 3) * 100}%;top:${((Math.floor(preview.mesh / 3) + .5) / 3) * 100}%"></i>` : "";
      return `<div class="${classes}" title="${esc(sic?.label||'')}" style="${style}">${window.SAShipMap.surfaceMarkup(layout,square)}${sic&&sic.column===0&&sic.row===0 ? `<span class="combat-map-label" title="${esc(sic.label)}" style="width:${sic.width*100}%;height:${sic.height*100}%;--sic-width:${sic.width};--sic-height:${sic.height};--sic-words:${String(sic.label).trim().split(/\s+/).length};--sic-longest:${Math.max(...String(sic.label).split(/\s+/).map(word=>word.length))};inset:0">${esc(sic.label)}</span>` : ""}${mesh}${mapView.walls ? boundaryMarkup(ship, layout, square) : ""}${stations}${tokens}${destination}</div>`;
    }).join("");
    const movingMarkup = units.map((unit) => {
      const moving = movementPresentation(unit); if (!moving) return "";
      return `<i ${window.SATokenArt.attributes(unit)} data-security-droid="${Boolean(unit.securityDroid)}" data-moving-unit="${esc(unit.id)}" class="combat-token combat-moving-token ${unit.id === myUnitId ? "is-self" : ""}" data-walking="${moving.walking}" style="left:${moving.x / columns * 100}%;top:${moving.y / rows * 100}%;--crew-heading:${moving.heading}deg;--token-color:${esc(unit.color || "#39e58f")}" title="${esc(unit.characterName)}"></i>`;
    }).join("");
    replaceLegacyGrid(cellMarkup + movingMarkup);
    window.SAFloorplanSnapshot?.mount(grid,ship,{fullGrid:true});
    window.SAArenaUI?.shipFog(grid,ship);
    if (preview?.path?.length) {
      const start = locationFor(selectedUnit(), ship);
      const points = [start, ...preview.path].filter(Boolean).map((point) => {
        const column = point.square % columns; const row = Math.floor(point.square / columns);
        return `${column + ((point.mesh % 3) + .5) / 3},${row + (Math.floor(point.mesh / 3) + .5) / 3}`;
      }).join(" ");
      grid.insertAdjacentHTML("beforeend", `<svg class="combat-move-line" viewBox="0 0 ${columns} ${rows}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" />${waypointLabels(columns)}</svg>`);
    }
  }

  function statValue(ship, ...keys) {
    if (keys.includes("moveSpeed")) return window.SAShipMap.propulsion(ship).moveSpeed;
    for (const key of keys) {
      const value = ship?.[key] ?? ship?.ship?.[key] ?? ship?.ship?.confirmed?.[key];
      if (value !== undefined && value !== null && value !== "") return value;
    }
    return 0;
  }

  function renderStats() {
    const record = selectedShip();
    if (!stats || !record) { if (stats) stats.innerHTML = ""; return; }
    const ship = record.ship || {};
    const hullMax = Number(statValue(record, "maximumHullHp")) || ship.gridCells?.length || 0;
    const hull = Number(record.currentHullHp ?? ship.currentHullHp ?? ship.confirmed?.currentHullHp ?? hullMax);
    const shieldMax = Number(statValue(record, "maximumShieldHp")) || 0;
    const shield = Number(record.currentShieldHp ?? ship.currentShieldHp ?? ship.confirmed?.currentShieldHp ?? shieldMax);
    const power = window.SAShipPower.output(record, combatState?.units || []);
    const fields = [
      ["Shield", `${shield}/${shieldMax}`], ["Hull", `${hull}/${hullMax}`],
      ["Defense", statValue(record, "defenseScore", "defense")], ["Movement", statValue(record, "moveSpeed", "movement")],
      ["Detection", window.SAShipMap.sensorStats(record).range], ["Security", window.SAShipMap.firewallStats(record)],
      ["EN", power.en], ["AU", record.auState ? `${record.auState.current}/${record.auState.maximum}` : power.au], ["Scale", statValue(record, "scaleRank", "scale")],
    ];
    stats.innerHTML = fields.map(([label, value]) => `<span><small>${label}</small><strong>${label === "Hull" ? window.SAHealthDisplay.hull(record, mode === "gm") : label === "Shield" ? window.SAHealthDisplay.shields(record, mode === "gm") : esc(value)}</strong></span>`).join("");
  }

  function statsMarkup(record, summary = false) {
    const ship = record?.ship || {};
    const hullMax = Number(statValue(record, "maximumHullHp")) || ship.gridCells?.length || 0;
    const hull = Number(record.currentHullHp ?? ship.currentHullHp ?? ship.confirmed?.currentHullHp ?? hullMax);
    const shieldMax = Number(statValue(record, "maximumShieldHp")) || 0;
    const shield = Number(record.currentShieldHp ?? ship.currentShieldHp ?? ship.confirmed?.currentShieldHp ?? shieldMax);
    const power = window.SAShipPower.output(record, combatState?.units || []);
    const fields = [
      ["Shield", `${shield}/${shieldMax}`], ["Hull", `${hull}/${hullMax}`],
      ["Defense", statValue(record, "defenseScore", "defense")], ["Movement", statValue(record, "moveSpeed", "movement")],
      ["Detection", window.SAShipMap.sensorStats(record).range], ["Security", window.SAShipMap.firewallStats(record)],
      ["EN", power.en], ["AU", record.auState ? `${record.auState.current}/${record.auState.maximum}` : power.au], ["Scale", statValue(record, "scaleRank", "scale")],
    ];
    return fields.filter(([label])=>!summary||!["Shield","Hull","Defense","AU"].includes(label)).map(([label, value]) => `<span><small>${label}</small><strong>${label === "Hull" ? window.SAHealthDisplay.hull(record, mode === "gm") : label === "Shield" ? window.SAHealthDisplay.shields(record, mode === "gm") : esc(value)}</strong></span>`).join("");
  }

  function stationChoiceMarkup(record, unit) {
    if (!unit) return '';
    const choices=[],seatCounts=new Map();
    for (const [square,sic] of footprint(record)) {
      for (const station of sic.stations || []) {
        if(station.x!==sic.column||station.y!==sic.row)continue;
        const occupied=stationDestinationOccupied(record,square,station.mesh,unit.id);
        const here=Number(unit.location?.square)===square&&Number(unit.location?.mesh)===station.mesh;
        const seat=(seatCounts.get(sic.label)||0)+1;seatCounts.set(sic.label,seat);
        choices.push(`<option value="${square}:${station.mesh}" ${occupied||here?'disabled':''}>${esc(sic.label)} — station ${seat}${occupied?' (occupied)':here?' (current)':''}</option>`);
      }
    }
    return choices.length?`<label class="interior-station-choice">Go to station <select data-interior-station aria-label="Choose a station"><option value="">Choose a station…</option>${choices.join('')}</select></label>`:'';
  }

  // Saved control assignment owns the visual column; never use alternating indices.
  function interiorRotation(record) {
    return window.SAShipMap.displayRotation(record,record.controlType==='gm'?270:90);
  }
  function orientedGridPoint(grid,x,y,inverse=false){
    return window.SAShipMap.orientPoint(x,y,Number(grid.style.getPropertyValue('--inline-cols')),Number(grid.style.getPropertyValue('--inline-rows')),Number(grid.dataset.displayRotation),inverse);
  }
  function setInlineSize(grid,size){
    grid.style.setProperty('--preview-cell-size',size+'px');
    grid.parentElement.style.setProperty('--preview-cell-size',size+'px');
  }

  function inlineMapMarkup(record, expanded = false, componentPreview = false, doorPicker = null) {
    const ship = record.ship || {};
    const viewOptions=componentPreview?{hull:false,labels:true,highResolution:true,combatMesh:false,walls:true,stations:false}:mapView;
    const rotation=interiorRotation(record),sideways=rotation%180!==0;
    const columns=window.SAShipMap.gridColumns(record);
    const cells = [...new Set([...(ship.gridCells || []), ...window.SAShipMap.triangleCells(ship), ...layoutFor(ship).footprint.keys()])];
    if (!cells.length) return '<p class="inline-map-empty">This starship has no confirmed floorplan.</p>';
    const rows = cells.map((cell) => Math.floor(cell / columns));
    const cols = cells.map((cell) => cell % columns);
    const minRow = Math.min(...rows), maxRow = Math.max(...rows);
    const minCol = Math.min(...cols), maxCol = Math.max(...cols);
    const rowCount = maxRow - minRow + 1;
    const colCount = maxCol - minCol + 1;
    const hull = new Set(ship.gridCells || []);
    const hullRows = [...hull].map(cell => Math.floor(cell / columns));
    const hullCols = [...hull].map(cell => cell % columns);
    const hullBounds = hull.size ? {
      column: Math.min(...hullCols) - minCol, row: Math.min(...hullRows) - minRow,
      columns: Math.max(...hullCols) - Math.min(...hullCols) + 1,
      rows: Math.max(...hullRows) - Math.min(...hullRows) + 1
    } : { column: 0, row: 0, columns: colCount, rows: rowCount };
    const footprints = footprint(record);
    const layout = layoutFor(ship);
    const activePreview = !componentPreview && selectedShipId === record.id ? preview : null;
    const routeNodes = new Set((activePreview?.path || []).map((point) => `${point.square}:${point.mesh}`));
    const units = (componentPreview ? [] : combatState?.units || []).filter((unit) => unit.location?.starshipId === record.id);
    const classes = ["combat-map-grid", "inline-combat-map-grid", !componentPreview && interaction === "move" && selectedShipId === record.id ? "interior-selecting" : "", viewOptions.hull ? "hull-view" : "", viewOptions.labels ? "show-labels" : "", viewOptions.highResolution ? "high-resolution" : "", viewOptions.combatMesh ? "show-combat-mesh" : "", viewOptions.walls ? "show-walls" : "", viewOptions.stations ? "show-stations" : ""].filter(Boolean).join(" ");
    const squares = [];
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let column = minCol; column <= maxCol; column += 1) {
        const square = row * columns + column;
        const sic = footprints.get(square);
        const cellClasses = ["combat-map-square", hull.has(square) ? "hull" : "", sic ? "sic" : "", activePreview?.square === square ? `preview-${activePreview.color}` : ""].filter(Boolean).join(" ");
        const style = sic ? `--sic-basic-color:${sic.color || "#197a6f"};${viewOptions.highResolution && sic.image ? window.SAShipMap.floorplanStyle(sic.type, sic.column, sic.row,sic) : ""}` : "";
        const tokens = units.filter((unit) => Number(unit.location.square) === square && !stationAt(record, square, unit.location.mesh) && !movementPresentation(unit)).map((unit) => {
          const mesh = Math.max(0, Math.min(8, Number(unit.location.mesh) || 0));
          return `<i ${window.SATokenArt.attributes(unit)} data-fallen="${Number(unit.currentHp)<=0}" data-security-droid="${Boolean(unit.securityDroid)}" data-ship-ai="${Boolean(unit.shipAi)}" class="combat-token ${unit.location.stationed ? "stationed" : ""} ${unit.id === myUnitId ? "is-self" : ""}" style="left:${((mesh % 3) + .5) / 3 * 100}%;top:${(Math.floor(mesh / 3) + .5) / 3 * 100}%;--token-offset-x:${tokenShift(units, unit)}px;--token-color:${esc(unit.color || "#39e58f")}" title="${esc(unit.characterName)}"></i>`;
        }).join("");
        const mesh = !componentPreview && hull.has(square) ? `<div class="combat-mesh">${Array.from({ length: 9 }, (_, index) => {
          const occupiedStation = stationAt(record, square, index) && stationDestinationOccupied(record, square, index);
          return `<button type="button" class="${routeNodes.has(`${square}:${index}`) ? "route-node " : ""}${occupiedStation ? "station-occupied" : ""}" data-map-square="${square}" data-map-mesh="${index}" aria-label="${occupiedStation ? "Station occupied" : "Map location"}"></button>`;
        }).join("")}</div>` : "";
        const stations = componentPreview ? "" : stationMarkers(record, sic, square);
        const destination = activePreview?.square === square ? `<i class="combat-map-preview-dot ${activePreview.color}" style="left:${(((activePreview.mesh % 3) + .5) / 3) * 100}%;top:${((Math.floor(activePreview.mesh / 3) + .5) / 3) * 100}%"></i>` : "";
        const edges = !viewOptions.walls ? "" : doorPicker ? doorPicker.edges(layout, square, key => ship.doorStates?.[key] === "open")
          : componentPreview ? window.SAShipMap.boundaryMarkup(layout, square) : boundaryMarkup(record, layout, square);
        squares.push(`<div class="${cellClasses}" title="${esc(sic?.label||'')}" data-inline-square="${square}" ${componentPreview&&sic?`data-component-sic="${esc(sic.sicId)}"`:""} style="${style}">${window.SAShipMap.surfaceMarkup(layout,square)}${sic&&sic.column===0&&sic.row===0 ? `<span class="combat-map-label" title="${esc(sic.label)}" style="width:${sic.width*100}%;height:${sic.height*100}%;--sic-width:${sic.width};--sic-height:${sic.height};--sic-words:${String(sic.label).trim().split(/\s+/).length};--sic-longest:${Math.max(...String(sic.label).split(/\s+/).map(word=>word.length))};inset:0">${esc(sic.label)}</span>` : ""}${mesh}${edges}${stations}${tokens}${destination}</div>`);
      }
    }
    const moving = units.map((unit) => {
      const point = movementPresentation(unit);
      if (!point) return "";
      const left = ((point.x - minCol) / colCount) * 100;
      const top = ((point.y - minRow) / rowCount) * 100;
      return `<i ${window.SATokenArt.attributes(unit)} data-security-droid="${Boolean(unit.securityDroid)}" data-moving-unit="${esc(unit.id)}" class="combat-token combat-moving-token ${unit.id === myUnitId ? "is-self" : ""}" data-walking="${point.walking}" style="left:${left}%;top:${top}%;--crew-heading:${point.heading}deg;--token-color:${esc(unit.color || "#39e58f")}" title="${esc(unit.characterName)}"></i>`;
    }).join("");
    let line = "";
    if (activePreview?.path?.length) {
      const start = locationFor(selectedUnit(), record);
      const points = [start, ...activePreview.path].filter(Boolean).map((point) => {
        const x = point.square % columns - minCol + ((point.mesh % 3) + .5) / 3;
        const y = Math.floor(point.square / columns) - minRow + (Math.floor(point.mesh / 3) + .5) / 3;
        return `${x},${y}`;
      }).join(" ");
      line = `<svg class="combat-move-line" viewBox="0 0 ${colCount} ${rowCount}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" />${waypointLabels(columns,minCol,minRow)}</svg>`;
    }
    const pickerFog = doorPicker?.visibility ? window.SAArenaUI.pickerFog(doorPicker.visibility, {
      x:minCol*3, y:minRow*3, width:colCount*3, height:rowCount*3
    }) : "";
    const previewSize = doorPicker ? 'var(--picker-cell-size)' : '32px';
    if(componentPreview) return `<div class="inline-map-orientation" style="--display-cols:${sideways?rowCount:colCount};--display-rows:${sideways?colCount:rowCount};--preview-cell-size:${previewSize}"><div class="${classes}" data-display-rotation="${rotation}" style="--inline-cols:${colCount};--inline-rows:${rowCount};--preview-cell-size:${previewSize}">${squares.join("")}${pickerFog}</div></div>`;
    const isSelected = selectedShipId === record.id;
    const selected = selectedUnit();
    const movingUnit = selected?.timedAction?.kind === "move" && selected.location?.starshipId === record.id;
    const station = activePreview?.station;
    const prompt = isSelected && interaction === "move"
      ? moveSubmitting ? "Starting movement..." : moveError || (activePreview?.locked ? `${activePreview.path?.length || 0} unit route selected.` : "Point to preview a route; click to select. Or choose a station below.")
      : "Live interior view";
    return `<div class="combat-map-stats">${statsMarkup(record)}</div><div class="inline-map-toolbar"><span>${esc(prompt)}</span></div>
      <div class="inline-map-stage"><div class="inline-map-viewport"><div class="inline-map-orientation" style="--display-cols:${sideways?rowCount:colCount};--display-rows:${sideways?colCount:rowCount};--preview-cell-size:${inlineZoom.get(record.id)||72}px"><div class="${classes}" data-display-rotation="${rotation}" data-origin-column="${minCol}" data-origin-row="${minRow}" data-hull-column="${hullBounds.column}" data-hull-row="${hullBounds.row}" data-hull-columns="${hullBounds.columns}" data-hull-rows="${hullBounds.rows}" style="--inline-cols:${colCount};--inline-rows:${rowCount};--preview-cell-size:${inlineZoom.get(record.id)||72}px">${squares.join("")}${moving}${line}</div></div></div>
      ${isSelected && interaction === "move" ? `<div class="inline-map-move-controls">${stationChoiceMarkup(record,selected)}<div class="inline-map-actions">${routeControls()}${selected?.location?.stationed && !selected.shipAi ? `<button type="button" data-inline-get-up ${moveSubmitting || !stationExitAvailable(selected) ? "disabled" : ""}>Get Up</button>` : ""}<button type="button" data-inline-cancel-move ${moveSubmitting ? "disabled" : ""}>Cancel</button><button type="button" class="primary" data-inline-confirm-move ${activePreview?.locked && activePreview?.path?.length && !moveSubmitting ? "" : "disabled"} aria-busy="${moveSubmitting}">${moveSubmitting ? "Starting..." : boardingLink(record,activePreview) ? "Board other ship" : "Confirm Move"}</button></div></div>` : movingUnit ? `<span class="inline-moving-status">${esc(selected.characterName)} is moving</span>` : ""}</div><div class="inline-map-footer"><div class="inline-map-view-controls">${window.SAShipMap.viewControls(mapView,expanded?'data-shared-interior-view':'data-inline-map-view')}</div><div class="inline-map-zoom"><button type="button" data-preview-zoom="-1" aria-label="Zoom out interior" title="Zoom out interior">&#8722;</button><button type="button" data-preview-zoom="1" aria-label="Zoom in interior" title="Zoom in interior">+</button><button type="button" data-interior-fit title="Fit Ship" aria-label="Fit Ship">Fit Ship</button><button type="button" data-interior-focus title="Zoom to character">Enlarge</button><button type="button" data-expand-interior title="Enlarge ship interior" aria-label="Enlarge ship interior">&#x26F6;</button></div></div>`;
  }

  const inlineMarkupCache = new WeakMap();
  const inlineStateCache = new WeakMap();
  const inlineStatsCache = new WeakMap();
  function interiorStateKey(record) {
    const ship=record.ship||{};
    // AU/ATB/gravity clocks must not rebuild thousands of unchanged map cells.
    const atmosphere=Object.entries(ship.atmosphereState?.cells||{}).map(([cell,o2])=>[cell,Math.ceil(o2-1e-7)]);
    const crew=(combatState?.units||[]).filter(u=>u.location?.starshipId===record.id).map(u=>[u.id,u.characterName,u.color,u.raceId,u.raceType,u.iconRace,u.iconVariant,u.shipAi,u.location,u.timedAction?{...u.timedAction,remaining:0}:null,u.travelRoute,u.defeatedAt]);
    return JSON.stringify([ship.gridCells,ship.triangleCells,ship.floorFinishes,ship.zoneColumns,ship.zoneRows,ship.placements,ship.sicInventory,ship.doorStates,ship.airlocks,ship.airlockStates,ship.breachState,ship.shipDirection,ship.shipRotation,ship.unifiedShipFacing,interiorRotation(record),ship.thrusterDirection,atmosphere,ship.fieldState?.systems,ship.fieldState?.docking,record.characterLocations,crew,mode,mapView,selectedShipId,selectedUnitId,myUnitId,interaction,preview,inlineZoom.get(record.id),moveSubmitting,moveError]);
  }
  const inlineZoom = new Map();
  const fitObservers=new Map();
  const manualInlineViews=new WeakSet();
  // Client-only cameras outlive replaceable DOM hosts; no camera data is sent to the room.
  const interiorCameras=new Map();
  function reserveInteriorControls(host){
    const viewport=host.querySelector('.inline-map-viewport'),footer=host.querySelector('.inline-map-footer');
    const v=viewport?.getBoundingClientRect?.(),f=footer?.getBoundingClientRect?.();
    const bottom=v&&f&&f.top<v.bottom&&f.bottom>v.top?Math.min(viewport.clientHeight,Math.max(0,v.bottom-f.top+8)):0;
    viewport?.style?.setProperty('--interior-bottom-inset',bottom+'px');
    return bottom;
  }
  const cameraKey=host=>`${combatState?.encounterId||combatState?.roomCode||''}:${host===expandedMap?.host?'expanded':'inline'}:${host.dataset.inlineShipMap}`;
  function rememberInlineView(host){
    const viewport=host?.querySelector('.inline-map-viewport'),grid=host?.querySelector('.inline-combat-map-grid');
    if(!viewport?.clientWidth||!grid)return;
    const size=host===expandedMap?.host?expandedMap.cellSize:inlineZoom.get(host.dataset.inlineShipMap);
    if(!size)return;
    const v=viewport.getBoundingClientRect(),g=grid.getBoundingClientRect();
    const point=orientedGridPoint(grid,(v.left+viewport.clientWidth/2-g.left)/size,(v.top+viewport.clientHeight/2-g.top)/size,true);
    interiorCameras.set(cameraKey(host),{size,x:Number(grid.dataset.originColumn||0)+point.x,y:Number(grid.dataset.originRow||0)+point.y});
  }
  function restoreInlineView(host){
    reserveInteriorControls(host);
    const saved=interiorCameras.get(cameraKey(host)),viewport=host.querySelector('.inline-map-viewport'),grid=host.querySelector('.inline-combat-map-grid');
    if(!saved||!viewport?.clientWidth||!grid)return false;
    if(host===expandedMap?.host){expandedMap.cellSize=saved.size;expandedMap.dialog.style.setProperty('--expanded-cell-size',saved.size+'px');}
    else{inlineZoom.set(host.dataset.inlineShipMap,saved.size);setInlineSize(grid,saved.size);}
    const v=viewport.getBoundingClientRect(),g=grid.getBoundingClientRect();
    const point=orientedGridPoint(grid,saved.x-Number(grid.dataset.originColumn||0),saved.y-Number(grid.dataset.originRow||0));
    viewport.scrollLeft+=g.left-v.left+point.x*saved.size-viewport.clientWidth/2;
    viewport.scrollTop+=g.top-v.top+point.y*saved.size-viewport.clientHeight/2;
    return true;
  }

  function fitInline(host){
    const viewport=host.querySelector('.inline-map-viewport'),grid=host.querySelector('.inline-combat-map-grid');
    if(!viewport?.clientWidth||!viewport.clientHeight||!grid)return;
    // Crew can only move on normal hull. Long exterior weapons should not shrink its click targets.
    const moving=interaction==='move'&&selectedShipId===host.dataset.inlineShipMap;
    const cols=Number(moving&&grid.dataset.hullColumns||grid.style.getPropertyValue('--inline-cols')),
      rows=Number(moving&&grid.dataset.hullRows||grid.style.getPropertyValue('--inline-rows'));
    const sideways=Number(grid.dataset.displayRotation)%180!==0;
    const bottomInset=Number.parseFloat(viewport.style?.getPropertyValue('--interior-bottom-inset'))||0;
    const size=Math.max(1,Math.min(96,(viewport.clientWidth-32)/(sideways?rows:cols),(viewport.clientHeight-bottomInset-32)/(sideways?cols:rows)));
    if(host===expandedMap?.host){expandedMap.cellSize=size;expandedMap.dialog.style.setProperty('--expanded-cell-size',size+'px');}
    else{inlineZoom.set(host.dataset.inlineShipMap,size);setInlineSize(grid,size);}
    manualInlineViews.delete(host);viewport.scrollLeft=0;viewport.scrollTop=0;
    if(moving){
      const gridRect=grid.getBoundingClientRect(),viewRect=viewport.getBoundingClientRect();
      const point=orientedGridPoint(grid,Number(grid.dataset.hullColumn||0)+cols/2,Number(grid.dataset.hullRow||0)+rows/2);
      viewport.scrollLeft=Math.max(0,gridRect.left-viewRect.left+point.x*size-viewport.clientWidth/2);
      viewport.scrollTop=Math.max(0,gridRect.top-viewRect.top+point.y*size-(viewport.clientHeight-bottomInset)/2);
    }
    rememberInlineView(host);
  }
  function watchFit(host){
    for(const [node,observer] of fitObservers)if(!node.isConnected){observer.disconnect();fitObservers.delete(node);}
    if(fitObservers.has(host))return;
    let width=0,height=0,inset=0;
    const observer=new ResizeObserver(()=>{
      const viewport=host.querySelector('.inline-map-viewport');
      const w=viewport?.clientWidth||0,h=viewport?.clientHeight||0;
      const bottom=reserveInteriorControls(host);
      if(w&&h&&(w!==width||h!==height||bottom!==inset)){if(!restoreInlineView(host))fitInline(host);}
      width=w;height=h;inset=bottom;positionInlineConfirm(host);
    });
    fitObservers.set(host,observer);observer.observe(host);
    const footer=host.querySelector('.inline-map-footer');if(footer)observer.observe(footer);

  }

  function movementCanvasHeight(screenHeight, obstruction, toolbarHeight, footerHeight) {
    return Math.max(200,Math.min(620,screenHeight-obstruction-toolbarHeight-footerHeight-28));
  }
  function movementScreen(host) {
    let owner=window,top=host.getBoundingClientRect().top,obstruction=0;
    for(;;){
      let barHeight=0;
      for(const bar of owner.document.querySelectorAll('#globalCharacterHud,.gm-adjustment-bar,.showcase-toolbar')){
        if(!bar.getClientRects().length)continue;
        const style=owner.getComputedStyle(bar);
        if(['sticky','fixed'].includes(style.position)&&style.top!=='auto')barHeight=Math.max(barHeight,(parseFloat(style.top)||0)+bar.getBoundingClientRect().height);
      }
      obstruction+=barHeight;
      let frame;try{frame=owner.frameElement;}catch{}
      if(!frame)break;
      top+=frame.getBoundingClientRect().top+frame.clientTop;owner=owner.parent;
    }
    return {owner,top,obstruction:obstruction+8};
  }
  function fitMoveToScreen(host,scroll=false) {
    if(!host?.isConnected||interaction!=='move')return;
    const screen=movementScreen(host),toolbar=host.querySelector('.inline-map-toolbar'),footer=host.querySelector('.inline-map-footer');
    const height=movementCanvasHeight(screen.owner.innerHeight,screen.obstruction,toolbar?.getBoundingClientRect().height||0,footer?.getBoundingClientRect().height||0);
    host.style.setProperty('--movement-map-height',height+'px');
    fitInline(host);
    if(scroll){
      // scrollIntoView alone can stop at a tall iframe; finish in its actual outer viewport.
      host.scrollIntoView({behavior:'instant',block:'start'});
      const next=movementScreen(host);next.owner.scrollBy({top:next.top-next.obstruction,left:0,behavior:'instant'});
    }
  }

  function closeExpandedMap() {
    if (!expandedMap) return;
    const previous = expandedMap;
    expandedMap = null;
      previous.removeDashboardListener?.();
    previous.dialog.close();
    previous.dialog.remove();
    requestAppRender();
    previous.source?.focus({ preventScroll: true });
    renderInlineMaps();
  }

  function centerInterior(host) {
    const candidates=[selectedUnit(),combatState?.units?.find(u=>u.id===myUnitId),combatState?.units?.find(u=>u.id===combatState.activeId)];
    const unit=candidates.find(u=>u?.location?.starshipId===host?.dataset.inlineShipMap);
    const viewport = host?.querySelector(".inline-map-viewport");
    if(unit?.location?.starshipId!==host?.dataset.inlineShipMap)return;
    const cell = host?.querySelector(`[data-map-square="${Number(unit?.location?.square)}"][data-map-mesh="${Number(unit?.location?.mesh)}"]`);
    if (!viewport || !cell) return;
    const target = cell.getBoundingClientRect(), bounds = viewport.getBoundingClientRect();
    viewport.scrollLeft += target.left - bounds.left - viewport.clientWidth / 2 + target.width / 2;
    viewport.scrollTop += target.top - bounds.top - viewport.clientHeight / 2 + target.height / 2;
  }

  function zoomInterior(host,factor,focus=false){
    const viewport=host.querySelector('.inline-map-viewport'),grid=host.querySelector('.inline-combat-map-grid');if(!viewport||!grid)return;
    const old=host===expandedMap?.host?expandedMap.cellSize:inlineZoom.get(host.dataset.inlineShipMap)||72;
    const x=(viewport.scrollLeft+viewport.clientWidth/2)/old,y=(viewport.scrollTop+viewport.clientHeight/2)/old;
    const size=Math.max(6,Math.min(viewport.clientWidth/4,focus?viewport.clientWidth/15:old*factor));
    manualInlineViews.add(host);
    if(host===expandedMap?.host){expandedMap.cellSize=size;expandedMap.dialog.style.setProperty('--expanded-cell-size',size+'px');}
    else{inlineZoom.set(host.dataset.inlineShipMap,size);setInlineSize(grid,size);}
    viewport.scrollLeft=x*size-viewport.clientWidth/2;viewport.scrollTop=y*size-viewport.clientHeight/2;
    if(focus)centerInterior(host);
    rememberInlineView(host);positionInlineConfirm(host);
  }
  let interiorLoading=false;
  async function expandInterior(host, source) {
    if(interiorLoading)return;
    interiorLoading=true;
    closeExpandedMap();
    let owner = window;
    try { while (owner.parent !== owner && owner.parent.document) owner = owner.parent; } catch (_) { /* Use the highest same-origin viewport. */ }
    const doc = owner.document;
    source.disabled=true;source.setAttribute('aria-busy','true');
    try {
      // A hosted stylesheet can arrive much later than its dialog markup.
      await Promise.all([...document.querySelectorAll('link[rel="stylesheet"][href*="ship-combat-map.css"],link[rel="stylesheet"][href*="ship-map-presentation.css"],link[rel="stylesheet"][href*="ship-floorplan-snapshot.css"],link[rel="stylesheet"][href*="combat-arena.css"],link[rel="stylesheet"][href*="token-art.css"],link[rel="stylesheet"][href*="movement-controls.css"]')].map(link=>{
        const existing=[...doc.querySelectorAll('link[rel="stylesheet"]')].find(candidate=>candidate.href===link.href);
        if(existing?.sheet)return Promise.resolve();
        return new Promise((resolve,reject)=>{
          const copy=existing||doc.createElement('link');
          const finish=error=>{owner.clearTimeout(timer);copy.removeEventListener('load',loaded);copy.removeEventListener('error',failed);if(error){if(copy!==link)copy.remove();reject(error);}else resolve();};
          const loaded=()=>finish(),failed=()=>finish(new Error('The ship interior could not load. Please try again.'));
          const timer=owner.setTimeout(failed,15000);
          copy.addEventListener('load',loaded,{once:true});copy.addEventListener('error',failed,{once:true});
          if(!existing){copy.rel='stylesheet';copy.href=link.href;copy.dataset.interiorMapStyles='';doc.head.append(copy);}
        });
      }));
    } catch(error) {owner.alert(error.message);return;}
    finally {interiorLoading=false;source.disabled=false;source.removeAttribute('aria-busy');}
    if(!host.isConnected)return;
    const shell = doc.createElement("dialog");
    shell.className = "expanded-interior-dialog";
    const record = ships().find((entry) => entry.id === host.dataset.inlineShipMap);
    shell.innerHTML = `<header><strong>${esc(record?.title || "Starship Interior")}</strong><button type="button" data-interior-back>Back</button></header><section data-inline-ship-map="${esc(host.dataset.inlineShipMap)}"></section>`;
    const mapHost = shell.querySelector("[data-inline-ship-map]");
    expandedMap = { dialog: shell, host: mapHost, source, cellSize: 96 };
    shell.addEventListener('close',()=>{if(expandedMap?.dialog===shell)closeExpandedMap();});
    if(record?.ship?.gridCells?.length){
      const frame=doc.createElement('iframe');frame.title='Live ship dashboard';
      frame.className='combat-ship-dashboard';
      frame.src=new URL('starship.html?embeddedRecord=1&details=1&view=1&combatDashboard=1',location.href).href;
      const receive=event=>{
        if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
        if(event.data?.type==='sa-ship-detail-ready'){
          const value=bridge()?.shipDashboardData?.(record.id);
          if(value)frame.contentWindow.postMessage({type:'sa-ship-detail-data',...value},location.origin);
        }
        if(event.data?.type==='sa-character-sheet-height')frame.style.height=Math.max(180,Number(event.data.height)||180)+'px';
      };
      owner.addEventListener('message',receive);
      expandedMap.dashboard=frame;
      expandedMap.removeDashboardListener=()=>owner.removeEventListener('message',receive);
      const currentStats=doc.createElement('section');currentStats.className='combat-dashboard-live construction-summary';currentStats.setAttribute('aria-label','Current ship statistics');currentStats.innerHTML=statsMarkup(record);shell.append(currentStats);
      shell.append(frame);
    }
    shell.addEventListener("cancel", (event) => { event.preventDefault(); closeExpandedMap(); });
    shell.addEventListener("click", (event) => {
      if (event.target.closest("[data-interior-back]")) return closeExpandedMap();

    });
    if (doc !== document) {
      shell.addEventListener("click",handleRouteControls,true);
      shell.addEventListener("click", handleInlineClick, true);
      shell.addEventListener("change",handleSharedInteriorView);
      shell.addEventListener("pointerover", handleInlineHover);
      shell.addEventListener("click", handleInlinePointer, true);
    }
    doc.body.append(shell);
    renderInlineMaps(shell);
    shell.addEventListener('change',handleInteriorStation);
    shell.showModal();
    owner.requestAnimationFrame(() => {if(!restoreInlineView(mapHost))fitInline(mapHost);});
  }

  window.addEventListener("pagehide", closeExpandedMap);

  function renderInlineMaps(root = document, force = false) {
    const shared = document.querySelector('.shared-interior-controls');
    if (shared) {
      if (!shared.children.length) {
        shared.innerHTML = window.SAShipMap.viewControls(mapView,'data-shared-interior-view');
        shared.querySelector('[data-shared-interior-view="highResolution"]').parentElement.querySelector('span').textContent='High Resolution';
      }
      for (const input of shared.querySelectorAll('input')) {
        const key=input.dataset.sharedInteriorView;
        input.disabled=window.SAShipMap.viewDisabled(mapView,key);
        input.checked=!!mapView[key]&&!input.disabled;
      }
    }
    if (root === document && expandedMap) {
      const value=bridge()?.shipDashboardData?.(expandedMap.host.dataset.inlineShipMap);
      if(!value||value.record.destroyedAt){closeExpandedMap();return;}
      const currentStats=expandedMap.dialog.querySelector('.combat-dashboard-live'),markup=statsMarkup(value.record);
      if(currentStats&&currentStats.innerHTML!==markup)currentStats.innerHTML=markup;
      if(value&&expandedMap.dashboard)expandedMap.dashboard.contentWindow?.postMessage({type:'sa-ship-detail-update',record:value.record,characters:value.campaign.characters,partyCredits:value.campaign.shipCredits},location.origin);
      renderInlineMaps(expandedMap.dialog, force);
      return; /* Covered inline maps refresh on close, not on each walking update. */
    }
    root.querySelectorAll?.("[data-inline-ship-map]").forEach((host) => {
      const record = ships().find((entry) => entry.id === host.dataset.inlineShipMap);
      const lane = host.closest(".ship-combat-lane");
      const target = interaction === "move" && selectedShipId === record?.id;
      lane?.classList.toggle("inline-move-target", target);
      if (!record) return;
      const summary=lane?.querySelector('.ship-summary-stats');
      const liveStats=statsMarkup(record,true);
      if(summary&&summary.innerHTML!==liveStats)summary.innerHTML=liveStats;

      watchFit(host);
      const stateKey=interiorStateKey(record);
      if(!force && inlineStateCache.get(host)===stateKey){
        const stats=statsMarkup(record),node=host.querySelector('.combat-map-stats');
        if(node&&inlineStatsCache.get(host)!==stats){node.innerHTML=stats;inlineStatsCache.set(host,stats);}
        window.SAWarpEffects?.updateMap(record,host.querySelector('.inline-combat-map-grid'));
        updateMovingTokens(host,record);
        window.SADroneMap?.update(host.querySelectorAll('.inline-combat-map-grid'),record.ship,window.SAShipTargets.drones(combatState).filter(d=>d.targetId===record.id));
        return;
      }
      const markup = inlineMapMarkup(record, Boolean(host.closest('.expanded-interior-dialog')));
      if (inlineMarkupCache.get(host) !== markup) {
        if(!interiorCameras.has(cameraKey(host)))rememberInlineView(host);
        host.innerHTML = markup;
        const highResolution=host.querySelector('[data-shared-interior-view=highResolution]');
        if(highResolution)highResolution.parentElement.querySelector('span').textContent='High Resolution';
        restoreInlineView(host);
        host.querySelector('.inline-map-viewport')?.addEventListener('scroll',()=>{rememberInlineView(host);positionInlineConfirm(host);},{passive:true});
        inlineMarkupCache.set(host, markup);
      }
      window.SAWarpEffects?.updateMap(record,host.querySelector('.inline-combat-map-grid'));
      positionInlineConfirm(host);
      inlineStateCache.set(host,stateKey);
      inlineStatsCache.set(host,statsMarkup(record));
      window.SAFloorplanSnapshot?.mount(host.querySelector('.inline-combat-map-grid'),record);
      window.SAArenaUI?.shipFog(host,record);
      window.SADroneMap?.update(host.querySelectorAll('.inline-combat-map-grid'),record.ship,window.SAShipTargets.drones(combatState).filter(d=>d.targetId===record.id));
    });
  }

  function refreshInlinePreview(host) {
    if(host?.dataset.inlineShipMap!==selectedShipId)return;
    if (expandedMap && host !== expandedMap.host) refreshInlinePreview(expandedMap.host);
    const record = ships().find((entry) => entry.id === host?.dataset.inlineShipMap);
    const mapGrid = host?.querySelector(".inline-combat-map-grid");
    if (!record || !mapGrid) return;
    mapGrid.querySelectorAll(".combat-map-square.preview-green,.combat-map-square.preview-yellow,.combat-map-square.preview-red").forEach((cell) => cell.classList.remove("preview-green", "preview-yellow", "preview-red"));
    mapGrid.querySelectorAll(".combat-map-preview-dot,.combat-move-line").forEach((node) => node.remove());
    mapGrid.querySelectorAll("[data-map-square].route-node").forEach((node) => node.classList.remove("route-node"));
    const routeNodes = new Set((preview?.path || []).map((point) => `${point.square}:${point.mesh}`));
    routeNodes.forEach((key) => {
      const [square, mesh] = key.split(":");
      mapGrid.querySelector(`[data-map-square="${square}"][data-map-mesh="${mesh}"]`)?.classList.add("route-node");
    });
    if (preview) {
      const targetButton = mapGrid.querySelector(`[data-map-square="${preview.square}"][data-map-mesh="${preview.mesh}"]`);
      const targetCell = targetButton?.closest(".combat-map-square");
      targetCell?.classList.add(`preview-${preview.color}`);
      targetCell?.insertAdjacentHTML("beforeend", `<i class="combat-map-preview-dot ${preview.color}" style="left:${(((preview.mesh % 3) + .5) / 3) * 100}%;top:${((Math.floor(preview.mesh / 3) + .5) / 3) * 100}%"></i>`);
    }
    if (preview?.path?.length) {
      const columns=window.SAShipMap.gridColumns(record);
    const cells = [...new Set([...(record.ship.gridCells || []), ...window.SAShipMap.triangleCells(record.ship), ...layoutFor(record.ship).footprint.keys()])];
      const rows = cells.map((cell) => Math.floor(cell / columns));
      const cols = cells.map((cell) => cell % columns);
      const minRow = Math.min(...rows), maxRow = Math.max(...rows), minCol = Math.min(...cols), maxCol = Math.max(...cols);
      const points = [locationFor(selectedUnit(), record), ...preview.path].filter(Boolean).map((point) => {
        const x = point.square % columns - minCol + ((point.mesh % 3) + .5) / 3;
        const y = Math.floor(point.square / columns) - minRow + (Math.floor(point.mesh / 3) + .5) / 3;
        return `${x},${y}`;
      }).join(" ");
      mapGrid.insertAdjacentHTML("beforeend", `<svg class="combat-move-line" viewBox="0 0 ${maxCol - minCol + 1} ${maxRow - minRow + 1}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" />${waypointLabels(columns,minCol,minRow)}</svg>`);
    }
    const prompt = host.querySelector(".inline-map-toolbar>span");
    if (prompt) prompt.textContent = moveSubmitting ? "Starting movement..." : moveError || (preview?.locked ? `${preview.path?.length || 0} unit route selected.` : "Point to preview a route; click to select. Or choose a station below.");
    const stationSelect=host.querySelector('[data-interior-station]');if(stationSelect)stationSelect.value=preview?.station?`${preview.square}:${preview.mesh}`:'';
    const submit = host.querySelector("[data-inline-confirm-move]");
    if (submit) {
      submit.disabled = moveSubmitting || !(preview?.locked && preview?.path?.length);
      submit.setAttribute("aria-busy", String(moveSubmitting));
      submit.classList.toggle("airlock-board-button",Boolean(boardingLink(record,preview)));
      submit.textContent = moveSubmitting ? "Starting..." : boardingLink(record,preview) ? "Board other ship" : "Confirm Move";
      positionInlineConfirm(host);
    }
  }

  function updateMovingTokens(host,record) {
    const grid=host.querySelector('.inline-combat-map-grid');if(!grid)return;
    const columns=window.SAShipMap.gridColumns(record),cells=record.ship.gridCells||[];
    const minCol=Math.min(...cells.map(n=>n%columns)),minRow=Math.min(...cells.map(n=>Math.floor(n/columns)));
    // The grid includes exterior SICs, so use its actual origin when available.
    const first=grid.querySelector('[data-inline-square]'),origin=Number(first?.dataset.inlineSquare);
    const x=Number.isFinite(origin)?origin%columns:minCol,y=Number.isFinite(origin)?Math.floor(origin/columns):minRow;
    const w=Number(grid.style.getPropertyValue('--inline-cols')),h=Number(grid.style.getPropertyValue('--inline-rows'));
    for(const token of grid.querySelectorAll('[data-moving-unit]')){
      const unit=combatState.units.find(u=>u.id===token.dataset.movingUnit),point=movementPresentation(unit);if(!point)continue;
      token.style.left=(point.x-x)/w*100+'%';token.style.top=(point.y-y)/h*100+'%';
      token.style.setProperty('--crew-heading',point.heading+'deg');token.dataset.walking=String(point.walking);
    }
  }

  function renderRoster() {
    const ship = selectedShip();
    const units = (combatState?.units || []).filter((unit) => mode === "gm" || unit.id === myUnitId || unit.location?.starshipId === ship?.id);
    roster.innerHTML = mode === "gm" ? units.map((unit) => `<button class="combat-map-person ${unit.id === selectedUnitId ? "active" : ""}" data-map-unit="${unit.id}" style="--token-color:${esc(unit.color || "#39e58f")}"><i></i><span>${esc(unit.characterName)}<small>${unit.location?.starshipId ? unit.location.starshipId === ship?.id ? `Square ${Number(unit.location.square) + 1}` : "Aboard another ship" : "Exterior / Surface"}</small></span></button>`).join("") : "";
  }

  function render() {
    fullRouteControls.hidden=interaction!=='move';fullRouteControls.innerHTML=routeControls();
    const available = ships().length > 0;
    openButton?.classList.toggle("hidden", !available || !["gm", "player"].includes(mode));
    if (interaction !== "move" || !document.querySelector(`[data-inline-ship-map="${CSS.escape(selectedShipId)}"]`)) renderInlineMaps();
    if (dialog.classList.contains("hidden")) return;
    const unit = selectedUnit();
    const ship = selectedShip();
    title.textContent = ship?.title || "Starship Interior";
    renderRoster();
    renderGrid();
    renderStats();
    positionLegacyConfirm();
    stop.hidden = unit?.timedAction?.kind !== "move";
    leaveStation.hidden = Boolean(unit?.shipAi) || !unit?.location?.stationed || combatState?.activeId !== unit?.id;
    confirm.classList.toggle("airlock-board-button",Boolean(boardingLink(ship,preview)));
    confirm.textContent = mode === "gm" && interaction === "relocate" ? "Relocate" : boardingLink(ship,preview) ? "Board other ship" : "Confirm Move";
  }

  function open(options = {}) {
    const preferred = options.unitId || (mode === "player" ? myUnitId : combatState?.activeId) || combatState?.units?.[0]?.id || "";
    selectedUnitId = preferred;
    interaction = options.interaction || (mode === "gm" ? "relocate" : "view");
    if (interaction === "move") routeMode = 'direct';
    if (interaction !== "view") mapView.hull = false;
    const unit = selectedUnit();
    selectedShipId = options.starshipId || unit?.location?.starshipId || ships()[0]?.id || "";
    shipSelect.innerHTML = ships().map((ship) => `<option value="${esc(ship.id)}">${esc(ship.title)}</option>`).join("");
    shipSelect.value = selectedShipId;
    preview = null;waypoints=[];
    confirm.disabled = true;
    cancel.textContent = interaction === "view" ? "Close" : "Cancel";
    status.textContent = interaction === "move" ? "Choose a destination." : mode === "gm" ? "Select a combatant, then choose a square to relocate them." : "View current locations and operate accessible doors.";
    dialog.classList.remove("hidden");
    render();
    requestAnimationFrame(()=>requestAnimationFrame(fitShip));
  }

  const legacyViewportResize=new ResizeObserver(()=>{if(!dialog.classList.contains('hidden'))requestAnimationFrame(fitShip);});
  legacyViewportResize.observe(grid.parentElement);
  function fitShip() {
    const ship = selectedShip();
    const viewport = grid.parentElement;
    const cells = ship ? [...new Set([...(ship.ship.gridCells||[]),...window.SAShipMap.triangleCells(ship.ship),...layoutFor(ship.ship).footprint.keys()])] : [];
    if (!viewport?.clientWidth || !viewport.clientHeight || !cells.length) return;
    const columns=window.SAShipMap.gridColumns(ship);
    const rows = cells.map((cell) => Math.floor(cell / columns));
    const cols = cells.map((cell) => cell % columns);
    const minRow = Math.min(...rows), maxRow = Math.max(...rows);
    const minCol = Math.min(...cols), maxCol = Math.max(...cols);
    const cellSize = Math.max(1, Math.min(96, Math.floor(Math.min((viewport.clientWidth - 36) / (maxCol - minCol + 1), (viewport.clientHeight - 36) / (maxRow - minRow + 1)))));
    grid.style.setProperty("--cell-size", `${cellSize}px`);
    viewport.scrollLeft = Math.max(0, minCol * cellSize - (viewport.clientWidth - (maxCol - minCol + 1) * cellSize) / 2 + 20);
    viewport.scrollTop = Math.max(0, minRow * cellSize - (viewport.clientHeight - (maxRow - minRow + 1) * cellSize) / 2 + 20);
  }

  window.addEventListener('sa-combat-reset',()=>{close();closeExpandedMap();});
  function close() { dialog.classList.add("hidden"); clearMoveSelection(); }

  function boardingLink(ship,preview){return ship?.ship?.airlockDocking?.links?.find(l=>l.ready&&l.square===Number(preview?.square));}
  function stationExitAvailable(unit) {
    return Boolean(unit?.location?.stationed && !unit.shipAi && !unit.defeatedAt
      && combatState?.activeId === unit.id && !unit.delayedAction && !unit.delayTimer
      && !unit.timedAction && !unit.shieldRestabilizing && !combatState.rollPaused);
  }
  async function submitStationExit() {
    const unit = selectedUnit();
    if (moveSubmitting || !stationExitAvailable(unit)) return;
    moveSubmitting = true;
    moveError = "";
    renderInlineMaps(document, true);
    try {
      await bridge().action({action:"playerCombatAction",id:unit.id,kind:"getUp",turnSerial:unit.turnSerial}, "tap", {throwOnError:true});
      const next = bridge().state()?.units?.find(entry => entry.id === unit.id);
      if (!next || next.location?.stationed) throw new Error("Leaving the station was not confirmed. Check your turn and try Get Up again.");
      close();
      requestAppRender();
    } catch (error) {
      moveSubmitting = false;
      moveError = error.message || "Could not leave the station. Try Get Up again.";
      status.textContent = moveError;
      renderInlineMaps(document, true);
    }
  }
  async function submitSelectedMove({ closeAfter = false } = {}) {
    const ship = selectedShip();
    const unit = selectedUnit();
    if (moveSubmitting || !ship || !unit || !preview?.locked || !preview?.path?.length) return;
    moveSubmitting = true;
    moveError = "";
    const submittedDestination = completeLocation(ship, preview);
    refreshInlinePreview(document.querySelector(`[data-inline-ship-map="${CSS.escape(selectedShipId)}"]`));
    try {
      if (mode === "gm" && interaction === "relocate") await bridge()?.action({ action: "setCombatLocation", id: unit.id, location: submittedDestination });
      else await bridge()?.action({ action: "playerCombatAction", id: unit.id, kind: "move", boardShipId:boardingLink(ship,preview)?.targetId, route: preview.path.map((point) => completeLocation(ship, point)), stationOnArrival: Boolean(preview.station), stationName: footprint(ship).get(Number(preview.square))?.label || "SIC", stationSlot: preview.mesh });
    } catch (error) {
      moveSubmitting = false;
      moveError = error.message || "Connection interrupted. Your destination is still selected.";
      refreshInlinePreview(document.querySelector(`[data-inline-ship-map="${CSS.escape(selectedShipId)}"]`));
      return;
    }
    const nextUnit = bridge()?.state?.()?.units?.find((entry) => entry.id === unit.id);
    const relocationAccepted = mode === "gm" && interaction === "relocate"
      && nextUnit?.location?.starshipId === submittedDestination.starshipId
      && Number(nextUnit?.location?.square) === submittedDestination.square
      && Number(nextUnit?.location?.mesh) === submittedDestination.mesh;
    const arrived=nextUnit?.location?.starshipId===submittedDestination.starshipId
      &&Number(nextUnit.location.square)===submittedDestination.square&&Number(nextUnit.location.mesh)===submittedDestination.mesh;
    const moveAccepted = interaction === "move" && (nextUnit?.timedAction?.kind === "move"||arrived);
    moveSubmitting = false;
    if (relocationAccepted || moveAccepted) {
      clearMoveSelection();
      if (closeAfter) dialog.classList.add("hidden");
      requestAppRender();
      return;
    }
    if (!nextUnit || (interaction==='move'&&bridge()?.state?.()?.activeId!==unit.id)) {
      clearMoveSelection();
      requestAppRender();
      return;
    }
    moveError = "Movement did not start. The destination is still selected; try Confirm Move again.";
    refreshInlinePreview(document.querySelector(`[data-inline-ship-map="${CSS.escape(selectedShipId)}"]`));
  }

  grid.addEventListener("click", async (event) => {
    const door = event.target.closest("[data-combat-door]");
    if (door) {
      await bridge()?.action({ action: "operateCombatDoor", id: selectedUnitId, starshipId: selectedShipId, doorKey: door.dataset.combatDoor });
      return;
    }
    const cell = event.target.closest("[data-map-square]");
    if (!cell || interaction === "view") return;
    chooseDestination(Number(cell.dataset.mapSquare), Number(cell.dataset.mapMesh), true);
  });
  grid.addEventListener("pointerover", (event) => {
    if (event.pointerType === "touch" || interaction === "view" || preview?.locked) return;
    const cell = event.target.closest("[data-map-square]");
    if (cell) chooseDestination(Number(cell.dataset.mapSquare), Number(cell.dataset.mapMesh), false);
  });
  roster.addEventListener("click", (event) => { const button = event.target.closest("[data-map-unit]"); if (button) { selectedUnitId = button.dataset.mapUnit; preview = null; confirm.disabled = true; render(); } });
  shipSelect.addEventListener("change", () => { selectedShipId = shipSelect.value; preview = null; confirm.disabled = true; render(); requestAnimationFrame(fitShip); });
  for(const [action,label] of [['out','−'],['in','+'],['fit','Fit Ship'],['focus','Enlarge / Character']]){
    const button=document.createElement('button');button.type='button';button.dataset.combatInteriorZoom=action;button.textContent=label;button.title=action==='fit'?'Fit Ship':`Zoom ${action}`;button.setAttribute('aria-label',button.title);
    closeButton.before(button);
    button.onclick=()=>{
      if(action==='fit'){fitShip();return;}
      const viewport=grid.parentElement,current=parseFloat(grid.style.getPropertyValue('--cell-size'))||54,size=Math.max(6,Math.min(viewport.clientWidth/4,action==='focus'?viewport.clientWidth/15:current*(action==='in'?1.25:.8)));
      const x=(viewport.scrollLeft+viewport.clientWidth/2-20)/current,y=(viewport.scrollTop+viewport.clientHeight/2-20)/current;
      grid.style.setProperty('--cell-size',size+'px');viewport.scrollLeft=x*size-viewport.clientWidth/2+20;viewport.scrollTop=y*size-viewport.clientHeight/2+20;
      if(action==='focus'){const unit=selectedUnit(),loc=unit?.location;if(loc?.starshipId===selectedShipId){const columns=window.SAShipMap.gridColumns(selectedShip());viewport.scrollLeft=(loc.square%columns+.5)*size-viewport.clientWidth/2+20;viewport.scrollTop=(Math.floor(loc.square/columns)+.5)*size-viewport.clientHeight/2+20;}}
    };
  }
  panButtons.forEach((button) => button.addEventListener("click", () => {
    const viewport = grid.parentElement;
    const amount = Math.max(70, Math.round(Math.min(viewport.clientWidth, viewport.clientHeight) * .42));
    const direction = button.dataset.combatMapPan;
    viewport.scrollBy({ left: direction === "left" ? -amount : direction === "right" ? amount : 0, top: direction === "up" ? -amount : direction === "down" ? amount : 0, behavior: "smooth" });
  }));
  viewInputs.forEach((input) => input.addEventListener("change", () => {
    mapView[input.dataset.combatMapView] = input.checked;window.SAShipMap.saveViewPreferences(mapView);
    renderGrid();
  }));
  confirm.addEventListener("click", async () => {
    await submitSelectedMove({ closeAfter: true });
  });
  stop.addEventListener("click", async () => { await bridge()?.action({ action: "stopTravel", id: selectedUnitId }); close(); });
  leaveStation.addEventListener("click", () => { void submitStationExit(); });
  openButton?.addEventListener("click", () => {
    if (mode === "player") {
      const unit = combatState?.units?.find((entry) => entry.id === myUnitId); const characterId = unit?.characterId || "";
      if (combatState?.roomCode && characterId) {
        if (window.parent !== window) window.parent.postMessage({ type: "sa-open-character-tab", tab: "starships" }, location.origin);
        else location.href = `character.html?campaign=${encodeURIComponent(combatState.roomCode)}&character=${encodeURIComponent(characterId)}&tab=starships`;
        return;
      }
    }
    open();
  }); closeButton.addEventListener("click", close); cancel.addEventListener("click", close);
  function handleSharedInteriorView(event){
    const input=event.target.closest?.('[data-shared-interior-view]');
    if(!input)return;
    mapView[input.dataset.sharedInteriorView]=input.checked;
    window.SAShipMap.saveViewPreferences(mapView);
    renderInlineMaps(document,true);
  }
  function handleInlineClick(event) {
    const inlineHost = event.target.closest?.("[data-inline-ship-map]");
    if (inlineHost) {
      if(event.target.closest('[data-interior-fit]')){fitInline(inlineHost);return;}
      if(event.target.closest('[data-interior-focus]')){zoomInterior(inlineHost,1,true);return;}
      const zoom=event.target.closest('[data-preview-zoom]');if(zoom){
        zoomInterior(inlineHost,Number(zoom.dataset.previewZoom)>0?1.25:.8);return;
      }
      const expand = event.target.closest("[data-expand-interior]");
      if (expand) { if (expandedMap?.host !== inlineHost) expandInterior(inlineHost, expand); return; }
      const view = event.target.closest("[data-inline-map-view]");
      if (view) { mapView[view.dataset.inlineMapView] = view.checked; window.SAShipMap.saveViewPreferences(mapView); renderInlineMaps(document, true); return; }
      const door = event.target.closest("[data-combat-door]");
      if (door) {
        const unit = mode === "player" ? combatState?.units?.find((entry) => entry.id === myUnitId) : selectedUnit();
        void bridge()?.action({ action: "operateCombatDoor", id: unit?.id || "", starshipId: inlineHost.dataset.inlineShipMap, doorKey: door.dataset.combatDoor });
        return;
      }
      if (event.target.closest("[data-inline-get-up]")) { void submitStationExit(); return; }
      if (event.target.closest("[data-inline-cancel-move]")) {
        if (moveSubmitting) return;
        clearMoveSelection(); requestAppRender(); return;
      }
      if (event.target.closest("[data-inline-confirm-move]")) { void submitSelectedMove(); return; }
      const cell = event.target.closest("[data-map-square]");
      if (cell && interaction === "move" && selectedShipId === inlineHost.dataset.inlineShipMap) {
        chooseDestination(Number(cell.dataset.mapSquare), Number(cell.dataset.mapMesh), true);
        refreshInlinePreview(inlineHost);
      }
      // Pointerdown remains the primary mouse path because hover redraws can
      // replace a cell before click. This fallback also supports synthetic clicks.
      return;
    }
    const button = event.target.closest("[data-open-ship-map]");
    if (!button) return;
    open({ starshipId: button.dataset.openShipMap, interaction: mode === "gm" ? "relocate" : "view" });
  }
  function handleRouteControls(event){
    const button=event.target.closest('[data-crew-route],[data-crew-clear]');if(!button||moveSubmitting)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(button.dataset.crewRoute===routeMode)return;
    if(button.dataset.crewRoute)routeMode=button.dataset.crewRoute;
    waypoints=[];
    const end=waypoints.at(-1);preview=end?{...end,path:waypoints.flatMap(p=>p.segment),station:stationAt(selectedShip(),end.square,end.mesh),locked:true,color:'green'}:null;
    // Preview updates mutate the live route controls without replacing their cached markup.
    // A cleared route must reconcile those controls even when its markup matches the cache.
    for(const root of [document,expandedMap?.dialog])root?.querySelectorAll?.('[data-inline-ship-map]').forEach(host=>inlineMarkupCache.delete(host));
    confirm.disabled=!preview;render();renderInlineMaps(document,true);if(expandedMap)renderInlineMaps(expandedMap.dialog,true);
  }
  document.addEventListener('click',handleRouteControls,true);
  document.addEventListener("click", handleInlineClick, true);
  document.addEventListener("change",handleSharedInteriorView);
  function handleInteriorStation(event){
    const select=event.target.closest?.('[data-interior-station]'),host=select?.closest('[data-inline-ship-map]');
    if(!select?.value||interaction!=='move'||host.dataset.inlineShipMap!==selectedShipId)return;
    const [square,mesh]=select.value.split(':').map(Number);
    chooseDestination(square,mesh,true);refreshInlinePreview(host);
  }
  document.addEventListener('change',handleInteriorStation);
  function handleInlineHover(event) {
    const host = event.target.closest?.("[data-inline-ship-map]");
    const cell = event.target.closest?.("[data-map-square]");
    if (!host || !cell || event.pointerType === "touch" || interaction !== "move" || preview?.locked || selectedShipId !== host.dataset.inlineShipMap) return;
    chooseDestination(Number(cell.dataset.mapSquare), Number(cell.dataset.mapMesh), false);
    refreshInlinePreview(host);
  }
  document.addEventListener("pointerover", handleInlineHover);
  function handleInlinePointer(event) {
    const host = event.target.closest?.("[data-inline-ship-map]");
    const cell = event.target.closest?.("[data-map-square]");
    if (!host || !cell || interaction !== "move" || selectedShipId !== host.dataset.inlineShipMap) return;
    event.preventDefault();
    event.stopPropagation();
    if(routeMode!=='custom')chooseDestination(Number(cell.dataset.mapSquare), Number(cell.dataset.mapMesh), true);
    refreshInlinePreview(host);
  }
  document.addEventListener("click", handleInlinePointer, true);
  window.addEventListener("sa-combat-state", (event) => {
    window.SAVacuumUI?.animateEjections(combatState,event.detail.state);
    combatState = event.detail.state;
    mode = event.detail.mode;
    myUnitId = event.detail.myUnitId;
    if (mode === "player" && interaction !== "move") selectedUnitId = myUnitId;
    else if (!selectedUnitId) selectedUnitId = mode === "player" ? myUnitId : combatState?.activeId || "";
    if (interaction === "move") {
      const unit = selectedUnit();
      const stillSelectable = unit
        && unit.id === combatState?.activeId
        && unit.location?.starshipId === selectedShipId
        && unit.timedAction?.kind !== "move";
      if (!stillSelectable && !moveSubmitting) {
        clearMoveSelection();
        requestAppRender();
        return;
      }
      if (stillSelectable || moveSubmitting) {
        renderInlineMaps();
        return;
      }
    }
    render();
  });
  window.SACombatMap = {
    doorPickerMarkup: (record, edges, visibility) => inlineMapMarkup(record, false, true, {edges, visibility}),
    componentPreview,
    chooseStartingLocation(state,preferred,name){
      let doc=document;try{while(doc.defaultView.frameElement&&!doc.defaultView.frameElement.hasAttribute('data-explore-perspective'))doc=doc.defaultView.parent.document;}catch{}
      return new Promise(resolve=>{
        const view=doc.createElement('dialog');view.setAttribute('aria-label','Starting location');view.style.cssText='width:min(900px,94vw);max-height:90dvh;background:#081923;color:#e5f8ff;border:1px solid #6de0ed;padding:18px';
        view.innerHTML=`<h2>Starting location: ${esc(name)}</h2><label>Starship <select aria-label="Starting starship">${state.starships.map(s=>`<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('')}</select></label><p role="status">Choose a starting square.</p><div data-start-grid style="overflow:auto;max-height:60vh;margin:12px 0"></div><button type="button" data-back>Back</button> <button type="button" data-start disabled>Confirm starting location</button>`;
        const select=view.querySelector('select'),grid=view.querySelector('[data-start-grid]'),confirm=view.querySelector('[data-start]');let chosen=null;
        if(state.starships.some(s=>s.id===preferred))select.value=preferred;
        const draw=()=>{chosen=null;confirm.disabled=true;const ship=state.starships.find(s=>s.id===select.value),columns=window.SAShipMap.gridColumns(ship),cells=ship.ship.gridCells,minX=Math.min(...cells.map(c=>c%columns)),minY=Math.min(...cells.map(c=>Math.floor(c/columns))),layout=layoutFor(ship.ship);
          grid.innerHTML=`<div style="display:grid;grid-auto-columns:72px;grid-auto-rows:72px;width:max-content">${cells.map(c=>`<button type="button" data-start-square="${c}" title="${esc(layout.footprint.get(c)?.label||'Hull')}" style="grid-column:${c%columns-minX+1};grid-row:${Math.floor(c/columns)-minY+1};border-radius:0;background:#184550;color:white;font-size:11px;padding:3px">${esc(layout.footprint.get(c)?.label||'Hull')}</button>`).join('')}</div>`;};
        select.onchange=draw;grid.onclick=event=>{const button=event.target.closest('[data-start-square]');if(!button)return;const square=Number(button.dataset.startSquare),occupied=new Set(state.units.filter(u=>u.location?.starshipId===select.value&&u.location.square===square).map(u=>u.location.mesh));const mesh=[4,0,1,2,3,5,6,7,8].find(m=>!occupied.has(m));if(mesh===undefined){view.querySelector('[role=status]').textContent='That square is full. Choose another.';return;}chosen={environment:'starship',starshipId:select.value,square,mesh,sicId:'',stationed:false};grid.querySelectorAll('button').forEach(b=>b.style.outline='');button.style.outline='3px solid #ffe16a';confirm.disabled=false;view.querySelector('[role=status]').textContent='Starting square selected.';};
        confirm.onclick=()=>{view.returnValue='confirmed';view.close();};view.querySelector('[data-back]').onclick=()=>view.close();view.addEventListener('close',()=>{const result=view.returnValue==='confirmed'?chosen:null;view.remove();resolve(result);},{once:true});doc.body.append(view);draw();view.showModal();
      });
    },
    open,
    movementPresentation,
    planMove(unitId,destination){
      const unit=combatState?.units.find(u=>u.id===unitId),ship=ships().find(s=>s.id===unit?.location?.starshipId);
      if(!unit||!ship)return {error:'Character is not aboard a combat starship.'};
      if(combatState.activeId!==unit.id||unit.defeatedAt||unit.consoleHold||unit.delayedAction||unit.timedAction||combatState.rollPaused)return {error:'Wait for your turn and finish the pending action or roll.'};
      const square=Number(destination.square),mesh=Number(destination.mesh),station=stationAt(ship,square,mesh);
      if(station&&stationDestinationOccupied(ship,square,mesh,unit.id))return {error:'That station is occupied or reserved.'};
      if(combatState.units.filter(u=>u.id!==unit.id&&u.location?.starshipId===ship.id&&u.location.square===square&&u.location.mesh===mesh).length>=2)return {error:'That location already holds two characters.'};
      const path=findPath(unit,{square,mesh},ship);
      if(!path?.length)return {error:path===null?'No legal route reaches that location.':'You are already there.'};
      return {route:path.map(point=>completeLocation(ship,point)),station,stationName:footprint(ship).get(square)?.label||'SIC',turnSerial:unit.turnSerial};
    },
    openMove(unit) {
      if (unit?.shipAi) return;
      mapView.hull = false;
      selectedUnitId = unit.id;
      selectedShipId = unit.location?.starshipId || "";
      interaction = "move";
      routeMode = 'direct';
      preview = null;waypoints=[];
      moveSubmitting = false;
      moveError = "";
      const host = document.querySelector(`[data-inline-ship-map="${CSS.escape(selectedShipId)}"]`);
      if (!host) { open({ interaction: "move", unitId: unit.id, starshipId: selectedShipId }); return; }
      const scrollParents=[];for(let p=host.parentElement;p;p=p.parentElement)scrollParents.push([p,p.scrollTop,p.scrollLeft]);
      setInlineMoveSelecting(true);
      renderInlineMaps();
      // Preserve the camera and enclosing scroll positions when controls add a row.
      restoreInlineView(host);
      for(const [p,top,left] of scrollParents){p.scrollTop=top;p.scrollLeft=left;}
      // Move uses the same enlarged floorplan as the existing Enlarge control.
      // Reuse a matching open view instead of replacing its camera or listeners.
      if (expandedMap?.host.dataset.inlineShipMap === selectedShipId) return;
      const expand = host.querySelector('[data-expand-interior]');
      if (expand) return expandInterior(host, expand);
    },
    isExpandedInteriorOpen: () => Boolean(expandedMap?.dialog?.isConnected && expandedMap.dialog.open),
    isInlineMoveSelecting: () => interaction === "move",
    render,
    renderInlineMaps,
    refreshArenaFog(){const ship=selectedShip();if(ship&&!dialog.classList.contains('hidden'))window.SAArenaUI?.shipFog(grid,ship);if(expandedMap){const record=ships().find(s=>s.id===expandedMap.host.dataset.inlineShipMap);if(record)window.SAArenaUI?.shipFog(expandedMap.host,record);}},
  };
})();
