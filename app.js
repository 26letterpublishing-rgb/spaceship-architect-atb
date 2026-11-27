const startupParams = new URLSearchParams(window.location.search);
const embeddedGm = startupParams.get("embedded") === "gm";
const embeddedSpectator = startupParams.get("embedded") === "spectator";
const embeddedPlayer = startupParams.get("embedded") === "player" || embeddedSpectator;
let embeddedViewInitializing = embeddedGm || embeddedPlayer;
const requestedCampaignCode = String(startupParams.get("campaign") || "").trim().toUpperCase();
const requestedCampaignCharacter = String(startupParams.get("character") || "");
const embeddedCombat = embeddedGm || embeddedPlayer;
const COMBAT_SESSION_KEYS = new Set(["sa-atb-mode", "sa-atb-room-code", "sa-atb-unit-id", "sa-atb-campaign-character-id"]);
const combatSessionStore = embeddedCombat ? window.sessionStorage : window.localStorage;
const combatSessionGet = (key) => {
  try { return combatSessionStore.getItem(key); } catch { return null; }
};

let state = null;
let mode = combatSessionGet("sa-atb-mode") || "welcome";
let currentRoomCode = (combatSessionGet("sa-atb-room-code") || "").trim().toUpperCase();
let myUnitId = combatSessionGet("sa-atb-unit-id") || "";
let alertsEnabled = localStorage.getItem("sa-atb-alerts") !== "off";
let gmSoundsMuted = localStorage.getItem("sa-atb-gm-muted") === "on";
let playerActionLogEnabled = localStorage.getItem("sa-atb-action-log-enabled") !== "off";
let visualMode = "bars";
let surfaceVisualMode = localStorage.getItem('sa-atb-surface-visual') === 'ring' ? 'ring' : 'bars';
let shipVisualMode = localStorage.getItem('sa-atb-ship-visual') === 'bars' ? 'bars' : 'ring';
let lastStarshipEncounterKey = "";
let selectedCharacterIcon = "";
let actionLogTimeout = null;
let pendingActionLog = null;
let lastNotifiedActiveId = "";
let lastCommandWarningKey = "";
let lastInterruptedNotice = "";
let lastHandledDelayRequest = "";
let lastDamageAlertId = "";
let gmDamageTargetId = "";
let gmDamageShipId = "";
let lastCombatPromptKey = "";
let gmForcedDefenseEntry = false;
let gmForcedAttackEntry = '';
let gmNpcPromptSignature = "";
let npcAutoRollBusy = false;
let collapsedNpcTurnId = "";
let collapsedPlayerTurnId = "";
const activeGmAudioNodes = new Set();
let damageAlertTimer = null;
let audioContext = null;
let events = null;
let gmClockActionPending = false;
let lastRingActionPressAt = 0;
let ringDrag = null;
let ringMovedId = "";
let ringMovedTimeout = null;
let lastBarOrder = [];
const defeatedBarPositions = new Map();
let defeatSequenceUntil = 0;
let defeatSequenceTimer = null;
let delayModalState = null;
let queuedEffectModalState = null;
let playerPreviewRecord = null;
let playerPreviewFrame = null;
let playerPreviewStartedAt = performance.now();
let npcDefaultBag = [];

let campaignState = null;
let campaignEvents = null;
let campaignCharacterId = combatSessionGet("sa-atb-campaign-character-id") || "";
let campaignCharacterToken = "";
let gmCampaignToken = "";
let playerEndTurnPending = false;
if (embeddedGm && /^[A-Z0-9]{4}$/.test(requestedCampaignCode)) {
  mode = "gm";
  currentRoomCode = requestedCampaignCode;
  gmCampaignToken = sessionStorage.getItem(`sa-gm-token-${requestedCampaignCode}`) || localStorage.getItem(`sa-gm-token-${requestedCampaignCode}`) || "";
}
const KEEP_ALIVE_MS = 30000;
const ACTION_LOG_TIMEOUT_MS = 300000;
const ICON_MAX_SIZE = 192;
const ICON_STORAGE_LIMIT = 240000;
const ICON_JPEG_QUALITY = 0.78;
const diceColumns = ["D4", "D6", "D8", "D10", "D12"];
const actionLogChoices = [
  ["MELEE ATTACKED", "melee attacked"],
  ["WRESTLE/TACKLED", "wrestled/tackled"],
  ["MOVED", "moved"],
  ["CHARGED GUN", "charged a gun"],
  ["READIED GUN", "readied a gun"],
  ["READIED WEAPON", "readied a weapon"],
  ["USED ITEM", "used an item"],
  ["DEFENSE ACTION", "took a defensive action"],
  ["FIRED GUN", "fired a gun"],
  ["SHIP OPERATION", "performed a ship operation"],
  ["DELAYED RESOLUTION", "started a delayed resolution"],
  ["OTHER", "other"],
  ["NO ACTION", "took no action"],
];
const pcBuild = {
  perception: [1, 1, 0, 0],
  intellect: [1, 1, 0, 0],
};
const delayBaseOptions = [
  { label: "Very Slow", value: 3 },
  { label: "Slow", value: 6 },
  { label: "Moderate", value: 8 },
  { label: "Fast", value: 10 },
  { label: "Very Fast", value: 14 },
];
const c4Factors = ["Situation", "Execution", "Quality", "Performance", "Efficiency", "Ingenuity"];
const c4GreenFactors = new Set(["Situation", "Execution"]);
let npcDefaults = [];
let npcDefaultsRequest = null;
function loadNpcDefaults() {
  if(npcDefaults.length)return Promise.resolve(npcDefaults);
  if(npcDefaultsRequest)return npcDefaultsRequest;
  npcDefaultsRequest=fetch('data/npc-templates.json').then(response=>{
    if(!response.ok)throw Error('NPC samples could not be loaded. Try again.');
    return response.json();
  }).then(rows=>{
    if(!Array.isArray(rows)||!rows.length||rows.some(n=>!n.id||!n.name||!Number.isFinite(n.speed)))throw Error('NPC samples are unavailable. Try again.');
    npcDefaults=rows.map(n=>({...n,characterName:n.name}));npcDefaultBag=[];
    applyNpcDefaultPreview();return npcDefaults;
  }).finally(()=>{npcDefaultsRequest=null;});
  return npcDefaultsRequest;
}


function safeLocalStorageSet(key, value) {
  const target = embeddedCombat && COMBAT_SESSION_KEYS.has(key) ? combatSessionStore : window.SABrowserStorage.local;
  try {
    target.setItem(key, value);
    return true;
  } catch {
    // A full store must never be repaired by deleting the player's icon library.
    return false;
  }
}

function removeCombatSessionKey(key) {
  try { combatSessionStore.removeItem(key); } catch { /* Storage may be disabled. */ }
  if (!embeddedCombat) {
    try { localStorage.removeItem(key); } catch { /* Storage may be disabled. */ }
  }
}

function forgetSavedRoom() {
  currentRoomCode = "";
  myUnitId = "";
  state = null;
  if (events) {
    events.close();
    events = null;
  }
  if (campaignEvents) {
    campaignEvents.close();
    campaignEvents = null;
  }
  removeCombatSessionKey("sa-atb-room-code");
  removeCombatSessionKey("sa-atb-unit-id");
}

function returnToWelcome(message = "") {
  forgetSavedRoom();
  mode = "welcome";
  safeLocalStorageSet("sa-atb-mode", mode);
  render();
  if (message) setConnected(false, message);
}

if (!/^[A-Z0-9]{4}$/.test(currentRoomCode)) {
  forgetSavedRoom();
}

if (!currentRoomCode && mode !== "welcome" && mode !== "roomJoin") {
  mode = "welcome";
  safeLocalStorageSet("sa-atb-mode", mode);
}

const roomCode = document.querySelector("#roomCode");
const connectionStatus = document.querySelector("#connectionStatus");
const welcomePanel = document.querySelector("#welcomePanel");
const welcomeBanner = document.querySelector(".welcome-banner");
const createRoom = document.querySelector("#createRoom");
const mainCampaignName = document.querySelector("#mainCampaignName");
const mainGmCode = document.querySelector("#mainGmCode");
const mainPcCode = document.querySelector("#mainPcCode");
const recentCampaigns = document.querySelector("#recentCampaigns");
const loadCampaignBackup = document.querySelector("#loadCampaignBackup");
const backupConflictModal = document.querySelector("#backupConflictModal");
const hostedBackupSummary = document.querySelector("#hostedBackupSummary");
const fileBackupSummary = document.querySelector("#fileBackupSummary");
const backupConflictRecommendation = document.querySelector("#backupConflictRecommendation");
const cancelBackupLoad = document.querySelector("#cancelBackupLoad");
const useHostedCampaign = document.querySelector("#useHostedCampaign");
const restoreBackupCampaign = document.querySelector("#restoreBackupCampaign");
const enterGmCampaign = document.querySelector("#enterGmCampaign");
const enterPcCampaign = document.querySelector("#enterPcCampaign");
const mainMenuMessage = document.querySelector("#mainMenuMessage");
const pcLoginMatches = document.querySelector("#pcLoginMatches");
const roomJoinPanel = document.querySelector("#roomJoinPanel");
const joinRoomCode = document.querySelector("#joinRoomCode");
const confirmJoinRoom = document.querySelector("#confirmJoinRoom");
const backToWelcome = document.querySelector("#backToWelcome");
const topbar = document.querySelector("#topbar");
const joinPanel = document.querySelector("#joinPanel");

function playWelcomeZigBurst() {
  if (!welcomePanel || !welcomeBanner) return;
  const colors = ["#28d7ff", "#9b5cff", "#ff4f69", "#ffd05a", "#39e58f"];
  for (let index = 0; index < 26; index += 1) {
    const point = document.createElement("span");
    point.className = "welcome-zig-point";
    const direction = Math.random() > 0.5 ? 1 : -1;
    point.style.setProperty("--zig-x", `${8 + Math.random() * 84}vw`);
    point.style.setProperty("--zig-y", `${8 + Math.random() * 76}vh`);
    const step = direction * (28 + Math.random() * 54);
    point.style.setProperty("--zig-step", `${step}px`);
    point.style.setProperty("--zig-step-2", `${step * 2}px`);
    point.style.setProperty("--zig-step-3", `${step * 2.4}px`);
    point.style.setProperty("--zig-lift", `${(Math.random() - 0.5) * 90}px`);
    point.style.setProperty("--zig-color", colors[index % colors.length]);
    point.style.setProperty("--zig-delay", `${Math.random() * 180}ms`);
    welcomePanel.append(point);
    point.addEventListener("animationend", () => point.remove(), { once: true });
  }
}
const gmPanel = document.querySelector("#gmPanel");
const gmTopControls = document.querySelector("#gmTopControls");
const playerTopControls = document.querySelector("#playerTopControls");
const playerPanel = document.querySelector("#playerPanel");
const playerName = document.querySelector("#playerName");
const characterName = document.querySelector("#characterName");
const playerColor = document.querySelector("#playerColor");
const characterIcon = document.querySelector("#characterIcon");
const perceptionDiceGrid = document.querySelector("#perceptionDiceGrid");
const intellectDiceGrid = document.querySelector("#intellectDiceGrid");
const awarenessSkill = document.querySelector("#awarenessSkill");
const initiativeSkill = document.querySelector("#initiativeSkill");
const calculatedSpeed = document.querySelector("#calculatedSpeed");
const calculatedCommand = document.querySelector("#calculatedCommand");
const joinPlayer = document.querySelector("#joinPlayer");
const openGm = document.querySelector("#openGm");
const rejoinBlock = document.querySelector("#rejoinBlock");
const rejoinSelect = document.querySelector("#rejoinSelect");
const rejoinPlayer = document.querySelector("#rejoinPlayer");
const stepTick = document.querySelector("#stepTick");
const resetAll = document.querySelector("#resetAll");
const clearEncounter = document.querySelector("#clearEncounter");
const undoLastTiming = document.querySelector("#undoLastTiming");
const exitCombat = document.querySelector("#exitCombat");
const gmMuteSound = document.querySelector("#gmMuteSound");
const gmAddUnit = document.querySelector("#gmAddUnit");
const gmPlayerName = document.querySelector("#gmPlayerName");
const gmCharacterName = document.querySelector("#gmCharacterName");
const gmSpeedRating = document.querySelector("#gmSpeedRating");
const gmCommandWindow = document.querySelector("#gmCommandWindow");
const gmCommandWindowWrap = document.querySelector("#gmCommandWindowWrap");
const gmColor = document.querySelector("#gmColor");
const gmTeam = document.querySelector("#gmTeam");
const gmCombatShipWrap = document.querySelector("#gmCombatShipWrap");
const gmCombatShip = document.querySelector("#gmCombatShip");
const unitList = document.querySelector("#unitList");
const starshipStatusList = document.querySelector("#starshipStatusList");
const initiativePanel = document.querySelector("#initiativePanel");
const logPanel = document.querySelector("#logPanel");
const readyCount = document.querySelector("#readyCount");
const clockState = document.querySelector("#clockState");
const playerClock = document.querySelector("#playerClock");
const myCharacter = document.querySelector("#myCharacter");
const myTurnBanner = document.querySelector("#myTurnBanner");
const playerTurnTitle = document.querySelector("#playerTurnTitle");
const playerTurnActions = document.querySelector("#playerTurnActions");
const playerEndTurn = document.querySelector("#playerEndTurn");
const playerDelay = document.querySelector("#playerDelay");
const playerRoomCode = document.querySelector("#playerRoomCode");
const playerCommandDial = document.querySelector("#playerCommandDial");
const playerCommandTime = document.querySelector("#playerCommandTime");
const playerCommandStatus = document.querySelector("#playerCommandStatus");
const enableAlerts = document.querySelector("#enableAlerts");
const leaveRoom = document.querySelector("#leaveRoom");
const playerActionLogToggle = document.querySelector("#playerActionLogToggle");
const myUnitCard = document.querySelector("#myUnitCard");
const activePanel = document.querySelector("#activePanel");
const consoleHoldTray = document.createElement('div');
consoleHoldTray.className='console-hold-tray';consoleHoldTray.hidden=true;activePanel.after(consoleHoldTray);
document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-resume-console]');if(!button)return;
  button.disabled=true;
  try {await window.SAShipNavigationUI.toggleHold(state.units.find(u=>u.id===button.dataset.resumeConsole));}
  catch(error){window.alert(error.message);}
  finally {button.disabled=false;}
});
const activeKicker = document.querySelector("#activeKicker");
const activeTitle = document.querySelector("#activeTitle");
const activeMeta = document.querySelector("#activeMeta");
const logList = document.querySelector("#logList");
const turnDialog = document.querySelector("#turnDialog");
const turnDialogKicker = document.querySelector("#turnDialogKicker");
const collapseNpcTurn = document.querySelector("#collapseNpcTurn");
const restoreNpcTurn = document.querySelector("#restoreNpcTurn");
const collapsePlayerTurn = document.querySelector("#collapsePlayerTurn");
// Keep the slide control outside the transformed turn panel's positioning context.
if(collapsePlayerTurn)document.body.append(collapsePlayerTurn);
const restorePlayerTurn = document.querySelector("#restorePlayerTurn");
for(const control of [collapseNpcTurn,restoreNpcTurn,collapsePlayerTurn,restorePlayerTurn]){
  if(control){document.body.append(control);control.classList.add('turn-edge-control');}
}
let panelTurnKey='';
let lastLocationMessage='';
function positionTurnControls(){
  if(!state)return;
  const player=mode==='player',active=activeUnit(),right=!player&&active?.team==='npc';
  const panel=player?myTurnBanner:turnDialog;
  const controls=player?[collapsePlayerTurn,restorePlayerTurn]:[collapseNpcTurn,restoreNpcTurn];
  const rect=panel.getBoundingClientRect(),style=getComputedStyle(document.body);
  const top=Number.parseFloat(style.getPropertyValue('--embedded-visible-top'))||0;
  const bottom=innerHeight-(Number.parseFloat(style.getPropertyValue('--embedded-hidden-bottom'))||0);
  const y=Math.max(top+6,Math.min(bottom-88,rect.top+Math.min(100,rect.height/2)-41));
  controls.forEach((control,index)=>{
    if(!control)return;
    const x=index?(right?innerWidth-42:0):(right?rect.left-42:rect.right);
    for(const [property,value] of Object.entries({left:Math.max(0,Math.min(innerWidth-42,x))+'px',top:y+'px',right:'auto',bottom:'auto',height:'82px','min-height':'82px'})){
      if(control.style.getPropertyValue(property)!==value||control.style.getPropertyPriority(property)!=='important')control.style.setProperty(property,value,'important');
    }
  });
}
const activeName = document.querySelector("#activeName");
const activeOwner = document.querySelector("#activeOwner");
const completeTurn = document.querySelector("#completeTurn");
const gmDamageDialog = document.querySelector("#gmDamageDialog");
const gmDamageForm = document.querySelector("#gmDamageForm");
const gmDamageTarget = document.querySelector("#gmDamageTarget");
const gmDamageAmount = document.querySelector("#gmDamageAmount");
const gmDamageSource = document.querySelector("#gmDamageSource");
const gmDamageRanged = document.querySelector("#gmDamageRanged");
const gmDamageNote = document.querySelector("#gmDamageNote");
const cancelGmDamage = document.querySelector("#cancelGmDamage");
const playerDamageAlert = document.querySelector("#playerDamageAlert");
const attackResolutionPanel = document.querySelector("#attackResolutionPanel");
const attackResolutionTitle = document.querySelector("#attackResolutionTitle");
const attackResolutionMeta = document.querySelector("#attackResolutionMeta");
const attackCriticalNotice = document.querySelector("#attackCriticalNotice");
const attackRollStatus = document.querySelector("#attackRollStatus");
const defenseRollStatus = document.querySelector("#defenseRollStatus");
const gmNpcRollPrompts = document.querySelector("#gmNpcRollPrompts");
const gmResolveDefender = document.querySelector("#gmResolveDefender");
const gmResolveAttacker = document.querySelector("#gmResolveAttacker");
const gmNpcDamageForm = document.querySelector("#gmNpcDamageForm");
const gmNpcDamageBreakdown = document.querySelector("#gmNpcDamageBreakdown");
const gmNpcFinalDamage = document.querySelector("#gmNpcFinalDamage");
const firstAidResolutionPanel = document.querySelector("#firstAidResolutionPanel");
const firstAidResolutionTitle = document.querySelector("#firstAidResolutionTitle");
const firstAidResolutionMeta = document.querySelector("#firstAidResolutionMeta");
const firstAidResolutionSummary = document.querySelector("#firstAidResolutionSummary");
const firstAidResolutionForm = document.querySelector("#firstAidResolutionForm");
const firstAidResolutionLabel = document.querySelector("#firstAidResolutionLabel");
const firstAidResolutionValue = document.querySelector("#firstAidResolutionValue");
const firstAidResolutionSubmit = document.querySelector("#firstAidResolutionSubmit");
const gmDelay = document.querySelector("#gmDelay");
const gmNpcHeldWeaponReadout = document.querySelector("#gmNpcHeldWeaponReadout");
const gmNpcTurnActions = document.querySelector("#gmNpcTurnActions");
const gmNpcAttack = document.querySelector("#gmNpcAttack");
const gmNpcAttackDialog = document.querySelector("#gmNpcAttackDialog");
const gmNpcAttackActor = document.querySelector("#gmNpcAttackActor");
const gmNpcAttackForm = document.querySelector("#gmNpcAttackForm");
const gmNpcAttackTarget = document.querySelector("#gmNpcAttackTarget");
const gmNpcAttackName = document.querySelector("#gmNpcAttackName");
const gmNpcAttackDistance = document.querySelector("#gmNpcAttackDistance");
const gmNpcAttackDamage = document.querySelector("#gmNpcAttackDamage");
const gmNpcAttackModifier = document.querySelector("#gmNpcAttackModifier");
const gmNpcCalledShot = document.querySelector("#gmNpcCalledShot");
const gmNpcSmokeWrap = document.querySelector("#gmNpcSmokeWrap");
const gmNpcSmokeAffected = document.querySelector("#gmNpcSmokeAffected");
const gmNpcSmokePenaltyText = document.querySelector("#gmNpcSmokePenaltyText");
const combatAreaEffects = document.querySelector("#combatAreaEffects");
const cancelGmNpcAttack = document.querySelector("#cancelGmNpcAttack");
const delayDialog = document.querySelector("#delayDialog");
const delayDialogTitle = document.querySelector("#delayDialogTitle");
const delayDialogTarget = document.querySelector("#delayDialogTarget");
const delayRatePreview = document.querySelector("#delayRatePreview");
const delayModifierPreview = document.querySelector("#delayModifierPreview");
const delayBaseGrid = document.querySelector("#delayBaseGrid");
const delayC4Grid = document.querySelector("#delayC4Grid");
const delayActionNameWrap = document.querySelector("#delayActionNameWrap");
const delayActionName = document.querySelector("#delayActionName");
const cancelDelayDialog = document.querySelector("#cancelDelayDialog");
const confirmDelayDialog = document.querySelector("#confirmDelayDialog");
const queuedEffectDialog = document.querySelector("#queuedEffectDialog");

const embeddedModalOverlays = [...document.querySelectorAll(".delay-dialog, .queued-effect-dialog, .combat-action-dialog, .combat-map-dialog, .backup-conflict-shell, #turnDialog, #myTurnBanner")];
let embeddedModalViewportFrame = 0;

function syncEmbeddedModalViewport() {
  embeddedModalViewportFrame = 0;
  if (window.parent === window || !window.frameElement) {
    document.body.classList.remove("embedded-modal-host");
    return;
  }
  try {
    let visibleTop = 0;
    let visibleBottom = window.innerHeight;
    let offset = 0;
    let child = window;
    // Intersect every containing viewport, including the Explore Features shell.
    while (child.parent !== child && child.frameElement) {
      offset += child.frameElement.getBoundingClientRect().top + child.frameElement.clientTop;
      const parent = child.parent;
      visibleTop = Math.max(visibleTop, -offset);
      for(const hud of parent.document.querySelectorAll('#globalCharacterHud,.showcase-toolbar')){
        const bounds=hud.getBoundingClientRect();
        if(bounds.height&&bounds.top<parent.innerHeight&&bounds.bottom>0)visibleTop=Math.max(visibleTop,bounds.bottom-offset);
      }
      visibleBottom = Math.min(visibleBottom, parent.innerHeight - offset);
      child = parent;
    }
    if (visibleBottom <= visibleTop) return;
    document.body.classList.add("embedded-modal-host");
    document.body.style.setProperty("--embedded-visible-top", `${Math.max(0,visibleTop)}px`);
    document.body.style.setProperty("--embedded-hidden-bottom", `${Math.max(0,window.innerHeight-visibleBottom)}px`);
    document.body.style.setProperty("--embedded-modal-center", `${(visibleTop + visibleBottom) / 2}px`);
    document.body.style.setProperty("--embedded-modal-max-height", `${Math.max(180, visibleBottom - visibleTop - 24)}px`);
    positionTurnControls();
  } catch {
    document.body.classList.remove("embedded-modal-host");
  }
}

function scheduleEmbeddedModalViewportSync() {
  if (embeddedModalViewportFrame) return;
  embeddedModalViewportFrame = requestAnimationFrame(syncEmbeddedModalViewport);
}

if (window.parent !== window) {
  const viewportListeners = [];
  let viewport = window;
  while (viewport) {
    viewport.addEventListener("scroll", scheduleEmbeddedModalViewportSync, { passive: true, capture: true });
    viewport.addEventListener("resize", scheduleEmbeddedModalViewportSync, { passive: true });
    viewportListeners.push(viewport);
    try {
      if (viewport.parent === viewport || !viewport.frameElement) break;
      viewport = viewport.parent;
    } catch { break; }
  }
  const embeddedModalObserver = new MutationObserver(scheduleEmbeddedModalViewportSync);
  embeddedModalOverlays.forEach((overlay) => embeddedModalObserver.observe(overlay, { attributes: true, attributeFilter: ["class", "hidden"] }));
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) return;
    viewportListeners.forEach((host) => {
      host.removeEventListener("scroll", scheduleEmbeddedModalViewportSync, true);
      host.removeEventListener("resize", scheduleEmbeddedModalViewportSync);
    });
    embeddedModalObserver.disconnect();
    cancelAnimationFrame(embeddedModalViewportFrame);
  }, { once: true });
  scheduleEmbeddedModalViewportSync();
}
const queuedEffectTarget = document.querySelector("#queuedEffectTarget");
const queuedEffectRatePreview = document.querySelector("#queuedEffectRatePreview");
const queuedEffectModifierPreview = document.querySelector("#queuedEffectModifierPreview");
const queuedEffectName = document.querySelector("#queuedEffectName");
const queuedEffectBaseGrid = document.querySelector("#queuedEffectBaseGrid");
const queuedEffectC4Grid = document.querySelector("#queuedEffectC4Grid");
const cancelQueuedEffectDialog = document.querySelector("#cancelQueuedEffectDialog");
const confirmQueuedEffectDialog = document.querySelector("#confirmQueuedEffectDialog");
const gmPanicPause = document.querySelector("#gmPanicPause");
const visualModeToggle = document.querySelector("#visualModeToggle");
const campaignCharacterPicker = document.querySelector("#campaignCharacterPicker");
const campaignCharacterPin = document.querySelector("#campaignCharacterPin");
const campaignCharacterStatus = document.querySelector("#campaignCharacterStatus");
let gmAlarmClip;

const DEFEAT_FLASH_DELAY_MS = 4050;
const DEFEAT_SEQUENCE_MS = 5600;
let npcWeaponCatalog = [];

function savedCharacterAtbColor() {
  try {
    const library = JSON.parse(window.SABrowserStorage.local.getItem("sa2e-character-library-v1") || "[]");
    const activeId = window.SABrowserStorage.local.getItem("sa2e-active-character-v1") || "";
    const activeCharacter = Array.isArray(library)
      ? library.find((entry) => entry?.id === activeId) || library[0]
      : null;
    const color = activeCharacter?.presentation?.atbColor;
    return /^#[0-9a-f]{6}$/i.test(color) ? color : "";
  } catch {
    return "";
  }
}

window.SABrowserStorage.ready.then(()=>{
  const characterSheetAtbColor = savedCharacterAtbColor();
  if (characterSheetAtbColor) playerColor.value = characterSheetAtbColor;
});
const playerActionSheet = document.querySelector("#playerActionSheet");
const playerActionChoices = document.querySelector("#playerActionChoices");
const dismissActionSheet = document.querySelector("#dismissActionSheet");

function pct(unit) {
  if (!state) return 0;
  return Math.min(100, (unit.atb / state.threshold) * 100);
}

function delayTimerFor(unit) {
  if (unit?.delayTimer) return unit.delayTimer;
  return unit?.delay?.kind === "timer" ? unit.delay : null;
}

function delayedActionFor(unit) {
  if (unit?.delayedAction) return unit.delayedAction;
  return unit?.delay?.kind === "action" ? unit.delay : null;
}

function hasAnyDelay(unit) {
  return Boolean(unit?.medbayTreatment || delayTimerFor(unit) || delayedActionFor(unit) || unit?.timedAction);
}

function activeDelayFor(unit) {
  return delayTimerFor(unit) || delayedActionFor(unit);
}

function editableDelayFor(unit) {
  return delayTimerFor(unit) || delayedActionFor(unit);
}

function delayConsoleAllowed() {
  const active = state?.units.find((unit) => unit.id === state.activeId);
  return Boolean(state?.hardPaused || (active?.team === "npc" && state?.pausedForTurn));
}

function formatSpeed(value) {
  if (!value) return "Unset";
  return Number.isInteger(value) ? String(value) : Number(value).toFixed(1);
}

function estimateTurn(unit) {
  if (!unit.speed) return "Awaiting GM values";
  const delay = activeDelayFor(unit);
  if (delay) return `${delayText(delay)} - ${formatSeconds(delaySeconds(delay))}`;
  if (!state || unit.atb >= state.threshold) return "Ready";
  if (!state.running || state.pausedForTurn || state.hardPaused || state.holdPaused) return "Clock paused";
  const seconds = Math.max(0, (state.threshold - unit.atb) / unit.speed);
  if (seconds < 1) return "acts in <1 sec";
  return `acts in ~${Math.ceil(seconds)} sec`;
}

