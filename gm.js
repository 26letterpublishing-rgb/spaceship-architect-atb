import { updateShops } from './shop-gm-ui.js';
import { ATTRIBUTE_DEFS, DICE_FACES, SPACECRAFT_SKILLS, GENERAL_SKILLS, raceById, classById } from "./character-data.js?v=20260816-atb-2e";
import { WEAPONS, weaponById } from "./weapon-data.js?v=20260816-atb-2e";

await window.SABrowserStorage.ready;
const localStorage = window.SABrowserStorage.local;
const $ = (selector) => document.querySelector(selector);
const SHOWCASE_MODE = new URLSearchParams(location.search).get("showcase") === "1";
const dom = {
  gateway: $("#campaignGateway"),
  workspace: $("#gmWorkspace"),
  heading: $("#campaignHeading"),
  brand: $("#gmBrand"),
  soundToggle: $("#gmSoundToggle"),
  dramaDeckStatus: $("#gmDramaDeckStatus"),
  dramaAlert: $("#gmDramaCardAlert"),
  dramaPlayedBy: $("#gmDramaPlayedBy"),
  dramaCardDisplay: $("#gmDramaCardDisplay"),
  dramaCardCategory: $("#gmDramaCardCategory"),
  dramaCardNumber: $("#gmDramaCardNumber"),
  dramaCardName: $("#gmDramaCardName"),
  dramaCardRules: $("#gmDramaCardRules"),
  dramaCardHandling: $("#gmDramaCardHandling"),
  dismissDramaCard: $("#dismissGmDramaCard"),
  dramaDiscardPanel: $("#gmDramaDiscardPanel"),
  dramaDiscardCount: $("#gmDramaDiscardCount"),
  dramaDiscardList: $("#gmDramaDiscardList"),
  reshuffleDramaCards: $("#reshuffleDramaCards"),
  codeHeading: $("#campaignCodeHeading"),
  nameHeading: $("#campaignNameHeading"),
  logout: $("#gmLogout"),
  exitEncounter: $("#exitEncounter"),
  openForm: $("#openCampaignForm"),
  code: $("#gmCampaignCode"),
  password: $("#gmCampaignPassword"),
  showCreate: $("#showCreateCampaign"),
  createForm: $("#createCampaignForm"),
  newName: $("#newCampaignName"),
  newPassword: $("#newCampaignPassword"),
  confirmPassword: $("#confirmCampaignPassword"),
  cancelCreate: $("#cancelCreateCampaign"),
  restoreFile: $("#restoreCampaignFile"),
  restoreForm: $("#restoreCampaignForm"),
  restoreCode: $("#restoreCampaignCode"),
  restoreName: $("#restoreCampaignName"),
  restorePassword: $("#restoreCampaignPassword"),
  cancelRestore: $("#cancelRestoreCampaign"),
  gatewayMessage: $("#gatewayMessage"),
  message: $("#gmMessage"),
  tabs: $(".gm-tabs"),
  script: $("#campaignScript"),
  scriptSaveState: $("#scriptSaveState"),
  scriptCommandBuilder: $("#scriptCommandBuilder"),
  scriptChapterTabs: $("#scriptChapterTabs"),
  addScriptChapter: $("#addScriptChapter"),
  renameScriptChapter: $("#renameScriptChapter"),
  deleteScriptChapter: $("#deleteScriptChapter"),
  scriptCommandType: $("#scriptCommandType"),
  scriptRecipient: $("#scriptRecipient"),
  scriptAttribute: $("#scriptAttribute"),
  scriptSkill: $("#scriptSkill"),
  scriptDifficulty: $("#scriptDifficulty"),
  scriptHideDifficulty: $("#scriptHideDifficulty"),
  insertCommand: $("#insertScriptCommand"),
  endSession: $("#endSession"),
  sessionNumberLabel: $("#sessionNumberLabel"),
  characterList: $("#gmCharacterList"),
  characterCount: $("#characterCount"),
  starshipCount: $("#starshipCount"),
  starshipList: $("#gmStarshipList"),
  createCampaignStarship: $("#createCampaignStarship"),
  starshipFleet: $("#gmStarshipFleet"),
  starshipEditor: $("#gmStarshipEditor"),
  starshipEditorFrame: $("#gmStarshipEditorFrame"),
  starshipEditorTitle: $("#gmStarshipEditorTitle"),
  closeStarshipEditor: $("#closeGmStarshipEditor"),
  showcaseNpcFleet: $("#showcaseNpcFleet"),
  showcaseNpcFleetList: $("#showcaseNpcFleetList"),
  premadeNpcSelect: $("#premadeNpcSelect"),
  premadeNpcEditor: $("#premadeNpcEditor"),
  newPremadeNpc: $("#newPremadeNpc"),
  deletePremadeNpc: $("#deletePremadeNpc"),
  savePremadeNpc: $("#savePremadeNpc"),
  sheetViewer: $("#gmSheetViewer"),
  sheetViewerTitle: $("#gmSheetViewerTitle"),
  sheetFrame: $("#gmSheetFrame"),
  closeSheetViewer: $("#closeGmSheetViewer"),
  selectedTargetCount: $("#selectedTargetCount"),
  promptTargets: $("#promptTargets"),
  selectAllTargets: $("#selectAllTargets"),
  selectConnectedTargets: $("#selectConnectedTargets"),
  clearTargets: $("#clearTargets"),
  awardForm: $("#awardForm"),
  awardResource: $("#awardResource"),
  awardAmount: $("#awardAmount"),
  awardMessage: $("#awardMessage"),
  shipCredits: $("#shipCredits"),
  undoAward: $("#undoAward"),
  bankerCharacter: $("#bankerCharacter"),
  setBanker: $("#setBanker"),
  noteForm: $("#privateNoteForm"),
  rechargeItems: $("#rechargeItems"),
  noteMessage: $("#privateNoteMessage"),
  libraryForm: $("#libraryEntryForm"),
  libraryTarget: $("#libraryEntryTarget"),
  libraryTitle: $("#libraryEntryTitle"),
  libraryText: $("#libraryEntryText"),
  libraryStatus: $("#libraryEntryStatus"),
  rollForm: $("#rollPromptForm"),
  promptAttribute: $("#promptAttribute"),
  promptSkill: $("#promptSkill"),
  promptDifficulty: $("#promptDifficulty"),
  promptHideDifficulty: $("#promptHideDifficulty"),
  rollResults: $("#gmRollResults"),
  conditionalForm: $("#conditionalActionForm"),
  conditionalSelect: $("#conditionalActionSelect"),
  conditionalKeyword: $("#conditionalKeyword"),
  conditionalKind: $("#conditionalKind"),
  conditionalMessageWrap: $("#conditionalMessageWrap"),
  conditionalMessage: $("#conditionalMessage"),
  conditionalAwardWrap: $("#conditionalAwardWrap"),
  conditionalResource: $("#conditionalResource"),
  conditionalAmount: $("#conditionalAmount"),
  conditionalAttribute: $("#conditionalAttribute"),
  conditionalSkill: $("#conditionalSkill"),
  conditionalDifficulty: $("#conditionalDifficulty"),
  conditionalHideDifficulty: $("#conditionalHideDifficulty"),
  sendConditionalAction: $("#sendConditionalAction"),
  deleteConditionalAction: $("#deleteConditionalAction"),
  conditionalActionMessage: $("#conditionalActionMessage"),
  inboxCount: $("#gmInboxCount"),
  pendingJoinCount: $("#pendingJoinCount"),
  inboxList: $("#gmInboxList"),
  atbFrame: $("#atbFrame"),
  atbSetup: $("#atbSetup"),
  atbLive: $("#atbLive"),
  encounterStatus: $("#encounterStatus"),
  existingEncounterActions: $("#existingEncounterActions"),
  existingEncounterSummary: $("#existingEncounterSummary"),
  encounterBuilder: $("#encounterBuilder"),
  encounterCharacterList: $("#encounterCharacterList"),
  encounterNpcList: $("#encounterNpcList"),
  encounterNpcEditor: $("#encounterNpcEditor"),
  encounterNpcTemplate: $("#encounterNpcTemplate"),
  addEncounterNpc: $("#addEncounterNpc"),
  beginEncounter: $("#beginEncounter"),
  addEncounterShip: $("#addEncounterShip"),
  resumeEncounter: $("#resumeEncounter"),
  prepareNewEncounter: $("#prepareNewEncounter"),
  returnToEncounterSetup: $("#returnToEncounterSetup"),
  combatSaveStatus: $("#combatSaveStatus"),
  storageMode: $("#storageMode"),
  saveCampaignBackup: $("#saveCampaignBackup"),
  restoreOpenCampaignFile: $("#restoreOpenCampaignFile"),
  deleteCampaign: $("#deleteCampaign"),
  kickCharacter: $("#kickCharacter"),
  kickCharacterButton: $("#kickCharacterButton"),
  adjustCharacter: $("#adjustCharacter"),
  adjustCharacterButton: $("#adjustCharacterButton"),
  adjustmentModal: $("#gmAdjustmentModal"),
  adjustmentFrame: $("#gmAdjustmentFrame"),
  starshipViewer: $("#gmStarshipViewer"),
  starshipViewerFrame: $("#gmStarshipViewerFrame"),
  closeStarshipViewer: $("#closeGmStarshipViewer"),
  commandWindowSettingsForm: $("#commandWindowSettingsForm"),
  universalCommandWindowBonus: $("#universalCommandWindowBonus"),
  commandWindowSettingsMessage: $("#commandWindowSettingsMessage"),
  bannerExitEnabled: $("#bannerExitEnabled"),
  bannerVisibilityToggle: $("#gmBannerVisibilityToggle"),
  hideCampaignRoomCode: $("#hideCampaignRoomCode"),
  settingsRoomCode: $("#settingsRoomCode"),
  revealSettingsRoomCode: $("#revealSettingsRoomCode"),
  roomCodePrivacyMessage: $("#roomCodePrivacyMessage"),
  confirmModal: $("#gmConfirmModal"),
  confirmDialog: $("#gmConfirmModal .gm-confirm-dialog"),
  confirmTitle: $("#gmConfirmTitle"),
  confirmMessage: $("#gmConfirmMessage"),
  confirmInputWrap: $("#gmConfirmInputWrap"),
  confirmInputLabel: $("#gmConfirmInputLabel"),
  confirmInput: $("#gmConfirmInput"),
  confirmError: $("#gmConfirmError"),
  confirmCancel: $("#gmConfirmCancel"),
  confirmAccept: $("#gmConfirmAccept"),
};

const allSkills = [...SPACECRAFT_SKILLS, ...GENERAL_SKILLS];
let campaign = null;
let code = "";
let token = "";
let events = null;
let scriptSaveTimer = null;
let scriptSaveInFlight = null;
let scriptDirty = false;
let lastScriptRange = null;
let activeScriptChapterId = "";
let editingConditionalActionId = "";
let selectedTargets = new Set();
let targetSelectionTouched = false;
const executedCommands = new Set();
let pendingRestoreBackup = null;
let encounterState = null;
let npcSequence = 0;
let stagedNpcs = [];
let encounterNpcDraft = null;
let premadeNpcDraft = null;
let builtinNpcTemplates = [];
let selectedEncounterCharacters = new Set();
let selectedEncounterStarships = new Set();
let encounterDistances = [];
let encounterPositions = [];
let encounterPositionDraft = [];
let encounterObjects = [];
let encounterObjectBaseline = null;
let encounterMapDraftSaved = false;
let encounterMode = "surface";
let encounterArena=window.SACombatArena.normalize(),encounterFog={enabled:false,forced:{}},arenaStartingLocations=new Map();
let encounterPreparing = false;
let forceEncounterBuilder = false;
let encounterSetupRequested = false;
const encounterLocations = new Map();
const CAMPAIGN_CACHE_PREFIX = "sa-campaign-cache-v1-";
const NPC_BLANK = { name: "Custom NPC", speed: 5, moveSpeed: 3, maximumHp: 30, physicalAttribute: 6, mentalAttribute: 6, physicalSkill: 1, mentalSkill: 1, heldWeaponId: "unarmed", color: "#39e58f", allyNpc: false, iconRace: "human", iconVariant: 0, statOverrides: {} };
const BANNER_VISIBILITY_KEY = "sa-interface-banner-visible-v1";
const BANNER_MODE_KEY = "sa-interface-banner-mode-v2";
let bannerExitEnabled = localStorage.getItem("sa-gm-banner-exit-enabled") !== "off";
let interfaceBannerMode = localStorage.getItem(BANNER_MODE_KEY) || (localStorage.getItem(BANNER_VISIBILITY_KEY) === "hidden" ? "hidden" : "show");
let settingsRoomCodeRevealed = false;
let gmSoundsMuted = localStorage.getItem("sa-atb-gm-muted") === "on";
let gmDialogState = null;
let gmDramaAudioContext = null;
let dramaEventCampaignCode = "";
let knownDramaPlayIds = new Set();
let dramaAlertQueue = [];

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showMessage(element, message, tone = "") {
  element.replaceChildren();
  if(message){
    const text=document.createElement('span'),close=document.createElement('button');
    text.textContent=message;close.type='button';close.textContent='\u00d7';close.className='status-dismiss';close.setAttribute('aria-label','Dismiss alert');
    close.addEventListener('pointerdown',event=>event.stopPropagation());
    close.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();element.replaceChildren();});
    element.append(text,close);
  }
  const baseClass = (element === dom.awardMessage || element === dom.libraryStatus) ? "tool-message" : "status-message";
  element.className = `${baseClass} ${tone}`.trim();
}

function finishGmDialog(accepted) {
  if (!gmDialogState) return;
  if (accepted && gmDialogState.requiredValue !== null && dom.confirmInput.value !== gmDialogState.requiredValue) {
    dom.confirmError.textContent = "The entered text does not match.";
    dom.confirmInput.focus();
    return;
  }
  const value = gmDialogState.usesInput ? dom.confirmInput.value : accepted;
  const resolve = gmDialogState.resolve;
  const { originalParent, originalNext, returnFocus } = gmDialogState;
  gmDialogState = null;
  dom.confirmModal.hidden = true;
  if(originalParent)originalParent.insertBefore(dom.confirmModal,originalNext?.parentNode===originalParent?originalNext:null);
  dom.confirmDialog.classList.remove("danger");
  dom.confirmError.textContent = "";
  returnFocus?.focus();
  resolve(accepted ? value : null);
}

function openGmDialog({
  title = "Are you sure?",
  message = "",
  acceptLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
  inputLabel = "",
  inputValue = "",
  requiredValue = null,
} = {}) {
  if (gmDialogState) finishGmDialog(false);
  dom.confirmTitle.textContent = title;
  dom.confirmMessage.textContent = message;
  dom.confirmAccept.textContent = acceptLabel;
  dom.confirmCancel.textContent = cancelLabel;
  dom.confirmAccept.classList.toggle("danger", danger);
  dom.confirmDialog.classList.toggle("danger", danger);
  dom.confirmInputWrap.hidden = !inputLabel;
  dom.confirmInputLabel.textContent = inputLabel || "Response";
  dom.confirmInput.value = inputValue;
  dom.confirmError.textContent = "";
  const originalParent=dom.confirmModal.parentNode,originalNext=dom.confirmModal.nextSibling,returnFocus=document.activeElement;
  const topDialog=[...document.querySelectorAll('dialog[open]')].at(-1);
  if(topDialog&&!dom.confirmModal.contains(topDialog))topDialog.append(dom.confirmModal);
  dom.confirmModal.hidden = false;
  return new Promise((resolve) => {
    gmDialogState = { resolve, usesInput: Boolean(inputLabel), requiredValue, originalParent, originalNext, returnFocus };
    requestAnimationFrame(() => (inputLabel ? dom.confirmInput : dom.confirmAccept).focus());
  });
}

async function confirmGm(options) {
  return (await openGmDialog(options)) === true;
}

async function promptGm(options) {
  return openGmDialog(options);
}

dom.confirmCancel.addEventListener("click", () => finishGmDialog(false));
dom.confirmAccept.addEventListener("click", () => finishGmDialog(true));
dom.confirmModal.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    finishGmDialog(false);
  }
  if (event.key === "Enter" && (event.target === dom.confirmInput || event.target === dom.confirmAccept)) {
    event.preventDefault();
    if(event.repeat)return;
    if(event.isTrusted){const sound=window.SAAudioControls?.role(dom.confirmAccept)||'chunk';if(['chunk','robot','whoosh'].includes(sound))window.SAAudioMix.buttonSound(sound);}
    finishGmDialog(true);
  }
});
function tokenKey(campaignCode) {
  return `sa-gm-token-${campaignCode}`;
}

function clearAtbBrowserIdentity() {
  localStorage.setItem("sa-atb-mode", "welcome");
  localStorage.removeItem("sa-atb-room-code");
  localStorage.removeItem("sa-atb-unit-id");
  localStorage.removeItem("sa-atb-campaign-character-id");
}

function cacheCampaignState(nextCampaign) {
  if (!nextCampaign?.code) return;
  try {
    localStorage.setItem(`${CAMPAIGN_CACHE_PREFIX}${nextCampaign.code}`, JSON.stringify({
      savedAt: new Date().toISOString(),
      campaign: nextCampaign,
    }));
  } catch {
    // The downloadable backup remains available if browser storage is full.
  }
}

