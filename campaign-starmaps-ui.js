(function () {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const xy = p => ({ x:Math.sqrt(3) * (p.q + p.r / 2), y:1.5 * p.r });
  const distance = (a,b) => (Math.abs(a.q-b.q)+Math.abs(a.r-b.r)+Math.abs(a.q+a.r-b.q-b.r))/2;
  const cameras = new Map();
  const chartReady=import('./campaign-map-chart.js');
  let state, token, host, selectedMap='', selectedStar='', selectedShip='', signature='';
  let packetAt=performance.now(), animation=0,lastViewEvent='';
  let expanded=false, mode='', message='', errorMessage=false, resizeObserver, interacting=false, pendingDraw=false, focusMap=null, placementShip='';
  let surfacePicker=null;

  function openSurfaceMove(shipId,characterId,consoleDialog){
    const data=state?.starmaps,p=data?.localPositions?.[shipId];
    if(surfacePicker||!consoleDialog?.open||!characterId||state?.ownCharacterId!==characterId||state.combatActive||
      !data?.hoverPilotShipIds?.includes(shipId)||data.surfaceHovers?.[shipId]||p?.phase!=='surface')return;
    const dialog=document.createElement('dialog'),chart=document.createElement('section');
    dialog.className='galaxy-dialog bridge-surface-picker';dialog.setAttribute('aria-label','Move ship on the surface');
    chart.className='campaign-galaxy';dialog.append(chart,button('Cancel',()=>dialog.close()));
    const picker={dialog,chart,shipId,characterId,code:state.code,mapId:p.mapId,starId:p.starId,planetId:p.planetId,regionId:'',consoleDialog};
    surfacePicker=picker;
    const close=()=>{if(picker.confirm?.open)picker.confirm.close();if(dialog.open)dialog.close();};
    consoleDialog.addEventListener('close',close,{once:true});
    dialog.addEventListener('close',()=>{
      close();consoleDialog.removeEventListener('close',close);dialog.remove();
      if(surfacePicker===picker){surfacePicker=null;draw();}
    },{once:true});
    // The surface renderer has one active chart. Release the covered copy's
    // SVG paint definitions before mounting it here. Closing redraws Campaign.
    host.querySelector('.planet-chart-canvas > svg')?.remove();
    document.body.append(dialog);dialog.showModal();draw();
  }

  function drawSurfacePicker(c){
    const picker=surfacePicker,{shipId,characterId,dialog}=picker,data=c.data,p=data.localPositions?.[shipId];
    const map=data.maps.find(m=>m.id===picker.mapId),star=map?.stars.find(s=>s.id===picker.starId);
    const planet=star?.system?.find(o=>o.id===picker.planetId),ship=c.ships.find(s=>s.id===shipId);
    const valid=()=>state?.code===picker.code&&state.ownCharacterId===characterId&&!state.combatActive&&
      picker.consoleDialog.open&&state.starmaps.hoverPilotShipIds?.includes(shipId)&&
      !state.starmaps.surfaceHovers?.[shipId]&&['mapId','starId','planetId'].every(k=>state.starmaps.localPositions?.[shipId]?.[k]===picker[k])&&
      state.starmaps.localPositions[shipId].phase==='surface';
    if(!valid()||!planet||!ship){dialog.close();return;}
    const view={regionId:picker.regionId},context={...c,expanded:false,host:picker.chart,pickerShipId:shipId,
      confirmation:(...args)=>picker.confirm=confirmation(...args),
      send:async(kind,body)=>{
        if(surfacePicker!==picker||!dialog.open||!valid()||kind!=='hoverSurface'||body.shipId!==shipId)throw Error('This surface move is no longer available.');
        const result=await send(kind,body);if(dialog.open)dialog.close();return result;
      }};
    if(picker.regionId!==p.regionId)picker.regionId=view.regionId='';
    window.SAPlanetSurfaces.render(context,{map,star,planet,ship,view,set:next=>{picker.regionId=next.regionId||'';draw();}});
    if(picker.framedRegion!==view.regionId){
      picker.framedRegion=view.regionId;
      window.SAPlanetSurfaces.focusLocation({hex:p.surfaceHex,regionHex:p.regionHex});
    }
  }

  const boardingText='Switch to Starship Tab to continue movement';
  let hintOwner='',lastReceipt='',latchedReceipt='',wasAboard=false,suppressFoot=false;
  let statusArea=null,hintSpan=null,watchedPanel=null,tabWatcher=null;
  function releaseBoardingStatus(preserveFeedback=true){
    if(!statusArea)return;
    hintSpan.remove();
    const current=host?.querySelector('[data-galaxy-status]');
    if(preserveFeedback && current && current!==statusArea && statusArea.textContent && !current.textContent){
      current.textContent=statusArea.textContent;
      current.classList.toggle('is-error',statusArea.classList.contains('is-error'));
    }else if(preserveFeedback && !current && host?.isConnected){host.append(statusArea);}
    if(!host?.contains(statusArea))statusArea.remove();
    statusArea=null;hintSpan=null;
  }
  function readBoardingState(){
    const owner=state?.role==='character'?[state.code,state.ownCharacterId].join('/'):'';
    const panel=host?.closest('[data-character-panel="roster"]');
    if(panel!==watchedPanel){
      tabWatcher?.disconnect();watchedPanel=panel;
      if(panel){tabWatcher=new MutationObserver(()=>{
        if(panel.hidden){latchedReceipt='';suppressFoot=true;releaseBoardingStatus();}
        else paintBoardingHint();
      });tabWatcher.observe(panel,{attributes:true,attributeFilter:['hidden']});}
    }
    const receipt=state?.starmaps?.ownBoardingArrival;
    if(owner!==hintOwner){
      releaseBoardingStatus(false);hintOwner=owner;lastReceipt=receipt?.id||'';latchedReceipt='';wasAboard=false;suppressFoot=false;
    }
    if(!owner)return;
    const foot=state.starmaps.walkers?.find(w=>w.id===state.ownCharacterId);
    const aboard=Boolean(receipt?.planetId&&!foot);
    if(!foot?.canBoard)suppressFoot=false;
    if(wasAboard&&!aboard&&foot?.canBoard)suppressFoot=true;
    if(!aboard)latchedReceipt='';
    if(receipt?.id && receipt.id!==lastReceipt){
      lastReceipt=receipt.id;
      if(aboard&&panel&&!panel.hidden)latchedReceipt=receipt.id;
    }
    wasAboard=aboard;
  }
  function paintBoardingHint(){
    const site=window.SAPlanetSurfaces?.displayedSite(host);
    const matching=p=>site&&p&&site.mapId===p.mapId&&site.starId===p.starId&&site.planetId===p.planetId&&(!site.regionId||site.regionId===p.regionId);
    const foot=state?.starmaps?.walkers?.find(w=>w.id===state.ownCharacterId);
    const receipt=state?.starmaps?.ownBoardingArrival;
    const show=hintOwner&&watchedPanel&&!watchedPanel.hidden&&!surfacePicker&&
      ((foot?.canBoard&&!suppressFoot&&matching(foot)) || (latchedReceipt&&receipt?.id===latchedReceipt&&matching(receipt)));
    if(!show){releaseBoardingStatus();return;}
    const fresh=host.querySelector('[data-galaxy-status]');
    if(statusArea){if(fresh&&fresh!==statusArea)fresh.remove();return;}
    if(!fresh)return;
    // Keep the existing status live region connected through chart redraws. Its normal
    // text (including errors) and the hint have separate text nodes.
    statusArea=fresh;host.before(statusArea);hintSpan=document.createElement('span');
    hintSpan.dataset.boardingHint='';hintSpan.style.display='block';hintSpan.textContent=boardingText;
    statusArea.append(hintSpan);
  }
  function status(text,error=false) {
    message=text; errorMessage=error;
    const out=statusArea||host?.querySelector('[data-galaxy-status]');
    if(out){
      if(out===statusArea && hintSpan){
        const line=hintSpan.previousSibling;
        if(line?.nodeType===Node.TEXT_NODE)line.textContent=text;else hintSpan.before(document.createTextNode(text));
      }else out.textContent=text;
      out.classList.toggle('is-error',error);
    }
  }
  async function send(kind,body={}) {
    if(kind==='position'&&body.shipId===placementShip){kind='systemPosition';body={...body,phase:'galaxy',placementOnly:true};}
    if(state.role==='gm'&&state.starmaps?.party&&['position','systemPosition'].includes(kind)&&!body.placementOnly&&state.starships?.find(s=>s.id===body.shipId)?.controlType==='pc'&&!body.forceParty){return new Promise((resolve,reject)=>{let accepted=false;const d=confirmation('Move the party aboard?', 'This leaves the current planet or region, brings the party aboard this ship, and stations a conscious PC on the Bridge.','Move Ship',async()=>{accepted=true;try{resolve(await send(kind,{...body,forceParty:true}));}catch(e){reject(e);throw e;}});d.addEventListener('close',()=>{if(!accepted)resolve({cancelled:true});},{once:true});});}
    const response=await fetch('/api/campaign/v03/starmap',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:state.code,token,kind,receipt:crypto.randomUUID(),...body})});
    const result=await response.json();
    if(!response.ok)throw Error(result.error||'The map could not be saved. Please try again.');
    if(body.placementOnly&&body.shipId===placementShip)placementShip='';
    if(result.campaign)update(result.campaign,token);
    return result;
  }
  function button(label,action,options={}) {
    const node=document.createElement('button');node.type='button';node.textContent=label;
    if(options.className)node.className=options.className;
    if(options.label)node.setAttribute('aria-label',options.label);
    if(options.disabled){node.disabled=true;node.title=options.disabled;}
    node.onclick=async event=>{
      event.stopPropagation();if(node.disabled)return;node.disabled=true;
      try{await action();}
      catch(error){const alert=node.closest('dialog')?.querySelector('[role="alert"]');if(alert)alert.textContent=error.message;else status(error.message,true);}
      finally{if(node.isConnected)node.disabled=Boolean(options.disabled);}
    };
    return node;
  }
  function field(name,label,value='',type='text',attributes='') {
    return `<label class="galaxy-field">${esc(label)}<input name="${name}" type="${type}" value="${esc(value)}" ${attributes}></label>`;
  }
  function modal(title,contents,save,label='Save') {
    const dialog=document.createElement('dialog');dialog.className='galaxy-dialog';
    dialog.innerHTML=`<form><header><h2>${esc(title)}</h2></header><div class="galaxy-form-fields">${contents}</div><p role="alert"></p><footer><button type="button" data-cancel>Cancel</button><button type="submit" class="galaxy-primary">${esc(label)}</button></footer></form>`;
    dialog.querySelector('[data-cancel]').onclick=()=>dialog.close();
    dialog.querySelector('form').onsubmit=async event=>{
      event.preventDefault();const submit=dialog.querySelector('[type="submit"]');if(submit.disabled)return;submit.disabled=true;
      try{await save(new FormData(event.target));dialog.close();}catch(error){dialog.querySelector('[role="alert"]').textContent=error.message;}finally{submit.disabled=false;}
    };
    dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();return dialog;
  }
  function confirmation(title,text,accept,action){return modal(title,`<p>${esc(text)}</p>`,action,accept);}
  function starEditor(map,star={},location=star) {
    const dialog=modal(star.id?'Edit '+star.name:'Name your new star',
      field('name','Star name',star.name||'','text','required maxlength="80" autocomplete="off"')+
      `<label class="galaxy-field">Who can see this star?<select name="visibility"><option value="visible">Everyone in the campaign</option><option value="hidden" ${star.hidden?'selected':''}>GM only — undiscovered</option></select></label>`+
      `<label class="galaxy-field">Description for players<textarea name="lore" rows="3" maxlength="5000" placeholder="Nearby worlds, civilizations, dangers, or other published lore">${esc(star.lore)}</textarea></label>`+
      `<div class="galaxy-form-columns"><label class="galaxy-field">Known planets <small>One name per line</small><textarea name="planets" rows="3">${esc((star.planets||[]).filter(p=>!p.hidden).map(p=>p.name).join('\n'))}</textarea></label><label class="galaxy-field">Undiscovered planets <small>Visible only to the GM</small><textarea name="hiddenPlanets" rows="3">${esc((star.planets||[]).filter(p=>p.hidden).map(p=>p.name).join('\n'))}</textarea></label></div>`+
      `<label class="galaxy-field">Private GM notes<textarea name="gmNotes" rows="2" maxlength="5000">${esc(star.gmNotes)}</textarea></label>`+
      `<details><summary>Advanced: exact hex position</summary><p>The selected map hex is already filled in. You can also drag the star after saving.</p><div class="galaxy-form-columns">${field('q','Column axis (Q)',location.q??0,'number','step="1" min="-10000" max="10000" required')}${field('r','Diagonal axis (R)',location.r??0,'number','step="1" min="-10000" max="10000" required')}</div></details>`,
      async values=>{
        const result=await send('star',{mapId:map.id,starId:star.id,name:values.get('name'),q:Number(values.get('q')),r:Number(values.get('r')),lore:values.get('lore'),gmNotes:values.get('gmNotes'),hidden:values.get('visibility')==='hidden',planets:['planets','hiddenPlanets'].flatMap(key=>String(values.get(key)).split('\n').map(s=>s.trim()).filter(Boolean).map(name=>({name,hidden:key==='hiddenPlanets'})))});
        selectedStar=star.id||result.campaign?.starmaps?.maps.find(m=>m.id===map.id)?.stars.at(-1)?.id||'';
        mode='';status(star.id?'Star details saved.':'Star added. Choose Reposition Stars to move it.');draw();
      },star.id?'Save Star':'Add Star');
    if(star.id)window.SAContentUI?.mount(dialog.querySelector('form')||dialog,{scope:'star',mapId:map.id,starId:star.id});
  }
  function scaleEditor(map) {
    const dialog=modal('Distance between hexes',
      `<p>This changes travel distances and fuel use. It does not change the size of the map on your screen.</p><label class="galaxy-field">Distance setting<select name="preset"><option value="parsec" ${map.parsecPreset?'selected':''}>1 parsec per hex (3.26 light-years)</option><option value="custom" ${!map.parsecPreset?'selected':''}>Custom light-years per hex</option></select></label>`+
      field('scale','Light-years per hex',map.lightYearsPerHex,'number','min="0.01" max="1000000" step="0.01" required')+'<p class="galaxy-muted">Minimum 0.01 light-years. Up to two decimal places.</p>',
      async values=>{await send('scale',{mapId:map.id,scale:Number(values.get('scale')),parsecPreset:values.get('preset')==='parsec'});status('Map distances updated.');});
    const preset=dialog.querySelector('[name="preset"]'),input=dialog.querySelector('[name="scale"]');
    preset.onchange=()=>{input.disabled=preset.value==='parsec';if(input.disabled)input.value='3.26';};preset.onchange();
  }
  function systemEditor(map,star) {
    let objects=structuredClone(star.system||[{id:'object-star-'+star.id,kind:'sun',name:star.name,q:0,r:0,quantity:1,intensity:2}]);
    const centerId='object-star-'+star.id,dialog=document.createElement('dialog');dialog.className='galaxy-system-dialog';
    dialog.innerHTML=`<header><div><h2>${esc(star.name)} system</h2><p>Place planets, asteroids and other objects around the central star. Choose a highlighted repositioning mode before dragging markers.</p></div></header><div class="galaxy-system-body"><div data-system-canvas></div></div><p role="alert"></p><footer></footer>`;
    const canvas=dialog.querySelector('[data-system-canvas]');
    const selection=document.createElement('section');selection.className='planet-edit-selection';selection.hidden=true;dialog.querySelector('.galaxy-system-body').prepend(selection);
    let press=null;canvas.addEventListener('pointerdown',e=>{press={x:e.clientX,y:e.clientY,id:e.target.closest('[data-space-ship]')?.dataset.spaceShip};},true);canvas.addEventListener('pointerup',e=>{if(!press||Math.hypot(e.clientX-press.x,e.clientY-press.y)>5)return;const planet=objects.find(o=>o.id===press.id&&o.kind==='planet');press=null;if(!planet)return;selection.hidden=false;selection.innerHTML='<strong>'+esc(planet.name)+'</strong> ';selection.append(button('Edit Planet',async()=>{await send('system',{mapId:map.id,starId:star.id,objects});dialog.close();window.SAPlanetSurfaces.editPlanet({state,data:state.starmaps,map,ships:state.starships,host,esc,button,modal,send,status,draw,systemEditor,confirmation,expanded},map,star,planet);}));selection.scrollIntoView({block:'nearest'});},true);canvas.addEventListener('pointercancel',()=>{press=null;});
    const render=()=>{
      window.SASpaceMap.bindEditor(canvas,objects.map(o=>({id:o.id,title:o.name,spaceObject:o,ship:{gridCells:[],sicInventory:[],placements:[]}})),objects,positions=>{
        objects=window.SASpaceObjects.withPositions(objects,positions).map(o=>o.id===centerId?{...o,q:0,r:0}:o);
        requestAnimationFrame(()=>{const central=canvas.querySelector(`[data-space-ship="${CSS.escape(centerId)}"]`);if(central)central.setAttribute('transform','translate(0 0)');});
      },{system:true,fixedIds:[centerId]});
      window.SASpaceObjectEditor.bind(canvas,()=>objects,next=>{objects=next;render();},{system:true,fixedIds:[centerId]});
      const planetOption=canvas.querySelector('option[value="planet"]');if(planetOption)planetOption.textContent='Planet';
      const remove=dialog.querySelector(`[data-remove-object="${CSS.escape(centerId)}"]`);if(remove){remove.disabled=true;remove.title='The central star stays at the center of its solar system.';}
    };
    dialog.querySelector('footer').append(button('Cancel',()=>dialog.close()),button('Save System',async()=>{await send('system',{mapId:map.id,starId:star.id,objects});dialog.close();status(star.name+' system saved.');},{className:'galaxy-primary'}));
    document.body.append(dialog);dialog.showModal();render();dialog.onclose=()=>dialog.remove();
  }
  function duration(seconds) {
    if(seconds>=86400)return Number((seconds/86400).toFixed(2))+' days';if(seconds>=3600)return Number((seconds/3600).toFixed(2))+' hours';if(seconds>=60)return Number((seconds/60).toFixed(2))+' minutes';return Number(seconds.toFixed(1))+' seconds';
  }
  function travelReason(ship,map,star,data) {
    if(state.combatActive)return 'End the current encounter before traveling between stars.';
    if(!ship)return 'Choose a ship below to plan a journey.';
    if(data.journeys[ship.id])return 'This ship is already in warp. Finish the journey or drop out first.';
    const position=data.positions[ship.id];
    if(!position||position.mapId!==map.id)return 'The GM must place this ship on this map before it can travel.';
    if(star&&distance(position,star)<.000001)return 'This ship is already at '+star.name+'.';
    if(state.role!=='gm'){
      if(!state.ownCharacterId)return 'Link to a character and station on the ship’s Bridge to travel.';
      if(!ship.crewCharacterIds?.includes(state.ownCharacterId))return 'You must be assigned to this ship’s crew to operate it.';
      const location=ship.characterLocations?.[state.ownCharacterId],cell=location?.stationed&&window.SAShipMap?.buildLayout(ship.ship).footprint.get(location.square);
      if(!cell||!window.SAShipMap.definition(cell.type).bridge||!window.SAShipMap.operational(cell.item))return 'Station your character on this ship’s powered-on Bridge in the Starships tab.';
    }
    if(ship.ship?.fieldState?.dockedIn)return 'This ship is docked and travels with its carrier.';
    return '';
  }
  async function reviewTravel(map,star,ship){
    const args={mapId:map.id,starId:star.id,shipId:ship.id},initial=(await send('quote',args)).quote;
    let confirmed=initial.instantWarp||initial.coveredLY>0,revision=0,pending=null,quote=initial;
    const summary=q=>`<dl class="galaxy-trip-summary"><div><dt>Warp drive</dt><dd>${esc(q.driveName)}</dd></div><div><dt>Distance</dt><dd>${q.targetLY.toFixed(2)} light-years</dd></div><div><dt>Drive activation</dt><dd>${duration(q.activationSeconds)}</dd></div><div><dt>Travel</dt><dd>${q.instantWarp?'Instant jump':duration(q.travelSeconds)}</dd></div><div><dt>Fuel selected</dt><dd>${Object.entries(q.counts).filter(([,n])=>n).map(([g,n])=>`${n} Grade ${g}`).join(' + ')} cells</dd></div>${q.instantWarp?'<div><dt>Auxiliary power</dt><dd>All current AU</dd></div>':''}</dl><p>${q.partial?'Time until fuel runs out':'Total arrival time'}: <strong>${duration(q.activationSeconds+q.travelSeconds)}</strong>. Time advances outside combat; GM Pass Time can fast-forward it.</p><div class="galaxy-fuel-range"><strong>Total distance: ${q.targetLY.toFixed(2)} light-years</strong><progress aria-label="Distance covered by selected warp fuel" max="${q.targetLY}" value="${q.instantWarp?q.targetLY:q.coveredLY}"></progress><p>${(q.instantWarp?q.targetLY:q.coveredLY).toFixed(2)} / ${q.targetLY.toFixed(2)} light-years covered</p>${q.partial?`<label class="galaxy-partial-warning"><input type="checkbox" name="accept-partial"> I understand that fuel covers only ${q.coveredLY.toFixed(2)} light-years. The ship will stop between stars, ${q.missingLY.toFixed(2)} light-years short of the destination.</label>`:''}</div>`;
    const fuel=initial.instantWarp?'<p>EW-FTL requires exactly two Grade S cells.</p>':`<p>Choose the fuel cells to use. Smaller selected cells are used first; unused cells remain in storage.</p><div class="galaxy-fuel-choice">${initial.fuelOptions.map(o=>`<label class="galaxy-field">Grade ${o.grade} · ${o.available} available<small>${o.rangeLY.toFixed(2)} light-years per cell</small><input type="number" min="0" max="${o.available}" step="1" name="fuel-${o.grade}" value="${initial.counts[o.grade]||0}" ${!o.available?'disabled':''}></label>`).join('')}</div>`;
    const counts=()=>Object.fromEntries([...dialog.querySelectorAll('[name^="fuel-"]')].map(i=>[i.name.slice(5),Number(i.value)]));
    const dialog=modal('Travel to '+star.name,`<p>${esc(ship.title)} · <strong>${esc(initial.driveName)}</strong></p>${fuel}<div data-trip-quote>${summary(initial)}</div>`,async()=>{if(pending)await pending;if(!confirmed)throw Error('Select at least one compatible fuel cell.');if(quote.partial&&!dialog.querySelector('[name=accept-partial]')?.checked)throw Error('Acknowledge the partial journey warning before entering warp.');await send('travel',{...args,acceptPartial:Boolean(quote.partial),...(!initial.instantWarp?{fuelCounts:counts()}:{})});status(ship.title+' entered warp. The GM has been notified.');},'Enter Warp');
    const submit=dialog.querySelector('[type=submit]');submit.disabled=!confirmed;
    if(!initial.instantWarp)dialog.addEventListener('input',event=>{
      if(!event.target.name?.startsWith('fuel-'))return;
      const mine=++revision;confirmed=false;submit.disabled=true;dialog.querySelector('[role=alert]').textContent='';
      pending=send('quote',{...args,fuelCounts:counts()}).then(result=>{if(mine!==revision||!dialog.isConnected)return;quote=result.quote;confirmed=quote.instantWarp||quote.coveredLY>0;dialog.querySelector('[data-trip-quote]').innerHTML=summary(quote);submit.disabled=!confirmed;}).catch(error=>{if(mine!==revision||!dialog.isConnected)return;dialog.querySelector('[data-trip-quote]').textContent=error.message;});
    });
  }

  function beginMode(next){mode=mode===next?'':next;status('');draw();}
  function inspector(details,map,data,gm,ships) {
    const star=map.stars.find(s=>s.id===selectedStar);
    details.innerHTML=star?`<section class="galaxy-star-info"><div class="galaxy-star-heading"><img src="galaxy-twinkle-star-v1.png" alt=""><div><small>${star.hidden?'UNDISCOVERED · GM ONLY':'SELECTED STAR'}</small><h3>${esc(star.name)}</h3></div></div><p class="galaxy-lore">${esc(star.lore||'No description has been added for this star.')}</p>${(star.planets||[]).length?`<h4>Orbiting planets</h4><ul>${star.planets.map(p=>`<li>${esc(p.name)}${p.hidden?' <small>(GM only)</small>':''}</li>`).join('')}</ul>`:''}${gm&&star.gmNotes?`<details><summary>Private GM notes</summary><p class="galaxy-lore">${esc(star.gmNotes)}</p></details>`:''}<div data-star-actions></div></section>`:'<section class="galaxy-star-info galaxy-empty-inspector"><h3>Explore the sector</h3><p>Click a star to see its planets and lore, then choose a ship to plan a journey.</p><p>Drag empty space to pan. Use the mouse wheel or + / − to zoom.</p></section>';
    if(star&&gm){
      const actions=details.querySelector('[data-star-actions]');
      actions.append(button('Edit Details',()=>starEditor(map,star)),button('Edit Solar System',()=>systemEditor(map,star),{disabled:state.combatActive?'End the current encounter before editing a solar system.':''}));
      actions.append(button('View '+star.name+' System',()=>window.SACampaignNavigationUI.open({state,data,map,ships,host,esc,button,modal,send,status,draw,systemEditor,confirmation,expanded},map,star,null),{className:'galaxy-primary'}));
      actions.append(button('Prepare Combat Here',async()=>{
        const opened=await send('openSystem',{mapId:map.id,starId:star.id});window.dispatchEvent(new CustomEvent('sa-open-system',{detail:opened.campaign}));
        if(expanded){expanded=false;draw();}document.querySelector('.gm-tabs [data-tab="atb"]')?.click();document.querySelector('[data-encounter-mode="starship"]')?.click();status('System loaded into Prepare Combat. Choose ships and entry positions before beginning.');
      },{disabled:state.combatActive?'End the current encounter before preparing another system.':''}));
      const advanced=document.createElement('details');advanced.className='galaxy-star-admin';advanced.innerHTML='<summary>Remove this star</summary><p>This also removes its saved solar system and notes.</p>';
      advanced.append(button('Delete '+star.name,()=>confirmation('Delete '+star.name+'?','Remove this star, its notes and saved solar system? Move ships and the party away, and change any starting location here before removing it.','Delete Star',async()=>{await send('deleteStar',{mapId:map.id,starId:star.id});selectedStar='';status('Star removed.');draw();}),{className:'galaxy-danger',disabled:Object.values(data.journeys).some(j=>j.starId===star.id)?'A ship is traveling to this star. Finish or cancel the journey first.':''}));
      details.querySelector('.galaxy-star-info').append(advanced);
    }
    const travel=document.createElement('section');travel.className='galaxy-travel';travel.innerHTML='<h3>Ship & travel</h3><label class="galaxy-field">Ship<select aria-label="Travel ship"><option value="">Choose a ship</option></select></label>';
    const select=travel.querySelector('select');
    for(const ship of ships){const option=document.createElement('option');option.value=ship.id;option.textContent=ship.title;option.selected=ship.id===selectedShip;select.append(option);}
    select.onchange=()=>{selectedShip=select.value;draw();};
    const ship=ships.find(s=>s.id===selectedShip),position=ship&&data.positions[ship.id],journey=ship&&data.journeys[ship.id],info=document.createElement('p');info.className='galaxy-muted';
    if(!ship)info.textContent=ships.length?'Choose which ship to place or send to another star.':'Add a ship to the campaign to plan a journey.';
    else if(position?.mapId===map.id){const current=map.stars.find(s=>distance(position,s)<.00001);info.textContent=journey?'In warp toward '+(map.stars.find(s=>s.id===journey.starId)?.name||'destination')+'.':current?'At '+current.name+'.':'Between stars on this map.';}
    else info.textContent=gm?'Not placed on this map. Choose “Move Ships” and click a hex.':'Ask the GM to place this ship on the map.';
    travel.append(info);
    const currentStar=position?.mapId===map.id&&map.stars.find(s=>distance(position,s)<.00001);
    if(currentStar&&ship&&!journey&&(gm||data.navigation?.allowed?.system!==false)){const enter=()=>window.SACampaignNavigationUI.open({state,data,map,ships,host,esc,button,modal,send,status,draw,systemEditor,confirmation,expanded},map,currentStar,ship);const permission={disabled:!gm&&data.party?'Leave the planet with the party first.':''};travel.append(button('Enter Star System',enter,permission));if(star?.id===currentStar.id)details.querySelector('[data-star-actions]')?.append(button('Enter Star System',enter,permission));}

    if(ship&&position?.mapId===map.id)travel.append(button('Find Ship',()=>focusMap?.(position)));
    if(gm&&ship){travel.append(button(mode==='ship'?'Move Ships active':'Move Ships',()=>beginMode('ship'),{disabled:''}));if(star&&mode==='ship')travel.append(button('Place at '+star.name,async()=>{await send('position',{mapId:map.id,shipId:ship.id,q:star.q,r:star.r});status(ship.title+' placed at '+star.name+'.');},{disabled:''}));}
    if(journey){
      const warp=ship.ship?.warpState,progress=Math.max(0,Math.min(1,(warp?.traveledLY||0)/(warp?.targetLY||1))),progressNode=document.createElement('div');progressNode.className='galaxy-journey';
      progressNode.innerHTML=`<progress max="1" value="${progress}" aria-label="Journey distance traveled"></progress><strong>${Math.round(progress*100)}% of journey distance</strong><p>${warp?.phase==='activating'?'Warp drive activating — '+duration(Math.max(0,warp.remaining||0))+' remaining. ':''}Travel advances automatically outside combat. GM Pass Time fast-forwards the journey.</p>`;
      travel.append(progressNode,button('Drop Out of Warp',()=>confirmation('Drop out of warp?','The ship will stop at its current position between stars. Fuel already used will not be restored.','Drop Out',async()=>{await send('exit',{shipId:ship.id});status('Ship dropped out of warp.');}),{disabled:state.role!=='gm'&&travelReason(ship,map,null,{...data,journeys:{}})||''}));
    }
    if(star&&!journey){
      const reason=travelReason(ship,map,star,data);
      if(ship&&position?.mapId===map.id){const route=document.createElement('p');route.innerHTML=`Distance to ${esc(star.name)}: <strong>${(distance(position,star)*map.lightYearsPerHex).toFixed(2)} light-years</strong>`;travel.append(route);}
      travel.append(button('Review Journey',()=>reviewTravel(map,star,ship),{className:'galaxy-primary',disabled:reason}));
      const explanation=document.createElement('p');explanation.className='galaxy-muted';explanation.textContent=reason||'Checks the warp drive and fuel, then shows the full cost before you depart.';travel.append(explanation);
    }
    details.append(travel);
    const directory=document.createElement('details');directory.className='galaxy-star-directory';directory.open=!star;directory.innerHTML=`<summary>Star directory · ${map.stars.length}</summary><div></div>`;
    for(const entry of [...map.stars].sort((a,b)=>a.name.localeCompare(b.name)))directory.lastElementChild.append(button(entry.name+(entry.hidden?' (GM only)':''),()=>{selectedStar=entry.id;draw();focusMap?.(entry);overviewPanel('star');}));
    details.append(directory);
  }
  // Reuse the existing controls in focused dialogs; the map keeps the whole workspace.
  function overviewPanel(kind) {
    const map=state.starmaps?.maps?.find(m=>m.id===selectedMap);if(!map)return;
    const data={positions:{},journeys:{},...state.starmaps},gm=state.role==='gm',ships=(state.starships||[]).filter(s=>gm||s.controlType==='pc');
    const source=document.createElement('div');inspector(source,map,data,gm,ships);
    const section=source.querySelector(kind==='star'?'.galaxy-star-info':kind==='directory'?'.galaxy-star-directory':'.galaxy-travel');
    if(section.tagName==='DETAILS')section.open=true;
    showOverviewPanel(kind==='star'?'Star details':kind==='directory'?'Star directory':'Ship & travel',section);
  }
  function showOverviewPanel(title,section) {
    const previous=document.activeElement,dialog=document.createElement('dialog');dialog.className='galaxy-dialog galaxy-overview-dialog';
    dialog.setAttribute('aria-label',title);dialog.innerHTML='<header><h2>'+esc(title)+'</h2></header><div class="galaxy-details"></div><p role="alert"></p><footer></footer>';
    dialog.querySelector('.galaxy-details').append(section);dialog.querySelector('footer').append(button('Dismiss',()=>dialog.close()));
    // Close before an existing command opens its editor or changes the map, avoiding stacked stale panels.
    section.addEventListener('click',event=>{if(event.target.closest('button:not(:disabled)'))dialog.close();},true);
    dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
    dialog.onclose=()=>{dialog.remove();if(previous?.isConnected)previous.focus();};document.body.append(dialog);dialog.showModal();
  }
  function sizeOverview() {
    if(!host||!host.getClientRects().length||expanded||host.classList.contains('planet-enlarged'))return;
    const top=host.getBoundingClientRect().top+window.scrollY;
    const reserve=20;
    host.style.setProperty('--galaxy-available-height',Math.max(180,window.innerHeight-top-reserve-8)+'px');
  }
  window.addEventListener('resize',sizeOverview);
  document.addEventListener('click',()=>requestAnimationFrame(sizeOverview));
  function snap(point){const q=Math.sqrt(3)/3*point.x-point.y/3,r=2*point.y/3;let x=Math.round(q),z=Math.round(r),y=Math.round(-q-r);const dx=Math.abs(x-q),dz=Math.abs(z-r),dy=Math.abs(y+q+r);if(dx>dy&&dx>dz)x=-y-z;else if(dz>dy)z=-x-y;return{q:Math.max(-10000,Math.min(10000,x)),r:Math.max(-10000,Math.min(10000,z))};}
  function chartMarkup(map,ships,data){return window.SACampaignMapChart.markup(map,ships,data,{selectedStar,selectedShip,role:state.role});}
  function bindChart(chart,map,ships,data,gm){
    const svg=chart.querySelector('svg'),rect=svg.querySelector('[data-grid-fill]'),hover=svg.querySelector('[data-hover-hex]');let camera=cameras.get(map.id),drag=null;
    const apply=()=>{
      if(!camera||!svg.clientWidth||!svg.clientHeight)return;
      const height=camera.height,width=height*svg.clientWidth/svg.clientHeight,x=camera.cx-width/2,y=camera.cy-height/2;
      svg.setAttribute('viewBox',`${x} ${y} ${width} ${height}`);for(const[name,value]of Object.entries({x,y,width,height}))rect.setAttribute(name,value);
      svg.style.setProperty('--galaxy-label-size',Math.max(.28,Math.min(3.5,height/svg.clientHeight*14))+'px');cameras.set(map.id,{...camera});
    };
    const fit=()=>{
      const points=[...map.stars,...ships.map(s=>data.positions[s.id]).filter(p=>p?.mapId===map.id)].map(xy),left=Math.min(-3,...points.map(p=>p.x))-2.7,right=Math.max(3,...points.map(p=>p.x))+2.7,top=Math.min(-2,...points.map(p=>p.y))-2.7,bottom=Math.max(2,...points.map(p=>p.y))+3,aspect=(svg.clientWidth||900)/(svg.clientHeight||520);
      camera={cx:(left+right)/2,cy:(top+bottom)/2,height:Math.max(bottom-top,(right-left)/aspect,8),auto:true};apply();
      // Labels keep a readable screen size, so include their rendered bounds after the initial fit.
      if(svg.clientWidth&&svg.clientHeight)for(let pass=0;pass<2;pass++){
        let x1=left,x2=right,y1=top,y2=bottom;
        for(const node of svg.querySelectorAll('[data-star],[data-map-ship]')){
          const box=node.getBBox(),matrix=node.transform.baseVal.consolidate()?.matrix;
          if(!matrix)continue;x1=Math.min(x1,box.x+matrix.e-.4);x2=Math.max(x2,box.x+box.width+matrix.e+.4);y1=Math.min(y1,box.y+matrix.f-.4);y2=Math.max(y2,box.y+box.height+matrix.f+.4);
        }
        camera={cx:(x1+x2)/2,cy:(y1+y2)/2,height:Math.max(y2-y1,(x2-x1)/aspect,8),auto:true};apply();
      }
    };
    const world=event=>{const bounds=svg.getBoundingClientRect(),width=camera.height*bounds.width/bounds.height;return{x:camera.cx-width/2+(event.clientX-bounds.left)/bounds.width*width,y:camera.cy-camera.height/2+(event.clientY-bounds.top)/bounds.height*camera.height};};
    const zoom=(factor,anchor)=>{if(!camera)return;const old=camera.height,height=Math.max(5,Math.min(60000,old*factor));if(anchor){camera.cx=anchor.x+(camera.cx-anchor.x)*height/old;camera.cy=anchor.y+(camera.cy-anchor.y)*height/old;}camera.height=height;camera.auto=false;apply();};
    focusMap=position=>{const point=xy(position);camera={cx:point.x,cy:point.y,height:Math.min(camera?.height||14,18),auto:false};apply();};
    const controls=chart.querySelector('.galaxy-camera-tools');controls.append(button('+',()=>zoom(.75),{label:'Zoom in Galaxy Map'}),button('−',()=>zoom(4/3),{label:'Zoom out Galaxy Map'}),button('Fit Map',fit),button(expanded?'Return to Campaign':'Enlarge Map',()=>{expanded=!expanded;draw();},{className:'campaign-map-size'+(expanded?' is-expanded':'')}));
    resizeObserver=new ResizeObserver(()=>{if(!svg.isConnected)return;if(!camera||camera.auto)fit();else apply();});resizeObserver.observe(svg);if(!camera)fit();else apply();
    svg.onselectstart=event=>event.preventDefault();svg.ondragstart=event=>event.preventDefault();svg.ondblclick=event=>event.preventDefault();
    svg.addEventListener('wheel',event=>{event.preventDefault();if(!drag)zoom(event.deltaY>0?1.12:1/1.12,world(event));},{passive:false});
    svg.onpointerdown=event=>{if(event.button!==0||!camera)return;event.preventDefault();interacting=true;const star=event.target.closest('[data-star]'),ship=event.target.closest('[data-map-ship]');drag={id:event.pointerId,x:event.clientX,y:event.clientY,camera:{...camera},starId:star?.dataset.star,shipId:ship?.dataset.mapShip,moved:false,node:star||ship};svg.setPointerCapture(event.pointerId);};
    svg.onpointermove=event=>{
      if(mode&&!drag){const p=xy(snap(world(event)));hover.removeAttribute('hidden');hover.setAttribute('transform',`translate(${p.x} ${p.y})`);}
      if(!drag||drag.id!==event.pointerId)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;drag.moved=true;svg.classList.add('is-dragging');
      if(gm&&(drag.starId&&mode==='reposition'||drag.shipId&&mode==='ship')){const p=xy(snap(world(event)));drag.node.setAttribute('transform',`translate(${p.x} ${p.y})`);return;}if(drag.starId||drag.shipId)return;
      const units=drag.camera.height/svg.clientHeight;camera={...drag.camera,cx:drag.camera.cx-dx*units,cy:drag.camera.cy-dy*units,auto:false};apply();
    };
    svg.onpointerleave=()=>hover.setAttribute('hidden','');
    const finish=()=>{drag=null;interacting=false;svg.classList.remove('is-dragging');if(pendingDraw){pendingDraw=false;draw();}};
    svg.onpointercancel=()=>{const current=drag;if(current?.node){const star=map.stars.find(s=>s.id===current.starId)||data.positions[current.shipId],p=xy(star);current.node.setAttribute('transform',`translate(${p.x} ${p.y})`);}finish();};
    svg.onpointerup=async event=>{
      if(!drag||drag.id!==event.pointerId)return;const current=drag,position=snap(world(event));svg.releasePointerCapture(event.pointerId);finish();
      try{
        if(current.moved){if(current.shipId&&gm&&mode==='ship'){await send('position',{mapId:map.id,shipId:current.shipId,...position});status('Ship position saved.');return;}if(current.starId&&gm&&mode==='reposition'){const star=map.stars.find(s=>s.id===current.starId);if(star.q!==position.q||star.r!==position.r){status('Saving star position…');await send('moveStar',{mapId:map.id,starId:star.id,...position});status(star.name+' moved.');}}return;}
        if(mode==='ship'&&gm&&selectedShip){await send('position',{mapId:map.id,shipId:selectedShip,...position});status('Ship position saved.');draw();return;}
        if(current.starId){selectedStar=current.starId;status('');if(gm&&mode==='edit'){starEditor(map,map.stars.find(s=>s.id===current.starId));return;}draw();overviewPanel('star');return;}
        if(current.shipId){selectedShip=current.shipId;draw();return;}
        if(mode==='star'&&gm)starEditor(map,{},position);
      }catch(error){status(error.message,true);draw();}
    };
    for(const node of svg.querySelectorAll('[data-star],[data-map-ship]'))node.onkeydown=event=>{if(!['Enter',' '].includes(event.key))return;event.preventDefault();if(node.dataset.star)selectedStar=node.dataset.star;else selectedShip=node.dataset.mapShip;mode='';draw();if(node.dataset.star)overviewPanel('star');};
  }
  function draw(){
    if(!host||!state)return;
    if(!window.SACampaignMapChart){chartReady.then(draw).catch(error=>status(error.message,true));return;}
    resizeObserver?.disconnect();
    document.querySelectorAll('.galaxy-overview-dialog').forEach(d=>d.close());
    for(const item of host.querySelectorAll('.session-control,[data-group-credits]'))host.parentElement.prepend(item);host.classList.remove('galaxy-overview');
    const gm=state.role==='gm',data={maps:[],positions:{},journeys:{},...state.starmaps},map=data.maps.find(m=>m.id===selectedMap)||data.maps[0];selectedMap=map?.id||'';
    const ships=(state.starships||[]).filter(ship=>gm||ship.controlType==='pc');if(!selectedShip||!ships.some(s=>s.id===selectedShip))selectedShip=ships.find(s=>s.crewCharacterIds?.includes(state.ownCharacterId))?.id||ships.find(s=>s.controlType==='pc')?.id||ships[0]?.id||'';
    const navigationContext={state,data,map,ships,host,esc,button,modal,send,status,draw,systemEditor,confirmation,expanded,focusGalaxy:location=>{selectedMap=location.mapId;selectedShip=location.shipId;selectedStar='';draw();focusMap?.(data.positions[location.shipId]||location);},toggleExpanded:()=>{expanded=!expanded;host.classList.remove('planet-enlarged');draw();}};
    if(surfacePicker){releaseBoardingStatus();drawSurfacePicker(navigationContext);return;}
    if(window.SACampaignNavigationUI?.render(navigationContext)){paintBoardingHint();for(const item of host.parentElement.querySelectorAll(':scope > .session-control,:scope > [data-group-credits]'))host.querySelector('.galaxy-heading')?.append(item);requestAnimationFrame(sizeOverview);return;}
    host.classList.toggle('galaxy-is-expanded',expanded);host.classList.add('galaxy-overview');
    releaseBoardingStatus();
    host.innerHTML=`<header class="galaxy-heading"><div><span>CAMPAIGN NAVIGATION</span><h2>Galaxy Map</h2><p>${gm?'Build your sector, place ships and plan travel between stars.':'Explore known stars and plan your next journey.'}</p></div><div data-map-management></div></header><div class="galaxy-tools"></div><div class="galaxy-workspace"><div class="galaxy-chart"><div class="galaxy-camera-tools"></div><div class="galaxy-mode-help"></div><div class="galaxy-map-surface"></div><div class="galaxy-countdown" data-travel-countdown hidden></div><div class="galaxy-map-legend"><span><i class="galaxy-legend-star"></i> Star</span><span><i class="galaxy-legend-ship"></i> Ship</span><span><i class="galaxy-legend-route"></i> Planned route</span><span>Drag empty space to pan · Scroll to zoom</span></div></div><aside class="galaxy-details" aria-label="Star details and travel"></aside></div><p data-galaxy-status role="status" aria-live="polite" class="${errorMessage?'is-error':''}">${esc(message)}</p>`;
    const management=host.querySelector('[data-map-management]');
    const clockControl=host.parentElement.querySelector(':scope > .session-control');if(clockControl)host.querySelector('.galaxy-heading').append(clockControl);
    const credits=host.parentElement.querySelector(':scope > [data-group-credits]');if(credits)host.querySelector('.galaxy-heading').append(credits);
    window.SACampaignNavigationUI?.files(navigationContext,management);window.SACampaignNavigationUI?.controls(navigationContext,management);
    if(gm)management.append(button('New Galaxy Map',()=>modal('Create a galaxy map',field('name','Map name','','text','required maxlength="80" placeholder="For example: Frontier Sector"')+'<p>Start with an empty hex map, then click “Add Star” to place and name stars. Each hex begins at one parsec (3.26 light-years).</p>',async values=>{const result=await send('create',{name:values.get('name')});selectedMap=result.campaign.starmaps.maps.at(-1).id;selectedStar='';mode='star';status('Map created. Click an empty hex to add your first star.');draw();},'Create Map')));
    if(!map){host.querySelector('.galaxy-workspace').innerHTML=`<div class="galaxy-empty-map"><h3>${gm?'Chart your first sector':'No galaxy map yet'}</h3><p>${gm?'Create a map, click to place stars, then put ships at their starting positions.':'The GM can create a galaxy map for this campaign. It will appear here when it is ready.'}</p></div>`;if(expanded)management.append(button('Return to Campaign',()=>{expanded=false;draw();}));return;}
    const tools=host.querySelector('.galaxy-tools'),select=document.createElement('select');window.SACampaignNavigationUI?.decorateNavigation(navigationContext,tools,'galaxy');select.setAttribute('aria-label','Galaxy Map');select.innerHTML=data.maps.map(m=>`<option value="${esc(m.id)}" ${m.id===map.id?'selected':''}>${esc(m.name)}</option>`).join('');select.onchange=()=>{selectedMap=select.value;selectedStar='';mode='';status('');draw();};tools.append(select);
    const scale=document.createElement('span');scale.className='galaxy-scale';scale.textContent=map.parsecPreset?'1 hex = 1 parsec · 3.26 light-years':'1 hex = '+Number(map.lightYearsPerHex).toFixed(2)+' light-years';tools.append(scale);
    if(gm)tools.append(button('Change Distances',()=>scaleEditor(map),{disabled:Object.values(data.journeys).some(j=>j.mapId===map.id)?'Finish journeys on this map before changing its distances.':''}));
    const help=host.querySelector('.galaxy-mode-help');help.innerHTML=mode==='star'?'<strong>Place a star</strong><span>Click an empty hex, then give the star a name. Drag empty space to move around the map.</span>':mode==='ship'?'<strong>Place your ship</strong><span>Click any hex or star to set the selected ship’s position.</span>':`<span>${gm?(mode==='reposition'?'Drag a star to reposition it.':mode==='edit'?'Click a star to edit its details.':'Click a star for details. Choose a highlighted action before making changes.'):'Click a star for details and travel'}</span>`;
    if(mode==='star')help.append(button('Cancel',()=>{mode='';draw();}));host.querySelector('.galaxy-chart').classList.toggle('is-placing',['star','ship'].includes(mode));host.querySelector('.galaxy-map-surface').innerHTML=chartMarkup(map,ships,data);inspector(host.querySelector('.galaxy-details'),map,data,gm,ships);
    const details=host.querySelector('.galaxy-details'),travel=details.querySelector('.galaxy-travel'),bar=document.createElement('div');bar.className='galaxy-travel-bar';
    if(gm)bar.append(window.SASpaceMap.modeButtons([['','Inspect Stars'],['pan','Pan Map'],['ship','Move Ships'],['reposition','Reposition Stars'],['edit','Edit Stars'],['star','Add Star']],mode,next=>{mode=next;status('');draw();}));bar.append(travel.querySelector('.galaxy-field'),travel.querySelector('.galaxy-muted'));
    for(const action of [...travel.querySelectorAll(':scope > button')])if(['Enter Star System','Find Ship'].includes(action.textContent))bar.append(action);
    bar.append(button('Ship & travel',()=>overviewPanel('travel')),button('Star directory',()=>overviewPanel('directory')));
    if(selectedStar)bar.append(button(map.stars.find(s=>s.id===selectedStar)?.name+' · Details',()=>overviewPanel('star')));
    host.insertBefore(bar,host.querySelector('.galaxy-workspace'));details.remove();
    const options=document.createElement('div');options.className='galaxy-map-options';options.append(...management.children);
    // Less frequent file and administration controls stay available in Map options.
    if(options.children.length)management.append(button('Map options',()=>showOverviewPanel('Map options',options)));
    if(!['star','ship'].includes(mode))help.hidden=true;
    bindChart(host.querySelector('.galaxy-chart'),map,ships,data,gm);
    tools.append(host.querySelector('.galaxy-camera-tools'));host.querySelector('.galaxy-heading').insertBefore(tools,management);requestAnimationFrame(sizeOverview);refreshTravel();
  }
  function arrangeCampaign(){
    const parent=host.parentElement;if(parent.classList.contains('campaign-single-column'))return;
    parent.classList.add('campaign-single-column');
    if(state.role!=='gm')for(const id of ['campaignRosterCards','campaignStarshipRoster'])document.getElementById(id)?.setAttribute('hidden','');
    const session=parent.querySelector('.session-control');if(session)parent.prepend(session);
  }
  function updateOverview(){}
  function unplacedShips(){
    const old=host.parentElement.querySelector('[data-unplaced-ships]'),selected=old?.querySelector('select')?.value;
    old?.remove();
    const ships=state.role==='gm'?(state.starships||[]).filter(s=>!state.starmaps?.positions?.[s.id]&&!state.starmaps?.localPositions?.[s.id]):[];
    if(!ships.length)return;
    const area=document.createElement('div');area.dataset.unplacedShips='';area.className='galaxy-travel-bar';area.style.cssText='display:flex;align-items:end;gap:8px;flex-wrap:wrap;margin-bottom:8px';
    const label=document.createElement('label');label.className='galaxy-field';label.textContent='Unplaced ship';
    label.style.cssText='width:min(360px,100%);margin:0';
    const select=document.createElement('select');select.setAttribute('aria-label','Unplaced ship');
    for(const ship of ships){const option=document.createElement('option');option.value=ship.id;option.textContent=ship.title;option.selected=ship.id===selected;select.append(option);}label.append(select);area.append(label);
    area.append(button('Place Ship',()=>{
      selectedShip=select.value;
      placementShip='';
      if(window.SACampaignNavigationUI.beginPlacement(selectedShip)){status('Click a location to place this ship. This does not move the party.');return;}
      placementShip=selectedShip;
      mode='ship';draw();status('Click a sector hex or star to place this ship. No travel time is charged for GM placement.');
      host.scrollIntoView({block:'start'});
    },{disabled:state.starmaps?.maps?.length?'':'Create a galaxy map first.'}));
    host.before(area);
  }
  function update(next,key){
    if(state?.code&&state.code!==next?.code){selectedMap='';selectedStar='';selectedShip='';placementShip='';mode='';signature='';cameras.clear();}state=next;token=key;packetAt=performance.now();if(!state?.code)return;
    host=document.querySelector('[data-galaxy-host]');if(!host){const parent=state.role==='gm'?document.querySelector('[data-tab-panel="campaign"]'):document.querySelector('#campaignRosterLobby');if(!parent)return;host=document.createElement('section');host.dataset.galaxyHost='';host.className='campaign-galaxy';parent.append(host);}
    readBoardingState();arrangeCampaign();updateOverview();unplacedShips();
    const event=state.starmaps?.viewEvent;if(event?.id&&event.id!==lastViewEvent){lastViewEvent=event.id;window.dispatchEvent(new CustomEvent('sa-campaign-travel-focus',{detail:event}));}
    const nextSignature=JSON.stringify([state.starmaps?.partyJourney?.id,state.starmaps?.travelRequests,state.code,state.role,state.ownCharacterId,[state.starmaps?.maps,state.starmaps?.navigation,state.starmaps?.party,state.starmaps?.shopArrival,state.starmaps?.launchableShipIds,state.starmaps?.recallShipIds,Object.entries(state.starmaps?.localPositions||{}).map(([id,p])=>[id,p.mapId,p.starId,p.phase,p.planetId,!state.starmaps?.localJourneys?.[id]?p:null]),Object.entries(state.starmaps?.localJourneys||{}).map(([id,j])=>[id,j.kind,j.from,j.to]),Object.entries(state.starmaps?.positions||{}).filter(([id])=>!state.starmaps?.journeys?.[id]),Object.entries(state.starmaps?.journeys||{}).map(([id,j])=>[id,j.mapId,j.starId,j.from,j.to])],state.starships?.map(s=>[s.id,s.title,s.controlType,s.crewCharacterIds,s.characterLocations,s.ship?.mapIcon,s.ship?.mapColor,window.SAShipMap.scaleRank(s),s.ship?.warpState?.phase]),state.combatActive]);
    const retained=!interacting?window.SAPlanetSurfaces?.retainPacket(state,surfacePicker?.chart||host):null;
    if(retained===true){paintBoardingHint();signature=nextSignature;refreshTravel();window.SACampaignNavigationUI?.refresh(true,state);}
    else if(retained===false||nextSignature!==signature){signature=nextSignature;if(interacting)pendingDraw=true;else draw();}else{refreshTravel();window.SACampaignNavigationUI?.refresh(true,state);}
  }
  document.addEventListener('keydown',event=>{if(event.key!=='Escape'||event.defaultPrevented||!host||host.getClientRects().length===0||document.querySelector('dialog[open]'))return;if(host.classList.contains('planet-enlarged')){host.classList.remove('planet-enlarged');draw();event.preventDefault();}else if(mode){mode='';draw();event.preventDefault();}else if(expanded){expanded=false;draw();event.preventDefault();}});
  function refreshTravel(){
    cancelAnimationFrame(animation);animation=0;
    if(!host||!state?.starmaps)return;
    const data=state.starmaps,elapsed=state.combatActive?0:Math.min(2,Math.max(0,(performance.now()-packetAt)/1000));
    const countdown=host.querySelector('[data-travel-countdown]');let lines=[];
    for(const [id,j]of Object.entries(data.journeys||{})){
      if(j.mapId!==selectedMap)continue;
      const ship=state.starships?.find(s=>s.id===id),w=ship?.ship?.warpState;if(!w)continue;
      const activation=w.phase==='activating'?Math.max(0,w.remaining-elapsed):0;
      // Extrapolate only a short interval between authoritative server packets.
      const travelElapsed=w.phase==='traveling'?elapsed:Math.max(0,elapsed-(w.remaining||0));
      const traveled=Math.min(w.targetLY,(w.traveledLY||0)+(w.secondsPerParsec>0?travelElapsed*3.26/w.secondsPerParsec:0));
      const t=Math.max(0,Math.min(1,traveled/(w.targetLY||1))),p=xy({q:j.from.q+(j.to.q-j.from.q)*t,r:j.from.r+(j.to.r-j.from.r)*t});
      const marker=host.querySelector(`[data-map-ship="${CSS.escape(id)}"]`);if(marker){marker.setAttribute('transform',`translate(${p.x} ${p.y})`);const body=marker.querySelector('[data-vessel-body]'),a=xy(j.from),b=xy(j.to);if(body)body.setAttribute('transform',`rotate(${Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+90})`);}
      const remaining=Math.max(0,(w.targetLY-traveled)/3.26*(w.secondsPerParsec||0));
      if(id===selectedShip||!data.journeys[selectedShip])lines.push(`${ship.title} · ${state.combatActive?'Paused for combat · ':''}${activation>0?'Warp activation: '+duration(activation):'Arrival in '+duration(remaining)}`);
      if(id===selectedShip){const progress=host.querySelector('.galaxy-journey progress'),label=host.querySelector('.galaxy-journey strong');if(progress)progress.value=t;if(label)label.textContent=Math.floor(t*100)+'% of journey distance';const detail=host.querySelector('.galaxy-journey p');if(detail)detail.textContent=activation>0?'Warp drive activating — '+duration(activation)+' remaining.':'Travel advances automatically outside combat. GM Pass Time fast-forwards it.';}
    }
    if(countdown){countdown.hidden=!lines.length;countdown.textContent=lines.join(' / ');}
    if(Object.keys(data.journeys||{}).length&&!document.hidden&&window.SAExploreSession?.active?.()!==false&&host.getClientRects().length)animation=requestAnimationFrame(refreshTravel);
  }
  function walks(packet){
    if(!state?.starmaps)return;
    state.starmaps.walkers=packet.walkers;
    state.starmaps.surfaceHovers=packet.surfaceHovers||{};
    for(const [id,row] of Object.entries(state.starmaps.surfaceHovers)){
      const p=state.starmaps.localPositions?.[id];if(!p)continue;
      p.surfaceHex=row.surfaceHex;
      if(row.regionId!==undefined)Object.assign(p,{regionId:row.regionId,regionHex:row.regionHex});
      const aboard=state.starmaps.aboardSurface;
      if(aboard?.shipId===id)Object.assign(aboard,{hex:p.surfaceHex,regionId:p.regionId,regionHex:p.regionHex});
      const party=state.starmaps.party;
      if(row.partyAboard&&party?.shipId===id&&!party.transport)Object.assign(party,{hex:p.surfaceHex,regionId:p.regionId,regionHex:p.regionHex});
    }
    for(const w of packet.walkers){
      const locations=state.role==='gm'?[state.starmaps.characterWorldLocations?.[w.id]]:
        w.id===state.ownCharacterId?[state.starmaps.ownLocation,state.starmaps.party]:[];
      for(const loc of locations)if(loc?.environment==='surface'&&loc.planetId===w.planetId){
        loc.hex=w.hex;loc.regionHex=w.regionHex;
      }
    }
    window.SAPlanetSurfaces?.walkUpdate(packet.walkers,packet.rate,packet.skipRemaining,state.starmaps.surfaceHovers);
    readBoardingState();paintBoardingHint();
  }
  function travel(packet){
    if(!state?.starmaps)return;
    state.starmaps.partyJourney=packet.partyJourney||null;state.starmaps.positions=packet.positions;state.starmaps.journeys=packet.journeys;state.starmaps.localPositions=packet.localPositions||{};state.starmaps.localJourneys=packet.localJourneys||{};
    for(const update of packet.ships||[]){const ship=state.starships?.find(s=>s.id===update.id);if(ship)ship.ship.warpState=update.warpState;}
    update(state,token);
  }
  document.addEventListener('visibilitychange',refreshTravel);
  window.addEventListener('sa-perspective-visibility',refreshTravel);
  window.SACampaignMapUI={update,travel,walks,openSurfaceMove,showPlayerView(){
    if(state?.role!=='gm')return;
    const location=state.starmaps?.party||state.starmaps?.navigation;
    selectedMap=location?.mapId||state.starmaps?.maps?.[0]?.id||'';selectedStar='';
    selectedShip=state.starmaps?.party?.shipId||state.starships?.find(s=>s.controlType==='pc')?.id||'';
    expanded=false;mode='';host?.classList.remove('planet-enlarged');
    window.SACampaignNavigationUI?.showPlayerView();
  }};
}());