function formatSeconds(seconds) {
  const total = Math.max(0, Math.ceil(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function clampSkill(value) {
  return Math.max(0, Math.min(20, Math.floor(Number(value) || 0)));
}

function purchasedBoxes(rows) {
  return rows.reduce((total, count) => total + count, 0);
}

function calculatedPcStats() {
  const selected = campaignState?.characters?.find((entry) => entry.id === campaignCharacterPicker?.value);
  const computed = selected?.character?.computed;
  const campaignBonus = Math.max(0, Number(campaignState?.settings?.commandWindowBonus) || 0);
  if (computed && Number.isFinite(Number(computed.speed)) && Number.isFinite(Number(computed.commandWindow))) {
    return {
      speed: Math.max(0.1, Number(computed.speed)),
      commandWindow: Math.max(1, Number(computed.commandWindow) + campaignBonus),
    };
  }
  const perceptionBoxes = purchasedBoxes(pcBuild.perception);
  const intellectBoxes = purchasedBoxes(pcBuild.intellect);
  const awareness = clampSkill(awarenessSkill.value);
  const initiative = clampSkill(initiativeSkill.value);
  return {
    speed: Math.max(1, intellectBoxes + initiative),
    commandWindow: Math.max(1, perceptionBoxes * 8 + awareness * 12 + campaignBonus),
  };
}
if (embeddedPlayer && /^[A-Z0-9]{4}$/.test(requestedCampaignCode) && requestedCampaignCharacter) {
  mode = "player";
  currentRoomCode = requestedCampaignCode;
  campaignCharacterId = requestedCampaignCharacter;
  campaignCharacterToken = sessionStorage.getItem(campaignTokenKey(requestedCampaignCode, requestedCampaignCharacter)) || localStorage.getItem(campaignTokenKey(requestedCampaignCode, requestedCampaignCharacter)) || "";
}

function campaignTokenKey(code, characterId) {
  return `sa-character-token-${String(code || "").toUpperCase()}-${characterId}`;
}

function selectedCampaignCharacter() {
  return campaignState?.characters?.find((entry) => entry.id === campaignCharacterPicker?.value) || null;
}

function characterDisplayName(record) {
  return record?.character?.identity?.characterName || "Unnamed Character";
}

function characterPlayerName(record) {
  return record?.character?.identity?.playerName || "Player";
}

async function campaignRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Campaign request failed.");
  return data;
}

function renderCampaignCharacterPicker() {
  if (!campaignCharacterPicker) return;
  const available = (campaignState?.characters || []).filter((entry) => entry.approved !== false);
  campaignCharacterPicker.innerHTML = available.length
    ? available.map((entry) => `<option value="${entry.id}">${escapeHtml(characterDisplayName(entry))} - ${escapeHtml(characterPlayerName(entry))}</option>`).join("")
    : '<option value="">No campaign characters yet</option>';
  const preferred = available.some((entry) => entry.id === campaignCharacterId) ? campaignCharacterId : available[0]?.id || "";
  campaignCharacterPicker.value = preferred;
  syncCampaignCharacterSelection();
}

function renderGmCampaignPcPicker() {
  const wrap = document.querySelector("#gmCampaignPcWrap");
  const select = document.querySelector("#gmCampaignPc");
  const button = document.querySelector("#gmAddCampaignPc");
  if (!wrap || !select || !button) return;
  const npcSelect=document.querySelector('#gmNpcTemplate');
  if(npcSelect){const previous=npcSelect.value;window.SALiveDOM.render(npcSelect,'<option value="">Quick Custom NPC</option>'+(campaignState?.npcTemplates||[]).map(n=>`<option value="${escapeHtml(n.id)}">${escapeHtml(n.name)} (Saved)</option>`).join(''));if([...npcSelect.options].some(o=>o.value===previous))npcSelect.value=previous;}
  const activeIds = new Set((state?.units || []).map((unit) => unit.characterId).filter(Boolean));
  const activeShipIds = new Set((state?.starships || []).map((ship) => ship.id));
  const starshipCombat = activeShipIds.size > 0;
  const available = (campaignState?.characters || []).filter((record) => {
    if (record.approved === false || activeIds.has(record.id)) return false;
    if (!starshipCombat) return true;
    return (campaignState?.starships || []).some((ship) => activeShipIds.has(ship.id) && ship.crewCharacterIds?.includes(record.id));
  });
  wrap.classList.toggle("hidden", mode !== "gm");
  button.classList.toggle("hidden", mode !== "gm");
  select.innerHTML = `<option value="">${available.length ? "Choose a PC" : "No eligible PCs"}</option>${available.map((record) => `<option value="${escapeHtml(record.id)}">${escapeHtml(characterDisplayName(record))}</option>`).join("")}`;
  button.disabled = !available.length;
  if (gmCombatShipWrap && gmCombatShip) {
    gmCombatShipWrap.classList.toggle("hidden", !starshipCombat || mode !== "gm");
    const previous = gmCombatShip.value;
    gmCombatShip.innerHTML = `<option value="">Choose Ship</option>${(state?.starships || []).map((ship) => `<option value="${escapeHtml(ship.id)}">${escapeHtml(ship.title || ship.ship?.title || "Starship")}</option>`).join("")}`;
    gmCombatShip.value = activeShipIds.has(previous) ? previous : state?.starships?.[0]?.id || "";
    gmAddUnit.disabled = starshipCombat && !gmCombatShip.value;
    gmAddUnit.textContent=starshipCombat?'Add NPC to '+(state.starships.find(s=>s.id===gmCombatShip.value)?.title||'Selected Ship'):'Add NPC';
  }
}

function syncCampaignCharacterSelection() {
  const record = selectedCampaignCharacter();
  if (!record) {
    playerName.value = "";
    characterName.value = "";
    campaignCharacterStatus.textContent = "Create a character from the Characters screen first.";
    joinPlayer.disabled = true;
    renderPcBuilder();
    return;
  }
  playerName.value = characterPlayerName(record);
  characterName.value = characterDisplayName(record);
  const color = record.character?.presentation?.atbColor;
  if (/^#[0-9a-f]{6}$/i.test(color)) playerColor.value = color;
  selectedCharacterIcon = record.character?.presentation?.portrait || iconForCharacter(characterName.value) || "";
  const stats = calculatedPcStats();
  campaignCharacterStatus.textContent = `${stats.speed}% Speed / ${stats.commandWindow} sec Command Window`;
  joinPlayer.disabled = false;
  renderPcBuilder();
}

async function loadCampaignForEncounter(code) {
  const normalized = String(code || "").trim().toUpperCase();
  const data = await campaignRequest(`/api/campaign/state?code=${encodeURIComponent(normalized)}`);
  campaignState = data;
  currentRoomCode = normalized;
  renderCampaignCharacterPicker();
  return data;
}

function connectCampaignEvents() {
  campaignEvents?.close();
  campaignEvents=null;
  if (!currentRoomCode) return;
  if ((embeddedGm || embeddedPlayer) && window.parent !== window) {
    window.parent.postMessage({type:'sa-request-campaign-state'},location.origin);
    return;
  }
  const token = mode === "gm" ? gmCampaignToken : campaignCharacterToken;
  campaignEvents = new EventSource(`/campaign-events?code=${encodeURIComponent(currentRoomCode)}&token=${encodeURIComponent(token || "")}`);
  campaignEvents.addEventListener("campaign", (event) => {
    receiveCampaignUpdate(JSON.parse(event.data));
  });
}

function receiveCampaignUpdate(next) {
  if (!next || next.code !== currentRoomCode) return;
  campaignState=next;
  if(state?.practice){
    state.spaceObjects=next.spaceObjects||[];
    if(next.combatActive){parent.postMessage({type:'sa-close-console-preview',error:'Combat has started. Use Console View from Combat.'},location.origin);return;}
    state.starships=next.starships.map(s=>{
      const maximumHullHp=s.maximumHullHp??s.ship.maximumHullHp??s.ship.gridCells.length;
      const maximumShieldHp=s.maximumShieldHp??s.ship.maximumShieldHp??window.SAShipMap.installedItems(s).reduce((n,i)=>n+(window.SAShipMap.definition(i.type).shieldHp||0),0);
      const au=window.SAShipPower.output(s,[]).au;
      return {...s,maximumHullHp,maximumShieldHp,currentHullHp:s.currentHullHp??s.ship.currentHullHp??maximumHullHp,currentShieldHp:s.currentShieldHp??s.ship.currentShieldHp??maximumShieldHp,defenseScore:window.SAShipMap.masking(s),auState:{current:Math.min(au,s.auState?.current??au),maximum:au,progress:s.auState?.progress||0,rate:0}};
    });
    const person=state.units[0],ship=next.starships.find(s=>s.id===person?.location?.starshipId),loc=ship?.characterLocations?.[campaignCharacterId],cell=loc&&window.SAShipMap.buildLayout(ship.ship).footprint.get(loc.square);
    if(person)person.location=loc?{...loc,starshipId:ship.id,sicId:cell?.sicId}:null;
    return;
  }
  if (mode === 'join') renderCampaignCharacterPicker();
  if (embeddedPlayer) {
    playerPreviewRecord=campaignState.characters.find(entry=>entry.id===campaignCharacterId) || null;
    render();
  }
}

function renderDiceGrid(statName, grid) {
  const rows = pcBuild[statName];
  grid.innerHTML = rows
    .map((filled, rowIndex) => {
      const cells = diceColumns
        .map((die, dieIndex) => {
          const count = dieIndex + 1;
          const isFilled = filled >= count;
          return `<button type="button" class="die-cell ${isFilled ? "filled" : ""}" data-stat="${statName}" data-row="${rowIndex}" data-count="${count}">${die}</button>`;
        })
        .join("");
      return `<div class="die-row">${cells}</div>`;
    })
    .join("");
}

function renderPcBuilder() {
  renderDiceGrid("perception", perceptionDiceGrid);
  renderDiceGrid("intellect", intellectDiceGrid);
  const stats = calculatedPcStats();
  calculatedSpeed.textContent = String(stats.speed);
  calculatedCommand.textContent = `${stats.commandWindow} sec`;
}

function commandFor(unit) {
  return state?.command?.unitId === unit?.id ? state.command : null;
}

function commandPercent(command) {
  if (!command || !command.total) return 0;
  return Math.max(0, Math.min(100, (command.remaining / command.total) * 100));
}

function delayPercent(delay) {
  if (!delay || !delay.total) return 0;
  return Math.max(0, Math.min(100, (delay.remaining / delay.total) * 100));
}

function delaySeconds(delay) {
  if (!delay || !delay.rate) return 0;
  return Math.max(0, delay.remaining / delay.rate);
}

function queuedEffectsFor(unit) {
  return Array.isArray(unit?.queuedEffects) ? unit.queuedEffects : [];
}

function queuedEffectPercent(effect) {
  if (!effect || !effect.total) return 0;
  return Math.max(0, Math.min(100, ((Number(effect.progress) || 0) / effect.total) * 100));
}

function queuedEffectSeconds(effect) {
  if (!effect || !effect.rate) return 0;
  const impairmentMultiplier = Math.max(0, 1 - (Math.max(0, Math.min(2, Number(effect.impairments) || 0)) * 0.1));
  const speed = effect.rate * impairmentMultiplier;
  return speed > 0 ? Math.max(0, (100 - (Number(effect.progress) || 0)) / speed) : 0;
}

function delayText(delay) {
  if (!delay) return "";
  if (delay.kind === "queued") return `Queued Setup: ${delay.label}`;
  if (delay.kind === "action") return `Delayed Resolution: ${delay.label}`;
  return "Reload/Recovery";
}

function delayBars(unit) {
  const bars = [];
  const timer = delayTimerFor(unit);
  const actionDelay = delayedActionFor(unit);
  if (actionDelay) bars.push({ delay: actionDelay, className: "action-delay" });
  if (timer) bars.push({ delay: timer, className: "timer-delay" });
  return bars;
}

function delayBarsMarkup(unit) {
  return delayBars(unit)
    .map(({ delay, className }) => `
      <div class="delay-bar ${className}">
        <div class="delay-bar-fill" style="width:${delayPercent(delay)}%"></div>
        <span>${escapeHtml(delayText(delay))} - ${formatSeconds(delaySeconds(delay))}</span>
      </div>
    `)
    .join("");
}

function queuedEffectsMarkup(unit, { gm = false } = {}) {
  return queuedEffectsFor(unit)
    .map((effect) => {
      const impairments = Math.max(0, Math.min(3, Number(effect.impairments) || 0));
      return `
        <div class="queued-effect-bar ${effect.resolving ? "resolving" : ""}" data-effect-id="${escapeHtml(effect.id)}">
          <div class="queued-effect-fill" style="width:${queuedEffectPercent(effect)}%"></div>
          <span>${escapeHtml(effect.label)} - ${Math.floor(queuedEffectPercent(effect))}%${effect.resolving ? " - READY" : ` - ${formatSeconds(queuedEffectSeconds(effect))}`}</span>
          <div class="queued-effect-pips" aria-label="${impairments} impairments">
            <i class="${impairments >= 1 ? "active" : ""}"></i>
            <i class="${impairments >= 2 ? "active" : ""}"></i>
            <i class="${impairments >= 3 ? "active" : ""}"></i>
          </div>
          ${
            gm
              ? `<div class="queued-effect-actions">
                  <button class="mini" data-action="impairQueuedEffect" data-id="${unit.id}" data-effect-id="${escapeHtml(effect.id)}">Impair</button>
                  <button class="mini danger" data-action="removeQueuedEffect" data-id="${unit.id}" data-effect-id="${escapeHtml(effect.id)}">X</button>
                </div>`
              : ""
          }
        </div>
      `;
    })
    .join("");
}

function c4ArcPoint(radius, degrees) {
  const radians = (degrees - 90) * (Math.PI / 180);
  return {
    x: 50 + radius * Math.cos(radians),
    y: 50 + radius * Math.sin(radians),
  };
}

function c4ArcPath(radius, startAngle, endAngle, sweep = 1) {
  const start = c4ArcPoint(radius, startAngle);
  const end = c4ArcPoint(radius, endAngle);
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 0 ${sweep} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function c4IconMarkup(value) {
  const radii = [18, 27, 36, 45];
  const activeCount = Math.abs(value);
  const activeSide = value < 0 ? "left" : value > 0 ? "right" : "";
  const paths = radii
    .map((radius, index) => {
      const leftActive = activeSide === "left" && index < activeCount;
      const rightActive = activeSide === "right" && index < activeCount;
      return `
        <path class="c4-ring left ${leftActive ? "active" : ""}" d="${c4ArcPath(radius, 332, 208, 0)}"></path>
        <path class="c4-ring right ${rightActive ? "active" : ""}" d="${c4ArcPath(radius, 28, 152, 1)}"></path>
      `;
    })
    .join("");
  return `<svg class="c4-icon" viewBox="0 0 100 100" aria-hidden="true">${paths}</svg>`;
}

function c4CritIconMarkup(active) {
  const rainbow = active
    ? `
      <path class="c4-crit-rainbow" d="${c4ArcPath(30, 332, 208, 0)}"></path>
      <path class="c4-crit-rainbow" d="${c4ArcPath(30, 28, 152, 1)}"></path>
      <path class="c4-crit-rainbow" d="${c4ArcPath(43, 332, 208, 0)}"></path>
      <path class="c4-crit-rainbow" d="${c4ArcPath(43, 28, 152, 1)}"></path>
    `
    : "";
  return `
    <svg class="c4-icon c4-crit-icon" viewBox="0 0 100 100" aria-hidden="true">
      <path class="c4-ring left ${active ? "active" : ""}" d="${c4ArcPath(30, 332, 208, 0)}"></path>
      <path class="c4-ring right ${active ? "active" : ""}" d="${c4ArcPath(30, 28, 152, 1)}"></path>
      <path class="c4-ring left ${active ? "active" : ""}" d="${c4ArcPath(43, 332, 208, 0)}"></path>
      <path class="c4-ring right ${active ? "active" : ""}" d="${c4ArcPath(43, 28, 152, 1)}"></path>
      ${rainbow}
    </svg>
  `;
}

function calculateDelayDetailsFor(modalState) {
  return window.SADelayRules.calculate(modalState);
}

function calculateDelayDetails() {
  return calculateDelayDetailsFor(delayModalState);
}

function calculateDelayRate() {
  return calculateDelayDetails().rate;
}

function currentDelaySettings() {
  return settingsFromModalState(delayModalState);
}

function settingsFromModalState(modalState) {
  if (!modalState) return null;
  return {
    base: modalState.base,
    factors: Object.fromEntries(c4Factors.map((factor) => [factor, modalState.factors?.[factor] || 0])),
  };
}

function delaySettingsFromExisting(delay) {
  const saved = delay?.settings || {};
  const base = delayBaseOptions.some((option) => option.value === Number(saved.base)) ? Number(saved.base) : 8;
  const factors = Object.fromEntries(c4Factors.map((factor) => {
    const value = Number(saved.factors?.[factor]) || 0;
    if (factor === "Execution") return [factor, value > 0 ? 1 : 0];
    return [factor, Math.max(-4, Math.min(4, value))];
  }));
  return { base, factors };
}

function defaultDelaySettings() {
  return {
    base: 8,
    factors: Object.fromEntries(c4Factors.map((factor) => [factor, 0])),
  };
}

function delayModifierText(details) {
  const parts = [`Base ${details.base}`];
  if (details.flat) parts.push(`${details.flat > 0 ? "+" : ""}${details.flat}`);
  if (details.percent) parts.push(`${details.percent > 0 ? "+" : ""}${Math.round(details.percent * 100)}%`);
  if (details.critBonus) parts.push(`Crit +${details.critBonus.toFixed(1)}`);
  const summary = parts.join(" ");
  if (!details.labels.length) return summary;
  return `${summary} | ${details.labels.join("; ")}`;
}

function renderBaseGrid(container, modalState, scope) {
  container.innerHTML = delayBaseOptions
    .map((option) => {
      const words = option.label.split(" ").map((word) => `<span>${escapeHtml(word)}</span>`).join("");
      return `
        <button type="button" data-delay-base="${option.value}" data-c4-scope="${scope}" class="${option.value === modalState.base ? "active" : ""}">
          ${words}
          <small>${option.value}</small>
        </button>
      `;
    })
    .join("");
}

function renderC4Grid(container, modalState, scope) {
  container.innerHTML = c4Factors
    .map((factor, index) => {
      const value = modalState.factors[factor] || 0;
      const factorClass = c4GreenFactors.has(factor) ? "green-factor" : "orange-factor";
      const crit = factor === "Execution";
      return `
        <div class="c4-control ${factorClass} ${crit ? "crit-factor" : ""}" data-c4-factor="${escapeHtml(factor)}" data-c4-scope="${scope}">
          <button type="button" class="c4-hit left ${crit ? "crit-toggle" : ""}" data-c4-index="${index}" data-c4-side="${crit ? "toggle" : "left"}" data-c4-scope="${scope}" aria-label="${escapeHtml(factor)} ${crit ? "toggle" : "down"}"></button>
          ${crit ? c4CritIconMarkup(value > 0) : c4IconMarkup(value)}
          ${crit ? "" : `<button type="button" class="c4-hit right" data-c4-index="${index}" data-c4-side="right" data-c4-scope="${scope}" aria-label="${escapeHtml(factor)} up"></button>`}
          <div class="c4-label">${escapeHtml(factor)}${crit ? "<small>(Crit)</small>" : ""}</div>
        </div>
      `;
    })
    .join("");
}

function renderDelayDialog() {
  if (!delayModalState) {
    delayDialog.classList.add("hidden");
    return;
  }
  const unit = state?.units.find((entry) => entry.id === delayModalState.unitId);
  if (!unit) {
    delayModalState = null;
    delayDialog.classList.add("hidden");
    return;
  }

  const delayDetails = calculateDelayDetails();
  delayDialog.classList.remove("hidden");
  delayDialogTitle.textContent = delayModalState.kind === "queued" ? "Queued Effect Setup" : delayModalState.kind === "action" ? "Delayed Resolution" : "Reload/Recovery";
  delayDialogTarget.textContent = `${unit.characterName} - ${unit.playerName}`;
  const instantResolution = !delayModalState.editing && delayDetails.rate > 99;
  delayRatePreview.textContent = instantResolution ? "Instant Resolution!" : delayDetails.rate.toFixed(1);
  delayRatePreview.classList.toggle("instant-resolution", instantResolution);
  delayModifierPreview.textContent = delayModifierText(delayDetails);
  delayActionNameWrap.classList.toggle("hidden", delayModalState.kind !== "action" && delayModalState.kind !== "queued");
  delayActionName.value = delayModalState.label;
  confirmDelayDialog.textContent = delayModalState.editing ? "Confirm Changes" : "Confirm Delay";

  delayDialog.querySelectorAll("[data-delay-kind]").forEach((button) => {
    button.classList.toggle("active", button.dataset.delayKind === delayModalState.kind);
    button.disabled = Boolean(delayModalState.editing);
  });

  renderBaseGrid(delayBaseGrid, delayModalState, "delay");
  renderC4Grid(delayC4Grid, delayModalState, "delay");
}

function openDelayDialog(unitId, kind = "timer", requestId = "", existingDelay = null) {
  const unit = state?.units.find((entry) => entry.id === unitId);
  if (!unit) return;
  const settings = delaySettingsFromExisting(existingDelay);
  const resolvedKind = existingDelay?.kind || kind;
  delayModalState = {
    unitId,
    requestId,
    editing: Boolean(existingDelay),
    delayId: existingDelay?.id || "",
    kind: resolvedKind === "queued" ? "queued" : resolvedKind === "action" ? "action" : "timer",
    label: existingDelay?.label || "",
    base: settings.base,
    factors: settings.factors,
  };
  if (delayModalState.kind === "action") delayModalState.label = "Delayed Resolution";
  if (delayModalState.kind === "queued") delayModalState.label = existingDelay?.label || "Launch Queued Effect";
  if (existingDelay?.kind === "action") delayModalState.label = existingDelay.label || "Delayed Resolution";
  if (existingDelay?.kind === "queued") delayModalState.label = existingDelay.label || "Launch Queued Effect";
  renderDelayDialog();
}

function renderQueuedEffectDialog() {
  if (!queuedEffectModalState) {
    queuedEffectDialog.classList.add("hidden");
    return;
  }
  const unit = state?.units.find((entry) => entry.id === queuedEffectModalState.unitId);
  if (!unit) {
    queuedEffectModalState = null;
    queuedEffectDialog.classList.add("hidden");
    return;
  }
  const details = calculateDelayDetailsFor(queuedEffectModalState);
  queuedEffectDialog.classList.remove("hidden");
  queuedEffectTarget.textContent = `${unit.characterName} - ${unit.playerName}`;
  queuedEffectRatePreview.textContent = details.rate.toFixed(1);
  queuedEffectModifierPreview.textContent = delayModifierText(details);
  queuedEffectName.value = queuedEffectModalState.label;
  renderBaseGrid(queuedEffectBaseGrid, queuedEffectModalState, "queued");
  renderC4Grid(queuedEffectC4Grid, queuedEffectModalState, "queued");
}

function openQueuedEffectDialog(pendingDelay) {
  const defaults = defaultDelaySettings();
  queuedEffectModalState = {
    ...defaults,
    pendingDelay,
    unitId: pendingDelay.unitId,
    label: "Missile Impact",
  };
  renderQueuedEffectDialog();
}

function closeQueuedEffectDialog() {
  queuedEffectModalState = null;
  renderQueuedEffectDialog();
}

function handleC4DialogClick(event, modalState, renderFn, scope) {
  if (!modalState) return;
  const scoped = (element) => !element.dataset.c4Scope || element.dataset.c4Scope === scope;
  const baseButton = event.target.closest("[data-delay-base]");
  if (baseButton && scoped(baseButton)) {
    modalState.base = Number(baseButton.dataset.delayBase) || 8;
    renderFn();
    return;
  }
  const critControl = event.target.closest(".c4-control.crit-factor");
  if (critControl && scoped(critControl)) {
    modalState.factors.Execution = modalState.factors.Execution > 0 ? 0 : 1;
    renderFn();
    return;
  }
  const c4Button = event.target.closest("[data-c4-side]");
  if (c4Button && scoped(c4Button)) {
    const factor = c4Factors[Number(c4Button.dataset.c4Index)];
    if (!factor) return;
    if (factor === "Execution") {
      modalState.factors.Execution = modalState.factors.Execution > 0 ? 0 : 1;
      renderFn();
      return;
    }
    const current = modalState.factors[factor] || 0;
    modalState.factors[factor] = c4Button.dataset.c4Side === "left"
      ? Math.max(-4, current - 1)
      : Math.min(4, current + 1);
    renderFn();
  }
}

async function confirmQueuedEffectDialogAction() {
  if (!queuedEffectModalState?.pendingDelay) return;
  const pending = queuedEffectModalState.pendingDelay;
  const queuedDetails = calculateDelayDetailsFor(queuedEffectModalState);
  const queuedEffect = {
    label: queuedEffectName.value.trim() || "Queued Effect",
    rate: queuedDetails.rate,
    settings: settingsFromModalState(queuedEffectModalState),
  };
  queuedEffectModalState = null;
  delayModalState = null;
  renderQueuedEffectDialog();
  renderDelayDialog();
  await action({
    action: "startDelay",
    id: pending.unitId,
    kind: "queued",
    label: pending.label || "Launch Queued Effect",
    rate: pending.rate,
    settings: pending.settings,
    queuedEffect,
  }, "start");
}

function openDelayForUnit(unitId, kind = "timer") {
  if (!delayConsoleAllowed()) return;
  const unit = state?.units.find((entry) => entry.id === unitId);
  const existingDelay = editableDelayFor(unit);
  if (existingDelay) {
    openDelayDialog(unitId, existingDelay.kind, "", existingDelay);
    return;
  }
  if (state?.activeId === unitId && !state.delayRequest) {
    action({ action: "requestDelay", id: unitId, kind, requestedBy: "gm" }, "tap");
    return;
  }
  openDelayDialog(unitId, kind, state?.delayRequest?.unitId === unitId ? state.delayRequest.id : "");
}

function closeDelayDialog({ cancelRequest = false } = {}) {
  const requestId = delayModalState?.requestId;
  delayModalState = null;
  renderDelayDialog();
  if (cancelRequest && requestId && state?.delayRequest?.id === requestId) {
    action({ action: "cancelDelayRequest" }, "tap");
  }
}

async function confirmDelayDialogAction() {
  if (!delayModalState) return;
  const delay = {
    unitId: delayModalState.unitId,
    kind: delayModalState.kind,
    label: (delayModalState.kind === "action" || delayModalState.kind === "queued") ? delayActionName.value.trim() : "",
    rate: calculateDelayRate(),
    settings: currentDelaySettings(),
    editing: delayModalState.editing,
    delayId: delayModalState.delayId,
  };
  if (!delay.editing && delay.kind === "queued") {
    openQueuedEffectDialog(delay);
    return;
  }
  delayModalState = null;
  renderDelayDialog();
  if (delay.editing) {
    await action({
      action: "updateDelay",
      id: delay.unitId,
      delayId: delay.delayId,
      kind: delay.kind,
      label: delay.label,
      rate: delay.rate,
      settings: delay.settings,
    }, "resolve");
    return;
  }
  if (delay.rate > 99) {
    await action({
      action: "instantDelay",
      id: delay.unitId,
      kind: delay.kind,
      label: delay.label,
      settings: delay.settings,
    }, "resolve");
    return;
  }
  await action({
    action: "startDelay",
    id: delay.unitId,
    kind: delay.kind,
    label: delay.label,
    rate: delay.rate,
    settings: delay.settings,
  }, delay.kind === "action" ? "start" : "tap");
}

function hexToRgb(hex) {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#39e58f";
  const value = Number.parseInt(clean.slice(1), 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function stableOffset(value, range) {
  const text = String(value || "");
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) hash = (hash * 31 + text.charCodeAt(index)) % range;
  return hash;
}

function barStyle(unit) {
  const color = unit.color || "#39e58f";
  const rgb = hexToRgb(color);
  const flareLeft = Math.max(8, Math.min(96, pct(unit)));
  return `--bar-color:${color}; --bar-rgb:${rgb.r}, ${rgb.g}, ${rgb.b}; --own-flare-left:${flareLeft}%;`;
}

function ringOrderKey() {
  return `sa-atb-ring-order-${currentRoomCode || "local"}-${mode === "gm" ? "gm" : "player"}`;
}

function loadRingOrder() {
  try {
    const order = JSON.parse(localStorage.getItem(ringOrderKey()) || "[]");
    return Array.isArray(order) ? order : [];
  } catch {
    return [];
  }
}

function saveRingOrder(order) {
  safeLocalStorageSet(ringOrderKey(), JSON.stringify(order));
}

function ringOrderedUnits(units) {
  const remaining = new Map(units.map((unit) => [unit.id, unit]));
  const ordered = [];
  for (const id of loadRingOrder()) {
    const unit = remaining.get(id);
    if (!unit) continue;
    ordered.push(unit);
    remaining.delete(id);
  }
  return [...ordered, ...units.filter((unit) => remaining.has(unit.id))];
}

function setRingOrderFromUnits(units) {
  saveRingOrder(units.map((unit) => unit.id));
}

function shuffleNpcDefaultBag() {
  npcDefaultBag = npcDefaults.slice();
  for (let i = npcDefaultBag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [npcDefaultBag[i], npcDefaultBag[j]] = [npcDefaultBag[j], npcDefaultBag[i]];
  }
}

function nextNpcDefault() {
  if (!npcDefaultBag.length) shuffleNpcDefaultBag();
  return npcDefaultBag.pop() || npcDefaults[0];
}

function previewNpcDefault() {
  if (!npcDefaultBag.length) shuffleNpcDefaultBag();
  return npcDefaultBag[npcDefaultBag.length - 1] || npcDefaults[0];
}

function applyNpcDefaultPreview({ force = false } = {}) {
  if (!gmTeam || gmTeam.value !== "npc") return;
  const next = previewNpcDefault();
  if(!next)return;
  const blank=!gmCharacterName.value.trim();
  if (force || blank) gmCharacterName.value = next.characterName;
  if (force || blank || !gmSpeedRating.value) gmSpeedRating.value = String(next.speed);
  if (force || blank || !gmColor.value) gmColor.value = next.color;
}

function polarPoint(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).polarPoint(...args);}
function describeWedge(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).describeWedge(...args);}
function describeArc(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).describeArc(...args);}
function describeRingSideWall(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).describeRingSideWall(...args);}
function frontDepthForAngle(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).frontDepthForAngle(...args);}
function ringFrontSeamPath(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).ringFrontSeamPath(...args);}
function ringFrontWallSegment(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).ringFrontWallSegment(...args);}
function ringInnerLabel(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).ringInnerLabel(...args);}
function ringInnerLabelSize(...args){return window.SATacticalRingRenderer.geometry(escapeHtml).ringInnerLabelSize(...args);}
function ringDelayPocket(...args){return window.SATacticalRingRenderer.overlays({escapeHtml,delayPercent,commandFor,commandPercent,queuedEffectsFor,queuedEffectPercent}).ringDelayPocket(...args);}
function ringCommandDrain(...args){return window.SATacticalRingRenderer.overlays({escapeHtml,delayPercent,commandFor,commandPercent,queuedEffectsFor,queuedEffectPercent}).ringCommandDrain(...args);}
function ringQueuedEffects(...args){return window.SATacticalRingRenderer.overlays({escapeHtml,delayPercent,commandFor,commandPercent,queuedEffectsFor,queuedEffectPercent}).ringQueuedEffects(...args);}

function ringActionButtons(unit, midAngle) {
  if (mode !== "gm") return "";
  const radians = (midAngle - 90) * (Math.PI / 180);
  const x = 50 + Math.cos(radians) * 51;
  const y = 49 + Math.sin(radians) * 36;
  const id = escapeHtml(unit.id);
  const delayDisabled = !delayConsoleAllowed();
  return `
    <div class="ring-action-cluster" data-unit-id="${id}" style="--ring-action-x:${x.toFixed(2)}%; --ring-action-y:${y.toFixed(2)}%;">
      <button class="ring-action-btn delay-button ${delayDisabled ? "delay-blocked" : ""}" data-action="delay" data-id="${id}" title="${delayDisabled ? "Pause Everything before opening Delay" : "Delay"}" aria-disabled="${delayDisabled ? "true" : "false"}"><span class="delay-label-main">DL</span><span class="delay-label-blocked">DL</span></button>
      <button class="ring-action-btn" data-action="nudge" data-id="${id}" title="${state.pausedForTurn ? "Resolve the active turn before adding ATB" : "Add 5% ATB"}" ${state.pausedForTurn ? "disabled" : ""}>+5</button>
      <button class="ring-action-btn damage" data-action="damage" data-id="${id}" title="Apply Damage - ${Math.max(0, Number(unit.currentHp) || 0)}/${Math.max(1, Number(unit.maximumHp) || 1)} HP">-HP</button>
      <button class="ring-action-btn danger" data-action="remove" data-id="${id}" title="Remove">X</button>
    </div>
  `;
}

function tacticalRingSingleMarkup(units, groupId = "", groupTitle = "", readOnly = false) {
  return window.SATacticalRingRenderer.render({escapeHtml,coreLabel:state.running&&!state.hardPaused?"ATB":"HOLD",mode,myUnitId,ringDrag,ringMovedId,readyCount,activeUnit,hexToRgb,pct,hasAnyDelay,myIconForUnit,delayedActionFor,delayTimerFor,ringActionButtons,ringDelayPocket,ringCommandDrain,ringQueuedEffects,isReady:unit=>unit.atb>=state.threshold&&!hasAnyDelay(unit)},units.length?ringOrderedUnits(units):units,groupId,groupTitle,readOnly);
}

function tacticalRingMarkup(units) {
  const ships = (state?.starships || []).slice(0, 6);
  if (!ships.length) return tacticalRingSingleMarkup(units);
  const assigned = new Set();
  const groups = ships.map((ship) => {
    const shipUnits = units.filter((unit) => unit.location?.starshipId === ship.id);
    shipUnits.forEach((unit) => assigned.add(unit.id));
    return { id: ship.id, title: ship.title || ship.ship?.title || "Unnamed Starship", units: shipUnits };
  });
  const other = units.filter((unit) => !assigned.has(unit.id));
  const rings = groups.map((group) => tacticalRingSingleMarkup(group.units, group.id, group.title));
  if (other.length) rings.push(tacticalRingSingleMarkup(other, "other", "Other"));
  return `<div class="tactical-ring-fleet" data-ring-count="${rings.length}">${rings.join("")}</div>`;
}

function shipScopedLogEntries(shipId, units) {
  const names = units.map((unit) => String(unit.characterName || "").trim().toLowerCase()).filter(Boolean);
  return (state?.log || []).filter((entry) => {
    if (entry.starshipId === shipId || entry.starshipIds?.includes?.(shipId)) return true;
    const text = String(entry.text || "").toLowerCase();
    return names.some((name) => text.includes(name));
  });
}

// Move existing controls, never clone their handlers or clock state. Markers
// restore the surface-combat layout when the encounter has no ships.
const pairedControlOrigins = new Map();
function moveCombatControl(node, destination) {
  if (!node || !destination) return;
  if (!pairedControlOrigins.has(node)) {
    const marker = node.ownerDocument.createComment('combat control origin');
    node.before(marker); pairedControlOrigins.set(node, marker);
  }
  if (node.parentElement !== destination) destination.append(node);
}
function restoreCombatControls() {
  try { window.parent.SACombatRecoveryLayout?.restore(document); } catch {}
  for (const [node, marker] of pairedControlOrigins) marker.after(node);
  document.querySelector('.paired-combat-utilities')?.remove();
}
window.addEventListener('pagehide',()=>{try{window.parent.SACombatRecoveryLayout?.restore(document);}catch{}});
function mountCombatClock(clock) {
  if (!clock) return;
  moveCombatControl(activePanel, clock);
  moveCombatControl(readyCount, activePanel);
  const actions = clock.querySelector('.paired-clock-actions');
  for (const id of ['undoLastTiming','stepTick','resetAll','clearEncounter','exitCombat']) {
    const node = document.getElementById(id);
    if (mode === 'gm') moveCombatControl(node, actions);
    else if (pairedControlOrigins.has(node)) pairedControlOrigins.get(node).after(node);
  }
  if (mode === 'gm') moveCombatControl(gmPanicPause, clock);
}
function mountPairedCombatControls() {
  const columns = unitList.querySelector('.ship-combat-columns');
  if (!columns) return;
  mountCombatClock(columns.querySelector('.paired-combat-clock'));
  if(mode==='gm'){
    let utility=document.querySelector('.paired-combat-utilities');
    if(!utility){utility=document.createElement('section');utility.className='paired-combat-utilities';utility.innerHTML='<div class="paired-combat-utility-left"><div class="paired-combat-recovery"></div></div>';document.getElementById('initiativePanel').after(utility);}
    const left=utility.querySelector('.paired-combat-utility-left'),recovery=utility.querySelector('.paired-combat-recovery');
    const visibility=document.getElementById('surfaceArenaLive');moveCombatControl(visibility,left);if(visibility)left.prepend(visibility);
    moveCombatControl(document.getElementById('gmPanel'),utility);
    try{window.parent.SACombatRecoveryLayout?.mount(recovery);}catch{}
  }
}

