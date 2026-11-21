(function () {
  const dialog = document.querySelector("#combatActionDialog");
  const form = document.querySelector("#combatActionForm");
  const title = document.querySelector("#combatActionTitle");
  const summary = document.querySelector("#combatActionSummary");
  const targetWrap = document.querySelector("#combatTargetWrap");
  const target = document.querySelector("#combatTarget");
  const amountWrap = document.querySelector("#combatAmountWrap");
  const amountLabel = document.querySelector("#combatAmountLabel");
  const amount = document.querySelector("#combatAmount");
  const weaponWrap = document.querySelector("#combatWeaponWrap");
  const weapon = document.querySelector("#combatWeapon");
  const textWrap = document.querySelector("#combatTextWrap");
  const textLabel = document.querySelector("#combatTextLabel");
  const textInput = document.querySelector("#combatText");
  const consumeWrap = document.querySelector("#combatConsumeWrap");
  const consume = document.querySelector("#combatConsume");
  const useKitWrap = document.querySelector("#combatUseKitWrap");
  const useKit = document.querySelector("#combatUseKit");
  const jetPackWrap = document.querySelector("#combatJetPackWrap");
  const jetPack = document.querySelector("#combatJetPack");
  const jetPackCharges = document.querySelector("#combatJetPackCharges");
  const statusChips = document.querySelector("#playerCombatStatusChips");
  const lastChargeCounts = new Map();
  const cancelRecovery=document.createElement('button');cancelRecovery.type='button';cancelRecovery.textContent='Spend 1 Exertion: cancel a recovery cycle';cancelRecovery.hidden=true;statusChips?.after(cancelRecovery);
  cancelRecovery.onclick=async()=>{cancelRecovery.disabled=true;try{await action({action:'cancelPersonalRecovery',id:currentUnit.id},'resolve',{throwOnError:true});}catch(failure){window.alert(failure.message);}finally{cancelRecovery.disabled=false;}};

  const shieldWrap = document.querySelector("#combatShieldWrap");
  const shieldTargets = document.querySelector("#combatShieldTargets");
  const smokeWrap = document.querySelector("#combatSmokeWrap");
  const smokeAffected = document.querySelector("#combatSmokeAffected");
  const smokePenaltyText = document.querySelector("#combatSmokePenaltyText");
  const attackWrap = document.querySelector("#combatAttackWrap");
  const distance = document.querySelector("#combatDistance");
  const attackScore = document.querySelector("#combatAttackScore");
  const defenseScore = document.querySelector("#combatDefenseScore");
  const damageRoll = document.querySelector("#combatDamageRoll");
  const calledShot = document.querySelector("#combatCalledShot");
  const calledShotDetailWrap = document.querySelector("#combatCalledShotDetailWrap");
  const calledShotDetail = document.querySelector("#combatCalledShotDetail");
  const attackPreview = document.querySelector("#combatAttackPreview");
  const note = document.querySelector("#combatActionNote");
  const error = document.querySelector("#combatActionError");
  const cancel = document.querySelector("#cancelCombatAction");
  const weaponOptionsWrap=document.createElement('fieldset');weaponOptionsWrap.hidden=true;attackWrap?.before(weaponOptionsWrap);
  function weaponOptionsValue(){
    const result={choices:[]};for(const el of weaponOptionsWrap.querySelectorAll('[data-weapon-option]')){const key=el.dataset.weaponOption,value=el.type==='checkbox'?el.checked:el.value;if(key==='choice')result.choices.push(value);else result[key]=value;}return result;
  }
  function renderWeaponOptions(){
    const current=actionWeapon(),id=current?.id;const rows=[];
    const select=(key,label,values)=>'<label>'+label+'<select data-weapon-option="'+key+'">'+values.map(([value,text])=>'<option value="'+esc(value)+'">'+esc(text)+'</option>').join('')+'</select></label>';
    if(id==='gravity-gun'||id==='solar-powered-t44-cannon')rows.push(select('rating',id==='gravity-gun'?'Object rating (GM chooses; maximum 20 lb)':'Light level (0 = darkness, 2 = indoors, 8 = bright sunlight)',Array.from({length:id==='gravity-gun'?8:9},(_,i)=>[i+(id==='gravity-gun'?1:0),i+(id==='gravity-gun'?1:0)])));
    if(id==='cf-leprechaun'&&chargeCount(currentUnit,current)>0)rows.push(select('element','Element',['Physical','Fire','Heat','Electricity','Light','Ionic Force','Energy Blast','Poison'].map(x=>[x,x])));
    if(id==='phazor')rows.push('<label><input type="checkbox" data-weapon-option="reflected"> Reflected shot (Science; confirm the surface with the GM)</label>');
    if(id==='multi-lock-bizi-21')rows.push(select('secondTarget','Second target (optional; dice split evenly)',[['','Single target'],...(currentState.units||[]).filter(u=>u.id!==currentUnit.id&&!u.defeatedAt&&window.SACombatArena.canTarget(currentState,currentUnit,u)).map(u=>[u.id,u.characterName])]));
    if(id==='murasama-blade')rows.push('<label><input type="checkbox" data-weapon-option="unsheathe"> Draw from sheath and attack</label>');
    if(id==='l-x-custom-royal')for(let n=0;n<chargeCount(currentUnit,current);n++)rows.push(select('choice','Charge '+(n+1),[['damage','+1D8+2 Damage'],['accuracy','+2 To-Hit'],['range','+2 Range'],['fire','+1 Fire Intensity'],['penetrate','Ignore Damage Reduction'],['burst','+3D12 Damage; 12s recovery (once)']]));
    weaponOptionsWrap.hidden=!rows.length;weaponOptionsWrap.innerHTML='<legend>Weapon options</legend>'+rows.join('');
    if(id==='solar-powered-t44-cannon')weaponOptionsWrap.querySelector('select').value='2';
  }
  weaponOptionsWrap.addEventListener('change',updateAttackPreview);
  const destinationWrap=document.createElement('label');destinationWrap.hidden=true;destinationWrap.textContent='Ground zero (map square)';
  const destinationSelect=document.createElement('select');destinationWrap.append(destinationSelect);targetWrap?.after(destinationWrap);
  const chooseDoor = document.createElement('button');
  chooseDoor.type = 'button';
  chooseDoor.textContent = 'Choose door on map';
  chooseDoor.hidden = true;
  targetWrap?.after(chooseDoor);
  let pickedDoor = null;
  let doorPicker = null;

  const heldReadouts = [...document.querySelectorAll("#heldWeaponReadout, [data-held-weapon-readout]")];
  for (const station of document.querySelectorAll('[data-combat-action="vehicle"]')) {
    for(const kind of ['consoleView','moveStarship','holdConsole','maintenance','carry','airlock','breachRepair','stopDropRoll','standUp','escapeRestraint','sheathWeapon','reloadWeapon','programWeapon','armExplosive','removeSticky','netDifficulty']){
      const button=document.createElement('button');button.type='button';button.className=station.className;button.dataset.combatAction=kind;button.hidden=true;station.after(button);
    }
  }
  const actionButtons = [...document.querySelectorAll("[data-combat-action]")];
  const stationCategories = window.SACombatPanel.categories;
  function actionUnavailableReason(mine,state,isMyTurn,pendingDelay,submitting){
    if(submitting)return 'Sending the current action. Please wait.';
    if(mine?.consoleHold)return "It's not your turn!";
    if(pendingDelay)return "It's not your turn!";
    if(mine?.shieldRestabilizing)return 'Finish shield restabilization before taking another action.';
    if(mine?.delayedAction||mine?.delayTimer)return "It's not your turn!";
    if(!isMyTurn)return "It's not your turn!";
    return '';
  }
  const categoryByOperator = new Map();

  function stationActionCategory(label) {
    return window.SACombatPanel.presentation(label).category;
  }

  function stationMenuCategories(entries) {
    return stationCategories.flatMap(([id, label, description]) => {
      const count = entries.filter(entry => stationActionCategory(entry[0]) === id).length;
      return count ? [{ id, label, description, count }] : [];
    });
  }

  function chooseStationCategory(shortcuts, category, operatorKey) {
    const tabs = [...shortcuts.querySelectorAll('[data-station-category]')];
    const selected = tabs.find(button => button.dataset.stationCategory === category) || tabs[0];
    const active = selected?.dataset.stationCategory || '';
    shortcuts.dataset.category = active;
    if (operatorKey && active) categoryByOperator.set(operatorKey, active);
    for (const button of tabs) {
      const isSelected = button === selected;
      button.setAttribute('aria-pressed', String(isSelected));
    }
    for (const row of shortcuts.querySelectorAll('.station-action-choice')) {
      row.hidden = row.dataset.actionCategory !== active || row.dataset.actionExcluded === 'true';
    }
    const heading = shortcuts.querySelector('[data-station-category-title]');
    if (heading) heading.textContent = stationCategories.find(entry => entry[0] === active)?.[1] || 'Ship actions';
  }

  // Hold keeps its own square footprint, without stretching nearby item actions.
  for (const group of document.querySelectorAll('.combat-action-grid')) {
    group.classList.add('combat-panel-layout');
    group.querySelectorAll('.combat-action-group-label').forEach(label=>label.remove());
    const controls = document.createElement('div');
    controls.className = 'combat-turn-controls';
    const status = document.createElement('span');
    status.dataset.turnControlStatus = '';
    controls.append(status);
    const holdButton = group.querySelector('[data-combat-action="holdConsole"]');
    if (holdButton) controls.append(holdButton);
    const wait=group.querySelector('[data-combat-action="wait3"]');if(wait)controls.prepend(wait);
    for (const selector of group.id==='gmNpcTurnActions'?[]:['#playerDelay','#playerEndTurn']) {
      const button = document.querySelector(selector);
      if (button) controls.append(button);
    }
    controls.querySelectorAll('#completeTurn,#playerEndTurn').forEach(button=>{window.SACombatPanel.setLabel(button,'Pass');button.title='Finish the current action and pass readiness onward.';button.classList.add('combat-pass');});
    controls.querySelectorAll('#gmDelay,#playerDelay').forEach(button=>{button.title='Delay this character using the delay controls.';button.classList.add('combat-delay');});
    group.append(controls);
  }

  let currentState = null;
  let currentUnit = null;
  let pendingKind = "";
  let pendingTurn = null;
  let lastLoadoutSync = "";
  let actionSubmitting = false;

  const UNARMED_WEAPON = {
    inventoryId: "",
    weaponId: "unarmed",
    name: "Unarmed",
    category: "melee",
    toHit: "Dexterity + Melee",
    damage: "2D4",
    chargeBonus: "+1D4 Damage",
    maxCharge: "Move",
    chargeMode: "movement",
    chargeSegments: 0,
    range: "1 Max",
    recoverySeconds: 0,
  };

  function esc(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function openWeaponSetup(){
    const owner=currentUnit,gun=held(owner);if(!gun)return;
    const view=document.createElement('dialog'),heading=document.createElement('h2');heading.textContent=gun.name+' â€” GM setup';view.append(heading);
    const form=document.createElement('form'),kind=document.createElement('select'),value=document.createElement('select'),custom=document.createElement('input'),help=document.createElement('p'),error=document.createElement('p');
    kind.setAttribute('aria-label','Target ID mode');value.setAttribute('aria-label','Target ID');custom.setAttribute('aria-label','Target sex');
    for(const [id,label]of [['target','Specific character'],['race','Race'],['sex','Sex']]){const o=document.createElement('option');o.value=id;o.textContent=label;kind.append(o);}
    const refresh=()=>{value.replaceChildren();const rows=kind.value==='target'?(currentState.units||[]).map(u=>[u.characterId||u.id,u.characterName]):[...new Set((currentState.units||[]).map(u=>u.raceId).filter(Boolean))].map(r=>[r,r]);for(const [id,label]of rows){const o=document.createElement('option');o.value=id;o.textContent=label;value.append(o);}value.hidden=kind.value==='sex';custom.hidden=kind.value!=='sex';};kind.onchange=refresh;refresh();
    if(gun.weaponId==='mk-u-id-assassin'){help.textContent='After checking the DNA sample, photograph, or existing authorization, program the safety here. Only the GM can change this setting.';form.append(kind,value,custom);}
    else {help.textContent='Enter the loaded rounds after resolving the Iron/Magnesium supply with the GM. This does not deduct ship minerals; the card does not define the mineral-to-round conversion.';custom.type='number';custom.min='0';custom.max='8';custom.value=window.SAPersonalAmmunition.remaining(gun);custom.hidden=false;custom.setAttribute('aria-label','Loaded rounds');form.append(custom);}
    const save=document.createElement('button');save.type='submit';save.textContent='Apply';const back=document.createElement('button');back.type='button';back.textContent='Back';back.onclick=()=>view.close();
    form.append(error,save,back);view.append(help,form);view.onclose=()=>view.remove();
    form.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await action({action:'configurePersonalWeapon',id:owner.id,inventoryId:gun.inventoryId,program:{kind:kind.value,value:kind.value==='sex'?custom.value:value.value},ammoRemaining:Number(custom.value)},'tap',{throwOnError:true});view.close();}catch(failure){error.textContent=failure.message;}finally{save.disabled=false;}};
    document.body.append(view);view.showModal();
  }

  function held(unit = currentUnit) {
    return window.SACombatRules.heldWeapon(unit);
  }

  function actionWeapon(kind = pendingKind, unit = currentUnit) {
    const current = held(unit);
    return kind === "melee" && current?.category !== "melee" ? UNARMED_WEAPON : current;
  }

  function chargeCount(unit = currentUnit, current = held(unit)) {
    if (!current) return 0;
    if (current.category === "melee") {
      const printed = Number(current.maxCharge);
      const limit = Number.isFinite(printed) && printed > 0 ? Math.min(Number(unit?.moveSpeed) || 0, printed) : Number(unit?.moveSpeed) || 0;
      return Math.min(Math.max(0, limit), Math.max(0, Number(unit?.movementChargeUnits) || 0));
    }
    if (!unit?.weaponCharge || unit.weaponCharge.inventoryId !== current.inventoryId) return 0;
    const segments = Math.max(1, Number(current.chargeSegments) || 1);
    return Math.min(segments, Math.floor(((Number(unit.weaponCharge.progress) || 0) + 0.00001) / (100 / segments)));
  }

  function formatTime(value) {
    const seconds = Math.max(0, Number(value) || 0);
    return seconds >= 10 ? `${Math.ceil(seconds)} sec` : `${seconds.toFixed(1)} sec`;
  }

  function sameCombatLocation(first, second) {
    const firstShip = String(first?.location?.starshipId || "");
    const secondShip = String(second?.location?.starshipId || "");
    return firstShip || secondShip ? Boolean(firstShip && firstShip === secondShip) : (first?.location?.planetId||'')===(second?.location?.planetId||'');
  }

  function targetOptions({ includeLocation = false, includeSelf = false } = {}) {
    const options = [];
    if (includeLocation) options.push('<option value="__location__">Area / map location</option>');
    options.push(...(currentState?.units || [])
      .filter((entry) => (includeSelf || entry.id !== currentUnit?.id) && !entry.defeatedAt && sameCombatLocation(currentUnit, entry) && (!(['melee','calledShot'].includes(pendingKind)&&actionWeapon()?.category==='melee') || window.SACombatRules.meleeTargetAllowed(currentState,currentUnit,entry,actionWeapon())) && (!['fire','calledShot','melee','wrestle','throwItem'].includes(pendingKind)||window.SACombatArena.canTarget(currentState,currentUnit,entry)))
      .map((entry) => `<option value="${esc(entry.id)}">${esc(entry.characterName)} (${entry.team === "pc" ? "PC" : entry.allyNpc ? "ALLY NPC" : "NPC"})</option>`));
    if (pickedDoor) options.push(`<option value="${esc(pickedDoor.id)}">${esc(doorLabel(pickedDoor))}</option>`);
    if(['fire','calledShot'].includes(pendingKind)&&held()?.weaponId==='hull-bore')options.push(...window.SACombatArena.wallTargets(currentState,currentUnit).map(w=>'<option value="'+esc(w.id)+'">'+esc(w.characterName)+'</option>'));
    return options.join("") || '<option value="">No other combatants available</option>';
  }

  function weaponOptions({ throwableOnly = false, includeItems = false, vehicle = false } = {}) {
    const options = [];
    if (vehicle) {
      if (currentUnit?.mountedVehicleId) options.push('<option value="dismount">Dismount current vehicle</option>');
      const occupiedVehicle = (currentState?.vehicles || []).find((entry) => entry.id === currentUnit?.mountedVehicleId);
      if (occupiedVehicle && !occupiedVehicle.driverId) options.push(`<option value="vehicle-drive:${esc(occupiedVehicle.id)}">Take driver seat of ${esc(occupiedVehicle.name)}</option>`);
      for (const entry of currentUnit?.items || []) {
        if (["one-man-vehicle", "small-atv"].includes(entry.catalogId)) options.push(`<option value="vehicle-item:${esc(entry.id)}">Mount ${esc(entry.name)} as driver</option>`);
      }
      for (const vehicle of currentState?.vehicles || []) {
        if (vehicle.itemCatalogId === "small-atv" && !vehicle.occupantIds?.includes(currentUnit?.id) && Number(vehicle.occupantIds?.length || 0) < Number(vehicle.seats || 0)) {
          options.push(`<option value="vehicle-join:${esc(vehicle.id)}">Ride in ${esc(vehicle.name)} (passenger)</option>`);
        }
      }
      return options.join("");
    }
    for(const owner of [...(currentState?.units||[]),...(currentState?.areaEffects||[])])for(const effect of owner.thrownEffects||[])if(effect.armedHeld&&effect.attachedId===currentUnit?.id)options.push('<option value="weapon:armed:'+esc(effect.id)+'">Armed '+esc(effect.label)+' ('+Math.ceil(effect.remaining)+' seconds)</option>');
    for (const entry of currentUnit?.weapons || []) {
      if (throwableOnly && !entry.throwable && !entry.placeable && entry.category !== "melee") continue;
      options.push(`<option value="weapon:${esc(entry.inventoryId)}">${entry.groundLocation?"Retrieve":"Weapon"}: ${esc(entry.name)}</option>`);
    }
    if (includeItems) {
      for (const entry of currentUnit?.items || []) {
        if (throwableOnly && entry.catalogId !== "smoke-grenade") continue;
        options.push(`<option value="item:${esc(entry.id)}">Item: ${esc(entry.name)} (x${Number(entry.quantity) || 0})</option>`);
      }
    }
    return options.join("");
  }

  function selectedCarriedItem() {
    if (!weapon.value.startsWith("item:")) return null;
    const itemId = weapon.value.slice(5);
    return (currentUnit?.items || []).find((entry) => entry.id === itemId) || null;
  }

  function selectedVehicle() {
    return (currentState?.vehicles || []).find((entry) => entry.id === currentUnit?.mountedVehicleId) || null;
  }

  function updateItemControls() {
    const item = selectedCarriedItem();
    const usingItem = pendingKind === "drawWeapon" && Boolean(item);
    if(pendingKind==='drawWeapon'){targetWrap.hidden=!(usingItem&&item.catalogId==='fire-extinguisher');if(!targetWrap.hidden)target.innerHTML=targetOptions({includeSelf:true});}
    consumeWrap.hidden = !usingItem || item?.catalogId === "power-shields";
    consume.checked = usingItem && ["intoxicating-liquid", "smoke-grenade"].includes(item?.catalogId);
    shieldWrap.hidden = !(usingItem && item?.catalogId === "power-shields" && !currentUnit?.powerShield?.active);
    if (!shieldWrap.hidden) {
      shieldTargets.innerHTML = (currentState?.units || []).filter((entry) => !entry.defeatedAt && sameCombatLocation(currentUnit, entry) && (!['fire','calledShot','melee','wrestle','throwItem'].includes(pendingKind)||window.SACombatArena.canTarget(currentState,currentUnit,entry))).map((entry) =>
        `<label><input type="checkbox" value="${esc(entry.id)}" ${entry.id === currentUnit.id ? "checked disabled" : ""} /> ${esc(entry.characterName)}</label>`).join("");
    }
    if (usingItem) {
      note.textContent = item.catalogId === "power-shields"
        ? currentUnit?.powerShield?.active ? "Deactivate the current shield. Remaining Shield HP is retained until recharged." : "Select every character currently inside the stationary shield."
        : item.description || "Choose whether using this item consumes one unit.";
    } else if (pendingKind === "drawWeapon") note.textContent = configurations.drawWeapon.note;
  }

  const configurations = {
    defense: { title: "Defense", amount: "Defense Duration", min: 1, max: 15, value: 5, note: "Dodge is doubled. A Critical Success against a melee attack delays the attacker by twice the elapsed Defense time." },
    move: { title: "Move Character", amount: "Units Moved", min: 1, max: () => {
      const vehicle = selectedVehicle();
      const scale=window.SAShipMap.gravityEnabled(currentState?.starships?.find(s=>s.id===currentUnit?.location?.starshipId))?1:.5;
      return Math.max(1,(jetPack?.checked ? 4 : vehicle?.driverId === currentUnit?.id ? Number(vehicle.currentMoveSpeed) || 1 : Number(currentUnit?.moveSpeed) || 1)*scale);
    }, value: () => configurations.move.max(), jetPack: true, note: "Movement time follows Move Speed. Zero gravity halves movement speed. Moving clears Aim." },
    melee: { title: "Melee Attack", target: true, attack: true, melee: true, note: "Your final straight stretch of movement adds melee Charges, up to your Move Speed and the card's limit." },
    wrestle: { title: "Grappling", target: true, note: "The GM and player resolve this nearby contest manually." },
    fire: { title: "Fire Gun", target: true, attack: true, note: "Choose your target. Defense is rolled first, then To-Hit and damage." },
    calledShot: { title: "Called Shot", target: true, attack: true, calledShot: true, note: "Called Shot adds +5 Defense to hit. A critical creates the intended special effect instead of doubling Damage." },
    drawWeapon: { title: "Use Item / Draw Weapon", weapon: "all", includeItems: true, note: "Choose a carried item or ready a weapon. Stored items do not appear here." },
    throwItem: { title: "Throw Item", weapon: "throwable", target: true, includeLocation: true, includeItems: true, note: "Smoke Grenades detonate after 5 seconds. Other explosives use their listed countdown. Thrown melee weapons deal half damage." },
    aim: { title: "Aim", note: "Keep the selected target in the crosshairs while charging." },
    charge: { title: "Charge Weapon", note: "The Charge meter fills alongside normal ATB. Each completed segment provides one card Charge." },
    firstAid: { title: "First Aid", target: true, includeSelf: true, kit: true, note: "Choose the patient and whether to commit a carried First Aid Kit. Treatment time uses Intellect boxes + First Aid." },
    vehicle: { title: "Vehicle", weapon: "vehicle", note: "Mount, dismount, or take an available driver or passenger seat." },
  };


  function selectedTargetUnit() {
    return (currentState?.units || []).find((entry) => entry.id === target.value) || null;
  }

  function attackDistance() {
    const door = pickedDoor?.id === target.value ? pickedDoor : null;
    return door?.distance ?? window.SACombatRules?.mappedDistance(currentState,currentUnit,selectedTargetUnit()) ?? (Number(distance.value)||0);
  }
  function currentAttackPlan(atDistance = attackDistance()) {
    const current = actionWeapon();
    if (!current || !window.SACombatRules) return null;
    return window.SACombatRules.attackPlan(current, {
      distance: atDistance,
      charges: chargeCount(currentUnit, current),
      aimDice:current?.category === "ranged" ? currentUnit?.aim?.dice || [] : [],
      aimDie: current?.category === "ranged" ? Number(currentUnit?.aim?.aimDie) || 0 : 0,
      attackType: current?.category === "melee" ? "melee" : "ranged",
      strengthDice: currentUnit?.strengthDice || [],
      options:weaponOptionsValue(),
    });
  }

  function signed(value) {
    const amount = Number(value) || 0;
    return `${amount >= 0 ? "+" : ""}${amount}`;
  }

  function canChooseDoor() {
    const weapon = actionWeapon();
    return ['fire','calledShot','melee'].includes(pendingKind) &&
      (currentUnit?.location?.starshipId || currentUnit?.location?.arenaId === 'surface') &&
      ['ranged','melee'].includes(weapon?.category) && (pendingKind !== 'fire' || weapon.category === 'ranged') &&
      !['hull-bore','bore-launcher','mine-launcher'].includes(weapon.weaponId);
  }

  function eligibleDoors() {
    if (!matchesTurn(pendingTurn) || !canChooseDoor()) return [];
    const weapon = actionWeapon(), arena = window.SACombatArena, location = currentUnit.location;
    const doors = window.SAShipDoors.targets(currentState, currentUnit, weapon.category === 'melee');
    if (!doors.length || window.SAPersonalAmmunition.remaining(weapon) === 0) return [];
    const charges = chargeCount(currentUnit, weapon);
    if (weapon.requiredCharge && charges < (weapon.id === 'homing-spike-pistol' ? 2 : 1)) return [];
    const locked = ['homing-spike-pistol','skull-bore'].includes(weapon.weaponId) && charges > 0;
    const mapId = location.arenaId === 'surface' ? 'surface' : location.starshipId;
    const visibility = window.SAArenaUI.doorPickerVisibility(currentState, mapId);
    const visible = visibility ? new Set(visibility.visible) : null;
    const grid = visible && arena.grid(currentState, location);
    return doors.filter(door => {
      if (locked && currentUnit.crosshairTargetId !== door.id) return false;
      if (visible && !visible.has(grid.index(door.location))) {
        if (!door.doorTarget.arenaId || !door.doorTarget.key.split(':').map(Number).some(
          square => visible.has(square) && arena.sight(grid, currentUnit.location.square, square))) return false;
      }
      return window.SAPersonalAmmunition.canTarget(weapon, door) && currentAttackPlan(door.distance)?.allowed;
    });
  }

  function doorLabel(door) {
    const ship = currentState.starships?.find(record => record.id === door.doorTarget.shipId);
    const width = ship ? window.SAShipMap.gridColumns(ship) : currentState.arena.width;
    const cells = door.doorTarget.key.split(':').map(Number).map(n => `R${Math.floor(n / width) + 1} C${n % width + 1}`);
    return `Door between ${cells.join(' and ')} · ${door.distance} ${door.distance === 1 ? 'unit' : 'units'}`;
  }

  function refreshDoorPicker(doors) {
    const location = currentUnit.location || {};
    const surface = location.arenaId === 'surface' && Boolean(currentState.arena);
    const ship = currentState.starships?.find(record => record.id === location.starshipId);
    const visibility = window.SAArenaUI.doorPickerVisibility(currentState, surface ? 'surface' : ship?.id);
    const key = JSON.stringify([doors.map(d => [d.id,d.distance]), location.square, visibility,
      surface ? currentState.arena : [ship?.ship.gridCells, ship?.ship.placements, ship?.ship.doorStates, ship?.ship.doorDamage]]);
    if (doorPicker.key === key) return;
    doorPicker.key = key;
    const byEdge = new Map(doors.map(d => [d.doorTarget.key, d]));
    const offset = surface && {top:-currentState.arena.width, bottom:currentState.arena.width, left:-1, right:1};
    const edges = (layout, square, isOpen) => window.SAShipMap.boundaryMarkup({
      boundary(n, side) {
        const edge = layout.boundary(n, side);
        // The PC projection can contain a visible door while omitting the floor beyond it.
        if (surface && edge.kind === 'wall') {
          const key = window.SACombatArena.edgeKey(n, n + offset[side]);
          if (byEdge.get(key)?.location.square === n) return {kind:'door', key};
        }
        return edge.kind === 'door' && !byEdge.has(edge.key) ? {kind:'none'} : edge;
      }
    }, square, {isOpen, doorAttributes: edge => ({'data-attack-door':byEdge.get(edge).id, 'data-door-key':edge})});
    const map = doorPicker.querySelector('.attack-door-map');
    map.innerHTML = !doors.length ? '' : surface
      ? window.SAArenaUI.doorPickerMarkup(currentState.arena, edges, visibility)
      : window.SACombatMap.doorPickerMarkup(ship, edges, visibility);
    doorPicker.querySelector('p').textContent = doors.length
      ? 'Choose a highlighted door. Your square is outlined in blue.'
      : 'No visible doors can be targeted with this attack.';
    for (const button of map.querySelectorAll('[data-attack-door]')) {
      const key = button.dataset.doorKey, door = byEdge.get(key);
      // Some internal doors are painted from both rooms, but represent one target.
      if (!door) { button.remove(); continue; }
      byEdge.delete(key);
      const label = doorLabel(door);
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(button.dataset.attackDoor === target.value));
    }
    const origin = map.querySelector(`[data-inline-square="${location.square}"],[data-arena-cell="${location.square}"]`);
    origin?.classList.add('attack-door-origin');
    origin?.scrollIntoView({block:'nearest',inline:'nearest'});
  }

  chooseDoor.onclick = () => {
    if (doorPicker || !matchesTurn(pendingTurn)) return;
    const view = document.createElement('dialog');
    view.className = 'attack-door-picker';
    view.setAttribute('aria-label','Choose door on map');
    view.innerHTML = '<h2>Choose door on map</h2><p role="status"></p><div class="attack-door-map"></div><button type="button" data-door-back>Cancel</button>';
    doorPicker = view;
    view.onclose = () => { if (doorPicker === view) doorPicker = null; view.remove(); };
    view.onclick = event => {
      if (event.target.closest('[data-door-back]')) { view.close(); return; }
      const button = event.target.closest('[data-attack-door]');
      if (!button) return;
      const doors = eligibleDoors(), door = doors.find(d => d.id === button.dataset.attackDoor);
      if (!door) { refreshDoorPicker(doors); return; }
      pickedDoor = door;
      target.innerHTML = targetOptions();
      target.value = door.id;
      error.textContent = '';
      updateAttackPreview();
      view.close();
    };
    document.body.append(view);
    view.showModal();
    refreshDoorPicker(eligibleDoors());
  };

  function updateAttackPreview() {
    if (!attackWrap || attackWrap.hidden) return;
    const door = pickedDoor?.id === target.value ? pickedDoor : null;
    const mapped=window.SACombatRules?.mappedDistance(currentState,currentUnit,selectedTargetUnit());
    distance.disabled=Boolean(door)||mapped!==null&&mapped!==undefined;if(door)distance.value=String(Number(door.distance.toFixed(1)));else if(mapped!==null&&mapped!==undefined)distance.value=String(Number(mapped.toFixed(1)));
    note.textContent=door?'Stationary door: roll weapon damage. Three qualifying hits break it open: 40 damage for a Brig cell door, 10 for other doors.':configurations[pendingKind]?.note||'';
    const current = actionWeapon();
    const plan = currentAttackPlan();
    const called = calledShot.checked;
    calledShotDetailWrap.hidden = !called;
    if (!current || !plan) {
      attackPreview.textContent = pendingKind === "melee" ? "Unarmed attacks are always available." : "Choose and hold a firearm before resolving this attack.";
      return;
    }
    const manualWarnings = [
      plan.damageFormulaSupported ? "" : "This card has an unusual Damage formula; the GM may need to finish it manually.",
      plan.manualToHit ? "The printed To-Hit formula is unusual. Confirm any X, Ammo, or post-roll instructions with the GM." : "",
      plan.criticalDamageDisabled ? "This card prevents Critical Hits from doubling Damage." : "",
    ].filter(Boolean);
    const formulaWarning = manualWarnings.map((warning) => '<strong class="attack-manual-warning">' + esc(warning) + '</strong>').join("");
    attackPreview.innerHTML =
      '<div><span>Printed Range</span><strong>' + esc(current.range || "Special") + '</strong></div>' +
      '<div><span>Range Result</span><strong class="' + (plan.allowed ? "" : "attack-invalid") + '">' + esc(plan.rangeExplanation) + '</strong></div>' +
      '<div><span>Automatic Modifier</span><strong>To-Hit ' + signed(plan.attackModifier) + ' | Defense ' + signed(plan.defenseRangeModifier) + '</strong></div>' +
      '<div><span>Damage Dice</span><strong>' + esc(plan.damageFormula) + '</strong></div>' +
      formulaWarning;
  }
  function closeDialog() {
    doorPicker?.close();
    pickedDoor = null;
    pendingKind = "";
    pendingTurn = null;
    dialog?.classList.add("hidden");
    error.textContent = "";
    refreshSubmitAvailability();
  }

  window.addEventListener('sa-combat-reset',()=>{closeDialog();actionSubmitting=false;});
  function syncKitAvailability(reset = false) {
    const available = Boolean(configurations[pendingKind]?.kit &&
      (currentUnit?.items || []).some(entry => entry.catalogId === 'first-aid-kit' && Number(entry.quantity) > 0));
    const actorChanged = useKitWrap.dataset.actorId !== (currentUnit?.id || '');
    useKitWrap.dataset.actorId = currentUnit?.id || '';
    useKitWrap.hidden = !available;
    useKit.disabled = !available;
    if (reset) useKit.checked = available;
    else if (!available || actorChanged) useKit.checked = false;
  }
  function refreshFormAvailability() {
    // Hidden inputs retain old values; they must not block unrelated actions in native validation.
    form?.querySelectorAll('input,select,textarea').forEach(control=>{control.disabled=Boolean(control.closest('[hidden]'));});
    syncKitAvailability();
    if(!attackWrap.hidden)updateAttackPreview();
  }
  function openDialog(kind) {
    const config = configurations[kind];
    if (!config || !dialog || !currentUnit) return;
    pendingKind = kind;
    pickedDoor = null;
    pendingTurn = { id: currentUnit.id, serial: currentUnit.turnSerial || 0, epoch: currentState.stateEpoch, room: currentState.roomCode };
    title.textContent = config.title;
    renderWeaponOptions();
    const heldCurrent = held();
    const current = actionWeapon(kind);
    const charges = chargeCount(currentUnit, current);
    summary.textContent = current
      ? `${kind === "melee" && heldCurrent?.category !== "melee" ? `Attack: ${current.name} | Held: ${heldCurrent?.name || "None"}` : `Held: ${current.name}`} | To-Hit: ${current.toHit} | Damage: ${current.damage}${charges ? ` | ${charges} Charge${charges === 1 ? "" : "s"}` : ""}`
      : "No weapon is currently held.";
    const crosshair=['homing-spike-pistol','skull-bore'].includes(current?.weaponId)&&['aim','charge'].includes(kind);
    targetWrap.hidden = !(config.target||crosshair);
    chooseDoor.hidden = !canChooseDoor();
    target.innerHTML = (config.target||crosshair) ? targetOptions({ includeLocation: config.includeLocation, includeSelf: config.includeSelf }) : "";
    destinationWrap.hidden=kind!=='throwItem';
    if(kind==='throwItem'){
      const g=window.SACombatArena.grid(currentState,currentUnit.location);
      destinationSelect.innerHTML=g?[...g.floor].filter(n=>window.SACombatArena.canTarget(currentState,currentUnit,{location:g.location(n)})).map(n=>'<option value="'+n+'">Column '+(n%g.width+1)+', Row '+(Math.floor(n/g.width)+1)+'</option>').join(''):'';
      if(g)destinationSelect.value=String(g.index(currentUnit.location));
    }
    amountWrap.hidden = !config.amount;
    if (config.amount) {
      amountLabel.textContent = config.amount;
      amount.min = String(typeof config.min === "function" ? config.min() : config.min);
      amount.max = String(typeof config.max === "function" ? config.max() : config.max);
      amount.value = String(typeof config.value === "function" ? config.value() : config.value);
      amount.step = kind === "move" ? "1" : "0.1";
      amount.inputMode = kind === "move" ? "numeric" : "decimal";
    }
    weaponWrap.hidden = !config.weapon;
    weapon.innerHTML = config.weapon
      ? weaponOptions({ throwableOnly: config.weapon === "throwable", includeItems: config.includeItems, vehicle: config.weapon === "vehicle" })
      : "";
    consumeWrap.hidden = true;
    consume.checked = false;
    syncKitAvailability(true);
    jetPackWrap.hidden = !config.jetPack || !(currentUnit?.items || []).some((entry) => entry.catalogId === "jet-pack" && Number(entry.charges) > 0);
    jetPack.checked = false;
    const jetItem = (currentUnit?.items || []).find((entry) => entry.catalogId === "jet-pack");
    jetPackCharges.textContent = jetItem ? `(${Number(jetItem.charges) || 0}/${Number(jetItem.chargesMax) || 30})` : "";
    shieldWrap.hidden = true;
    textWrap.hidden = !config.text;
    textLabel.textContent = config.text || "Details";
    textInput.placeholder = config.placeholder || "";
    textInput.value = "";
    attackWrap.hidden = !config.attack;
    const activeSmoke = (currentState?.areaEffects || []).find((entry) => entry.kind === "smoke" && Number(entry.penalty) > 0);
    smokeWrap.hidden = !config.attack || Boolean(config.melee) || !activeSmoke;
    smokeAffected.checked = Boolean(activeSmoke);
    smokePenaltyText.textContent = activeSmoke ? `Apply -${Number(activeSmoke.penalty)} to this Projectile roll if the attack passes through its 6-unit smoke zone.` : "";
    if (config.attack) {
      distance.value = "1";
      distance.closest("label").hidden = Boolean(config.melee);
      calledShot.checked = Boolean(config.calledShot);
      calledShotDetail.value = "";
      updateAttackPreview();
    }
    note.textContent = config.note || "";
    updateItemControls();
    error.textContent = "";
    refreshFormAvailability();
    dialog.classList.remove("hidden");
    refreshSubmitAvailability();
    const panel = dialog.querySelector(".combat-action-panel");
    if (panel) panel.scrollTop = 0;
  }

  function matchesTurn(turn) {
    return turn && currentState?.activeId === turn.id && currentUnit?.id === turn.id &&
      (currentUnit.turnSerial || 0) === turn.serial && currentState.roomCode === turn.room && currentState.stateEpoch === turn.epoch;
  }
  function refreshSubmitAvailability() {
    // Eligibility belongs to the current dialog/turn, not the previous request's
    // cleanup render. Native field validation remains the form's responsibility.
    const submit = form?.querySelector('[type="submit"]');
    if (submit) submit.disabled = !pendingKind || !matchesTurn(pendingTurn) || actionSubmitting;
  }
  async function send(kind, details = {}, expectedTurn = null) {
    if (actionSubmitting || !currentUnit || currentState?.activeId !== currentUnit.id) return false;
    const turn = expectedTurn || { id: currentUnit.id, serial: currentUnit.turnSerial || 0, epoch: currentState.stateEpoch, room: currentState.roomCode };
    if (!matchesTurn(turn)) { error.textContent = 'This turn has ended. Cancel to return to the current turn.'; return false; }
    actionSubmitting = true;
    actionButtons.forEach((button) => { button.disabled = true; });
    form?.querySelectorAll("button, input, select, textarea").forEach((control) => { control.disabled = true; });
    try {
      await action({ action: "playerCombatAction", id: turn.id, turnSerial: turn.serial, kind, ...details }, "resolve", { throwOnError: true });
      return true;
    } catch (failure) {
      if (pendingKind) error.textContent = failure.message;
      else window.alert(failure.message);
      return false;
    } finally {
      actionSubmitting = false;
      form?.querySelectorAll("button, input, select, textarea").forEach((control) => { control.disabled = false; });
      refreshFormAvailability();
      renderControls({
        mine: currentUnit,
        state: currentState,
        isMyTurn: currentState?.activeId === currentUnit?.id,
        hasPendingDelayRequest: Boolean(currentState?.delayRequest),
      });
    }
  }

  actionButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const kind = button.dataset.combatAction;
      if(kind==='netDifficulty'){
        const owner=currentUnit,view=document.createElement('dialog'),form=document.createElement('form');form.innerHTML='<h2>Net Escape difficulty</h2><p>The printed card leaves size adjustments to the GM. Human-sized baseline: 10.</p><label>Difficulty <input type="number" min="0" max="100" step="any" required></label><p role="status"></p><button type="button">Cancel</button><button type="submit">Apply</button>';view.append(form);const input=form.querySelector('input');input.value=owner.net.difficulty;form.querySelector('button').onclick=()=>view.close();form.onsubmit=async e=>{e.preventDefault();try{await action({action:'configureNet',id:owner.id,difficulty:Number(input.value)},'tap',{throwOnError:true});view.close();}catch(error){form.querySelector('[role=status]').textContent=error.message;}};view.onclose=()=>view.remove();document.body.append(view);view.showModal();return;
      }
      if(kind==='reloadWeapon'&&currentUnit?.weapons?.find(w=>w.inventoryId===currentUnit.heldWeaponId)?.weaponId==='silent-scope-sniper-rifle'){
        const view=document.createElement('dialog');view.innerHTML='<h2>Reload Silent Scope</h2><p>One Iron or Magnesium loads one round from this ship’s stores, up to 8 rounds.</p>';
        for(const mineral of ['Iron','Magnesium']){const b=document.createElement('button');b.textContent='Use '+mineral;b.onclick=()=>{view.close();send(kind,{ammoMineral:mineral});};view.append(b);}
        const cancel=document.createElement('button');cancel.textContent='Cancel';cancel.onclick=()=>view.close();view.append(cancel);view.onclose=()=>view.remove();document.body.append(view);view.showModal();return;
      }
      if(['reloadWeapon','armExplosive','removeSticky'].includes(kind)){send(kind);return;}
      if(kind==='programWeapon'){openWeaponSetup();return;}
      if(kind==='carry'){
        if(currentUnit.carryingId){send('carry');return;}
        const patients=window.SACrewCarry.candidates(currentState,currentUnit);
        if(patients.length===1){send('carry',{targetId:patients[0].id});return;}
        const view=document.createElement('dialog');view.innerHTML='<h2>Carry patient</h2>';
        for(const patient of patients){const choice=document.createElement('button');choice.textContent=patient.characterName;choice.onclick=()=>{view.close();send('carry',{targetId:patient.id});};view.append(choice);}
        const close=document.createElement('button');close.textContent='Back';close.onclick=()=>view.close();view.append(close);view.onclose=()=>view.remove();document.body.append(view);view.showModal();return;
      }
      if(['airlock','breachRepair'].includes(kind)){window.SAVacuumUI.action(kind,currentUnit);return;}
      if(kind==='maintenance'){window.SAMaintenanceUI.open(currentUnit);return;}
      if(kind==='holdConsole'){window.SAShipNavigationUI.toggleHold(currentUnit).catch(err=>window.alert(err.message));return;}
      if(kind==='consoleView'){window.SAShipNavigationUI.toggle(currentUnit);return;}
      if(kind==='moveStarship'){window.SAShipNavigationUI.open(currentUnit,{compact:true});return;}
      if (!window.SACombatBridge?.confirmGmPlayerAction?.(currentUnit, kind)) return;
      if(kind==='move'&&currentUnit?.location?.arenaId==='surface'){window.SAArenaUI.openMove(currentUnit);return;}
      if (kind === "move" && currentUnit?.location?.starshipId && window.SACombatMap) {
        window.SACombatMap.openMove(currentUnit);
        return;
      }
      if(kind==="aim"&&!["homing-spike-pistol","skull-bore"].includes(held()?.weaponId)){send(kind);return;}
      if (configurations[kind]) openDialog(kind);
      else send(kind);
    });
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!pendingKind) return;
    if (!matchesTurn(pendingTurn)) { error.textContent = 'This turn has ended. Cancel to return to the current turn.'; return; }
    const details = {};
    if (!targetWrap.hidden) {
      if (!target.value) { error.textContent = "Choose a valid target."; return; }
      if (pickedDoor && target.value === pickedDoor.id) {
        pickedDoor = eligibleDoors().find(door => door.id === target.value);
        if (!pickedDoor) {
          target.innerHTML = targetOptions();
          target.selectedIndex = -1;
          error.textContent = 'That door is no longer available. Choose a target again.';
          return;
        }
      }
      details.targetId = target.value;
      if(pendingKind==='throwItem'&&target.value==='__location__')details.destination=window.SACombatArena.grid(currentState,currentUnit.location)?.location(Number(destinationSelect.value));
    }
    if (!amountWrap.hidden) {
      const entered = Number(amount.value);
      const min = Number(amount.min);
      const max = Number(amount.max);
      if (!Number.isFinite(entered) || entered < min || entered > max) {
        error.textContent = `Enter a value from ${min} to ${max}.`;
        return;
      }
      if (pendingKind === "move" && !Number.isInteger(entered)) {
        error.textContent = "Move distance must be a whole number of units.";
        return;
      }
      if (pendingKind === "move") { details.units = entered; details.jetPack = Boolean(jetPack.checked); }
      if (pendingKind === "defense") details.seconds = entered;
    }
    let actualKind = pendingKind;
    if (!weaponWrap.hidden) {
      if (!weapon.value) { error.textContent = "Choose an item, weapon, or vehicle."; return; }
      if (pendingKind === "drawWeapon") {
        if (weapon.value.startsWith("item:")) { actualKind = "useItem"; details.itemId = weapon.value.slice(5); details.consume = Boolean(consume.checked); details.protectedIds = [...shieldTargets.querySelectorAll("input:checked")].map((input) => input.value); }
        else if (weapon.value.startsWith("weapon:")) details.inventoryId = weapon.value.slice(7);
      } else if (pendingKind === "vehicle") {
        actualKind = "station";
        if (weapon.value === "dismount") details.stationMode = "dismount";
        else if (weapon.value.startsWith("vehicle-item:")) { details.stationMode = "mountItem"; details.itemId = weapon.value.slice(13); }
        else if (weapon.value.startsWith("vehicle-join:")) { details.stationMode = "joinVehicle"; details.vehicleId = weapon.value.slice(13); }
        else if (weapon.value.startsWith("vehicle-drive:")) { details.stationMode = "takeDriver"; details.vehicleId = weapon.value.slice(14); }
        else { error.textContent = "Choose an available vehicle."; return; }
      } else if (weapon.value.startsWith("weapon:")) details.inventoryId = weapon.value.slice(7);
      else if (pendingKind === "throwItem" && weapon.value.startsWith("item:")) details.itemId = weapon.value.slice(5);
    }
    if (pendingKind === "firstAid") details.useKit = Boolean(useKit.checked);
    if (!attackWrap.hidden) {
      const plan = currentAttackPlan();
      if (!plan?.allowed) {
        error.textContent = plan?.rangeExplanation || "That target is out of range.";
        return;
      }
      details.weaponOptions=weaponOptionsValue();
      details.distance = attackDistance();
      details.calledShot = calledShot.checked;
      details.calledShotDetail = calledShotDetail.value.trim();
      details.smokePenalty = !smokeWrap.hidden && smokeAffected.checked ? Number((currentState?.areaEffects || []).find((entry) => entry.kind === "smoke")?.penalty) || 0 : 0;
    }
    if (await send(actualKind, details, pendingTurn)) closeDialog();
  });

  cancel?.addEventListener("click", closeDialog);
  weapon?.addEventListener("change", updateItemControls);
  jetPack?.addEventListener("change", () => {
    if (pendingKind !== "move") return;
    amount.max = String(configurations.move.max());
    amount.value = String(Number(amount.max));
    note.textContent = jetPack.checked ? "FLIGHT: Move Speed 4. This spends one Jet-Pack charge." : configurations.move.note;
  });
  [target, distance, calledShot].forEach((control) => {
    control?.addEventListener("input", updateAttackPreview);
    control?.addEventListener("change", updateAttackPreview);
  });

  function renderControls({ mine, state, isMyTurn, hasPendingDelayRequest }) {
    currentState = state;
    currentUnit = mine;
    if (doorPicker || pickedDoor) {
      const doors = eligibleDoors();
      if (doorPicker?.open) {
        if (matchesTurn(pendingTurn)) refreshDoorPicker(doors);
        else doorPicker.close();
      }
      if (pickedDoor) {
        const selected = target.value;
        pickedDoor = doors.find(d => d.id === pickedDoor.id);
        const options = targetOptions();
        if (target.innerHTML !== options) { target.innerHTML = options; target.value = selected; }
        if (!target.value && matchesTurn(pendingTurn)) error.textContent = 'That door is no longer available. Choose a target again.';
        updateAttackPreview();
      }
    }
    if (!dialog.classList.contains('hidden')) syncKitAvailability();
    if(!dialog.classList.contains('hidden')&&['melee','calledShot'].includes(pendingKind)&&actionWeapon()?.category==='melee'){
      const selected=target.value,options=targetOptions();
      if(target.innerHTML!==options){target.innerHTML=options;target.value=selected;}
      updateAttackPreview();
    }
    refreshSubmitAvailability();
    if (pendingTurn && !dialog.classList.contains('hidden')) {
      const stale = !matchesTurn(pendingTurn);
      if (stale) error.textContent = 'This turn has ended. Cancel to return to the current turn.';
    }
    const current = held(mine);
    const charges = chargeCount(mine);
    cancelRecovery.hidden=!(mine?.frozenSeconds>0);
    if (statusChips) {
      const chips = [];
      if(window.SAPersonalAmmunition.profile(current))chips.push(['AMMO '+window.SAPersonalAmmunition.remaining(current)+' / '+window.SAPersonalAmmunition.profile(current).capacity,'aimed']);
      if(mine?.burning)chips.push(['FIRE '+mine.burning.intensity,'drunk']);
      if(mine?.statuses?.wet)chips.push(['WET','shields']);
      if(mine?.frozenSeconds>0)chips.push(['RECOVERY '+Math.ceil(mine.frozenSeconds)+'s','delayed']);
      if(mine?.net)chips.push(['NETTED','delayed']);
      if(mine?.statuses?.prone)chips.push(['PRONE','delayed']);
      if (mine?.aim) chips.push(["AIMED", "aimed"]);
      if (mine?.timedAction?.kind === "defense") chips.push(["DEFENDING", "defending"]);
      else if (mine?.timedAction) chips.push(["DELAYED", "delayed"]);
      if (mine?.statuses?.intoxicated) chips.push(["DRUNK", "drunk"]);
      if (mine?.powerShield?.active) chips.push(["SHIELDS", "shields"]);
      if (mine?.mountedVehicleId) chips.push(["MOUNTED", "mounted"]);
      if (mine?.weaponCharge && current?.inventoryId === mine.weaponCharge.inventoryId) chips.push([`CHARGING ${charges}/${Math.max(1, Number(current.chargeSegments) || 1)}`, "charging"]);
      statusChips.innerHTML = chips.map(([label, className]) => `<span class="combat-status-chip ${className}">${esc(label)}</span>`).join("");
      statusChips.hidden = chips.length === 0;
    }
    heldReadouts.forEach((heldReadout) => {
      const chargeReadout = current?.category === "melee"
        ? `${charges}/${Math.max(0, Math.min(Number(mine?.moveSpeed) || 0, Number.isFinite(Number(current.maxCharge)) ? Number(current.maxCharge) : Number(mine?.moveSpeed) || 0))} Move Charges`
        : `${charges}/${Math.max(0, Number(current?.chargeSegments) || 0)} Charges`;
      heldReadout.innerHTML = current
        ? `<span>Held Weapon</span><strong>${esc(current.name)}</strong><small>${chargeReadout}${mine?.aim ? ` | Aim: +highest PER die to Dexterity and Damage; +${Number(mine.aim.speedBonus) || 0} Speed` : ""}</small>`
        : "<span>Held Weapon</span><strong>None</strong><small>Choose one in Supplies or use Draw Weapon.</small>";
    });
    const disabled = actionSubmitting || !isMyTurn || hasPendingDelayRequest || Boolean(mine?.delayedAction || mine?.delayTimer || mine?.shieldRestabilizing);
    const disabledReason = actionUnavailableReason(mine,state,isMyTurn,hasPendingDelayRequest,actionSubmitting);
    const consoles=state&&mine?window.SAStationAccess.consoles(state,mine):[];
    const seated=consoles.length>0;
    document.body.classList.toggle('pilot-station-active',Boolean(seated));
    window.SAShipNavigationUI.sync(mine,isMyTurn);
    for(const group of document.querySelectorAll('.combat-action-grid'))group.classList.toggle('pilot-station-actions',Boolean(seated));
    for(const group of document.querySelectorAll('.combat-action-grid')){
      let shortcuts=group.querySelector('[data-station-shortcuts]');if(!shortcuts){shortcuts=document.createElement('div');shortcuts.dataset.stationShortcuts='';group.append(shortcuts);}
      const entries=consoles.flatMap(a=>a.kind==='weapon'?[[`Fire ${a.definition.name}`,'[data-fire]','',a.id]]:a.kind==='sensor'?['area','hex','analysis','life','share'].map((kind,i)=>[['Scan Area','Scan Hex','Systems Analysis','Life Scan','Share Data'][i],`[data-order="${kind}"]`,'',a.id]):a.kind==='shield'?['restore','reinforce','restabilize'].map((kind,i)=>[['Restore Shield HP','Reinforce Field','Restabilize Shield'][i],`[data-order="${kind}"]`,'',a.id]):a.kind==='lock'?[['Lock-On','[data-lock]','',a.id],['Lock Component','[data-sic]','',a.id],['Break Lock-On','[data-break]','',a.id]]:a.kind==='pilot'?[['Move Ship','[data-move-ship]','',a.id],['Hail Ship','[data-command="hail"]','Hail',a.id],['Team Execution','[data-command="team"]','Preparation',a.id],['Preemptive Calculation','[data-command="calculation"]','Preparation',a.id],['Evasive Maneuvers','[data-command="evade"]','Maneuvers',a.id],['Ram','[data-command="ram"]','Maneuvers',a.id],['Skim','[data-command="skim"]','Maneuvers',a.id]]:[]);
      const helm=consoles.find(a=>a.kind==='pilot');if(helm&&!consoles.some(a=>a.kind==='lock'))entries.push(['Break Lock-On','[data-command="break"]','Maneuvers',helm.id]);
      for(const a of consoles.filter(a=>a.kind==='utility'))entries.push([a.definition.utility==='life-support'?(window.SAShipMap.gravityEnabled(a.ship)?'Disable Gravity':'Enable Gravity'):a.definition.name,'[data-utility]','',a.id]);
      for(const a of consoles.filter(a=>a.kind==='hacking'))entries.push(['Hack SIC','[data-hack]','',a.id]);
      const visibleEntries=window.SACombatPanel.sortEntries(entries.filter(([label,selector,,id])=>!(selector==='[data-order="restabilize"]'&&consoles.find(a=>a.id===id)?.remote)&&!window.SACombatOrderUI.unavailable(state,mine,consoles.find(a=>a.id===id),label,selector)));
      const operatorKey=`${state?.roomCode||''}:${mine?.id||''}:${mine?.location?.starshipId||''}`;
      const key=JSON.stringify([operatorKey,visibleEntries]);
      shortcuts.hidden=!visibleEntries.length;
      if(shortcuts.dataset.key!==key){
        const folded=new Set([...shortcuts.querySelectorAll('details:not([open])')].map(d=>d.dataset.category));
        shortcuts.replaceChildren();
        const resources=document.createElement('div'),panels=new Map();
        resources.className='station-order-resources';resources.dataset.stationResources='';shortcuts.append(resources);
        for(const {id:category,label,description} of stationMenuCategories(visibleEntries)){
          const section=document.createElement('details'),heading=document.createElement('summary'),buttons=document.createElement('div');section.dataset.category=category;section.open=!folded.has(category);section.style.setProperty('--category-tone',description);heading.textContent=label;buttons.className='station-category-buttons';section.append(heading,buttons);shortcuts.append(section);panels.set(category,buttons);section.addEventListener('toggle',()=>window.SACombatPanel.scheduleFit());
        }
        for(const [index,[label,selector,tab,id]] of visibleEntries.entries()){
          const button=document.createElement('button'),row=document.createElement('div');row.className='station-action-choice';button.type='button';button.textContent=label;button.dataset.stationOrder=index;
          button.onclick=async()=>{
            const access=window.SAStationAccess.access(window.SACombatBridge.state(),currentUnit,id);
            if(access?.kind!=='utility'){window.SAShipNavigationUI.openAction(currentUnit,id,selector,tab);return;}
            if(access.definition.utility!=='life-support'){window.SAUtilityConsoleUI.open(currentUnit,id);return;}
            const b=window.SACombatBridge;if(!b.confirmGmPlayerAction(currentUnit,'changeGravity'))return;
            try{await b.utilityAction({id:currentUnit.id,sicId:id,kind:'gravity',enabled:!window.SAShipMap.gravityEnabled(access.ship),receipt:crypto.randomUUID()});}catch(error){window.alert(error.message);}
          };
          const category=stationActionCategory(label);row.dataset.actionCategory=category;button.dataset.actionCategory=category;panels.get(category).append(row);row.append(button);window.SACombatPanel.decorate(button,label);
          const helpKey=selector.match(/data-(?:command|order)="([^"]+)"/)?.[1]||({'[data-lock]':'lock','[data-sic]':'sicLock','[data-break]':'break'})[selector];
          if(helpKey)button.title=window.SAActionHelp.descriptions[helpKey]?.[1]||'';
        }
        shortcuts.dataset.key=key;
      }
      const ownShip=consoles[0]?.ship,au=ownShip?.auState||{};
      shortcuts.querySelector('[data-station-resources]').textContent=ownShip?`DEFENSE ${ownShip.defenseScore??'?'}   |   AU ${Number(Number(au.available??au.current??0).toFixed(1))} / ${au.maximum||0}${au.reserved?` (${au.reserved} reserved)`:''}`:'';
      for(const button of shortcuts.querySelectorAll('[data-station-order]')){
        const [label,selector,,id]=visibleEntries[Number(button.dataset.stationOrder)],access=consoles.find(a=>a.id===id);
        const reason=window.SACombatOrderUI.unavailable(state,mine,access,label,selector);
        button.disabled=disabled||Boolean(reason);button.title=reason|| (disabled?disabledReason:window.SACombatPanel.presentation(label).help);
        button.setAttribute('aria-description',button.title);button.parentElement.title=button.title;
      }
      const controlStatus=group.querySelector('[data-turn-control-status]');
      if(controlStatus)controlStatus.textContent=mine?.consoleHold?'Holding at 99%. Resume when ready.':actionSubmitting?'Sending actionâ€¦':disabled?'Waiting for your turn or current action to finish.':seated?'Choose a ship action above. Hold keeps you at 99%.':'Choose a character action. Hold keeps you at 99%.';
    }
    actionButtons.forEach((button) => {
      let label=button.textContent;
      const kind = button.dataset.combatAction;
      let unavailable = disabled;
      button.hidden=Boolean(seated)&&!['moveStarship','move','consoleView','holdConsole'].includes(kind);

      if(kind==='armExplosive'){button.hidden=!current?.throwable||current.placeable;label='Arm Explosive';}
      if(kind==='removeSticky'){button.hidden=![...(state.units||[]),...(state.areaEffects||[])].some(u=>(u.thrownEffects||[]).some(e=>e.attachedId===mine?.id&&!e.armedHeld&&e.weaponId==='sticky-grenade'));label='Detach Sticky';}
      if(kind==='reloadWeapon'){button.hidden=!window.SAPersonalAmmunition.profile(current);label='Reload';}
      if(kind==='programWeapon'){button.hidden=window.SACombatBridge.mode()!=='gm'||!['mk-u-id-assassin','silent-scope-sniper-rifle'].includes(current?.weaponId);label='Weapon Setup';unavailable=false;}
      if(kind==='sheathWeapon'){button.hidden=held(mine)?.weaponId!=='murasama-blade';label='Sheath Murasama';}
      if(kind==='escapeRestraint'){button.hidden=!mine?.net;label='Escape Net';}
      if(kind==='netDifficulty'){button.hidden=window.SACombatBridge.mode()!=='gm'||!mine?.net;label='Net Difficulty';unavailable=false;}
      if(kind==='stopDropRoll'){button.hidden=!mine?.burning;label='Stop, Drop & Roll';}
      if(kind==='standUp'){button.hidden=!mine?.statuses?.prone;label='Stand Up';}
      if(kind==='carry'){button.hidden=!mine?.carryingId&&!window.SACrewCarry.candidates(state,mine).length;}
      if(kind==='holdConsole'){button.hidden=false;label=mine?.consoleHold?'Resume':'Hold';button.classList.toggle('is-resume',Boolean(mine?.consoleHold));unavailable=actionSubmitting||(!mine?.consoleHold&&(disabled||Boolean(mine?.timedAction)));}
      if (kind === 'moveStarship') {button.hidden=true;label='Move Ship';}
      if (kind === 'consoleView') {button.hidden=true;unavailable=false;}
      if(kind==='airlock'||kind==='breachRepair'){const info=window.SAVacuumUI.available(mine,state);button.hidden=kind==='airlock'?!info.airlock:!info.holes?.length;label=kind==='airlock'?(info.ship?.ship.airlockStates?.[info.airlock?.id]?.open?'Close Airlock':'Open Airlock'):'Repair Hull Breach';}
      if (kind === 'maintenance') {button.hidden=!state?.starships?.some(s=>s.id===mine?.location?.starshipId&&window.SAShipMap.buildLayout(s.ship).footprint.has(mine.location.square));label='SIC Maintenance';}
      if (kind === 'vehicle') button.hidden=Boolean(seated)||!weaponOptions({vehicle:true});
      if(kind==='move'){button.hidden=Boolean(mine?.shipAi);label=seated?'Leave Console':'Move Character';button.classList.toggle('leave-console-arrow',Boolean(seated));}
      if(kind==='wait3')label='Wait 3 sec';
      let reason = disabled ? disabledReason : "";
      if (kind === "charge" && (!current || current.chargeMode !== "meter" || !current.chargeSegments)) { unavailable = true; reason = "The held weapon does not use Charge."; }
      if (kind === "charge" && current?.aimRequired && !mine?.aim) { unavailable = true; reason = "Aim before charging this weapon."; }
      if (kind === "charge" && mine?.weaponCharge && current && mine.weaponCharge.inventoryId === current.inventoryId && Number(mine.weaponCharge.progress) >= 100) { unavailable = true; reason = "The held weapon is fully Charged."; }
      if (kind === "fire" && current?.category !== "ranged") { unavailable = true; reason = "Hold a ranged weapon to Fire Gun."; }
      if (kind === "calledShot" && !["ranged", "melee"].includes(current?.category)) { unavailable = true; reason = "Hold a ranged or melee weapon to make a Called Shot."; }
      if (kind === "throwItem") {
        const armed=[...(state.units||[]),...(state.areaEffects||[])].some(u=>(u.thrownEffects||[]).some(e=>e.armedHeld&&e.attachedId===mine?.id));
        const canThrowMelee = armed || (mine?.weapons || []).some((entry) => entry.category === "melee");
        const canThrowExplosive = (mine?.weapons || []).some((entry) => entry.throwable || entry.placeable) || (mine?.items || []).some((entry) => entry.catalogId === "smoke-grenade");
        const explosiveCapacity = (mine?.thrownEffects || []).length < 5;
        unavailable ||= !canThrowMelee && (!canThrowExplosive || !explosiveCapacity);
        if (unavailable && !reason) reason = canThrowExplosive && !explosiveCapacity ? "Maximum five active explosive effects." : "No throwable weapon in Supplies.";
      }
      if (kind === "drawWeapon") unavailable ||= !(mine?.weapons || []).length && !(mine?.items || []).length;
      const vehicle = (state?.vehicles || []).find((entry) => entry.id === mine?.mountedVehicleId);
      if (kind === "move" && mine?.powerShield?.active) { unavailable = true; reason = "Deactivate Power Shields before moving."; }
      if (kind === "move" && vehicle && vehicle.driverId !== mine.id) { unavailable = true; reason = "Passengers cannot choose Move; the driver controls the vehicle."; }
      button.querySelector('[data-action-reason]')?.remove();
      button.disabled = Boolean(unavailable);
      const definition=window.SACombatPanel.personal[kind];
      if(definition){if(kind!=='airlock'&&kind!=='breachRepair')label=definition[0];if(kind==='move'&&seated)label='Leave Console';if(kind==='holdConsole'&&mine?.consoleHold)label='Resume';if(kind==='carry'&&mine?.carryingId)label='Put Down';window.SACombatPanel.setLabel(button,label);button.title=unavailable&&reason?reason:(kind==='move'&&seated?'Leave the current console and return to character actions.':definition[1]);}else window.SACombatPanel.setLabel(button,label);
      // Missing equipment/actions disappear; an otherwise legal action remains visible while waiting for its turn.
      if(['charge','fire','calledShot','throwItem','drawWeapon'].includes(kind)&&unavailable&&!disabled)button.hidden=true;
      if(kind==='charge'&&(!current||current.chargeMode!=='meter'||!current.chargeSegments))button.hidden=true;
      if(kind==='fire'&&current?.category!=='ranged')button.hidden=true;
      if(kind==='drawWeapon'&&!(mine?.weapons||[]).length&&!(mine?.items||[]).length)button.hidden=true;
      button.classList.toggle('combat-context-active',!button.hidden&&(['airlock','breachRepair'].includes(kind)||kind==='move'&&seated||kind==='maintenance'&&Boolean(mine?.location?.stationed)));
    });
    window.SACombatPanel.scheduleFit();
  }

  function syncCampaignLoadout(record, unit) {
    if (!record?.character || !unit) return;
    const rows = (record.character.weapons || []).flatMap((entry) => entry?.weaponId
      ? [{ inventoryId: String(entry.id || entry.weaponId), weaponId: entry.weaponId, ammoRemaining:entry.ammoRemaining, targetProgram:entry.targetProgram }]
      : []);
    const heldEntry = (record.character.weapons || []).find((entry) => entry?.held && entry?.weaponId);
    const boxes = (key) => (record.character.attributes?.[key] || []).reduce((sum, row) => sum + Math.max(0, Number(row) + 1), 0);
    const highestDie = (key) => Math.max(0, ...(record.character.attributes?.[key] || [])
      .filter((value) => Number(value) >= 0)
      .map((value) => [4, 6, 8, 10, 12][Number(value)] || 0));
    const skillValue = (name) => {
      const computed = Number(record.character.computed?.skills?.[name]);
      return Number.isFinite(computed) ? Math.max(0, computed) : Math.max(0, Number(record.character.skills?.[name]?.tenths) || 0) / 10;
    };
    const payload = {
      action: "syncCharacterLoadout",
      id: unit.id,
      weapons: rows,
      heldWeaponId: heldEntry ? String(heldEntry.id || heldEntry.weaponId) : "",
      dexterityBoxes: boxes("dexterity"),
      highestPerceptionDie: highestDie("perception"),
      perceptionDice: (record?.character?.attributes?.perception || []).filter(v=>Number(v)>=0).map(v=>[4,6,8,10,12][Number(v)]).filter(Boolean),
      willpowerDice:(record?.character?.attributes?.willpower||[]).filter(v=>v>=0).map(v=>[4,6,8,10,12][v]),
      resistDistressSkill:Number(skillValue("Resist Distress"))||0,
      coordinationSkill:skillValue("Coordination"),
      breakFreeSkill:Number(skillValue("Escape"))||0,
      demolitionsSkill:Number(skillValue("Demolitions"))||0,
      moveSpeed: Math.max(1, Number(record.character.computed?.moveSpeed) || 1),
      weaponMechanics: skillValue("Weapon Mechanics"),
      dexterityDice: (record.character.attributes?.dexterity || []).filter((value) => Number(value) >= 0).map((value) => [4, 6, 8, 10, 12][Number(value)] || 0).filter(Boolean),
      projectileSkill: skillValue("Projectile"),
      engineeringSkill: skillValue("Engineering"),
      pilotSkill: skillValue("Piloting"),
      sensorSkill: skillValue("Sensor Systems"),
      weaponSystemsSkill: skillValue("Weapon Systems"),
      mathematicsSkill: skillValue("Mathematics"),
      computerSkill: skillValue("Computer Systems"),
      hackingSkill: skillValue("Hacking"),
      hackingSkill: skillValue('Hacking'),
      meleeSkill: skillValue("Melee"),
      grapplingSkill: skillValue("Grappling"),
      scienceSkill: skillValue("Science"),
      dodgeSkill: skillValue("Dodge"),
      strengthDice: (record.character.attributes?.strength || []).filter((value) => Number(value) >= 0).map((value) => [4, 6, 8, 10, 12][Number(value)] || 0).filter(Boolean),
      damageReduction: Math.max(0, Number(record.character.computed?.damageReduction) || 0),
      maximumHp: Math.max(0, Number(record.character.computed?.maximumHp) || 0),
      currentHp: Number.isFinite(Number(record.character.health?.current)) ? Number(record.character.health.current) : Number(record.character.computed?.maximumHp) || 0,
      items: (record.character.items || []).map((entry) => ({ id: entry.id, catalogId: entry.catalogId, name: entry.name, description: entry.description, quantity: entry.quantity, unitCost: entry.unitCost, charges: entry.charges, chargesMax: entry.chargesMax, chargeState: entry.chargeState, special: entry.special, protectionHp:entry.protectionHp, ammoRounds:entry.ammoRounds })),
      intellectBoxes: boxes("intellect"),
      intellectDice: (record.character.attributes?.intellect || []).filter((value) => Number(value) >= 0).map((value) => [4, 6, 8, 10, 12][Number(value)] || 0).filter(Boolean),
      anatomySkill: skillValue("First Aid"),
      sex:String(record.character.identity?.sex||""),
      raceId: String(record.character.identity?.raceId || ""),
      iconRace:record.character.presentation?.iconRace,
      iconVariant: Number(record.character.presentation?.iconVariant)===1?1:0,
      raceType: String(record.character.identity?.raceType || ""),
      classId: String(record.character.identity?.classId || ""),
      defenseScoreModifier: Number(record.character.computed?.defenseScoreModifier) || 0,
      recurringHealingInterval: Number(record.character.computed?.recurringHealingInterval) || 0,
      recurringHealingAmount: Number(record.character.computed?.recurringHealingAmount) || 0,
      recurringHealingLabel: String(record.character.computed?.recurringHealingLabel || ""),
      statuses: { ...(record.character.statuses || {}) },
    };
    const signature = JSON.stringify(payload);
    if (signature === lastLoadoutSync) return;
    lastLoadoutSync = signature;
    action(payload).catch(() => {});
  }

  function powerShieldLabel(unit, gm = false, player = false) {
    const exact = gm || (player && unit.id === window.SACombatBridge?.myUnitId?.());
    return `POWER SHIELDS${exact ? ` - ${Number(unit.powerShield.hp) || 0}/${Number(unit.powerShield.maximumHp) || 30} HP` : ""}${unit.powerShield.active ? "" : " (OFFLINE)"}`;
  }

  function statusMarkup(unit, { gm = false, player = false } = {}) {
    const current = held(unit);
    const timed = unit?.timedAction;
    const charge = unit?.weaponCharge && current?.inventoryId === unit.weaponCharge.inventoryId ? unit.weaponCharge : null;
    const thrown = unit?.thrownEffects || [];
    const pieces = [];
    if(unit?.shieldRestabilizing)pieces.push('<div class="combat-vehicle-state">RESTABILIZING SHIELDS / ATB FROZEN</div>');
    const aimText = unit?.aim ? `Aim +${Number(unit.aim.speedBonus) || 0} Speed${unit.aim.aimDie ? ` / 1D${unit.aim.aimDie}` : ""}` : "";
    pieces.push(`<div class="combat-loadout-line"><span>Held</span><strong>${esc(current?.name || "None")}</strong>${aimText ? `<i>${esc(aimText)}</i>` : ""}${unit?.movementChargeUnits ? `<i>${Number(unit.movementChargeUnits)} Move Charge</i>` : ""}${unit?.statuses?.intoxicated ? '<i class="combat-status-drunk">STILL DRUNK</i>' : ""}</div>`);
    if (unit?.location?.starshipId) pieces.push(`<div class="combat-vehicle-state">${unit.location.stationed ? "STATIONED" : "ABOARD SHIP"} | SQUARE ${Number(unit.location.square) + 1}</div>`);
    if (unit?.powerShield) {
      const shieldPercent = Math.max(0, Math.min(100, (Number(unit.powerShield.hp) / Math.max(1, Number(unit.powerShield.maximumHp) || 30)) * 100));
      pieces.push(`<div class="combat-submeter power-shield-meter ${unit.powerShield.active ? "active" : "inactive"} ${unit.powerShield.collapsedAt ? "collapsed" : ""}" data-combat-meter="shield"><div style="width:${shieldPercent}%"></div><span>${powerShieldLabel(unit, gm, player)}</span></div>`);
    }
    const vehicle = (currentState?.vehicles || []).find((entry) => entry.id === unit?.mountedVehicleId);
    if (vehicle) pieces.push(`<div class="combat-vehicle-state">${esc(vehicle.name)} - ${vehicle.driverId === unit.id ? `DRIVER / MOVE ${vehicle.currentMoveSpeed}` : "PASSENGER"}</div>`);
    if (timed) {
      const percent = Math.max(0, Math.min(100, (Number(timed.remaining) / Math.max(0.1, Number(timed.total))) * 100));
      const elapsed = Math.max(0, (Number(timed.total) || 0) - (Number(timed.remaining) || 0));
      const timerText = timed.kind === "defense"
        ? `${timed.label} - ${formatTime(timed.remaining)} | Dodge x2 | Crit Counter Delay ${Math.ceil(elapsed * 20) / 10} sec`
        : `${timed.label} - ${formatTime(timed.remaining)}`;
      pieces.push(`<div class="combat-submeter timed-action-meter ${timed.kind === "defense" ? "defense-active" : ""}" data-combat-meter="timed"><div style="width:${percent}%"></div><span>${esc(timerText)}</span></div>`);
    }
    if (charge && current) {
      const progress = Math.max(0, Math.min(100, Number(charge.progress) || 0));
      const segments = Math.max(1, Number(current.chargeSegments) || 1);
      const earned = Math.min(100, Math.floor((progress + .0001) / (100 / segments)) * (100 / segments));
      pieces.push(`<div class="combat-submeter weapon-charge-meter ${earned ? "has-charge" : ""} ${progress >= 100 ? "fully-charged" : ""}" data-combat-meter="charge" style="--segments:${segments}"><div class="charge-progress" style="width:${progress}%"></div><div class="charge-earned" style="width:${earned}%"></div><span>${esc(current.name)} Charge - ${chargeCount(unit)}/${segments} | ${esc(current.chargeBonus || "Card bonus")}</span></div>`);
    }
    for (const effect of thrown) {
      const percent = Math.max(0, Math.min(100, (Number(effect.remaining) / Math.max(0.1, Number(effect.total))) * 100));
      pieces.push(`<div class="combat-submeter thrown-effect-meter ${effect.resolving ? "resolving" : ""}" data-combat-meter="thrown" data-effect-id="${esc(effect.id)}"><div style="width:${percent}%"></div><span>${esc(effect.label)} - ${effect.resolving ? "DETONATE" : formatTime(effect.remaining)}</span></div>`);
    }
    return `<div class="combat-status-stack">${pieces.join("")}</div>`;
  }

  function structureSignature(unit) {
    return [
      unit?.shieldRestabilizing?'restabilizing':'no-shield-work',
      unit?.heldWeaponId || "none",
      unit?.aim ? "aim" : "noaim",
      unit?.timedAction?.kind || "notimed",
      unit?.weaponCharge?.inventoryId || "nocharge",
      unit?.powerShield ? `shield:${unit.powerShield.active}:${unit.powerShield.hp}:${unit.powerShield.collapsedAt || 0}` : "noshield",
      unit?.mountedVehicleId || "novehicle",
      chargeCount(unit),
      ...(unit?.thrownEffects || []).map((entry) => entry.id),
    ].join("|");
  }

  function updateCard(card, unit, { gm = false, player = false } = {}) {
    const timed = card.querySelector('[data-combat-meter="timed"]');
    if (timed && unit.timedAction) {
      const percent = Math.max(0, Math.min(100, (Number(unit.timedAction.remaining) / Math.max(0.1, Number(unit.timedAction.total))) * 100));
      timed.querySelector("div").style.width = `${percent}%`;
      const elapsed = Math.max(0, (Number(unit.timedAction.total) || 0) - (Number(unit.timedAction.remaining) || 0));
      timed.querySelector("span").textContent = unit.timedAction.kind === "defense"
        ? `${unit.timedAction.label} - ${formatTime(unit.timedAction.remaining)} | Dodge x2 | Crit Counter Delay ${Math.ceil(elapsed * 20) / 10} sec`
        : `${unit.timedAction.label} - ${formatTime(unit.timedAction.remaining)}`;
    }
    const shield = card.querySelector('[data-combat-meter="shield"]');
    if (shield && unit.powerShield) {
      const percent = Math.max(0, Math.min(100, (Number(unit.powerShield.hp) / Math.max(1, Number(unit.powerShield.maximumHp) || 30)) * 100));
      shield.querySelector("div").style.width = `${percent}%`;
      shield.querySelector("span").textContent = powerShieldLabel(unit, gm, player);
      shield.classList.toggle("active", Boolean(unit.powerShield.active));
      shield.classList.toggle("inactive", !unit.powerShield.active);
      shield.classList.toggle("collapsed", Boolean(unit.powerShield.collapsedAt));
    }
    const charge = card.querySelector('[data-combat-meter="charge"]');
    if (charge && unit.weaponCharge) {
      const current = held(unit);
      const progress = Math.max(0, Math.min(100, Number(unit.weaponCharge.progress) || 0));
      const segments = Math.max(1, Number(current?.chargeSegments) || 1);
      const earned = Math.min(100, Math.floor((progress + .0001) / (100 / segments)) * (100 / segments));
      charge.querySelector(".charge-progress").style.width = `${progress}%`;
      charge.querySelector(".charge-earned").style.width = `${earned}%`;
      charge.querySelector("span").textContent = `${current?.name || "Weapon"} Charge - ${chargeCount(unit)}/${Math.max(1, Number(current?.chargeSegments) || 1)}`;
      charge.classList.toggle("has-charge", earned > 0);
      charge.classList.toggle("fully-charged", Number(unit.weaponCharge.progress) >= 100);
      const completed = chargeCount(unit);
      if (!lastChargeCounts.has(unit.id)) lastChargeCounts.set(unit.id, completed);
      else {
        const previous = lastChargeCounts.get(unit.id);
        if (completed > previous) {
          charge.classList.remove("charge-segment-complete");
          void charge.offsetWidth;
          charge.classList.add("charge-segment-complete");
          window.setTimeout(() => charge.classList.remove("charge-segment-complete"), 760);
          window.SAPlayChargeReadySound?.();
        }
        lastChargeCounts.set(unit.id, completed);
      }
    }
    else if (unit?.id) lastChargeCounts.set(unit.id, 0);
    for (const effect of unit.thrownEffects || []) {
      const meter = card.querySelector(`[data-effect-id="${CSS.escape(effect.id)}"]`);
      if (!meter) continue;
      const percent = Math.max(0, Math.min(100, (Number(effect.remaining) / Math.max(0.1, Number(effect.total))) * 100));
      meter.querySelector("div").style.width = `${percent}%`;
      meter.querySelector("span").textContent = `${effect.label} - ${effect.resolving ? "DETONATE" : formatTime(effect.remaining)}`;
      meter.classList.toggle("resolving", Boolean(effect.resolving));
    }
  }

  window.SACombatActions = {
    render: renderControls,
    statusMarkup,
    structureSignature,
    syncCampaignLoadout,
    updateCard,
  };
})();