function downloadJson(payload, filename) {
  if(window.SAModuleAuthor?.enabled())return window.SAModuleAuthor.save(payload,filename);
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.hidden=true;document.body.append(link);
  link.click();
  link.remove();setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function validateCampaignBackup(payload) {
  const backup = payload?.format === "spaceship-architect-campaign" ? payload : null;
  if (!backup?.campaign?.code || !backup?.campaign?.name || !Array.isArray(backup.campaign.characters)) {
    throw new Error("That file is not a Spaceship Architect campaign backup.");
  }
  return backup;
}

async function readCampaignBackup(file) {
  if (!file) throw new Error("Choose a campaign backup file first.");
  return validateCampaignBackup(JSON.parse(await file.text()));
}

function cacheFullCampaignBackup(backup) {
  try {
    localStorage.setItem(`sa-campaign-full-backup-v1-${backup.campaign.code}`, JSON.stringify(backup));
  } catch {
    // Portrait-heavy campaigns may exceed browser storage; the downloaded file remains complete.
  }
}

async function api(path, body = null, method = "POST") {
  const response = await fetch(path, {
    method,
    headers: body === null ? undefined : { "Content-Type": "application/json" },
    body: body === null ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {const error=new Error(payload.error || "The server rejected that request.");error.status=response.status;throw error;}
  const deliveries={'/api/campaign/award':'Reward sent','/api/campaign/item/give':'Item sent','/api/campaign/item/recharge':'Recharge sent','/api/campaign/note/send':'Private note sent','/api/campaign/roll/request':'Check request sent','/api/campaign/starship/resources':'Ship resources updated','/api/campaign/starship/library-entry':'Library entry sent','/api/campaign/reverence-gift':'Reverence sent','/api/campaign/join/respond':'Character approval response sent','/api/campaign/exertion/rest-decision':'Rest decision sent','/api/campaign/item/deny':'Item decision sent','/api/campaign/item/cover-deficit':'Item funding updated','/api/campaign/class-action':'Class action applied','/api/campaign/angiluros/craft':'Crafting result sent'};
  if(method==='POST'&&deliveries[path]&&!payload.alreadyRecorded){const names=(body?.targetIds||body?.characterIds||[body?.characterId]).filter(Boolean).map(id=>characterName(campaign?.characters?.find(c=>c.id===id))).join(', ');window.SAResultFeedback?.notice(deliveries[path]+(names?' to '+names:'')+'.','success',6000,{allowOutsideCombat:true});}
  return payload;
}

async function encounterAction(action, payload = {}) {
  return api("/api/action", { roomCode: code, gmToken: token, expectedEncounterId:encounterState?.encounterId, action, ...payload });
}

function characterName(record) {
  return record?.character?.identity?.characterName || "Unnamed Character";
}

function playerName(record) {
  return record?.character?.identity?.playerName || "No Player Name";
}

function selectedRaceEffects(record) {
  const character = record?.character || {};
  const race = raceById(character.identity?.raceId);
  const raceType = race?.types?.find((entry) => entry.id === character.identity?.raceType);
  return {
    ...(race?.effects || {}),
    ...(raceType?.effects || {}),
    skillBonuses: { ...(race?.effects?.skillBonuses || {}), ...(raceType?.effects?.skillBonuses || {}) },
    postFinalizeSkillBonuses: { ...(race?.effects?.postFinalizeSkillBonuses || {}), ...(raceType?.effects?.postFinalizeSkillBonuses || {}) },
  };
}

function saveEncounterMapDraft() {
  if (!code) return;
  encounterPositionDraft = window.SASpaceObjects.mergeDraftPositions(encounterPositionDraft, encounterPositions, (campaign.starships || []).map(ship => ship.id));
  encounterMapDraftSaved = true;
  try {
    sessionStorage.setItem(`sa-encounter-map-draft-${code}`, JSON.stringify({ version: 1, savedAt:Date.now(), objects: encounterObjects, baseline: encounterObjectBaseline, positions: encounterPositionDraft, mode:encounterMode, characters:[...selectedEncounterCharacters], ships:[...selectedEncounterStarships], npcs:stagedNpcs, locations:[...encounterLocations],arena:encounterArena,fog:encounterFog,startingLocations:[...arenaStartingLocations] }));
  } catch { /* Keep the current draft usable if browser storage is full. */ }
}

function restoreEncounterMapDraft() {
  const objects = campaign.spaceObjects || [];
  encounterObjects = structuredClone(objects);
  encounterObjectBaseline = structuredClone(objects);
  encounterPositions = [];
  encounterPositionDraft = [];
  encounterDistances = [];
  encounterState = null;
  encounterMapDraftSaved = false;
  try {
    const localDraft = JSON.parse(sessionStorage.getItem(`sa-encounter-map-draft-${code}`) || 'null');
    const draft = (campaign.preparationDraft?.savedAt||0)>(localDraft?.savedAt||0) ? campaign.preparationDraft : localDraft || campaign.preparationDraft;
    if (draft?.version !== 1) return;
    const restored = window.SASpaceObjects.restoreDraft(draft, objects, (campaign.starships || []).map(ship => ship.id));
    if(draft.mode)encounterMode=draft.mode;
    if(draft.arena)encounterArena=window.SACombatArena.normalize(draft.arena);if(draft.fog)encounterFog=draft.fog;if(Array.isArray(draft.startingLocations))arenaStartingLocations=new Map(draft.startingLocations);
    if(Array.isArray(draft.characters))selectedEncounterCharacters=new Set(draft.characters.filter(id=>campaign.characters.some(c=>c.id===id)));
    if(Array.isArray(draft.ships))selectedEncounterStarships=new Set(draft.ships.filter(id=>campaign.starships.some(s=>s.id===id)));
    if(Array.isArray(draft.npcs))stagedNpcs=draft.npcs;
    if(Array.isArray(draft.locations))for(const [id,shipId] of draft.locations)if(campaign.characters.some(c=>c.id===id)&&campaign.starships.some(s=>s.id===shipId))encounterLocations.set(id,shipId);
    encounterObjects = restored.objects;
    encounterPositionDraft = restored.positions;
    encounterMapDraftSaved = true;
    saveEncounterMapDraft();
  } catch { /* Ignore an obsolete or invalid draft; the saved campaign remains authoritative. */ }
}

function playDramaJolt() {
  if (gmSoundsMuted) return;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  gmDramaAudioContext ||= window.SAAudioMix.context();
  const audio = gmDramaAudioContext;
  const sound = () => {
    const startsAt = audio.currentTime + 0.015;
    const master = audio.createGain();
    master.gain.setValueAtTime(0.0001, startsAt);
    master.gain.exponentialRampToValueAtTime(0.3, startsAt + 0.012);
    master.gain.exponentialRampToValueAtTime(0.0001, startsAt + 0.42);
    master.connect(window.SAAudioMix.destination(audio,"effect"));
    [[155, "sawtooth", 0], [520, "square", 0.035], [920, "triangle", 0.085]].forEach(([frequency, type, offset]) => {
      const oscillator = audio.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, startsAt + offset);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(55, frequency * 0.42), startsAt + offset + 0.28);
      oscillator.connect(master);
      oscillator.start(startsAt + offset);
      oscillator.stop(startsAt + offset + 0.32);
    });
  };
  if (audio.state === "suspended") audio.resume().then(sound).catch(() => {});
  else sound();
}

function fillGmDramaCard(card, byline) {
  dom.dramaPlayedBy.textContent = byline;
  dom.dramaCardDisplay.dataset.category = card.category || "";
  dom.dramaCardCategory.textContent = card.category || "Drama Card";
  dom.dramaCardNumber.textContent = `#${String(card.number || 0).padStart(2, "0")}`;
  dom.dramaCardName.textContent = card.name || "Drama Card";
  dom.dramaCardRules.textContent = card.text || "";
  dom.dramaCardHandling.textContent = card.handling || "Reveal, resolve, then discard.";
}

function openGmDramaCard(card, { byline = "Discarded Drama Card", alert = false } = {}) {
  if (!card) return;
  fillGmDramaCard(card, byline);
  dom.dramaAlert.hidden = false;
  if (alert) playDramaJolt();
  requestAnimationFrame(() => dom.dismissDramaCard.focus());
}

function showNextDramaAlert() {
  if (!dom.dramaAlert.hidden || !dramaAlertQueue.length) return;
  const event = dramaAlertQueue.shift();
  dom.dramaAlert.dataset.eventId=event.id;
  openGmDramaCard(event.card, {
    byline: `${event.playerName || "A player"} played ${event.card.name} as ${event.characterName || "their character"}.`,
    alert: true,
  });
}

function gmDramaCardMiniMarkup(card) {
  return `<article class="gm-drama-card-mini-face" data-category="${escapeHtml(card.category || "")}">
    <header><span>${escapeHtml(card.category || "Drama Card")}</span><b>#${String(card.number || 0).padStart(2, "0")}</b></header>
    <div><h4>${escapeHtml(card.name || "Drama Card")}</h4><p>${escapeHtml(card.text || "")}</p></div>
    <footer>${escapeHtml(card.handling || "Reveal, resolve, then discard.")}</footer>
  </article>`;
}

function processDramaPlayEvents(nextCampaign) {
  const plays = Array.isArray(nextCampaign?.dramaDeck?.playEvents) ? nextCampaign.dramaDeck.playEvents : [];
  if (dramaEventCampaignCode !== nextCampaign?.code) {
    dramaEventCampaignCode = nextCampaign?.code || "";
    knownDramaPlayIds = window.SADramaNotices.read(nextCampaign.code, "gm");
    dramaAlertQueue = [];
  }
  for (const event of plays) {
    if (!event?.id || knownDramaPlayIds.has(event.id)) continue;
    knownDramaPlayIds.add(event.id);
    if (event.card) dramaAlertQueue.push(event);
  }
  showNextDramaAlert();
}

function skillRating(record, name) {
  const computed = Number(record?.character?.computed?.skills?.[name]);
  if (Number.isFinite(computed)) return computed.toFixed(1);
  const character = record?.character || {};
  let tenths = Number(character.skills?.[name]?.tenths) || 0;
  if (!character.creation?.manualInput) {
    const race = selectedRaceEffects(record);
    tenths += Number(race.skillBonuses?.[name]) || 0;
    if (character.phase === "finalized") {
      tenths += Number(race.postFinalizeSkillBonuses?.[name]) || 0;
      tenths += Number(classById(character.identity?.classId)?.effects?.skillBonuses?.[name]) || 0;
      tenths += Number(character.creation?.racialSkillGrants?.[name]) || 0;
    }
  }
  return (tenths / 10).toFixed(1);
}

function boxesFilled(record, attribute) {
  return (record?.character?.attributes?.[attribute] || []).reduce((total, die) => total + Math.max(0, Number(die) + 1), 0);
}

function highestAttributeDie(record, attribute) {
  return Math.max(0, ...(record?.character?.attributes?.[attribute] || [])
    .filter((value) => Number(value) >= 0)
    .map((value) => DICE_FACES[Number(value)] || 0));
}

function characterSpeed(record) {
  const initiative = Number(skillRating(record, "Initiative")) || 0;
  const multiplier = record?.character?.identity?.classId === "mastermind" ? 1.5 : 1;
  return record?.character?.computed?.speed
    ?? Math.max(1, boxesFilled(record, "intellect") + initiative * multiplier);
}

function commandWindow(record) {
  const awarenessMultiplier = record?.character?.identity?.classId === "mastermind" ? 45 : 12;
  const base = record?.character?.computed?.commandWindow
    ?? Math.max(1, boxesFilled(record, "perception") * 8 + (Number(skillRating(record, "Awareness")) || 0) * awarenessMultiplier);
  const campaignBonus = Math.max(0, Number(campaign?.settings?.commandWindowBonus) || 0);
  return Math.max(1, Number(base) + campaignBonus);
}

function combatWeaponInventory(record) {
  return (record?.character?.weapons || []).flatMap((entry) => {
    const weapon = weaponById(entry?.weaponId);
    if (!weapon) return [];
    return [{ inventoryId: String(entry.id || weapon.id), weaponId: weapon.id }];
  });
}

function encounterRuleFields(record) {
  const identity = record?.character?.identity || {};
  const race = selectedRaceEffects(record);
  const heldEntry = (record?.character?.weapons || []).find((entry) => entry?.held && weaponById(entry.weaponId));
  const recurringHealing = identity.raceId === "everliving-brethren"
    ? { amount: highestAttributeDie(record, "health"), label: "Everliving Brethren" }
    : identity.raceId === "yuhorn-symitron" && identity.raceType === "wood"
      ? { amount: Math.max(0, Number(record?.character?.resources?.exertionCurrent) || 0) * 3, label: "Wood Symitron" }
      : null;
  return {
    raceId: identity.raceId || "",
    iconRace:record?.character?.presentation?.iconRace,
    iconVariant: Number(record?.character?.presentation?.iconVariant)===1?1:0,
    raceType: identity.raceType || "",
    classId: identity.classId || "",
    initialAtb: identity.classId === "rogue-drifter" ? 99 : 0,
    regenerationRate: identity.raceId === "antropic" && identity.raceType === "fins" ? boxesFilled(record, "health") : 0,
    regenerationLabel: identity.raceId === "antropic" && identity.raceType === "fins" ? "Antropic Fins" : "",
    recurringHealingInterval: recurringHealing?.amount ? 6 : 0,
    recurringHealingAmount: recurringHealing?.amount || 0,
    recurringHealingLabel: recurringHealing?.label || "",
    defenseScoreModifier: Number(race.defenseScoreModifier) || 0,
    dexterityBoxes: boxesFilled(record, "dexterity"),
    highestPerceptionDie: highestAttributeDie(record, "perception"),
      perceptionDice: (record?.character?.attributes?.perception || []).filter(v=>Number(v)>=0).map(v=>[4,6,8,10,12][Number(v)]).filter(Boolean),
      willpowerDice:(record?.character?.attributes?.willpower||[]).filter(v=>v>=0).map(v=>[4,6,8,10,12][v]),
      resistDistressSkill:Number(skillRating(record, "Resist Distress"))||0,
      coordinationSkill:Number(skillRating(record,"Coordination"))||0,
      breakFreeSkill:Number(skillRating(record, "Escape"))||0,
      demolitionsSkill:Number(skillRating(record, "Demolitions"))||0,
    moveSpeed: Math.max(1, Number(record?.character?.computed?.moveSpeed) || 1),
    dexterityDice: (record?.character?.attributes?.dexterity || []).filter((value) => Number(value) >= 0).map((value) => DICE_FACES[Number(value)] || 0),
    intellectDice: (record?.character?.attributes?.intellect || []).filter((value) => Number(value) >= 0).map((value) => DICE_FACES[Number(value)] || 0),
    strengthDice: (record?.character?.attributes?.strength || []).filter((value) => Number(value) >= 0).map((value) => DICE_FACES[Number(value)] || 0),
    projectileSkill: Number(skillRating(record, "Projectile")) || 0,
    engineeringSkill: Number(skillRating(record, "Engineering")) || 0,
    pilotSkill: Number(skillRating(record, "Piloting")) || 0,
    sensorSkill: Number(skillRating(record, "Sensor Systems")) || 0,
    weaponSystemsSkill: Number(skillRating(record, "Weapon Systems")) || 0,
    mathematicsSkill: Number(skillRating(record, "Mathematics")) || 0,
    computerSkill: Number(skillRating(record, "Computer Systems")) || 0,
    hackingSkill: Number(skillRating(record, 'Hacking')) || 0,
    meleeSkill: Number(skillRating(record, "Melee")) || 0,
    grapplingSkill: Number(skillRating(record, "Grappling")) || 0,
    scienceSkill: Number(skillRating(record, "Science")) || 0,
    dodgeSkill: Number(skillRating(record, "Dodge")) || 0,
    damageReduction: Math.max(0, Number(record?.character?.computed?.damageReduction) || 0),
    maximumHp: Math.max(0, Number(record?.character?.computed?.maximumHp) || 0),
    currentHp: Math.max(0, Number(record?.character?.health?.current ?? record?.character?.computed?.maximumHp) || 0),
    weaponMechanics: Number(skillRating(record, "Weapon Mechanics")) || 0,
    weapons: combatWeaponInventory(record),
    heldWeaponId: heldEntry ? String(heldEntry.id || heldEntry.weaponId) : "",
  };
}

function populateRulesControls() {
  const attributeOptions = ATTRIBUTE_DEFS.map((definition) => `<option value="${definition.label}">${definition.label}</option>`).join("");
  const skillOptions = allSkills.map((skill) => `<option value="${escapeHtml(skill)}">${escapeHtml(skill)}</option>`).join("");
  dom.scriptAttribute.innerHTML = attributeOptions;
  dom.promptAttribute.innerHTML = attributeOptions;
  dom.conditionalAttribute.innerHTML = attributeOptions;
  dom.scriptSkill.innerHTML = skillOptions;
  dom.promptSkill.innerHTML = skillOptions;
  dom.conditionalSkill.innerHTML = skillOptions;
}

function selectedRecords() {
  return campaign?.characters?.filter((record) => selectedTargets.has(record.id)) || [];
}

function scriptChapters() {
  if (campaign?.scriptChapters?.length) return campaign.scriptChapters;
  return [{ id: "chapter-1", name: "Chapter 1", script: campaign?.script || "" }];
}

function activeScriptChapter() {
  const chapters = scriptChapters();
  return chapters.find((entry) => entry.id === activeScriptChapterId) || chapters[0];
}

function renderScriptChapterControls() {
  const chapters = scriptChapters();
  if (!chapters.some((entry) => entry.id === activeScriptChapterId)) activeScriptChapterId = chapters[0]?.id || "";
  dom.scriptChapterTabs.innerHTML = chapters.map((entry) =>
    `<button type="button" data-script-chapter="${entry.id}" class="${entry.id === activeScriptChapterId ? "active" : ""}">${escapeHtml(entry.name)}</button>`
  ).join("");
  dom.deleteScriptChapter.disabled = chapters.length <= 1;
}

function syncConditionalKind() {
  const toggle=dom.conditionalKind.value==="switch";
  for(const el of [dom.conditionalMessage,dom.conditionalResource,dom.conditionalAmount,dom.conditionalAttribute,dom.conditionalSkill,dom.conditionalDifficulty,dom.conditionalHideDifficulty]){el.disabled=toggle;el.closest("label")?.classList.toggle("switch-dim",toggle);}
  document.getElementById("saveConditionalAction").textContent=toggle?"Save Switch":"Save Reward Check";dom.sendConditionalAction.disabled=toggle;
  const award = dom.conditionalKind.value === "award";
  dom.conditionalMessageWrap.hidden = award;
  dom.conditionalAwardWrap.hidden = !award;
}

function clearConditionalForm() {
  editingConditionalActionId = "";
  dom.conditionalSelect.value = "";
  dom.conditionalKeyword.value = "";
  dom.conditionalKind.value = "message";
  dom.conditionalMessage.value = "";
  dom.conditionalResource.value = "experience";
  dom.conditionalAmount.value = "1";
  dom.conditionalDifficulty.value = "";
  dom.conditionalHideDifficulty.checked = false;
  dom.deleteConditionalAction.disabled = true;
  syncConditionalKind();
}

function loadConditionalForm(actionId) {
  const action = (campaign?.conditionalActions || []).find((entry) => entry.id === actionId);
  if (!action) {
    clearConditionalForm();
    return;
  }
  editingConditionalActionId = action.id;
  dom.conditionalSelect.value = action.id;
  dom.conditionalKeyword.value = action.keyword;
  dom.conditionalKind.value = action.kind;
  dom.conditionalMessage.value = action.message || "";
  dom.conditionalResource.value = action.resource || "experience";
  dom.conditionalAmount.value = String(action.amount || 1);
  dom.conditionalAttribute.value = action.attribute;
  dom.conditionalSkill.value = action.skill;
  dom.conditionalDifficulty.value = String(action.difficulty);
  dom.conditionalHideDifficulty.checked = Boolean(action.hideDifficulty);
  dom.deleteConditionalAction.disabled = false;
  syncConditionalKind();
}

function renderConditionalControls() {
  window.SAUniverseUI?.authoring(campaign);
  const actions = (campaign?.conditionalActions || []).filter(a=>a.kind!=="switch"||campaign.settings?.moduleAuthoring);
  const selected = editingConditionalActionId;
  const selectedScriptAction = dom.scriptCommandType.value;
  const options = actions.map((entry) => `<option value="${entry.id}">${escapeHtml(entry.keyword)}</option>`).join("");
  dom.conditionalSelect.innerHTML = `<option value="">New Reward Check...</option>${options}`;
  dom.scriptCommandType.innerHTML = `<option value="">Scripted Direct Check</option>${actions.map((entry) => `<option value="${entry.id}">${entry.kind==='switch'?'Switch Toggle':'Scripted Reward Check'}: ${escapeHtml(entry.keyword)}</option>`).join("")}`;
  if (actions.some((entry) => entry.id === selectedScriptAction)) dom.scriptCommandType.value = selectedScriptAction;
  syncScriptCommandType();
  if (actions.some((entry) => entry.id === selected)) dom.conditionalSelect.value = selected;
  else if (selected) clearConditionalForm();
}

function syncSelectedTargets() {
  if (!campaign) return;
  const valid = new Set(campaign.characters.map((record) => record.id));
  selectedTargets = new Set([...selectedTargets].filter((id) => valid.has(id)));
  dom.selectedTargetCount.textContent = `${selectedTargets.size} Selected`;
}

function renderTargets() {
  if (!targetSelectionTouched && !selectedTargets.size && campaign.characters.length === 1) {
    selectedTargets.add(campaign.characters[0].id);
  }
  syncSelectedTargets();
  dom.promptTargets.innerHTML = campaign.characters.length
    ? campaign.characters.map((record) => `
      <label class="target-option" style="--character-color:${escapeHtml(record.character?.presentation?.atbColor||'#39c8ef')}">
        <input type="checkbox" data-target-id="${record.id}" ${selectedTargets.has(record.id) ? "checked" : ""} />
        <span><strong>${escapeHtml(characterName(record))}</strong><small>${record.connected ? "Connected" : "Offline"}</small></span>
      </label>`).join("")
    : "<p>No characters have been created for this campaign.</p>";
}

function rosterIcon(record){const art=window.SATokenArt.character(record);return `<span class="roster-icon">${window.SATokenArt.figure(art.race||'human',art.variant)}</span>`;}
function renderCharacters() {
  dom.characterCount.textContent = `${campaign.characters.length} Character${campaign.characters.length === 1 ? "" : "s"}`;
  dom.characterList.innerHTML = campaign.characters.length
    ? campaign.characters.map((record) => {
      const character = record.character || {};
      const color = character.presentation?.atbColor || "#39e58f";
      const notes = record.privateNotes || [];
      const readNotes = notes.filter((note) => note.readAt).length;
      const classId = character.identity?.classId || "";
      const classActions = classId === "playboy-minx"
        ? `<button type="button" data-class-action="playboy-reward" data-character-id="${record.id}">+1 REV / +5 XP</button>`
        : classId === "psychopath"
          ? `<button type="button" data-class-action="psychopath-reward" data-character-id="${record.id}">+8 XP KILL</button>`
          : classId === "peacekeeper"
            ? `<button type="button" data-class-action="peacekeeper-reward" data-character-id="${record.id}">PREVENTED COMBAT: +1 DRAMA</button>`
            : "";
      return `<article class="gm-character-card ${record.connected ? "connected" : ""}" style="--character-color:${color}">
        <div class="character-card-head">${rosterIcon(record)}<div><strong>${escapeHtml(characterName(record))}</strong><small>${escapeHtml(playerName(record))} ${record.connected ? "| CONNECTED" : "| OFFLINE"}</small></div></div>
        <div class="character-details">
          <div><span>Speed</span><strong>${Number(characterSpeed(record)).toFixed(1).replace(/\.0$/, "")}</strong></div>
          <div><span>Command</span><strong>${Math.round(commandWindow(record))} SEC</strong></div>
          <div><span>Notes Read</span><strong>${readNotes}/${notes.length}</strong></div>
        </div>
        <div class="pin-readout"><span>CHARACTER PASSWORD</span><strong>${escapeHtml(record.pcCode ?? "Not set") || "(empty)"}</strong></div>
        <div class="character-card-actions"><button type="button" data-view-sheet="${record.id}">View Sheet</button>${classActions}</div>
      </article>`;
    }).join("")
    : "<p>No characters yet. Players can join using this room code, then create or import a character.</p>";
  const roster=campaignNpcRoster(),otherList=document.getElementById("gmOtherNpcList");
  otherList.innerHTML="";
  if(roster.length){dom.characterCount.textContent+=` · ${roster.length} NPC${roster.length===1?'':'s'}`;if(!campaign.characters.length&&roster.some(n=>n.allyNpc))dom.characterList.innerHTML='';}
  for(const npc of roster){const ship=campaign.starships.find(s=>s.crewNpcUnitIds?.includes(npc.id));const card=document.createElement('article');card.className='gm-character-card';card.style.setProperty('--character-color',/^#[0-9a-f]{6}$/i.test(npc.color)?npc.color:'#39e58f');card.innerHTML=`<div class="character-card-head">${rosterIcon(npc)}<div><strong>${escapeHtml(npc.characterName||npc.name)}</strong><small>${npc.allyNpc?'Ally NPC':'NPC'} · ${escapeHtml(ship?.title||(npc.allyNpc?'With the party':'Unassigned'))}</small></div></div><div class="character-details"><div><span>Speed</span><strong>${Number(npc.speed)||0}</strong></div><div><span>HP</span><strong>${Number(npc.currentHp??npc.maximumHp)||0} / ${Number(npc.maximumHp)||0}</strong></div><div><span>Move</span><strong>${Number(npc.moveSpeed)||0}</strong></div></div><button type="button">View Sheet</button>`;card.querySelector('button').onclick=()=>{const dialog=document.createElement('dialog');dialog.className='combat-result-popup';dialog.innerHTML=`<h2>${escapeHtml(npc.characterName||npc.name)}</h2>${npcEditorMarkup({...stagedNpc(npc),name:npc.characterName||npc.name})}<button type="button" data-dismiss>Dismiss</button>`;dialog.querySelectorAll('input,select,[data-npc-icon],[data-npc-recalculate]').forEach(e=>e.disabled=true);dialog.querySelector('[data-dismiss]').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();};const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='Delete NPC';remove.onclick=()=>deleteCampaignNpc(npc,remove);const actions=document.createElement('div');actions.className='character-card-actions';actions.append(card.querySelector('button'),remove);card.append(actions);(npc.allyNpc?dom.characterList:otherList).append(card);}
  if(!otherList.children.length)otherList.innerHTML='<p>No neutral or enemy NPCs.</p>';
  const discard = campaign.dramaDeck?.discard || [];
  dom.dramaDiscardCount.textContent = `${discard.length} Card${discard.length === 1 ? "" : "s"}`;
  dom.dramaDiscardList.innerHTML = discard.length
    ? discard.map((card) => `<button type="button" class="gm-drama-card-mini" data-discard-card="${escapeHtml(card.id)}" data-category="${escapeHtml(card.category || "")}" aria-label="View ${escapeHtml(card.name || "Drama Card")}">${gmDramaCardMiniMarkup(card)}</button>`).join("")
    : "<p>No Drama Cards have been played.</p>";
  dom.reshuffleDramaCards.disabled = discard.length === 0;
  renderDramaDeckCounts();
}

async function deleteCampaignNpc(npc,button){
  if(!await confirmGm({title:'Delete NPC?',message:`Delete "${npc.characterName||npc.name}" from the campaign and clear its crew assignment? Any premade template remains available.`,acceptLabel:'Delete NPC',danger:true}))return;
  button.disabled=true;
  try{const result=await api('/api/campaign/npc/delete',{code,token,npcId:npc.id});stagedNpcs=stagedNpcs.filter(n=>n.rosterId!==npc.id);receiveCampaign(result.campaign);await refreshCampaign();}
  catch(error){button.disabled=false;showMessage(dom.message,error.message,'error');}
}

function renderStarships() {
  if (!dom.starshipList) return;
  const ships = campaign?.starships || [];
  dom.starshipCount.textContent = `${ships.length} Starship${ships.length === 1 ? "" : "s"}`;
  const overview = (id, npc = false, fallback = null) => window.SACrewOverview.markup(window.SACrewOverview.details(id, npc, ships, encounterState?.units || [], fallback));
  window.SALiveDOM.render(dom.starshipList, ships.length ? ships.map((record) => {
    const hull = record.hullCount ?? record.ship?.confirmed?.gridCells?.length ?? record.ship?.gridCells?.length ?? 0;
    const ship = record.ship || {};
    const shields = window.SAShipMap.installedItems(record).reduce((total, item) => {
      const definition = window.SAShipMap.definition(item.type);
      return total + (definition.shield ? definition.shieldHp : 0);
    }, 0);
    const power = record.powerSummary || window.SAShipPower.output(record, window.SAShipPower.campaignUnits(record, campaign.characters));
    const crew = new Set(record.crewCharacterIds || []);
    const npcCrew = new Set(record.crewNpcUnitIds || []);
    const npcUnits = campaignNpcRoster();
    return `<article class="gm-starship-card" data-starship-id="${escapeHtml(record.id)}" style="--ship-choice-color:${window.SAShipMap.shipColor(record)}">
      <header><img class="roster-ship-icon" src="${window.SATokenArt.shipImage(record)}" alt=""/><div><h3>${escapeHtml(record.title || "Untitled Starship")} <span class="ship-construction-cost">${Number(record.constructionCost||0).toLocaleString()} cr</span></h3><small>${escapeHtml(record.ship?.class || "Unclassified")} · ${escapeHtml(record.ship?.affiliation || "No Affiliation")}</small></div><strong>${record.controlType === "gm" ? "GM" : "PC"}</strong></header>
      <div class="gm-starship-summary"><dl><div><dt>Hull</dt><dd>${hull}</dd></div><div><dt>Shields</dt><dd>${shields}</dd></div><div><dt>EN</dt><dd>${power.en}</dd></div><div><dt>AU</dt><dd>${power.au}</dd></div><div><dt>Crew</dt><dd>${crew.size + npcCrew.size}</dd></div></dl>
      <label>Who Controls This Ship?<select data-starship-control><option value="pc" ${record.controlType === "pc" ? "selected" : ""}>PC Controlled - visible to assigned PCs</option><option value="gm" ${record.controlType === "gm" ? "selected" : ""}>GM Controlled - hidden from players</option></select></label>
      </div><div class="gm-starship-crew-groups">
        <section><h4>Assigned PCs / Crew</h4><div class="gm-starship-crew">${campaign.characters.length ? campaign.characters.map((character) => `<label class="pc-color-box" style="--character-color:${escapeHtml(/^#[0-9a-f]{6}$/i.test(character.character?.presentation?.atbColor||'')?character.character.presentation.atbColor:'#39e58f')}"><input type="checkbox" data-starship-crew="${character.id}" ${crew.has(character.id) ? "checked" : ""}/> <span>${escapeHtml(characterName(character))}</span></label>`).join("") : "<small>No campaign characters available.</small>"}</div></section>
        <section><h4>NPC Crew</h4><div class="gm-starship-crew npc-crew">${npcUnits.length ? npcUnits.map((unit) => `<label><input type="checkbox" data-starship-npc-crew="${escapeHtml(unit.id)}" ${npcCrew.has(unit.id) ? "checked" : ""}/> <span>${escapeHtml(unit.characterName)}</span></label>`).join("") : "<small>Add NPCs to Combat before assigning them to a ship.</small>"}</div></section>
      </div>
      <div class="gm-starship-actions"><button type="button" data-view-starship>View</button><button type="button" data-edit-starship>Edit Ship</button><button type="button" data-save-starship-crew>Save Assignments</button><button type="button" class="danger" data-unlink-starship>Remove</button></div>
    </article>`;
  }).join("") : "<p>No starships are linked to this campaign yet. Link one from the Starship Creator with this campaign's Room Code.</p>");
  if (dom.showcaseNpcFleet) {
    dom.showcaseNpcFleet.hidden=false;
    const host=dom.showcaseNpcFleetList,person=host.querySelector('[data-relocate-character]')?.value,destination=host.querySelector('[data-relocate-destination]')?.value;
    const people=[...campaign.characters.map(r=>({id:r.id,name:characterName(r)})),...campaignNpcRoster().map(n=>({id:n.id,name:n.characterName||n.name}))];
    host.innerHTML='<label>Character<select data-relocate-character>'+people.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('')+'</select></label><label>Location<select data-relocate-destination>'+(campaign.relocationDestinations||[]).map(d=>`<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)}</option>`).join('')+'</select></label><button type="button" data-relocate-confirm>Confirm Relocation</button>';
    if(people.some(p=>p.id===person))host.querySelector('[data-relocate-character]').value=person;
    if(campaign.relocationDestinations?.some(d=>d.id===destination))host.querySelector('[data-relocate-destination]').value=destination;

  }
}

function openCampaignStarshipEditor(starshipId = "") {
  dom.starshipViewer.hidden = true;
  dom.starshipViewerFrame.removeAttribute("src");
  const parameters = new URLSearchParams({ campaign: code, embedded: "gm" });
  if (starshipId) parameters.set("ship", starshipId);
  else parameters.set("new", "1");
  dom.starshipEditorTitle.textContent = starshipId ? "Edit Starship" : "Create New Starship";
  dom.starshipEditorFrame.src = `starship.html?${parameters.toString()}`;
  dom.starshipFleet.hidden = true;
  dom.starshipEditor.hidden = false;
  dom.starshipEditor.scrollIntoView({ block: "start" });
}

async function closeCampaignStarshipEditor() {
  dom.starshipEditor.hidden = true;
  dom.starshipEditorFrame.removeAttribute("src");
  dom.starshipFleet.hidden = false;
  await refreshCampaign().catch((error) => showMessage(dom.message, error.message, "error"));
}

function campaignCalculationDetails(result){
 const c=result?.calculation;
 return window.SARollDisplay.campaign(c);
}
function renderRollResults() {
  const requests = [...(campaign.rollRequests || [])].reverse().filter((request) => !request.closedAt);
  dom.rollResults.innerHTML = requests.length ? requests.map((request) => {
    const rows = request.targetIds.map((targetId) => {
      const record = campaign.characters.find((entry) => entry.id === targetId);
      const result = request.results?.[targetId];
      return {
        name: characterName(record),
        result,
      };
    }).sort((a, b) => (b.result?.score ?? -Infinity) - (a.result?.score ?? -Infinity));
    return `<article class="roll-request-card">
      <div class="roll-request-head"><div><strong>${escapeHtml(request.attribute)} + ${escapeHtml(request.skill)}</strong><small>${request.difficulty === null ? "No Difficulty" : `Difficulty ${request.difficulty}${request.hideDifficulty ? " (Hidden)" : ""}`}</small></div><button type="button" data-close-roll="${request.id}">Close</button></div>
      ${rows.map(({ name, result }) => `<div class="result-row"><span>${escapeHtml(name)}</span>${result ? `<strong>${result.cancelled?'—':result.score}</strong><small>${escapeHtml(result.outcome || result.mode)}</small>` : '<span class="waiting">Waiting</span><small>Pending</small>'}</div>${result&&!result.cancelled?`<details><summary>Calculation details</summary><p style="white-space:pre-line;font-size:12px">${escapeHtml(campaignCalculationDetails(result))}</p></details>`:''}${window.SAReputationUI?.comparison(result?.reputation)||''}`).join("")}
    </article>`;
  }).join("") : "<p>No active check requests.</p>";
}

function parseCommand(raw, index) {
  const fileLoad=window.SASaveFiles.decodeCommand(raw);if(fileLoad)return {id:raw,raw,fileLoad,keyword:fileLoad.label,valid:true};
  const shopKey=raw.match(/^Shop:\s*(.+)$/i)?.[1]?.trim();
  if(shopKey){const shop=campaign?.shops?.list?.find(s=>s.id===shopKey||s.name.toLowerCase()===shopKey.toLowerCase());return {id:'shop:'+shopKey,raw,shopId:shop?.id,keyword:'Activate '+(shop?.name||shopKey),valid:!!shop};}
  const parts = raw.split("/").map((part) => part.trim()).filter(Boolean);
  let rollPart = parts.shift() || "";
  if (/^(all players|all pcs|choose pc|target character)/i.test(rollPart)) rollPart = parts.shift() || "";
  let [attribute, skill] = rollPart.split("+").map((part) => part?.trim());
  const difficultyPart = parts.find((part) => /^difficulty\s+/i.test(part));
  let difficulty = difficultyPart ? Number(difficultyPart.replace(/^difficulty\s+/i, "")) : null;
  let hideDifficulty = parts.some((part) => /^hidden$/i.test(part));
  const keyword = rollPart.match(/^keyword\s*:\s*(.+)$/i)?.[1]?.trim() || "";
  const conditionalAction = keyword
    ? (campaign?.conditionalActions || []).find((entry) => entry.keyword.toLowerCase() === keyword.toLowerCase())
    : null;
  if(conditionalAction?.kind==='switch')return {id:raw,raw,keyword:conditionalAction.keyword,switchKeyword:conditionalAction.keyword,valid:true};
  if (conditionalAction) {
    attribute = conditionalAction.attribute;
    skill = conditionalAction.skill;
    difficulty = Number(conditionalAction.difficulty);
    hideDifficulty = Boolean(conditionalAction.hideDifficulty);
  }
  const validAttribute = ATTRIBUTE_DEFS.some((definition) => definition.label.toLowerCase() === String(attribute || "").toLowerCase());
  const validSkill = allSkills.some((entry) => entry.toLowerCase() === String(skill || "").toLowerCase());
  return {
    id: `${activeScriptChapter()?.id || "chapter"}:script-command-${index}:${raw}`,
    raw,
    attribute,
    skill,
    keyword,
    conditionalActionId: conditionalAction?.id || "",
    conditionalAction,
    difficulty: Number.isFinite(difficulty) ? difficulty : null,
    hideDifficulty,
    valid: Boolean(validAttribute && validSkill && (!keyword || conditionalAction)),
  };
}

function scriptSource() {
  function serialize(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    if (node.matches("[data-script-command]")) return `::${node.dataset.commandRaw || ""}::`;
    if (node.tagName === "BR") return "\n";
    const content = [...node.childNodes].map(serialize).join("");
    return ["DIV", "P"].includes(node.tagName) ? `${content}\n` : content;
  }
  return [...dom.script.childNodes]
    .map(serialize)
    .join("")
    .replaceAll("\u00a0", " ")
    .replaceAll("\u200b", "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n$/, "");
}

function inboxItemActions(note) {
 if(note.kind==='death-review'&&note.requestStatus==='pending')return `<div class="inbox-actions"><button data-death-decision="keep" data-note-id="${escapeHtml(note.id)}">Keep Character Active</button><button class="danger" data-death-decision="confirm" data-note-id="${escapeHtml(note.id)}">Confirm Character Death</button></div>`;

 const travel=campaign.starmaps?.travelRequests?.find(r=>r.id===note.id);if(travel?.status==='pending')return `<div class="inbox-actions"><button data-surface-decision="decline" data-request-id="${escapeHtml(note.id)}">Decline Travel</button><button data-surface-decision="approve" data-request-id="${escapeHtml(note.id)}">Approve Travel</button></div>`;
  if (note.kind === "angiluros-craft-request" && note.requestStatus === "pending") {
    return `<div class="inbox-actions"><button class="danger" type="button" data-angiluros-craft-decision="deny" data-note-id="${escapeHtml(note.id)}">Deny</button><button class="primary" type="button" data-angiluros-craft-decision="approve" data-note-id="${escapeHtml(note.id)}">Approve Weapon</button></div>`;
  }
  if (note.kind === "reverence-gift-request" && note.requestStatus === "pending") {
    return `<div class="inbox-actions"><button class="danger" type="button" data-reverence-gift-decision="deny" data-note-id="${escapeHtml(note.id)}">Deny</button><button class="primary" type="button" data-reverence-gift-decision="approve" data-note-id="${escapeHtml(note.id)}">Approve</button></div>`;
  }
  if (note.kind === "rest-request" && note.requestStatus === "pending") {
    return `<div class="inbox-actions"><button class="danger" type="button" data-rest-decision="deny" data-note-id="${escapeHtml(note.id)}">Deny</button><button class="primary" type="button" data-rest-decision="approve-all" data-note-id="${escapeHtml(note.id)}">Approve All PCs’ Rest Period</button><button class="primary" type="button" data-rest-decision="approve" data-note-id="${escapeHtml(note.id)}">Approve ${escapeHtml(note.characterName)}’s Rest Period</button></div>`;
  }
  if (note.kind !== "item-transaction") return "";
  const deny = note.reversible ? `<button class="danger" type="button" data-deny-item="${escapeHtml(note.transactionId)}">Deny</button>` : "";
  const cover = Number(note.deficit) > 0 ? `<button type="button" data-cover-deficit="${escapeHtml(note.characterId)}">Cover Deficit (+${Number(note.deficit).toLocaleString()} Credits)</button>` : "";
  return `<div class="inbox-actions">${deny}${cover}<button type="button" data-delete-retained-note="${escapeHtml(note.id)}" data-purchase-ack>Approve</button></div>`;
}


function updateInboxCount() {
  const requests=campaign.joinRequests||[],pendingImports=(campaign.imports||[]).filter(r=>r.status==='pending').length;
  const unread=(campaign.inbox||[]).filter(entry=>entry.direction==='to-gm'&&!entry.readAt).length+requests.length+pendingImports;
  dom.inboxCount.textContent=String(unread);dom.inboxCount.hidden=!unread;document.getElementById("gmMailButton").setAttribute("aria-label",`Private messages and notifications${unread?", "+unread+" unread":""}`);dom.pendingJoinCount.textContent=`${requests.length+pendingImports+(campaign.starmaps?.travelRequests||[]).filter(r=>r.status==='pending').length} Pending`;
}
function renderInbox() {
  const requests = campaign.joinRequests || [];
  const inbox = [...(campaign.inbox || [])].reverse();
  updateInboxCount();
  const requestMarkup = requests.map((request) => {
    const name = request.character?.identity?.characterName || "Unnamed Character";
    const player = request.character?.identity?.playerName || "Player";
    return `<article class="gm-inbox-card join-request-card" data-join-request="${request.id}">
      <div><span>JOIN REQUEST</span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(player)} | Character Password: ${escapeHtml(request.pcCode)}</small></div>
      <div class="inbox-actions"><button type="button" data-join-decision="reject">Reject</button><button class="primary" type="button" data-join-decision="approve">Approve</button></div>
    </article>`;
  }).join("");
  const messageMarkup = inbox.map(note=>window.SAInboxUI.card(note,{gm:true,label:note.kind==='message'?(note.direction==='to-gm'?'PLAYER MESSAGE':'SENT MESSAGE'):note.kind.replaceAll('-',' ').toUpperCase(),name:note.senderName?note.senderName+' → '+(note.direction==='to-gm'?'GM':note.characterName):note.characterName,unread:note.direction==='to-gm'&&!note.readAt,actions:inboxItemActions(note)+(note.persistent?`<button type="button" class="danger" data-delete-retained-note="${escapeHtml(note.id)}">Delete Notification</button>`:"")})).join('');
  const markup=requestMarkup + messageMarkup || '<p class="empty-inbox">No campaign messages or pending characters.</p>';
  if(dom.inboxList.dataset.markup!==markup){dom.inboxList.innerHTML=markup;dom.inboxList.dataset.markup=markup;}
}

function syncChoiceOptions(select, markup, fallback = "") {
  const selected=select.value;
  if(select.dataset.choiceMarkup!==markup){select.innerHTML=markup;select.dataset.choiceMarkup=markup;}
  if([...select.options].some(option=>option.value===selected))select.value=selected;
  else if([...select.options].some(option=>option.value===fallback))select.value=fallback;
}
function syncSettingDraft(input, saved) {
  const next=String(saved),previous=input.dataset.savedValue;
  if(previous===undefined||input.value===previous)input.value=next;
  input.dataset.savedValue=next;
}
function storyRecipientIds() {
  const selected=dom.scriptRecipient.value||"all",characters=campaign?.characters||[];
  return characters.filter(record=>selected==='all'||record.id===selected).map(record=>record.id);
}
function renderSettings() {
  const options = campaign.characters.map((record) => `<option value="${record.id}">${escapeHtml(characterName(record))}</option>`).join("");
  syncChoiceOptions(dom.kickCharacter,options || '<option value="">No campaign characters</option>');
  syncChoiceOptions(dom.adjustCharacter,options || '<option value="">No campaign characters</option>');
  dom.kickCharacterButton.disabled = !campaign.characters.length;
  dom.adjustCharacterButton.disabled = !campaign.characters.length;
  dom.hideCampaignRoomCode.checked = Boolean(campaign.settings?.hideRoomCode);
  dom.settingsRoomCode.textContent = settingsRoomCodeRevealed ? campaign.code : "\u2022\u2022\u2022\u2022";
  dom.revealSettingsRoomCode.classList.toggle("revealed", settingsRoomCodeRevealed);
  dom.revealSettingsRoomCode.setAttribute("aria-label", settingsRoomCodeRevealed ? "Hide Room Code" : "Show Room Code");
  dom.revealSettingsRoomCode.title = settingsRoomCodeRevealed ? "Hide Room Code" : "Show Room Code";
}

function scriptCommandList(source = scriptSource()) {
  const commands = [];
  const expression = /::([\s\S]*?)::/g;
  let match;
  while ((match = expression.exec(source))) commands.push(parseCommand(match[1], commands.length));
  return commands;
}

function npcTemplateById(templateId) {
  return [...builtinNpcTemplates, ...(campaign?.npcTemplates || [])].find((template) => template.id === templateId) || null;
}

function stagedNpc(source = null) {
  const template = source || builtinNpcTemplates[npcSequence % Math.max(1, builtinNpcTemplates.length)] || NPC_BLANK;
  npcSequence += 1;
  return window.SANpcStatistics.calculate({
    ...NPC_BLANK,
    ...structuredClone(template),
    id: `staged-npc-${Date.now()}-${npcSequence}`,
    templateId: template.id || "",
    customTemplate: Boolean((campaign?.npcTemplates || []).some((entry) => entry.id === template.id)),
    statOverrides: window.SANpcStatistics.overrides(template),
  });
}

function randomBuiltinNpc() {
  const template = builtinNpcTemplates[Math.floor(Math.random() * Math.max(1, builtinNpcTemplates.length))] || NPC_BLANK;
  return stagedNpc(template);
}

function npcTemplateOptions() {
  const builtins = builtinNpcTemplates.map((template) => `<option value="${escapeHtml(template.id)}">${escapeHtml(template.name)}</option>`).join("");
  const custom = (campaign?.npcTemplates || []).map((template) => `<option value="${escapeHtml(template.id)}">${escapeHtml(template.name)} (Saved)</option>`).join("");
  return `<optgroup label="Built-in NPCs">${builtins}</optgroup>${custom ? `<optgroup label="Campaign NPCs">${custom}</optgroup>` : ""}`;
}

function npcWeaponOptions(selectedId) {
  return WEAPONS.filter((weapon) => ["ranged", "melee"].includes(weapon.category)).map((weapon) => `<option value="${escapeHtml(weapon.id)}" ${weapon.id === selectedId ? "selected" : ""}>${escapeHtml(weapon.id === "unarmed" ? "(Unarmed)" : weapon.name)}</option>`).join("");
}

function npcEditorMarkup(npc) {
  if (!npc) return "";
  return `<article class="encounter-npc-card npc-editor-card" data-npc-editor="${escapeHtml(npc.id || npc.templateId || "draft")}">
    <div class="npc-card-head">
      <label>Name<input data-npc-field="name" value="${escapeHtml(npc.name)}" maxlength="40" /></label>
      <label>ATB Speed<input data-npc-field="speed" type="number" min="0.1" max="100" step="0.1" value="${npc.speed}" /><small data-stat-mode="speed"></small></label>
      <label>Move<input data-npc-field="moveSpeed" type="number" min="1" max="30" step="0.1" value="${npc.moveSpeed}" /><small data-stat-mode="moveSpeed"></small></label>
      <label>HP<input data-npc-field="maximumHp" type="number" min="1" max="999999" step="1" value="${npc.maximumHp}" /><small data-stat-mode="maximumHp"></small></label>
      <button type="button" class="npc-icon-button" data-npc-icon aria-label="Choose NPC icon">${window.SATokenArt.figure(npc.iconRace || "human", npc.iconVariant)}<span>Icon</span></button>
      <label>Color<input data-npc-field="color" type="color" value="${escapeHtml(npc.color)}" /></label>
      <label class="npc-ally-field"><input data-npc-field="allyNpc" type="checkbox" ${npc.allyNpc ? "checked" : ""} /> Ally</label>
    </div>
    <div class="npc-card-stats">
      <label>Physical Attribute <span>2-20</span><input data-npc-field="physicalAttribute" type="number" min="2" max="20" step="1" value="${npc.physicalAttribute}" /></label>
      <label>Physical Skill <span>0-4</span><input data-npc-field="physicalSkill" type="number" min="0" max="4" step="0.1" value="${npc.physicalSkill}" /></label>
      <label>Mental Attribute <span>2-20</span><input data-npc-field="mentalAttribute" type="number" min="2" max="20" step="1" value="${npc.mentalAttribute}" /></label>
      <label>Mental Skill <span>0-4</span><input data-npc-field="mentalSkill" type="number" min="0" max="4" step="0.1" value="${npc.mentalSkill}" /></label>
      <label class="npc-weapon-field">Held Weapon<select data-npc-field="heldWeaponId">${npcWeaponOptions(npc.heldWeaponId)}</select></label>
    </div>
    <div class="npc-calculation-hint"><small>Speed, Move and HP calculate from Physical / Mental stats. Manual changes stay until you recalculate.</small><button type="button" data-npc-recalculate>Recalculate</button></div>
  </article>`;
}

function syncNpcCalculatedFields(host,npc,active=null){
  if(!npc)return;
  for(const field of window.SANpcStatistics.fields){
    const input=host.querySelector('[data-npc-field="'+field+'"]');
    if(input&&input!==active)input.value=npc[field];
    const hint=host.querySelector('[data-stat-mode="'+field+'"]');
    if(hint)hint.textContent=npc.statOverrides?.[field]?'Manual':'Calculated';
  }
}

function chooseNpcIcon(npc,changed){
  return window.SANpcIconPicker.open(npc,choice=>{npc.iconRace=choice.iconRace;npc.iconVariant=choice.iconVariant;changed();});
}

function bindNpcEditor(host,getNpc){
  host.addEventListener('click',event=>{
    const npc=getNpc();if(!npc)return;
    if(event.target.closest('[data-npc-recalculate]')){window.SANpcStatistics.calculate(npc,true);syncNpcCalculatedFields(host,npc);}
    if(event.target.closest('[data-npc-icon]'))chooseNpcIcon(npc,()=>{const b=host.querySelector('[data-npc-icon]');b.innerHTML=window.SATokenArt.figure(npc.iconRace,npc.iconVariant)+'<span>Icon</span>';});
  });
}

function updateNpcField(npc, field, value) {
  if (!npc || !field) return;
  if (field === "allyNpc") {
    npc.allyNpc = Boolean(value);
    return;
  }
  const ranges = {
    speed: [0.1, 100], moveSpeed: [1, 30], maximumHp: [1, 999999],
    physicalAttribute: [2, 20], mentalAttribute: [2, 20], physicalSkill: [0, 4], mentalSkill: [0, 4],
  };
  if (ranges[field]) {
    const [minimum, maximum] = ranges[field];
    npc[field] = Math.max(minimum, Math.min(maximum, Number(value) || minimum));
    window.SANpcStatistics.edit(npc, field);
  } else {
    npc[field] = value;
  }
}

function npcTemplatePayload(npc) {
  return {
    id: npc.customTemplate && npc.templateId ? npc.templateId : `npc-template-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: String(npc.name || "Custom NPC").trim() || "Custom NPC",
    speed: Number(npc.speed) || 5,
    moveSpeed: Number(npc.moveSpeed) || 3,
    maximumHp: Number(npc.maximumHp) || 30,
    physicalAttribute: Number(npc.physicalAttribute) || 6,
    strengthDiceOverride: npc.strengthDiceOverride || null,
    mentalAttribute: Number(npc.mentalAttribute) || 6,
    physicalSkill: Number(npc.physicalSkill) || 0,
    mentalSkill: Number(npc.mentalSkill) || 0,
    heldWeaponId: npc.heldWeaponId || "unarmed",
    color: npc.color || "#39e58f",
    allyNpc: Boolean(npc.allyNpc),
    iconRace: npc.iconRace || "", iconVariant: npc.iconVariant || 0,
    statOverrides: window.SANpcStatistics.overrides(npc),
  };
}

async function saveNpcTemplate(npc) {
  const next = npcTemplatePayload(npc);
  const templates = [...(campaign?.npcTemplates || [])];
  const existing = templates.findIndex((template) => template.id === next.id);
  if (existing >= 0) templates[existing] = next;
  else templates.push(next);
  const payload = await api("/api/campaign/npc-templates", { code, token, templates });
  receiveCampaign(payload.campaign);
  showMessage(dom.message, `${next.name} saved to this campaign's NPC templates.`, "success");
  return next;
}

async function deleteNpcTemplate(templateId) {
  const template = (campaign?.npcTemplates || []).find((entry) => entry.id === templateId);
  if (!template) return;
  if (!await confirmGm({ title: "Delete Premade NPC?", message: `Delete "${template.name}"? Deployed copies already in Combat will not change.`, acceptLabel: "Delete NPC", danger: true })) return;
  const templates = (campaign?.npcTemplates || []).filter((entry) => entry.id !== templateId);
  const payload = await api("/api/campaign/npc-templates", { code, token, templates });
  receiveCampaign(payload.campaign);
  premadeNpcDraft = stagedNpc(NPC_BLANK);
  renderPremadeNpcConsole();
  showMessage(dom.message, `${template.name} was deleted from Premade NPCs.`, "success");
}

function renderPremadeNpcConsole() {
  const templates = campaign?.npcTemplates || [];
  if (!premadeNpcDraft) premadeNpcDraft = templates.length ? stagedNpc(templates[0]) : stagedNpc(NPC_BLANK);
  window.SALiveDOM.render(dom.premadeNpcSelect,`<option value="">New Premade NPC</option>${templates.map((template) => `<option value="${escapeHtml(template.id)}">${escapeHtml(template.name)}</option>`).join("")}`);
  dom.premadeNpcSelect.value = premadeNpcDraft.customTemplate ? premadeNpcDraft.templateId : "";
  window.SALiveDOM.render(dom.premadeNpcEditor,npcEditorMarkup(premadeNpcDraft));
  syncNpcCalculatedFields(dom.premadeNpcEditor,premadeNpcDraft,document.activeElement);
  dom.deletePremadeNpc.disabled = !premadeNpcDraft.customTemplate;
  dom.savePremadeNpc.textContent = premadeNpcDraft.customTemplate ? "Update Premade NPC" : "Save Premade NPC";
}

function ensureEncounterDefaults() {
  if (!encounterNpcDraft) encounterNpcDraft = randomBuiltinNpc();
}

function campaignNpcRoster() {
  return [...new Map([...(campaign?.npcRoster || []), ...(encounterState?.units || []).filter(unit => unit.team === "npc")].map(unit => [unit.id, unit])).values()];
}
function stageCrewNpc(unit, shipId) {
  const existing = stagedNpcs.find(npc => npc.rosterId === unit.id);
  if (existing) { existing.locationStarshipId = shipId; return; }
  const held = unit.weapons?.find(weapon => weapon.inventoryId === unit.heldWeaponId);
  stagedNpcs.push({ ...stagedNpc(unit), rosterId: unit.id, name: unit.characterName, heldWeaponId: held?.weaponId || "unarmed", locationStarshipId: shipId });
}

function selectEncounterShip(shipId) {
  if (!shipId || selectedEncounterStarships.has(shipId)) return true;
  if (selectedEncounterStarships.size >= 6) { showMessage(dom.message, "Combat supports up to six starships.", "error"); return false; }
  selectedEncounterStarships.add(shipId);
  return true;
}

function crewSelectedForShip(kind, id, shipId) {
  return kind === 'npc'
    ? stagedNpcs.some(npc => npc.rosterId === id && npc.locationStarshipId === shipId)
    : selectedEncounterCharacters.has(id) && encounterLocations.get(id) === shipId;
}

function renderEncounterBuilder() {
  if (!campaign) return;
  document.querySelector("#atbSetup").dataset.combatMode = encounterMode;
  let rosterMarkup = "";
  ensureEncounterDefaults();
  renderArenaEditor();
  const approved = campaign.characters.filter((record) => record.approved !== false);
  const characterMarkup = (record, deployment = "", nested = false) => {
    const color = record.character?.presentation?.atbColor || "#39e58f";
    if (!encounterLocations.has(record.id)) encounterLocations.set(record.id, deployment);
    return `<label class="encounter-character-option" style="--character-color:${escapeHtml(color)}">
      <input type="checkbox" data-encounter-character="${record.id}" ${nested ? `data-crew-ship="${escapeHtml(deployment)}"` : ""} ${(nested ? crewSelectedForShip("pc",record.id,deployment) : selectedEncounterCharacters.has(record.id)) ? "checked" : ""} />
      <span><strong>${escapeHtml(characterName(record))}</strong><small>${escapeHtml(playerName(record))}</small></span>
      <span class="encounter-stat">SPD ${Number(characterSpeed(record)).toFixed(1).replace(/\.0$/, "")}</span>
      <span class="encounter-stat">CMD ${Math.round(commandWindow(record))}</span>
      ${encounterMode==='surface'?surfaceStartButton(record.id,characterName(record),selectedEncounterCharacters.has(record.id)):''}
      ${encounterMode === "starship" && !nested ? `<select class="encounter-deployment" data-encounter-location="${record.id}" aria-label="Starting ship for ${escapeHtml(characterName(record))}">${encounterDeploymentOptions(deployment)}</select>` : ""}
    </label>`;
  };
  const rosterTitle = document.querySelector("#encounterRosterTitle");
  const rosterHint = document.querySelector("#encounterRosterHint");
  if (encounterMode === "starship") {
    if (rosterTitle) rosterTitle.textContent = "Starships and Crew";
    if (rosterHint) rosterHint.textContent = "Selecting a ship places its assigned crew aboard it. Each character starts on one ship; selecting them elsewhere moves their starting location.";
    const assigned = new Set();
    const shipGroups = (campaign.starships || []).map((ship) => {
      const crew = approved.filter((record) => ship.crewCharacterIds?.includes(record.id));
      const npcs = campaignNpcRoster().filter(unit => ship.crewNpcUnitIds?.includes(unit.id));
      const extraNpcs=stagedNpcs.filter(unit=>unit.locationStarshipId===ship.id&&!npcs.some(n=>n.id===unit.rosterId));
      crew.forEach((record) => assigned.add(record.id));
      const checked = selectedEncounterStarships.has(ship.id);
      return `<section class="encounter-ship-option ${checked ? "selected" : ""}" style="--ship-choice-color:${window.SAShipMap.shipColor(ship)}">
        <label class="encounter-ship-heading"><input type="checkbox" data-encounter-starship="${escapeHtml(ship.id)}" ${checked ? "checked" : ""}><span><strong>${escapeHtml(ship.title || ship.ship?.title || "Unnamed Starship")}</strong><small>${ship.controlType === "gm" ? "GM CONTROLLED" : "PC CONTROLLED"} · ${ship.hullCount??ship.ship?.gridCells?.length??0} HULL</small>${SHOWCASE_MODE ? `<small class="encounter-ship-focus">${escapeHtml(ship.ship?.class||'')}</small>` : ''}</span><button type="button" data-duplicate-starship="${escapeHtml(ship.id)}">Duplicate starship</button><b>${crew.length + npcs.length + extraNpcs.length} CREW</b></label>
        <label>Controlled by <select data-prepare-control="${escapeHtml(ship.id)}"><option value="pc" ${ship.controlType!=="gm"?"selected":""}>PCs</option><option value="gm" ${ship.controlType==="gm"?"selected":""}>GM</option></select></label><label class="encounter-glow">Ship glow <input type="color" data-encounter-glow="${escapeHtml(ship.id)}" value="${window.SAShipMap.shipColor(ship)}"></label><div class="encounter-ship-crew">${crew.map(record => characterMarkup(record, ship.id, true)).join("")}${npcs.map(unit => `<label class="encounter-character-option"><input type="checkbox" data-encounter-npc="${escapeHtml(unit.id)}" data-crew-ship="${escapeHtml(ship.id)}" ${crewSelectedForShip("npc",unit.id,ship.id) ? "checked" : ""}><span>${escapeHtml(unit.characterName)} (NPC)</span></label>`).join("")}${extraNpcs.map(unit=>`<span class="encounter-character-option">${escapeHtml(unit.characterName||unit.name)} (NPC · staged)</span>`).join("")}${!crew.length && !npcs.length && !extraNpcs.length ? '<p>No assigned crew.</p>' : ""}</div>
      </section>`;
    }).join("");
    const unassigned = approved.filter((record) => !assigned.has(record.id));
    rosterMarkup = `${shipGroups || '<p>No confirmed campaign starships are available.</p>'}${unassigned.length ? `<section class="encounter-unassigned"><h4>Unassigned Characters</h4>${unassigned.map((record) => characterMarkup(record, encounterLocations.get(record.id) || "")).join("")}</section>` : ""}`;
  } else {
    if (rosterTitle) rosterTitle.textContent = "Campaign Characters";
    if (rosterHint) rosterHint.textContent = "Selected characters enter before their phones connect.";
    rosterMarkup = approved.length ? approved.map((record) => characterMarkup(record, "")).join("") : '<p>No approved campaign characters are available yet.</p>';
  }
  document.querySelectorAll("[data-encounter-mode]").forEach((button) => {
    const active = button.dataset.encounterMode === encounterMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  if (encounterMode === "starship") {
    const ships = (campaign.starships || []).filter(ship => selectedEncounterStarships.has(ship.id));
    encounterPositions = window.SAShipDistances.positions(ships, [...encounterPositionDraft,...(encounterState?.shipPositions || [])]);
    encounterDistances = window.SAShipDistances.fromPositions(ships, encounterPositions);
  }
  window.SALiveDOM.render(dom.encounterCharacterList, rosterMarkup);
  const spaceEditor = document.querySelector('[data-encounter-space-map]');
  if (spaceEditor) {
    spaceEditor.hidden = encounterMode !== 'starship';
    const ships = (campaign.starships || []).filter(ship => selectedEncounterStarships.has(ship.id));
    if (!spaceEditor.hidden) window.SASpaceMap.bindEditor(spaceEditor,
      [...ships,...encounterObjects.map(o=>({id:o.id,title:o.name,spaceObject:o,ship:{gridCells:[],sicInventory:[],placements:[]}}))],
      [...encounterPositions,...encounterObjects], points => {
        encounterPositions = points.filter(p=>ships.some(s=>s.id===p.id));
        encounterObjects = window.SASpaceObjects.withPositions(encounterObjects,points);
        encounterDistances = window.SAShipDistances.fromPositions(ships, encounterPositions);
        saveEncounterMapDraft();
      });
    window.SASpaceObjectEditor.bind(spaceEditor,()=>encounterObjects,next=>{
      encounterObjects=next;saveEncounterMapDraft();renderEncounterBuilder();
    },{getPositions:()=>encounterPositions});
  }
  window.SALiveDOM.render(dom.encounterNpcTemplate, npcTemplateOptions());
  dom.encounterNpcTemplate.value = encounterNpcDraft?.templateId || "";
  window.SALiveDOM.render(dom.encounterNpcEditor, npcEditorMarkup(encounterNpcDraft));
  syncNpcCalculatedFields(dom.encounterNpcEditor,encounterNpcDraft,document.activeElement);
  window.SALiveDOM.render(dom.encounterNpcList, stagedNpcs.length ? stagedNpcs.map((npc) => `<article class="staged-npc-summary" data-staged-npc="${npc.id}" style="--npc-color:${escapeHtml(npc.color)}">
    <div><strong>${npc.allyNpc ? '<img class="npc-ally-badge" src="SMILE.png?v=20260817" title="Ally NPC" alt="Ally NPC" />' : ""}${escapeHtml(npc.name)}</strong><small>Speed ${Number(npc.speed).toFixed(1).replace(/\.0$/, "")} | HP ${npc.maximumHp} | Phys ${npc.physicalAttribute}a/+${npc.physicalSkill} | Men ${npc.mentalAttribute}a/+${npc.mentalSkill} | Move ${npc.moveSpeed}</small></div>
    <span>${escapeHtml(weaponById(npc.heldWeaponId)?.name || "Unarmed")}</span>
    ${encounterMode === "starship" ? `<select class="encounter-deployment" data-staged-location="${npc.id}" aria-label="Starting ship for ${escapeHtml(npc.name)}">${encounterDeploymentOptions(npc.locationStarshipId || "")}</select>` : ""}
    ${encounterMode==='surface'?surfaceStartButton(npc.id,npc.name,true):''}
    <button type="button" class="npc-icon-button" data-staged-icon="${npc.id}" aria-label="Change icon for ${escapeHtml(npc.name)}">${window.SATokenArt.figure(npc.iconRace||"human",npc.iconVariant)}<span>Icon</span></button>
    <button type="button" class="danger" data-remove-staged-npc="${npc.id}" aria-label="Remove ${escapeHtml(npc.name)}">Remove</button>
  </article>`).join("") : '<p class="empty-npc-stage">No NPCs have been added to this Combat yet.</p>');
  dom.addEncounterShip.hidden=!(encounterState?.hasEngagedClock&&!encounterState.encounterEndedAt&&encounterMode==='starship');
  dom.addEncounterShip.disabled=encounterPreparing||(encounterState?.starships?.length||0)>=6||[...selectedEncounterStarships].filter(id=>!encounterState?.starships?.some(s=>s.id===id)).length!==1;
  dom.beginEncounter.disabled = encounterPreparing || (!selectedEncounterCharacters.size && !stagedNpcs.length) || (encounterMode === "starship" && !selectedEncounterStarships.size);
}

function encounterDeploymentOptions(selected = "") {
  const ships = campaign?.starships || [];
  return `<option value="">Choose Ship</option>${ships.map((record) => `<option value="${escapeHtml(record.id)}" ${record.id === selected ? "selected" : ""}>${escapeHtml(record.title || record.ship?.title || "Starship")}</option>`).join("")}`;
}

function renderEncounterStatus() {
  const units = encounterState?.units || [];
  const hasEncounter = units.length > 0 && !encounterState?.encounterEndedAt && !forceEncounterBuilder;
  dom.encounterStatus.textContent = hasEncounter ? `${units.length} Participant${units.length === 1 ? "" : "s"} Saved` : "No Active Encounter";
  dom.existingEncounterActions.hidden = !hasEncounter;
  dom.existingEncounterSummary.textContent = hasEncounter
    ? `${units.map((unit) => unit.characterName).join(", ")} ${encounterState.running ? "are currently on the clock." : "are preserved in a paused encounter."}`
    : "";
  dom.encounterBuilder.hidden = hasEncounter;
  renderEncounterBuilder();
  updateExitEncounterVisibility();
}

function updateExitEncounterVisibility() {
  const liveFrameOpen = dom.atbLive && !dom.atbLive.hidden;
  const active = Boolean(campaign?.combatActive && !encounterState?.encounterEndedAt);
  window.SAInterfaceNotices?.setCombatActive(active);
  const preparing = !document.querySelector('#atbTab')?.hidden && dom.atbSetup && !dom.atbSetup.hidden;
  dom.exitEncounter.textContent = active ? 'End Combat' : 'Prepare Combat';
  dom.exitEncounter.hidden = !campaign || (active ? liveFrameOpen : preparing);
}

function deploymentOptions(selected = "") {
  return `<option value="">Exterior / Surface</option>${(campaign?.starships || []).map((record) => `<option value="${escapeHtml(record.id)}" ${record.id === selected ? "selected" : ""}>${escapeHtml(record.title || record.ship?.title || "Starship")}</option>`).join("")}`;
}

function defaultDeployment(record) {
  return (campaign?.starships || []).find((ship) => ship.controlType === "pc" && ship.crewCharacterIds?.includes(record.id))?.id || "";
}

function combatLocation(starshipId) {
  const record = (campaign?.starships || []).find((entry) => entry.id === starshipId);
  const square = Number(record?.ship?.gridCells?.[0]);
  return starshipId && Number.isInteger(square)
    ? { environment: "starship", starshipId, square, mesh: 4, sicId: "", stationed: false }
    : { environment: "exterior", starshipId: "", square: null, mesh: 4, sicId: "", stationed: false };
}

function selectGmTab(tabName = "script") {
  if(tabName==="inbox")tabName="shop";
  const requestedPanel = document.querySelector(`[data-tab-panel="${tabName}"]`);
  const activeTab = requestedPanel ? tabName : "script";
  try {
    if(code)sessionStorage.setItem(`sa-gm-tab-${code}`,activeTab);
    if(SHOWCASE_MODE&&code)sessionStorage.setItem(`sa-explore-tab-${code}-gm`,activeTab);
  } catch { /* Remembering a tab is optional; navigation must still work. */ }
  const selected = document.querySelector(`.gm-tabs [data-tab="${activeTab}"]`);
  document.querySelectorAll(".gm-tabs [data-tab]").forEach((entry) => entry.classList.toggle("active", entry === selected));
  document.querySelectorAll("[data-tab-panel]").forEach((panel) => {
    const active = panel.dataset.tabPanel === activeTab;
    panel.hidden = !active;
    panel.classList.toggle("active", active);
  });
  document.querySelector("#gmSettingsToggle")?.classList.toggle("active", activeTab === "settings");
  renderCampaign();
  if (activeTab === "campaign") window.SACampaignMapUI?.showPlayerView();
  if (activeTab === "atb") {showEncounterSetup();void refreshCombatSaveStatus();}
  if (activeTab === "starships") void refreshEncounterState().catch(error => showMessage(dom.message, error.message, "error"));
  updateExitEncounterVisibility();
}

let encounterRefreshSerial=0;
async function refreshEncounterState() {
  if (!code) return null;
  const serial=++encounterRefreshSerial;
  const nextEncounter = await api(`/api/state?room=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`, null, "GET");
  if(serial!==encounterRefreshSerial)return encounterState;
  encounterState=nextEncounter;
  if(encounterState.encounterEndedAt)sessionStorage.removeItem(`sa-live-combat-${code}`);
  if(campaign)campaign.combatActive=Boolean(encounterState.hasEngagedClock&&!encounterState.encounterEndedAt);
  if((campaign?.combatActive||encounterState?.units?.length)&&!encounterState?.encounterEndedAt&&!forceEncounterBuilder&&!encounterSetupRequested&&!document.querySelector('#atbTab')?.hidden)showEncounterLive();
  renderEncounterStatus();
  renderStarships();
  return encounterState;
}

async function syncCampaignCharactersToEncounter() {
  await refreshCampaign();
  await refreshEncounterState();
  const updates = (encounterState?.units || []).flatMap((unit) => {
    if (!unit.characterId) return [];
    const record = campaign.characters.find((entry) => entry.id === unit.characterId);
    if (!record) return [];
    return [{
      characterId: record.id,
      playerName: playerName(record),
      characterName: characterName(record),
      speed: characterSpeed(record),
      commandWindow: commandWindow(record),
      color: record.character?.presentation?.atbColor || "#39e58f",
      ...encounterRuleFields(record),
    }];
  });
  if (updates.length) encounterState = await encounterAction("syncCampaignUnits", { units: updates });
  return updates.length;
}

function showEncounterLive() {
  if(code)sessionStorage.setItem(`sa-live-combat-${code}`,"1");
  forceEncounterBuilder = false;
  encounterSetupRequested = false;
  dom.atbSetup.hidden = true;
  dom.returnToEncounterSetup.hidden = false;
  dom.atbLive.hidden = false;
  window.SACombatRecoveryLayout?.mount(dom.atbFrame.contentDocument?.querySelector(".paired-combat-recovery"));
  const expected = `index.html?embedded=gm&campaign=${encodeURIComponent(code)}`;
  if (!dom.atbFrame.getAttribute("src")) dom.atbFrame.src = expected;
  updateExitEncounterVisibility();
}

function showEncounterSetup({ forceBuilder = false, explicit = false } = {}) {
  encounterSetupRequested = explicit;
  if (!explicit && !forceBuilder && !forceEncounterBuilder && (campaign?.combatActive || encounterState?.units?.length || sessionStorage.getItem(`sa-live-combat-${code}`)) && !encounterState?.encounterEndedAt) {
    showEncounterLive();
    refreshEncounterState().catch((error) => showMessage(dom.message, error.message, "error"));
    return;
  }
  globalThis.SACombatRecoveryLayout?.restore();
  dom.atbLive.hidden = true;
  dom.returnToEncounterSetup.hidden = true;
  dom.atbSetup.hidden = false;
  if (forceBuilder) {
    forceEncounterBuilder = true;
    dom.existingEncounterActions.hidden = true;
    dom.encounterBuilder.hidden = false;
    renderEncounterBuilder();
  } else {
    refreshEncounterState().catch((error) => showMessage(dom.message, error.message, "error"));
  }
  updateExitEncounterVisibility();
}

async function resumeEncounterWithFreshCharacters() {
  try {
    await refreshCampaign();
    await refreshEncounterState();
    if(!encounterState?.units?.length||encounterState.encounterEndedAt)throw new Error("No resumable encounter exists. Use recovery or explicitly prepare a new encounter.");
    const updates = (encounterState?.units || []).flatMap((unit) => {
      if (!unit.characterId) return [];
      const record = campaign.characters.find((entry) => entry.id === unit.characterId);
      if (!record) return [];
      return [{
        characterId: record.id,
        playerName: playerName(record),
        characterName: characterName(record),
        speed: characterSpeed(record),
        commandWindow: commandWindow(record),
        color: record.character?.presentation?.atbColor || "#39e58f",
        ...encounterRuleFields(record),
      }];
    });
    if (updates.length) encounterState = await encounterAction("syncCampaignUnits", { units: updates });
    showEncounterLive();
    showMessage(dom.message, updates.length ? "Encounter resumed with current campaign character statistics." : "Encounter resumed.", "success");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
}

async function exitCampaignEncounter() {
  if (!campaign?.combatActive || encounterState?.encounterEndedAt) {
    selectGmTab('atb'); showEncounterSetup({forceBuilder:true}); return;
  }
  if (!await confirmGm({ title: "End Combat?", message: "End this encounter for every player and return to Prepare Combat?", acceptLabel: "End Combat", danger: true })) return;
  try {
    encounterState = await encounterAction("exitEncounter");
    dom.atbFrame.removeAttribute("src");
    stagedNpcs = [];
    encounterNpcDraft = randomBuiltinNpc();
    renderEncounterStatus();
    selectGmTab("atb");showEncounterSetup({forceBuilder:true});
    showMessage(dom.message, "Combat ended for the entire campaign. Character and campaign data remain saved.", "success");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
}

async function beginEncounter({addShip=false}={}) {
  if (encounterPreparing) return;
  const activeShipIds=new Set((encounterState?.starships||[]).map(s=>s.id));
  const incomingIds=new Set([...selectedEncounterStarships].filter(id=>!activeShipIds.has(id)));
  if(addShip&&(!encounterState?.hasEngagedClock||encounterState.encounterEndedAt||encounterMode!=='starship'||incomingIds.size!==1)){showMessage(dom.message,'Select exactly one new ship in the starship setup, place its arrival hex, then add it to active combat. Existing ships are unchanged.','error');return;}
  const preparedDistances = structuredClone(encounterDistances);
  const selected = campaign.characters.filter((record) => selectedEncounterCharacters.has(record.id) && record.approved !== false);
  if (!selected.length && !stagedNpcs.length) {
    showMessage(dom.message, "Select at least one character or add an NPC.", "error");
    return;
  }
  if (encounterMode === "starship" && !selectedEncounterStarships.size) {
    showMessage(dom.message, "Select at least one starship.", "error");
    return;
  }
  const participatingNpcs=(addShip?stagedNpcs.filter(n=>incomingIds.has(n.locationStarshipId)):stagedNpcs);
  const filteredParticipatingNpcs=encounterMode==='starship'?participatingNpcs.filter(npc=>selectedEncounterStarships.has(npc.locationStarshipId)):participatingNpcs;
  const noNpcShips=encounterMode!=='starship'||!(campaign.starships||[]).some(s=>selectedEncounterStarships.has(s.id)&&s.controlType==='gm');
  if(!addShip&&!filteredParticipatingNpcs.length&&noNpcShips&&!await confirmGm({title:'Begin Exploration?',message:'No NPC starships or NPCs are selected. Begin an exploration encounter? ATBs and ship time will run normally; players can travel, collect minerals and use equipment.',acceptLabel:'Begin Exploration'}))return;
  encounterPreparing = true;
  dom.beginEncounter.disabled = true;
  dom.beginEncounter.textContent = "Preparing Combat...";
  dom.addEncounterShip.disabled=true;
  try {
    let combatStarships = encounterMode === "starship" ? (campaign.starships || []).filter((ship) => selectedEncounterStarships.has(ship.id)&&(!addShip||incomingIds.has(ship.id))) : [];
    const units = [];
    if(combatStarships.some(s=>s.lazyLayout)){dom.beginEncounter.textContent='Loading selected ship layouts...';const detail=await api('/api/campaign/starship/details',{code,token,ids:combatStarships.map(s=>s.id)});combatStarships=detail.starships;for(const full of combatStarships){const index=campaign.starships.findIndex(s=>s.id===full.id);campaign.starships[index]=full;}}
    for (const record of selected) {
      if(addShip&&!incomingIds.has(encounterLocations.get(record.id)||defaultDeployment(record)))continue;
      if(encounterMode==='starship'&&!selectedEncounterStarships.has(encounterLocations.get(record.id)||defaultDeployment(record)))continue;
      units.push({
        playerName: playerName(record),
        characterName: characterName(record),
        speed: characterSpeed(record),
        commandWindow: commandWindow(record),
        color: record.character?.presentation?.atbColor || "#39e58f",
        controlledBy: "player",
        team: "pc",
        actorType: "character",
        characterId: record.id,
        location: combatLocation(encounterMode === "starship" ? encounterLocations.get(record.id) || defaultDeployment(record) : ""),
        ...encounterRuleFields(record),
      });
    }
    for (const npc of filteredParticipatingNpcs) {
      const weapon = weaponById(npc.heldWeaponId) || weaponById("unarmed");
      units.push({
        preparationUnitId: npc.id,
        playerName: "GM",
        characterName: npc.name || "NPC",
        speed: npc.speed || 5,
        commandWindow: null,
        color: npc.color || "#39e58f",
        controlledBy: "gm",
        team: "npc",
        actorType: "character",
        npcRosterId: npc.rosterId,
        iconRace: npc.iconRace, iconVariant: npc.iconVariant, statOverrides: npc.statOverrides,
        moveSpeed: npc.moveSpeed,
        maximumHp: npc.maximumHp,
        currentHp: npc.maximumHp,
        physicalAttribute: npc.physicalAttribute,
        mentalAttribute: npc.mentalAttribute,
        physicalSkill: npc.physicalSkill,
        mentalSkill: npc.mentalSkill,
        weaponMechanics: npc.mentalSkill,
        weapons: weapon ? [{ inventoryId: `npc-${npc.id}-weapon`, weaponId: weapon.id }] : [],
        heldWeaponId: weapon ? `npc-${npc.id}-weapon` : "",
        allyNpc: Boolean(npc.allyNpc),
        location: combatLocation(encounterMode === "starship" ? npc.locationStarshipId || "" : ""),
      });
    }
    for(const unit of units){const saved=arenaStartingLocations.get(unit.characterId||unit.preparationUnitId);if(saved&&encounterMode==='starship'&&combatStarships.some(s=>s.id===saved.starshipId))unit.location=structuredClone(saved);}
    if(!units.length)throw new Error('Assign at least one combatant to a selected starship. Unassigned characters remain in preparation.');
    if(encounterMode==='surface')window.SACombatArena.deploy(encounterArena,units);
    if(encounterMode==='starship'){
      const deployment=window.SACrewDeployment.open(combatStarships,units,encounterState?.units||[],campaign.npcRoster||[]);
      if(addShip)document.querySelector('.crew-deployment [data-continue]').textContent='Confirm Positions / Add Ship';
      if(!await deployment)return;
    }
    const setup = { arena:encounterMode==='surface'?structuredClone(encounterArena):null,fog:structuredClone(encounterFog),spaceObjects:encounterMode==='starship'?structuredClone(encounterObjects):[],mode: encounterMode, starships: combatStarships, units, shipPositions: combatStarships.length ? structuredClone(encounterPositions.filter(p=>combatStarships.some(s=>s.id===p.id))) : [], shipDistances: combatStarships.length ? preparedDistances : [] };
    const storageKey = `sa-encounter-${addShip?"reinforcement":"preparation"}-${code}`;
    const fingerprint = JSON.stringify(setup);
    let pending;
    try { pending = JSON.parse(sessionStorage.getItem(storageKey) || "null"); } catch { /* Start a new request if old browser data is invalid. */ }
    if (pending?.fingerprint !== fingerprint) pending = { preparationId: crypto.randomUUID(), fingerprint };
    sessionStorage.setItem(storageKey, JSON.stringify(pending));
    let confirmCampaignName;
    if(!addShip&&encounterState?.hasEngagedClock&&!encounterState.encounterEndedAt){confirmCampaignName=await promptGm({title:'Replace Active Encounter?',message:`A recovery checkpoint will be saved. Type ${campaign.name} to replace the current encounter.`,inputLabel:'Campaign name',requiredValue:campaign.name,acceptLabel:'Replace Encounter',danger:true});if(confirmCampaignName!==campaign.name)return;}
    encounterState = await encounterAction(addShip?"addEncounterShip":"prepareEncounter", { ...setup, preparationId: pending.preparationId,expectedEncounterId:encounterState?.encounterId,confirmCampaignName });
    sessionStorage.removeItem(storageKey);
    sessionStorage.removeItem(`sa-encounter-map-draft-${code}`);
    encounterMapDraftSaved = false;
    encounterPositionDraft = [];
    encounterPositions = structuredClone(encounterState.shipPositions || []);
    encounterObjects = structuredClone(encounterState.spaceObjects || []);
    encounterObjectBaseline = structuredClone(encounterObjects);
    if(!addShip||!dom.atbFrame.getAttribute("src"))dom.atbFrame.src = `index.html?embedded=gm&campaign=${encodeURIComponent(code)}&encounter=${Date.now()}`;
    showEncounterLive();
    dom.atbFrame.scrollIntoView({ block: "start", behavior: "instant" });
    void refreshCombatSaveStatus();
    showMessage(dom.message, addShip?"Ship and deployed crew added. The existing encounter continues unchanged.":"Encounter prepared and paused. Engage the clock when the table is ready.", "success");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  } finally {
    encounterPreparing = false;
    dom.beginEncounter.disabled = false;
    dom.beginEncounter.textContent = "Begin Combat";
    dom.addEncounterShip.disabled=(encounterState?.starships?.length||0)>=6||[...selectedEncounterStarships].filter(id=>!encounterState?.starships?.some(s=>s.id===id)).length!==1;
  }
}

function renderScriptEditor(source = scriptSource()) {
  const commands = scriptCommandList(source);
  const expression = /::([\s\S]*?)::/g;
  const pieces = [];
  let cursor = 0;
  let index = 0;
  let match;
  while ((match = expression.exec(source))) {
    pieces.push(escapeHtml(source.slice(cursor, match.index)));
    const command = commands[index];
    const label = command?.valid
      ? command.keyword || `${command.skill || command.attribute} Check`
      : `INVALID ROLL PROMPT / ${match[1].trim()}`;
    pieces.push(`<span class="script-command-token" contenteditable="false" data-script-command data-command-raw="${escapeHtml(match[1])}"><button type="button" class="script-command-chip ${command?.switchKeyword&&campaign.moduleSwitches?.[command.switchKeyword.toLowerCase()]?.active?"module-switch-on":""} ${command?.valid ? "" : "invalid"} ${executedCommands.has(command?.id) ? "executed" : ""}" data-send-command="${index}" ${command?.valid ? "" : "disabled"}>${escapeHtml(label)}${command?.switchKeyword?(campaign.moduleSwitches?.[command.switchKeyword.toLowerCase()]?.active?" · ON":" · OFF"):""}</button></span>&#8203;`);
    cursor = expression.lastIndex;
    index += 1;
  }
  pieces.push(escapeHtml(source.slice(cursor)));
  dom.script.innerHTML = pieces.join("").replaceAll("\n", "<br>");
  lastScriptRange = null;
}

function placeScriptCaretAtEnd() {
  dom.script.focus();
  let target = dom.script.lastChild;
  if (!target || target.nodeType !== Node.TEXT_NODE) {
    target = document.createTextNode("\u200b");
    dom.script.append(target);
  }
  const range = document.createRange();
  range.setStart(target, target.nodeValue.length);
  range.collapse(true);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  lastScriptRange = range.cloneRange();
}
function rememberScriptSelection() {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  if (dom.script.contains(range.commonAncestorContainer)) lastScriptRange = range.cloneRange();
}

let librarySubmission=null,libraryBusy=false,libraryOptions='';
function renderLibraryDelivery(){
  const targets=campaign?.libraryTargets||[];
  dom.libraryForm.hidden=!targets.length&&!dom.libraryTitle.value&&!dom.libraryText.value&&!libraryBusy;
  const markup='<option value="">'+(targets.length?'Choose a Library':'No usable Library available')+'</option>'+targets.map(t=>`<option value="${escapeHtml(JSON.stringify([t.starshipId,t.sicId]))}">${escapeHtml(t.label)}</option>`).join('');
  if(markup!==libraryOptions){const selected=dom.libraryTarget.value;dom.libraryTarget.innerHTML=markup;dom.libraryTarget.value=targets.some(t=>JSON.stringify([t.starshipId,t.sicId])===selected)?selected:'';libraryOptions=markup;}
  for(const control of dom.libraryForm.querySelectorAll('input,textarea,select,button'))control.disabled=libraryBusy;
  dom.libraryForm.querySelector('button').disabled=libraryBusy||!dom.libraryTarget.value;
}

function renderCampaign() {
  window.SAContentUI?.update();
  window.SAInterfaceNotices?.setCombatActive(campaign?.combatActive);
  dom.saveCampaignBackup.disabled = SHOWCASE_MODE || Boolean(campaign?.showcase);
  dom.saveCampaignBackup.title = dom.saveCampaignBackup.disabled ? "Explore Features cannot be exported as a campaign." : "Save Campaign";
  const settingsSaveButton=document.getElementById("settingsSaveCampaign");
  if(settingsSaveButton){settingsSaveButton.disabled=dom.saveCampaignBackup.disabled;settingsSaveButton.title=dom.saveCampaignBackup.title;}
  if(campaign&&window.SARoomV03?.moveRoom(campaign))return;
  if (!campaign) return;
  window.SACampaignMapUI?.update(campaign,token);window.SARoomV03?.gmControls(campaign,token);window.SAQuickPrompts?.update(campaign,token);window.SACrewLogs?.update(campaign,token);
  if(campaign.interfaceVersion==='0.3' && campaign.roomOpen===false){location.href='index.html';return;}
  updateShops(campaign,async body=>{const result=await api('/api/campaign/shops',{code,token,...body});campaign=result.campaign;renderCampaign();return result;});
  renderLibraryDelivery();
  updateInboxCount();
  const mineralSelect=document.getElementById('giveMineralsShip'),mineralOptions=(campaign.starships||[]).map(s=>`<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</option>`).join('');
  if(mineralSelect.dataset.options!==mineralOptions){const selected=mineralSelect.value;mineralSelect.innerHTML=mineralOptions;mineralSelect.dataset.options=mineralOptions;if([...mineralSelect.options].some(o=>o.value===selected))mineralSelect.value=selected;}
  window.SACrewRoomStatus.update(campaign,body=>api('/api/campaign/starship/crew-room',{code,token,...body}));
  window.SAFieldUtilityStatus.update(campaign,body=>api('/api/campaign/starship/field-utility',{code,token,...body}));
  window.SATransitStatus.update(campaign,body=>api('/api/campaign/starship/transit',{code,token,...body}));
  window.SAOxygenUI.update(campaign.oxygen,body=>api('/api/campaign/oxygen/roll',{code,token,...body}),true);
  dom.codeHeading.textContent = campaign.settings?.hideRoomCode ? "\u2022\u2022\u2022\u2022" : campaign.code;
  dom.nameHeading.innerHTML = `${escapeHtml(campaign.name)} <small>(GM)</small>`;
  dom.dramaDeckStatus.hidden = !campaign.dramaDeck;
  if (campaign.dramaDeck) {
    dom.dramaDeckStatus.querySelector("strong").textContent = `${campaign.dramaDeck.drawCount} DRAW / ${campaign.dramaDeck.discardCount} DISCARD`;
  }
  dom.shipCredits.textContent = Number(campaign.shipCredits || 0).toLocaleString();
  const sessionNumber = Math.max(0, Number(campaign.sessionNumber) || 0);
  dom.sessionNumberLabel.textContent = `Session ${sessionNumber}`;
  dom.endSession.textContent = `End Session ${sessionNumber}`;
  renderSessionControls();
  dom.undoAward.disabled = !campaign.lastAward;
  const moduleInfo=document.getElementById('adventureModuleInfo');
  moduleInfo.hidden=!campaign.module;
  if(campaign.module){const info=campaign.module;moduleInfo.replaceChildren();const title=document.createElement('h3'),instructions=document.createElement('p');title.textContent=info.title+' — '+info.version+(info.author?' · '+info.author:'');instructions.textContent=info.instructions||'No opening instructions.';instructions.style.whiteSpace='pre-wrap';moduleInfo.append(title,instructions);}
  dom.storageMode.textContent = campaign.storageMode === "postgres" ? "Persistent Database" : "Local Test Storage";
  dom.storageMode.style.color = campaign.storageMode === "postgres" ? "var(--green)" : "var(--yellow)";
  syncSettingDraft(dom.universalCommandWindowBonus,Math.max(0, Number(campaign.settings?.commandWindowBonus) || 0));
  syncChoiceOptions(dom.scriptRecipient,`<option value="all">All PCs</option>${campaign.characters.map((record) => `<option value="${record.id}">${escapeHtml(characterName(record))}${record.connected ? "" : " (Offline)"}</option>`).join("")}`,'all');
  syncChoiceOptions(dom.bankerCharacter,`<option value="">No Banker - Any PC May Use Group Credits</option>${campaign.characters.map((record) => `<option value="${record.id}">${escapeHtml(characterName(record))}</option>`).join("")}`,campaign.bankerCharacterId||'');
  syncSettingDraft(dom.bankerCharacter,campaign.bankerCharacterId || "");
  renderScriptChapterControls();
  renderConditionalControls();
  const chapter = activeScriptChapter();
  if (!scriptDirty && document.activeElement !== dom.script && scriptSource() !== (chapter?.script || "")) {
    renderScriptEditor(chapter?.script || "");
  }
  if(!document.querySelector('#charactersTab')?.hidden){renderCharacters();renderPremadeNpcConsole();}
  if(!document.querySelector('#starshipsTab')?.hidden)renderStarships();
  if(document.getElementById('gmMailDialog')?.open)renderInbox();
  if(!document.querySelector('#settingsTab')?.hidden)renderSettings();
  if(!document.querySelector('#promptTab')?.hidden){renderTargets();renderRollResults();}
  if(!document.querySelector('#atbTab')?.hidden&&dom.atbLive.hidden)renderEncounterBuilder();
}

function receiveCampaign(next) {
  window.SACampaignMusic?.update(next,{select:async musicSong=>{const result=await api('/api/campaign/settings',{code,token,musicSong});receiveCampaign(result.campaign);}});
  window.SACharacterLifecycle?.update(arguments[0]);
  window.SAInterfaceNotices?.setCombatActive(next.combatActive);
  const objects=next.spaceObjects||[];
  encounterObjects=window.SASpaceObjects.reconcile(encounterObjectBaseline,encounterObjects,objects);
  encounterObjectBaseline=structuredClone(objects);
  if(encounterMapDraftSaved)saveEncounterMapDraft();
  dom.atbFrame.contentWindow?.postMessage({type:'sa-campaign-state',campaign:next},location.origin);
  processDramaPlayEvents(next);
  notifyPromptResults(next);
  if(campaign?.code===next.code){
    const previous=new Set((campaign.inbox||[]).map(note=>note.id));
    const arrivals=(next.inbox||[]).filter(note=>note.direction==='to-gm'&&note.kind==='travel-skip-arrival'&&!previous.has(note.id));
    if(arrivals.length)showMessage(document.getElementById('passTimeMessage'),arrivals.map(note=>note.message).join(' '),'success');
  }
  campaign = next;
  window.SAUniverseUI?.update(next);
  if (!targetSelectionTouched && !selectedTargets.size && next.characters?.length === 1) {
    selectedTargets.add(next.characters[0].id);
  }
  cacheCampaignState(next);
  renderCampaign();
}

function connectCampaignEvents() {
  events?.close();
  events = new EventSource(`/campaign-events?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`);
  events.addEventListener('surface-walks',event=>window.SACampaignMapUI?.walks(JSON.parse(event.data)));
  events.addEventListener('galaxy-travel',event=>window.SACampaignMapUI?.travel(JSON.parse(event.data)));
  events.addEventListener("universe-clock",event=>{const v=JSON.parse(event.data);if(campaign){Object.assign(campaign,v);campaign.universe=v;renderSessionControls();}window.SAUniverseUI?.packet(v);});
  events.addEventListener("campaign", (event) => receiveCampaign(JSON.parse(event.data)));
  events.addEventListener('encounter-locations',event=>{
    const update=JSON.parse(event.data);if(!campaign)return;
    campaign.combatActive=Boolean(update.combatActive);
    if(encounterState)encounterState.encounterEndedAt=update.encounterEndedAt;
    if(campaign.combatActive&&!forceEncounterBuilder&&!encounterSetupRequested&&!document.querySelector('#atbTab')?.hidden)showEncounterLive();
    updateExitEncounterVisibility();
  });
  events.addEventListener('oxygen',event=>window.SAOxygenUI.update(JSON.parse(event.data),body=>api('/api/campaign/oxygen/roll',{code,token,...body}),true));
  events.addEventListener("error", () => showMessage(dom.message, "Connection interrupted. The app will reconnect automatically.", "error"));
}

function openWorkspace(nextCampaign, nextToken) {
  campaign = nextCampaign;
  code = campaign.code;
  token = nextToken;
  dom.combatSaveStatus.textContent = 'Checking combat saves...';
  void refreshCombatSaveStatus();
  (SHOWCASE_MODE ? sessionStorage : localStorage).setItem(tokenKey(code), token);
  if (!SHOWCASE_MODE) localStorage.setItem("sa-current-campaign-code", code);
  dom.gateway.hidden = true;
  dom.workspace.hidden = false;
  dom.heading.hidden = false;
  dom.logout.hidden = false;
  dom.atbFrame.removeAttribute("src");
  delete dom.bankerCharacter.dataset.savedValue;
  delete dom.universalCommandWindowBonus.dataset.savedValue;
  targetSelectionTouched = false;
  selectedTargets = campaign.characters.length === 1 ? new Set([campaign.characters[0].id]) : new Set();
  selectedEncounterCharacters = new Set(campaign.characters.filter((record) => record.approved !== false).map((record) => record.id));
  selectedEncounterStarships = new Set();
  encounterMode = "surface";
  encounterLocations.clear();
  npcSequence = 0;
  stagedNpcs = [];
  restoreEncounterMapDraft();
  encounterNpcDraft = randomBuiltinNpc();
  premadeNpcDraft = (campaign.npcTemplates || []).length ? stagedNpc(campaign.npcTemplates[0]) : stagedNpc(NPC_BLANK);
  renderCampaign();
  showEncounterSetup();
  selectGmTab(sessionStorage.getItem(`sa-gm-tab-${code}`)||(SHOWCASE_MODE?sessionStorage.getItem(`sa-explore-tab-${code}-gm`):null)||(campaign?.combatActive?'atb':'script'));
  connectCampaignEvents();
}

async function refreshCampaign() {
  if (!code || !token) return;
  receiveCampaign(await api(`/api/campaign/state?compact=1&code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`, null, "GET"));
}

async function saveScript() {
  if (!campaign) return;
  for(;;){
  while(scriptSaveInFlight)await scriptSaveInFlight;
  if(!scriptDirty)return;
  clearTimeout(scriptSaveTimer);
  const chapterId=activeScriptChapter()?.id,source=scriptSource();
  dom.scriptSaveState.textContent = "Saving...";
  scriptSaveInFlight=(async()=>{
    try {
      await api("/api/campaign/script/save", { code, token, chapterId, script: source });
      const chapter=scriptChapters().find(entry=>entry.id===chapterId);
      if(chapter)chapter.script=source;
      if(activeScriptChapter()?.id===chapterId&&scriptSource()===source)scriptDirty=false;
      dom.scriptSaveState.textContent=scriptDirty?"Unsaved":"Saved";
    } catch (error) {
      dom.scriptSaveState.textContent="Save Failed — edits retained";
      showMessage(dom.message,error.message,'error');
      throw error;
    }
  })();
  try{await scriptSaveInFlight;}finally{scriptSaveInFlight=null;}
  // A chapter switch waits for edits made while its first request was still saving.
  if(activeScriptChapter()?.id!==chapterId)return;
  }
}

async function sendRollRequest({ targetIds, attribute, skill, difficulty = null, hideDifficulty = false, source = "Direct Check", connectedOnly = false, completionActionId = "" }) {
  const payload = await api("/api/campaign/roll/request", { code, token, targetIds, attribute, skill, difficulty, hideDifficulty, source, connectedOnly, completionActionId });


}

function conditionalFormPayload() {
  return {
    code,
    token,
    operation: "save",
    id: editingConditionalActionId,
    keyword: dom.conditionalKeyword.value,
    kind: dom.conditionalKind.value,
    message: dom.conditionalMessage.value,
    resource: dom.conditionalResource.value,
    amount: dom.conditionalAmount.value,
    attribute: dom.conditionalAttribute.value,
    skill: dom.conditionalSkill.value,
    difficulty: dom.conditionalDifficulty.value,
    hideDifficulty: dom.conditionalHideDifficulty.checked,
  };
}

async function saveConditionalAction() {
  const payload = await api("/api/campaign/conditional-action", conditionalFormPayload());
  editingConditionalActionId = payload.action.id;
  receiveCampaign(payload.campaign);
  loadConditionalForm(payload.action.id);
  return payload.action;
}

async function changeScriptChapter(action, payload = {}) {
  if (scriptDirty) await saveScript();
  const response = await api("/api/campaign/script/chapter", { code, token, action, ...payload });
  receiveCampaign(response.campaign);
  return response.campaign;
}

dom.openForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const payload = await api("/api/campaign/open", { name: dom.code.value, gmCode: dom.password.value });
    openWorkspace(payload.campaign, payload.token);
  } catch (error) {
    showMessage(dom.gatewayMessage, error.message, "error");
  }
});
dom.showCreate.addEventListener("click", () => { dom.openForm.hidden = true; dom.createForm.hidden = false; dom.newName.focus(); });
dom.cancelCreate.addEventListener("click", () => { dom.createForm.hidden = true; dom.openForm.hidden = false; });
dom.createForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (dom.newPassword.value !== dom.confirmPassword.value) {
    showMessage(dom.gatewayMessage, "The two GM Codes do not match.", "error");
    return;
  }
  try {
    const payload = await api("/api/campaign/create", { name: dom.newName.value, gmCode: dom.newPassword.value });
    openWorkspace(payload.campaign, payload.token);
    showMessage(dom.message, `Campaign ${payload.campaign.code} created. This code remains with the campaign.`, "success");
  } catch (error) {
    showMessage(dom.gatewayMessage, error.message, "error");
  }
});

dom.restoreFile.addEventListener("change", async () => {
  try {
    pendingRestoreBackup = await readCampaignBackup(dom.restoreFile.files?.[0]);
    dom.restoreCode.textContent = pendingRestoreBackup.campaign.code;
    dom.restoreName.textContent = pendingRestoreBackup.campaign.name;
    dom.restoreForm.hidden = false;
    dom.restorePassword.focus();
    showMessage(dom.gatewayMessage, "Backup loaded. Create a new GM password to restore it.", "success");
  } catch (error) {
    pendingRestoreBackup = null;
    dom.restoreForm.hidden = true;
    showMessage(dom.gatewayMessage, error.message, "error");
  }
});

dom.cancelRestore.addEventListener("click", () => {
  pendingRestoreBackup = null;
  dom.restoreFile.value = "";
  dom.restorePassword.value = "";
  dom.restoreForm.hidden = true;
});

dom.restoreForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!pendingRestoreBackup) return;
  try {
    const payload = await api("/api/campaign/restore-create", { backup: pendingRestoreBackup, gmCode: dom.restorePassword.value });
    openWorkspace(payload.campaign, payload.token);
    showMessage(dom.message, `Campaign ${payload.campaign.code} restored from its local backup.`, "success");
  } catch (error) {
    showMessage(dom.gatewayMessage, error.message, "error");
  }
});

dom.logout.addEventListener("click", () => {
  events?.close();
  localStorage.removeItem(tokenKey(code));
  localStorage.removeItem("sa-current-campaign-code");
  clearAtbBrowserIdentity();
  location.href = "index.html";
});

dom.tabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-tab]");
  if (!button) return;
  selectGmTab(button.dataset.tab);
});