function shipCombatColumnsMarkup(units, includeMap=true) {
  const ships = (state?.starships || []).filter(s=>!s.escapedAt&&s.ship?.warpState?.phase!=='traveling').sort((a,b)=>Number(a.controlType==='gm')-Number(b.controlType==='gm'));
  // Wrecks remain on the space map, but are no longer active interiors.
  const viewer = (state.units||[]).find(u=>u.id===myUnitId) || units.find(u=>u.id===myUnitId);
  const occupied = viewer?.location?.starshipId || viewer?.vacuum?.sourceShipId || state.sensorObserverId;
  const captured = new Set((viewer?.hackingSessions||[]).filter(g=>g.connected&&g.control).map(g=>g.targetId));
  const interiors = ships.filter(s=>!s.contactOnly&&!s.destroyedAt&&(mode!=='player'||s.controlType!=='pc'||s.id===occupied||captured.has(s.id)));
  const sideRows={left:0,right:0};
  const emptyActivity=interiors.length===1&&!ships.some(s=>s.contactLevel==='detected')?`<article class="empty-contact-activity"><h2>Combat Activity</h2>${(state.log||[]).slice(-24).reverse().map(entry=>`<p><b>${escapeHtml(entry.at)}</b> ${window.SAHealthDisplay.logMarkup(entry,mode==='gm')}</p>`).join('')}</article>`:'';
  return `<div class="ship-combat-columns" data-single-pc="${mode==='player'&&interiors.length===1}" data-ship-count="${interiors.length}"><div class="shared-interior-controls" aria-label="Shared interior display"></div><div class="paired-combat-clock"><div class="paired-clock-actions"></div></div><div class="combat-space-map">${includeMap?window.SASpaceMap.markup(ships,state.shipPositions):""}</div>${interiors.map((ship,index) => {
    const side=ship.controlType==='gm'?'right':'left';
    const row=sideRows[side]++;
    const shipUnits = units.filter((unit) => unit.location?.starshipId === ship.id);
    const logs = shipScopedLogEntries(ship.id, shipUnits).slice(-18).reverse();
    const title = ship.title || ship.ship?.title || "Unnamed Starship";
    const atb = visualMode === "ring"
      ? tacticalRingSingleMarkup(shipUnits, ship.id)
      : `<div class="ship-lane-bars">${shipUnits.length ? shipUnits.map((unit) => unitCard(unit, { gm: mode === "gm", player: mode === "player" })).join("") : '<p class="empty-location-group">No combatants aboard.</p>'}</div>`;
    return `<article class="ship-combat-lane" data-ship-combat-lane="${escapeHtml(ship.id)}" data-ship-side="${side}" data-ship-row="${row}" style="--pair-row:${row*4+2};--map-row:${row*4+4};--log-row:${row*4+5}"><div class="paired-ship-summary">
      <header class="ship-combat-title"><h2>${escapeHtml(title)}</h2><div data-ship-vitals="${escapeHtml(ship.id)}"></div><div data-ship-distances="${escapeHtml(ship.id)}"></div>${mode==='gm'?`<button type="button" data-damage-ship="${escapeHtml(ship.id)}" title="Apply one incoming hit, including shield reduction">Apply Damage</button><button type="button" class="mini danger" data-remove-combat-ship="${escapeHtml(ship.id)}">Remove from Combat</button>`:''}</header>
      <div class="ship-summary-stats combat-map-stats"></div><div class="ship-crew-status" role="region" tabindex="0" aria-label="Character combat status aboard ${escapeHtml(title)}">${mode==='gm'&&visualMode==='ring'?shipUnits.filter(u=>u.team==='npc').map(u=>`<div class="crew-automation-controls"><strong>${escapeHtml(u.characterName)}</strong> ${npcExertionMarkup(u)} ${automationControlsMarkup(u,true)}</div>`).join(''):''}</div><section class="ship-au-panel" aria-label="Auxiliary power"><div><strong>AU <span data-au-count></span></strong><small data-au-rate></small>${mode === "gm" ? `<button type="button" data-spend-au="${escapeHtml(ship.id)}" title="Spend one AU to resolve a ship action">Spend 1 AU</button>` : ""}</div><progress data-au-meter max="100" value="0" aria-label="Recharge toward one AU"></progress></section></div>
      <div class="ship-lane-atb"><div class="ship-ring-holds">${shipUnits.filter(u=>u.consoleHold).map(u=>`<div class="ship-hold-control">${escapeHtml(u.characterName)}: HOLDING 99% ${mode==='gm'||u.id===myUnitId?`<button type="button" data-resume-console="${escapeHtml(u.id)}">Resume</button>`:''}</div>`).join('')}</div>${atb}</div>
      <section class="ship-lane-log"><header><span>LOG</span><strong>Combat Activity</strong></header><div>${mode==='gm'?(ship.sensorState?.reports||[]).filter(r=>r.pending&&r.lifeScan).map(r=>`<p>${escapeHtml(r.text)} <button type="button" data-sensor-reading="${escapeHtml(r.at)}" data-sensor-ship="${escapeHtml(ship.id)}">Enter Biological Reading</button></p>`).join(''):''}${logs.length ? logs.map((entry) => `<p><b>${escapeHtml(entry.at)}</b> ${window.SAHealthDisplay.logMarkup(entry,mode === "gm")}</p>`).join("") : "<p>No activity aboard this ship yet.</p>"}</div></section>
      <section class="ship-lane-map" data-inline-ship-map="${escapeHtml(ship.id)}"></section>
    </article>`;
  }).join("")}${emptyActivity}</div>`;
}

let shipClockLayout=null,shipClockFontsBound=false;
function syncShipClockHeight(columns,clock){
  if(!shipClockFontsBound){document.fonts?.addEventListener?.('loadingdone',()=>{if(shipClockLayout){shipClockLayout.dirty=true;syncShipClockHeight(shipClockLayout.columns,shipClockLayout.clock);}});shipClockFontsBound=true;}
  if(!columns||!clock||columns.dataset.singlePc==='true'){
    shipClockLayout?.observer?.disconnect();shipClockLayout=null;return;
  }
  if(shipClockLayout?.columns!==columns||shipClockLayout.clock!==clock){
    shipClockLayout?.observer?.disconnect();
    const entry={columns,clock,dirty:true,signature:null,sizes:new WeakMap(),observer:null};shipClockLayout=entry;
    if(typeof ResizeObserver==='function'){
      entry.observer=new ResizeObserver(entries=>{
        let changed=false;
        for(const item of entries){const size=item.contentRect.width+':'+(item.target===clock?item.contentRect.height:'');if(entry.sizes.get(item.target)!==size){entry.sizes.set(item.target,size);changed=true;}}
        if(changed&&shipClockLayout===entry){entry.dirty=true;requestAnimationFrame(()=>{if(columns.isConnected&&shipClockLayout===entry)syncShipClockHeight(columns,clock);});}
      });
      entry.observer.observe(columns);entry.observer.observe(clock);
    }
  }
  const entry=shipClockLayout,lane=columns.querySelector('.ship-lane-atb');
  const signature=clock.innerHTML+'|'+(lane?.className||'')+'|'+innerWidth+'|'+innerHeight;
  if(!entry.dirty&&entry.signature===signature)return;
  entry.dirty=false;entry.signature=signature;
  columns.style.removeProperty('--clock-content-height');
  const style=lane&&getComputedStyle(lane),padding=style?parseFloat(style.paddingTop)+parseFloat(style.paddingBottom):0;
  columns.style.setProperty('--clock-content-height',Math.max(0,clock.offsetHeight-padding)+'px');
}


function renderShipCombatColumns() {
  // A modal interior covers this dashboard; state/turn processing continues outside this renderer.
  if(window.SACombatMap?.isExpandedInteriorOpen?.()){window.SACombatMap.renderInlineMaps();return;}
  // Keep authoritative state and alerts live, but do not rebuild covered interiors.
  try{if(document.hidden||window.frameElement&&!window.frameElement.getClientRects().length)return;}catch{}
  let host=document;try{while(host.defaultView.frameElement&&!host.defaultView.frameElement.hasAttribute('data-explore-perspective'))host=host.defaultView.parent.document;}catch{}
  if(host.querySelector('dialog[open][data-console-owner]')){window.SASpaceMap.refresh?.(state.starships,state.shipPositions,gmKnowledgeObserver());return;}
  const template = document.createElement("template");
  template.innerHTML = shipCombatColumnsMarkup(state.units,false);
  const next = template.content.firstElementChild;
  const current = unitList.querySelector(".ship-combat-columns");
  const keys = (element) => [...element.children].map((lane) => lane.dataset.shipCombatLane).join("|");
  if (!current || keys(current) !== keys(next)) {
    restoreCombatControls();
    unitList.replaceChildren(next);
  } else {
    // Capture scroll positions before any lane changes can invalidate layout.
    const lanes=[],sections=[];
    [...current.children].forEach((lane,index)=>{
      const replacement=next.children[index];
      if(lane.matches('.combat-space-map,.shared-interior-controls,.paired-combat-clock'))return;
      if(lane.classList.contains('empty-contact-activity')){if(lane.innerHTML!==replacement.innerHTML)sections.push({target:lane,html:replacement.innerHTML});return;}
      lanes.push({lane,replacement});
      for(const selector of ['.ship-lane-atb','.ship-lane-log','.ship-crew-status']){
        const target=lane.querySelector(selector),source=replacement.querySelector(selector);
        if(target.innerHTML===source.innerHTML)continue;
        const scroller=selector==='.ship-crew-status'?target:target.querySelector('.ship-lane-bars')||target.querySelector(':scope > div');
        sections.push({target,html:source.innerHTML,selector,scrollTop:scroller?.scrollTop||0});
      }
    });
    for(const {lane,replacement} of lanes){
      for(const key of ['shipSide','shipRow'])if(lane.dataset[key]!==replacement.dataset[key])lane.dataset[key]=replacement.dataset[key];
      if(lane.style.cssText!==replacement.style.cssText)lane.style.cssText=replacement.style.cssText;
    }
    for(const section of sections)window.SALiveDOM.render(section.target,section.html);
    for(const {target,selector,scrollTop} of sections){
      if(!selector)continue;
      const scroller=selector==='.ship-crew-status'?target:target.querySelector('.ship-lane-bars')||target.querySelector(':scope > div');
      if(scroller)scroller.scrollTop=scrollTop;
    }
  }
  mountPairedCombatControls();
  const columns=unitList.querySelector('.ship-combat-columns'),clock=columns?.querySelector('.paired-combat-clock');
  syncShipClockHeight(columns,clock);
  const combatSpaceMap=unitList.querySelector('.combat-space-map');
  const combatSpaceSvg=window.SASpaceMap.update(combatSpaceMap,state.starships,state.shipPositions);
  window.SASpaceMap.mountCamera(combatSpaceSvg,window.SASpaceMap.cameraIdentity('combat'));
  const spaceHeader = unitList.querySelector('.combat-space-map .space-map>header');
  if (spaceHeader && !spaceHeader.querySelector('.combat-inline-space-controls')) {
    const controls = document.createElement('span');
    controls.className = 'combat-inline-space-controls';
    controls.style.display = 'none'; // Cloned enlarged maps keep their own existing toolbar.
    controls.innerHTML = '<button type="button" data-combat-space-zoom=".7" aria-label="Zoom in space map">+</button><button type="button" data-combat-space-zoom="1.4" aria-label="Zoom out space map">-</button><button type="button" data-combat-space-fit>Fit Ships</button>';
    spaceHeader.prepend(controls);
  }
  updateShipAuMeters();
  updateShipHeaders();
  window.SACombatMap?.renderInlineMaps?.(unitList);
}

function updateShipAuMeters() {
  for (const ship of state?.starships || []) {
    const panel = unitList.querySelector(`[data-ship-combat-lane="${CSS.escape(ship.id)}"] .ship-au-panel`);
    if (!panel) continue;
    const meter = ship.auState || { current: 0, maximum: 0, rate: 0, progress: 0 };
    panel.querySelector('[data-au-count]').textContent = `${meter.current} / ${meter.maximum}`;
    const full = meter.current >= meter.maximum;
    panel.querySelector('[data-au-rate]').textContent = meter.maximum ? `${meter.rate}%/sec · ${full ? "Full" : state.hardPaused || !state.running ? "Paused" : "Recharging"}` : "No AU output";
    panel.querySelector('[data-au-meter]').value = full && meter.maximum ? 100 : Number.isFinite(meter.progress)?meter.progress:0;
    const spend = panel.querySelector('[data-spend-au]');
    if (spend) spend.disabled = (meter.available??meter.current) < 1 || spend.dataset.pending === "true";
    let consoles=panel.querySelector('[data-console-operator]');
    if(!consoles){consoles=document.createElement('select');consoles.dataset.consoleOperator=ship.id;consoles.setAttribute('aria-label',`${ship.title} consoles`);panel.firstElementChild.append(consoles);}
    const operators=(state.units||[]).filter(u=>u.location?.starshipId===ship.id&&(mode==='gm'?u.team==='npc':u.id===myUnitId)&&window.SAStationAccess.consoles(state,u).length);
    const options='<option value="">Open console...</option>'+operators.map(u=>`<option value="${escapeHtml(u.id)}">${escapeHtml(u.characterName)}</option>`).join('');
    if(consoles.innerHTML!==options)consoles.innerHTML=options;consoles.hidden=!operators.length;
    if(mode==='player')consoles.hidden=true;
  }
}

let gmKnowledgeObserverId = '';
function gmKnowledgeObserver() {
  if(mode!=='gm')return null;
  const active=state.units.find(u=>u.id===state.activeId&&u.team==='npc');
  const candidates=state.starships.filter(s=>s.controlType==='gm'||state.units.some(u=>u.team==='npc'&&u.location?.starshipId===s.id));
  return candidates.find(s=>s.id===gmKnowledgeObserverId)||candidates.find(s=>s.id===active?.location?.starshipId)||candidates[0]||null;
}
function updateShipHeaders() {
  const ships = state?.starships || [];
  const observer=gmKnowledgeObserver();
  window.SASpaceMap.refresh?.(ships,state.shipPositions,observer);
  window.SASpaceMap.presentKnowledge?.(unitList,ships,observer);
  const mapHeader=unitList.querySelector('.combat-space-map');
  if(mode==='gm'&&mapHeader){
    const knowledgeHost=document.querySelector('.paired-combat-recovery')||mapHeader;
    let label=document.querySelector('[data-knowledge-picker]');
    if(!label){label=document.createElement('label');label.dataset.knowledgePicker='';label.textContent='NPC knowledge: ';const select=document.createElement('select');select.setAttribute('aria-label','NPC knowledge observer');label.append(select);select.onchange=()=>{gmKnowledgeObserverId=select.value;updateShipHeaders();};}
    if(label.parentElement!==knowledgeHost)knowledgeHost.append(label);
    const select=label.querySelector('select'),choices='<option value="">Active NPC ship (automatic)</option>'+ships.filter(s=>s.controlType==='gm'||state.units.some(u=>u.team==='npc'&&u.location?.starshipId===s.id)).map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`).join('');
    if(select.innerHTML!==choices)select.innerHTML=choices;select.value=gmKnowledgeObserverId;
  }
  for (const ship of ships) {
    const header = unitList.querySelector(`[data-ship-vitals="${CSS.escape(ship.id)}"]`);
    if (!header) continue;
    const unknown=Boolean(observer&&ship.id!==observer.id&&observer.sensorState?.contacts?.[ship.id]?.level!=='detected');
    const title=ship.title || ship.ship?.title || 'Unnamed Starship';
    header.parentElement.querySelector('h2').textContent=title+(unknown?' (unknown)':'');
    header.closest('.ship-combat-lane')?.classList.toggle('gm-unknown-ship',unknown);
    let knowledge=header.parentElement.querySelector('[data-npc-knowledge]');
    if(!knowledge){knowledge=document.createElement('small');knowledge.dataset.npcKnowledge='';header.parentElement.append(knowledge);}
    knowledge.hidden=!observer||ship.id===observer.id;
    knowledge.textContent=observer?`${observer.title}: ${unknown?'not identified':'ship identified'} / Interior SICs: ${window.SAShipSensors.analysis(observer,ship.id)?'ANALYZED':'UNKNOWN'}`:'';
    let range=header.parentElement.querySelector('[data-sensor-range]');
    if(!range){range=document.createElement('small');range.dataset.sensorRange='';header.parentElement.append(range);}
    const sensor=window.SAShipSensors.installed(ship);
    range.textContent=sensor?`Sensors ${sensor.range} Units / Passive search ${sensor.range*2} Units`:'';
    let defense=header.parentElement.querySelector('[data-ship-defense]');
    if(!defense){defense=document.createElement('strong');defense.dataset.shipDefense='';header.after(defense);}
    defense.textContent=`DEFENSE ${Number.isFinite(ship.defenseScore)?Number(ship.defenseScore.toFixed(2)):'Unknown'}${ship.evasionRemaining>0?` / EVADING ${Math.ceil(ship.evasionRemaining)}s`:''}`;
    const hullMax = Number(ship.maximumHullHp ?? ship.ship?.maximumHullHp ?? ship.ship?.gridCells?.length) || 0;
    const hull = Number(ship.currentHullHp ?? ship.ship?.currentHullHp ?? hullMax) || 0;
    const shieldMax = Number(ship.maximumShieldHp ?? ship.ship?.maximumShieldHp) || 0;
    const shield = Number(ship.currentShieldHp ?? ship.ship?.currentShieldHp ?? shieldMax) || 0;
    header.innerHTML = window.SAHealthDisplay.hull(ship, mode === "gm") + window.SAHealthDisplay.shields(ship, mode === "gm");
    const distances = unitList.querySelector(`[data-ship-distances="${CSS.escape(ship.id)}"]`);
    const nav=ship.navigation;
    distances.textContent = [nav && nav.phase !== 'stopped' ? `${nav.phase === 'drift' ? 'Drifting' : 'Moving'}: ${nav.speed} Units / 12 sec` : '',...window.SAShipDistances.pairs(ships.filter(s=>!s.isMissile), state.shipDistances).filter(pair => pair.a === ship.id || pair.b === ship.id).map(pair => `${ships.find(other => other.id === (pair.a === ship.id ? pair.b : pair.a))?.title}: ${Number(pair.units.toFixed(1))} Units`)].filter(Boolean).join(" · ");
  }
}

function iconStore() {
  try {
    return JSON.parse(window.SABrowserStorage.local.getItem("sa-atb-character-icons") || "{}");
  } catch {
    return {};
  }
}

async function imageFileToIconDataUrl(file) {
  if (!file || !String(file.type || "").startsWith("image/")) return "";
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", reject, { once: true });
      image.src = objectUrl;
    });
    if (!image.naturalWidth || !image.naturalHeight) return "";

    let size = ICON_MAX_SIZE;
    while (size >= 96) {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) return "";
      context.fillStyle = "#08111f";
      context.fillRect(0, 0, size, size);
      const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", ICON_JPEG_QUALITY);
      if (dataUrl.length <= ICON_STORAGE_LIMIT || size === 96) return dataUrl;
      size = Math.floor(size * 0.75);
    }
  } catch {
    return "";
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
  return "";
}

function saveIconForCharacter(name, dataUrl) {
  const key = String(name || "").trim().toLowerCase();
  if (!key || !dataUrl || dataUrl.length > ICON_STORAGE_LIMIT) return false;
  const icons = iconStore();
  icons[key] = dataUrl;
  if (safeLocalStorageSet("sa-atb-character-icons", JSON.stringify(icons))) return true;
  return safeLocalStorageSet("sa-atb-character-icons", JSON.stringify({ [key]: dataUrl }));
}

function iconForCharacter(name) {
  const key = String(name || "").trim().toLowerCase();
  return key ? iconStore()[key] || "" : "";
}

function myIconForUnit(unit) {
  if (!unit || unit.id !== myUnitId) return "";
  return selectedCharacterIcon || iconForCharacter(unit.characterName);
}

function setActionLogEnabled(enabled) {
  playerActionLogEnabled = Boolean(enabled);
  safeLocalStorageSet("sa-atb-action-log-enabled", playerActionLogEnabled ? "on" : "off");
  if (playerActionLogToggle) playerActionLogToggle.checked = playerActionLogEnabled;
}

function setConnected(isConnected, message) {
  connectionStatus.classList.toggle("connected", isConnected);
  connectionStatus.classList.toggle("disconnected", !isConnected);
  connectionStatus.textContent = isConnected
    ? "Connected."
    : message || "Cannot reach the ATB room server. Start the server launcher, then refresh this page.";
}

function defeatSequenceActive() {
  return Date.now() < defeatSequenceUntil;
}

function beginDefeatSequence() {
  defeatSequenceUntil = Math.max(defeatSequenceUntil, Date.now() + DEFEAT_SEQUENCE_MS);
  hideActionSheet();
  closeTurnPanel();
  if (embeddedPlayer && window.parent !== window) {
    window.parent.postMessage({
      type: "sa-combat-defeat-sequence",
      duration: Math.max(0, defeatSequenceUntil - Date.now()),
    }, window.location.origin);
  }
  clearTimeout(defeatSequenceTimer);
  defeatSequenceTimer = window.setTimeout(() => {
    defeatSequenceTimer = null;
    render();
  }, Math.max(0, defeatSequenceUntil - Date.now()) + 30);
}

function receiveState(nextState, { force = false, streamReset = false } = {}) {
  if(startupParams.has('practice'))return;
  if (!nextState) return false;
  if (nextState.accessRole === 'spectator' && ['gm', 'player'].includes(mode)) {
    setConnected(false, mode === 'gm' ? 'Campaign access expired. Reopen this campaign with your GM code.' : 'Campaign access expired. Unlock your character again.');
    return false;
  }
  const newEpoch = state?.stateEpoch && nextState.stateEpoch && state.stateEpoch !== nextState.stateEpoch;
  // Only a fresh snapshot from the current stream may change server epochs.
  // An old in-flight HTTP response must not roll a reconnected client back.
  if (newEpoch && !streamReset) return false;
  if (!newEpoch && !force && state?.revision && nextState.revision && nextState.revision < state.revision) return false;

  if (embeddedPlayer) {
    const unit = nextState.units.find((entry) => entry.characterId === campaignCharacterId);
    myUnitId = unit?.id || "";
    if (myUnitId) safeLocalStorageSet("sa-atb-unit-id", myUnitId);
    else removeCombatSessionKey("sa-atb-unit-id");
  } else if (mode === "player" && nextState.encounterEndedAt && nextState.encounterEndedAt !== state?.encounterEndedAt) {
    const campaignCode = nextState.roomCode || currentRoomCode;
    forgetSavedRoom();
    safeLocalStorageSet("sa-atb-mode", "welcome");
    const characterQuery = campaignCharacterId ? `&character=${encodeURIComponent(campaignCharacterId)}` : "";
    window.location.replace(`character.html?campaign=${encodeURIComponent(campaignCode)}${characterQuery}`);
    return false;
  }

  if(state&&nextState.combatReset?.id&&nextState.combatReset.id!==state.combatReset?.id){
    lastCombatPromptKey='';gmNpcPromptSignature='';gmForcedDefenseEntry=false;gmForcedAttackEntry='';
    delayModalState=null;queuedEffectModalState=null;pendingActionLog=null;
    clearTimeout(damageAlertTimer);clearTimeout(actionLogTimeout);
    window.SADialogReset?.broadcast(nextState.combatReset);
  }
  const previousUnits = new Map((state?.units || []).map((unit) => [unit.id, unit]));
  const newlyDefeated = (nextState.units || []).filter((unit) => unit.defeatedAt && !previousUnits.get(unit.id)?.defeatedAt);
  state = nextState;
  window.SALandingApproval?.update(state,mode,action);

  window.SAShipNavigationUI?.observe(state);
  if (newlyDefeated.length) {
    if (mode === "player") beginDefeatSequence();
    const defeatedIds = new Set(newlyDefeated.map((unit) => unit.id));
    window.setTimeout(() => {
      const defeatedStillVisible = (state?.units || []).some((unit) => defeatedIds.has(unit.id) && unit.defeatedAt);
      if (mode !== "welcome" && defeatedStillVisible) playDefeatTone();
    }, DEFEAT_FLASH_DELAY_MS);
  }
  render();
  window.dispatchEvent(new CustomEvent("sa-combat-state", { detail: { state, mode, myUnitId } }));
  if(embeddedPlayer&&parent!==window){
    const positions={encounterEndedAt:state.encounterEndedAt,units:state.units.map(u=>({id:u.id,team:u.team,characterId:u.characterId,characterName:u.characterName,color:u.color,currentHp:u.currentHp,location:u.location}))},key=JSON.stringify(positions);
    if(key!==lastLocationMessage){lastLocationMessage=key;parent.postMessage({type:'sa-encounter-view',state:positions},location.origin);}
  }
  return true;
}

async function action(payload, soundName = "tap", {throwOnError=false} = {}) {
  if(payload.action==='addUnit'&&mode==='gm'&&state?.starships?.length){
    const location=await window.SACombatMap.chooseStartingLocation(state,payload.location?.starshipId,payload.characterName);
    if(!location)return state;
    payload={...payload,location};
  }
  let response;
  try {
    response = await fetch("/api/action", {
      method: "POST",
      signal:AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        roomCode: currentRoomCode,
        expectedEncounterId:state?.encounterId,
        expectedCombatResetId:state?.combatReset?.id||'',
        gmToken: mode === "gm" ? gmCampaignToken : undefined,
        characterToken: mode === "player" || payload.controlledBy === "player" ? campaignCharacterToken : undefined,
        characterId: payload.characterId || (mode === "player" ? campaignCharacterId : undefined),
      }),
    });
  } catch {
    setConnected(false, "Cannot reach the ATB room server. Check the connection, then try again.");
    if (throwOnError) throw new Error("Connection lost. Check the ship's current order before retrying.");
    return state;
  }
  if (!response.ok) {
    const failure = await response.json().catch(()=>null);
    if (response.status === 404) {
      setConnected(false, "The encounter is temporarily unavailable. Your current view is preserved; reconnect or use campaign recovery.");
    } else {
      setConnected(true);
      connectionStatus.textContent = failure?.error || "That action is unavailable. Your encounter is still connected.";
    }
    if (throwOnError) {const error=new Error(failure?.error || "The action could not be completed. Check that this is still the pilot's turn.");error.status=response.status;throw error;}
    return state;
  }
  try {
    const nextState = await response.json();
    // A slow action response must not replace a newer live encounter update.
    if (Array.isArray(nextState?.units)) receiveState(nextState);
  } catch {
    setConnected(false, "The ATB room server sent an unreadable response. Try again.");
    if (throwOnError) throw new Error("The response was interrupted. Check the ship's current order before retrying.");
    return state;
  }
  if (mode === "gm") playGmSound(soundName);
  return state;
}

window.SACombatBridge = {
  campaignMapContext:()=>campaignState,
  mountCombatClock,
  // The dashboard receives only this viewer's already-filtered combat record.
  shipDashboardData: id => {
    const record=state?.starships?.find(s=>s.id===id&&!s.contactOnly&&!s.escapedAt);
    if(!record)return null;
    return {record,campaign:{starships:[record],characters:campaignState?.characters||[],shipCredits:campaignState?.shipCredits}};
  },
  canLeaveAtmosphere:shipId=>Boolean(state?.practice&&campaignState?.starmaps?.party&&!campaignState.starmaps.party.transport&&campaignState.starmaps.launchableShipIds?.includes(shipId)&&campaignState.starmaps.localPositions?.[shipId]?.phase==='surface'&&!campaignState.starmaps.localJourneys?.[shipId]),
  leaveAtmosphere:async shipId=>{const p=campaignState?.starmaps?.localPositions?.[shipId];if(!p)throw Error('The ship is no longer on this planet.');const response=await campaignRequest('/api/campaign/v03/starmap',{method:'POST',body:JSON.stringify({code:currentRoomCode,token:mode==='gm'?gmCampaignToken:campaignCharacterToken,kind:'leavePlanet',receipt:crypto.randomUUID(),mapId:p.mapId,starId:p.starId,planetId:p.planetId,shipId})});if(response.campaign)receiveCampaignUpdate(response.campaign);return response;},
  crewLogRequest:body=>campaignRequest('/api/campaign/crew-log',{method:'POST',body:JSON.stringify({...body,code:currentRoomCode,token:mode==='gm'?gmCampaignToken:campaignCharacterToken})}),
  setShipColor:(shipId,color)=>action({action:'setShipColor',shipId,color},'tap'),
  surveillanceRequest:body=>campaignRequest('/api/campaign/starship/surveillance',{method:'POST',body:JSON.stringify({...body,code:currentRoomCode,token:mode==='gm'?gmCampaignToken:campaignCharacterToken,characterId:mode==='player'?campaignCharacterId:body.characterId})}),
  fieldUtilityRequest:async body=>{
    if(!state?.practice&&!['inspect','airlock-inspect','airlock-dock'].includes(body.kind))return action({...body,action:'utilityCommand'},'resolve',{throwOnError:true});
    const response=await campaignRequest('/api/campaign/starship/field-utility',{method:'POST',body:JSON.stringify({...body,starshipId:body.starshipId||state.units.find(u=>u.id===body.id)?.location?.starshipId,code:currentRoomCode,token:mode==='gm'?gmCampaignToken:campaignCharacterToken,characterId:body.characterId||(mode==='player'?campaignCharacterId:undefined)})});
    if(response.campaign)receiveCampaignUpdate(response.campaign);return response;
  },
  crewRoomRequest:async body=>{
    if(!state?.practice&&body.kind!=='inspect')return action({...body,action:body.jobId&&!String(body.kind).startsWith('fabricate-')&&!String(body.kind).startsWith('extract-')?'crewRoomResolve':'crewRoomCommand'},'resolve',{throwOnError:true});
    const response=await campaignRequest('/api/campaign/starship/crew-room',{method:'POST',body:JSON.stringify({...body,code:currentRoomCode,token:mode==='gm'?gmCampaignToken:campaignCharacterToken,characterId:body.characterId||(mode==='player'?campaignCharacterId:undefined)})});
    if(response.campaign)receiveCampaignUpdate(response.campaign);return response;
  },
  transitAction: async body=>{
    if(state?.practice){
      const response=await campaignRequest('/api/campaign/starship/transit',{method:'POST',body:JSON.stringify({...body,code:currentRoomCode,token:campaignCharacterToken,characterId:campaignCharacterId})});
      receiveCampaignUpdate(response.campaign);return response;
    }
    const response=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),body:JSON.stringify({...body,action:'transitCommand',roomCode:currentRoomCode,gmToken:mode==='gm'?gmCampaignToken:undefined,characterToken:mode==='player'?campaignCharacterToken:undefined,characterId:mode==='player'?campaignCharacterId:undefined})});
    const value=await response.json();if(!response.ok)throw Error(value.error||'Transit command failed.');
    if(value.roomCode)receiveState(value);return value.result?value:{result:{ok:true}};
  },
  action: async (...args)=>{
    if(!state?.practice)return action(...args);
    const body=args[0],unit=state.units.find(u=>u.id===body.id);
    const route=body.action==='weaponCommand'&&body.kind==='unload-missiles'?'unload':{shipMaintenance:'power',operateCombatDoor:'door',operateAirlock:body.landedAction?'landed-airlock':'airlock'}[body.action];if(!route)throw new Error('Combat actions are unavailable outside combat.');
    const response=await campaignRequest('/api/campaign/starship/'+route,{method:'POST',body:JSON.stringify({...body,starshipId:unit.location.starshipId,code:currentRoomCode,token:mode==='gm'?gmCampaignToken:campaignCharacterToken,characterId:unit.characterId||campaignCharacterId})});
    receiveCampaignUpdate(response.campaign);return response;
  },
  utilityAction: async body=>{
    if(!state?.practice)return action({...body,action:'utilityCommand'},'resolve',{throwOnError:true});
    const response=await campaignRequest('/api/campaign/starship/utility',{method:'POST',body:JSON.stringify({...body,code:currentRoomCode,token:campaignCharacterToken,characterId:campaignCharacterId})});
    receiveCampaignUpdate(response.campaign);return response;
  },
  delayIcon: c4IconMarkup,
  resumeAudio,
  alertSound:()=>{if(!window.SACombatBridge.soundEnabled()||document.hidden)return;try{tone(880,0,.16,.08,'sine');tone(1175,.18,.16,.08,'sine');tone(880,.36,.2,.08,'sine');}catch{}},
  startEngineCharge,
  consoleTick: () => {
    if ((mode === 'gm' ? gmSoundsMuted : !alertsEnabled) || document.hidden) return;
    try { window.SAAudioMix.consoleTick(ensureAudio(),activeGmAudioNodes); } catch {}
  },
  soundEnabled: () => mode === 'gm' ? !gmSoundsMuted : alertsEnabled,
  soundIcon: () => gmMuteSound.innerHTML,
  toggleSound: () => gmMuteSound.click(),
  pilotRings: () => (state?.starships || []).filter(ship=>!ship.contactOnly&&(!state.practice||state.units.some(u=>u.location?.starshipId===ship.id))).map(ship => ship.analyzedContact&&!ship.lifeScanKnown
    ? `<section class="tactical-ring-group"><h3>${escapeHtml(ship.title)}</h3><p>Life Scan required for crew timeline.</p></section>`
    : tacticalRingSingleMarkup(state.units.filter(unit => unit.location?.starshipId === ship.id), ship.id, ship.title, true)).join(''),
  state: () => state,
  mode: () => mode,
  myUnitId: () => myUnitId,
  confirmGmPlayerAction: (unit, kind) => {
    if (mode !== "gm" || unit?.team !== "pc") return true;
    const label = String(kind || "action").replace(/([A-Z])/g, " $1").toLowerCase();
    return confirm(`Act for ${unit.characterName || unit.playerName || "this player"}?\n\nThis will use ${label} on the player's turn.`);
  },
  requestRender: ()=>{if(state?.practice){setTimeout(()=>{let doc=document;try{while(doc.defaultView.frameElement&&!doc.defaultView.frameElement.hasAttribute('data-explore-perspective'))doc=doc.defaultView.parent.document;}catch{}if(!doc.querySelector('dialog[data-operator-id][open]')&&!window.SAUtilityConsoleUI?.isOpen())parent.postMessage({type:'sa-close-console-preview'},location.origin);},300);}else render();},
};

function setMode(next) {
  mode = next;
  safeLocalStorageSet("sa-atb-mode", mode);
  render();
}

