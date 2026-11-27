(function(){
 'use strict';
 const framedSurfaces=new Set();
 const strides=new Map();
 const hoverSamples=new Map();
 // In these PC atlases the standing toes and extended stride point down.
 // Use the displayed artwork so a disguise follows its own drawing.
 const feetFirstWalkArt=new Set([
  'human','android','android-perfect-android','android-imperfect-android','android-perfect-robot','android-imperfect-robot',
  'angiluros','antropic','antropic-fangs','antropic-feather','antropic-fins','antropic-fluffy',
  'bruggle','butchers-of-hellmouth','draco-prime','epoc','everliving-brethren','flavilin','garmoc','grey','horus',
  'krax-gny-vtek','nordic-flaxen','pattanilia','slyn-tanni','tamalori','vinolio-paxton','yetuak-zune',
  'yuhorn-symitron','yuhorn-symitron-ice','yuhorn-symitron-lava','yuhorn-symitron-rock','yuhorn-symitron-wood'
 ]);
 const T=()=>window.SAPlanetTerrain,cameras=new Map(),modes=new Map(),brushes=new Map(),undos=new Map();let selected='',lastChart='',lastPrompt='',active=null,motionFrame=0,viewFrame=0,resize=null;
 const path='M0 -28L24.249 -14V14L0 28L-24.249 14V-14Z';
 const icon=p=>window.SASpaceMap.planetImage(p);
 const point=(i,region,size)=>T().point(i,region,size);
 const definitions=()=>window.SAPlanetTerrain.definitions();
 // One active-view snapshot, not a terrain cache. Include the state consumed by
 // Surface/navigation controls and all map data except off-screen descriptions
 // and charts. Live countdown clocks refresh without rebuilding their terrain.
 function packetSignature(state,args){
  const data=state?.starmaps;if(!data?.maps)return null;
  const map=data.maps.find(m=>m.id===args.mapId),star=map?.stars?.find(s=>s.id===args.starId);
  if(!star?.system?.some(p=>p.id===args.planetId))return null;
  const trip=j=>{if(!j)return j;const {remaining,clockAt,...route}=j;return route;};
  const trips=rows=>Object.fromEntries(Object.entries(rows||{}).map(([id,j])=>[id,trip(j)]));
  try{return JSON.stringify({code:state.code,role:state.role,ownCharacterId:state.ownCharacterId,characters:state.characters,npcRoster:state.npcRoster,shops:state.shops,starships:state.starships,combatActive:state.combatActive,starmaps:{...data,walkers:data.walkers?.map(w=>({...w,trip:trip(w.trip)})),partyJourney:trip(data.partyJourney),localJourneys:trips(data.localJourneys),journeys:trips(data.journeys),maps:data.maps.map(m=>({...m,stars:m.stars.map(s=>{
   if(m.id===args.mapId&&s.id===args.starId)return {...s,surfaces:{[args.planetId]:s.surfaces?.[args.planetId]}};
   const {description,surfaces,...other}=s;return other;
  })}))}});}catch{return null;}
 }
 // Only campaign packet handling calls this. Explicit draws (including optimistic
 // edit recovery) always reconstruct the view. Detached/uncertain views fall back.
 function retainPacket(next,host){
  const a=active;if(!a?.svg?.isConnected||a.c.host!==host||!host.classList.contains('planet-surface-host'))return null;
  const signature=packetSignature(next,a.args);
  if(signature===null||signature!==a.packetSignature)return false;
  a.c.state=next;a.c.data=next.starmaps;
  a.c.map=next.starmaps.maps.find(m=>m.id===a.args.mapId);
  a.c.ships=(next.starships||[]).filter(s=>next.role==='gm'||s.controlType==='pc');
  refresh(next);return true;
 }
 function render(c,{map,star,planet,ship,view,set,beamAboard}){
  if(!planet)return false;
  const point=(i,region)=>T().point(i,region,planet.size);
  const gm=c.state.role==='gm',world=star.surfaces?.[planet.id]||{seed:planet.id,hexes:{},regions:{}},regionId=view.regionId||'',region=regionId&&world.regions?.[regionId],chart=region||world,party=c.data.aboardSurface||c.data.party,here=party?.planetId===planet.id&&party?.starId===star.id&&party?.mapId===map.id,partyHere=here&&(!regionId||(party.regionId||'')===regionId);
  const key=[c.state.code,planet.id,planet.size,regionId,...(c.pickerShipId?['bridge',c.pickerShipId]:[])].join('/');if(lastChart!==key){lastChart=key;selected=partyHere?(regionId?party.regionHex:party.hex):'';}
  const args={mapId:map.id,starId:star.id,planetId:planet.id,regionId};
  const stripAt=hex=>{if(chart.hexes?.[hex]?.landingStrip)return {present:true};if(!region){const child=Object.entries(world.regions?.[hex]?.hexes||{}).find(([,h])=>h.landingStrip);if(child)return {present:true,regionHex:child[0]};}return {present:false};};
  const stripMarker='<g data-landing-strip pointer-events="none" role="img" aria-label="Landing Strip"><title>Landing Strip</title><rect x="-6" y="-14" width="12" height="28" rx="1" fill="#6f8f99" stroke="#302d32" stroke-width="2"/><path d="M-4-10h8M-4 10h8M0-7v3m0 2v4m0 2v3" fill="none" stroke="#e7dac2" stroke-width="2"/></g>';

  const send=(kind,extra={})=>c.send(kind,{...args,expectedSize:planet.size||'large',...extra});
  const title=region?region.name:planet.name,types=T().terrain(chart.seed||planet.id,region?chart.type:planet.variant,chart.hexes,!!region,region?.uniform,planet.size);
  cancelAnimationFrame(motionFrame);cancelAnimationFrame(viewFrame);viewFrame=0;resize?.disconnect();active={c,args,view,planet,world,chart,region,send,stamp:performance.now(),walkStamp:performance.now(),packetSignature:packetSignature(c.state,args)};
  c.host.classList.toggle('galaxy-is-expanded',c.expanded);c.host.classList.add('planet-surface-host');
  c.host.innerHTML=`<header class="galaxy-heading"><div><span>${region?'REGION · '+c.esc(planet.name):'PLANET SURFACE · '+c.esc(star.name)}</span><h2>${c.esc(title)}</h2><p>${gm?'Select a hex to author its terrain, locations and secrets. Move the party when the story calls for it.':party?.awaitingLanding?'Choose a landing site on the map.':'Explore marked locations. On foot, select a hex and choose Travel Here to start walking or change destination.'}</p></div><div data-surface-management></div>${gm?'':'<strong data-surface-arrival hidden></strong>'}</header><div class="galaxy-tools" data-surface-tools></div><div class="galaxy-workspace"><div class="planet-chart"><div class="planet-chart-tools"></div><div class="planet-chart-canvas"></div><div class="planet-legend"><span data-surface-countdown></span><span>⌂ City</span><span>◇ Region</span><span>${T().dimensions(!!region,planet.size).width} × ${T().dimensions(!!region,planet.size).height} hexes · Drag to pan · Scroll to zoom</span></div></div><aside class="galaxy-details planet-details" aria-label="Planet hex details"></aside></div><p data-galaxy-status role="status"></p>`;
  active.arrivalLabel=c.host.querySelector('[data-surface-arrival]');
  const management=c.host.querySelector('[data-surface-management]'),tools=c.host.querySelector('[data-surface-tools]'),details=c.host.querySelector('.planet-details'),canvas=c.host.querySelector('.planet-chart-canvas');
  if(gm){tools.append(c.button('Galaxy Map',()=>set({mode:'galaxy'})),c.button('Star System',()=>set({...view,mode:'system',regionId:''})));if(region)tools.append(c.button('Planet Surface',()=>set({...view,regionId:''})));management.append(c.button(region?'Edit Region':'Edit Planet',()=>region?editRegion(c,region,region.name,T().surfaceMetres(world,regionId),regionId,send):editPlanet(c,map,star,planet)));}
  if(c.pickerShipId){
   const location=c.data.localPositions[c.pickerShipId];
   if(location.regionId&&world.regions?.[location.regionId])tools.append(c.button(region?'Planet Surface':'View Region',()=>set({...view,regionId:region?'':location.regionId})));
   c.host.querySelector('.galaxy-heading h2').textContent='Move '+ship.title+' · '+title;
   c.host.querySelector('.galaxy-heading p').textContent='Select a destination hex.';
  }else window.SACampaignNavigationUI.decorateNavigation(c,tools,region?'region':'surface');
  if(!c.pickerShipId&&here){
   const travelShip=c.ships.find(s=>s.id===party.shipId)||ship||c.ships.find(s=>s.controlType==='pc'&&s.crewCharacterIds?.includes(c.state.ownCharacterId));
   if(travelShip&&!party.transport){const available=c.data.launchableShipIds?.includes(travelShip.id);
    if(available)tools.append(c.button('Leave Atmosphere',()=>c.confirmation('Leave '+planet.name+'?','The party departs together. A character must be stationed on the working ship’s Bridge.','Leave Atmosphere',async()=>{await c.send('leavePlanet',{...args,shipId:travelShip.id});set({...view,mode:'surface',shipId:travelShip.id});}),{disabled:c.data.localJourneys?.[travelShip.id]||c.data.surfaceHovers?.[travelShip.id]||c.data.partyJourney?'Maneuver in progress.':''}));
   }
   if(travelShip&&party.transport){const onboard=c.data.recallShipIds?.includes(travelShip.id),transporter=travelShip.ship.sicInventory?.find(i=>window.SAShipMap.definition(i.type).transporter&&window.SAShipMap.operational(i));if(onboard&&transporter)tools.append(c.button('Beam Aboard',()=>beamAboard(travelShip,transporter,party),{disabled:c.data.localJourneys?.[travelShip.id]?'Transport in progress.':''}));}
   if(!travelShip)tools.insertAdjacentHTML('beforeend','<span class="galaxy-muted">Find or build a working starship to leave this world.</span>');
  }
  const cells=T().cells(!!region,planet.size),landing=c.data.partyJourney?.kind==='landing'?c.data.partyJourney:null;canvas.innerHTML=`<svg role="group" aria-label="${c.esc(title)} hex map" viewBox="0 0 ${T().geometry(!!region,planet.size).width} ${T().geometry(!!region,planet.size).height}">${definitions()}${cells.map(cell=>{const p=point(cell.key,!!region),h=chart.hexes?.[cell.key]||{},hasRegion=!region&&world.regions?.[cell.key];return `<g data-hex="${cell.key}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="Hex ${Number(cell.key)+1}${h.label?' · '+c.esc(h.label):''} · ${types[cell.key]}${hasRegion?' · region':''}" class="planet-hex${selected===cell.key?' is-selected':''}"><path d="${path}" fill="url(#pt-${types[cell.key]})"/>${h.city?'<use href="#pt-city"/>':''}${stripAt(cell.key).present?(h.city?'<g transform="translate(13 -7) scale(.65)">'+stripMarker+'</g>':stripMarker):''}${hasRegion?'<path class="planet-region-outline" d="M0-24L20-12V12L0 24L-20 12V-12Z"/>':''}</g>`;}).join('')}<g data-surface-move-lines aria-hidden="true" pointer-events="none"></g><g class="planet-npc-markers" pointer-events="none">${cells.filter(cell=>chart.hexes?.[cell.key]?.npcMarkers?.length).map(cell=>{const p=point(cell.key,!!region);return `<g transform="translate(${p.x} ${p.y})">${markerArt(chart.hexes[cell.key])}</g>`;}).join('')}</g>${Object.entries(c.data.characterWorldLocations||{}).filter(([id,p])=>!c.data.walkers?.some(w=>w.id===id)&&p?.environment==='surface'&&T().validHex(regionId?p.regionHex:p.hex,!!region,planet.size)&&p.planetId===planet.id&&(!regionId||p.regionId===regionId)).map(([id,p])=>{const at=point(regionId?p.regionHex:p.hex,!!region),pc=c.state.characters?.find(r=>r.id===id),npc=c.state.npcRoster?.find(n=>n.id===id),name=pc?.character?.identity?.characterName||npc?.characterName||'Character',icon=pc?window.SATokenArt.character(pc):{race:npc?.iconRace,variant:npc?.iconVariant};return `<g transform="translate(${at.x} ${at.y})"><g transform="translate(-12 -12) scale(.75)">${characterMarker(icon,id,name,c.esc)}</g><title>${c.esc(name)}</title></g>`;}).join('')}<g class="planet-labels" pointer-events="none">${cells.map(cell=>{const h=chart.hexes?.[cell.key],p=point(cell.key,!!region);if(!h?.label)return '';const words=h.label.split(/\s+/),lines=[''];for(const word of words){const i=lines.length-1;if(lines[i]&&(lines[i]+' '+word).length>12)lines.push(word);else lines[i]+=(lines[i]?' ':'')+word;}return `<text class="planet-label" x="${p.x}" y="${p.y+(h.city||stripAt(cell.key).present?21:4)}" text-anchor="middle">${lines.map((line,i)=>`<tspan x="${p.x}" dy="${i?11:0}">${c.esc(line)}</tspan>`).join('')}</text>`;}).join('')}</g>${c.ships.filter(v=>{const p=c.data.localPositions?.[v.id];return p?.phase==='surface'&&p.mapId===map.id&&p.starId===star.id&&p.planetId===planet.id&&(!regionId||(p.regionId||'')===regionId)&&(p.surfaceHex!==undefined||landing?.to.shipId===v.id);}).map(v=>{const loc=c.data.localPositions[v.id],p=point(landing?.to.shipId===v.id?landing.to.hex:regionId?loc.regionHex:loc.surfaceHex,!!region);return `<g data-surface-ship="${c.esc(v.id)}" data-center-x="${p.x}" data-center-y="${p.y}" class="planet-parked-ship" transform="translate(${p.x} ${p.y})">${window.SATokenArt.hoverMarkup(v,48)}<path data-rear-flame d="M-7 15Q-10 35 0 54Q10 35 7 15Z" fill="#84ddff" opacity="0"/><image href="${c.esc(window.SATokenArt.shipImage(v))}" x="-24" y="-24" width="48" height="48"/><title>${c.esc(v.title)}</title></g>`;}).join('')}<g data-surface-walkers pointer-events="none"></g></svg>`;
  const svg=canvas.querySelector('svg');
  // Location names must remain readable when a parked ship occupies that hex.
  // Keep the non-interactive text above the artwork without moving any markers.
  svg.append(svg.querySelector('[data-surface-walkers]'),svg.querySelector('.planet-labels'));
  const C=window.SAPlanetCamera;let viewport=C.limits(!!region,canvas.clientWidth,canvas.clientHeight,planet.size);
  const width=viewport.baseWidth,height=width/viewport.aspect,center=partyHere&&T().validHex(regionId?party.regionHex:party.hex,!!region,planet.size)?point(regionId?party.regionHex:party.hex,!!region):{x:width/2,y:height/2};
  const defaultBox={x:center.x-width/2,y:Math.max(0,center.y-height/2),w:width,h:height};let camera=cameras.get(key)||{...defaultBox},drag=null;
  const apply=()=>{
   camera=C.constrain(camera,!!region,viewport);
   svg.dataset.overview=String(camera.overview);svg.setAttribute('viewBox',`${camera.x} ${camera.y} ${camera.w} ${camera.h}`);cameras.set(key,{...camera});
  };apply();
  const queueView=()=>{if(!viewFrame)viewFrame=requestAnimationFrame(()=>{viewFrame=0;if(svg.isConnected)apply();});};
  const zoom=f=>{camera=C.zoom(camera,f,!!region,viewport);queueView();};
  const ct=c.host.querySelector('.planet-chart-tools');ct.append(c.button('+',()=>zoom(.75),{label:'Zoom in surface map'}),c.button('−',()=>zoom(4/3),{label:'Zoom out surface map'}),c.button('Fit Map',()=>{camera=region?{...defaultBox}:{...defaultBox,w:viewport.maxWidth,overview:true};apply();}),c.button(c.expanded?'Return to Campaign':'Enlarge Map',c.toggleExpanded,{className:'campaign-map-size'+(c.expanded?' is-expanded':'')}));
  let movingMarker=null;let mode=view.placementShipId?'ship':modes.get(key)||'pan',brush=brushes.get(key)||'temperate',stroke=new Map();
  const placeShip=async hex=>{
   if(!gm||!view.placementShipId)return;
   await send('systemPosition',{shipId:view.placementShipId,placementOnly:true,phase:'surface',surfaceHex:regionId||hex,regionId,regionHex:regionId?hex:''});
   set({...view,placementShipId:''});c.status('Ship placed. The party and crew locations are unchanged.');
  };
  if(gm&&view.placementShipId)tools.append(c.button('Cancel Ship Placement',()=>set({...view,placementShipId:''})));
  const hit=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()),row=Math.round((p.y-30)/42),col=Math.round((p.x-26)/48.5-(row%2)/2);return T().hexAt(col,row,!!region,planet.size);};
  const preview=(hex,type)=>{svg.querySelectorAll('[data-hex="'+hex+'"] > path:first-child').forEach(n=>n.setAttribute('fill','url(#pt-'+type+')'));};
  const paint=hex=>{if(hex===null)return;const strip=brush==='landing-strip'||brush==='erase-landing-strip';if(!stroke.has(hex))stroke.set(hex,strip?stripAt(hex):brush==='city'||brush==='erase-city'?!!chart.hexes?.[hex]?.city:chart.hexes?.[hex]?.terrain||'');if(strip){const g=svg.querySelector('[data-hex="'+hex+'"]');g.querySelector('[data-landing-strip]')?.remove();if(brush==='landing-strip')g.insertAdjacentHTML('beforeend',stripMarker);}else if(brush==='city'||brush==='erase-city'){const g=svg.querySelector('[data-hex="'+hex+'"]');g.querySelector('[href="#pt-city"]')?.remove();if(brush==='city')g.insertAdjacentHTML('beforeend','<use href="#pt-city"/>');}else preview(hex,brush);};
  let undoButton,fillButton;
  // A successful send already renders the returned campaign; update only the new Undo control.
  const refreshUndo=()=>{if(active?.args.planetId!==planet.id||active?.args.regionId!==regionId)return;const button=c.host.querySelector('[data-planet-undo]');if(button)button.disabled=!undos.has(key);};
  if(gm){
   const editor=document.createElement('div');editor.className='planet-edit-tools';editor.innerHTML='<div class="planet-terrain-palette" aria-label="Terrain palette"></div>';
   ct.after(editor);const modeButtons=[];
   const changeMode=value=>{mode=value;if(mode!=='ship')modes.set(key,mode);editor.dataset.mode=mode;canvas.dataset.mode=mode;if(fillButton)fillButton.hidden=!T().types.includes(brush);drag=null;stroke.clear();for(const b of modeButtons)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));inspect();requestAnimationFrame(()=>{if(!svg.isConnected)return;fitAspect();});};
   for(const [value,label]of [['pan','Pan Map'],['move','Move Markers'],['edit','Edit Locations'],['npc','Place Characters'],['paint','Paint Terrain']]){const b=c.button(label,()=>changeMode(value));b.dataset.mode=value;b.className='planet-mode-button';modeButtons.push(b);ct.insertBefore(b,ct.lastElementChild);}changeMode(mode);
   for(const type of [...T().types,'city','erase-city','landing-strip','erase-landing-strip']){const button=c.button(type==='erase-city'?'Erase City':type==='landing-strip'?'Landing Strip':type==='erase-landing-strip'?'Erase Landing Strip':type,()=>{brush=type;brushes.set(key,type);changeMode('paint');editor.querySelectorAll('[data-terrain]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.terrain===type)));});button.dataset.terrain=type;button.setAttribute('aria-pressed',String(type===brush));button.style.setProperty('--terrain-preview','url("'+T().texture(type)+'")');editor.querySelector('.planet-terrain-palette').append(button);}
   undoButton=c.button('Undo Stroke',async()=>{const edits=undos.get(key);if(!edits)return;undoButton.disabled=true;try{await send('planetPaint',{edits});undos.delete(key);refreshUndo();}catch(e){c.status(e.message,true);undoButton.disabled=false;}});undoButton.dataset.planetUndo='';undoButton.disabled=!undos.has(key);editor.append(undoButton);
   fillButton=c.button('Apply to all',()=>c.confirmation('Apply terrain to all hexes?',`Are you sure you want all Hexes to be ${brush[0].toUpperCase()+brush.slice(1)}?`,'Confirm',async()=>{
    const edits=T().cells(!!region,planet.size).map(({key:hex})=>({hex,terrain:brush,expected:chart.hexes?.[hex]?.terrain||''}));
    await send('planetPaint',{edits});undos.set(key,edits.map(e=>({hex:e.hex,terrain:e.expected,expected:brush})));refreshUndo();
   }));fillButton.className='planet-fill-all';fillButton.hidden=!T().types.includes(brush);editor.append(fillButton);
  }
  svg.onpointerdown=e=>{if(e.button!==0)return;const pin=(partyHere&&!party.awaitingLanding&&hit(e)===String(region?party.regionHex:party.hex));drag={id:e.pointerId,x:e.clientX,y:e.clientY,camera:{...camera},hex:hit(e),moved:false,lastX:e.clientX,lastY:e.clientY,pin:gm&&mode==='move'&&pin};stroke=new Map();if(gm&&mode==='paint')paint(drag.hex);svg.setPointerCapture(e.pointerId);};
  svg.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>5)drag.moved=true;if(gm&&mode==='paint'){const count=Math.min(300,Math.max(1,Math.ceil(Math.hypot(e.clientX-drag.lastX,e.clientY-drag.lastY)/6)));for(let i=1;i<=count;i++)paint(hit({clientX:drag.lastX+(e.clientX-drag.lastX)*i/count,clientY:drag.lastY+(e.clientY-drag.lastY)*i/count}));drag.lastX=e.clientX;drag.lastY=e.clientY;return;}if(drag.pin)return;if(drag.moved&&mode==='pan'){const scale=Math.max(camera.w/svg.clientWidth,camera.h/svg.clientHeight);camera={...drag.camera,x:drag.camera.x-dx*scale,y:drag.camera.y-dy*scale};queueView();}};
  svg.onpointerup=async e=>{if(!drag)return;const d=drag;drag=null;svg.releasePointerCapture(e.pointerId);try{if(gm&&mode==='paint'&&stroke.size){const strip=brush==='landing-strip'||brush==='erase-landing-strip',city=brush==='city'||brush==='erase-city',edits=[...stroke].map(([hex,previous])=>strip?{hex,landingStrip:brush==='landing-strip',expectedLandingStrip:previous.present,...(previous.regionHex?{landingRegionHex:previous.regionHex}:{})}:city?{hex,city:brush==='city',expectedCity:previous}:{hex,terrain:brush,expected:previous}),undo=[...stroke].map(([hex,previous])=>strip?{hex,landingStrip:previous.present,expectedLandingStrip:brush==='landing-strip',...(previous.regionHex?{landingRegionHex:previous.regionHex}:{})}:city?{hex,city:previous,expectedCity:brush==='city'}:{hex,terrain:previous,expected:brush});await send('planetPaint',{edits});undos.set(key,undo);refreshUndo();}else if(d.pin&&d.moved){const hex=hit(e);if(hex!==null)await send('planetMoveParty',{hex});else c.draw();}else if(!d.moved&&d.hex!==null){selected=d.hex;if(gm&&mode==='ship'){await placeShip(selected);return;}if(gm&&mode==='npc'){if(movingMarker){await send('planetNpcMarker',{operation:'move',hex:movingMarker.hex,toHex:selected,markerId:movingMarker.id});movingMarker=null;c.draw();}else chooseMarker(selected);}inspect();}}catch(error){c.draw();c.status(error.message,true);}};
  svg.onpointercancel=()=>{drag=null;c.draw();};
  svg.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY>0?1.12:1/1.12);},{passive:false});
  svg.onkeydown=async e=>{const h=e.target.closest('[data-hex]');if(h&&['Enter',' '].includes(e.key)){e.preventDefault();selected=h.dataset.hex;try{if(gm&&mode==='ship'){await placeShip(selected);return;}if(gm&&mode==='npc'){if(movingMarker){await send('planetNpcMarker',{operation:'move',hex:movingMarker.hex,toHex:selected,markerId:movingMarker.id});movingMarker=null;c.draw();}else chooseMarker(selected);}inspect();}catch(error){c.status(error.message,true);}}};
  function markerArt(h){const rows=h.npcMarkers||[];return rows.slice(0,6).map((m,i)=>{const scale=rows.length<=2?.6:.4,x=rows.length===1?-10:rows.length===2?i*22-21:(i%3-1)*14-6,y=i<3?-26:9;return `<g transform="translate(${x} ${y}) scale(${scale})" pointer-events="none"><title>${c.esc(m.name)}</title>${window.SATokenArt.marker(m.iconRace,m.iconVariant,'map-marker-'+m.id)}</g>`;}).join('')+(rows.length>6?`<text x="15" y="3" font-size="8" fill="white" stroke="#07121d" stroke-width="2" paint-order="stroke">+${rows.length-6}</text>`:'');}
  function chooseMarker(hex,marker){window.SANpcIconPicker.open(marker||{},choice=>c.modal(marker?'Edit Character Marker':'Place Character',`<label class="galaxy-field">Name<input name="name" maxlength="80" value="${c.esc(marker?.name||choice.name)}" required></label>`,async f=>{await send('planetNpcMarker',{operation:marker?'edit':'add',hex,markerId:marker?.id,...choice,name:f.get('name')});c.draw();},marker?'Save Marker':'Place Marker'));}
  function markerList(hex){const dialog=c.modal('Characters Here','<div class="planet-marker-list"></div>',async()=>{},'Done'),host=dialog.querySelector('.planet-marker-list');for(const marker of chart.hexes[hex]?.npcMarkers||[]){const row=document.createElement('article');row.innerHTML=window.SATokenArt.figure(marker.iconRace,marker.iconVariant)+'<strong>'+c.esc(marker.name)+'</strong>';if(gm){row.append(c.button('Edit',()=>{dialog.close();chooseMarker(hex,marker);}),c.button('Move',()=>{dialog.close();movingMarker={hex,id:marker.id};c.host.querySelector('button[data-mode=npc]').click();c.status('Select the destination hex for '+marker.name+'.');}),c.button('Remove',async()=>{await send('planetNpcMarker',{operation:'remove',hex,markerId:marker.id});dialog.close();c.draw();}));}host.append(row);}}
  function inspect(){
   if(!c.pickerShipId)window.SACampaignNavigationUI.decorateNavigation(c,tools,region?'region':'surface',gm&&!region&&world.regions?.[selected]?selected:undefined);
   for(const g of svg.querySelectorAll('[data-hex]'))g.classList.toggle('is-selected',g.dataset.hex===selected);
   const h=chart.hexes?.[selected]||{},valid=selected!=='';details.innerHTML='<div class="planet-location-copy"></div><div class="planet-location-actions"></div>';const copy=details.firstElementChild,actions=details.lastElementChild;copy.innerHTML=valid?`<span class="planet-eyebrow">HEX ${Number(selected)+1} · ${types[selected]}</span> <strong>${c.esc(h.label||'Uncharted terrain')}</strong>`:'<span>Select a hex to inspect its location or terrain.</span>';
   if(valid){const occupants=document.createElement('p');copy.append(occupants);active.occupants=occupants;showOccupants(active);}
   if(valid&&stripAt(selected).present)copy.insertAdjacentHTML('beforeend','<p>Landing Strip</p>');
   const walker=c.data.walkers?.find(w=>w.id===c.state.ownCharacterId);
   if(valid&&!c.pickerShipId&&!gm&&partyHere&&walker&&(party.regionId||'')===regionId&&!party.awaitingLanding&&(walker.trip||selected!==String(region?walker.regionHex:walker.hex))){
    actions.append(c.button('Travel Here',async()=>{await send('planetTravelRequest',{hex:selected});c.status('Course set.');},{disabled:c.state.combatActive?'Finish combat before traveling.':''}));
   }
   if(valid&&!gm&&!c.state.combatActive){
    for(const id of c.data.hoverPilotShipIds||[]){
     if(c.pickerShipId&&id!==c.pickerShipId)continue;
     const p=c.data.localPositions?.[id];
     if(p?.planetId!==planet.id||p.starId!==star.id||p.mapId!==map.id||(regionId&&regionId!==p.regionId)||selected===String(regionId?p.regionHex:p.surfaceHex))continue;
     const vessel=c.ships.find(v=>v.id===id),label='Hover Here',destination=selected;
     actions.append(c.button(label,()=>c.confirmation('Move '+vessel.title+' on the surface?','Hover to hex '+(Number(destination)+1)+' with the occupants aboard.',label,()=>send('hoverSurface',{shipId:id,hex:destination})),{disabled:c.data.surfaceHovers?.[id]?'Surface travel in progress.':''}));
    }
   }
   if(c.pickerShipId)return;
   if(valid){const more=c.button('Read Location Details',()=>{const d=c.modal(h.label||'Location Details','<div class="planet-read-details"><p>'+c.esc(h.description||'No public description.')+'</p>'+(stripAt(selected).present?'<p>Landing Strip</p>':'')+(gm&&h.gmNotes?'<h3>GM Only</h3><p>'+c.esc(h.gmNotes)+'</p>':'')+'</div>',async()=>{},'Done');});actions.prepend(more);}
   if(party?.awaitingLanding&&here){details.insertAdjacentHTML('afterbegin',`<p class="planet-landing-prompt">${c.data.partyJourney?.kind==='landing'?'Landing at the selected destination…':gm||party.landingOwnerId===c.state.ownCharacterId?'Select a hex, then confirm the landing site.':'Waiting for the player who began descent to choose a landing site.'}</p>`);if(valid&&(gm||party.landingOwnerId===c.state.ownCharacterId))actions.append(c.button('Land Here',()=>send('planetLand',{hex:selected}),{className:'galaxy-primary',disabled:c.data.partyJourney?'Landing in progress.':''}));}
   if(!valid)return;
   if(h.npcMarkers?.length)actions.append(c.button('Characters Here ('+h.npcMarkers.length+')',()=>markerList(selected)));
   if(movingMarker)actions.append(c.button('Cancel Marker Move',()=>{movingMarker=null;inspect();}));
   const parked=c.ships.filter(v=>{const p=c.data.localPositions?.[v.id];return !c.data.surfaceHovers?.[v.id]&&p?.planetId===planet.id&&p.phase==='surface'&&(p.regionId||'')===regionId&&String(regionId?p.regionHex:p.surfaceHex)===selected;});if(parked.length)details.insertAdjacentHTML('beforeend','<p><strong>'+parked.map(v=>c.esc(v.title)).join(', ')+'</strong> is parked here. '+(gm?'Move the party here to board at the airlock.':'Walk here to board at the airlock when you arrive.')+'</p>');
   if(!region&&world.regions?.[selected]){if(gm||here&&party.regionId===selected)actions.append(c.button((gm?'Enlarge Region · ':'View Region · ')+world.regions[selected].name,()=>set({...view,regionId:selected})));else details.insertAdjacentHTML('beforeend','<p class="galaxy-muted">A regional map is available when the GM brings the party here.</p>');}
   if(gm){for(const [kind,label]of [['npc','Load Ally NPCs'],['encounter','Load Encounter'],['story','Load Story Console']])if(h.attachments?.[kind])actions.append(c.button(label,()=>window.SAGmLocationFiles.load(kind,h.attachments[kind])));if(mode==='edit')actions.append(c.button('Edit Location Details',()=>editHex(c,{...args,hex:selected},h,send,world)));if(mode==='move')actions.append(c.button('Move Party Here',()=>send('planetMoveParty',{hex:selected})),c.button('Start Campaign Here',()=>c.confirmation('Start the campaign here?','This becomes the adventure’s starting location and moves the party here now. Players remain in this map until departure or GM relocation.','Start Here',()=>send('planetStart',{hex:selected}))));
    if(mode==='edit'&&!region&&!world.regions?.[selected])actions.append(c.button('Create Region',()=>editRegion(c,null,h.label||planet.name+' Region',T().surfaceMetres(world,selected),selected,send,()=>set({...view,regionId:selected}))));
   }
  }
  if(c.pickerShipId)ct.querySelector('.campaign-map-size')?.remove();
  inspect();if(!c.pickerShipId)window.SACampaignNavigationUI.compactLayout(c,{tools,management,camera:ct,actions:details});
  const fitAspect=()=>{if(!svg.isConnected)return;const wasOverview=camera.overview;viewport=C.limits(!!region,canvas.clientWidth,canvas.clientHeight,planet.size);defaultBox.h=defaultBox.w/viewport.aspect;
   if(!region&&partyHere&&c.data.walkers?.length&&!framedSurfaces.has(key)&&canvas.clientWidth>100&&canvas.clientHeight>80){
    // Frame the landing site once. Later draws retain the player's pan, zoom and Fit.
    const parked=c.data.localPositions?.[party.shipId];
    const nearby=T().validHex(party.hex,false,planet.size)&&T().validHex(parked?.surfaceHex,false,planet.size)&&parked?.phase==='surface'&&parked.planetId===planet.id&&T().route(party.hex,parked.surfaceHex,false,planet.size).distance<=5;
    const here=nearby?point(parked.surfaceHex,false):center;
    const w=Math.min(700,viewport.maxWidth);
    camera={x:here.x-w/2,y:here.y-w/viewport.aspect/2,w};framedSurfaces.add(key);
   }else if(wasOverview)camera.w=viewport.maxWidth;apply();};resize=new ResizeObserver(fitAspect);resize.observe(canvas);requestAnimationFrame(fitAspect);active.focusLocation=location=>{const index=region?location.regionHex:location.hex;if(index===undefined)return;const p=point(index,!!region),w=Math.min(viewport.maxWidth,region?600:900);camera={x:p.x-w/2,y:p.y-w/viewport.aspect/2,w};selected=String(index);inspect();apply();};active.svg=svg;active.canvas=canvas;active.moveLineLayer=svg.querySelector('[data-surface-move-lines]');animate();

  return true;
 }

 function editPlanet(c,map,star,planet){
  const world=star.surfaces?.[planet.id]||{};
  const dialog=c.modal('Edit Planet',`<label class="galaxy-field">Name<input name="name" maxlength="80" value="${c.esc(planet.name)}" required></label><label class="galaxy-field">Size<select name="size">${[['large','Planet (Large) · 120 × 40'],['small','Planet (Small) · 60 × 20'],['moon','Moon · 30 × 10']].map(([v,label])=>`<option value="${v}" ${(planet.size||'large')===v?'selected':''}>${label}</option>`).join('')}</select></label><label class="galaxy-field">Public planet description<textarea name="description" maxlength="5000" rows="3">${c.esc(world.description||'')}</textarea></label>${distanceFields('Default surface hex distance',world.hexDistanceMetres,undefined,T().defaultSurfaceMetres)}<label class="galaxy-field">Appearance / default terrain<select name="terrain">${T().types.map(t=>`<option ${t===planet.variant?'selected':''}>${t}</option>`).join('')}</select></label><p>Resizing preserves cities and regions by trimming unused surrounding terrain first. Appearance changes leave painted hexes intact.</p>`,async f=>{
   const args={mapId:map.id,starId:star.id,planetId:planet.id,expectedSize:planet.size||'large',size:f.get('size'),terrain:f.get('terrain'),name:f.get('name'),description:f.get('description'),...distanceEdit(f,world.hexDistanceMetres)};
   try{await c.send('planetType',args);}catch(error){
    const warning='Some Cities and Regions may be lost when reducing the size of planets';if(error.message!==warning)throw error;
    await new Promise((resolve,reject)=>{let accepted=false;const confirm=c.confirmation('Reduce planet size?',warning,'Confirm',async()=>{await c.send('planetType',{...args,confirmResize:true});accepted=true;resolve();});confirm.addEventListener('close',()=>{if(!accepted)reject(Error('Resize cancelled.'));},{once:true});});
   }
   c.draw();
  });
  bindDistance(dialog);
  window.SAContentUI?.mount(dialog.querySelector('form')||dialog,{scope:'planet',mapId:map.id,starId:star.id,planetId:planet.id});
  const size=dialog.querySelector('[name=size]'),appearance=dialog.querySelector('[name=terrain]');size.onchange=()=>{if(size.value==='moon')appearance.value='moon';};
  return dialog;
 }
 function distanceFields(label,metres,parentMetres,fallback){
  const disabled=parentMetres===null?' disabled':'';
  const limit=parentMetres>0?'Maximum '+parentMetres/2+' m (half the parent hex).':disabled?'Set the parent surface hex distance first.':'';
  return '<label class="galaxy-field">'+label+' (optional)<input name="hexDistance" type="number" min="0" step="any" data-default-metres="'+fallback+'" placeholder="'+fallback+'" value="'+(Number.isFinite(metres)?metres:'')+'"'+disabled+'></label><label class="galaxy-field">Distance unit<select name="distanceUnit"'+disabled+'><option value="m">Metres</option><option value="km">Kilometres</option></select></label>'+(limit?'<small>'+limit+'</small>':'');
 }
 function shiftDistance(value,power){
  const [digits,exp]=String(value).toLowerCase().split('e');
  return Number(digits+'e'+(Number(exp||0)+power));
 }
 function bindDistance(dialog,parentMetres){
  const input=dialog.querySelector('[name=hexDistance]'),units=dialog.querySelector('[name=distanceUnit]');
  if(!input)return;
  let unit='m';
  function limits(){
   input.placeholder=String(shiftDistance(input.dataset.defaultMetres,unit==='km'?-3:0));
   if(parentMetres>0)input.max=String(shiftDistance(parentMetres/2,unit==='km'?-3:0));
   input.setCustomValidity(input.value!==''&&input.valueAsNumber<=0?'Enter a positive distance.':'');
  }
  units.onchange=()=>{
   if(units.value===unit)return;
   if(input.value!=='')input.value=String(shiftDistance(input.valueAsNumber,units.value==='km'?-3:3));
   unit=units.value;limits();
  };
  input.oninput=limits;limits();
 }
 function distanceEdit(form,previous){
  if(!form.has('hexDistance'))return {};
  const raw=form.get('hexDistance'),metres=raw===''?null:shiftDistance(raw,form.get('distanceUnit')==='km'?3:0);
  if(metres!==null&&(!Number.isFinite(metres)||metres<=0))throw Error('Enter a positive, finite hex distance.');
  return metres===(previous??null)?{}:{hexDistanceMetres:metres};
 }
 function editRegion(c,region,name,limit,key,send,created){
  const d=c.modal(region?'Edit Region':'Create a regional map','<label class="galaxy-field">Region name<input name="name" maxlength="80" value="'+c.esc(name)+'" required></label>'+distanceFields('Region hex distance',region?.hexDistanceMetres,limit,limit/100),async form=>{
   await send('planetRegion',{regionId:'',hex:key,name:form.get('name'),...distanceEdit(form,region?.hexDistanceMetres)});
   created?.();
  },region?'Save':'Create Region');
  bindDistance(d,limit);
 }
 function editHex(c,args,h,send,world){
  let shopFile=null;const attachments=structuredClone(h.attachments||{});
  const d=c.modal('Edit hex '+(Number(args.hex)+1),`${args.regionId?'':distanceFields('Surface hex distance',h.hexDistanceMetres,undefined,world.hexDistanceMetres??T().defaultSurfaceMetres)}<label class="galaxy-field">Terrain<select name="terrain"><option value="">Planet default</option>${T().types.map(t=>`<option ${h.terrain===t?'selected':''}>${t}</option>`).join('')}</select></label><label class="galaxy-field">Label<input name="label" maxlength="80" value="${c.esc(h.label||'')}"></label><label class="galaxy-field">Public description<textarea name="description" maxlength="5000" rows="4">${c.esc(h.description||'')}</textarea></label><label class="galaxy-field">GM-only information<textarea name="gmNotes" maxlength="5000" rows="4">${c.esc(h.gmNotes||'')}</textarea></label><label class="galaxy-field">Arrival shop<select name="shopId"><option value="">${h.shop?'Keep '+c.esc(h.shop.name):'No shop'}</option>${(c.state.shops?.list||[]).map(s=>`<option value="${c.esc(s.id)}">${c.esc(s.name)}</option>`).join('')}</select></label><label class="galaxy-field">Or attach a saved Shop file<input type="file" name="shopFile" accept=".sa2shop,.json"></label>${h.shop?'<label><input type="checkbox" name="removeShop"> Remove attached shop</label>':''}${[['npc','NPC roster','.sa2roster,.json'],['encounter','Surface encounter','.sa2arena,.json'],['story','Story Console','.sa2story,.json']].map(([kind,label,accept])=>`<label class="galaxy-field">${label} file<input type="file" name="${kind}File" accept="${accept}"></label>${attachments[kind]?`<label><input type="checkbox" name="remove-${kind}"> Remove ${label} attachment</label>`:''}`).join('')}<p>NPC, encounter and script attachments load only when the GM presses their Load button.</p><p>Shop files are embedded in the campaign. Arrival asks the GM before opening the shop.</p>`,async f=>{
   const file=d.querySelector('[name=shopFile]').files[0];if(file){if(file.size>250000)throw Error('Choose a Shop file smaller than 250 KB.');shopFile=JSON.parse(await file.text());}
   for(const kind of ['npc','encounter','story']){if(f.has('remove-'+kind))delete attachments[kind];const file=d.querySelector('[name='+kind+'File]').files[0];if(file){if(file.size>2000000)throw Error('Attachments must be smaller than 2 MB.');attachments[kind]=JSON.parse(await file.text());}}
   await send('planetHex',{hex:args.hex,...distanceEdit(f,h.hexDistanceMetres),attachments,terrain:f.get('terrain'),label:f.get('label'),description:f.get('description'),gmNotes:f.get('gmNotes'),shopId:f.get('shopId'),shopFile,removeShop:f.has('removeShop')});
  });
  bindDistance(d);
  window.SAContentUI?.mount(d.querySelector('form')||d,{...args,scope:'hex'});
  if(!args.regionId)d.append(c.button('Load Region Here',()=>window.SAContentUI.chooseLoad('region',args)));
 }
 function prompt(c){const a=c.data.shopArrival,p=c.data.party;if(c.state.role!=='gm'||!a||!p||lastPrompt===a.id)return;lastPrompt=a.id;let handled=false;const send=open=>c.send('planetShop',{mapId:p.mapId,starId:p.starId,planetId:p.planetId,arrivalId:a.id,open});const d=c.modal('Shop at '+a.label,'<p>The party has arrived at <strong>'+c.esc(a.shop.name)+'</strong>. Open this shop for the players?</p>',async()=>{await send(true);handled=true;},'Open Shop');d.addEventListener('close',()=>{if(!handled)send(false).catch(e=>c.status(e.message,true));});}
 function viewWalkers(a){
  const {args}=a;
  return (a.c.data.walkers||[]).filter(w=>w.mapId===args.mapId&&w.starId===args.starId&&w.planetId===args.planetId&&(!args.regionId||w.regionId===args.regionId)&&T().validHex(args.regionId?w.regionHex:w.hex,!!args.regionId,a.planet.size));
 }
 function showOccupants(a){
  if(!a.occupants)return;
  const names=viewWalkers(a).filter(w=>String(a.args.regionId?w.regionHex:w.hex)===selected).map(w=>w.name);
  a.occupants.hidden=!names.length;
  a.occupants.textContent=names.join(', ');
 }
 function travelMotion(a,reduced){
  const rate=a.c.state.combatActive?0:(a.walkRate??a.c.state.universe?.rate??0);
  const elapsed=reduced?0:Math.min(a.skipRemaining??a.c.state.universe?.skipRemaining??Infinity,rate*Math.min(2,Math.max(0,performance.now()-a.walkStamp)/1000));
  return {rate,elapsed};
 }
 function arrivalText(remaining){
  let seconds=Math.ceil(remaining);
  if(!Number.isFinite(seconds)||seconds<=0)return '';
  const parts=[];
  for(const [unit,length] of [['day',86400],['hour',3600],['minute',60],['second',1]]){
   const value=Math.floor(seconds/length);
   if(value)parts.push(value+' '+unit+(value===1?'':'s'));
   seconds%=length;
  }
  return 'Arrival in '+parts.join(' ');
 }
 function characterMarker(icon,id,name,esc){
  return window.SATokenArt.marker(icon?.race,icon?.variant,'walk-'+id) ||
   '<text x="16" y="23" text-anchor="middle" fill="white" stroke="black" stroke-width="2" paint-order="stroke">'+esc((name||'?').slice(0,1))+'</text>';
 }
 // Planet routes can cross the horizontal seam. Draw up to its near edge and
 // resume at the far edge, instead of connecting those two points on screen.
 function remainingWalkPath(route,fraction,pos,regional,size,dx,dy){
  if(fraction>=1)return '';
  const end=T().routePoint(route,1,regional,size);
  const start='M'+(pos.x+dx)+' '+(pos.y+dy),finish='L'+end.x+' '+end.y;
  if(regional)return start+finish;
  const span=48.5*T().dimensions(false,size).width;
  const run=48.5*(route.to.q-route.from.q+(route.to.r-route.from.r)/2);
  const wrap=Math.round((pos.x+(1-fraction)*run-end.x)/span)*span;
  if(!wrap)return start+finish;
  let near=fraction,far=1;
  for(let i=0;i<16;i++){
   const mid=(near+far)/2,p=T().routePoint(route,mid,false,size);
   if(Math.abs(pos.x+(mid-fraction)*run-p.x)>span/2)far=mid;else near=mid;
  }
  const edge=T().routePoint(route,near,false,size);
  return start+'L'+edge.x+' '+edge.y+'M'+(edge.x-wrap)+' '+edge.y+finish;
 }
 function drawWalkers(a,reduced,motion){
  const {c,svg,args,planet}=a,regional=!!args.regionId;
  const rows=viewWalkers(a);
  if(a.arrivalLabel){
   const trip=rows.find(w=>w.id===c.state.ownCharacterId)?.trip;
   const occupied=Object.entries(c.data.surfaceHovers||{}).find(([id,row])=>row.viewerAboard&&row.trip&&a.svg.querySelector('[data-surface-ship="'+CSS.escape(id)+'"]'));
   const text=trip?arrivalText(trip.remaining-motion.elapsed):occupied?arrivalText(hoverRemaining(a,occupied[0],occupied[1].trip,reduced)):'';
   if(a.arrivalLabel.textContent!==text)a.arrivalLabel.textContent=text;
   a.arrivalLabel.hidden=!text;
  }
  const layer=svg.querySelector('[data-surface-walkers]');
  const signature=JSON.stringify(rows.map(w=>[w.id,w.name,w.icon,!!w.trip,w.regionId||'']));
  if(signature!==a.walkerSignature){
   layer.innerHTML=rows.map(w=>{
    const figure=w.trip&&window.SATokenArt.figure(w.icon?.race,w.icon?.variant);
    const art=figure?'<g data-walk-facing><svg width="32" height="32" viewBox="0 0 32 32">'+figure+'</svg></g>':characterMarker(w.icon,w.id,w.name,c.esc);
    return '<g data-surface-walker="'+c.esc(w.id)+'"><title>'+c.esc(w.name)+'</title><g data-walker-art>'+art+'</g></g>';
   }).join('');
   if(a.moveLineLayer){
    a.moveLineLayer.innerHTML=rows.filter(w=>w.trip&&!!w.regionId===regional).map(w=>'<path data-walk-route="'+c.esc(w.id)+'"/>').join('');
    a.moveLines=new Map(Array.from(a.moveLineLayer.children,line=>[line.dataset.walkRoute,line]));
   }
   a.walkerSignature=signature;
  }
  const key=w=>String(regional?w.regionHex:w.hex),groups=new Map();
  for(const w of rows){if(!groups.has(key(w)))groups.set(key(w),[]);groups.get(key(w)).push(w.id);}
  const {rate,elapsed}=motion;
  let moving=false;
  for(const [i,w] of rows.entries()){
   const group=groups.get(key(w)),count=group.length,index=group.indexOf(w.id);
   const cols=Math.ceil(Math.sqrt(count)),nRows=Math.ceil(count/cols),size=Math.min(27,40/cols,42/nRows);
   const dx=(index%cols-(Math.min(cols,count-Math.floor(index/cols)*cols)-1)/2)*size;
   const dy=(Math.floor(index/cols)-(nRows-1)/2)*size;
   const j=w.trip,here=!!w.regionId===regional;
   const fraction=j&&here?T().walkFraction(j.route,1-Math.max(0,j.remaining-elapsed)/j.total):0;
   const pos=j&&here?T().routePoint(j.route,fraction,regional,planet.size):T().point(key(w),regional,planet.size);
   const line=a.moveLines?.get(w.id);
   if(line)line.setAttribute('d',remainingWalkPath(j.route,fraction,pos,regional,planet.size,dx,dy));
   const node=layer.children[i];node.dataset.occupiedHex=key(w);
   node.setAttribute('transform',`translate(${pos.x} ${pos.y})`);
   node.lastElementChild.setAttribute('transform',`translate(${dx-size/2} ${dy-size/2}) scale(${size/32})`);
   const facing=node.querySelector('[data-walk-facing]');
   if(facing&&j&&here){
    const dq=j.route.to.q-j.route.from.q,dr=j.route.to.r-j.route.from.r;
    const angle=Math.atan2(42*dr,48.5*(dq+dr/2))*180/Math.PI+(feetFirstWalkArt.has(w.icon?.race)?-90:90);
    facing.setAttribute('transform','rotate('+angle+' 16 16)');
    const now=performance.now(),identity=j.id||JSON.stringify(j.route);
    let stride=strides.get(w.id);
    if(!stride||stride.id!==identity){stride={id:identity,phase:0,stamp:now,running:false};strides.set(w.id,stride);}
    if(rate&&!reduced&&stride.running)stride.phase=(stride.phase+Math.min(now-stride.stamp,100))%840;
    stride.stamp=now;stride.running=!!rate&&!reduced;
    facing.dataset.stride=reduced?'0':String(Math.floor(stride.phase/210));
   }else strides.delete(w.id);
   if(j&&here&&rate&&!reduced)moving=true;
  }
  return moving;
 }
 // Each estimate is anchored to the packet that supplied its remaining time.
 // Map redraws and unrelated clock packets must not restart interpolation.
 function hoverRemaining(a,id,trip,reduced){
  const now=performance.now(),rate=travelMotion(a,reduced).rate;
  let sample=hoverSamples.get(id);
  if(!sample||sample.room!==a.c.state.code||sample.trip!==trip.id){
   sample={room:a.c.state.code,trip:trip.id,remaining:trip.remaining,stamp:now,last:trip.remaining,frame:now,rate};
   hoverSamples.set(id,sample);
  }
  if(trip.remaining<sample.remaining||sample.rate!==rate){
   sample.remaining=Math.min(sample.remaining,trip.remaining);
   sample.stamp=now;sample.rate=rate;
  }
  const elapsed=reduced?0:Math.min(a.skipRemaining??a.c.state.universe?.skipRemaining??Infinity,rate*Math.min(2,(now-sample.stamp)/1000));
  const target=Math.max(0,Math.min(sample.last,sample.remaining-elapsed));
  // Ease a small delivery-time correction over several frames. Explicit large
  // clock advances and reduced motion follow the new reading immediately.
  const dt=(now-sample.frame)/1000;
  sample.last=!reduced&&rate>0&&sample.last-target<2*rate?Math.max(target,sample.last-1.5*rate*dt):target;
  sample.frame=now;
  return sample.last;
 }
 function animate(){
  cancelAnimationFrame(motionFrame);const a=active;if(!a?.svg?.isConnected||document.hidden||window.SAExploreSession?.active?.()===false)return;
  const {c,svg,region}=a,data=c.data,elapsed=c.state.combatActive?0:Math.min(2,(performance.now()-a.stamp)/1000),j=data.partyJourney;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,motion=travelMotion(a,reduced);
  for(const id of hoverSamples.keys())if(!data.surfaceHovers?.[id])hoverSamples.delete(id);
  let moving=drawWalkers(a,reduced,motion);
  for(const [id,row] of Object.entries(data.surfaceHovers||{})){
   const token=svg.querySelector('[data-surface-ship="'+CSS.escape(id)+'"]'),trip=row.trip;
   if(!token)continue;
   const outside=region&&row.regionId!==undefined&&a.args.regionId!==row.regionId;
   token.style.display=outside?'none':'';
   if(outside||!trip||trip.regional!==!!region)continue;
   const remaining=hoverRemaining(a,id,trip,reduced);
   const p=T().routePoint(trip.route,1-remaining/trip.total,!!region,a.planet.size);
   const dr=trip.route.to.r-trip.route.from.r,dq=trip.route.to.q-trip.route.from.q;
   const bearing=Math.atan2(42*dr,48.5*(dq+dr/2))*180/Math.PI+90;
   token.dataset.occupiedHex=region?row.regionHex:row.surfaceHex;
   token.setAttribute('transform',`translate(${p.x} ${p.y}) rotate(${bearing})`);
   updateHover(token,true,1,trip.total-remaining,reduced);
   if(motion.rate&&!reduced)moving=true;
  }
  if(j&&j.to.planetId===a.planet.id&&(j.to.regionId||'')===(a.args.regionId||'')){
   const f=1-Math.max(0,j.remaining-elapsed)/j.total;
   if(j.kind!=='walk')flight(j.to.shipId,f,true);moving=true;
   const label=c.host.querySelector('[data-surface-countdown]');if(label)label.textContent=(j.kind==='landing'?'Landing':'Traveling')+' · '+Math.ceil(Math.max(0,j.remaining-elapsed))+'s';
  }
  for(const [id,trip]of Object.entries(data.localJourneys||{}))if(trip.kind==='ascend'&&data.localPositions[id]?.planetId===a.planet.id){const remaining=Math.max(0,trip.remaining-elapsed);if(trip.remaining<=16){c.draw();return;}flight(id,(20-remaining)/4,false,trip.flightStyle);moving=true;const label=c.host.querySelector('[data-surface-countdown]');if(label)label.textContent='Exiting atmosphere in '+Math.ceil(remaining)+'s';}
  function flight(id,f,landing,style){const token=svg.querySelector('[data-surface-ship="'+CSS.escape(id)+'"]');if(!token)return;const ship=c.ships.find(s=>s.id===id);style||=window.SAShipMap.capabilities(ship).some(x=>x.key==='aerofoil'&&x.available)?'aerofoil':'hover';const p=window.SAPlanetMotion.surface(reduced?1:f,landing,style);token.setAttribute('transform',`translate(${token.dataset.centerX} ${Number(token.dataset.centerY)+p.y}) scale(${p.scale})`);updateHover(token,style==='hover',p.thrust,f*(landing?j.total:4),reduced);const flame=token.querySelector('[data-rear-flame]');flame?.setAttribute('opacity',style==='aerofoil'?Math.min(1,p.thrust):0);flame?.setAttribute('transform',`scale(1 ${p.thrust})`);}
  if(moving&&c.host.getClientRects().length)motionFrame=requestAnimationFrame(animate);
 }
 function updateHover(token,enabled,thrust,seconds,reduced=false){
  const glow=token.querySelector('[data-hover-glow]');if(!glow)return;
  glow.setAttribute('opacity',enabled?window.SAPlanetMotion.hover(thrust,seconds,0,reduced).opacity:0);
  if(!enabled)return;
  for(const plume of glow.querySelectorAll('[data-hover-plume]')){
   const p=window.SAPlanetMotion.hover(thrust,seconds,Number(plume.dataset.hoverPlume),reduced);
   plume.setAttribute('transform',`rotate(${p.rotation}) scale(${p.scale})`);
   plume.querySelector('[data-hover-frame="a"]').setAttribute('opacity',1-p.mix);
   plume.querySelector('[data-hover-frame="b"]').setAttribute('opacity',p.mix);
  }
 }
 function refresh(next){if(active){active.c.state=next;active.c.data=next.starmaps;active.stamp=active.walkStamp=performance.now();active.skipRemaining=next.universe?.skipRemaining??Infinity;active.walkRate=next.combatActive?0:next.universe?.rate;animate();}}
 function walkUpdate(walkers,rate,skipRemaining,hovers){
  if(!active?.svg?.isConnected)return;
  if(hovers)active.c.data.surfaceHovers=hovers;
  active.c.data.walkers=walkers;active.skipRemaining=skipRemaining??Infinity;active.walkRate=rate;active.walkStamp=performance.now();showOccupants(active);animate();
 }
 function resumeWalkers(){for(const stride of strides.values())stride.running=false;animate();}
 window.addEventListener?.('sa-perspective-visibility',resumeWalkers);
 if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',resumeWalkers);
 function preview(c,world,planet){const values=T().terrain(world.seed||planet.id,planet.variant,world.hexes,false,false,planet.size),d=c.modal(planet.name+' — Surface Preview','<p>Read-only overview of known public locations.</p><div class="planet-mini-preview"></div>',async()=>{},'Close');const host=d.querySelector('.planet-mini-preview');host.innerHTML='<svg viewBox="0 0 '+T().geometry(false,planet.size).width+' '+T().geometry(false,planet.size).height+'" aria-label="Surface overview">'+values.map((t,i)=>{const p=point(i,false,planet.size);return '<path transform="translate('+p.x+' '+p.y+')" d="'+path+'" fill="'+T().colors[t]+'"/>';}).join('')+'</svg>';}
 window.SAPlanetSurfaces={displayedSite:host=>active?.c.host===host&&active.svg?.isConnected?active.args:null,focusLocation:location=>active?.focusLocation?.(location),render,icon,prompt,refresh,walkUpdate,retainPacket,preview,updateHover,editPlanet};
})();