dom.scriptChapterTabs.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-script-chapter]");
  if (!button || button.dataset.scriptChapter === activeScriptChapterId) return;
  try {
    if (scriptDirty) await saveScript();
    activeScriptChapterId = button.dataset.scriptChapter;
    renderScriptChapterControls();
    renderScriptEditor(activeScriptChapter()?.script || "");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

dom.addScriptChapter.addEventListener("click", async () => {
  try {
    const before = new Set(scriptChapters().map((entry) => entry.id));
    const nextCampaign = await changeScriptChapter("add");
    activeScriptChapterId = nextCampaign.scriptChapters.find((entry) => !before.has(entry.id))?.id || nextCampaign.scriptChapters.at(-1)?.id || "";
    renderCampaign();
    renderScriptEditor(activeScriptChapter()?.script || "");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

dom.renameScriptChapter.addEventListener("click", async () => {
  const chapter = activeScriptChapter();
  if (!chapter) return;
  const name = await promptGm({ title: "Rename Chapter", message: "Enter a new name for this script chapter.", inputLabel: "Chapter Name", inputValue: chapter.name, acceptLabel: "Rename" });
  if (name === null || !name.trim()) return;
  try {
    await changeScriptChapter("rename", { chapterId: chapter.id, name: name.trim() });
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

dom.deleteScriptChapter.addEventListener("click", async () => {
  const chapter = activeScriptChapter();
  if (!chapter || scriptChapters().length <= 1) return;
  if (!await confirmGm({ title: "Delete Chapter?", message: `Delete "${chapter.name}" and all text inside it?`, acceptLabel: "Delete Chapter", danger: true })) return;
  try {
    await changeScriptChapter("delete", { chapterId: chapter.id });
    activeScriptChapterId = scriptChapters()[0]?.id || "";
    renderCampaign();
    renderScriptEditor(activeScriptChapter()?.script || "");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

document.getElementById('saveScriptNow')?.addEventListener('click',async event=>{const button=event.currentTarget;button.disabled=true;try{await saveScript();}catch{}finally{button.disabled=false;}});
window.addEventListener('beforeunload',event=>{if(scriptDirty||scriptSaveInFlight){event.preventDefault();event.returnValue='';}});

dom.script.addEventListener("input", () => {
  rememberScriptSelection();
  scriptDirty = true;
  dom.scriptSaveState.textContent = "Unsaved";
  clearTimeout(scriptSaveTimer);
  scriptSaveTimer = setTimeout(()=>{void saveScript().catch(()=>{});}, 650);
});
dom.script.addEventListener("keydown", (event) => {
  if (!['Backspace', 'Delete'].includes(event.key)) return;
  const selection = window.getSelection();
  if (!selection?.rangeCount || !selection.isCollapsed) return;
  const range = selection.getRangeAt(0);
  const backward = event.key === 'Backspace';
  let candidate = null;
  if (range.startContainer === dom.script) {
    candidate = dom.script.childNodes[range.startOffset + (backward ? -1 : 0)] || null;
  } else if (range.startContainer.nodeType === Node.TEXT_NODE) {
    const atEdge = backward ? range.startOffset === 0 : range.startOffset === range.startContainer.nodeValue.length;
    if (atEdge) candidate = backward ? range.startContainer.previousSibling : range.startContainer.nextSibling;
  }
  if (candidate?.nodeName === 'BR') candidate = backward ? candidate.previousSibling : candidate.nextSibling;
  const token = candidate?.nodeType === Node.ELEMENT_NODE && candidate.matches('[data-script-command]') ? candidate : null;
  if (!token) return;
  event.preventDefault();
  token.remove();
  dom.script.dispatchEvent(new Event('input', { bubbles: true }));
});
dom.script.addEventListener("keyup", rememberScriptSelection);
dom.script.addEventListener("mouseup", rememberScriptSelection);
dom.script.addEventListener("blur", (event) => {
  if (event.relatedTarget && dom.script.contains(event.relatedTarget)) return;
  if (event.relatedTarget?.closest?.("#scriptCommandBuilder")) return;
  renderScriptEditor(scriptSource());
});
function syncScriptCommandType() {
  const savedAction = Boolean(dom.scriptCommandType.value);
  [dom.scriptAttribute, dom.scriptSkill, dom.scriptDifficulty].forEach((control) => { control.disabled = savedAction; });
  dom.scriptHideDifficulty.disabled=true;dom.scriptHideDifficulty.checked=false;
}
dom.scriptCommandType.addEventListener("change", syncScriptCommandType);
dom.insertCommand.addEventListener("click", () => {
  const savedAction = (campaign?.conditionalActions || []).find((entry) => entry.id === dom.scriptCommandType.value);
  const parts = [savedAction
    ? `Keyword:${savedAction.keyword}`
    : `${dom.scriptAttribute.value}+${dom.scriptSkill.value}`];
  if (!savedAction && dom.scriptDifficulty.value !== "") parts.push(`Difficulty ${dom.scriptDifficulty.value}`);
  if (!savedAction && dom.scriptHideDifficulty.checked) parts.push("Hidden");
  const command = `::${parts.join("/")}::`;
  const range = lastScriptRange?.cloneRange();
  if (range && dom.script.contains(range.commonAncestorContainer)) {
    range.deleteContents();
    range.insertNode(document.createTextNode(command));
  } else {
    dom.script.append(document.createTextNode(`${scriptSource() ? "\n" : ""}${command}`));
  }
  dom.script.dispatchEvent(new Event("input", { bubbles: true }));
  renderScriptEditor(scriptSource());
  placeScriptCaretAtEnd();
});

dom.script.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-send-command]");
  if(button?.disabled)return;
  if (!button) {
    if (event.target === dom.script) placeScriptCaretAtEnd();
    return;
  }
  event.preventDefault();
  const index = Number(button.dataset.sendCommand);
  const command = scriptCommandList()[index];
  if (!command?.valid) return;
  if(command.switchKeyword){button.disabled=true;try{await window.SAUniverseUI.toggle(command.switchKeyword);renderScriptEditor(scriptSource());}catch(e){showMessage(dom.message,e.message,'error');}finally{button.disabled=false;}return;}
  if(command.fileLoad){await window.SAContentUI.filePrompt(command.fileLoad);return;}
  if(command.shopId){button.disabled=true;try{await api('/api/campaign/shops',{code,token,operation:'activate',shopId:command.shopId,active:true});executedCommands.add(command.id);button.classList.add('executed');}catch(error){showMessage(dom.message,error.message,'error');}finally{button.disabled=false;}return;}
  if (executedCommands.has(command.id) && !await confirmGm({ title: "Send Again?", message: "Send this check request again?", acceptLabel: "Send Again" })) return;
  const targets=storyRecipientIds();
  if(!targets.length){showMessage(dom.message,"Choose a Story Console recipient. Players must create or link a character first.",'error');return;}
  button.disabled=true;
  try {
    await sendRollRequest({
      targetIds: targets,
      attribute: command.attribute,
      skill: command.skill,
      difficulty: command.difficulty,
      hideDifficulty: command.hideDifficulty,
      source: `${command.conditionalActionId ? 'Scripted Reward Check' : 'Scripted Direct Check'}: ${command.raw}`,
      connectedOnly: false,
      completionActionId: command.conditionalActionId,
    });
    executedCommands.add(command.id);
    renderScriptEditor(scriptSource());
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  } finally{button.disabled=false;}
});

dom.promptTargets.addEventListener("change", (event) => {
  const input = event.target.closest("[data-target-id]");
  if (!input) return;
  targetSelectionTouched = true;
  if (input.checked) selectedTargets.add(input.dataset.targetId);
  else selectedTargets.delete(input.dataset.targetId);
  syncSelectedTargets();
});
dom.selectAllTargets.addEventListener("click", () => { targetSelectionTouched = true; selectedTargets = new Set(campaign.characters.map((record) => record.id)); renderTargets(); });
dom.selectConnectedTargets.addEventListener("click", () => { targetSelectionTouched = true; selectedTargets = new Set(campaign.characters.filter((record) => record.connected).map((record) => record.id)); renderTargets(); });
dom.clearTargets.addEventListener("click", () => { targetSelectionTouched = true; selectedTargets.clear(); renderTargets(); });

dom.inboxList.addEventListener("click", async (event) => {
  const craftDecision = event.target.closest("[data-angiluros-craft-decision]");
  if (craftDecision) {
    event.stopPropagation();
    craftDecision.disabled = true;
    try {
      const payload = await api("/api/campaign/angiluros/craft", { code, token, action: "respond", noteId: craftDecision.dataset.noteId, decision: craftDecision.dataset.angilurosCraftDecision });
      receiveCampaign(payload.campaign);
      showMessage(dom.message, payload.decision === "approved" ? "The ancestral weapon was approved and added to the character." : "Crafting request denied.", "success");
    } catch (error) { craftDecision.disabled = false; showMessage(dom.message, error.message, "error"); }
    return;
  }
  const retained=event.target.closest('[data-delete-retained-note]');
  if(retained){if(!retained.hasAttribute('data-purchase-ack')&&!await confirmGm({title:'Delete this notification?',message:'This retained message will be removed from the GM inbox. Its saved contacts or memorial record remain in the campaign.',acceptLabel:'Delete Notification',danger:true}))return;
    try{await api('/api/campaign/note/delete',{code,token,noteId:retained.dataset.deleteRetainedNote});await refreshCampaign();}catch(error){showMessage(dom.message,error.message,'error');}return;
  }
  const death=event.target.closest('[data-death-decision]');
  if(death){const note=campaign.inbox.find(n=>n.id===death.dataset.noteId);if(!note)return;
    if(death.dataset.deathDecision==='confirm'&&!await confirmGm({title:'Are you sure?',message:'Confirm the death of '+note.characterName+'? This removes the character from active play and adds a basic In Memoriam entry. No XP is transferred. The underlying record is retained in the campaign backup.',acceptLabel:'Confirm Character Death',danger:true}))return;
    death.disabled=true;try{const result=await api('/api/campaign/character/death-decision',{code,token,noteId:note.id,decision:death.dataset.deathDecision,confirmCharacterId:note.characterId});receiveCampaign(result.campaign);}catch(error){showMessage(dom.message,error.message,'error');death.disabled=false;}return;
  }
  const restDecision = event.target.closest("[data-rest-decision]");
  if (restDecision) {
    event.stopPropagation();
    restDecision.disabled = true;
    try {
      const payload = await api("/api/campaign/exertion/rest-decision", { code, token, noteId: restDecision.dataset.noteId, decision: restDecision.dataset.restDecision });
      receiveCampaign(payload.campaign);
      showMessage(dom.message, restDecision.dataset.restDecision === "deny" ? "Rest denied. No resources or time were changed." : "Rest approved. Campaign time advanced eight hours and resources were restored.", "success");
    } catch (error) {
      restDecision.disabled = false;
      showMessage(dom.message, error.message, "error");
    }
    return;
  }
  const giftDecision = event.target.closest("[data-reverence-gift-decision]");
  if (giftDecision) {
    event.stopPropagation();
    giftDecision.disabled = true;
    try {
      const payload = await api("/api/campaign/reverence-gift", {
        code,
        token,
        action: "respond",
        noteId: giftDecision.dataset.noteId,
        decision: giftDecision.dataset.reverenceGiftDecision,
      });
      receiveCampaign(payload.campaign);
      showMessage(dom.message, payload.decision === "approved" ? "Reverence suggestion approved. The recipient can claim it from their inbox." : "Reverence suggestion denied.", "success");
    } catch (error) {
      giftDecision.disabled = false;
      showMessage(dom.message, error.message, "error");
    }
    return;
  }
  const denyItem = event.target.closest("[data-deny-item]");
  if (denyItem) {
    event.stopPropagation();
    if (!await confirmGm({ title: "Deny This Item?", message: "The item will be removed and any Credits paid will be refunded.", acceptLabel: "Deny Item", danger: true })) return;
    try {
      const payload = await api("/api/campaign/item/deny", { code, token, transactionId: denyItem.dataset.denyItem });
      receiveCampaign(payload.campaign);
      showMessage(dom.message, "Item denied and the transaction was reversed.", "success");
    } catch (error) { showMessage(dom.message, error.message, "error"); }
    return;
  }
  const coverDeficit = event.target.closest("[data-cover-deficit]");
  if (coverDeficit) {
    event.stopPropagation();
    try {
      const payload = await api("/api/campaign/item/cover-deficit", { code, token, characterId: coverDeficit.dataset.coverDeficit });
      receiveCampaign(payload.campaign);
      showMessage(dom.message, `${payload.amount} Credits awarded to cover the negative balance.`, "success");
    } catch (error) { showMessage(dom.message, error.message, "error"); }
    return;
  }


  const decisionButton = event.target.closest("[data-join-decision]");
  const requestCard = decisionButton?.closest("[data-join-request]");
  if (decisionButton && requestCard) {
    const decision = decisionButton.dataset.joinDecision;
    if (decision === "reject" && !await confirmGm({ title: "Reject Character?", message: "Reject this character's campaign request?", acceptLabel: "Reject", danger: true })) return;
    try {
      const payload = await api("/api/campaign/join/respond", {
        code,
        token,
        requestId: requestCard.dataset.joinRequest,
        decision,
      });
      if (payload.campaign) receiveCampaign(payload.campaign);
      showMessage(dom.message, decision === "approve" ? "Character approved and linked to the campaign." : "Character request rejected.", "success");
    } catch (error) {
      showMessage(dom.message, error.message, "error");
    }
    return;
  }
  const note = event.target.closest("[data-gm-note]");
  if (!note) return;
  try {
    await api("/api/campaign/note/gm-read", { code, token, noteId: note.dataset.gmNote });
    note.classList.remove("unread");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

dom.characterList.addEventListener("click", (event) => {
  const classAction = event.target.closest("[data-class-action]");
  if (classAction) {
    classAction.disabled = true;
    api("/api/campaign/class-action", {
      code,
      token,
      characterId: classAction.dataset.characterId,
      action: classAction.dataset.classAction,
    }).then((payload) => {
      receiveCampaign(payload.campaign);
      showMessage(dom.message, payload.message, "success");
    }).catch((error) => {
      classAction.disabled = false;
      showMessage(dom.message, error.message, "error");
    });
    return;
  }
  const button = event.target.closest("[data-view-sheet]");
  if (!button) return;
  const record = campaign.characters.find((entry) => entry.id === button.dataset.viewSheet);
  if (!record) return;
  dom.sheetViewerTitle.textContent = `${characterName(record)} - GM View`;
  dom.sheetFrame.src = `character.html?campaign=${encodeURIComponent(code)}&character=${encodeURIComponent(record.id)}&gm=1&embedded=1${SHOWCASE_MODE?'&showcase=1':''}`;
  dom.sheetViewer.hidden = false;
  dom.characterList.hidden = true;
  dom.sheetViewer.scrollIntoView({ behavior: "smooth", block: "start" });
});

dom.closeSheetViewer.addEventListener("click", () => {
  dom.sheetViewer.hidden = true;
  dom.sheetFrame.removeAttribute("src");
  dom.characterList.hidden = false;
});

let sessionControlBusy = false;
function renderSessionControls() {
  if(!campaign)return;
  const cfg=campaign.universe?.universeClock||campaign.universeClock||{},active=cfg.sessionActive===true,paused=!!cfg.paused;
  const begin=document.getElementById('beginSession'),pause=document.getElementById('pauseSession');
  begin.textContent=`Begin Session ${campaign.sessionNumber}`;
  begin.disabled=sessionControlBusy||active;
  begin.classList.toggle('active',active);
  begin.setAttribute('aria-pressed',String(active));
  pause.disabled=sessionControlBusy||!active;
  pause.classList.toggle('paused',paused);
  pause.setAttribute('aria-label',paused?'Resume session clock':'Pause session clock');
  pause.title=paused?'Resume session clock':'Pause session clock';
  pause.querySelector('path').setAttribute('d',paused?'M4 2l10 6-10 6z':'M4 3h3v10H4zM9 3h3v10H9z');
  const skip=document.getElementById('skipTravelTime');
  const skipping=campaign.universe?.skipRemaining!=null;
  skip.hidden=!campaign.nextTravelArrivalId;
  if(skip.hidden)document.getElementById('nextArrivalMessage').textContent='';
  skip.disabled=skipping||!active||paused||campaign.combatActive||!campaign.nextTravelArrivalId;
  skip.title=skipping?'Advancing to the next arrival':!campaign.nextTravelArrivalId?'No active travel':paused||!active||campaign.combatActive?'Resume the campaign clock outside combat':'Advance to the next arrival';
  dom.endSession.disabled=sessionControlBusy;
}
async function sessionClockControl(operation,expectedSession=campaign.sessionNumber){
  const payload=await api('/api/campaign/universe',{code,token,action:'session',operation,expectedSession});
  receiveCampaign(payload.campaign);
}
for(const [id,operation]of [['beginSession',()=> 'begin'],['pauseSession',()=>(campaign.universe?.universeClock||campaign.universeClock)?.paused?'resume':'pause']]){
  document.getElementById(id).addEventListener('click',async()=>{
    if(sessionControlBusy)return;
    sessionControlBusy=true;renderSessionControls();
    try{await sessionClockControl(operation());}catch(error){showMessage(dom.message,error.message,'error');}
    finally{sessionControlBusy=false;renderSessionControls();}
  });
}
dom.endSession.addEventListener("click", async () => {
  if(sessionControlBusy)return;
  sessionControlBusy=true;renderSessionControls();
  const expectedSession=campaign.sessionNumber,cfg=campaign.universe?.universeClock||campaign.universeClock||{},wasRunning=cfg.sessionActive===true&&!cfg.paused;
  let ended=false;
  try {
    if(wasRunning)await sessionClockControl('pause',expectedSession);
    const reputation=await window.SAReputationUI.endSession(campaign);if(reputation===null)return;
    const payload = await api("/api/campaign/session/end", { code, token, receipt:crypto.randomUUID(), expectedSession, reputation });
    receiveCampaign(payload.campaign);
    ended=true;
    showMessage(dom.message, `Session ${payload.sessionEnded} ended. Player abilities and counters were reset.`, "success");
    const exportNow = await confirmGm({
      title: "Session Complete",
      message: "Save a campaign backup now? Free hosting can lose campaign data after a restart or deployment.",
      acceptLabel: "Save Campaign",
      cancelLabel: "Continue Without Export",
    });
    if (exportNow) await downloadCampaignBackup();
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  } finally {
    if(!ended&&wasRunning&&campaign.sessionNumber===expectedSession){
      try{await sessionClockControl('resume',expectedSession);}catch(error){showMessage(dom.message,error.message,'error');}
    }
    sessionControlBusy=false;renderSessionControls();
  }
});

dom.commandWindowSettingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const bonus = Math.max(0, Math.min(3600, Math.round(Number(dom.universalCommandWindowBonus.value) || 0)));
  dom.universalCommandWindowBonus.value = String(bonus);
  dom.commandWindowSettingsMessage.textContent = "Saving...";
  try {
    const payload = await api("/api/campaign/settings", { code, token, commandWindowBonus: bonus });
    receiveCampaign(payload.campaign);
    await refreshEncounterState();

    const updates = (encounterState?.units || []).flatMap((unit) => {
      if (!unit.characterId) return [];
      const record = campaign.characters.find((entry) => entry.id === unit.characterId);
      if (!record) return [];
      return [{
        characterId: record.id,
        playerName: playerName(record),
        characterName: characterName(record),
        speed: characterSpeed(record),
        commandWindow: commandWindow(record),
        color: record.character?.presentation?.atbColor || "#39e58f",
        ...encounterRuleFields(record),
      }];
    });
    if (updates.length) encounterState = await encounterAction("syncCampaignUnits", { units: updates });
    dom.commandWindowSettingsMessage.textContent = `Every PC receives +${bonus} seconds. Active encounter values were synchronized.`;
    dom.commandWindowSettingsMessage.className = "tool-message success";
  } catch (error) {
    dom.commandWindowSettingsMessage.textContent = error.message;
    dom.commandWindowSettingsMessage.className = "tool-message error";
  }
});

dom.kickCharacterButton.addEventListener("click", async () => {
  const characterId = dom.kickCharacter.value;
  const record = campaign.characters.find((entry) => entry.id === characterId);
  if (!record || !await confirmGm({ title: "Kick Player?", message: `Remove ${characterName(record)} from this campaign?`, acceptLabel: "Kick Player", danger: true })) return;
  try {
    const payload = await api("/api/campaign/character/kick", { code, token, characterId });
    receiveCampaign(payload.campaign);
    showMessage(dom.message, `${characterName(record)} was removed from the campaign.`, "success");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

dom.adjustCharacterButton.addEventListener("click", () => {
  const characterId = dom.adjustCharacter.value;
  if (!characterId) return;
  dom.adjustmentFrame.src = `character.html?campaign=${encodeURIComponent(code)}&character=${encodeURIComponent(characterId)}&gm=1&gmAdjust=1&embedded=1${SHOWCASE_MODE ? '&showcase=1' : ''}`;
  dom.adjustmentModal.hidden = false;
});

dom.starshipList?.addEventListener("change", async (event) => {
  const select = event.target.closest("[data-starship-control]");
  if (!select) return;
  const card = select.closest("[data-starship-id]");
  if (!card) return;
  select.disabled = true;
  try {
    await api("/api/campaign/starship/control", { code, token, starshipId: card.dataset.starshipId, controlType: select.value });
    await refreshCampaign();
    showMessage(dom.message, `Starship is now ${select.value === "gm" ? "GM controlled and hidden from players" : "PC controlled and visible to players"}.`, "success");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
    await refreshCampaign().catch(() => {});
  } finally { select.disabled = false; }
});

dom.starshipList?.addEventListener("click", async (event) => {
  const card = event.target.closest("[data-starship-id]");
  if (!card) return;
  const starshipId = card.dataset.starshipId;
  if (event.target.closest("[data-view-starship]")) {
    dom.starshipViewerFrame.src = `starship.html?campaign=${encodeURIComponent(code)}&embedded=gm&details=1&ship=${encodeURIComponent(starshipId)}${SHOWCASE_MODE ? "&showcase=1" : ""}`;
    dom.starshipFleet.hidden = true;
    dom.starshipEditor.hidden = true;
    dom.starshipViewer.hidden = false;
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
    return;
  }
  if (event.target.closest("[data-edit-starship]")) {
    openCampaignStarshipEditor(starshipId);
    return;
  }
  const saveCrew = event.target.closest("[data-save-starship-crew]");
  if (saveCrew) {
    saveCrew.disabled = true;
    try {
      const crewCharacterIds = [...card.querySelectorAll("[data-starship-crew]:checked")].map((input) => input.dataset.starshipCrew);
      const crewNpcUnitIds = [...card.querySelectorAll("[data-starship-npc-crew]:checked")].map((input) => input.dataset.starshipNpcCrew);
      await api("/api/campaign/starship/crew", { code, token, starshipId, crewCharacterIds, crewNpcUnitIds });
      const selectedCharacterIds = new Set(crewCharacterIds);
      const selectedNpcIds = new Set(crewNpcUnitIds);
      for (const unit of encounterState?.units || []) {
        const selected = unit.team === "npc" ? selectedNpcIds.has(unit.id) : selectedCharacterIds.has(unit.characterId);
        const currentlyHere = unit.location?.starshipId === starshipId;
        if (!selected && currentlyHere) await encounterAction("setCombatLocation", { id: unit.id, location: combatLocation("") });
      }
      for (const characterId of crewCharacterIds) {
        const unit = encounterState?.units?.find((entry) => entry.characterId === characterId);
        if (unit) await encounterAction("setCombatLocation", { id: unit.id, location: combatLocation(starshipId) });
      }
      for (const unitId of crewNpcUnitIds) if (encounterState?.units?.some(unit => unit.id === unitId)) await encounterAction("setCombatLocation", { id: unitId, location: combatLocation(starshipId) });
      await refreshCampaign();
      saveCrew.classList.remove('assignments-dirty');
      showMessage(dom.message, "Starship crew assignments saved.", "success");
    } catch (error) { showMessage(dom.message, error.message, "error"); }
    finally { saveCrew.disabled = false; }
    return;
  }
  const unlink = event.target.closest("[data-unlink-starship]");
  if (!unlink) return;
  const record = campaign.starships.find((entry) => entry.id === starshipId);
  if (!await confirmGm({
    title: "Remove Starship?",
    message: `${record?.title || "This starship"} will be removed from the campaign. Its local saved copy will remain on the device that created it, and campaign crew assignments will be cleared.`,
    acceptLabel: "Remove Starship",
    danger: true,
  })) return;
  unlink.disabled = true;
  try {
    await api("/api/campaign/starship/unlink", { code, token, starshipId });
    await refreshCampaign();
    showMessage(dom.message, "Starship removed. Its original local copy was not deleted.", "success");
  } catch (error) {
    unlink.disabled = false;
    showMessage(dom.message, error.message, "error");
  }
});

dom.createCampaignStarship?.addEventListener("click", () => {
  openCampaignStarshipEditor();
});
dom.closeStarshipEditor?.addEventListener("click", closeCampaignStarshipEditor);

dom.showcaseNpcFleetList?.addEventListener('click',async event=>{
 const button=event.target.closest('[data-relocate-confirm]');if(!button)return;const host=dom.showcaseNpcFleetList,person=host.querySelector('[data-relocate-character]'),destination=host.querySelector('[data-relocate-destination]');
 if(!await confirmGm({title:'Relocate Character?',message:`Move ${person.selectedOptions[0]?.textContent} to ${destination.selectedOptions[0]?.textContent}?`,acceptLabel:'Relocate'}))return;
 button.disabled=true;try{const result=await api('/api/campaign/character/relocate',{code,token,characterId:person.value,destinationId:destination.value});receiveCampaign(result.campaign);}catch(error){showMessage(dom.message,error.message,'error');}finally{button.disabled=false;}
});

dom.reshuffleDramaCards?.addEventListener("click", async () => {
  if (dom.reshuffleDramaCards.disabled) return;
  dom.reshuffleDramaCards.disabled = true;
  dom.dramaDiscardList.classList.add("reshuffling");
  await new Promise((resolve) => setTimeout(resolve, 650));
  try {
    const payload = await api("/api/campaign/drama/reshuffle", { code, token });
    receiveCampaign(payload.campaign);
    showMessage(dom.message, `${payload.reshuffled} discarded Drama Card${payload.reshuffled === 1 ? " was" : "s were"} shuffled back into the deck.`, "success");
  } catch (error) {
    dom.dramaDiscardList.classList.remove("reshuffling");
    dom.reshuffleDramaCards.disabled = false;
    showMessage(dom.message, error.message, "error");
  }
});

window.addEventListener("message", async (event) => {
  if (event.origin === location.origin && event.source === dom.starshipViewerFrame?.contentWindow && event.data?.type === "sa-character-sheet-height") {
    const height = Number(event.data.height);
    if (Number.isFinite(height) && height > 0) dom.starshipViewerFrame.style.height = `${Math.min(20000, Math.ceil(height))}px`;
    return;
  }
  if (event.origin === location.origin && event.source === dom.starshipViewerFrame?.contentWindow && event.data?.type === "sa-edit-starship") {
    const starshipId = event.data.starshipId;
    if (campaign?.starships?.some((ship) => ship.id === starshipId)) openCampaignStarshipEditor(starshipId);
    return;
  }
  if (event.origin !== location.origin || event.source !== dom.adjustmentFrame.contentWindow) return;
  if (!["sa-gm-adjustment-saved", "sa-gm-adjustment-cancelled"].includes(event.data?.type)) return;
  dom.adjustmentModal.hidden = true;
  dom.adjustmentFrame.removeAttribute("src");
  if (event.data.type === "sa-gm-adjustment-saved") {
    await syncCampaignCharactersToEncounter().catch(() => null);
    showMessage(dom.message, "Character adjustments saved and synchronized.", "success");
  }
});

dom.setBanker.addEventListener("click", async () => {
  const characterId=dom.bankerCharacter.value||null;dom.setBanker.disabled=true;
  try {
    const payload=await api("/api/campaign/banker", { code, token, characterId });
    campaign.bankerCharacterId=payload.bankerCharacterId;
    syncSettingDraft(dom.bankerCharacter,payload.bankerCharacterId||'');
    showMessage(dom.message,characterId?"Campaign banker assigned.":"Group Credits are open to every unlocked character.",'success');
  } catch(error){showMessage(dom.message,error.message,'error');}
  finally{dom.setBanker.disabled=false;}
});

dom.rechargeItems?.addEventListener("click", async () => {
  if (!selectedTargets.size) {
    showMessage(dom.message, "Select at least one character to recharge.", "error");
    return;
  }
  dom.rechargeItems.disabled = true;
  try {
    const payload = await api("/api/campaign/item/recharge", { code, token, targetIds: [...selectedTargets] });
    receiveCampaign(payload.campaign);
    showMessage(dom.message, payload.recharged ? `${payload.recharged} carried rechargeable item${payload.recharged === 1 ? " was" : "s were"} restored.` : "None of the selected characters carried a rechargeable item.", payload.recharged ? "success" : "");
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  } finally {
    dom.rechargeItems.disabled = false;
  }
});


dom.awardResource.addEventListener("change", () => {
  const pool = dom.awardResource.value === "shipCredits";
  dom.promptTargets.closest(".target-console").classList.toggle("targets-optional", pool);
});
dom.awardForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if(dom.awardForm.dataset.sending==='true')return;
  showMessage(dom.awardMessage, "Delivering award...");
  const resource = dom.awardResource.value;
  const targetIds = resource === "shipCredits" ? [] : [...selectedTargets];
  if (resource !== "shipCredits" && !targetIds.length) {
    showMessage(dom.awardMessage, "Choose at least one recipient above.", "error");
    return;
  }
  const submit=dom.awardForm.querySelector('button[type=submit]'),amountValue=dom.awardAmount.value,resourceLabel=dom.awardResource.selectedOptions[0].text,recipients=resource==='shipCredits'?'Group Credits':selectedRecords().map(characterName).join(', ');
  dom.awardForm.dataset.sending='true';submit.disabled=true;
  try {
    const androidTargets = resource === "credits" && Number(amountValue) > 0
      ? selectedRecords().filter((record) => record.character?.identity?.raceId === "android")
      : [];
    const convertAndroid = androidTargets.length
      ? await confirmGm({ title: "Convert Android Award?", message: `Convert this Credit award into Experience for ${androidTargets.map(characterName).join(", ")} at 75 Credits per XP?`, acceptLabel: "Convert Award" })
      : false;
    const payload = await api("/api/campaign/award", {
      code,
      token,
      resource,
      amount: amountValue,
      targetIds,
      androidExperienceIds: convertAndroid ? androidTargets.map((record) => record.id) : [],
    });
    receiveCampaign(payload.campaign);
    const amount = Number(amountValue).toLocaleString();
    const pendingClaim = resource !== "shipCredits" && Number(amountValue) > 0;
    showMessage(dom.awardMessage, pendingClaim
      ? `${amount} ${resourceLabel} sent to ${recipients}. Players can receive it from their inbox.`
      : `${amount} ${resourceLabel} applied to ${recipients}.`, "success");
  } catch (error) {
    showMessage(dom.awardMessage, error.message, "error");
  } finally{dom.awardForm.dataset.sending='false';submit.disabled=false;}
});
dom.undoAward.addEventListener("click", async () => {
  if (!await confirmGm({ title: "Undo Award?", message: "Undo the most recent campaign award?", acceptLabel: "Undo Award" })) return;
  try {
    const payload = await api("/api/campaign/award/undo", { code, token });
    receiveCampaign(payload.campaign);
    showMessage(dom.awardMessage, "The most recent award was undone.", "success");
  } catch (error) {
    showMessage(dom.awardMessage, error.message, "error");
  }
});
dom.libraryTarget.addEventListener('change',renderLibraryDelivery);
dom.libraryForm.addEventListener('submit',async event=>{
  event.preventDefault();if(libraryBusy||!dom.libraryTarget.value)return;
  const [starshipId,sicId]=JSON.parse(dom.libraryTarget.value),entry={starshipId,sicId,title:dom.libraryTitle.value,text:dom.libraryText.value},fingerprint=JSON.stringify(entry);
  if(librarySubmission?.fingerprint!==fingerprint)librarySubmission={fingerprint,body:{...entry,requestId:crypto.randomUUID()}};
  libraryBusy=true;renderLibraryDelivery();showMessage(dom.libraryStatus,'Sending Library entry...');
  try{
    const payload=await api('/api/campaign/starship/library-entry',{code,token,...librarySubmission.body});
    dom.libraryTitle.value='';dom.libraryText.value='';librarySubmission=null;
    receiveCampaign(payload.campaign);showMessage(dom.libraryStatus,payload.result.text,'success');
  }catch(error){showMessage(dom.libraryStatus,error.message+' Your entry is retained; send again to retry.','error');}
  finally{libraryBusy=false;renderLibraryDelivery();}
});

document.getElementById('gmMailButton').onclick=()=>{
  const dialog=document.getElementById('gmMailDialog');
  const recipients=document.getElementById('gmMailRecipients'),checked=new Set([...recipients.querySelectorAll('input:checked')].map(n=>n.value));
  window.SAInboxUI.recipients(recipients,(campaign?.characters||[]).map(r=>({id:r.id,name:characterName(r),color:r.character?.presentation?.atbColor})));
  renderInbox();if(!dialog.open)dialog.showModal();
};
document.getElementById('closeGmMail').onclick=()=>document.getElementById('gmMailDialog').close();
document.getElementById('gmMailDialog').addEventListener('close',()=>document.getElementById('gmMailButton').focus());
dom.noteForm.addEventListener('submit',async event=>{
  event.preventDefault();const targetIds=[...document.querySelectorAll('#gmMailRecipients input:checked')].map(n=>n.value),status=document.getElementById('gmMailStatus'),button=dom.noteForm.querySelector('[type=submit]');
  if(!targetIds.length){status.textContent='Select at least one recipient.';return;}
  if(!dom.noteMessage.value.trim()){status.textContent='Write a message first.';return;}
  button.disabled=true;try{const result=await api('/api/campaign/note/send',{code,token,targetIds,message:dom.noteMessage.value});if(result.campaign)receiveCampaign(result.campaign);dom.noteMessage.value='';status.textContent='Private message delivered.';await refreshCampaign();renderInbox();}catch(e){status.textContent=e.message;}finally{button.disabled=false;}
});

dom.conditionalSelect.addEventListener("change", () => loadConditionalForm(dom.conditionalSelect.value));
dom.conditionalKind.addEventListener("change", syncConditionalKind);

dom.conditionalForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const action = await saveConditionalAction();
    showMessage(dom.conditionalActionMessage, `Saved keyword "${action.keyword}".`, "success");
  } catch (error) {
    showMessage(dom.conditionalActionMessage, error.message, "error");
  }
});

dom.sendConditionalAction.addEventListener("click", async () => {
  const targets=storyRecipientIds();
  if (!targets.length) {
    showMessage(dom.conditionalActionMessage, "Choose a recipient at the top of the Story Console.", "error");
    return;
  }
  if (!dom.conditionalForm.reportValidity()) return;
  dom.sendConditionalAction.disabled = true;
  try {
    const action = await saveConditionalAction();
    await sendRollRequest({
      targetIds: targets,
      attribute: action.attribute,
      skill: action.skill,
      difficulty: action.difficulty,
      hideDifficulty: action.hideDifficulty,
      source: `Scripted Reward Check: ${action.keyword}`,
      completionActionId: action.id,
    });
    showMessage(dom.conditionalActionMessage, `Sent "${action.keyword}" to ${targets.length} character${targets.length === 1 ? "" : "s"}.`, "success");
  } catch (error) {
    showMessage(dom.conditionalActionMessage, error.message, "error");
  } finally {
    dom.sendConditionalAction.disabled = false;
  }
});

dom.deleteConditionalAction.addEventListener("click", async () => {
  const action = (campaign?.conditionalActions || []).find((entry) => entry.id === editingConditionalActionId);
  if (!action || !await confirmGm({ title: "Delete Saved Action?", message: `Delete "${action.keyword}"?`, acceptLabel: "Delete Action", danger: true })) return;
  try {
    const payload = await api("/api/campaign/conditional-action", { code, token, operation: "delete", id: action.id });
    editingConditionalActionId = "";
    receiveCampaign(payload.campaign);
    clearConditionalForm();
    showMessage(dom.conditionalActionMessage, "Scripted Reward Check deleted.", "success");
  } catch (error) {
    showMessage(dom.conditionalActionMessage, error.message, "error");
  }
});

dom.rollForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if(dom.rollForm.dataset.sending==='true')return;
  if (!selectedTargets.size) {
    showMessage(dom.message, "Select at least one roll recipient.", "error");
    return;
  }
  const submit=dom.rollForm.querySelector('button[type=submit]');dom.rollForm.dataset.sending='true';submit.disabled=true;
  try {
    await sendRollRequest({
      targetIds: [...selectedTargets],
      attribute: dom.promptAttribute.value,
      skill: dom.promptSkill.value,
      difficulty: dom.promptDifficulty.value === "" ? null : dom.promptDifficulty.value,
      hideDifficulty: dom.promptHideDifficulty.checked,
    });
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  } finally{dom.rollForm.dataset.sending='false';submit.disabled=false;}
});
dom.rollResults.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-close-roll]");
  if (!button) return;
  try {
    await api("/api/campaign/roll/close", { code, token, requestId: button.dataset.closeRoll });
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

document.getElementById('skipTravelTime').addEventListener('click',async event=>{
  event.currentTarget.disabled=true;
  const message=document.getElementById('nextArrivalMessage');
  message.textContent='';
  try{
    const result=await api('/api/campaign/universe',{code,token,action:'skipTravel',arrivalId:campaign.nextTravelArrivalId});
    receiveCampaign(result.campaign);
  }catch(error){showMessage(message,error.message,'error');}
  finally{renderSessionControls();}
});

document.querySelector("#passTime")?.addEventListener("click", async (event) => {
  const button = event.currentTarget;
  const amount = Number(document.querySelector("#passTimeAmount").value);
  const unit = document.querySelector("#passTimeUnit").value;
  const message = document.querySelector("#passTimeMessage");
  const minutes = amount * ({ minutes: 1, hours: 60, days: 1440, weeks: 10080 }[unit]);
  if (!Number.isInteger(minutes) || minutes <= 0 || minutes > 5256000) {
    showMessage(message, "Enter a positive duration of whole minutes, up to ten years.", "error"); return;
  }
  button.disabled = true;
  if (!await confirmGm({ title: "Pass Campaign Time?", message: `Advance the entire campaign by ${amount} ${Number(amount)===1?unit.replace(/s$/,''):unit}? This advances ship journeys, crafting, healing and item recharging.`, acceptLabel: "Pass Time" })) { button.disabled = false; return; }
  const key = `sa-pass-time-${code}`;
  try {
    let pending;
    try { pending = JSON.parse(sessionStorage.getItem(key)); } catch {}
    if (!pending || pending.minutes !== minutes) pending = { minutes, requestId: crypto.randomUUID() };
    sessionStorage.setItem(key, JSON.stringify(pending));
    const payload = await api("/api/campaign/time/pass", { code, token, amount, unit, requestId: pending.requestId });
    sessionStorage.removeItem(key);
    receiveCampaign(payload.campaign);
    showMessage(message, `${payload.oxygenInterrupted?'Stopped after '+Math.round(payload.advancedMinutes*60)+' seconds for an oxygen check.':'Passed '+amount+' '+unit+'.'} Restored ${Number(payload.healed.toFixed(3))} HP and recharged ${payload.recharged} items across the campaign.`, "success");
  } catch (error) { showMessage(message, error.message, "error"); }
  finally { button.disabled = false; }
});
dom.encounterCharacterList.addEventListener('click',async event=>{const button=event.target.closest('[data-duplicate-starship]');if(!button)return;event.preventDefault();event.stopPropagation();button.disabled=true;try{const result=await api('/api/campaign/v03/ship/duplicate',{code,token,shipId:button.dataset.duplicateStarship});const previous=new Set(campaign.starships.map(s=>s.id));receiveCampaign(result.campaign);const copy=campaign.starships.find(s=>!previous.has(s.id));if(copy){document.querySelector('[data-encounter-starship="'+CSS.escape(copy.id)+'"]')?.closest('section')?.scrollIntoView({block:'center',behavior:'smooth'});showMessage(dom.encounterStatus,copy.title+' added with no crew.','success');}}catch(error){showMessage(dom.encounterStatus,error.message,'error');}finally{button.disabled=false;}});
async function removeNpcCrew(rosterId) {
  if(!rosterId)return;
  for(const ship of campaign.starships.filter(s=>s.crewNpcUnitIds?.includes(rosterId))){
    const result=await api('/api/campaign/starship/crew',{code,token,starshipId:ship.id,crewCharacterIds:ship.crewCharacterIds,crewNpcUnitIds:ship.crewNpcUnitIds.filter(id=>id!==rosterId)});
    ship.crewNpcUnitIds=result.starship.crewNpcUnitIds||[];ship.ship.crewNpcUnitIds=[...ship.crewNpcUnitIds];
  }
}
dom.encounterCharacterList.addEventListener("change", async (event) => {
  const control=event.target.closest('[data-prepare-control]');if(control){control.disabled=true;void api('/api/campaign/starship/control',{code,token,starshipId:control.dataset.prepareControl,controlType:control.value}).then(result=>{const record=campaign.starships.find(s=>s.id===control.dataset.prepareControl);if(record)record.controlType=result.starship.controlType;renderEncounterBuilder();}).catch(error=>showMessage(dom.encounterStatus,error.message,'error')).finally(()=>control.disabled=false);return;}

  const glow=event.target.closest('[data-encounter-glow]');if(glow){void api('/api/campaign/starship/color',{code,token,starshipId:glow.dataset.encounterGlow,color:glow.value}).then(()=>{const ship=campaign.starships.find(s=>s.id===glow.dataset.encounterGlow);if(ship)ship.ship.mapColor=glow.value;renderEncounterBuilder();}).catch(error=>showMessage(dom.message,error.message,'error'));return;}

  const npcInput = event.target.closest("[data-encounter-npc]");
  if (npcInput) {
    const unit = campaignNpcRoster().find(unit => unit.id === npcInput.dataset.encounterNpc);
    if (npcInput.checked && unit) {
      if (selectEncounterShip(npcInput.dataset.crewShip)) stageCrewNpc(unit, npcInput.dataset.crewShip);
    } else {
      try{await removeNpcCrew(npcInput.dataset.encounterNpc);stagedNpcs=stagedNpcs.filter(npc=>npc.rosterId!==npcInput.dataset.encounterNpc);saveEncounterMapDraft();}
      catch(error){showMessage(dom.encounterStatus,error.message,'error');}
    }
    renderEncounterBuilder(); return;
  }
  const ship = event.target.closest("[data-encounter-starship]");
  if (ship) {
    const record = (campaign?.starships || []).find((entry) => entry.id === ship.dataset.encounterStarship);
    if (!record) return;
    if (ship.checked) {
      if (!selectEncounterShip(record.id)) { ship.checked = false; return; }
      campaignNpcRoster().filter(unit => record.crewNpcUnitIds?.includes(unit.id)).forEach(unit => stageCrewNpc(unit, record.id));
      for (const characterId of record.crewCharacterIds || []) {
        selectedEncounterCharacters.add(characterId);
        encounterLocations.set(characterId, record.id);
      }
    } else {
      selectedEncounterStarships.delete(record.id);
      stagedNpcs = stagedNpcs.filter(npc => npc.locationStarshipId !== record.id);
      for (const [characterId, shipId] of encounterLocations) {
        if (shipId !== record.id) continue;
        selectedEncounterCharacters.delete(characterId);
        encounterLocations.delete(characterId);
      }
    }
    renderEncounterBuilder();
    return;
  }
  const location = event.target.closest("[data-encounter-location]");
  if (location) {
    if (selectEncounterShip(location.value)) encounterLocations.set(location.dataset.encounterLocation, location.value);
    renderEncounterBuilder();
    return;
  }
  const input = event.target.closest("[data-encounter-character]");
  if (!input) return;
  if (input.checked) {
    if (!selectEncounterShip(input.dataset.crewShip)) { renderEncounterBuilder(); return; }
    selectedEncounterCharacters.add(input.dataset.encounterCharacter);
    if (input.dataset.crewShip) encounterLocations.set(input.dataset.encounterCharacter, input.dataset.crewShip);
  } else if (!input.dataset.crewShip || encounterLocations.get(input.dataset.encounterCharacter) === input.dataset.crewShip) selectedEncounterCharacters.delete(input.dataset.encounterCharacter);
  renderEncounterBuilder();
});

document.querySelector("#encounterBuilder")?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-encounter-mode]");
  if (!button || button.dataset.encounterMode === encounterMode) return;
  encounterMode = button.dataset.encounterMode;
  selectedEncounterCharacters.clear();
  selectedEncounterStarships.clear();
  encounterLocations.clear();
  for (const npc of stagedNpcs) npc.locationStarshipId = "";
  renderEncounterBuilder();
});

dom.encounterNpcList.addEventListener("click", async (event) => {
  const icon=event.target.closest('[data-staged-icon]');
  if(icon){const npc=stagedNpcs.find(n=>n.id===icon.dataset.stagedIcon);if(npc)chooseNpcIcon(npc,()=>{renderEncounterBuilder();saveEncounterMapDraft();});return;}
  const button = event.target.closest("[data-remove-staged-npc]");
  if (!button) return;
  const npc=stagedNpcs.find(entry=>entry.id===button.dataset.removeStagedNpc);button.disabled=true;
  try{await removeNpcCrew(npc?.rosterId);stagedNpcs=stagedNpcs.filter(entry=>entry.id!==button.dataset.removeStagedNpc);saveEncounterMapDraft();}
  catch(error){showMessage(dom.encounterStatus,error.message,'error');}
  renderEncounterBuilder();
});

dom.encounterNpcTemplate.addEventListener("change", () => {
  const template = npcTemplateById(dom.encounterNpcTemplate.value);
  if (!template) return;
  encounterNpcDraft = stagedNpc(template);
  renderEncounterBuilder();
});
dom.encounterNpcEditor.addEventListener("input", (event) => {
  updateNpcField(encounterNpcDraft, event.target.dataset.npcField, event.target.type === "checkbox" ? event.target.checked : event.target.value);
  syncNpcCalculatedFields(dom.encounterNpcEditor,encounterNpcDraft,event.target);
});
dom.addEncounterNpc.addEventListener("click", () => {
  if (!encounterNpcDraft) return;
  stagedNpcs.push(stagedNpc(encounterNpcDraft));
  encounterNpcDraft = randomBuiltinNpc();
  renderEncounterBuilder();
});
dom.premadeNpcSelect.addEventListener("change", () => {
  const template = (campaign?.npcTemplates || []).find((entry) => entry.id === dom.premadeNpcSelect.value);
  premadeNpcDraft = template ? stagedNpc(template) : stagedNpc(NPC_BLANK);
  renderPremadeNpcConsole();
});
dom.premadeNpcEditor.addEventListener("input", (event) => {
  updateNpcField(premadeNpcDraft, event.target.dataset.npcField, event.target.type === "checkbox" ? event.target.checked : event.target.value);
  syncNpcCalculatedFields(dom.premadeNpcEditor,premadeNpcDraft,event.target);
});
bindNpcEditor(dom.premadeNpcEditor,()=>premadeNpcDraft);
bindNpcEditor(dom.encounterNpcEditor,()=>encounterNpcDraft);

function startCampaignNpc() {
  premadeNpcDraft = stagedNpc(NPC_BLANK);
  renderPremadeNpcConsole();
  dom.premadeNpcEditor.querySelector('[data-npc-field="name"]')?.focus();
}
dom.newPremadeNpc.addEventListener("click",startCampaignNpc);
dom.savePremadeNpc.addEventListener("click", async () => {
  try {
    const saved = await saveNpcTemplate(premadeNpcDraft);
    premadeNpcDraft = stagedNpc({ ...saved, customTemplate: true });
    renderPremadeNpcConsole();
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});
dom.deletePremadeNpc.addEventListener("click", () => deleteNpcTemplate(premadeNpcDraft?.templateId).catch((error) => showMessage(dom.message, error.message, "error")));
dom.beginEncounter.addEventListener("click", beginEncounter);
dom.addEncounterShip.addEventListener("click",()=>beginEncounter({addShip:true}));
document.querySelector('#prepareReinforcement').addEventListener('click',()=>{encounterMode='starship';showEncounterSetup({forceBuilder:true});showMessage(dom.message,'Select one new ship, set its arrival hex on the map, and use Add Ship to Active Combat. Existing ships and crew will not be replaced.','success');});
dom.resumeEncounter.addEventListener("click", resumeEncounterWithFreshCharacters);
dom.exitEncounter.addEventListener("click", exitCampaignEncounter);
dom.prepareNewEncounter.addEventListener("click", async () => {
  if (!await confirmGm({ title: "Prepare New Encounter?", message: "Replace the saved encounter when Begin Combat is pressed? The current encounter remains safe until then.", acceptLabel: "Prepare Encounter" })) return;
  showEncounterSetup({ forceBuilder: true });
});
dom.returnToEncounterSetup.addEventListener("click", () => showEncounterSetup({ explicit: true }));

dom.bannerExitEnabled.checked = bannerExitEnabled;
dom.bannerExitEnabled.addEventListener("change", () => {
  bannerExitEnabled = dom.bannerExitEnabled.checked;
  localStorage.setItem("sa-gm-banner-exit-enabled", bannerExitEnabled ? "on" : "off");
});

function renderGmBannerVisibility() {
  if (!["show", "hide-code", "hidden"].includes(interfaceBannerMode)) interfaceBannerMode = "show";
  document.body.classList.toggle("interface-banner-hidden", interfaceBannerMode === "hidden");
  document.body.classList.toggle("interface-room-code-hidden", interfaceBannerMode === "hide-code");
  dom.bannerVisibilityToggle?.querySelectorAll("[data-banner-mode]").forEach((button) => {
    const selected = button.dataset.bannerMode === interfaceBannerMode;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-checked", String(selected));
  });
}
dom.bannerVisibilityToggle?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-banner-mode]");
  if (!button) return;
  interfaceBannerMode = button.dataset.bannerMode;
  localStorage.setItem(BANNER_MODE_KEY, interfaceBannerMode);
  localStorage.setItem(BANNER_VISIBILITY_KEY, interfaceBannerMode === "hidden" ? "hidden" : "visible");
  renderGmBannerVisibility();
  const messages = { show: "Interface banner and Room Code shown.", "hide-code": "Interface banner shown with the Room Code hidden on this device.", hidden: "Interface banner hidden on this device." };
  showMessage(dom.message, messages[interfaceBannerMode], "success");
});