function setVisualMode(next) {
  visualMode = next === "ring" ? "ring" : "bars";
  if (state?.starships?.length) shipVisualMode = visualMode;
  else surfaceVisualMode = visualMode;
  safeLocalStorageSet(state?.starships?.length ? 'sa-atb-ship-visual' : 'sa-atb-surface-visual', visualMode);
  render();
}

function setRoom(nextState) {
  state = nextState;
  currentRoomCode = state.roomCode;
  safeLocalStorageSet("sa-atb-room-code", currentRoomCode);
  if (!startupParams.has('practice')) {
    connectEvents();
    connectCampaignEvents();
  }
}

function encounterStateUrl(code = currentRoomCode) {
  return `/api/state?room=${encodeURIComponent(code)}&token=${encodeURIComponent(mode === 'gm' || embeddedGm ? gmCampaignToken : campaignCharacterToken)}`;
}

function connectEvents() {
  if (events) events.close();
  if (!currentRoomCode || window.SAExploreSession?.active()===false) return;
  let streamState=null;
  events = new EventSource(`/events?delta=1&room=${encodeURIComponent(currentRoomCode)}&unit=${encodeURIComponent(myUnitId || "")}&token=${encodeURIComponent(mode === 'gm' || embeddedGm ? gmCampaignToken : campaignCharacterToken)}`);
  const source = events;
  events.addEventListener("state", (event) => {
    if (events !== source) return;
    setConnected(true);
    streamState=JSON.parse(event.data);
    receiveState(streamState, { streamReset: true });
  });
  events.addEventListener('state-delta',event=>{
    if (events !== source) return;
    try{streamState=window.SACombatWire.apply(streamState,JSON.parse(event.data));}
    catch{connectEvents();return;}
    setConnected(true);receiveState(streamState);
  });
  events.addEventListener("error", () => {
    if (events !== source) return;
    setConnected(false, "Cannot reach this ATB room. It may have expired or the server may be waking up.");
    verifySavedRoomStillExists();
  });
}

async function verifySavedRoomStillExists() {
  if (!currentRoomCode || mode === "welcome" || mode === "roomJoin") return;
  try {
    const response = await fetch(encounterStateUrl());
    if (response.status === 404) {
      setConnected(false, "The encounter is temporarily unavailable. Your current view is preserved; reconnect or use campaign recovery.");
      return;
    }
    if (response.ok && !events) {
      setRoom(await response.json());
      render();
    }
  } catch {
    // Keep the current screen during brief network wake-ups; the visible warning is enough.
  }
}

async function keepRoomAwake() {
  if (mode !== "gm" || !currentRoomCode) return;
  try {
    const response = await fetch(`/api/keep-alive?room=${encodeURIComponent(currentRoomCode)}&token=${encodeURIComponent(gmCampaignToken)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (response.status === 404) {
      setConnected(false, "The encounter is temporarily unavailable. Your current view is preserved; reconnect or use campaign recovery.");
      return;
    }
    if (!response.ok) {
      setConnected(false, "Trying to keep the ATB room awake...");
      return;
    }
    receiveState(await response.json());
    setConnected(true);
  } catch {
    setConnected(false, "Trying to keep the ATB room awake...");
  }
}


function openGmNpcAttackDialog() {
  const attacker = activeUnit();
  if (mode !== "gm" || !attacker || attacker.team !== "npc" || state?.attackResolution) return;
  const attackerShip = String(attacker.location?.starshipId || "");
  const targets = state.units.filter((entry) => {
    if (entry.id === attacker.id) return false;
    const targetShip = String(entry.location?.starshipId || "");
    return attackerShip || targetShip ? Boolean(attackerShip && attackerShip === targetShip) : true;
  });
  if (!targets.length) { alert("Add a target to the encounter first."); return; }
  gmNpcAttackActor.textContent = attacker.characterName;
  const meleeWeapon=window.SACombatRules?.heldWeapon(attacker);
  const visibleTargets=targets.filter(t=>window.SACombatArena?.canTarget(state,attacker,t)!==false&&(meleeWeapon?.category!=='melee'||window.SACombatRules.meleeTargetAllowed(state,attacker,t,meleeWeapon)));
  if(!visibleTargets.length){alert('No eligible targets are in reach and line of sight. Move closer or open the door first.');return;}
  gmNpcAttackTarget.innerHTML = visibleTargets.map((entry) => `<option value="${escapeHtml(entry.id)}">${escapeHtml(entry.characterName)} (${entry.team === "pc" ? "PC" : entry.allyNpc ? "ALLY NPC" : "NPC"})</option>`).join("");
  gmNpcAttackName.value = "NPC attack";
  const updateDistance=()=>{const defender=state.units.find(u=>u.id===gmNpcAttackTarget.value),distance=window.SACombatRules?.mappedDistance(state,attacker,defender);gmNpcAttackDistance.readOnly=distance!==null&&distance!==undefined;gmNpcAttackDistance.value=distance==null?'1':String(Math.round(distance*100)/100);};
  gmNpcAttackTarget.onchange=updateDistance;updateDistance();
  gmNpcAttackDamage.value = "2D6";
  gmNpcAttackModifier.value = "0";
  gmNpcCalledShot.checked = false;
  const smoke = state?.areaEffects?.find((entry) => entry.kind === "smoke" && Number(entry.penalty) > 0);
  gmNpcSmokeWrap.hidden = !smoke;
  gmNpcSmokeAffected.checked = Boolean(smoke);
  gmNpcSmokePenaltyText.textContent = smoke ? `Apply -${smoke.penalty} if this attack crosses its 6-unit smoke zone.` : "";
  gmNpcAttackDialog.classList.remove("hidden");
}

function closeGmNpcAttackDialog() {
  gmNpcAttackDialog.classList.add("hidden");
}

function openGmDamageDialog(unitId) {
  const targetUnit = state?.units.find((entry) => entry.id === unitId);
  if (!targetUnit || mode !== "gm") return;
  gmDamageTargetId = unitId;
  gmDamageShipId = ""; configureGmDamageType(false);
  gmDamageTarget.textContent = `${targetUnit.characterName}${targetUnit.currentHp === null || targetUnit.currentHp === undefined ? "" : ` - HP ${targetUnit.currentHp}/${targetUnit.maximumHp}`}`;
  gmDamageAmount.value = "";
  gmDamageSource.value = activeUnit()?.team === "npc" ? `${activeUnit().characterName} attack` : "NPC attack";
  if (gmDamageRanged) gmDamageRanged.checked = false;
  gmDamageNote.textContent = `Enter damage after critical multipliers. ${targetUnit.characterName}'s Damage Reduction ${Number(targetUnit.damageReduction) || 0} will be applied automatically.`;
  gmDamageDialog.classList.remove("hidden");
  const panel = gmDamageDialog.querySelector(".combat-action-panel");
  if (panel) panel.scrollTop = 0;
  setTimeout(() => gmDamageAmount.focus(), 40);
}

function configureGmDamageType(shipMode) {
  let label=gmDamageForm.querySelector('[data-ship-damage-type-label]');
  if(!label){label=document.createElement('label');label.dataset.shipDamageTypeLabel='';label.innerHTML='Damage Type<select data-ship-damage-type><option value="untyped">Standard / Other</option><option value="laser">Laser</option><option value="heat">Heat</option><option value="ballistic">Ballistic</option></select>';gmDamageSource.closest('label').before(label);}
  label.hidden=!shipMode;gmDamageSource.closest('label').hidden=shipMode;if(gmDamageRanged)gmDamageRanged.closest('label').hidden=shipMode;
  gmDamageDialog.querySelector('h2').textContent=shipMode?'Apply Ship Damage':'Apply Damage';
}
function openGmShipDamageDialog(shipId) {
  const ship=state?.starships.find(entry=>entry.id===shipId);if(mode!=='gm'||!ship)return;
  gmDamageTargetId='';gmDamageShipId=shipId;configureGmDamageType(true);
  gmDamageTarget.textContent=ship.title;gmDamageAmount.value='1';gmDamageForm.querySelector('[data-ship-damage-type]').value='untyped';
  gmDamageNote.textContent='One incoming hit before shield reduction. A shield absorbs the hit without overflow. Heat and Laser Resistance apply only if damage reaches Hull.';
  gmDamageDialog.classList.remove('hidden');setTimeout(()=>gmDamageAmount.focus(),40);
}
function closeGmDamageDialog() {
  gmDamageTargetId = "";
  gmDamageShipId = "";
  gmDamageDialog.classList.add("hidden");
}

function notifyDamageIfNeeded() {
  if (mode !== "player" || !state || !myUnitId) return;
  const mine = state.units.find((entry) => entry.id === myUnitId);
  const report = mine?.damageEvent;
  if (!report?.id || report.id === lastDamageAlertId) return;
  if (Date.now() - Number(report.createdAt || 0) > 30000) {
    lastDamageAlertId = report.id;
    return;
  }
  lastDamageAlertId = report.id;
  playerDamageAlert.querySelector("strong").textContent = `${Number(report.applied) || 0} HP DAMAGE`;
  playerDamageAlert.querySelector("small").textContent = report.currentHp === null || report.currentHp === undefined
    ? `${report.source || "Combat damage"} - tap to dismiss`
    : `${report.source || "Combat damage"} - HP ${report.currentHp}/${report.maximumHp}`;
  playerDamageAlert.classList.remove("hidden");
  if (alertsEnabled) playInterruptedBuzz();
  clearTimeout(damageAlertTimer);
  damageAlertTimer = setTimeout(() => playerDamageAlert.classList.add("hidden"), 6500);
}

function npcHeartStates(unit) {
  const maximum = Math.max(1, Number(unit?.maximumHp) || 1);
  const current = Math.max(0, Math.min(maximum, Number(unit?.currentHp) || 0));
  const segments = current <= 0 ? 0 : Math.min(6, Math.ceil((current / maximum) * 6));
  return [0, 1, 2].map((heart) => {
    const filled = Math.max(0, Math.min(2, segments - heart * 2));
    return filled === 2 ? "full" : filled === 1 ? "half" : "empty";
  });
}

function npcHealthMarkup(unit, { gm = false } = {}) {
  if(unit?.shipAi)return '<small>Digital crew / bridge station</small>';
  if (!unit || unit.currentHp === null || unit.currentHp === undefined || unit.maximumHp === null || unit.maximumHp === undefined) return "";
  const hearts = npcHeartStates(unit)
    .map((stateName) => '<span class="npc-heart ' + stateName + '" aria-hidden="true">&#9829;</span>')
    .join("");
  const exact = gm && unit.team === "npc"
    ? '<button class="npc-hp-exact" type="button" data-action="npcHp" data-id="' + escapeHtml(unit.id) + '" title="Edit Current and Maximum HP">' + Math.max(0, Number(unit.currentHp) || 0) + '/' + Math.max(1, Number(unit.maximumHp) || 1) + ' HP</button>'
    : gm || unit.id === myUnitId ? `<small>${Math.max(0, Number(unit.currentHp) || 0)}/${Math.max(1, Number(unit.maximumHp) || 1)} HP</small>` : "";
  return '<span class="npc-health" aria-label="Combatant health">' + hearts + exact + window.SAHealthDisplay.personalProtection(unit,gm||unit.id===myUnitId) + '</span>';
}

function npcExertionMarkup(unit){
  if(unit?.team!=='npc'||unit.shipAi)return '';
  return `<button type="button" class="npc-combat-stat" data-action="npcStat" data-id="${escapeHtml(unit.id)}" data-field="exertionCurrent" data-range="0,${unit.exertionMax??0}" title="Edit Current Exertion">Exertion=${unit.exertionCurrent??0}/${unit.exertionMax??0}</button>${unit.frozenSeconds>0&&Number(unit.exertionCurrent)>0&&(!unit.automationMode||unit.automationMode==='off')?`<button type="button" data-action="npcRecovery" data-id="${escapeHtml(unit.id)}">Spend 1 Exertion: cancel a recovery cycle</button>`:''}`;
}
function npcCombatStatsMarkup(unit, { gm = false } = {}) {
  if(unit?.shipAi)return '<div class="npc-combat-stats">All attributes 2D6 / all skills 1.0</div>';
  if (!gm || unit?.team !== "npc") return "";
  const weapon = (unit.weapons || []).find((entry) => entry.inventoryId === unit.heldWeaponId);
  const weaponOptions = npcWeaponCatalog.filter((entry) => ["ranged", "melee"].includes(entry.category)).map((entry) =>
    `<option value="${escapeHtml(entry.id)}" ${entry.id === weapon?.weaponId ? "selected" : ""}>${escapeHtml(entry.id === "unarmed" ? "(Unarmed)" : entry.name)}</option>`
  ).join("");
  const value = (number) => Number(number).toFixed(Number(number) % 1 ? 1 : 0);
  const statButton = (field, prefix, number, suffix, range, label) => `<button type="button" class="npc-combat-stat" data-action="npcStat" data-id="${escapeHtml(unit.id)}" data-field="${field}" data-range="${range}" title="Edit ${label}">${prefix}${value(number)}${suffix}</button>`;
  return `<div class="npc-combat-stats">
    <span>Phys=</span>${statButton("physicalAttribute", "", unit.physicalAttribute, "a", "2,20", "Physical Attribute")}<span>/</span>${statButton("physicalSkill", "+", unit.physicalSkill, "", "0,4", "Physical Skill")}
    <span>Men=</span>${statButton("mentalAttribute", "", unit.mentalAttribute, "a", "2,20", "Mental Attribute")}<span>/</span>${statButton("mentalSkill", "+", unit.mentalSkill, "", "0,4", "Mental Skill")}
    ${statButton("moveSpeed", "Move=", unit.moveSpeed, "", "1,30", "Move Speed")}
    ${npcExertionMarkup(unit)}
    <label class="npc-held-weapon"><span>Held=</span><select data-action="npcWeapon" data-id="${escapeHtml(unit.id)}">${weaponOptions}</select></label>
  </div>`;
}
function automationControlsMarkup(unit,gm){return gm&&unit.team==='npc'?`${unit.automationNotice?`<small>${escapeHtml(unit.automationNotice)}</small> `:''}${unit.automationSuspended?'<small>Automation paused after Undo</small> ':''}<button type="button" data-action="automation" data-id="${escapeHtml(unit.id)}">${unit.shipAi?'Automation Off':unit.automationSuspended?'Resume Automation':unit.automationMode&&unit.automationMode!=='off'?'Automation Off':'Automate NPC'}</button>${unit.shipAi?`<button type="button" data-action="aiAutomatic" aria-pressed="${unit.automationMode==='automatic'}" data-id="${escapeHtml(unit.id)}">Automatic</button><button type="button" data-action="aiDefense" aria-pressed="${unit.automationMode==='defense'}" data-id="${escapeHtml(unit.id)}">Defense</button><button type="button" data-action="aiOffense" aria-pressed="${unit.automationMode==='offense'}" data-id="${escapeHtml(unit.id)}">Offense</button>`:''}`:'';}

function unitCard(unit, { gm = false, player = false } = {}) {
  const delayed = hasAnyDelay(unit);
  const ready = unit.atb >= state.threshold && !delayed;
  const atbPercent = Math.min(100, unit.atb);
  const close = atbPercent >= 75 && !ready && !delayed;
  const hotClass = atbPercent >= 95 && !ready && !delayed ? "charge-critical" : atbPercent >= 90 && !ready && !delayed ? "charge-hot" : close ? "charge-warm" : "";
  const own = player && unit.id === myUnitId;
  const icon = player ? myIconForUnit(unit) : "";
  const speed = formatSpeed(unit.speed);
  const command = commandFor(unit);
  const speedInputValue = unit.speed ? formatSpeed(unit.speed) : "";
  const commandLabel = unit.team === "pc"
    ? `${unit.commandWindow || "Unset"} sec Command`
    : "No Command Window";
  const setupMissing = !unit.shipAi&&(!unit.speed || (unit.team === "pc" && !unit.commandWindow));
  const delayDisabled = gm && !delayConsoleAllowed();
  const side = unit.team === "pc" ? "PC" : unit.allyNpc ? "Ally NPC" : "NPC";
  const type = "Character";
  const signature = unitSignature(unit, { gm, player });
  return `
    <article class="unit-card ${ready ? "ready" : ""} ${close ? "close-ready" : ""} ${hotClass} ${delayed ? "delayed" : ""} ${unit.defeatedAt ? "combatant-defeated" : ""} ${own ? "own-unit" : ""} ${icon ? "has-avatar" : ""}" data-unit-id="${unit.id}" data-signature="${escapeHtml(signature)}" style="${barStyle(unit)}">
      <div class="unit-top">
        ${icon ? `<img class="unit-avatar" src="${escapeHtml(icon)}" alt="" />` : ""}
        <div>
          <div class="unit-name-line"><button type="button" class="unit-name ${gm ? "editable" : ""}" ${gm&&!unit.shipAi ? `data-action="rename" data-id="${escapeHtml(unit.id)}" title="Rename ${escapeHtml(unit.characterName)}"` : "disabled"}>${escapeHtml(unit.characterName)}</button>${unit.team === "pc" ? '<small class="unit-pc-role">(PC)</small>' : ""}${unit.allyNpc ? '<img class="ally-npc-marker" src="SMILE.png?v=20260817" title="Ally NPC" alt="Ally NPC" />' : ""}${npcHealthMarkup(unit, { gm })}</div>
          <div class="unit-owner">${escapeHtml(unit.playerName)} - ${side} ${type}${player ? "" : ` - Speed ${speed}${unit.speed ? "%/sec" : ""} - ${escapeHtml(commandLabel)}`}</div>
          ${state.starships?.length && unit.consoleHold ? `<div class="ship-hold-control">HOLDING 99% ${gm||own?`<button type="button" data-resume-console="${escapeHtml(unit.id)}">Resume</button>`:''}</div>` : ''}
          ${npcCombatStatsMarkup(unit, { gm })}${automationControlsMarkup(unit,gm)}
        </div>
        ${gm ? `<label class="speed-edit compact-speed"><span>Speed</span><input data-action="speed" data-id="${unit.id}" ${unit.shipAi?'disabled title="AI attribute and skill derived speed"':''} type="number" min="1" max="100" step="0.1" value="${speedInputValue}" /></label>` : ""}
        <div class="unit-readout">
          <strong>${Math.floor(atbPercent)}%</strong>
          <span>${delayed ? "Delayed" : player ? (ready ? "Ready" : "Charging") : escapeHtml(estimateTurn(unit))}</span>
        </div>
        ${
          gm
            ? `<div class="unit-actions">
                ${
                  unit.team === "pc"
                    ? `<label class="command-edit">
                        Command
                        <input data-action="commandWindow" data-id="${unit.id}" type="number" min="1" max="999" step="1" value="${unit.commandWindow || ""}" />
                      </label>`
                    : ""
                }
                <button class="mini delay-button ${delayDisabled ? "delay-blocked" : ""}" data-action="delay" data-id="${unit.id}" title="${delayDisabled ? "Pause Everything before opening Delay" : "Delay"}" aria-disabled="${delayDisabled ? "true" : "false"}"><span class="delay-label-main">Delay</span><span class="delay-label-blocked">Delay</span></button>
                <button class="mini" data-action="nudge" data-id="${unit.id}" title="${state.pausedForTurn ? "Resolve the active turn before adding ATB" : "Add 5% ATB"}" ${state.pausedForTurn ? "disabled" : ""}>+5%</button>
                <button class="mini damage" data-action="damage" data-id="${unit.id}" ${unit.shipAi?'disabled title="Ship AI has no biological body"':''}>Damage</button>
                <button class="mini danger" data-action="remove" data-id="${unit.id}">${unit.shipAi?'Standby':'Remove'}</button>
              </div>`
            : ""
        }
      </div>
      ${
        command
          ? `<div class="command-bar ${command.expired ? "expired" : ""}">
              <div class="command-bar-fill" style="width:${command.expired ? 0 : commandPercent(command)}%"></div>
              <span>${command.expired ? "Interruption pending" : `${formatSeconds(command.remaining)} Command Window`}</span>
            </div>`
          : setupMissing && gm
            ? `<div class="setup-warning">Awaiting GM-entered Speed${unit.team === "pc" ? " and Command Window" : ""}.</div>`
            : ""
      }
      ${
        delayBarsMarkup(unit)
      }
      ${
        queuedEffectsMarkup(unit, { gm })
      }
      ${
        window.SACombatActions?.statusMarkup(unit, { gm, player }) || ""
      }
      <button type="button" class="meter color-trigger" data-action="barColor" data-id="${escapeHtml(unit.id)}" title="Change ${escapeHtml(unit.characterName)}'s ATB color"><span class="fill" style="width:${pct(unit)}%"></span></button>
    </article>
  `;
}

function renderStarshipStatuses() {
  const ships = state?.starships || [];
  starshipStatusList.hidden = !ships.length;
  starshipStatusList.innerHTML = ships.map((record) => {
    const ship = record.ship || {};
    const hullMax = Math.max(0, Number(record.maximumHullHp || ship.maximumHullHp || ship.confirmed?.gridCells?.length || ship.gridCells?.length) || 0);
    const hull = Math.max(0, Number(record.currentHullHp ?? ship.currentHullHp ?? hullMax) || 0);
    const shieldMax = Math.max(0, Number(record.maximumShieldHp ?? ship.maximumShieldHp) || 0);
    const shield = Math.max(0, Number(record.currentShieldHp ?? ship.currentShieldHp ?? shieldMax) || 0);
    const peopleAboard = (state?.units || []).filter((unit) => unit.location?.starshipId === record.id && !unit.defeatedAt && Number(unit.currentHp ?? 1) > 0).length;
    return `<article class="starship-status-card"><div class="ship-status-name"><strong>${escapeHtml(record.title || ship.title || "Unnamed Starship")}</strong><small>${record.controlType === "gm" ? "GM SHIP" : "PC SHIP"}</small></div><span class="ship-people-count" title="${peopleAboard} ${peopleAboard === 1 ? "person" : "people"} aboard"><i aria-hidden="true"></i><strong>${peopleAboard}</strong></span>${window.SAHealthDisplay.hull(record, mode === "gm")}${window.SAHealthDisplay.shields(record, mode === "gm")}${mode === "gm" ? `<button type="button" class="mini ship-map-button" data-open-ship-map="${escapeHtml(record.id)}">Ship Map</button><button type="button" class="mini danger" data-remove-combat-ship="${escapeHtml(record.id)}">Remove from Combat</button>` : ""}</article>`;
  }).join("");
}

function groupedUnitMarkup(units, options) {
  const ships = state?.starships || [];
  if (!ships.length) return units.map((unit) => unitCard(unit, options)).join("");
  const groups = ships.map((ship) => ({
    id: ship.id,
    title: ship.title || ship.ship?.title || "Unnamed Starship",
    controlType: ship.controlType,
    units: units.filter((unit) => unit.location?.starshipId === ship.id),
  }));
  const assigned = new Set(groups.flatMap((group) => group.units.map((unit) => unit.id)));
  const other = units.filter((unit) => !assigned.has(unit.id));
  if (other.length) groups.push({ id: "other", title: "Other", controlType: "other", units: other });
  return `<div class="combat-location-groups ${groups.length === 2 ? "two-columns" : ""}">${groups.map((group) => `<section class="combat-location-group" data-location-group="${escapeHtml(group.id)}"><header><strong>${escapeHtml(group.title)}</strong><small>${group.controlType === "gm" ? "GM SHIP" : group.controlType === "pc" ? "PC SHIP" : "EXTERIOR / SURFACE"}</small></header><div class="combat-location-units">${group.units.length ? group.units.map((unit) => {
    const benefits = (unit.stationBenefits || []).map((benefit) => benefit.auBonus ? `${benefit.label} +${benefit.auBonus} AU` : benefit.label).join(" | ");
    return `${unitCard(unit, options)}${unit.location?.stationed ? `<span class="stationed-marker">STATIONED${benefits ? ` | ${escapeHtml(benefits)}` : ""}</span>` : ""}`;
  }).join("") : '<p class="empty-location-group">No combatants aboard.</p>'}</div></section>`).join("")}</div>`;
}

function unitSignature(unit, { gm = false, player = false } = {}) {
  const command = commandFor(unit);
  const setupMissing = !unit.shipAi&&(!unit.speed || (unit.team === "pc" && !unit.commandWindow));
  return [
    gm ? "gm" : "nogm",
    player ? "player" : "notplayer",
    unit.id,
    unit.playerName,
    unit.automationMode,
    unit.automationSuspended,
    unit.characterName,
    unit.location?.starshipId || "other",
    unit.location?.stationed ? "stationed" : "mobile",
    unit.speed || "",
    unit.commandWindow || "",
    unit.color || "",
    unit.team,
    unit.allyNpc ? "ally" : "standard",
    unit.currentHp ?? "",
    unit.maximumHp ?? "",
    unit.defeatedAt ?? "",
    unit.physicalAttribute ?? "",
    unit.physicalSkill ?? "",
    unit.mentalAttribute ?? "",
    unit.mentalSkill ?? "",
    unit.moveSpeed ?? "",
    unit.heldWeaponId || "",
    state?.hardPaused ? "hardpaused" : "not-hardpaused",
    gm ? (delayConsoleAllowed() ? "delay-open" : "delay-closed") : "delay-na",
    delayTimerFor(unit) ? `timer:${delayTimerFor(unit).remaining}:${delayTimerFor(unit).rate}:${delayTimerFor(unit).resolving ? "resolving" : "waiting"}` : "notimer",
    delayedActionFor(unit) ? `action:${delayedActionFor(unit).label}:${delayedActionFor(unit).remaining}:${delayedActionFor(unit).rate}:${delayedActionFor(unit).resolving ? "resolving" : "waiting"}` : "noaction",
    queuedEffectsFor(unit).map((effect) => `queue:${effect.id}:${effect.label}:${effect.rate}:${effect.impairments}:${effect.resolving ? "resolving" : "filling"}`).join(",") || "noqueue",
    window.SACombatActions?.structureSignature(unit) || "no-combat-status",
    myIconForUnit(unit) ? "icon" : "noicon",
    command ? `command:${command.expired ? "expired" : "active"}` : "nocommand",
    setupMissing ? "setup" : "ready-setup",
  ].join("|");
}

function updateUnitCard(card, unit, { gm = false, player = false } = {}) {
  const delayed = hasAnyDelay(unit);
  const ready = unit.atb >= state.threshold && !delayed;
  const atbPercent = Math.min(100, unit.atb);
  const close = atbPercent >= 75 && !ready && !delayed;
  const hotClass = atbPercent >= 95 && !ready && !delayed ? "charge-critical" : atbPercent >= 90 && !ready && !delayed ? "charge-hot" : close ? "charge-warm" : "";
  const own = player && unit.id === myUnitId;
  card.className = `unit-card ${ready ? "ready" : ""} ${close ? "close-ready" : ""} ${hotClass} ${delayed ? "delayed" : ""} ${unit.defeatedAt ? "combatant-defeated" : ""} ${own ? "own-unit" : ""} ${myIconForUnit(unit) ? "has-avatar" : ""}`.trim();
  card.setAttribute("style", barStyle(unit));

  const readout = card.querySelector(".unit-readout strong");
  if (readout) readout.textContent = `${Math.floor(atbPercent)}%`;
  const status = card.querySelector(".unit-readout span");
  if (status) status.textContent = delayed ? "Delayed" : player ? (ready ? "Ready" : "Charging") : estimateTurn(unit);

  const fill = card.querySelector(".fill");
  if (fill) fill.style.width = `${pct(unit)}%`;

  if (gm) {
    const nudge = card.querySelector('[data-action="nudge"]');
    if (nudge) {
      nudge.disabled = Boolean(state.pausedForTurn);
      nudge.title = state.pausedForTurn ? "Resolve the active turn before adding ATB" : "Add 5% ATB";
    }
    const delayButtons = card.querySelectorAll('button[data-action="delay"]');
    const delayDisabled = !delayConsoleAllowed();
    delayButtons.forEach((button) => {
      button.classList.toggle("delay-blocked", delayDisabled);
      button.setAttribute("aria-disabled", delayDisabled ? "true" : "false");
      button.title = delayDisabled ? "Pause Everything before opening Delay" : "Delay";
    });
  }

  const command = commandFor(unit);
  const commandBar = card.querySelector(".command-bar");
  if (command && commandBar) {
    commandBar.classList.toggle("expired", command.expired);
    const commandFill = commandBar.querySelector(".command-bar-fill");
    if (commandFill) commandFill.style.width = `${command.expired ? 0 : commandPercent(command)}%`;
    const commandLabel = commandBar.querySelector("span");
    if (commandLabel) commandLabel.textContent = command.expired ? "Interruption pending" : `${formatSeconds(command.remaining)} Command Window`;
  }

  const nextDelayMarkup = delayBarsMarkup(unit);
  const currentDelayBars = card.querySelectorAll(".delay-bar");
  if (currentDelayBars.length !== delayBars(unit).length) {
    const meter = card.querySelector(".meter");
    currentDelayBars.forEach((bar) => bar.remove());
    if (meter && nextDelayMarkup) meter.insertAdjacentHTML("beforebegin", nextDelayMarkup);
  } else {
    delayBars(unit).forEach(({ delay }, index) => {
      const delayBar = currentDelayBars[index];
      const delayFill = delayBar?.querySelector(".delay-bar-fill");
      if (delayFill) delayFill.style.width = `${delayPercent(delay)}%`;
      const delayLabel = delayBar?.querySelector("span");
      if (delayLabel) delayLabel.textContent = `${delayText(delay)} - ${formatSeconds(delaySeconds(delay))}`;
    });
  }

  const nextQueuedMarkup = queuedEffectsMarkup(unit, { gm });
  const currentQueuedBars = card.querySelectorAll(".queued-effect-bar");
  if (currentQueuedBars.length !== queuedEffectsFor(unit).length) {
    currentQueuedBars.forEach((bar) => bar.remove());
    const meter = card.querySelector(".meter");
    if (meter && nextQueuedMarkup) meter.insertAdjacentHTML("beforebegin", nextQueuedMarkup);
  } else {
    queuedEffectsFor(unit).forEach((effect, index) => {
      const effectBar = currentQueuedBars[index];
      effectBar?.classList.toggle("resolving", Boolean(effect.resolving));
      const effectFill = effectBar?.querySelector(".queued-effect-fill");
      if (effectFill) effectFill.style.width = `${queuedEffectPercent(effect)}%`;
      const effectLabel = effectBar?.querySelector("span");
      if (effectLabel) effectLabel.textContent = `${effect.label} - ${Math.floor(queuedEffectPercent(effect))}%${effect.resolving ? " - READY" : ` - ${formatSeconds(queuedEffectSeconds(effect))}`}`;
      const pips = effectBar?.querySelectorAll(".queued-effect-pips i") || [];
      const impairments = Math.max(0, Math.min(3, Number(effect.impairments) || 0));
      pips.forEach((pip, pipIndex) => pip.classList.toggle("active", pipIndex < impairments));
    });
  }
  window.SACombatActions?.updateCard(card, unit, { gm, player });
}

function renderUnitList(sorted) {
  const gm = mode === "gm";
  const player = mode === "player";
  const liveIds = new Set(sorted.map((unit) => unit.id));
  for (const id of defeatedBarPositions.keys()) if (!liveIds.has(id)) defeatedBarPositions.delete(id);
  for (const unit of sorted) {
    if (!unit.defeatedAt || defeatedBarPositions.has(unit.id)) continue;
    const priorIndex = lastBarOrder.indexOf(unit.id);
    defeatedBarPositions.set(unit.id, priorIndex < 0 ? sorted.indexOf(unit) : priorIndex);
  }
  for (const [id, lockedIndex] of [...defeatedBarPositions.entries()].sort((a, b) => a[1] - b[1])) {
    const currentIndex = sorted.findIndex((unit) => unit.id === id);
    if (currentIndex < 0) continue;
    const [locked] = sorted.splice(currentIndex, 1);
    sorted.splice(Math.min(lockedIndex, sorted.length), 0, locked);
  }
  lastBarOrder = sorted.map((unit) => unit.id);
  const existingCards = [...unitList.querySelectorAll(".unit-card[data-unit-id]")];
  const canUpdateInPlace =
    existingCards.length === sorted.length &&
    existingCards.every((card, index) => {
      const unit = sorted[index];
      return card.dataset.unitId === unit.id && card.dataset.signature === unitSignature(unit, { gm, player });
    });

  if (canUpdateInPlace) {
    existingCards.forEach((card, index) => updateUnitCard(card, sorted[index], { gm, player }));
    return;
  }

  const previousPositions = new Map(
    [...unitList.querySelectorAll(".unit-card[data-unit-id]")].map((card) => [
      card.dataset.unitId,
      card.getBoundingClientRect(),
    ]),
  );
  const previousWidths = new Map(
    [...unitList.querySelectorAll(".unit-card[data-unit-id]")].map((card) => {
      const meter = card.querySelector(".meter");
      const fill = card.querySelector(".fill");
      const meterWidth = meter?.getBoundingClientRect().width || 0;
      const fillWidth = fill?.getBoundingClientRect().width || 0;
      const width = meterWidth > 0 ? `${Math.max(0, Math.min(100, (fillWidth / meterWidth) * 100))}%` : "0%";
      return [card.dataset.unitId, width];
    }),
  );

  window.SALiveDOM.render(unitList, groupedUnitMarkup(sorted, { gm, player }));

  const cards = [...unitList.querySelectorAll(".unit-card[data-unit-id]")];
  for (const card of cards) {
    const fill = card.querySelector(".fill");
    const previousWidth = previousWidths.get(card.dataset.unitId);
    if (fill && previousWidth) {
      const targetWidth = fill.style.width;
      fill.style.transition = "none";
      fill.style.width = previousWidth;
      requestAnimationFrame(() => {
        fill.style.transition = "";
        fill.style.width = targetWidth;
      });
    }

    const previous = previousPositions.get(card.dataset.unitId);
    if (!previous) continue;
    const current = card.getBoundingClientRect();
    const deltaY = previous.top - current.top;
    if (Math.abs(deltaY) < 1) continue;
    card.classList.add("is-moving");
    card.style.transform = `translateY(${deltaY}px)`;
    card.style.transition = "none";
  }

  requestAnimationFrame(() => {
    for (const card of cards) {
      if (!card.classList.contains("is-moving")) continue;
      card.style.transition = "";
      card.style.transform = "";
      card.addEventListener(
        "transitionend",
        () => {
          card.classList.remove("is-moving");
        },
        { once: true },
      );
    }
  });
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char];
  });
}

