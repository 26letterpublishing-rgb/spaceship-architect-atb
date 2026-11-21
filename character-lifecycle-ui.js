(function(){
 const types=['Underworld Contact','Smuggler','Security Contact','Government Insider','Corporate Insider','Military Contact','Merchant','Dockworker','Bartender / Innkeeper','Journalist','Scientist / Researcher','Medical Contact','Explorer / Scout','Community Contact','Other'];
 function collectContacts(previous=[]){return new Promise(resolve=>{
  const dialog=document.createElement('dialog');dialog.className='informant-dialog';
  const heading=document.createElement('h2');heading.textContent='Create your five Informant contacts';
  const intro=document.createElement('p');intro.textContent='Give each contact a name and type. Your GM will receive a permanent inbox message to incorporate them into the Story Console.';
  const form=document.createElement('form');
  const rows=Array.from({length:5},(_,i)=>{const row=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent='Contact '+(i+1);const name=document.createElement('input');name.required=true;name.maxLength=100;name.placeholder='Contact name';name.setAttribute('aria-label','Contact '+(i+1)+' name');name.value=previous[i]?.name||'';const select=document.createElement('select');select.setAttribute('aria-label','Contact '+(i+1)+' type');for(const type of types)select.add(new Option(type,type));const other=document.createElement('input');other.maxLength=100;other.placeholder='Other contact type';other.setAttribute('aria-label','Contact '+(i+1)+' other type');select.value=types.includes(previous[i]?.type)?previous[i].type:previous[i]?.type?'Other':types[0];other.value=select.value==='Other'?previous[i]?.type||'':'';const change=()=>{other.hidden=select.value!=='Other';other.required=!other.hidden;};select.onchange=change;change();row.append(legend,name,select,other);form.append(row);return {name,select,other};});
  const status=document.createElement('p');status.setAttribute('role','status');const submit=document.createElement('button');submit.type='submit';submit.textContent='Save Contacts and Finish';form.append(status,submit);form.onsubmit=e=>{e.preventDefault();const result=rows.map(r=>({name:r.name.value.trim(),type:(r.select.value==='Other'?r.other.value:r.select.value).trim()}));if(result.some(x=>!x.name||!x.type)){status.textContent='Enter all five names and types.';return;}dialog.close();dialog.remove();resolve(result);};
  // This is a required creation choice. Closing suspends the form rather than completing it.
  dialog.addEventListener('cancel',e=>{e.preventDefault();for(let i=0;i<rows.length;i++)previous[i]={name:rows[i].name.value.trim(),type:rows[i].select.value==='Other'?rows[i].other.value.trim():rows[i].select.value};dialog.close();dialog.remove();resolve(null);});dialog.append(heading,intro,form);document.body.append(dialog);dialog.showModal();
 });}
 const seenCombat=new Set();
 function update(state){
  const announcement=state.combatAnnouncement;
  if(announcement&&!seenCombat.has(announcement.id)){seenCombat.add(announcement.id);if(Date.now()-announcement.at<15000){window.SAResultFeedback?.critical(announcement.id,'All hands on deck','combat-start');try{if(localStorage.getItem('sa-atb-alerts')!=='off'&&localStorage.getItem('sa-atb-gm-muted')!=='on'){window.SAAudioMix.clip('alarm-noise.mp4',.72);}}catch{}}}

  const host=document.querySelector('#settingsTab .settings-grid')||document.getElementById('playerSettingsPanel');if(!host)return;
  let section=document.getElementById('inMemoriam');if(!section){section=document.createElement('section');section.id='inMemoriam';section.className='settings-card';host.insertBefore(section,host.querySelector('.settings-card:has(#kickCharacter)')||host.querySelector('.danger-settings'));}
  const signature=JSON.stringify(state.memorials||[]);if(section.dataset.signature===signature)return;section.dataset.signature=signature;section.replaceChildren();const title=document.createElement('h2');title.textContent='In Memoriam';section.append(title);
  if(!state.memorials?.length){const p=document.createElement('p');p.textContent='No confirmed character deaths.';section.append(p);}
  for(const entry of state.memorials||[]){const card=document.createElement('article');card.className='memorial-card';const icon=document.createElement('span');icon.innerHTML=window.SATokenArt?.figure(entry.raceId,entry.presentation?.iconVariant)||'';const text=document.createElement('p');text.textContent=entry.name+' - '+entry.playerName+' | '+entry.race+' | '+entry.className+' | Session '+entry.session+' | Campaign day '+(Math.floor(entry.elapsedMinutes/1440)+1);card.append(icon,text);section.append(card);}
 }
 let deathBanner=null,deathTimer=null,deathSnapshot=null,deathKey='';
 const deathSeen=new Set();
 function clearDeathDisplay(){clearTimeout(deathTimer);deathTimer=null;deathBanner?.remove();deathBanner=null;}
 function zeroHp(snapshot){
  deathSnapshot=snapshot;
  const key=snapshot?.eligible&&snapshot.code&&snapshot.id?'sa-zero-hp:'+snapshot.code+':'+snapshot.id:'';
  if(key!==deathKey){clearDeathDisplay();deathKey=key;}
  if(!key||!Number.isFinite(snapshot.hp)){clearDeathDisplay();return;}
  if(snapshot.hp>0){clearDeathDisplay();deathSeen.delete(key);try{sessionStorage.removeItem(key);}catch{}return;}
  if(window.frameElement?.hidden){clearDeathDisplay();return;}
  let seen=deathSeen.has(key);try{seen=seen||sessionStorage.getItem(key)==='shown';}catch{}
  if(seen)return;
  deathSeen.add(key);try{sessionStorage.setItem(key,'shown');}catch{}
  clearDeathDisplay();const banner=document.createElement('div');banner.className='combat-victory-banner combat-zero-hp-banner';banner.setAttribute('role','status');banner.setAttribute('popover','manual');
  const skull=document.createElement('img');skull.src='transparent-skull.png';skull.alt='';const title=document.createElement('strong');title.textContent='YOU ARE DEAD';banner.append(skull,title);document.body.append(banner);deathBanner=banner;
  if(banner.showPopover)banner.showPopover();
  deathTimer=setTimeout(clearDeathDisplay,6000);
 }
 window.addEventListener('message',event=>{if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='sa-explore-visibility')return;if(!event.data.active)clearDeathDisplay();else if(deathSnapshot)zeroHp(deathSnapshot);});
 window.addEventListener('pagehide',clearDeathDisplay);
 let deathViewerToken=null,claimInFlight=false,waitingForVisibility=null;
 window.addEventListener('visibilitychange',()=>{
  if(document.hidden||!waitingForVisibility)return;
  const resume=waitingForVisibility;
  waitingForVisibility=null;
  resume();
 });
 function showConfirmedDeath(name){
  const banner=document.createElement('div');
  banner.className='combat-victory-banner combat-confirmed-death-banner';
  banner.setAttribute('role','status');
  banner.setAttribute('popover','manual');
  const stone=document.createElement('span');
  stone.setAttribute('aria-hidden','true');
  stone.textContent='🪦';
  const title=document.createElement('strong');
  title.textContent='RIP '+name;
  banner.append(stone,title);
  document.body.append(banner);
  banner.showPopover?.();
  setTimeout(()=>banner.remove(),6000);
 }
 async function confirmedDeath(state,token){
  deathViewerToken=state.role==='viewer'?token:null;
  const noticeId=state.pendingDeathNoticeId;
  if(!deathViewerToken||!noticeId||claimInFlight||window.frameElement?.hidden)return;
  if(document.hidden){
   waitingForVisibility=()=>{if(deathViewerToken===token)confirmedDeath(state,token);};
   return;
  }
  claimInFlight=true;
  try{
   const response=await fetch('/api/campaign/character/death-notice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:state.code,token,noticeId})});
   if(!response.ok)return;
   const {notice}=await response.json();
   if(notice?.id===noticeId && deathViewerToken===token){
    const show=()=>{if(deathViewerToken===token)showConfirmedDeath(notice.name);};
    if(document.hidden)waitingForVisibility=show;
    else show();
   }
  }catch{/* A later campaign update can retry an outstanding notice. */}
  finally{claimInFlight=false;}
 }
 window.SACharacterLifecycle={collectContacts,update,zeroHp,confirmedDeath};
}());