dom.encounterNpcList.addEventListener("change", (event) => {
  const location = event.target.closest("[data-staged-location]");
  if (!location) return;
  const npc = stagedNpcs.find((entry) => entry.id === location.dataset.stagedLocation);
  if (npc) { if (selectEncounterShip(location.value)) npc.locationStarshipId = location.value; renderEncounterBuilder(); }
});
window.addEventListener("storage", (event) => {
  if (![BANNER_MODE_KEY, BANNER_VISIBILITY_KEY].includes(event.key)) return;
  interfaceBannerMode = localStorage.getItem(BANNER_MODE_KEY) || (localStorage.getItem(BANNER_VISIBILITY_KEY) === "hidden" ? "hidden" : "show");
  renderGmBannerVisibility();
});
renderGmBannerVisibility();
dom.brand.addEventListener("click", async () => {
  if (!campaign) {
    location.href = "index.html";
    return;
  }
  if (!bannerExitEnabled || !await confirmGm({ title: "Exit Campaign?", message: "Return to the main menu?", acceptLabel: "Exit Campaign", danger: true })) return;
  events?.close();
  clearAtbBrowserIdentity();
  location.href = "index.html";
});
window.addEventListener("sa-audio-change",()=>{gmSoundsMuted=window.SAAudioMix.isMuted();updateSoundButton();});
function updateSoundButton() {
  gmSoundsMuted=window.SAAudioMix.isMuted();
  window.SAAudioMix.refreshMute();
  dom.soundToggle.classList.toggle("muted", gmSoundsMuted);
  dom.soundToggle.setAttribute("aria-label", gmSoundsMuted ? "Unmute sounds" : "Mute sounds");
  dom.soundToggle.title = gmSoundsMuted ? "Unmute sounds" : "Mute sounds";
}
dom.soundToggle.addEventListener("click", () => {
  window.SAAudioMix.setMuted(!window.SAAudioMix.isMuted());
  gmSoundsMuted = window.SAAudioMix.isMuted();
  updateSoundButton();
  dom.atbFrame.contentWindow?.postMessage({ type: "sa-gm-sound-muted", muted: gmSoundsMuted }, location.origin);
});
document.querySelector("#gmSettingsToggle")?.addEventListener("click", () => selectGmTab("settings"));
dom.closeStarshipViewer?.addEventListener("click", () => {
  dom.starshipViewer.hidden = true;
  dom.starshipViewerFrame.removeAttribute("src");
  dom.starshipFleet.hidden = false;
});