function statusText() {
  if (!state) return "Connecting";
  if (state.hardPaused) return "Paused";
  if(state.planetaryEvent?.phase==='firing')return "Paused: Planetary Cleanser firing";
  if (state.rollPaused) return "Paused: Awaiting Dice";
  if (state.attackResolution || state.itemResolution) return "Resolution Paused";
  if (state.pausedForTurn) return "Turn Paused";
  return state.running ? "Clock Engaged" : "Waiting for GM";
}

function activeUnit() {
  return state?.units.find((unit) => unit.id === state.activeId) || null;
}

function turnPanelOpen() {
  return !turnDialog.classList.contains("hidden");
}

function showTurnPanel() {
  turnDialog.classList.remove("hidden");
}

function syncNpcTurnPanelControls() {
  const active = activeUnit();
  const gmTurn = mode === "gm" && active && !state?.activeAction && !state?.attackResolution;
  if (!gmTurn || (collapsedNpcTurnId && collapsedNpcTurnId !== active.id)) {
    collapsedNpcTurnId = "";
  }
  const collapsed = gmTurn && collapsedNpcTurnId === active.id;
  const npcTurn = gmTurn && active.team === "npc";
  collapseNpcTurn?.classList.toggle("hidden", !gmTurn || collapsed);
  restoreNpcTurn?.classList.toggle("hidden", !collapsed);
  turnDialog.classList.toggle("npc-collapsed", collapsed);
  turnDialog.classList.toggle("collapse-right", collapsed && npcTurn);
  turnDialog.classList.toggle("collapse-left", collapsed && !npcTurn);
  turnDialog.classList.toggle("pc-turn-dialog", gmTurn && !npcTurn);
  turnDialog.classList.toggle("gm-player-turn", gmTurn && !npcTurn);
  if (collapseNpcTurn) {
    collapseNpcTurn.textContent = npcTurn ? ">" : "<";
    collapseNpcTurn.classList.toggle("collapse-left-control", !npcTurn);
  }
  if (restoreNpcTurn) {
    restoreNpcTurn.textContent = npcTurn ? "<" : ">";
    restoreNpcTurn.classList.toggle("restore-right", npcTurn);
  }
}

function setNpcTurnPanelCollapsed(collapsed) {
  const active = activeUnit();
  if (mode !== "gm" || !active || state?.activeAction || state?.attackResolution) {
    collapsedNpcTurnId = "";
    syncNpcTurnPanelControls();
    return;
  }
  collapsedNpcTurnId = collapsed ? active.id : "";
  syncNpcTurnPanelControls();
}

function closeTurnPanel() {
  turnDialog.classList.add("hidden");
  collapsedNpcTurnId = "";
  syncNpcTurnPanelControls();
}

function unitRoleText(unit) {
  if (!unit) return "";
  const side = unit.team === "pc" ? "PC" : unit.allyNpc ? "Ally NPC" : "NPC";
  return `${unit.playerName} - ${side} Character`;
}

function renderActivePanel() {
  const active = activeUnit();
  const activeAction = state.activeAction;
  const itemResolution = state.itemResolution;
  if (itemResolution) {
    activePanel.classList.add("turn-live", "other-turn");
    activePanel.classList.remove("own-turn", "clock-running");
    activeKicker.textContent = "First Aid Resolution";
    activeTitle.textContent = `${itemResolution.healerName} -> ${itemResolution.targetName}`;
    activeMeta.textContent = itemResolution.phase === "gmDifficulty" ? "GM is setting Difficulty" : itemResolution.phase === "roll" ? "Waiting for First Aid Skill Check" : "Waiting for healing dice";
    return;
  }
  activePanel.classList.toggle("turn-live", Boolean(active || activeAction));
  activePanel.classList.toggle("own-turn", Boolean(active) && active.id === myUnitId);
  activePanel.classList.toggle("other-turn", Boolean(activeAction) || (Boolean(active) && active.id !== myUnitId));
  activePanel.classList.toggle("clock-running", state.running && !state.pausedForTurn && !state.hardPaused);

  if (mode === "player") {
    const mine = state.units.find((unit) => unit.id === myUnitId);
    activeKicker.textContent = "Player Signal";
    if (activeAction) {
      activeTitle.textContent = `${activeAction.kind === "queuedEffect" ? "Resolve Queued Effect" : activeAction.kind === "queued" ? "Resolve Queued Setup" : "Resolve Action"}: ${activeAction.label}`;
      activeMeta.textContent = `${activeAction.characterName} - ${activeAction.playerName}`;
    } else if (active && active.id === myUnitId) {
      activeTitle.textContent = "YOUR TURN";
      activeMeta.textContent = `${active.characterName} - ${unitRoleText(active)}`;
    } else if (active) {
      activeTitle.textContent = `${active.characterName}'s turn`;
      activeMeta.textContent = unitRoleText(active);
    } else if (mine) {
      activeTitle.textContent = state.hardPaused ? "ATB clock paused" : state.running ? "ATB clock engaged" : "Waiting for GM";
      activeMeta.textContent = estimateTurn(mine);
    } else {
      activeTitle.textContent = "Join or reclaim a character";
      activeMeta.textContent = "No character linked";
    }
    return;
  }

  if (activeAction) {
    activeKicker.textContent = activeAction.kind === "queuedEffect" ? "Queued Effect" : activeAction.kind === "queued" ? "Queued Setup" : "Delayed Resolution";
    activeTitle.textContent = `${activeAction.kind === "queuedEffect" ? "Resolve Queued Effect" : activeAction.kind === "queued" ? "Resolve Queued Setup" : "Resolve Action"}: ${activeAction.label}`;
    activeMeta.textContent = `${activeAction.characterName} - ${activeAction.playerName}`;
    return;
  }

  if (active) {
    activeKicker.textContent = "Active Turn";
    activeTitle.textContent = active.characterName;
    const command = commandFor(active);
    activeMeta.textContent = command
      ? `${unitRoleText(active)} - ${command.expired ? "interruption pending" : `${formatSeconds(command.remaining)} Command Window`}`
      : `${unitRoleText(active)} - Speed ${formatSpeed(active.speed)}%/sec`;
    return;
  }

  if (state.hardPaused) {
    activeKicker.textContent = "Clock Status";
    activeTitle.textContent = "All timers paused";
    activeMeta.textContent = "Engage Clock to resume";
    return;
  }

  if (state.running) {
    const next = [...state.units]
      .filter((unit) => !hasAnyDelay(unit) && unit.atb < state.threshold && unit.speed)
      .sort((a, b) => (state.threshold - a.atb) / a.speed - (state.threshold - b.atb) / b.speed)[0];
    activeKicker.textContent = "Clock Engaged";
    activeTitle.textContent = next ? `${next.characterName} is next` : "Awaiting participants";
    activeMeta.textContent = next ? estimateTurn(next) : "Add characters to begin";
    return;
  }

  activeKicker.textContent = "Clock Status";
  activeTitle.textContent = state.units.length ? "Waiting for GM to engage clock" : "Waiting for characters to join";
  activeMeta.textContent = state.units.length ? `${state.units.length} participant(s) standing by` : "No active turn";
}

function renderRejoinOptions() {
  if (campaignState) {
    rejoinBlock.classList.add("hidden");
    rejoinSelect.innerHTML = "";
    return;
  }
  const options = state.units.filter((unit) => unit.controlledBy === "player");
  rejoinBlock.classList.toggle("hidden", mode !== "join" || options.length === 0);
  rejoinSelect.innerHTML = options
    .map((unit) => `<option value="${unit.id}">${escapeHtml(unit.characterName)} - ${escapeHtml(unit.playerName)}</option>`)
    .join("");
}

function notifyTurnIfNeeded() {
  if (!state) return;
  syncNpcTurnPanelControls();
  if (state.activeAction) {
    if (mode === "gm") {
      turnDialogKicker.textContent = state.activeAction.kind === "queuedEffect" ? "Queued Effect" : state.activeAction.kind === "queued" ? "Queued Setup" : "Delayed Resolution";
      activeName.textContent = `${state.activeAction.kind === "queuedEffect" ? "Resolve Queued Effect" : state.activeAction.kind === "queued" ? "Resolve Queued Setup" : "Resolve Action"}: ${state.activeAction.label}`;
      activeOwner.textContent = `${state.activeAction.characterName} - ${state.activeAction.playerName}`;
      completeTurn.textContent = "Pass";
      gmDelay.classList.add("hidden");
      gmNpcTurnActions.hidden = true;
      window.SACombatPanel?.placeGmTurnControls(turnDialog,gmNpcTurnActions);
      gmNpcHeldWeaponReadout.hidden = true;
      if (!turnPanelOpen()) showTurnPanel();
    } else if (turnPanelOpen()) {
      closeTurnPanel();
    }
    lastNotifiedActiveId = "";
    lastCommandWarningKey = "";
    return;
  }
  const active = state.units.find((unit) => unit.id === state.activeId);
  if (!active) {
    if (turnPanelOpen()) closeTurnPanel();
    lastNotifiedActiveId = "";
    lastCommandWarningKey = "";
    return;
  }

  if (mode === "gm") {
    const command = commandFor(active);
    turnDialogKicker.textContent = active.team === "pc" ? `Player ${active.playerName}'s turn` : "Turn Ready";
    activeName.textContent = active.characterName;
    turnDialog.style.setProperty("--active-turn-color", active.color || "#40dcff");
    activeOwner.textContent = active.playerName;
    completeTurn.textContent = "Pass";
    gmDelay.classList.remove("hidden");
    gmDelay.disabled = false;
    gmDelay.classList.toggle("delay-button", true);
    gmDelay.classList.toggle("delay-blocked", !delayConsoleAllowed());
    gmDelay.title = delayConsoleAllowed() ? "Open Delay Console" : "Pause Everything before opening Delay";
    gmDelay.innerHTML = `<span class="delay-label-main">Delay</span><span class="delay-label-blocked">Delay</span>`;
    const controllableTurn = !state.attackResolution;
    gmNpcTurnActions.hidden = !controllableTurn;
    window.SACombatPanel?.placeGmTurnControls(turnDialog,gmNpcTurnActions);
    gmNpcHeldWeaponReadout.hidden = !controllableTurn;
    activeOwner.textContent = active.team === "pc"
      ? `${command ? `${command.expired ? "Command Window expired" : `${formatSeconds(command.remaining)} Command Window`} - ` : ""}${active.playerConnected ? "Player connected" : "PLAYER DISCONNECTED"} - GM may act`
      : active.playerName;
    if (!turnPanelOpen()) showTurnPanel();
    if (lastNotifiedActiveId !== `${state.roomCode}:${active.id}:${active.turnSerial || 0}`) {
      lastNotifiedActiveId = `${state.roomCode}:${active.id}:${active.turnSerial || 0}`;
      playGmSound(active.team === "pc" ? "playerTurn" : "turn");
    }
  }

  if (mode === "player" && active.id === myUnitId && alertsEnabled && lastNotifiedActiveId !== `${state.roomCode}:${active.id}:${active.turnSerial || 0}`) {
    lastNotifiedActiveId = `${state.roomCode}:${active.id}:${active.turnSerial || 0}`;
    if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
    playTurnDing();
  }

  notifyCommandWindowIfNeeded(active);
}

function notifyInterruptionIfNeeded() {
  if (mode !== "player" || !state?.lastInterruptedId) return;
  if (!alertsEnabled) return;
  if (state.lastInterruptedId !== myUnitId) return;
  const key = `${state.lastInterruptedId}:${state.lastInterruptedAt || ""}`;
  if (lastInterruptedNotice === key) return;
  lastInterruptedNotice = key;
  if (navigator.vibrate) navigator.vibrate([280, 90, 280, 90, 420]);
  playInterruptedBuzz();
}

function notifyCommandWindowIfNeeded(active) {
  if (mode !== "player" || active.id !== myUnitId || !alertsEnabled) return;
  const command = commandFor(active);
  if (!command || command.expired) return;
  const remaining = Math.ceil(command.remaining);
  const warningSecond = remaining <= 10 && remaining > 5 ? 10 : remaining <= 5 && remaining >= 1 ? remaining : null;
  if (!warningSecond) return;
  const key = `${active.id}:${active.turnSerial || 0}:${warningSecond}`;
  if (lastCommandWarningKey === key) return;
  lastCommandWarningKey = key;
  if (navigator.vibrate) navigator.vibrate(warningSecond <= 5 ? [120, 60, 120, 60, 120] : [220, 100, 220]);
  playWarningDing(warningSecond <= 5);
}

function ensureAudio() {
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!audioContext) audioContext = window.SAAudioMix.context();
  if (audioContext.state === "suspended") void audioContext.resume().catch(() => {});
  return audioContext;
}

function resumeAudio() {
  if ((mode === "gm" && gmSoundsMuted) || (mode === "player" && !alertsEnabled)) return;
  try {
    const audio = ensureAudio();
    if (audio.state === "suspended") void audio.resume().catch(() => {});
  } catch {}
}

function stopGmAudio() {
  gmAlarmClip?.stop();
  for (const node of activeGmAudioNodes) {
    try {
      node.gain.gain.cancelScheduledValues(audioContext?.currentTime || 0);
      node.gain.gain.setValueAtTime(0, audioContext?.currentTime || 0);
      node.osc.stop();
    } catch {}
  }
  activeGmAudioNodes.clear();
}

function tone(frequency, start, duration, gainValue = 0.04, type = "square") {
  const audio = ensureAudio();
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  const node = { osc, gain };
  activeGmAudioNodes.add(node);
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, audio.currentTime + start);
  gain.gain.setValueAtTime(0, audio.currentTime + start);
  gain.gain.linearRampToValueAtTime(gainValue, audio.currentTime + start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + duration);
  osc.connect(gain);
  gain.connect(window.SAAudioMix.destination(audio,"effect"));
  osc.onended = () => {
    activeGmAudioNodes.delete(node);
    try { osc.disconnect(); gain.disconnect(); } catch {}
  };
  osc.start(audio.currentTime + start);
  osc.stop(audio.currentTime + start + duration + 0.02);
}

function startEngineCharge() {
  if (!window.SACombatBridge.soundEnabled() || document.hidden) return null;
  try {
    const audio = ensureAudio(), nodes = [42, 63].map((frequency) => {
      const osc = audio.createOscillator(), gain = audio.createGain();
      const node = {osc, gain, frequency}; activeGmAudioNodes.add(node);
      osc.type = 'triangle'; osc.frequency.value = frequency; gain.gain.value = 0;
      osc.connect(gain); gain.connect(window.SAAudioMix.destination(audio,"effect"));
      osc.onended = () => { activeGmAudioNodes.delete(node); osc.disconnect(); gain.disconnect(); };
      osc.start(); return node;
    });
    let stopped = false;
    return {
      update(progress,volume=1) {
        if (stopped) return;
        const p = Math.max(0, Math.min(1, progress));
        for (const node of nodes) {
          node.osc.frequency.setTargetAtTime(node.frequency * (1 + p * 1.2), audio.currentTime, .12);
          node.gain.gain.setTargetAtTime((.025 + .025 * p)*volume, audio.currentTime, .08);
        }
      },
      stop() {
        if (stopped) return; stopped = true;
        for (const node of nodes) {
          node.gain.gain.cancelScheduledValues(audio.currentTime);
          node.gain.gain.setTargetAtTime(0, audio.currentTime, .02);
          try { node.osc.stop(audio.currentTime + .1); } catch {}
        }
      },
    };
  } catch { return null; }
}

function playGmSound(name = "tap") {
  if(name === "tap") return; // Shared local button feedback owns ordinary clicks.
  if (gmSoundsMuted) return;
  try {
    if (name === "start") {
      tone(220, 0, 0.07, 0.035, "sawtooth");
      tone(440, 0.08, 0.08, 0.04, "square");
      return;
    }
    if (name === "firstStart") {
      if(window.parent!==window&&window.parent.SACharacterLifecycle)return;
      gmAlarmClip?.stop();
      gmAlarmClip=window.SAAudioMix.clip("alarm-noise.mp4",.72);
      gmAlarmClip.finished.catch(() => {
        tone(180, 0, 0.18, 0.055, "sawtooth");
        tone(360, 0.2, 0.18, 0.052, "sawtooth");
        tone(720, 0.42, 0.2, 0.046, "square");
      });
      return;
    }
    if (name === "engage") {
      tone(340, 0, 0.08, 0.035, "triangle");
      tone(680, 0.07, 0.1, 0.04, "sine");
      tone(1040, 0.16, 0.12, 0.035, "triangle");
      return;
    }
    if (name === "pause") {
      tone(620, 0, 0.07, 0.034, "square");
      tone(360, 0.08, 0.09, 0.032, "square");
      return;
    }
    if (name === "danger") {
      tone(160, 0, 0.12, 0.05, "sawtooth");
      tone(110, 0.12, 0.12, 0.04, "sawtooth");
      return;
    }
    if (name === "resolve") {
      tone(520, 0, 0.06, 0.035, "triangle");
      tone(760, 0.06, 0.08, 0.035, "triangle");
      return;
    }
    if (name === "playerTurn") {
      tone(520, 0, 0.1, 0.045, "triangle");
      tone(780, 0.12, 0.12, 0.05, "triangle");
      tone(1040, 0.27, 0.16, 0.045, "sine");
      return;
    }
    if (name === "turn") {
      tone(420, 0, 0.08, 0.035, "square");
      tone(630, 0.09, 0.1, 0.038, "triangle");
      return;
    }
    tone(680, 0, 0.045, 0.025, "square");
    tone(920, 0.045, 0.045, 0.02, "square");
  } catch {
    // Browsers may block audio until the first tap.
  }
}

function playChargeReadySound() {
  if ((mode === "gm" && gmSoundsMuted) || (mode === "player" && !alertsEnabled)) return;
  try {
    tone(880, 0, 0.08, 0.012, "sine");
    tone(1320, 0.065, 0.12, 0.014, "triangle");
  } catch {
    // Audio remains optional when a browser has not granted playback yet.
  }
}
window.SAPlayChargeReadySound = playChargeReadySound;

function gmClockIsAudiblyActive() {
  return mode === "gm" && state?.running && !state.pausedForTurn && !state.holdPaused && !state.hardPaused && !document.hidden;
}

function playGmClockTick() {
  if (gmSoundsMuted || !gmClockIsAudiblyActive()) return;
  try {
    tone(1180, 0, 0.018, 0.006, "square");
    tone(880, 0.025, 0.012, 0.003, "triangle");
  } catch {
    // Browsers may block audio until the first GM tap.
  }
}

function playTurnDing() {
  window.SAAudioMix.turnDing();
}

function playWarningDing(urgent = false) {
  try {
    if (urgent) {
      tone(620, 0, 0.12, 0.28, "square");
      tone(620, 0.18, 0.12, 0.28, "square");
      tone(420, 0.36, 0.16, 0.24, "sawtooth");
      return;
    }
    tone(520, 0, 0.2, 0.24, "triangle");
    tone(780, 0.12, 0.24, 0.24, "triangle");
    tone(1040, 0.28, 0.2, 0.18, "sine");
  } catch {
    // Visual warning remains visible if audio is blocked.
  }
}

function playInterruptedBuzz() {
  try {
    tone(240, 0, 0.2, 0.48, "sawtooth");
    tone(180, 0.18, 0.22, 0.46, "square");
    tone(120, 0.4, 0.36, 0.42, "sawtooth");
  } catch {
    // The visual interruption still appears in the combat log if audio is blocked.
  }
}

function playDefeatTone() {
  const audible = mode === "gm" ? !gmSoundsMuted : alertsEnabled;
  if (!audible) return;
  try {
    const ctx=window.SAAudioMix.context(),gain=ctx.createGain();gain.gain.value=.12;gain.connect(window.SAAudioMix.destination(ctx,"effect"));
    [330,262,196].forEach((hz,i)=>{const osc=ctx.createOscillator();osc.type='triangle';osc.frequency.value=hz;osc.connect(gain);osc.start(ctx.currentTime+i*.18);osc.stop(ctx.currentTime+(i+1)*.18);});
  } catch {
    // The defeat animation remains clear when a browser blocks audio.
  }
}

function playNpcDiceRollSound() {
  if (gmSoundsMuted) return;
  try {
    [0, 0.06, 0.13, 0.2, 0.27].forEach((start, index) => {
      tone(260 + index * 83, start, 0.055, 0.026, index % 2 ? "triangle" : "square");
    });
  } catch {
    // Automatic rolls still resolve when audio is unavailable.
  }
}

function vibrationAvailable() {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

function playerAlertLabel() {
  const alertType = vibrationAvailable() ? "Sound / Vibration" : "Sound";
  return alertsEnabled ? `Disable ${alertType}` : `Enable ${alertType}`;
}

function enablePlayerAlerts({ testSound = false } = {}) {
  if (testSound) window.SAAudioMix.setMuted(false);
  alertsEnabled = !window.SAAudioMix.isMuted();
  window.SAAudioMix.refreshMute();
  ensureAudio();
  if (testSound) {
    if(state?.activeId===myUnitId){const unit=state.units.find(entry=>entry.id===myUnitId);lastNotifiedActiveId=`${state.roomCode}:${myUnitId}:${unit?.turnSerial || 0}`;}
    playTurnDing();
  }
}

function disablePlayerAlerts() {
  alertsEnabled = false;
  window.SAAudioMix.setMuted(true);
  window.SAAudioMix.refreshMute();
  for (const node of activeGmAudioNodes) {
    try {
      node.gain.gain.cancelScheduledValues(audioContext?.currentTime || 0);
      node.gain.gain.setValueAtTime(0, audioContext?.currentTime || 0);
      node.osc.stop();
    } catch {}
  }
  activeGmAudioNodes.clear();
}

function shouldShowEngageClock() {
  if (!state) return false;
  return !state.running && !state.pausedForTurn;
}

function updateGmClockButton() {
  const active = activeUnit();
  const npcActionLocked = Boolean(active && active.team === "npc" && state?.pausedForTurn);
  const showEngage = shouldShowEngageClock();
  const isPaused = Boolean(state?.hardPaused);
  const clockAction = npcActionLocked ? "npc" : isPaused ? "resume" : showEngage ? "start" : "pause";
  const firstEngagement = Boolean(state?.starships?.length && !state.hasEngagedClock && clockAction === 'start');
  const label = firstEngagement ? 'Begin Combat, and Engage Clock!!' : clockAction === "npc" ? "NPC Action" : clockAction === "pause" ? "Pause Everything" : "Engage Clock";
  gmPanicPause.classList.toggle('first-combat-engagement', firstEngagement);
  const footer = state?.pausedForTurn && !state?.hardPaused
    ? active?.team === "npc" ? "NPC turn active" : "Turn is active"
    : state?.pausedForTurn && state?.hardPaused
      ? "Turn remains active"
      : "";
  gmPanicPause.classList.toggle("hidden", mode !== "gm");
  gmPanicPause.classList.toggle("npc-action", npcActionLocked);
  gmPanicPause.classList.toggle("engage", showEngage || isPaused);
  gmPanicPause.classList.toggle("paused", !showEngage && !isPaused);
  gmPanicPause.disabled = npcActionLocked;
  if (gmPanicPause.dataset.clockAction !== clockAction || gmPanicPause.dataset.footer !== footer || gmPanicPause.getAttribute('aria-label') !== label) {
    gmPanicPause.dataset.clockAction = clockAction;
    gmPanicPause.dataset.footer = footer;
    gmPanicPause.innerHTML = `<span>${label}</span>${footer ? `<small>${footer}</small>` : ""}`;
    gmPanicPause.setAttribute("aria-label", label);
  }
}

function stopPlayerPreviewAnimation() {
  if (playerPreviewFrame !== null) cancelAnimationFrame(playerPreviewFrame);
  playerPreviewFrame = null;
}

function playerPreviewStats(record) {
  const computed = record?.character?.computed || {};
  return {
    name: characterDisplayName(record),
    playerName: characterPlayerName(record),
    speed: Math.max(0.1, Number(computed.speed) || 0.1),
    color: record?.character?.presentation?.atbColor || "#39e58f",
  };
}

function animatePlayerCombatPreview(now) {
  const fill = unitList.querySelector(".combat-preview-fill");
  const readout = unitList.querySelector("[data-combat-preview-percent]");
  const card = unitList.querySelector(".combat-preview-card");
  if (!fill || !readout || !card || !document.body.classList.contains("player-combat-preview")) {
    stopPlayerPreviewAnimation();
    return;
  }

  const { speed } = playerPreviewStats(playerPreviewRecord);
  const fillDuration = 100000 / speed;
  const cycleDuration = fillDuration + 2000;
  const elapsed = Math.max(0, now - playerPreviewStartedAt) % cycleDuration;
  const ready = elapsed >= fillDuration;
  const progress = ready ? 1 : Math.min(1, elapsed / fillDuration);
  fill.style.width = `${progress * 100}%`;
  readout.textContent = `${Math.round(progress * 100)}%`;
  card.classList.toggle("ready", ready);
  playerPreviewFrame = requestAnimationFrame(animatePlayerCombatPreview);
}

function postCombatMessage(message) {
  if (!embeddedPlayer || window.parent === window) return;
  window.parent.postMessage(message, window.location.origin);
}

function clearPostedCombatPrompt(attackId = "") {
  if (!lastCombatPromptKey) return;
  postCombatMessage({
    type: "sa-combat-request-cleared",
    attackId: attackId || lastCombatPromptKey.split(":")[0],
  });
  lastCombatPromptKey = "";
}

function gmNpcRollDefinition(attack, rollRole, rollingUnit) {
  if (rollRole === "damage") {
    const parsed = attack.plan?.damageFormulaSupported === false ? null : window.SACombatRules?.parseDiceFormula(attack.plan?.damageFormula || "");
    const dice = parsed ? [...parsed.dice.entries()].flatMap(([sides, count]) => Array.from({ length: Math.max(0, Number(count) || 0) }, () => Number(sides))) : [];
    const flat = Number(parsed?.flat) || 0;
    return {
      dice, flat, skill: 0,
      title: `${attack.attackerName}: ${attack.weaponName} ${({accuracy:"To-Hit adjustment",damageCount:"damage-count die",scatter:"scatter distance",direction:"scatter direction"})[attack.followup?.kind]||"Damage"}`,
      label: `${attack.attackerName} Damage Total`,
      pool: dice.length
        ? `Damage Pool: ${dice.map((sides) => `D${sides}`).join(" + ")}${flat ? ` ${flat >= 0 ? "+" : "-"} ${Math.abs(flat)}` : ""} | add every die; no fusion`
        : `Damage Formula: ${attack.plan?.damageFormula || "Resolve manually"}`,
    };
  }
  const dice = rollRole==='defender'&&rollingUnit?.dodgeDice ? [...rollingUnit.dodgeDice] : Array.isArray(rollingUnit?.[(attack.plan?.attackAttribute || "dexterity")+"Dice"]) ? [...rollingUnit[(attack.plan?.attackAttribute || "dexterity")+"Dice"]] : [];
  if (rollRole === "attacker" && attack.attackType !== "melee") dice.push(...(attack.aimDice || (attack.aimDie ? [attack.aimDie] : [])));
  const skill = rollRole === "attacker"
    ? Number(attack.plan?.attackSkill === "Coordination" ? rollingUnit?.coordinationSkill ?? rollingUnit?.physicalSkill : attack.plan?.attackSkill === "Resist Distress" ? rollingUnit?.resistDistressSkill ?? rollingUnit?.mentalSkill : attack.plan?.attackSkill === "Escape" ? rollingUnit?.breakFreeSkill ?? rollingUnit?.physicalSkill : attack.plan?.attackSkill === "Grappling" ? rollingUnit?.grapplingSkill : attack.plan?.attackSkill === "Science" ? rollingUnit?.scienceSkill : attack.plan?.attackSkill === "Melee" ? rollingUnit?.meleeSkill : rollingUnit?.projectileSkill) || 0
    : Number(rollingUnit?.dodgeSkill) || 0;
  const skillLabel = rollRole === "attacker" ? attack.plan?.attackSkill || "Projectile" : "Dodge";
  return {
    dice, flat: 0, skill,
    title: `${rollingUnit?.characterName || "NPC"}: ${rollRole === "defender" ? "Defense" : "To-Hit"}`,
    label: `${rollingUnit?.characterName || "NPC"} ${rollRole === "defender" ? "Defense" : "To-Hit"} Score`,
    pool: `${rollingUnit?.characterName || "NPC"}: ${dice.map((sides) => `D${sides}`).join(" + ") || "No Attribute dice"} | ${skillLabel} +${skill.toFixed(1)} | fuse matches, keep top two`,
  };
}

function setNpcRollControlsDisabled(disabled) {
  gmNpcRollPrompts?.querySelectorAll("button, input").forEach((control) => {
    control.disabled = Boolean(disabled);
  });
}

function renderGmNpcRollPrompts(attack, attacker, defender) {
  const prompts = [];
  if (attack.phase === "checks" && attack.defenseRoll && !attack.attackerRoll && (attacker?.team === "npc" || attack.rollController === "gm" || gmForcedAttackEntry === attack.id)) prompts.push({ role: "attacker", unit: attacker });
  if (attack.phase === "checks" && !attack.defenseRoll && defender?.team === "npc") prompts.push({ role: "defender", unit: defender });
  if (attack.phase === "checks" && !attack.defenseRoll && defender?.team === "pc" && gmForcedDefenseEntry) prompts.push({ role: "defender", unit: defender });
  if (attack.phase === "damage" && !attack.damageRoll && (attacker?.team === "npc" || attack.rollController === "gm" || gmForcedAttackEntry === attack.id)) prompts.push({ role: "damage", unit: attacker });
  const automatic=prompts.find(p=>p.unit.automationMode==='npc'&&!p.unit.automationSuspended);
  if(automatic&&!state.showcase&&!npcAutoRollBusy&&!state.hardPaused&&window.SANpcDice)setTimeout(()=>{if(!npcAutoRollBusy&&!state.hardPaused)gmNpcRollPrompts.querySelector(`[data-roll-role="${automatic.role}"][data-unit-id="${CSS.escape(automatic.unit.id)}"] [data-gm-auto-roll]`)?.click();},0);
  const signature = `${attack.id}|${attack.phase}|${prompts.map(({ role, unit }) => `${role}:${unit.id}:${unit.exertionCurrent}:${unit.automationMode}`).join("|")}|${Boolean(window.SANpcDice)}|${npcAutoRollBusy}`;
  if (signature === gmNpcPromptSignature) return;
  gmNpcPromptSignature = signature;
  gmNpcRollPrompts.innerHTML = prompts.map(({ role, unit }) => {
    const definition = gmNpcRollDefinition(attack, role, unit);
    return `<form class="combat-action-form gm-npc-roll-prompt" data-gm-roll-form data-roll-role="${role}" data-unit-id="${escapeHtml(unit.id)}">
      <p class="gm-npc-roll-pool">${escapeHtml(definition.pool)}</p>
      <label>${escapeHtml(definition.label)}<input data-gm-roll-score type="number" step="0.1" inputmode="decimal" required ${npcAutoRollBusy ? "disabled" : ""} /></label>
      ${role!=='damage'&&unit.team==='npc'&&!unit.shipAi&&(!unit.automationMode||unit.automationMode==='off')?`<label>Exertion (+1D12 and +1 each)<input data-gm-roll-exertion type="number" value="0" min="0" max="${Number(unit.exertionCurrent)||0}" step="1" ${npcAutoRollBusy?'disabled':''}></label>`:''}
      <div class="gm-npc-roll-actions"><button type="submit" class="complete" ${npcAutoRollBusy ? "disabled" : ""}>Submit Manual Score</button><button data-gm-auto-roll type="button" ${definition.dice.length && window.SANpcDice && !npcAutoRollBusy ? "" : "disabled"}>${npcAutoRollBusy ? "Roll In Progress..." : window.SANpcDice ? (unit.team === "pc" ? "Roll for Player" : "Roll for NPC") : "Dice Loading..."}</button></div>
    </form>`;
  }).join("");
}

// Presentation of recorded evidence only; never reconstruct character modifiers from a total.
function opposedRollBreakdown(attack, role) {
  const roll=role==='attacker'?attack.attackerRoll:attack.defenseRoll;
  if(!roll)return role==='defender'&&attack.defenderCommand?.expired?'WINDOW EXPIRED':'Waiting';
  const number=value=>typeof value==='number'&&Number.isFinite(value)?String(value):'Unavailable';
  const modifiers=[],add=(label,value)=>{if(Number.isFinite(value)&&value!==0)modifiers.push(label+' '+(value>0?'+':'')+value);};
  const plan=attack.plan||{},result=attack.attackResult;
  if(role==='attacker')add('Attack adjustment',plan.attackModifier);
  else{
    add('Timed Defense',attack.timedDefenseBonus);add('Racial Defense',attack.racialDefenseBonus);add('Attacker effect',attack.attackerDefenseModifier);
    if(![attack.timedDefenseBonus,attack.racialDefenseBonus,attack.attackerDefenseModifier].some(Number.isFinite))add('Defense adjustment',attack.defenseBonus);
    if(Number.isFinite(plan.defenseMultiplier)&&plan.defenseMultiplier!==1)modifiers.push('Range ×'+plan.defenseMultiplier);
    add('Range',plan.defenseRangeModifier);if(attack.calledShot)add('Called shot',5);
  }
  const value=result?(role==='attacker'?'Final To-Hit: '+number(result.attackScore):'Final hit threshold: '+number(result.hitDefense)):(roll.mode==='manual'?'Manual score: ':roll.mode==='fixed'?'Fixed score: ':'Score: ')+number(roll.score);
  const outcome=result?(result.hit?(result.critical?'Critical hit':'Hit'):'Miss'):'Awaiting resolution';
  return [value+' · '+outcome,modifiers.join(' · ')].filter(Boolean).join('\n');
}

function renderAttackResolution(mine) {
  const attack = state?.attackResolution;
  let wait = '';
  if(attack){
    const role=attack.phase==='checks'&&!attack.defenseRoll?'defender':'attacker';
    const unit=state.units.find(u=>u.id===attack[role+'Id']);
    const gmOwns=attack.phase==='gmDamage'||unit?.team==='npc'||role==='attacker'&&(attack.rollController==='gm'||gmForcedAttackEntry===attack.id)||mode==='gm'&&role==='defender'&&gmForcedDefenseEntry;
    const own=mode==='gm'?gmOwns:!gmOwns&&unit?.id===mine?.id;
    const action=attack.phase==='gmDamage'?'apply damage':attack.phase==='damage'?'roll damage':role==='defender'?'roll Defense':'roll To-Hit';
    if(!own)wait=`Waiting for ${gmOwns?'GM':unit?.characterName||'player'} to ${action}…`;
  }
  if(!attack&&state?.itemResolution){
    const treatment=state.itemResolution,unit=state.units.find(u=>u.id===treatment.healerId);
    const gmOwns=treatment.phase==='gmDifficulty'||treatment.rollController==='gm'||unit?.team==='npc';
    const own=mode==='gm'?gmOwns:!gmOwns&&unit?.id===mine?.id;
    const action=treatment.phase==='gmDifficulty'?'set the First Aid difficulty':treatment.phase==='healing'?'roll healing':'roll First Aid';
    if(!own)wait=`Waiting for ${gmOwns?'GM':unit?.characterName||'player'} to ${action}…`;
  }
  if(!attack&&!state?.itemResolution){
    const unit=state?.units.find(u=>!u.delayedAction?.automated&&(u.delayedAction?.awaitingRoll||u.pendingShipRolls?.some(r=>!(r.breachCheck&&u.team==='npc'&&u.automationMode&&u.automationMode!=='off'&&!u.automationSuspended))));
    const roll=unit?.delayedAction?.awaitingRoll?unit.delayedAction:unit?.pendingShipRolls?.find(r=>!(r.breachCheck&&unit.team==='npc'&&unit.automationMode&&unit.automationMode!=='off'&&!unit.automationSuspended));
    if(roll){
      const gmOwns=unit.team==='npc'||roll.rollController==='gm',own=mode==='gm'?gmOwns:!gmOwns&&unit.id===mine?.id;
      if(!own)wait=`Waiting for ${gmOwns?'GM':unit.characterName||'player'} to roll ${roll.label||'their ship action'}…`;
    }
  }
  // A paused manual NPC turn or queued resolution needs a GM decision, not a roll.
  // Keep the existing ship-roll notice for the player's own resolution/Delay.
  if(!wait&&!attack&&!state?.itemResolution&&mode==='player'&&mine&&state.hasEngagedClock&&!state.encounterEndedAt&&state.pausedForTurn&&!state.delayRequest){
    const pendingRoll=state.units.some(u=>!u.delayedAction?.automated&&(u.delayedAction?.awaitingRoll||u.pendingShipRolls?.some(r=>!(r.breachCheck&&u.team==='npc'&&u.automationMode&&u.automationMode!=='off'&&!u.automationSuspended))));
    const active=state.units.find(u=>u.id===state.activeId);
    const automated=active?.automationMode&&active.automationMode!=='off'&&!active.automationSuspended;
    const legacyWait=state.activeAction?state.activeAction.unitId!==mine.id:active?.team==='npc'&&!automated&&!active.consoleHold;
    const gmWait=typeof state.waitingForGm==='boolean'?state.waitingForGm:legacyWait;
    if(!pendingRoll&&gmWait&&state.activeAction?.unitId!==mine.id)wait='Waiting for GM.';
  }
  window.SAResultFeedback?.waiting(wait);
  if (!attack) {
    if (!state?.itemResolution) clearPostedCombatPrompt();
    gmForcedDefenseEntry = false;
    gmForcedAttackEntry = '';
    gmNpcPromptSignature = "";
    if (gmNpcRollPrompts) gmNpcRollPrompts.innerHTML = "";
    attackResolutionPanel?.classList.add("hidden");
    return;
  }

  if (mode === "player" && mine) {
    let request = null;
    if (attack.phase === "checks" && attack.defenseRoll && mine.id === attack.attackerId && !attack.attackerRoll && attack.rollController!=='gm') {
      const attackSkill = attack.plan?.attackSkill || (attack.attackType === "melee" ? "Melee" : "Projectile");
      request = {
        type: "sa-combat-roll-request",
        attackId: attack.id,
        rollRole: "attacker",
        skill: attackSkill,
        difficulty: Number(attack.defenseRoll.score)+(Number(attack.defenseBonus)||0),
        attribute: attack.plan?.attackAttribute || "dexterity",
        bonusDice: attack.attackType === "melee" ? [] : (attack.aimDice || (attack.aimDie ? [attack.aimDie] : [])),
        subtitle: `Roll ${attack.plan?.attackAttribute || "dexterity"} + ${attackSkill}. The app will add the weapon, Charge, and Range modifiers after both Scores arrive.`,
      };
    } else if (attack.phase === "checks" && mine.id === attack.defenderId && !attack.defenseRoll) {
      request = {
        type: "sa-combat-roll-request",
        attackId: attack.id,
        rollRole: "defender",
        skill: "Dodge",
        bonusDice: [],
        subtitle: "Roll Dexterity + Dodge. Range and Defense modifiers are applied automatically.",
      };
      if (attack.defenderCommand) {
        postCombatMessage({
          type: "sa-combat-roll-timer",
          attackId: attack.id,
          remaining: attack.defenderCommand.remaining,
          expired: attack.defenderCommand.expired,
        });
      }
    } else if (attack.phase === "damage" && mine.id === attack.attackerId && !attack.damageRoll && attack.rollController!=='gm') {
      request = {
        type: "sa-combat-damage-request",
        attackId: attack.id,
        weaponName: attack.weaponName,
        targetName: attack.defenderName,
        rollPurpose:({accuracy:"To-Hit adjustment",damageCount:"damage-count die",scatter:"scatter distance",direction:"scatter direction"})[attack.followup?.kind]||"",
        damageFormula: attack.plan.damageFormula,
        damageFormulaSupported: attack.plan.damageFormulaSupported,
        specialRules: attack.plan.specialRules,
        critical: Boolean(attack.attackResult?.critical),
        calledShot: Boolean(attack.calledShot),
        criticalDamageDisabled: Boolean(attack.plan.criticalDamageDisabled),
      };
    }
    if (request) {
      const key = request.attackId + ":" + request.type + ":" + (request.rollRole || "damage");
      if (key !== lastCombatPromptKey) {
        lastCombatPromptKey = key;
        postCombatMessage(request);
      }
    } else {
      clearPostedCombatPrompt(attack.id);
    }
  }

  if (mode !== "gm") {
    attackResolutionPanel?.classList.add("hidden");
    return;
  }

  attackResolutionPanel.classList.remove("hidden");
  attackResolutionTitle.textContent = attack.attackerName + " vs " + attack.defenderName;
  attackResolutionMeta.textContent = attack.weaponName + " at " + attack.distance + " unit" + (attack.distance === 1 ? "" : "s") + " | " + attack.plan.rangeExplanation + " | Card rules: " + (attack.plan.specialRules || "None");
  attackRollStatus.textContent = opposedRollBreakdown(attack,'attacker');
  defenseRollStatus.textContent = opposedRollBreakdown(attack,'defender');
  attackRollStatus.style.whiteSpace = defenseRollStatus.style.whiteSpace = 'pre-line';
  const critical = Boolean(attack.attackResult?.critical);
  attackCriticalNotice.hidden = !critical;
  attackCriticalNotice.textContent = attack.calledShot
    ? "CRITICAL EFFECT - NO DOUBLE DAMAGE"
    : attack.plan.criticalDamageDisabled
      ? "CRITICAL HIT - CARD PREVENTS DOUBLING"
      : "CRITICAL HIT - DAMAGE DOUBLED";

  const attacker = state.units.find((unit) => unit.id === attack.attackerId);
  const defender = state.units.find((unit) => unit.id === attack.defenderId);
  renderGmNpcRollPrompts(attack, attacker, defender);
  const awaitingPlayer=Boolean(wait)&&!gmForcedDefenseEntry&&gmForcedAttackEntry!==attack.id;
  attackResolutionPanel.classList.toggle('awaiting-player',awaitingPlayer);
  attackResolutionPanel.setAttribute('role',awaitingPlayer?'region':'dialog');
  gmResolveDefender.hidden = !(attack.phase === "checks" && !attack.defenseRoll && defender?.team === "pc" && !gmForcedDefenseEntry);
  gmResolveAttacker.hidden = !(attacker?.team === 'pc' && attack.rollController !== 'gm' && gmForcedAttackEntry !== attack.id && ((attack.phase === 'checks' && attack.defenseRoll && !attack.attackerRoll) || (attack.phase === 'damage' && !attack.damageRoll)));
  gmResolveAttacker.textContent = attack.phase === 'damage' ? 'Resolve Damage for Player' : 'Resolve To-Hit for Player';

  const confirmNpcDamage = attack.phase === "gmDamage" && defender?.team === "npc" && attack.damageSummary;
  gmNpcDamageForm.hidden = !confirmNpcDamage;
  if (!confirmNpcDamage) {
    gmNpcDamageBreakdown.innerHTML = "";
    if (document.activeElement !== gmNpcFinalDamage) gmNpcFinalDamage.value = "";
  }
  if (confirmNpcDamage) {
    const summary = attack.damageSummary;
    const beforeHp = Math.max(0, Number(defender.currentHp) || 0);
    const remaining = Math.max(0, beforeHp - summary.applied);
    gmNpcDamageBreakdown.innerHTML =
      '<div><span>Rolled Damage</span><strong>' + summary.rolled + '</strong></div>' +
      '<div><span>Critical Multiplier</span><strong>' + (summary.beforeReduction !== summary.rolled ? "x2 = " + summary.beforeReduction : "None") + '</strong></div>' +
      '<div><span>Damage Reduction</span><strong>' + summary.reduction + '</strong></div>' +
      '<div><span>Final Damage</span><strong>' + summary.applied + '</strong></div>' +
      '<div><span>HP</span><strong>' + beforeHp + ' -> ' + remaining + ' / ' + Math.max(1, Number(defender.maximumHp) || 1) + '</strong></div>';
    if (document.activeElement !== gmNpcFinalDamage) gmNpcFinalDamage.value = String(summary.applied);
  }
}
function renderPlayerCombatPreview(record) {
  const stats = playerPreviewStats(record);
  const signature = `${record?.id || "preview"}|${stats.name}|${stats.playerName}|${stats.speed}|${stats.color}`;
  const current = unitList.querySelector(".combat-preview-card");
  if (!current || current.dataset.previewSignature !== signature) {
    playerPreviewStartedAt = performance.now();
    unitList.innerHTML = `
      <article class="unit-card own-unit combat-preview-card" data-preview-signature="${escapeHtml(signature)}" style="--bar-color:${escapeHtml(stats.color)};--bar-rgb:${hexToRgb(stats.color).r}, ${hexToRgb(stats.color).g}, ${hexToRgb(stats.color).b};--own-flare-left:50%;">
        <div class="unit-top">
          <div>
            <div class="unit-name">${escapeHtml(stats.name)}</div>
            <div class="unit-owner">${escapeHtml(stats.playerName)} - Speed ${formatSpeed(stats.speed)}%/sec preview</div>
          </div>
          <div class="unit-readout">
            <strong data-combat-preview-percent>0%</strong>
            <span>Combat Preview</span>
          </div>
        </div>
        <div class="meter"><div class="fill combat-preview-fill" style="width:0%"></div></div>
      </article>
    `;
  }
  if (playerPreviewFrame === null) playerPreviewFrame = requestAnimationFrame(animatePlayerCombatPreview);
}

function renderItemResolution(mine) {
  const resolution = state?.itemResolution;
  if (!resolution) {
    firstAidResolutionPanel?.classList.add("hidden");
    return;
  }
  if (mode === "player" && mine?.id === resolution.healerId && resolution.rollController!=='gm') {
    let request = null;
    if (resolution.phase === "roll" && !resolution.roll) request = {
      type: "sa-combat-roll-request", attackId: resolution.id, resolutionId: resolution.id, rollRole: "firstAid",
      skill: "First Aid", attribute: "intellect", difficulty: resolution.difficulty,
      subtitle: `Treating ${resolution.targetName}. Roll Intellect + First Aid against Difficulty ${resolution.difficulty}.`,
    };
    if (resolution.phase === "healing" && !resolution.healingRoll) request = {
      type: "sa-combat-healing-request", attackId: resolution.id, resolutionId: resolution.id, healing: true,
      weaponName: "First Aid", targetName: resolution.targetName, damageFormula: resolution.healingFormula,
      addScore: resolution.useKit ? Number(resolution.roll?.score) || 0 : 0,
    };
    if (request) {
      const key = `${resolution.id}:${request.type}`;
      if (key !== lastCombatPromptKey) { lastCombatPromptKey = key; postCombatMessage(request); }
    } else clearPostedCombatPrompt(resolution.id);
  }
  if (mode === 'player' && resolution.rollController === 'gm') clearPostedCombatPrompt(resolution.id);
  if (mode !== "gm") { firstAidResolutionPanel?.classList.add("hidden"); return; }
  firstAidResolutionPanel.classList.remove("hidden");
  const awaitingPlayer=resolution.phase!=='gmDifficulty'&&resolution.rollController!=='gm'&&state.units.find(u=>u.id===resolution.healerId)?.team==='pc';
  firstAidResolutionPanel.classList.toggle('awaiting-player',awaitingPlayer);
  firstAidResolutionPanel.setAttribute('role',awaitingPlayer?'region':'dialog');
  firstAidResolutionTitle.textContent = `${resolution.healerName} -> ${resolution.targetName}`;
  firstAidResolutionMeta.textContent = resolution.useKit ? "First Aid Kit committed" : "No First Aid Kit used";
  firstAidResolutionSummary.innerHTML = `<div><span>Treatment Speed</span><strong>${Number(resolution.treatmentRating).toFixed(1)}</strong></div><div><span>Base Difficulty</span><strong>${resolution.baseDifficulty}</strong></div><div><span>Status</span><strong>${resolution.phase === "gmDifficulty" ? "GM SETS DIFFICULTY" : resolution.phase === "roll" ? "WAITING FOR SKILL CHECK" : "WAITING FOR HEALING ROLL"}</strong></div>`;
  firstAidResolutionForm.hidden = false;
  let exertionLabel=firstAidResolutionForm.querySelector('[data-npc-aid-exertion]');
  if(!exertionLabel){exertionLabel=document.createElement('label');exertionLabel.dataset.npcAidExertion='';exertionLabel.innerHTML='Exertion used in final score (+1D12 and +1 each)<input type="number" min="0" step="1" value="0">';firstAidResolutionForm.append(exertionLabel);}
  const healer=state.units.find(u=>u.id===resolution.healerId),spendInput=exertionLabel.querySelector('input');
  exertionLabel.hidden=resolution.phase!=='roll'||healer?.team!=='npc'||healer.shipAi||Boolean(healer.automationMode&&healer.automationMode!=='off');
  if(exertionLabel.dataset.receipt!==resolution.id||exertionLabel.hidden)spendInput.value='0';
  exertionLabel.dataset.receipt=resolution.id;spendInput.max=String(healer?.exertionCurrent||0);spendInput.disabled=exertionLabel.hidden;
  if (resolution.phase === "gmDifficulty") {
    firstAidResolutionLabel.textContent = "Final Difficulty";
    if (document.activeElement !== firstAidResolutionValue) firstAidResolutionValue.value = String(resolution.difficulty);
    firstAidResolutionValue.min = "1";
    firstAidResolutionSubmit.textContent = "Send Roll Prompt";
  } else if (resolution.phase === "roll") {
    firstAidResolutionLabel.textContent = "GM Manual Skill Score";
    if (document.activeElement !== firstAidResolutionValue) firstAidResolutionValue.value = "";
    firstAidResolutionValue.min = "0";
    firstAidResolutionSubmit.textContent = "Resolve Skill Roll for Player";
  } else {
    firstAidResolutionLabel.textContent = `GM Manual ${resolution.healingFormula} Total`;
    if (document.activeElement !== firstAidResolutionValue) firstAidResolutionValue.value = "";
    firstAidResolutionValue.min = "0";
    firstAidResolutionSubmit.textContent = "Resolve Healing Roll for Player";
  }
}

function renderAreaEffects() {
  if (!combatAreaEffects || !state?.areaEffects?.length) {
    if (combatAreaEffects) { combatAreaEffects.hidden = true; combatAreaEffects.innerHTML = ""; }
    return;
  }
  combatAreaEffects.hidden = false;
  combatAreaEffects.innerHTML = state.areaEffects.map((effect) => {
    if (effect.kind === "smoke") return `<div class="combat-area-effect smoke"><strong>SMOKE CLOUD</strong><span>6-unit radius | -${Number(effect.penalty) || 0} Perception and Projectile</span><small>Weakens in ${Math.max(0, Number(effect.weakenRemaining) || 0).toFixed(1)} sec</small></div>`;
    return `<div class="combat-area-effect"><strong>${escapeHtml(effect.label || "AREA EFFECT")}</strong></div>`;
  }).join("");
}

function render() {
  if(window.SAExploreSession?.active()===false)return;
  const nextPanelKey=state?.activeId?`${state.activeId}:${activeUnit()?.turnSerial||0}`:'';
  if(nextPanelKey!==panelTurnKey){collapsedNpcTurnId='';collapsedPlayerTurnId='';panelTurnKey=nextPanelKey;}
  if (!currentRoomCode && mode !== "welcome" && mode !== "roomJoin") {
    mode = "welcome";
    safeLocalStorageSet("sa-atb-mode", mode);
  }

  welcomePanel.classList.toggle("hidden", mode !== "welcome");
  roomJoinPanel.classList.toggle("hidden", mode !== "roomJoin");
  joinPanel.classList.toggle("hidden", mode !== "join");
  gmPanel.classList.toggle("hidden", mode !== "gm");
  playerPanel.classList.toggle("hidden", mode !== "player");
  gmTopControls.classList.toggle("hidden", mode !== "gm");
  playerTopControls.classList.toggle("hidden", mode !== "player");
  topbar.classList.toggle("hidden", mode === "welcome");
  connectionStatus.classList.toggle("hidden", mode === "welcome");
  initiativePanel.classList.toggle("hidden", mode === "welcome" || mode === "roomJoin" || mode === "join");
  logPanel.classList.toggle("hidden", mode === "welcome" || mode === "roomJoin" || mode === "join");
  document.body.classList.toggle("welcome-mode", mode === "welcome");
  document.body.classList.toggle("player-mode", mode === "player");
  document.body.classList.toggle("ring-view-mode", visualMode === "ring");
  document.body.classList.toggle("clock-active", Boolean(state?.running) && !state?.rollPaused && !state?.pausedForTurn && !state?.holdPaused && !state?.hardPaused && !state?.attackResolution && !state?.itemResolution);
  document.body.classList.toggle("hard-paused", Boolean(state?.hardPaused));
  renderPcBuilder();
  renderGmCampaignPcPicker();

  if (!state) {
    delayModalState = null;
    queuedEffectModalState = null;
    renderDelayDialog();
    renderQueuedEffectDialog();
    roomCode.textContent = currentRoomCode || "----";
    playerRoomCode.textContent = currentRoomCode || "----";
    activePanel.classList.add("hidden");
    unitList.innerHTML = "";
    if (combatAreaEffects) { combatAreaEffects.hidden = true; combatAreaEffects.innerHTML = ""; }
    logList.innerHTML = "";
    gmPanicPause.classList.add("hidden");
    gmMuteSound.classList.add("hidden");
    gmTopControls.classList.add("hidden");
    playerTopControls.classList.add("hidden");
    visualModeToggle.classList.add("hidden");
    attackResolutionPanel?.classList.add("hidden");
    firstAidResolutionPanel?.classList.add("hidden");
    gmNpcAttackDialog?.classList.add("hidden");
    closeTurnPanel();
    hideActionSheet();
    clearPostedCombatPrompt();
    return;
  }

  const starshipCombat = Boolean(state.starships?.length);
  const wasStarshipLayout = document.body.classList.contains('paired-combat-layout');
  const starshipEncounterKey = starshipCombat ? state.starships.filter(ship=>!ship.isMissile).map((ship) => ship.id).join("|") : "";
  visualMode = starshipCombat ? shipVisualMode : surfaceVisualMode;
  document.body.classList.toggle("ring-view-mode", visualMode === "ring");
  lastStarshipEncounterKey = starshipEncounterKey;
  document.body.classList.toggle("starship-combat-mode", starshipCombat);
  document.body.classList.toggle('paired-combat-layout', starshipCombat);
  if (!starshipCombat && (wasStarshipLayout || !state.arena)) restoreCombatControls();
  logPanel.classList.toggle("hidden", mode === "welcome" || mode === "roomJoin" || mode === "join" || starshipCombat);

  roomCode.textContent = state.roomCode;
  playerRoomCode.textContent = state.roomCode;
  activePanel.classList.toggle("hidden", mode === "welcome" || mode === "roomJoin" || mode === "join");

  const ready = state.units.filter((unit) => unit.atb >= state.threshold && !hasAnyDelay(unit));
  readyCount.textContent = `${ready.length} Ready`;
  clockState.textContent = statusText();
  if (playerClock) playerClock.textContent = statusText();
  updateGmClockButton();
  enableAlerts.textContent = playerAlertLabel();
  const soundsMuted = mode === "gm" ? gmSoundsMuted : !alertsEnabled;
  gmMuteSound.classList.toggle("hidden", (mode !== "gm" && mode !== "player") || embeddedCombat);
  gmMuteSound.classList.toggle("muted", soundsMuted);
  gmMuteSound.title = soundsMuted ? "Unmute sounds" : "Mute sounds";
  gmMuteSound.setAttribute("aria-label", gmMuteSound.title);
  visualModeToggle.classList.toggle("hidden", mode !== "gm" && mode !== "player");
  visualModeToggle.textContent = visualMode === "ring" ? "ATB Bars" : "Tactical Ring";
  visualModeToggle.classList.toggle("ring-active", visualMode === "ring");
  undoLastTiming.disabled = !state.undoAvailable;
  undoLastTiming.title = state.undoAvailable ? "Undo the GM's last combat change" : "No combat change to undo";
  playerActionLogToggle.checked = playerActionLogEnabled;
  playerActionLogToggle.closest(".combat-log-toggle")?.classList.toggle("hidden", mode !== "player");
  renderDelayDialog();
  renderQueuedEffectDialog();
  renderActivePanel();
  const holding=state.units.filter(u=>u.consoleHold);
  consoleHoldTray.hidden=!holding.length||state.starships?.length>0;
  window.SALiveDOM.render(consoleHoldTray,holding.map(u=>`<span style="color:${/^#[0-9a-f]{6}$/i.test(u.color)?u.color:'#75ffc4'}">${escapeHtml(u.characterName)}: HOLDING 99% ${mode==='gm'||u.id===myUnitId?`<button type="button" data-resume-console="${escapeHtml(u.id)}">Resume</button>`:''}</span>`).join(''));
  renderRejoinOptions();
  const active = activeUnit();
  // A GM iframe shares origin storage with player perspectives in Explore
  // Features. Never let a remembered player id overwrite the active NPC's
  // action controls when the GM view renders.
  const mine = mode === "player" ? state.units.find((unit) => unit.id === myUnitId) : null;
  const playerDeathSequence = mode === "player" && defeatSequenceActive();
  if (mode === "gm" && active && !state.attackResolution) {
    window.SACombatActions?.render({ mine: active, state, isMyTurn: state.activeId === active.id, hasPendingDelayRequest: false });
  }
  const playerPreviewMode = mode === "player" && embeddedPlayer && Boolean(playerPreviewRecord) && (!mine || Boolean(state.encounterEndedAt));
  const waitingThree = mine?.timedAction?.kind === "wait";
  const movingThroughShip = mine?.timedAction?.kind === "move" && Boolean(mine.location?.starshipId || mine.location?.arenaId==='surface');
  const showMineOverlay = mode === "player" && !playerPreviewMode && !playerDeathSequence && Boolean(mine) && !waitingThree && !movingThroughShip && !state.attackResolution && (active?.id === myUnitId || (hasAnyDelay(mine) && !state.activeAction));
  playerPanel.classList.toggle("idle-player-panel", mode === "player" && !showMineOverlay);
  document.body.classList.toggle("own-turn-active", showMineOverlay);
  document.body.classList.toggle("other-turn-active", mode === "player" && !playerDeathSequence && (Boolean(state.activeAction) || (Boolean(active) && active.id !== myUnitId)));
  document.body.classList.toggle("player-combat-preview", playerPreviewMode);
  if (embeddedPlayer && window.parent !== window) {
    window.parent.postMessage({ type: "sa-combat-layout", preview: playerPreviewMode }, window.location.origin);
  }
  if (playerPreviewMode) {
    visualModeToggle.classList.add("hidden");
    attackResolutionPanel?.classList.add("hidden");
    gmNpcAttackDialog?.classList.add("hidden");
    hideActionSheet();
  }

  renderAreaEffects();
  const gmControls = document.getElementById("gmTopControls");
  if (mode === "gm" && gmControls && gmPanicPause.parentElement !== gmControls) gmControls.append(gmPanicPause);
  if (starshipCombat) {
    starshipStatusList.hidden = true;
    starshipStatusList.innerHTML = "";
  } else {
    renderStarshipStatuses();
  }
  const sorted = [...state.units].sort((a, b) => {
    if (mode === "player") {
      if (a.id === myUnitId && b.id !== myUnitId) return -1;
      if (b.id === myUnitId && a.id !== myUnitId) return 1;
    }
    return b.atb - a.atb || (b.speed || 0) - (a.speed || 0);
  });
  if (playerPreviewMode) {
    renderPlayerCombatPreview(playerPreviewRecord);
  } else {
    stopPlayerPreviewAnimation();
    if (starshipCombat) {
      renderShipCombatColumns();
    } else if (visualMode === "ring") {
      window.SALiveDOM.render(unitList, tacticalRingMarkup(state.units));
    } else {
      renderUnitList(sorted);
    }
  }
  syncGmCommandWindowVisibility();

  if (mine) {
    if (myCharacter) myCharacter.textContent = mine.characterName;
    myUnitCard.innerHTML = "";
    myTurnBanner.classList.toggle("hidden", !showMineOverlay);
    renderPlayerCommand(mine);
  } else if (mode === "player") {
    if (myCharacter) myCharacter.textContent = "Not Connected";
    myUnitCard.innerHTML = "";
    myTurnBanner.classList.add("hidden");
    renderPlayerCommand(null);
  }

  if (state.attackResolution || state.itemResolution || playerDeathSequence) {
    closeTurnPanel();
    hideActionSheet();
  }
  if (playerDeathSequence) {
    attackResolutionPanel?.classList.add("hidden");
    firstAidResolutionPanel?.classList.add("hidden");
  } else {
    renderAttackResolution(mine || null);
    renderItemResolution(mine || null);
  }

  window.SALiveDOM.render(logList, state.log
    .slice()
    .reverse()
    .map((entry) => `<div><strong>${escapeHtml(entry.at)}</strong> ${window.SAHealthDisplay.logMarkup(entry,mode === "gm")}</div>`)
    .join(""));

  if (!state.pausedForTurn && turnPanelOpen()) closeTurnPanel();
  if (!playerDeathSequence) notifyTurnIfNeeded();
  notifyInterruptionIfNeeded();
  notifyDamageIfNeeded();
  queueGmDelayRequestPrompt();
  syncEmbeddedModalViewport();
  positionTurnControls();
  if (!starshipCombat) mountCombatClock(document.querySelector('.surface-combat-clock'));
  if(!embeddedViewInitializing)window.SAViewReady?.();
}

function renderPlayerCommand(mine) {
  const command = commandFor(mine);
  const isMyTurn = Boolean(mine && state.activeId === mine.id && !state.attackResolution);
  const delay = activeDelayFor(mine);
  const timed = mine?.timedAction || null;
  const hasPendingDelayRequest = Boolean(state.delayRequest && state.delayRequest.unitId === mine?.id);
  if (!isMyTurn || (collapsedPlayerTurnId && collapsedPlayerTurnId !== mine?.id)) collapsedPlayerTurnId = "";
  const playerTurnCollapsed = isMyTurn && collapsedPlayerTurnId === mine?.id;
  myTurnBanner.classList.toggle("player-turn-collapsed", playerTurnCollapsed);
  collapsePlayerTurn?.classList.toggle("hidden", !isMyTurn || playerTurnCollapsed);
  restorePlayerTurn?.classList.toggle("hidden", !playerTurnCollapsed);
  window.SACombatActions?.syncCampaignLoadout(playerPreviewRecord, mine);
  window.SACombatActions?.render({ mine, state, isMyTurn, hasPendingDelayRequest });

  playerTurnTitle.textContent = timed && !isMyTurn
    ? timed.kind === "defense" ? "DEFENSE" : timed.kind === "move" ? "MOVING" : "WAIT 3"
    : delay && !isMyTurn ? "DELAY TIME" : "YOUR TURN";
  playerTurnActions.classList.toggle("hidden", !isMyTurn || Boolean(delay) || Boolean(timed));
  playerDelay.disabled = hasPendingDelayRequest;
  playerDelay.title = "Request Delay";
  playerEndTurn.disabled = hasPendingDelayRequest || playerEndTurnPending;
  playerEndTurn.textContent = playerEndTurnPending ? "Resolving..." : "Pass";

  if (timed && !isMyTurn) {
    const percent = Math.max(0, Math.min(100, (Number(timed.remaining) / Math.max(0.1, Number(timed.total))) * 100));
    playerCommandDial.classList.remove("hidden");
    playerCommandDial.style.setProperty("--command-percent", `${percent}%`);
    playerCommandTime.textContent = formatSeconds(timed.remaining);
    playerCommandStatus.textContent = timed.kind === "defense"
      ? "Dodge is doubled while Defense remains active."
      : timed.kind === "move"
        ? "Your immediate action begins when movement ends."
        : "Your Command Window will resume with its remaining time.";
    return;
  }

  if (delay && !isMyTurn) {
    playerCommandDial.classList.remove("hidden");
    playerCommandDial.style.setProperty("--command-percent", `${delayPercent(delay)}%`);
    playerCommandTime.textContent = formatSeconds(delaySeconds(delay));
    playerCommandStatus.textContent = delayText(delay);
    return;
  }

  playerCommandDial.classList.toggle("hidden", !isMyTurn || !command);
  if (!isMyTurn) {
    playerCommandStatus.textContent = "Watch the ATB monitor for your next action.";
    return;
  }
  if (hasPendingDelayRequest) {
    playerCommandStatus.textContent = "Waiting for GM to set the delay.";
    return;
  }
  if (!command) {
    playerCommandStatus.textContent = state.activeSource === "step"
      ? "Manual step turn. No Command Window limit."
      : "Choose the action your character takes.";
    return;
  }
  const percent = command.expired ? 0 : commandPercent(command);
  playerCommandDial.style.setProperty("--command-percent", `${percent}%`);
  playerCommandTime.textContent = formatSeconds(command.remaining);
  playerCommandStatus.textContent = command.expired
    ? "Your action is about to be interrupted!"
    : command.remaining <= 10
      ? "Time is almost up!"
      : "Choose your action before your Command Window closes.";
}

function syncGmCommandWindowVisibility() {
  gmCommandWindowWrap.classList.toggle("hidden", gmTeam.value !== "pc");
}

function queueGmDelayRequestPrompt() {
  if (mode !== "gm" || !state?.delayRequest) return;
  if (lastHandledDelayRequest === state.delayRequest.id) return;
  lastHandledDelayRequest = state.delayRequest.id;
  setTimeout(() => {
    if (mode !== "gm" || !state?.delayRequest || lastHandledDelayRequest !== state.delayRequest.id) return;
    const request = state.delayRequest;
    openDelayDialog(request.unitId, request.kind, request.id);
  }, 0);
}

function renderActionChoices() {
  playerActionChoices.innerHTML = actionLogChoices
    .map(([label, value]) => `<button type="button" data-action-log="${escapeHtml(value)}">${escapeHtml(label)}</button>`)
    .join("");
}

function hideActionSheet() {
  playerActionSheet.classList.add("hidden");
  if (actionLogTimeout) {
    clearTimeout(actionLogTimeout);
    actionLogTimeout = null;
  }
}

async function submitPlayerActionLog(label = "has taken an action") {
  if (!pendingActionLog) return;
  const pending = pendingActionLog;
  pendingActionLog = null;
  hideActionSheet();
  await action({ action: "logPlayerAction", id: pending.unitId, label }, "tap");
}

function queuePlayerActionLog(unit) {
  if (!playerActionLogEnabled || !unit) return;
  pendingActionLog = {
    unitId: unit.id,
    characterName: unit.characterName,
  };
  setTimeout(() => {
    if (!pendingActionLog || pendingActionLog.unitId !== unit.id || mode !== "player") return;
    playerActionSheet.classList.remove("hidden");
    if (actionLogTimeout) clearTimeout(actionLogTimeout);
    actionLogTimeout = setTimeout(() => {
      submitPlayerActionLog("has taken an action");
    }, ACTION_LOG_TIMEOUT_MS);
  }, 1000);
}

function ringUnitsForGroup(groupId) {
  if (!groupId) return state?.units || [];
  if (groupId === "other") {
    const shipIds = new Set((state?.starships || []).map((ship) => ship.id));
    return (state?.units || []).filter((unit) => !shipIds.has(unit.location?.starshipId));
  }
  return (state?.units || []).filter((unit) => unit.location?.starshipId === groupId);
}

function ringIndexFromPointer(event, groupId = "") {
  const svg = event.target?.closest?.(".tactical-ring-svg") || unitList.querySelector(`.tactical-ring-svg[data-ring-group="${CSS.escape(groupId)}"]`);
  const groupUnits = ringUnitsForGroup(groupId);
  if (!svg || !groupUnits.length) return -1;
  const rect = svg.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 320;
  const y = ((event.clientY - rect.top) / rect.height) * 320;
  const degrees = (Math.atan2(y - 160, x - 160) * 180) / Math.PI + 90;
  const angle = (degrees + 360) % 360;
  const units = ringOrderedUnits(groupUnits);
  return Math.max(0, Math.min(units.length - 1, Math.floor(angle / (360 / units.length))));
}

function moveRingUnit(id, targetIndex, groupId = "") {
  const units = ringOrderedUnits(ringUnitsForGroup(groupId));
  const fromIndex = units.findIndex((unit) => unit.id === id);
  if (fromIndex < 0 || targetIndex < 0 || targetIndex === fromIndex) return;
  const [unit] = units.splice(fromIndex, 1);
  units.splice(targetIndex, 0, unit);
  const groupIds = new Set(units.map((entry) => entry.id));
  let nextGroupIndex = 0;
  const merged = ringOrderedUnits(state.units).map((entry) => groupIds.has(entry.id) ? units[nextGroupIndex++] : entry);
  setRingOrderFromUnits(merged);
  ringMovedId = id;
  if (ringMovedTimeout) clearTimeout(ringMovedTimeout);
  ringMovedTimeout = setTimeout(() => {
    ringMovedId = "";
    if (visualMode === "ring") render();
  }, 1000);
  if(state?.starships?.length)renderShipCombatColumns();else unitList.innerHTML=tacticalRingMarkup(state.units);
  window.SACombatMap?.renderInlineMaps?.(unitList);
}

function clearRingDrag() {
  if (ringDrag?.timer) clearTimeout(ringDrag.timer);
  ringDrag = null;
  document.body.classList.remove("ring-dragging");
}

joinPlayer.addEventListener("click", async () => {
  enablePlayerAlerts();
  const selected = selectedCampaignCharacter();
  if (!selected) return;
  let unlocked;
  try {
    unlocked = await campaignRequest("/api/campaign/character/unlock", {
      method: "POST",
      body: JSON.stringify({
        code: currentRoomCode,
        characterId: selected.id,
        pcCode: campaignCharacterPin.value,
      }),
    });
  } catch (error) {
    campaignCharacterStatus.textContent = error.message;
    campaignCharacterStatus.classList.add("error");
    return;
  }
  campaignCharacterStatus.classList.remove("error");
  campaignCharacterId = selected.id;
  campaignCharacterToken = unlocked.token;
  safeLocalStorageSet("sa-atb-campaign-character-id", campaignCharacterId);
  safeLocalStorageSet(campaignTokenKey(currentRoomCode, campaignCharacterId), campaignCharacterToken);
  connectCampaignEvents();
  const pcStats = calculatedPcStats();
  const next = await action({
    action: "join",
    playerName: playerName.value || "Player",
    characterName: characterName.value || "Character",
    speed: pcStats.speed,
    commandWindow: pcStats.commandWindow,
    color: playerColor.value,
    controlledBy: "player",
    team: "pc",
    actorType: "character",
    characterId: selected.id,
  });
  if (!next) return;
  const unit = next.units.find((entry) => entry.characterId === selected.id) || next.units[next.units.length - 1];
  myUnitId = unit.id;
  safeLocalStorageSet("sa-atb-unit-id", myUnitId);
  visualMode = "bars";
  setMode("player");
  if (selectedCharacterIcon) saveIconForCharacter(unit.characterName, selectedCharacterIcon);
});

function showMainMenuMessage(message, error = false) {
  if (!mainMenuMessage) return;
  mainMenuMessage.textContent = message;
  mainMenuMessage.classList.toggle("error", error);
}

const RECENT_CAMPAIGNS_KEY = "sa-recent-campaigns-v1";
let pendingCampaignBackup = null;

function recentCampaignList() {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_CAMPAIGNS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((entry) => entry?.name).slice(0, 12) : [];
  } catch {
    return [];
  }
}