dom.revealSettingsRoomCode?.addEventListener("click", () => {
  settingsRoomCodeRevealed = !settingsRoomCodeRevealed;
  renderSettings();
});

dom.hideCampaignRoomCode?.addEventListener("change", async () => {
  dom.hideCampaignRoomCode.disabled = true;
  dom.roomCodePrivacyMessage.textContent = "Saving...";
  try {
    const payload = await api("/api/campaign/settings", {
      code,
      token,
      hideRoomCode: dom.hideCampaignRoomCode.checked,
    });
    receiveCampaign(payload.campaign);
    dom.roomCodePrivacyMessage.textContent = dom.hideCampaignRoomCode.checked
      ? "Room Code hidden on GM and player campaign screens."
      : "Room Code visible on campaign screens.";
    dom.roomCodePrivacyMessage.className = "tool-message success";
  } catch (error) {
    dom.roomCodePrivacyMessage.textContent = error.message;
    dom.roomCodePrivacyMessage.className = "tool-message error";
    dom.hideCampaignRoomCode.checked = Boolean(campaign.settings?.hideRoomCode);
  } finally {
    dom.hideCampaignRoomCode.disabled = false;
  }
});
dom.dismissDramaCard?.addEventListener("click", () => {
  window.SADramaNotices.ack(code,"gm",dom.dramaAlert.dataset.eventId);
  delete dom.dramaAlert.dataset.eventId;
  dom.dramaAlert.hidden = true;
  requestAnimationFrame(showNextDramaAlert);
});
function openDramaDeck(){
  if(document.getElementById('gmDramaDeckDialog'))return;
  const dialog=document.createElement('dialog');dialog.id='gmDramaDeckDialog';dialog.className='gm-drama-deck-dialog';dialog.setAttribute('aria-labelledby','gmDramaDeckTitle');
  dialog.innerHTML='<header><h2 id="gmDramaDeckTitle">Drama Deck</h2><strong data-deck-counts></strong><button type="button" data-close>Close</button></header>';
  // Move the canonical panel so its listeners and live updates are shared.
  const panel=dom.dramaDiscardPanel,placeholder=document.createComment('Drama discard panel');panel.before(placeholder);
  const alertPlaceholder=document.createComment('Drama card preview');dom.dramaAlert.before(alertPlaceholder);
  dialog.append(panel,dom.dramaAlert);document.body.append(dialog);
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.addEventListener('cancel',event=>{if(!dom.dramaAlert.hidden){event.preventDefault();dom.dismissDramaCard.click();}});
  dialog.addEventListener('close',()=>{placeholder.replaceWith(panel);alertPlaceholder.replaceWith(dom.dramaAlert);dialog.remove();dom.dramaDeckStatus.focus();},{once:true});
  renderDramaDeckCounts();dialog.showModal();dialog.querySelector('[data-close]').focus();
}
function renderDramaDeckCounts(){const counts=document.querySelector('#gmDramaDeckDialog [data-deck-counts]');if(counts)counts.textContent=`${campaign?.dramaDeck?.drawCount||0} DRAW / ${campaign?.dramaDeck?.discardCount||0} DISCARD`;}
dom.dramaDeckStatus?.addEventListener('click',openDramaDeck);
dom.dramaDiscardList?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-discard-card]");
  if (!button) return;
  const card = campaign?.dramaDeck?.discard?.find((entry) => entry.id === button.dataset.discardCard);
  if (card) openGmDramaCard(card, { byline: `Discard pile: ${card.name}` });
});
let atbFrameResizeObserver = null;

function syncAtbFrameHeight() {
  if (!dom.atbFrame || dom.atbFrame.hidden || !dom.atbFrame.getAttribute("src")) return;
  const frameDocument = dom.atbFrame.contentDocument;
  if (!frameDocument) return;
  const minimum = matchMedia("(max-width: 650px)").matches ? 560 : 700;
  const shell=frameDocument.querySelector('main.shell');
  const height = Math.ceil(Math.max(shell?.getBoundingClientRect().bottom + (frameDocument.defaultView?.scrollY||0) || minimum, minimum));
  if(dom.atbFrame.style.height!==`${height}px`)dom.atbFrame.style.height = `${height}px`;
}

function watchAtbFrameHeight() {
  atbFrameResizeObserver?.disconnect();
  const frameDocument = dom.atbFrame.contentDocument;
  if (!frameDocument) return;
  atbFrameResizeObserver = new ResizeObserver(syncAtbFrameHeight);
  atbFrameResizeObserver.observe(frameDocument.documentElement);
  if (frameDocument.body) atbFrameResizeObserver.observe(frameDocument.body);
  syncAtbFrameHeight();
}

dom.atbFrame.addEventListener("load", () => {
  dom.atbFrame.contentWindow?.postMessage({ type: "sa-gm-sound-muted", muted: gmSoundsMuted }, location.origin);
  requestAnimationFrame(watchAtbFrameHeight);
});
window.addEventListener("resize", syncAtbFrameHeight);
window.addEventListener("message", async (event) => {
  if (event.origin !== location.origin || event.source !== dom.atbFrame.contentWindow) return;
  if (event.data?.type === 'sa-request-campaign-state') {
    dom.atbFrame.contentWindow.postMessage({type:'sa-campaign-state',campaign},location.origin);
    return;
  }
  if (event.data?.type !== "sa-combat-ended") return;
  dom.atbFrame.removeAttribute("src");
  stagedNpcs = [];
  encounterNpcDraft = randomBuiltinNpc();
  await refreshEncounterState().catch(() => null);
  selectGmTab("atb");showEncounterSetup({forceBuilder:true});
  showMessage(dom.message, "Combat ended for the entire campaign. Character and campaign data remain saved.", "success");
});
updateSoundButton();