function renderRecentCampaigns() {
  if (!recentCampaigns) return;
  const entries = recentCampaignList();
  recentCampaigns.innerHTML = `<option value="">${entries.length ? "Choose a recent campaign" : "No recent campaigns on this device"}</option>${entries.map((entry) => `<option value="${escapeHtml(entry.name)}">${escapeHtml(entry.name)}${entry.role ? ` - ${escapeHtml(entry.role)}` : ""}${entry.code ? ` (${escapeHtml(entry.code)})` : ""}</option>`).join("")}`;
}

function rememberRecentCampaign(campaign, role = "") {
  if (!campaign?.name) return;
  const entries = recentCampaignList().filter((entry) => !(entry.name === campaign.name && entry.code === campaign.code && entry.role === role));
  entries.unshift({ name: campaign.name, code: campaign.code || "", role, accessedAt: new Date().toISOString() });
  safeLocalStorageSet(RECENT_CAMPAIGNS_KEY, JSON.stringify(entries.slice(0, 12)));
  renderRecentCampaigns();
}

function setSecretVisibility(button, revealed) {
  const input = document.getElementById(button.dataset.visibilityTarget || "");
  if (!input) return;
  input.type = revealed ? "text" : "password";
  button.classList.toggle("revealed", revealed);
  const label = revealed ? "Hide" : "Show";
  const fieldName = input === mainCampaignName ? "Campaign Name" : input === mainGmCode ? "GM Code" : "PC identifier";
  button.setAttribute("aria-label", `${label} ${fieldName}`);
  button.title = `${label} ${fieldName}`;
}

function backupSummaryMarkup(summary, heading) {
  const updated = summary?.updatedAt ? new Date(summary.updatedAt).toLocaleString() : "Unknown";
  const exported = summary?.exportedAt ? new Date(summary.exportedAt).toLocaleString() : "";
  return `<strong>${heading}</strong><span>Session ${Number(summary?.sessionNumber) || 0} | Revision ${Number(summary?.revision) || 1}</span><small>Last updated: ${escapeHtml(updated)}</small>${exported ? `<small>Backup exported: ${escapeHtml(exported)}</small>` : ""}<small>${Number(summary?.characterCount) || 0} character${Number(summary?.characterCount) === 1 ? "" : "s"}</small>`;
}

function showBackupConflict(comparison) {
  hostedBackupSummary.innerHTML = backupSummaryMarkup(comparison.hosted, "Hosted Campaign");
  fileBackupSummary.innerHTML = backupSummaryMarkup(comparison.backup, "Backup File");
  hostedBackupSummary.classList.toggle("recommended", comparison.preferred === "hosted");
  fileBackupSummary.classList.toggle("recommended", comparison.preferred === "backup");
  backupConflictRecommendation.textContent = comparison.preferred === "hosted"
    ? "The hosted campaign appears newer. You may still restore the backup if that is the version you intended."
    : "The backup file appears newer. Restoring it is recommended, but the final choice remains yours.";
  backupConflictModal.classList.remove("hidden");
}

async function finishCampaignBackupLoad(choice = "") {
  if (!pendingCampaignBackup) return;
  showMainMenuMessage(choice ? "Loading the selected campaign version..." : "Reading campaign backup...");
  const response = await fetch("/api/campaign/backup/load", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ backup: pendingCampaignBackup, choice, gmCode: mainGmCode?.value || "" }),
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 409 && payload.requiresChoice) {
    showBackupConflict(payload.comparison);
    return;
  }
  if (!response.ok) throw new Error(payload.error || "Campaign backup could not be loaded.");
  backupConflictModal.classList.add("hidden");
  const campaign = payload.campaign;
  safeLocalStorageSet(`sa-gm-token-${campaign.code}`, payload.token);
  safeLocalStorageSet("sa-current-campaign-code", campaign.code);
  rememberRecentCampaign(campaign, "GM");
  window.location.href = `gm.html?campaign=${encodeURIComponent(campaign.code)}`;
}

async function openGmCampaignFromMenu({ create = false } = {}) {
  const name = mainCampaignName?.value.trim() || "";
  const gmCode = mainGmCode?.value || "";
  if (!name || !gmCode) {
    showMainMenuMessage("Enter a Campaign Name and GM Code first.", true);
    return;
  }
  try {
    const payload = await campaignRequest(create ? "/api/campaign/create" : "/api/campaign/open", {
      method: "POST",
      body: JSON.stringify({ name, gmCode }),
    });
    const roomCode = payload.campaign.code;
    safeLocalStorageSet(`sa-gm-token-${roomCode}`, payload.token);
    safeLocalStorageSet("sa-current-campaign-code", roomCode);
    rememberRecentCampaign(payload.campaign, "GM");
    window.location.href = `gm.html?campaign=${encodeURIComponent(roomCode)}`;
  } catch (error) {
    showMainMenuMessage(error.message, true);
  }
}

function clearPcLoginMatches() {
  if (!pcLoginMatches || !pcLoginMatchList) return;
  pcLoginMatches.hidden = true;
  pcLoginMatchList.innerHTML = "";
}

function finishPcCampaignLogin(payload) {
  const roomCode = payload.campaign.code;
  campaignCharacterId = payload.characterId;
  campaignCharacterToken = payload.token;
  safeLocalStorageSet("sa-character-campaign-code", roomCode);
  safeLocalStorageSet("sa-atb-campaign-character-id", campaignCharacterId);
  safeLocalStorageSet(campaignTokenKey(roomCode, campaignCharacterId), campaignCharacterToken);
  rememberRecentCampaign(payload.campaign, "PC");
  window.location.href = `character.html?campaign=${encodeURIComponent(roomCode)}&character=${encodeURIComponent(campaignCharacterId)}`;
}

async function openPcCampaignFromMenu(selection = null) {
  const name = mainCampaignName?.value.trim() || "";
  const identifier = mainPcCode?.value.trim() || "";
  if (!name || !identifier) {
    clearPcLoginMatches();
    showMainMenuMessage("Enter a Campaign Name and character identifier first.", true);
    return;
  }
  try {
    const payload = await campaignRequest("/api/campaign/player/open", {
      method: "POST",
      body: JSON.stringify({
        name,
        identifier,
        campaignCode: selection?.campaignCode || "",
        characterId: selection?.characterId || "",
      }),
    });
    if (payload.requiresSelection) {
      pcLoginMatchList.innerHTML = payload.matches.map((match) => `
        <button type="button" data-pc-match-character="${escapeHtml(match.characterId)}" data-pc-match-campaign="${escapeHtml(match.campaignCode)}">
          <strong>${escapeHtml(match.characterName)}</strong>
          <span>${escapeHtml(match.playerName)}</span>
        </button>
      `).join("");
      pcLoginMatches.hidden = false;
      showMainMenuMessage("More than one character matched. Choose the character you intended.", false);
      return;
    }
    clearPcLoginMatches();
    finishPcCampaignLogin(payload);
  } catch (error) {
    clearPcLoginMatches();
    showMainMenuMessage(error.message, true);
  }
}

createRoom?.addEventListener("click", () => openGmCampaignFromMenu({ create: true }));
welcomeBanner?.addEventListener("click", playWelcomeZigBurst);
enterGmCampaign?.addEventListener("click", () => openGmCampaignFromMenu());
enterPcCampaign?.addEventListener("click", () => openPcCampaignFromMenu());
mainGmCode?.addEventListener("keydown", (event) => { if (event.key === "Enter") openGmCampaignFromMenu(); });
mainPcCode?.addEventListener("keydown", (event) => { if (event.key === "Enter") openPcCampaignFromMenu(); });
mainPcCode?.addEventListener("input", clearPcLoginMatches);
mainCampaignName?.addEventListener("input", clearPcLoginMatches);
document.querySelectorAll("[data-visibility-target]").forEach((button) => {
  setSecretVisibility(button, false);
  button.addEventListener("click", () => setSecretVisibility(button, !button.classList.contains("revealed")));
});
recentCampaigns?.addEventListener("change", () => {
  if (!recentCampaigns.value) return;
  mainCampaignName.value = recentCampaigns.value;
  clearPcLoginMatches();
});
loadCampaignBackup?.addEventListener("change", async () => {
  const file = loadCampaignBackup.files?.[0];
  if (!file) return;
  try {
    pendingCampaignBackup = JSON.parse(await file.text());
    await finishCampaignBackupLoad();
  } catch (error) {
    showMainMenuMessage(error.message || "That file is not a valid campaign backup.", true);
    pendingCampaignBackup = null;
  } finally {
    loadCampaignBackup.value = "";
  }
});
cancelBackupLoad?.addEventListener("click", () => {
  backupConflictModal.classList.add("hidden");
  pendingCampaignBackup = null;
  showMainMenuMessage("Campaign backup load cancelled.");
});
useHostedCampaign?.addEventListener("click", () => finishCampaignBackupLoad("hosted").catch((error) => showMainMenuMessage(error.message, true)));
restoreBackupCampaign?.addEventListener("click", () => finishCampaignBackupLoad("backup").catch((error) => showMainMenuMessage(error.message, true)));
renderRecentCampaigns();
pcLoginMatchList?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-pc-match-character]");
  if (!button) return;
  void openPcCampaignFromMenu({
    campaignCode: button.dataset.pcMatchCampaign,
    characterId: button.dataset.pcMatchCharacter,
  });
});

backToWelcome.addEventListener("click", () => setMode("welcome"));
joinRoomCode.addEventListener("input", () => {
  joinRoomCode.value = joinRoomCode.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
});
confirmJoinRoom.addEventListener("click", async () => {
  const code = joinRoomCode.value.trim().toUpperCase();
  if (!code) return;
  let response;
  try {
    await loadCampaignForEncounter(code);
    response = await fetch(encounterStateUrl(code));
  } catch {
    setConnected(false, "Cannot reach the ATB room server. Check the room code or try again.");
    return;
  }
  if (!response.ok) {
    setConnected(false, "Room not found. Check the four-character room code.");
    return;
  }
  setRoom(await response.json());
  visualMode = "bars";
  setMode("join");
  renderCampaignCharacterPicker();
});
openGm.addEventListener("click", () => setMode("welcome"));
rejoinPlayer.addEventListener("click", () => {
  enablePlayerAlerts();
  myUnitId = rejoinSelect.value;
  safeLocalStorageSet("sa-atb-unit-id", myUnitId);
  visualMode = "bars";
  setMode("player");
});
campaignCharacterPicker?.addEventListener("change", syncCampaignCharacterSelection);
campaignCharacterPin?.addEventListener("input", () => {
  campaignCharacterStatus.classList.remove("error");
});

async function pressGmClockButton(event) {
  if (!state || gmClockActionPending) return;
  event?.preventDefault();
  event?.stopPropagation();
  const clockAction = gmPanicPause.dataset.clockAction || (state.hardPaused ? "resume" : shouldShowEngageClock() ? "start" : "pause");
  if (clockAction === "npc") return;
  gmClockActionPending = true;
  gmPanicPause.disabled = true;
  try {
    if (clockAction === "pause") {
      await action({ action: "setHardPaused", paused: true }, "pause");
      return;
    }
    if (clockAction === "resume") {
      const wasStopped = !state.running;
      await action({ action: "setHardPaused", paused: false }, "engage");
      if (wasStopped && !state.running) await action({ action: "setRunning", running: true }, state.hasEngagedClock ? "engage" : "firstStart");
      return;
    }
    await action({ action: "setRunning", running: true }, state.hasEngagedClock ? "engage" : "firstStart");
  } finally {
    gmClockActionPending = false;
    updateGmClockButton();
  }
}

gmPanicPause.addEventListener("click", pressGmClockButton);
visualModeToggle.addEventListener("click", () => {
  setVisualMode(visualMode === "ring" ? "bars" : "ring");
});
stepTick.addEventListener("click", () => action({ action: "step" }, "tap"));
resetAll.title="Close dialogs on every device and restore the preceding action when available";
let encounterConfirmationPending=false;
function confirmEncounterChange(title,message,acceptLabel,requiredText=null,dedicatedSound=false){
  if(encounterConfirmationPending)return Promise.resolve(false);
  encounterConfirmationPending=true;
  const encounterId=state?.encounterId;
  let doc=document;try{while(doc.defaultView.frameElement&&!doc.defaultView.frameElement.hasAttribute('data-explore-perspective'))doc=doc.defaultView.parent.document;}catch{}
  return new Promise(resolve=>{
    const dialog=doc.createElement('dialog'),heading=doc.createElement('h2'),description=doc.createElement('p'),form=doc.createElement('form'),cancel=doc.createElement('button'),accept=doc.createElement('button');
    dialog.className='combat-result-popup';dialog.setAttribute('aria-label',title);heading.textContent=title;description.textContent=message;cancel.type='button';cancel.textContent='Cancel';accept.type='submit';accept.textContent=acceptLabel;if(dedicatedSound)accept.dataset.uiSound='none';
    let field=null,accepted=false;
    if(requiredText!==null){const label=doc.createElement('label');label.textContent='Campaign name';field=doc.createElement('input');field.type='text';field.autocomplete='off';label.append(field);form.append(label);accept.disabled=true;field.addEventListener('input',()=>{accept.disabled=field.value!==requiredText;});}
    const controls=doc.createElement('div');controls.style.cssText='display:flex;gap:12px;justify-content:flex-end;margin-top:18px';controls.append(cancel,accept);form.append(controls);dialog.append(heading,description,form);
    cancel.onclick=()=>dialog.close();form.onsubmit=event=>{event.preventDefault();if(requiredText!==null&&field.value!==requiredText)return;accepted=true;dialog.close();};
    const abandon=()=>dialog.close();window.addEventListener('pagehide',abandon,{once:true});
    dialog.addEventListener('close',()=>{window.removeEventListener('pagehide',abandon);dialog.remove();encounterConfirmationPending=false;resolve(accepted&&state?.encounterId===encounterId);},{once:true});
    doc.body.append(dialog);dialog.showModal();cancel.focus();
  });
}
resetAll.addEventListener("click", async () => {if(await confirmEncounterChange('Reset combat prompts?','Close open dialogs on every connected device and restore the previous action when one is available. A recovery checkpoint is saved first.','Reset',null,true))await action({ action: "reset" }, "resolve");});
gmMuteSound.addEventListener("click", () => {
  if (mode === "player") {
    if (alertsEnabled) disablePlayerAlerts();
    else enablePlayerAlerts({ testSound: true });
    postCombatMessage({ type: "sa-player-sound-enabled", enabled: alertsEnabled });
    if(!state?.practice)render();
    return;
  }
  window.SAAudioMix.setMuted(!window.SAAudioMix.isMuted());
  gmSoundsMuted=window.SAAudioMix.isMuted();
  window.SAAudioMix.refreshMute();
  if (gmSoundsMuted) stopGmAudio();
  playGmSound("tap");
  render();
});
undoLastTiming.addEventListener("click", () => {
  if (!state?.undoAvailable) return;
  action({ action: "undoLastAction" }, "resolve");
});
collapseNpcTurn?.addEventListener("click", () => setNpcTurnPanelCollapsed(true));
restoreNpcTurn?.addEventListener("click", () => setNpcTurnPanelCollapsed(false));
collapsePlayerTurn?.addEventListener("click", () => {
  if (!state || state.activeId !== myUnitId) return;
  collapsedPlayerTurnId = myUnitId;
  renderPlayerCommand(state.units.find((entry) => entry.id === myUnitId) || null);
});
restorePlayerTurn?.addEventListener("click", () => {
  collapsedPlayerTurnId = "";
  renderPlayerCommand(state?.units.find((entry) => entry.id === myUnitId) || null);
});
clearEncounter.addEventListener("click", async () => {
  const name=campaignState?.name;if(!name)return;if(await confirmEncounterChange('Clear encounter?',`Clear every character? A recovery checkpoint will be saved. Type ${name} to confirm.`,'Clear Encounter',name,true))await action({action:"clearEncounter",confirmCampaignName:name},"danger");
});
exitCombat.addEventListener("click", async () => {
  if (!await confirmEncounterChange('End combat?','End this combat for everyone and return to the campaign controls?','End Combat',null,true)) return;
  void action({ action: "exitEncounter" }, "danger",{throwOnError:true}).then(() => {
    if (embeddedGm) window.parent.postMessage({ type: "sa-combat-ended" },window.location.origin);
    else returnToWelcome("Combat ended. Create or join a room when ready.");
  }).catch(error=>window.SACombatFeedback?.popup('Could not end combat',error.message));
});
completeTurn.addEventListener("click", () => {
  const active = activeUnit();
  if (mode === "gm" && active?.team === "pc" && !state?.activeAction && !state?.attackResolution
    && !window.SACombatBridge.confirmGmPlayerAction(active, "action resolved")) return;
  if (active?.team === "npc" && !state?.activeAction && !state?.attackResolution) {
    action({ action: "playerCombatAction", id: active.id, kind: "actionResolved" }, "resolve");
    return;
  }
  action({ action: "completeTurn" }, "resolve");
});
cancelGmDamage?.addEventListener("click", closeGmDamageDialog);
playerDamageAlert?.addEventListener("click", () => playerDamageAlert.classList.add("hidden"));
gmDamageForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const amount = Number(gmDamageAmount.value);
  if(gmDamageShipId){
    if(!gmDamageAmount.value.trim()||!Number.isFinite(amount)||amount<0)return;
    const starshipId=gmDamageShipId,damageType=gmDamageForm.querySelector('[data-ship-damage-type]').value,submit=gmDamageForm.querySelector('[type="submit"]');
    if(submit.disabled)return;submit.disabled=true;
    try{await action({action:'damageStarship',starshipId,amount,damageType},'danger',{throwOnError:true});closeGmDamageDialog();}
    catch(error){gmDamageNote.textContent=error.message;}finally{submit.disabled=false;}return;
  }
  if (!gmDamageTargetId || !Number.isFinite(amount) || amount < 0) return;
  const targetId = gmDamageTargetId;
  const sourceLabel = gmDamageSource.value.trim() || "GM-resolved NPC attack";
  closeGmDamageDialog();
  await action({ action: "applyDamage", id: targetId, amount, source: sourceLabel, attackType: gmDamageRanged?.checked ? "ranged" : "" }, "danger");
});
gmNpcRollPrompts?.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-gm-roll-form]");
  if (!form) return;
  event.preventDefault();
  if (npcAutoRollBusy) return;
  const attack = state?.attackResolution;
  const score = Number(form.querySelector("[data-gm-roll-score]")?.value);
  const exertion=Number(form.querySelector("[data-gm-roll-exertion]")?.value||0);
  const rollRole = form.dataset.rollRole;
  const id = form.dataset.unitId;
  if (!attack || !id || !["attacker", "defender", "damage"].includes(rollRole) || !Number.isFinite(score)) return;
  npcAutoRollBusy = true;
  gmNpcPromptSignature = "";
  setNpcRollControlsDisabled(true);
  try {
  if (rollRole === "damage") {
    await action({ action: "submitAttackDamage", id, attackId: attack.id, rolledDamage: score, mode: "gm-manual" }, "resolve");
  } else {
    await action({ action: "submitAttackRoll", id, attackId: attack.id, rollRole, score, exertion, mode: "gm-manual" }, "resolve");
  }
  if (rollRole === "defender") gmForcedDefenseEntry = false;
  } finally {
    npcAutoRollBusy = false;
    gmNpcPromptSignature = "";
    render();
  }

});
gmNpcRollPrompts?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-gm-auto-roll]");
  if (!button) return;
  event.preventDefault();
  if (npcAutoRollBusy) return;
  const form = button.closest("[data-gm-roll-form]");
  const attack = state?.attackResolution;
  const rollRole = form?.dataset.rollRole;
  const id = form?.dataset.unitId;
  const rollingUnit = state?.units?.find((entry) => entry.id === id);
  const exertion=Number(form?.querySelector("[data-gm-roll-exertion]")?.value||0);
  if (!attack || !id || !rollingUnit || !window.SANpcDice || !["attacker", "defender", "damage"].includes(rollRole)) return;
  if(!Number.isInteger(exertion)||exertion<0||exertion>Number(rollingUnit.exertionCurrent||0))return;
  npcAutoRollBusy = true;
  gmNpcPromptSignature = "";
  setNpcRollControlsDisabled(true);
  button.disabled = true;
  try {
    const definition = gmNpcRollDefinition(attack, rollRole, rollingUnit);
    if (!definition.dice.length) return;
    playNpcDiceRollSound();
    if (rollRole === "damage") {
      const result = await window.SANpcDice.rollDamage({ sides: definition.dice, flat: definition.flat, title: definition.title });
      await action({ action: "submitAttackDamage", id, attackId: attack.id, rolledDamage: result.score, mode: "gm-automatic", diceResults: result.results, fusions: result.fusions || 0 }, "resolve");
    } else {
      const result = await window.SANpcDice.rollCheck({ sides: definition.dice, skill: definition.skill, title: definition.title, exertion });
      await action({ action: "submitAttackRoll", id, attackId: attack.id, rollRole, score: result.score, exertion, mode: "gm-automatic", diceResults: result.results, fusions: result.fusions || 0 }, "resolve");
      if (rollRole === "defender") gmForcedDefenseEntry = false;
    }
  } finally {
    npcAutoRollBusy = false;
    gmNpcPromptSignature = "";
    render();
    if (button.isConnected) button.disabled = false;
  }
});
gmResolveDefender?.addEventListener("click", async () => {
  const attack = state?.attackResolution;
  if (!attack || attack.phase !== "checks" || attack.defenseRoll) return;
  if (!await confirmEncounterChange('Resolve Defense for Player', `Resolve ${attack.defenderName}'s Defense roll? The first submitted result will be final.`, 'Resolve for Player')) return;
  if (state?.attackResolution?.id !== attack.id || state.attackResolution.defenseRoll) return;
  gmForcedDefenseEntry = true;
  gmNpcPromptSignature = "";
  render();
  gmNpcRollPrompts.querySelector('[data-roll-role="defender"] [data-gm-roll-score]')?.focus();
});
gmResolveAttacker?.addEventListener('click', async () => {
  const attack = state?.attackResolution;
  if (!attack || !['checks', 'damage'].includes(attack.phase)) return;
  if (!await confirmEncounterChange('Resolve Roll for Player', `Resolve ${attack.attackerName}'s ${attack.phase === 'damage' ? 'Damage' : 'To-Hit'} roll? The first submitted result will be final.`, 'Resolve for Player')) return;
  if (state?.attackResolution?.id !== attack.id || state.attackResolution.phase !== attack.phase) return;
  gmForcedAttackEntry = attack.id;
  gmNpcPromptSignature = '';
  render();
  gmNpcRollPrompts.querySelector(`[data-roll-role="${attack.phase === 'damage' ? 'damage' : 'attacker'}"] [data-gm-roll-score]`)?.focus();
});
firstAidResolutionForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const resolution = state?.itemResolution;
  const value = Number(firstAidResolutionValue.value);
  if (!resolution || !Number.isFinite(value) || value < Number(firstAidResolutionValue.min || 0)) return;
  if (resolution.phase === "gmDifficulty") await action({ action: "setFirstAidDifficulty", resolutionId: resolution.id, difficulty: value }, "resolve");
  else if (resolution.phase === "roll") await action({ action: "submitFirstAidRoll", id: resolution.healerId, resolutionId: resolution.id, score: value, exertion:Number(firstAidResolutionForm.querySelector('[data-npc-aid-exertion] input')?.value||0), mode: "gm-manual" }, "resolve");
  else await action({ action: "submitFirstAidHealing", id: resolution.healerId, resolutionId: resolution.id, rolledHealing: value, mode: "gm-manual" }, "resolve");
});

gmNpcDamageForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const attack = state?.attackResolution;
  const finalDamage = Number(gmNpcFinalDamage.value);
  if (!attack || attack.phase !== "gmDamage" || !Number.isFinite(finalDamage) || finalDamage < 0) return;
  await action({ action: "confirmNpcDamage", attackId: attack.id, finalDamage }, "danger");
});
gmNpcAttack?.addEventListener("click", openGmNpcAttackDialog);
cancelGmNpcAttack?.addEventListener("click", closeGmNpcAttackDialog);
gmNpcAttackForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const attacker = activeUnit();
  if (!attacker || attacker.team !== "npc") return;
  const targetId = gmNpcAttackTarget.value;
  const distance = Number(gmNpcAttackDistance.value);
  const attackModifier = Number(gmNpcAttackModifier.value || 0);
  if (!targetId || !Number.isFinite(distance) || distance < 0 || !Number.isFinite(attackModifier)) return;
  closeGmNpcAttackDialog();
  await action({
    action: "gmBeginNpcAttack",
    attackerId: attacker.id,
    defenderId: targetId,
    weaponName: gmNpcAttackName.value.trim() || "NPC attack",
    distance,
    damageFormula: gmNpcAttackDamage.value.trim() || "2D6",
    attackModifier: attackModifier - (gmNpcSmokeAffected?.checked ? Number(state?.areaEffects?.find((entry) => entry.kind === "smoke")?.penalty) || 0 : 0),
    calledShot: gmNpcCalledShot.checked,
  }, "resolve");
});

gmDelay.addEventListener("click", () => {
  const active = activeUnit();
  if (active) openDelayForUnit(active.id, "timer");
});
playerEndTurn.addEventListener("click", async (event) => {
  event.preventDefault();
  event.stopPropagation();
  if (playerEndTurnPending || !state || state.activeId !== myUnitId) return;
  playerEndTurnPending = true;
  renderPlayerCommand(state.units.find((entry) => entry.id === myUnitId) || null);
  try {
    await action({ action: "playerCombatAction", id: myUnitId, kind: "actionResolved" }, "resolve");
  } finally {
    playerEndTurnPending = false;
    renderPlayerCommand(state?.units.find((entry) => entry.id === myUnitId) || null);
  }
});
playerDelay.addEventListener("click", () => {
  if (state && state.activeId === myUnitId) action({ action: "requestDelay", id: myUnitId, kind: "action" }, "tap");
});
cancelDelayDialog.addEventListener("click", () => closeDelayDialog({ cancelRequest: true }));
confirmDelayDialog.addEventListener("click", confirmDelayDialogAction);
cancelQueuedEffectDialog.addEventListener("click", closeQueuedEffectDialog);
confirmQueuedEffectDialog.addEventListener("click", confirmQueuedEffectDialogAction);
delayDialog.addEventListener("click", (event) => {
  const kindButton = event.target.closest("[data-delay-kind]");
  if (kindButton && delayModalState) {
    delayModalState.kind = kindButton.dataset.delayKind === "queued" ? "queued" : kindButton.dataset.delayKind === "action" ? "action" : "timer";
    if (delayModalState.kind === "action" && !delayModalState.label) delayModalState.label = "Delayed Resolution";
    if (delayModalState.kind === "queued" && !delayModalState.label) delayModalState.label = "Launch Queued Effect";
    renderDelayDialog();
    return;
  }
  handleC4DialogClick(event, delayModalState, renderDelayDialog, "delay");
});
delayActionName.addEventListener("input", () => {
  if (!delayModalState) return;
  delayModalState.label = delayActionName.value;
});
queuedEffectDialog.addEventListener("click", (event) => {
  handleC4DialogClick(event, queuedEffectModalState, renderQueuedEffectDialog, "queued");
});
queuedEffectName.addEventListener("input", () => {
  if (!queuedEffectModalState) return;
  queuedEffectModalState.label = queuedEffectName.value;
});
enableAlerts.addEventListener("click", () => {
  if (alertsEnabled) {
    disablePlayerAlerts();
  } else {
    enablePlayerAlerts({ testSound: true });
  }
  render();
});
leaveRoom.addEventListener("click", () => {
  returnToWelcome("Left the room. Create or join a room when ready.");
});
playerActionLogToggle.addEventListener("change", () => setActionLogEnabled(playerActionLogToggle.checked));
characterIcon.addEventListener("change", async () => {
  const file = characterIcon.files?.[0];
  if (!file) return;
  const iconDataUrl = await imageFileToIconDataUrl(file);
  if (!iconDataUrl) {
    selectedCharacterIcon = "";
    setConnected(false, "That portrait could not be prepared. Try a smaller JPG or PNG.");
    render();
    return;
  }
  selectedCharacterIcon = iconDataUrl;
  saveIconForCharacter(characterName.value, selectedCharacterIcon);
  render();
});
characterName.addEventListener("input", () => {
  selectedCharacterIcon = iconForCharacter(characterName.value) || selectedCharacterIcon;
});
dismissActionSheet.addEventListener("click", hideActionSheet);
playerActionChoices.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action-log]");
  if (!button) return;
  const value = button.dataset.actionLog;
  if (value === "other") {
    const text = prompt("What did you do?", "took a special action");
    if (text === null) return;
    submitPlayerActionLog(text);
    return;
  }
  submitPlayerActionLog(value);
});