async function downloadCampaignBackup() {
  if (SHOWCASE_MODE || campaign?.showcase) return false;
  try {
    await saveScript();
    saveEncounterMapDraft();
    await api('/api/campaign/preparation-draft', {code,token,draft:JSON.parse(sessionStorage.getItem(`sa-encounter-map-draft-${code}`)||'null')});
    const backup = await api(`/api/campaign/backup?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`, null, "GET");
    cacheFullCampaignBackup(backup);
    const safeName = campaign.name.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "campaign";
    downloadJson(backup, `${safeName}-${campaign.code}.sa2campaign`);
    showMessage(dom.message, "Campaign synchronized and backed up to this computer.", "success");
    return true;
  } catch (error) {
    showMessage(dom.message, error.message, "error");
    return false;
  }
}

dom.saveCampaignBackup.addEventListener("click", downloadCampaignBackup);
const settingsSave=document.getElementById("settingsSaveCampaign");settingsSave.className=dom.saveCampaignBackup.className;settingsSave.textContent=dom.saveCampaignBackup.textContent;settingsSave.addEventListener("click",downloadCampaignBackup);
document.getElementById("loadCampaignSave").onclick=()=>dom.restoreOpenCampaignFile.click();

dom.restoreOpenCampaignFile.addEventListener("change", async () => {
  try {
    const selectedFile=dom.restoreOpenCampaignFile.files?.[0];if(!selectedFile)return;const backup=JSON.parse(await selectedFile.text());if(!['spaceship-architect-campaign','spaceship-architect-adventure'].includes(backup.format))throw Error('Choose a Campaign or Adventure Module file.');
    if (!await confirmGm({ title: "Load Campaign/Adventure?", message: "Leave the current game and open this Campaign Save or Adventure Module? Save your current campaign first if you want a backup.", acceptLabel: "Load Campaign/Adventure", danger: true })) return;
    // Validate/load the new file before closing the old room, so a bad file cannot strand players.
    if(backup.format==='spaceship-architect-adventure'&&backup.version===2)await window.SAModuleCache.put(backup);
    const payload = await window.SARoomV03.api('load', {backup,choice:'replace'});
    sessionStorage.removeItem(`sa-encounter-map-draft-${code}`);
    if (payload.campaign.code !== code && campaign.interfaceVersion==='0.3') await window.SARoomV03.api('close',{code,token});
    localStorage.setItem('sa-gm-token-'+payload.campaign.code,payload.token);
    localStorage.setItem('sa-current-campaign-code',payload.campaign.code);
    await window.SABrowserStorage.flush();
    location.href='gm.html?campaign='+payload.campaign.code;
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  } finally {
    dom.restoreOpenCampaignFile.value = "";
  }
});

dom.deleteCampaign.addEventListener("click", async () => {
  const typedName = await promptGm({
    title: "Delete Campaign",
    message: `Type the campaign name exactly to continue:\n${campaign.name}`,
    inputLabel: "Campaign Name",
    requiredValue: campaign.name,
    acceptLabel: "Continue",
    danger: true,
  });
  if (typedName === null) return;
  let gmCode=null;
  if(campaign.interfaceVersion!=='0.3'){
    gmCode=await promptGm({title:'Confirm GM Code',message:'Enter the GM Code to permanently delete this campaign.',inputLabel:'GM Code',acceptLabel:'Continue',danger:true});
    if(gmCode===null)return;
  }
  if (!await confirmGm({ title: "Permanently Delete Campaign?", message: "Permanently delete this hosted campaign, including its characters, ships, notes, maps, and encounter? Save the Campaign first if you want to recover it. Close Room instead to stop play without deleting data.", acceptLabel: "Delete Campaign", danger: true })) return;
  try {
    await api("/api/campaign/delete", { code, token, campaignName: typedName, gmCode });
    localStorage.removeItem(tokenKey(code));
    localStorage.removeItem("sa-current-campaign-code");
    clearAtbBrowserIdentity();
    location.href = "index.html";
  } catch (error) {
    showMessage(dom.message, error.message, "error");
  }
});

builtinNpcTemplates = await fetch("data/npc-templates.json").then((response) => response.json()).catch(() => [NPC_BLANK]);
populateRulesControls();
renderScriptEditor("");
const initialCode = new URLSearchParams(location.search).get("campaign")?.toUpperCase() || (!SHOWCASE_MODE ? localStorage.getItem("sa-current-campaign-code") : "") || "";
if (initialCode) {
  const savedToken = (SHOWCASE_MODE ? sessionStorage : localStorage).getItem(tokenKey(initialCode)) || "";
  if (savedToken) {
    dom.code.value = initialCode;
    code = initialCode;
    token = savedToken;
    refreshCampaign().then(() => {
      if (campaign?.role === "gm") {
        openWorkspace(campaign, token);
        if (new URLSearchParams(location.search).get("showcase") === "1") {
          selectGmTab(sessionStorage.getItem(`sa-gm-tab-${code}`)||(SHOWCASE_MODE?sessionStorage.getItem(`sa-explore-tab-${code}-gm`):null)||(campaign?.combatActive?'atb':'script'));
        }
      }
    }).catch(async error => {showMessage(dom.message,error.message,'error');if(error.status===404){const backup=await window.SACampaignRecovery?.get(initialCode);if(backup)await window.SARoomV03.loadFile(backup);}else if(!error.status){window.setTimeout(()=>location.reload(),5000);}}).finally(()=>window.SAViewReady?.());
  } else {
    window.SAViewReady?.();
  }
} else {
  window.SAViewReady?.();
}

const mineralNameSelect = document.getElementById('giveMineralsName');
const mineralCatalog = window.SASpaceObjects.minerals;
const mineralNames = new Set(mineralCatalog.map(name => window.SAFabrication.resolveMineralName(name, mineralCatalog)));
for (const name of mineralNames) mineralNameSelect.add(new Option(name, name));

let mineralSubmission=null;
document.getElementById('giveMineralsForm').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget,button=form.querySelector('button'),status=document.getElementById('giveMineralsStatus');if(button.disabled)return;
  if (!mineralNameSelect.value) { mineralNameSelect.reportValidity(); return; }
  const body={starshipId:document.getElementById('giveMineralsShip').value,grantMineral:mineralNameSelect.value,quantity:Number(document.getElementById('giveMineralsQuantity').value)};
  if(!mineralSubmission||JSON.stringify(mineralSubmission.body)!==JSON.stringify(body))mineralSubmission={body,requestId:crypto.randomUUID()};
  button.disabled=true;
  try{
    const result=await api('/api/campaign/starship/resources',{code,token,...body,requestId:mineralSubmission.requestId});
    campaign=result.campaign;
    mineralSubmission=null;
    status.textContent=result.alreadyRecorded?'This stock transaction was already recorded.':`Added ${result.mineralGrant.quantity} ${result.mineralGrant.name} to ship stores.`;
    renderCampaign();
  }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
});

window.addEventListener("message",event=>{if(event.origin!==location.origin||event.source!==dom.starshipEditorFrame?.contentWindow||event.data?.type!=="sa-ship-editor-exit")return;void closeCampaignStarshipEditor();showMessage(dom.message,event.data.message||"Ship editor closed.","success");});

function notifyPromptResults(next){
 const entries=(next.rollRequests||[]).flatMap(request=>Object.entries(request.results||{}).map(([id,result])=>({key:request.id+':'+id,request,id,result})));
 for(const entry of entries){
  if(entry.result.cancelled||entry.result.gmNotification)continue;
  const person=next.characters.find(c=>c.id===entry.id);
  window.SAResultFeedback?.push(`prompt:${next.code}:${entry.key}`,`${characterName(person)} — Roll result`,`${entry.request.attribute}${entry.request.skill?' + '+entry.request.skill:''}: ${entry.result.score}${entry.result.outcome?' · '+entry.result.outcome:''}`,{topLayer:true,reputation:entry.result.reputation,allowOutsideCombat:true,dice:window.SARollDisplay.campaignDice(entry.result),promptResult:{score:entry.result.score,outcome:entry.result.outcome||'Result'},onResolve:action=>api('/api/campaign/roll/notification',{code:next.code,token,requestId:entry.request.id,characterId:entry.id,action}),details:`${entry.request.attribute} + ${entry.request.skill||'—'}\nResult: ${entry.result.score}\nDifficulty: ${entry.request.difficulty??'None'}\nOutcome: ${entry.result.outcome||'—'}\n${campaignCalculationDetails(entry.result)}`});
 }
}

document.addEventListener('change',event=>{
 if(!event.target.matches('[data-starship-crew],[data-starship-npc-crew]'))return;
 const host=event.target.closest('[data-crew-campaign-tools],.gm-starship-card')||event.target.parentElement.parentElement.parentElement.parentElement;
 for(const button of host.querySelectorAll('[data-save-starship-crew]'))button.classList.add('assignments-dirty');
});

const recoverEncounterButton=document.createElement('button');recoverEncounterButton.textContent='Choose Earlier Checkpoint';recoverEncounterButton.type='button';dom.resumeEncounter.parentElement.append(recoverEncounterButton);
recoverEncounterButton.onclick=async()=>{try{
 await refreshEncounterState();const result=await api(`/api/campaign/checkpoints?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`,null,'GET');
 const dialog=document.createElement('dialog');dialog.style.cssText='max-width:700px;width:90vw;background:#102532;color:#fff;padding:24px';
 const title=document.createElement('h2');title.textContent='Recovery checkpoints — '+campaign.name;dialog.append(title);
 for(const checkpoint of result.checkpoints){const button=document.createElement('button');button.style.cssText='display:block;margin:10px 0;width:100%';button.textContent=new Date(checkpoint.at).toLocaleString()+' — '+checkpoint.reason;button.onclick=async()=>{dialog.close();const typed=await promptGm({title:'Restore Combat Checkpoint?',message:'The current state will be backed up first. Type '+campaign.name+' to confirm.',inputLabel:'Campaign name',requiredValue:campaign.name,acceptLabel:'Restore Checkpoint',danger:true});if(typed!==campaign.name){dialog.showModal();return;}try{await api('/api/campaign/checkpoint/restore',{code,token,checkpointId:checkpoint.id,confirmCampaignName:typed,expectedEncounterId:encounterState?.encounterId});dialog.close();location.reload();}catch(e){showMessage(dom.message,e.message,'error');}};dialog.append(button);}
 if(!result.checkpoints.length){const p=document.createElement('p');p.textContent='No checkpoints have been created yet.';dialog.append(p);}
 const close=document.createElement('button');close.textContent='Close';close.onclick=()=>dialog.close();dialog.append(close);dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();
 }catch(e){showMessage(dom.message,e.message,'error');}};

const recoveryGroup=document.querySelector('.arena-file-actions');recoveryGroup?.prepend(recoverEncounterButton);document.getElementById('restoreLastCombat').textContent='Restore Latest';
const recoveryOrigin=document.createComment('GM recovery toolbar origin');recoveryGroup.before(recoveryOrigin);
function mountCombatRecovery(target){
  if(!target||dom.atbLive.hidden||target.ownerDocument!==dom.atbFrame.contentDocument||!target.matches('.paired-combat-recovery'))return;
  if(recoveryGroup.parentElement!==target)target.append(recoveryGroup);
}
function restoreCombatRecovery(ownerDocument){
  if(ownerDocument&&recoveryGroup.ownerDocument!==ownerDocument)return;
  recoveryOrigin.after(recoveryGroup);
}
window.SACombatRecoveryLayout={mount:mountCombatRecovery,restore:restoreCombatRecovery};


// Loading a saved system is an explicit replacement of the preparation map, not a draft merge.
window.addEventListener("sa-open-system",event=>{if(!event.detail||event.detail.code!==code)return;receiveCampaign(event.detail);encounterObjects=structuredClone(event.detail.spaceObjects||[]);encounterObjectBaseline=structuredClone(encounterObjects);encounterPositions=[];encounterPositionDraft=[];encounterDistances=[];saveEncounterMapDraft();renderEncounterBuilder();});

// Reuse the preparation draft, preserving all choices when returning to Campaign.
document.getElementById('saveCombatPreparation').onclick=()=>{saveEncounterMapDraft();selectGmTab('campaign');};
const promptTools=document.querySelector('#promptTab .tool-grid'),rollForm=document.querySelector('#rollPromptForm');
if(promptTools&&rollForm)promptTools.prepend(rollForm);
function renderArenaEditor(){
  const host=document.querySelector('#surfaceArenaEditor');if(!host)return;
  host.hidden=encounterMode!=='surface';document.querySelector('#prepareFog').checked=!!encounterFog.enabled;
  if(host.hidden)return;
  const units=[...(campaign?.characters||[]).filter(c=>selectedEncounterCharacters.has(c.id)).map(c=>({id:c.id,characterName:characterName(c),color:c.character?.presentation?.atbColor,raceId:c.character?.identity?.raceId,raceType:c.character?.identity?.raceType,iconRace:c.character?.presentation?.iconRace,iconVariant:c.character?.presentation?.iconVariant})),...stagedNpcs.map(n=>({...n,characterName:n.name}))];
  for(const unit of units){if(!encounterArena.floors.includes(encounterArena.spawns[unit.id])){const used=new Set(Object.values(encounterArena.spawns));const square=encounterArena.floors.find(n=>!used.has(n));if(square!==undefined)encounterArena.spawns[unit.id]=square;}}
  window.SAArenaUI.editor(host,{arena:encounterArena,units,onChange:a=>{encounterArena=a;saveEncounterMapDraft();updateSurfaceStartLabels();}});
}
document.querySelector('#prepareFog').addEventListener('change',event=>{encounterFog.enabled=event.target.checked;saveEncounterMapDraft();});
document.querySelector('#saveArenaFile').addEventListener('click',async event=>{
 const button=event.currentTarget;button.disabled=true;
 try{
  if(dom.encounterBuilder.hidden&&encounterState?.units?.length){const current=await api(`/api/state?room=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}`,null,'GET'),payload=window.SAArenaFiles.fromEncounter(current);downloadJson(payload,`${payload.mode}-arena.sa2arena`);showMessage(dom.encounterStatus,'Current arena saved as a fresh setup. Timers, damage and exploration memory are excluded.','success');return;}
  let ships=encounterMode==='starship'?(campaign.starships||[]).filter(s=>selectedEncounterStarships.has(s.id)):[];
  if(encounterMode==='starship'&&!ships.length)throw Error('Select at least one ship before saving this starship arena.');
  if(ships.some(s=>s.lazyLayout))ships=(await api('/api/campaign/starship/details',{code,token,ids:ships.map(s=>s.id)})).starships;
  const pcs=campaign.characters.filter(c=>selectedEncounterCharacters.has(c.id)).map(c=>({sourceId:c.id,name:characterName(c),shipId:encounterLocations.get(c.id)||defaultDeployment(c)}));
  const starting=new Map(arenaStartingLocations);
  for(const pc of pcs){const ship=ships.find(s=>s.id===pc.shipId),loc=ship?.characterLocations?.[pc.sourceId];if(!starting.has(pc.sourceId)&&loc)starting.set(pc.sourceId,{...loc,starshipId:ship.id});}
  const payload=window.SAArenaFiles.create({mode:encounterMode,arena:encounterArena,fog:encounterFog,ships,npcs:stagedNpcs,pcs,positions:encounterPositions,objects:encounterObjects,startingLocations:[...starting]});
  downloadJson(payload,`${encounterMode}-arena.sa2arena`);showMessage(dom.encounterStatus,'Arena saved. Encounter progress and exploration memory are excluded.','success');
 }catch(error){showMessage(dom.encounterStatus,error.message,'error');}finally{button.disabled=false;}
});
document.querySelector('#loadArenaFile').addEventListener('click',()=>document.querySelector('#arenaFileInput').click());
function chooseArenaAssignments(file){return new Promise(resolve=>{
 const view=document.createElement('dialog');view.className='arena-import-dialog';view.innerHTML=`<h2>Load ${file.mode==='surface'?'Surface':'Starship'} Arena</h2><p>${file.ships.length} ships · ${file.npcs.length} NPCs · ${file.pcs.length} PC starting slots. This replaces the preparation draft; the active encounter stays intact until you explicitly begin a new encounter.</p><p>Saved ships are imported as new copies with no assigned crew. Existing characters and ships are preserved.</p>${file.pcs.map((slot,index)=>`<label>${escapeHtml(slot.name)}<select data-arena-slot="${index}"><option value="">Leave unassigned</option>${campaign.characters.filter(c=>c.approved!==false).map(c=>`<option value="${escapeHtml(c.id)}" ${c.id===slot.sourceId?'selected':''}>${escapeHtml(characterName(c))}</option>`).join('')}</select></label>`).join('')}<p data-error class="arena-error"></p><footer><button type="button" data-cancel>Cancel</button><button type="button" data-load>Load Arena</button></footer>`;
 view.querySelector('[data-cancel]').onclick=()=>view.close();view.querySelector('[data-load]').onclick=()=>{const pairs=[...view.querySelectorAll('[data-arena-slot]')].map(s=>[file.pcs[Number(s.dataset.arenaSlot)].sourceId,s.value]),chosen=pairs.map(p=>p[1]).filter(Boolean);if(new Set(chosen).size!==chosen.length){view.querySelector('[data-error]').textContent='Assign each PC to only one starting slot.';return;}view.assignments=pairs;view.close();};view.onclose=()=>{const result=view.assignments||null;view.remove();resolve(result);};document.body.append(view);view.showModal();
});}
document.querySelector('#arenaFileInput').addEventListener('change',async event=>{
 const file=event.target.files?.[0];event.target.value='';if(!file)return;
 const button=document.querySelector('#loadArenaFile');button.disabled=true;
 try{
  if(file.size>10*1024*1024)throw Error('Arena files must be smaller than 10 MB.');
  await loadArenaData(JSON.parse(await file.text()));
 }catch(error){showMessage(dom.encounterStatus,error.message||'The arena file could not be loaded.','error');}finally{button.disabled=false;}
});
async function loadArenaData(file){return window.SAContentUI.load(file,{fileName:'Encounter.sa2arena'});}

async function refreshCombatSaveStatus(){
  const label=dom.combatSaveStatus;
  if(!code||!token){label.hidden=true;return null;}
  label.hidden=false;
  const requestedCode=code,requestedToken=token;
  try{const result=await api(`/api/campaign/checkpoints?code=${encodeURIComponent(code)}&token=${encodeURIComponent(token)}&latestOnly=1`,null,'GET');
    if(code!==requestedCode||token!==requestedToken)return null;
    const latest=result.checkpoints[0];label.textContent=latest?'Last combat save: '+new Date(latest.at).toLocaleString():'No combat save yet. Saves begin when combat is prepared.';return latest;
  }catch{if(code===requestedCode&&token===requestedToken)label.textContent='Unable to check combat saves. Retry when the connection returns.';return null;}
}
setInterval(()=>{if(!document.hidden&&campaign)void refreshCombatSaveStatus();},15000);
document.getElementById('restoreLastCombat').onclick=async function(){
  if(this.disabled)return;this.disabled=true;
  try{const latest=await refreshCombatSaveStatus();if(!latest)return;
    await refreshEncounterState();
    if(!await confirmGm({title:'Restore Last Combat State?',message:`Restore the combat save from ${new Date(latest.at).toLocaleString()}? The current campaign state will be backed up first. Combat will return paused.`,acceptLabel:'Restore Combat'}))return;
    await api('/api/campaign/checkpoint/restore',{code,token,checkpointId:latest.id,confirmCampaignName:campaign.name,expectedEncounterId:encounterState?.encounterId});
    sessionStorage.setItem(`sa-live-combat-${code}`,'1');sessionStorage.setItem('sa-gm-tab','atb');
    await refreshCampaign();await refreshEncounterState();selectGmTab('atb');showEncounterLive();dom.atbFrame.contentWindow?.location.reload();
    await refreshCombatSaveStatus();
  }catch(error){showMessage(dom.message,error.message,'error');}finally{this.disabled=false;}
};

function surfaceStartLabel(id){const square=encounterArena.spawns[id];return Number.isInteger(square)?`Starting Location: Row ${Math.floor(square/encounterArena.width)+1}, Column ${square%encounterArena.width+1}`:'Choose Starting Location';}
function surfaceStartButton(id,name,enabled){return `<button type="button" data-surface-start="${escapeHtml(id)}" aria-label="Choose starting location for ${escapeHtml(name)}" ${enabled?'':'disabled'}>${surfaceStartLabel(id)}</button>`;}
function updateSurfaceStartLabels(){document.querySelectorAll('[data-surface-start]').forEach(b=>b.textContent=surfaceStartLabel(b.dataset.surfaceStart));}
document.getElementById('atbSetup').addEventListener('click',event=>{const button=event.target.closest('[data-surface-start]');if(!button)return;event.preventDefault();event.stopPropagation();const host=document.getElementById('surfaceArenaEditor');window.SAArenaUI.beginPlacement(host,button.dataset.surfaceStart);});

function saveLocalFile(value,name){if(window.SAModuleAuthor?.enabled())return window.SAModuleAuthor.save(value,name);const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.getElementById('saveStoryFile').onclick=async()=>{try{await saveScript();saveLocalFile(window.SAStoryFiles.create(campaign),'Story Console.sa2story');}catch(error){showMessage(dom.message,error.message,'error');}};
document.getElementById('loadStoryFile').onclick=()=>{const input=document.createElement('input');input.type='file';input.accept='.sa2story,.json';input.onchange=async()=>{try{const file=JSON.parse(await input.files[0].text());window.SAStoryFiles.parse(file);if(!await confirmGm({title:'Load Story Console?',message:'Replace the current chapters and saved story commands with this file? Existing campaign shops remain available.',acceptLabel:'Load Story Console'}))return;await saveScript();await api('/api/campaign/script/import',{code,token,file});activeScriptChapterId='';scriptDirty=false;lastScriptRange=null;await refreshCampaign();renderScriptEditor(activeScriptChapter()?.script||'');}catch(error){showMessage(dom.message,error.message,'error');}};input.click();};
document.addEventListener('sa-insert-shop-keyword',event=>{dom.script.append(document.createTextNode((scriptSource()?'\n':'')+'::Shop:'+event.detail.id+'::'));dom.script.dispatchEvent(new Event('input',{bubbles:true}));renderScriptEditor(scriptSource());placeScriptCaretAtEnd();});

document.getElementById('saveCharacterRoster').onclick=()=>saveLocalFile({format:'sa2roster',version:1,characters:(campaign.characters||[]).map(r=>{const c=structuredClone(r.character);delete c.access;delete c.campaignLink;return c;}),npcs:[...(campaign.npcTemplates||[]),...(campaign.npcRoster||[]).filter(n=>!(campaign.npcTemplates||[]).some(t=>t.id===n.templateId)).map(n=>({...n,name:n.characterName||n.name,heldWeaponId:(n.weapons||[]).find(w=>w.inventoryId===n.heldWeaponId)?.weaponId||'unarmed'}))]},'Character Roster.sa2roster');
document.getElementById('loadCharacterRoster').onclick=()=>window.SAContentUI.chooseLoad('roster');


function organizeGmTools(){
 const grid=document.querySelector('#promptTab .tool-grid');if(!grid)return;
 const groups=[['interaction','Player Interaction',['#rollPromptForm']],['supplies','Rewards & Supplies',['#awardForm','.restore-tool-card','#giveMineralsForm','.recharge-tool-card']],['campaign','Campaign Tools',['.time-tool-card','#libraryEntryForm','[data-gm-library]','#gmDramaDiscardPanel']]];
 for(const [key,title,selectors]of groups){let group=grid.querySelector('[data-tool-group="'+key+'"]');if(!group){group=document.createElement('section');group.dataset.toolGroup=key;group.innerHTML='<h2>'+title+'</h2>';grid.append(group);}
  for(const selector of selectors){const card=grid.querySelector(selector);if(!card||group.contains(card))continue;const details=document.createElement('details'),summary=document.createElement('summary'),heading=card.querySelector('h3');summary.textContent=heading?.textContent||'Tools';details.className='gm-tool-section';const memory='sa-tool-section-'+selector;details.open=localStorage.getItem(memory)!=='closed';details.ontoggle=()=>localStorage.setItem(memory,details.open?'open':'closed');details.append(summary,card);group.append(details);}
 }
}
window.SAOrganizeGmTools=organizeGmTools;organizeGmTools();
const scriptPanel=document.querySelector('#scriptTab'),scriptTools=document.createElement('div');scriptTools.className='script-tools-column';scriptPanel.prepend(scriptTools);
for(const selector of ['#conditionalActionForm','#scriptCommandBuilder'])scriptTools.append(document.querySelector(selector));
const organizeScript=()=>{for(const node of [...scriptPanel.children])if(node.tagName==='BUTTON'||node.id==='scriptShops')scriptTools.insertBefore(node,document.querySelector('#scriptCommandBuilder'));};organizeScript();new MutationObserver(organizeScript).observe(scriptPanel,{childList:true});

document.addEventListener('click',async e=>{const b=e.target.closest('[data-surface-decision]');if(!b)return;b.disabled=true;try{const result=await api('/api/campaign/v03/starmap',{code,token,kind:'planetTravelDecision',requestId:b.dataset.requestId,approve:b.dataset.surfaceDecision==='approve',receipt:crypto.randomUUID()});if(result.campaign)receiveCampaign(result.campaign);}catch(error){b.closest('article').querySelector('p').textContent=error.message;}finally{b.disabled=false;}});
window.addEventListener('sa-campaign-travel-focus',()=>{document.getElementById('gmMailDialog')?.close();document.querySelector('[data-tab="campaign"]')?.click();});

window.SAGmLocationFiles={async load(kind,file){return window.SAContentUI.load(file);}};
window.SAContentUI.setup({
 state:()=>campaign,
 send:(action,body)=>api('/api/campaign/content/'+action,{code,token,...body}),
 receive:receiveCampaign,
 beforeLoad:()=>saveScript(),
 confirm:(title,message)=>confirmGm({title,message,acceptLabel:'Confirm'}),
 assignArena:file=>chooseArenaAssignments(window.SAArenaFiles.parse(file)),
 story:async id=>{activeScriptChapterId=id;scriptDirty=false;lastScriptRange=null;selectGmTab('script');renderScriptEditor(activeScriptChapter()?.script||'');},
 shop:()=>selectGmTab('shop'),
 arena:()=>{sessionStorage.removeItem('sa-encounter-map-draft-'+code);restoreEncounterMapDraft();showEncounterSetup({forceBuilder:true,explicit:true});},
 insert:raw=>{dom.script.focus();const range=lastScriptRange;if(range&&dom.script.contains(range.commonAncestorContainer)){range.deleteContents();range.insertNode(document.createTextNode(raw));}else dom.script.append(document.createTextNode((scriptSource()?'\n':'')+raw));dom.script.dispatchEvent(new Event('input',{bubbles:true}));renderScriptEditor(scriptSource());placeScriptCaretAtEnd();}
});

document.getElementById('restorePcResources')?.addEventListener('click',async function(){
 if(!selectedTargets.size){showMessage(dom.message,'Select one or more PCs.','error');return;}
 this.disabled=true;try{const payload=await api('/api/campaign/character/restore-resources',{code,token,targetIds:[...selectedTargets],hp:Number(document.getElementById('restorePcHp').value),exertion:Number(document.getElementById('restorePcExertion').value),full:document.getElementById('restorePcFull').checked,requestId:crypto.randomUUID()});receiveCampaign(payload.campaign);showMessage(dom.message,'Selected PCs’ resources restored.','success');}catch(error){showMessage(dom.message,error.message,'error');}finally{this.disabled=false;}
});

window.SAUniverseUI.setup({state:()=>campaign,send:body=>api('/api/campaign/universe',{code,token,...body}),receive:receiveCampaign,confirm:(title,message)=>confirmGm({title,message,acceptLabel:'Confirm'})});

// Additional entry points reuse the existing campaign NPC editor and ship import API.
document.getElementById('addCampaignNpc').onclick=()=>{startCampaignNpc();dom.premadeNpcEditor.scrollIntoView({block:'center'});};
document.getElementById('loadCampaignStarship').onclick=()=>document.getElementById('campaignStarshipFile').click();
document.getElementById('campaignStarshipFile').onchange=async event=>{
 const input=event.target,file=input.files?.[0];if(!file)return;
 const button=document.getElementById('loadCampaignStarship');button.disabled=true;
 try{
  const data=JSON.parse(await file.text()),source=data.format==='spaceship-architect-2e-starship'?data.starship:data;
  if(!source?.confirmedOnce||!Array.isArray(source.gridCells))throw Error('Choose a confirmed Spaceship Architect starship file.');
  if(!await confirmGm({title:'Load Starship?',message:`Add ${source.title||'this starship'} to this campaign as a GM-controlled ship? You can change its control and assign crew in the fleet.`,acceptLabel:'Load Starship'}))return;
  const starship={...structuredClone(source),id:crypto.randomUUID(),campaignLink:null,crewCharacterIds:[],crewNpcUnitIds:[],crewmemberNames:[]};
  await api('/api/campaign/starship/link',{code,token,controlType:'gm',starship});await refreshCampaign();
  showMessage(dom.message,'Starship added to the campaign fleet.','success');
 }catch(error){showMessage(dom.message,error.message,'error');}
 finally{button.disabled=false;input.value='';}
};