joinPanel.addEventListener("click", (event) => {
  const button = event.target.closest(".die-cell");
  if (!button) return;
  const stat = button.dataset.stat;
  const row = Number(button.dataset.row);
  const count = Number(button.dataset.count);
  if (!pcBuild[stat] || !Number.isInteger(row)) return;
  pcBuild[stat][row] = pcBuild[stat][row] === count ? 0 : count;
  renderPcBuilder();
});

awarenessSkill.addEventListener("input", renderPcBuilder);
initiativeSkill.addEventListener("input", renderPcBuilder);

document.querySelector('#gmNpcTemplate')?.addEventListener('change',event=>{
  const npc=campaignState?.npcTemplates?.find(n=>n.id===event.target.value);if(!npc)return;
  gmTeam.value='npc';gmPlayerName.value='GM';gmCharacterName.value=npc.name;gmSpeedRating.value=npc.speed;gmColor.value=npc.color;syncGmCommandWindowVisibility();
});
gmAddUnit.addEventListener("click", async () => {
  const savedNpc=campaignState?.npcTemplates?.find(n=>n.id===document.querySelector('#gmNpcTemplate')?.value);
  const usingNpcDefault = gmTeam.value === "npc";
  if (usingNpcDefault&&!savedNpc) {
    gmAddUnit.disabled=true;
    try{await loadNpcDefaults();}catch(error){window.SACombatFeedback?.popup('Could not load NPC samples',error.message);return;}
    finally{gmAddUnit.disabled=false;}
    applyNpcDefaultPreview();
  }
  const npcTemplate = savedNpc || (usingNpcDefault
    ? npcDefaults.find((entry) => entry.characterName === gmCharacterName.value && Number(entry.speed) === Number(gmSpeedRating.value))
    : null);
  const combatShip = state?.starships?.find((ship) => ship.id === gmCombatShip?.value);
  const firstSquare = Number(combatShip?.ship?.gridCells?.[0]);
  if (state?.starships?.length && (!combatShip || !Number.isInteger(firstSquare))) return;
  const previousIds=new Set(state.units.map(u=>u.id));gmAddUnit.disabled=true;
  try {const result=await action({
    action: "addUnit",
    playerName: gmPlayerName.value || "GM",
    characterName: gmCharacterName.value || "NPC",
    speed: gmSpeedRating.value || 5,
    commandWindow: gmTeam.value === "pc" ? gmCommandWindow.value || 30 : null,
    color: gmColor.value,
    controlledBy: "gm",
    team: gmTeam.value,
    actorType: "character",
    maximumHp: npcTemplate?.maximumHp??npcTemplate?.hp,
    currentHp: npcTemplate?.maximumHp??npcTemplate?.hp,
    iconRace: usingNpcDefault ? npcTemplate?.iconRace : undefined,
    iconVariant: usingNpcDefault ? npcTemplate?.iconVariant : undefined,
    moveSpeed:npcTemplate?.moveSpeed,physicalAttribute:npcTemplate?.physicalAttribute,physicalSkill:npcTemplate?.physicalSkill,
    exertionCurrent:npcTemplate?.exertionCurrent,exertionMax:npcTemplate?.exertionMax,exertionDerivedMax:npcTemplate?.exertionDerivedMax,
    mentalAttribute:npcTemplate?.mentalAttribute,mentalSkill:npcTemplate?.mentalSkill,weapons:npcTemplate?[{inventoryId:'saved-npc-weapon',weaponId:npcTemplate.heldWeaponId}]:undefined,heldWeaponId:npcTemplate?'saved-npc-weapon':undefined,allyNpc:npcTemplate?.allyNpc,
    location: combatShip ? { environment: "starship", starshipId: combatShip.id, square: firstSquare, mesh: 4, sicId: "", stationed: false } : { environment: "exterior", starshipId: "", square: null, mesh: 4, sicId: "", stationed: false },
  },'tap',{throwOnError:true});
  if(!result?.units?.some(u=>!previousIds.has(u.id)))return;
  if (usingNpcDefault&&!savedNpc) {
    nextNpcDefault();
    applyNpcDefaultPreview({ force: true });
  } else {
    gmCharacterName.value = "";
  }
  }catch(error){window.SACombatFeedback?.popup('Could not add character',error.message);}
  finally{gmAddUnit.disabled=false;}
});

document.querySelector("#gmAddCampaignPc")?.addEventListener("click", () => {
  const characterId = document.querySelector("#gmCampaignPc")?.value;
  const record = campaignState?.characters?.find((entry) => entry.id === characterId);
  if (!record) return;
  const ship = (campaignState.starships || []).find((entry) => state?.starships?.some((activeShip) => activeShip.id === entry.id) && entry.crewCharacterIds?.includes(record.id));
  const firstSquare = Number(ship?.ship?.gridCells?.[0]);
  const computed = record.character?.computed || {};
  action({
    action: "addUnit",
    playerName: characterPlayerName(record),
    characterName: characterDisplayName(record),
    speed: Number(computed.speed) || 5,
    commandWindow: Number(computed.commandWindow) || 30,
    color: record.character?.presentation?.atbColor || "#39e58f",
    controlledBy: "player",
    team: "pc",
    actorType: "character",
    characterId: record.id,
    moveSpeed: Math.max(1, Number(computed.moveSpeed) || 1),
    maximumHp: Math.max(1, Number(computed.maximumHp) || 1),
    currentHp: Math.max(0, Number(record.character?.health?.current ?? computed.maximumHp) || 1),
    location: ship && Number.isInteger(firstSquare) ? { environment: "starship", starshipId: ship.id, square: firstSquare, mesh: 4, sicId: "", stationed: false } : { environment: "exterior", starshipId: "", square: null, mesh: 4, sicId: "", stationed: false },
  });
});

gmTeam.addEventListener("change", () => {
  syncGmCommandWindowVisibility();
  applyNpcDefaultPreview();
});

async function editNpcHp(id) {
  const unit = state?.units?.find((entry) => entry.id === id && entry.team === "npc");
  if (!unit) return;
  const currentInput = prompt(`Current HP for ${unit.characterName}:`, String(Math.max(0, Number(unit.currentHp) || 0)));
  if (currentInput === null) return;
  const maximumInput = prompt(`Maximum HP for ${unit.characterName}:`, String(Math.max(1, Number(unit.maximumHp) || 1)));
  if (maximumInput === null) return;
  const currentHp = Number(currentInput);
  const maximumHp = Number(maximumInput);
  if (!Number.isFinite(currentHp) || currentHp < 0 || !Number.isFinite(maximumHp) || maximumHp < 1) {
    alert("Enter valid Current and Maximum HP values.");
    return;
  }
  await action({ action: "setNpcHp", id, currentHp, maximumHp }, "tap");
}

async function editNpcCombatStat(button) {
  const unit = state?.units?.find((entry) => entry.id === button.dataset.id && entry.team === "npc");
  if (!unit) return;
  const field = button.dataset.field;
  const [minimum, maximum] = String(button.dataset.range || "0,100").split(",").map(Number);
  const label = button.querySelector("span")?.textContent || field;
  const entered = prompt(`${label} for ${unit.characterName} (${minimum}-${maximum}):`, String(unit[field] ?? minimum));
  if (entered === null) return;
  const value = Number(entered);
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    alert(`Enter a value from ${minimum} to ${maximum}.`);
    return;
  }
  await action({ action: "setNpcCombatStat", id: unit.id, field, value }, "tap");
}

function handleUnitActionButton(button, event = null) {
  if (!button || mode !== "gm") return;
  if(['automation','aiAutomatic','aiDefense','aiOffense'].includes(button.dataset.action)){const unit=state.units.find(u=>u.id===button.dataset.id);void action({action:'setAutomation',id:unit.id,mode:button.dataset.action==='aiAutomatic'?'automatic':button.dataset.action==='aiDefense'?'defense':button.dataset.action==='aiOffense'?'offense':unit.shipAi?'off':unit.automationSuspended?'npc':unit.automationMode&&unit.automationMode!=='off'?'off':'npc'},'tap');return;}
  if (!["remove", "nudge", "delay", "damage", "npcHp", "npcStat", "npcRecovery", "impairQueuedEffect", "removeQueuedEffect"].includes(button.dataset.action)) return;
  if (button.disabled) return;
  event?.preventDefault();
  event?.stopPropagation();
  const id = button.dataset.id;
  if (button.dataset.action === "remove") action({ action: "removeUnit", id }, "danger");
  if (button.dataset.action === "nudge") action({ action: "nudge", id, amount: 5 }, "tap");
  if (button.dataset.action === "delay") openDelayForUnit(id, "timer");
  if (button.dataset.action === "damage") openGmDamageDialog(id);
  if (button.dataset.action === "npcHp") editNpcHp(id);
  if (button.dataset.action === "npcStat") editNpcCombatStat(button);
  if (button.dataset.action === "npcRecovery") action({action:"cancelPersonalRecovery",id},"resolve");
  if (button.dataset.action === "impairQueuedEffect") action({ action: "impairQueuedEffect", id, effectId: button.dataset.effectId }, "danger");
  if (button.dataset.action === "removeQueuedEffect") action({ action: "removeQueuedEffect", id, effectId: button.dataset.effectId }, "danger");
}

unitList.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.hasAttribute('data-combat-space-zoom') || button.hasAttribute('data-combat-space-fit')) {
    const svg = button.closest('.space-map')?.querySelector('[data-space-canvas]');
    if (svg) {
      if (button.hasAttribute('data-combat-space-fit')) window.SASpaceMap.fitRendered(svg);
      else window.SASpaceMap.zoom(svg, Number(button.dataset.combatSpaceZoom));
    }
    return;
  }
  if(button.dataset.sensorReading&&mode==='gm'){
    const reading = prompt('Approximate biological life reading (artificial life is excluded):');
    if (reading?.trim()) action({action:'sensorLifeReading',starshipId:button.dataset.sensorShip,reportAt:button.dataset.sensorReading,reading},'resolve');
    return;
  }
  if(button.dataset.damageShip&&mode==='gm'){
    openGmShipDamageDialog(button.dataset.damageShip);return;
  }
  if (button.dataset.spendAu && mode === "gm") {
    button.dataset.pending = "true";
    button.disabled = true;
    Promise.resolve(action({ action: "spendShipAu", starshipId: button.dataset.spendAu, amount: 1 }, "tap"))
      .finally(() => { delete button.dataset.pending; updateShipAuMeters(); });
    return;
  }
  if (button.dataset.action === "barColor") {
    const unit = state?.units?.find((entry) => entry.id === button.dataset.id);
    const allowed = mode === "gm" || (mode === "player" && unit?.id === myUnitId);
    if (!unit || !allowed || unit.defeatedAt) return;
    const picker = document.createElement("input");
    picker.type = "color";
    picker.value = unit.color || "#39e58f";
    picker.style.position = "fixed";
    picker.style.opacity = "0";
    picker.style.pointerEvents = "none";
    picker.addEventListener("input", () => action({ action: "setColor", id: unit.id, color: picker.value }, "tap"));
    picker.addEventListener("change", () => picker.remove(), { once: true });
    document.body.appendChild(picker);
    picker.click();
    return;
  }
  if (mode !== "gm") return;
  if (button.dataset.action === "rename") {
    const unit = state?.units?.find((entry) => entry.id === button.dataset.id);
    if (!unit) return;
    const characterName = prompt("Rename combatant:", unit.characterName);
    if (characterName?.trim()) action({ action: "setName", id: unit.id, characterName: characterName.trim() }, "tap");
    return;
  }
  if (button.classList.contains("ring-action-btn") && Date.now() - lastRingActionPressAt < 650) return;
  handleUnitActionButton(button, event);
});

const pendingUnitEdits = new Map();
const unitEditTimers = new Map();
function commitUnitEdit(event) {
  const input = event.target.closest("input[data-action], select[data-action]");
  if (!input) return;
  if (mode === "player" && input.dataset.action === "playerColor" && input.dataset.id === myUnitId) {
    action({ action: "setColor", id: myUnitId, color: input.value }, "tap");
    return;
  }
  if (mode !== "gm") return;
  const field = input.dataset.action;
  const commands = { speed: "setSpeed", commandWindow: "setCommandWindow", npcWeapon: "setNpcWeapon" };
  if (!commands[field] || !input.checkValidity()) return;
  const unit = state?.units.find(entry => entry.id === input.dataset.id);
  const current = field === "npcWeapon" ? unit?.weapons?.find(weapon => weapon.inventoryId === unit.heldWeaponId)?.weaponId : unit?.[field];
  if (String(current ?? "") === input.value) return;
  const key = `${input.dataset.id}:${field}`;
  if (pendingUnitEdits.get(key) === input.value) return;
  pendingUnitEdits.set(key, input.value);
  void action({ action: commands[field], id: input.dataset.id, [field === "npcWeapon" ? "weaponId" : field]: input.value }, "tap")
    .finally(() => pendingUnitEdits.delete(key));
}
unitList.addEventListener("change", commitUnitEdit);
unitList.addEventListener('change',event=>{
  const select=event.target.closest('[data-console-operator]');if(!select?.value)return;
  const unit=state.units.find(u=>u.id===select.value);select.value='';
  if(unit&&(mode==='gm'?unit.team==='npc':unit.id===myUnitId))window.SAShipNavigationUI.open(unit);
});
unitList.addEventListener("focusout", commitUnitEdit);
unitList.addEventListener("input", event => {
  const input = event.target.closest('input[data-action="speed"], input[data-action="commandWindow"]');
  if (!input) return;
  const key = `${input.dataset.id}:${input.dataset.action}`;
  clearTimeout(unitEditTimers.get(key));
  unitEditTimers.set(key, setTimeout(() => {
    unitEditTimers.delete(key);
    if (input.isConnected) commitUnitEdit({ target: input });
  }, 400));
});
unitList.addEventListener("keydown", event => { if (event.key === "Enter" && event.target.matches("input[data-action]")) { event.preventDefault(); commitUnitEdit(event); } });

unitList.addEventListener("pointerdown", (event) => {
  if (visualMode !== "ring" || !state) return;
  const ringButton = event.target.closest(".ring-action-btn");
  if (ringButton) {
    lastRingActionPressAt = Date.now();
    handleUnitActionButton(ringButton, event);
    return;
  }
  const control = event.target.closest(".ring-slice-control.draggable");
  if (!control) return;
  const id = control.dataset.unitId;
  const groupId = control.closest(".tactical-ring-svg")?.dataset.ringGroup || "";
  const unit = state.units.find((entry) => entry.id === id);
  if (!unit) return;
  clearRingDrag();
  ringDrag = {
    id,
    groupId,
    pointerId: event.pointerId,
    timer: setTimeout(() => {
      ringDrag = { id, groupId, pointerId: event.pointerId, active: true };
      document.body.classList.add("ring-dragging");
      if(state?.starships?.length)renderShipCombatColumns();else unitList.innerHTML=tacticalRingMarkup(state.units);
      window.SACombatMap?.renderInlineMaps?.(unitList);
    }, 460),
  };
  control.setPointerCapture?.(event.pointerId);
});

document.addEventListener("pointermove", (event) => {
  if (!ringDrag?.active || visualMode !== "ring") return;
  event.preventDefault();
  const targetIndex = ringIndexFromPointer(event, ringDrag.groupId);
  if (targetIndex >= 0) moveRingUnit(ringDrag.id, targetIndex, ringDrag.groupId);
});

document.addEventListener("pointerup", clearRingDrag);
document.addEventListener("pointercancel", clearRingDrag);

fetch("data/weapons.json").then((response) => response.json()).then((catalog) => {
  npcWeaponCatalog = Array.isArray(catalog) ? catalog : [];
  if (state) render();
}).catch(() => {});
gmCharacterName.placeholder='NPC name';
void loadNpcDefaults().catch(()=>{}); // Click-to-add reports failure and allows retry.
applyNpcDefaultPreview({ force: true });
renderActionChoices();
setActionLogEnabled(playerActionLogEnabled);
setInterval(playGmClockTick, 1000);
setInterval(keepRoomAwake, KEEP_ALIVE_MS);

function postedCombatResultPending(payload) {
  if (!payload) return false;
  const attack = state?.attackResolution, aid = state?.itemResolution;
  if (payload.action === 'submitFirstAidRoll' || payload.action === 'submitFirstAidHealing') {
    return aid?.id === payload.resolutionId && aid.rollController !== 'gm' && aid.phase === (payload.action === 'submitFirstAidRoll' ? 'roll' : 'healing');
  }
  if (attack?.id !== payload.attackId) return false;
  if (payload.action === 'submitAttackDamage') return attack.phase === 'damage' && !attack.damageRoll && attack.rollController !== 'gm';
  return attack.phase === 'checks' && (payload.rollRole === 'defender' ? !attack.defenseRoll : !attack.attackerRoll && attack.rollController !== 'gm');
}
async function submitPostedCombatResult(message, payload) {
  const reply = result => postCombatMessage({ type: 'sa-combat-submit-result', submissionId: message.submissionId, ...result });
  if (!postedCombatResultPending(payload)) { reply({ ok: false, obsolete: true, error: 'This roll is no longer waiting. Check the current combat result.' }); return; }
  try {
    await action(payload, 'resolve', { throwOnError: true });
    reply({ ok: true });
  } catch (error) { reply({ ok: false, obsolete: error.status === 409 || !postedCombatResultPending(payload), error: error.message }); }
}

window.addEventListener("message", (event) => {
  if (event.origin !== window.location.origin || event.source !== window.parent) return;
  const message = event.data || {};
  if (message.type === 'sa-campaign-state') {receiveCampaignUpdate(message.campaign);return;}
  if (message.type === "sa-gm-sound-muted") {
    gmSoundsMuted = Boolean(message.muted);
    if (gmSoundsMuted) stopGmAudio();
    window.SAAudioMix.setMuted(gmSoundsMuted);
    window.SAAudioMix.refreshMute();
    gmMuteSound.classList.toggle("muted", gmSoundsMuted);
    gmMuteSound.title = gmSoundsMuted ? "Unmute sounds" : "Mute sounds";
    return;
  }
  if (message.type === "sa-player-sound-enabled") {
    alertsEnabled = Boolean(message.enabled);
    window.SAAudioMix.setMuted(!alertsEnabled);
    window.SAAudioMix.refreshMute();
    if (alertsEnabled) ensureAudio();
    render();
    return;
  }
  const resolution = state?.itemResolution;
  if (resolution && (message.resolutionId === resolution.id || message.attackId === resolution.id)) {
    if (message.type === "sa-combat-roll-result" && message.rollRole === "firstAid") {
      void submitPostedCombatResult(message, { action: "submitFirstAidRoll", id: resolution.healerId, resolutionId: resolution.id, score: message.score, mode: message.mode, diceResults: message.diceResults });
    }
    if (message.type === "sa-combat-healing-result") {
      void submitPostedCombatResult(message, { action: "submitFirstAidHealing", id: resolution.healerId, resolutionId: resolution.id, rolledHealing: message.rolledHealing, mode: message.mode, diceResults: message.diceResults });
    }
    return;
  }
  const attack = state?.attackResolution;
  if (!attack || message.attackId !== attack.id) {
    if (message.submissionId) void submitPostedCombatResult(message, null);
    return;
  }
  if (message.type === "sa-combat-roll-result") {
    const id = message.rollRole === "attacker" ? attack.attackerId : attack.defenderId;
    void submitPostedCombatResult(message, {
      action: "submitAttackRoll",
      fusions: message.fusions || 0,
      id,
      attackId: attack.id,
      rollRole: message.rollRole,
      score: message.score,
      mode: message.mode,
      diceResults: message.diceResults,
    });
  }
  if (message.type === "sa-combat-damage-result") {
    void submitPostedCombatResult(message, {
      action: "submitAttackDamage",
      id: attack.attackerId,
      attackId: attack.id,
      rolledDamage: message.rolledDamage,
      mode: message.mode,
      diceResults: message.diceResults,
    });
  }
});
window.addEventListener("sa-npc-dice-ready", () => {
  if (state?.attackResolution) render();
});
let visibleRecoveryTimer = null;
async function recoverVisibleCombatState() {
  if(startupParams.has('practice'))return;
  if (document.hidden || !currentRoomCode || mode === "welcome" || mode === "roomJoin" || mode === "join") return;
  const startingRevision = state?.revision;
  try {
    const response = await fetch(encounterStateUrl()+`&recover=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    lastCombatPromptKey = "";
    gmNpcPromptSignature = "";
    const recovered = await response.json();
    receiveState(recovered, { force: state?.revision === startingRevision });
    connectEvents();
  } catch { /* The normal connection banner reports unavailable service. */ }
}
function queueVisibleCombatRecovery() {
  clearTimeout(visibleRecoveryTimer);
  visibleRecoveryTimer = setTimeout(recoverVisibleCombatState, 80);
}
if(window.frameElement){let wasVisible=false;new ResizeObserver(()=>{const visible=Boolean(window.frameElement?.getClientRects().length);if(visible&&!wasVisible)render();wasVisible=visible;}).observe(window.frameElement);}
window.addEventListener('sa-perspective-visibility',event=>{if(event.detail.active){connectEvents();queueVisibleCombatRecovery();}else{events?.close();events=null;window.SAResultFeedback?.waiting('');}});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) { queueVisibleCombatRecovery(); resumeAudio(); }
});
window.addEventListener("pageshow", () => { queueVisibleCombatRecovery(); resumeAudio(); });
window.addEventListener("focus", () => { queueVisibleCombatRecovery(); resumeAudio(); });
document.addEventListener("pointerdown", resumeAudio, { passive: true });
document.addEventListener("touchend", resumeAudio, { passive: true });
async function initializeEmbeddedPlayer() {
  document.body.classList.add("embedded-player");
  if (!campaignCharacterToken) {
    embeddedViewInitializing=false;
    setConnected(false, "Open this character again from the campaign login.");
    setMode("player");
    window.SAViewReady?.();
    return;
  }
  try {
    campaignState = await campaignRequest(`/api/campaign/state?code=${encodeURIComponent(currentRoomCode)}&token=${encodeURIComponent(campaignCharacterToken)}`);
    const record = campaignState.characters.find((entry) => entry.id === campaignCharacterId);
    if (!record || campaignState.ownCharacterId !== campaignCharacterId) throw new Error("This character is no longer linked to the campaign.");
    playerPreviewRecord = record;

    const encounterResponse = await fetch(encounterStateUrl());
    if (!encounterResponse.ok) throw new Error("The campaign Combat state is unavailable.");
    setRoom(await encounterResponse.json());

    if(startupParams.has('practice')){
      const ownShip=campaignState.starships.find(s=>(!startupParams.has('ship')||s.id===startupParams.get('ship'))&&s.crewCharacterIds?.includes(campaignCharacterId)&&s.characterLocations?.[campaignCharacterId]);
      const loc=ownShip?.characterLocations?.[campaignCharacterId],cell=loc&&window.SAShipMap.buildLayout(ownShip.ship).footprint.get(loc.square);
      if(!loc||!cell)throw Error('Move to an operational console station first.');
      const existing=state.units.find(u=>u.characterId===campaignCharacterId)||{};
      const pilot={...existing,id:existing.id||'console-preview',characterId:campaignCharacterId,characterName:record.character.identity?.characterName||'Crew',team:'pc',atb:0,queuedEffects:[],delayedAction:null,timedAction:null,delayTimer:null,defeatedAt:null,location:{...loc,starshipId:ownShip.id,sicId:cell.sicId}};
      state={...state,practice:true,running:false,hardPaused:false,holdPaused:false,pausedForTurn:false,activeId:null,command:null,units:[pilot],starships:campaignState.starships.map(s=>({...s,auState:{current:window.SAShipPower.output(s,[]).au,maximum:window.SAShipPower.output(s,[]).au}}))};
      myUnitId=pilot.id;mode='player';
      if(!window.SAStationAccess.consoles(state,pilot).length)throw Error('This station has no operational consoles.');
      receiveCampaignUpdate(campaignState);connectCampaignEvents();window.SAShipNavigationUI.open(pilot);return;
    }

    const unit = state.units.find((entry) => entry.characterId === campaignCharacterId);
    myUnitId = unit?.id || "";
    if (myUnitId) safeLocalStorageSet("sa-atb-unit-id", myUnitId);
    else removeCombatSessionKey("sa-atb-unit-id");
    connectEvents();

    visualMode = "bars";
    setMode("player");
  } catch (error) {
    setConnected(false, error.message);
    setMode("player");
    if(startupParams.has('practice'))parent.postMessage({type:'sa-close-console-preview',error:error.message},location.origin);
  } finally {
    embeddedViewInitializing=false;
    window.SAViewReady?.();
  }
}

// Saved encounters can arrive before the scripts below app.js finish loading.
// Wait for all console/map dependencies before accepting their first live state.
async function startSavedEncounter() {
await window.SABrowserStorage.ready;
if(embeddedGm&&requestedCampaignCode)gmCampaignToken=window.SABrowserStorage.local.getItem(`sa-gm-token-${requestedCampaignCode}`)||gmCampaignToken;
if(startupParams.has('catalogPreview')){
 currentRoomCode='';mode='player';alertsEnabled=false;gmSoundsMuted=true;
 const maps=window.SAShipMap,type=startupParams.get('catalogPreview'),def=maps.definition(type),previewNeedsBridge=Boolean(def.bridgeAddon||!def.stations?.length);
 const item={id:'preview-sic',type,status:'installed',stationLayout:'corners-v1'},data={zoneColumns:30,zoneRows:30,gridCells:maps.rectangleCells({zoneColumns:30,zoneRows:30},6*30+6,18,18),sicInventory:[item,{id:'preview-engine',type:'en-au-engine-6'}],placements:[{sicId:item.id,cell:6*30+6,...(def.mixed?{exteriorCell:(6-(def.exteriorRows||2))*30+6}:{})},{sicId:'preview-engine',cell:18*30+18}],minerals:{Iron:100,'Dark Phazon':10},doorStates:{}};
 if(previewNeedsBridge){data.sicInventory.unshift({id:'preview-bridge',type:'bridge-4'});data.placements.unshift({sicId:'preview-bridge',cell:(def.bridgeAddon?6:12)*30+6});}
 const ship={id:'catalog-ship',title:def.name,controlType:'pc',crewCharacterIds:['catalog-character'],ship:data,currentHullHp:100,maximumHullHp:100,currentShieldHp:0,maximumShieldHp:0,shieldSystems:{},sensorState:{contacts:{},analyses:{},reports:[]},lockState:{targets:[]},weaponState:{reports:[]},auState:{current:60,available:60,maximum:60}};
 const layout=maps.buildLayout(data),cell=[...layout.footprint.entries()].find(([n,c])=>c.sicId===(previewNeedsBridge?'preview-bridge':item.id)&&c.stations.some(s=>s.x===c.column&&s.y===c.row));if(!cell)return;
 const station=cell[1].stations.find(s=>s.x===cell[1].column&&s.y===cell[1].row);
 const unit={id:'catalog-operator',characterId:'catalog-character',characterName:'Console Preview',color:'#57d9ef',team:'pc',currentHp:30,maximumHp:30,atb:0,speed:6,queuedEffects:[],location:{starshipId:ship.id,square:cell[0],mesh:station.mesh,stationed:true,sicId:cell[1].sicId}};
 state={roomCode:'CATALOG',catalogPreview:true,practice:true,running:false,units:[unit],starships:[ship],shipPositions:[{id:ship.id,q:0,r:0}],spaceObjects:[],log:[],threshold:100,activeId:null};myUnitId=unit.id;
 window.SAShipShields?.refresh(state);window.SAShipNavigationUI.open(unit,{sicId:item.id});return;
}

if (embeddedGm && currentRoomCode) {
  document.body.classList.add("embedded-gm");
  fetch(encounterStateUrl())
    .then((response) => response.ok ? response.json() : Promise.reject(new Error("Campaign encounter unavailable")))
    .then((nextState) => {
      setRoom(nextState);
      visualMode = "bars";
      setMode("gm");
      return campaignRequest(`/api/campaign/state?code=${encodeURIComponent(currentRoomCode)}&token=${encodeURIComponent(gmCampaignToken)}`);
    })
    .then((nextCampaign) => { if (nextCampaign) { campaignState = nextCampaign; render(); } })
    .catch(() => setConnected(false, "Open this campaign again from the GM Control Panel."))
    .finally(()=>{embeddedViewInitializing=false;window.SAViewReady?.();});
}

if (embeddedPlayer && currentRoomCode && campaignCharacterId) {
  initializeEmbeddedPlayer();
}

if (!embeddedGm && !embeddedPlayer && currentRoomCode && mode !== "welcome" && mode !== "roomJoin") {
  fetch(encounterStateUrl())
    .then((response) => {
      if (response.status === 404) return { expired: true };
      return response.ok ? response.json() : null;
    })
    .then((nextState) => {
      if (nextState?.expired) {
        setConnected(false, "The encounter is temporarily unavailable. Your current view is preserved; reconnect or use campaign recovery.");
        return;
      }
      if (!nextState) {
        returnToWelcome("Could not reconnect to the old room. Create or join a new room.");
        return;
      }
      setRoom(nextState);
      render();
    })
    .catch(() => returnToWelcome("Could not reconnect to the old room. Create or join a new room."));
} else {
  render();
}

if(embeddedSpectator&&requestedCampaignCode){
 currentRoomCode=requestedCampaignCode;campaignCharacterId='';myUnitId='';campaignCharacterToken=localStorage.getItem('sa-room-player-'+currentRoomCode)||'';mode='player';
 fetch(encounterStateUrl()).then(r=>r.json()).then(next=>{setRoom(next);setMode('player');connectEvents();}).catch(error=>setConnected(false,error.message)).finally(()=>{embeddedViewInitializing=false;window.SAViewReady?.();});
}

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startSavedEncounter,{once:true});
else startSavedEncounter();

document.addEventListener('click',event=>{
 const button=event.target.closest('[data-remove-combat-ship]');if(!button||mode!=='gm')return;
 const ship=state.starships.find(s=>s.id===button.dataset.removeCombatShip);if(!ship)return;
 let doc=document;try{while(doc.defaultView.frameElement&&!doc.defaultView.frameElement.hasAttribute('data-explore-perspective'))doc=doc.defaultView.parent.document;}catch{}
 const d=doc.createElement('dialog');d.setAttribute('aria-label','Remove starship from combat');d.style.cssText='max-width:520px;padding:24px;background:#102630;color:#eef9ff;border:1px solid #ff9d94';
 const h=doc.createElement('h2'),p=doc.createElement('p'),yes=doc.createElement('button'),no=doc.createElement('button');h.textContent='Remove '+ship.title+'?';p.textContent='This removes the ship and everyone aboard from this encounter. The saved ship and crew assignments remain in the campaign.';yes.textContent='Remove from Combat';yes.dataset.uiSound='none';no.textContent='Cancel';yes.style.cssText='background:#923d41;color:white;margin-right:12px';no.style.cssText='background:#244c5d;color:white';no.onclick=()=>d.close();yes.onclick=async()=>{yes.disabled=true;try{await action({action:'removeStarship',starshipId:ship.id},'danger',{throwOnError:true});d.close();}catch(error){p.textContent=error.message;yes.disabled=false;}};d.append(h,p,yes,no);doc.body.append(d);d.onclose=()=>d.remove();d.showModal();
});

window.addEventListener('sa-audio-change',()=>{gmSoundsMuted=window.SAAudioMix.isMuted();alertsEnabled=!gmSoundsMuted;gmMuteSound?.classList.toggle('muted',gmSoundsMuted);if(gmMuteSound){gmMuteSound.title=gmSoundsMuted?'Unmute sounds':'Mute sounds';gmMuteSound.setAttribute('aria-label',gmMuteSound.title);}if(gmSoundsMuted)stopGmAudio();});
