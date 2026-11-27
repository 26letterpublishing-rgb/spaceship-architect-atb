(function initializeShipMapCore(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.SAShipMap = api;
}(typeof window !== "undefined" ? window : null, function createShipMapCore() {
  const ASSET_VERSION = "20260911-pilot-web-assets-1";
  const GRID_SIZE = 20;
  const HULL_COST = 1000;
  const floorFinishes = Object.freeze({
    bathroom: ['Bathroom', 'Spaceship-Architect-Bathroom-Tile.png'],
    'living-quarters': ['Living Quarters', 'Spaceship-Architect-Living-Quarters-Tile.png'],
    'rusty-hallway': ['Rusty Hallway', 'Rusty-Hallway.png'],
    'decoration-1': ['Decoration 1', 'Decoration-01.png'],
    'decoration-2': ['Decoration 2', 'Decoration-02.png'],
    'pristine-hallway': ['Pristine Hallway', 'Pristine-Hallway.png'],
    steampunk: ['Steampunk', 'Steampunk-Hallway.png'],
    hydroponic: ['Hydroponic', 'Hydroponic-Walkway.png'],
    hazard: ['Hazard', 'Hazard-Strip-Hallway.png'],
    'alien-glass': ['Alien Glass', 'Alien-Glass-Hallway.png']
  });
  function floorFinishImage(ship, square) {
    const id = ship.floorFinishes?.[square];
    return typeof id === 'string' && Object.hasOwn(floorFinishes, id) ? floorFinishes[id][1] : null;
  }
  function savedFloorFinishes(ship) {
    if (!ship?.floorFinishes) return undefined;
    const finishes = {};
    for (const square of ship.gridCells || []) {
      if (Number.isInteger(square) && floorFinishImage(ship, square)) finishes[square] = ship.floorFinishes[square];
    }
    return Object.keys(finishes).length ? finishes : undefined;
  }
  const cardinal = value => [0,90,180,270].includes(value);
  // Legacy artwork is not rewritten. Only unanimous explicit legacy facing is
  // used to orient its displayed floorplan; ambiguous old designs default UP.
  function shipDirection(record) {
    const ship=record?.ship||record||{};
    if(cardinal(ship.shipDirection))return ship.shipDirection;
    const directions=[ship.thrusterDirection,...(ship.sicInventory||[]).filter(i=>definition(i.type).weapon).map(i=>i.weaponFacing)].filter(cardinal);
    return directions.length&&directions.every(n=>n===directions[0])?directions[0]:0;
  }
  function shipRotation(record) {const ship=record?.ship||record||{};return cardinal(ship.shipRotation)?ship.shipRotation:0;}
  function shipViewKey(record,key) {
    const arrows=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'],letters=['w','d','s','a'];
    const keys=arrows.includes(key)?arrows:letters,index=keys.indexOf(String(key).toLowerCase());
    const selected=keys===arrows?arrows.indexOf(key):index;
    return selected<0?key:keys[(selected-shipRotation(record)/90+4)%4];
  }
  function displayRotation(record, facing) { return ((cardinal(facing)?facing:0)-shipDirection(record)+shipRotation(record)+360)%360; }
  // Coordinates are in canonical cell units. Rotation never changes saved cells.
  function orientPoint(x,y,width,height,rotation,inverse=false) {
    switch(rotation){
      case 90:return inverse?{x:y,y:height-x}:{x:height-y,y:x};
      case 180:return {x:width-x,y:height-y};
      case 270:return inverse?{x:width-y,y:x}:{x:y,y:width-x};
      default:return {x,y};
    }
  }
  const SIDES = Object.freeze([
    { name: "top", offset: -GRID_SIZE, valid: (square) => square >= GRID_SIZE },
    { name: "right", offset: 1, valid: (square) => square % GRID_SIZE < GRID_SIZE - 1 },
    { name: "bottom", offset: GRID_SIZE, valid: (square) => square < GRID_SIZE * 59 },
    { name: "left", offset: -1, valid: (square) => square % GRID_SIZE > 0 },
  ]);
  const image = (filename) => `${filename}?v=${ASSET_VERSION}`;
  const catalog = {
    "lock-on-1": { name:"Lock-On System 1", width:1, height:1, label:"LO 1", color:"#9d7138", image:image("lock-on-1-floor-plan.png"), lockOn:true, tier:1, energyCost:1, price:560, security:1, crafting:"Paradon, 6 hrs", threshold:3, cardNumber:"A-37", output:0, stations:[] },
    "cockpit-1": { name: "Cockpit 1", width: 1, height: 1, label: "CP 1", color: "#346f91", image: image("cockpit-1-floor-plan.png"), shipControl: true, bridge: true, edge: true, energyCost: 1, price: 750, security: 4, crafting: "Transpherion, 4 hrs", threshold: 20, cardNumber: "A-1", output: 0, stations: [{x:0,y:0,mesh:0}] },
    "rapid-laser-1": { name: "Rapid Laser 1", width: 1, height: 1, label: "RL 1", color: "#88dfff", image: image("rapid-laser-1-sprite.png"), sprite: "rapid-laser-1-sprite.png", exterior: true, weapon: true, tier: 1, energyCost: 1, price: 450, security: 1, crafting: "Crystilium, 4 hrs", threshold: 4, cardNumber: "A-100", output: 0, stations: [] },
    "exhaust-thruster-1": { name: "Exhaust Thruster 1", width: 1, height: 1, label: "ET 1", color: "#568da4", image: image("exhaust-thruster-1-graphic.png"), exterior: true, thruster: true, impulseBonus: 1, exhaust: -2, energyCost: 2, price: 200, security: 2, crafting: "Dianium, 2 hrs", threshold: 10, cardNumber: "A-23", output: 0, stations: [] },
    "en-engine-1": { width: 1, height: 1, label: "EN 1", color: "#2d873b", image: image("en-engine-1-floor-plan.png"), output: 5, stations: [{ x: 0, y: 0, mesh: 1 }] },
    "en-engine-2": { width: 2, height: 2, label: "EN 2", color: "#2d873b", image: image("en-engine-2-floor-plan.png"), output: 13, stations: [{ x: 0, y: 0, mesh: 1 }, { x: 1, y: 1, mesh: 7 }] },
    "en-engine-3": { width: 3, height: 3, label: "EN 3", color: "#2d873b", image: image("en-engine-3-floor-plan.png"), output: 29, stations: [{ x: 1, y: 0, mesh: 1 }, { x: 1, y: 2, mesh: 7 }] },
    "en-engine-4": { width: 4, height: 4, label: "EN 4", color: "#2d873b", image: image("en-engine-4-floor-plan.png"), output: 50, stations: [{ x: 1, y: 0, mesh: 1 }, { x: 3, y: 1, mesh: 5 }, { x: 1, y: 3, mesh: 7 }] },
    "en-engine-5": { width: 5, height: 5, label: "EN 5", color: "#2d873b", image: image("en-engine-5-floor-plan.png"), output: 77, stations: [{ x: 2, y: 0, mesh: 1 }, { x: 4, y: 2, mesh: 5 }, { x: 2, y: 4, mesh: 7 }] },
    "en-engine-6": { width: 6, height: 6, label: "EN 6", color: "#2d873b", image: image("en-engine-6-floor-plan.png"), output: 110, stations: [{ x: 2, y: 0, mesh: 1 }, { x: 5, y: 2, mesh: 5 }, { x: 3, y: 5, mesh: 7 }, { x: 0, y: 3, mesh: 3 }] },
    "life-support": { name: "Life Support", utility: "life-support", crafting:"Mirium, 6 hrs", width: 2, height: 2, label: "LIFE", color: "#16788a", image: image("life-support-floor-plan.png"), energyCost: 2, price: 1500, threshold:18, output: 0, stations: [{x:0,y:0,mesh:0}] },
    "nutritional-supplement": { name: "Nut Supplement", utility: "nutrition", crafting:"Paradon, 5 hrs", width: 1, height: 1, label: "NUT.", color: "#197a6f", image: image("nutritional-supplement-floor-plan.png"), energyCost: 3, price: 850, threshold:10, output: 0, stations: [{x:0,y:0,mesh:0}] },
    "decent-hover": { name:"Decent (Hover)", landing:"hover", multiMount:4, exterior:true, width:1, height:1, label:"HOVER", color:"#8acdbc", image:image("sic-art-decent-hover.webp"), sprite:"sic-art-decent-hover.webp", price:5375, energyCost:5, security:4, threshold:12, crafting:"Endernium, 2 days", cardNumber:"A-28", hullLimit:450, output:0, stations:[] },
    "decent-aerofoil": { name:"Decent (Aerofoil)", landing:"aerofoil", hullSystem:true, width:0, height:0, label:"WINGS", color:"#c4b777", image:image("sic-art-decent-aerofoil.webp"), price:675, energyCost:0, security:4, threshold:25, crafting:"Crystilium, 5 hrs", cardNumber:"A-27", hullLimit:200, output:0, stations:[] },
  };

  catalog['sensor-lure']={name:'Sensor Lure / Illusion',utility:'illusion',illusion:true,width:2,height:2,label:'ILLUSION',color:'#ad82d8',image:image('illusion-floor.webp'),cardArt:'illusion-card.webp',price:65000,energyCost:4,security:4,threshold:16,crafting:'Infinium, 10 days',cardNumber:'B-74',skill:'Sensor Systems',output:0,stations:[{x:0,y:1,mesh:6}]};
  catalog['security-droid']={name:'Security Droid',utility:'security-droid',securityDroid:true,bridgeAddon:true,hullSystem:true,width:0,height:0,label:'DROID',color:'#d8ae62',image:image('security-droid-card.webp'),cardArt:'security-droid-card.webp',price:4000,energyCost:2,security:5,threshold:null,impairmentImmune:true,crafting:'Necronium, 1 day',cardNumber:'B-73',skill:'Computer Systems',output:0,stations:[]};
  catalog['remote-controller']={name:'Remote Controller',utility:'remote-controller',remoteController:true,width:1,height:2,label:'REMOTE',color:'#e0bc68',image:image('remote-floor.webp'),cardArt:'remote-card.webp',price:1200,energyCost:3,security:6,threshold:null,crafting:'Not available',cardNumber:'B-112',skill:'Engineering',impairmentImmune:true,output:0,stations:[{x:0,y:1,mesh:7}]};
  catalog['remote-receiver']={name:'Remote Receiver',utility:'remote-receiver',remoteReceiver:true,addon:'bridge',hullSystem:true,width:0,height:0,label:'RECEIVER',color:'#e0bc68',image:image('receiver-card.webp'),cardArt:'receiver-card.webp',price:650,energyCost:1,security:4,threshold:null,crafting:'Argol, 6 hrs',cardNumber:'B-113',skill:'Engineering',impairmentImmune:true,output:0,stations:[]};
  catalog['lock-on-triangulator']={name:'Lock-On Triangulator',utility:'lock-sharing',lockSharing:true,width:1,height:1,label:'LINK',color:'#60d6d0',image:image('lock-triangulator-floor.webp'),cardArt:'lock-triangulator-card.webp',price:8500,energyCost:4,security:2,threshold:30,crafting:'Endernium, 2 days',cardNumber:'B-121',skill:'Sensor Systems',output:0,stations:[{x:0,y:0,mesh:7}]};
  catalog['phazon-torpedo-launcher']={name:'Phazon Torpedo Launcher',weapon:true,weaponFamily:'phazon-torpedo',missileLauncher:true,phazonTorpedo:true,requiresLock:true,width:1,height:5,mixed:true,exteriorRows:3,interiorWidth:1,interiorRows:2,fixedStations:true,label:'TORPEDO',color:'#a872ee',image:image('torpedo-floor.webp'),sprite:'torpedo-barrel.webp',cardArt:'torpedo-card.webp',price:88000,energyCost:6,security:4,threshold:18,crafting:'Infinium, 10 days',cardNumber:'B-109',skill:'Weapon Systems',damageCount:3,damageDie:10,fireAu:8,output:0,stations:[{x:0,y:4,mesh:7}]};
  catalog['hull-breach-repair-drone']={name:'Hull Breach Repair Drone',utility:'breach-drone',breachDrone:true,width:1,height:1,edge:true,label:'BREACH BOT',color:'#d5b46a',image:image('hull-breach-drone-floor.webp'),cardArt:'hull-breach-drone-card.webp',price:12000,energyCost:1,security:3,threshold:20,crafting:'Endernium, 2 days',cardNumber:'B-122',skill:'Engineering',output:0,stations:[{x:0,y:0,mesh:7}]};
  catalog['relay-pulse-sub-triangulator']={name:'Relay Pulse Sub-Triangulator',utility:'relay-triangulator',relayTriangulator:true,width:2,height:2,label:'RELAY',color:'#63cddd',image:image('relay-triangulator-floor.webp'),cardArt:'relay-triangulator-card.webp',price:13000,energyCost:4,security:3,threshold:10,crafting:'Necronium, 3 days',cardNumber:'B-117',skill:'Sensor Systems',output:0,stations:[{x:0,y:1,mesh:7}]};
  catalog['pulse-relay-echo-reverberator']={name:'Pulse Relay Echo Reverberator',addon:'weapon',hullSystem:true,width:0,height:0,label:'ECHO',color:'#bc8be4',image:image('echo-reverberator-card.webp'),cardArt:'echo-reverberator-card.webp',price:5000,energyCost:3,security:null,threshold:null,crafting:'Ragnaron, 1 day',cardNumber:'B-115',skill:'Weapon Systems',impairmentImmune:true,output:0,stations:[]};
  catalog['analysis-screening']={name:'Analysis Screening',addon:'any',hullSystem:true,width:0,height:0,label:'SCREEN',color:'#998dd5',image:image('analysis-screening-card.webp'),cardArt:'analysis-screening-card.webp',price:2000,energyCost:1,security:null,threshold:null,crafting:'Drakkonite, 10 hrs',cardNumber:'B-114',skill:'Sensor Systems',impairmentImmune:true,output:0,stations:[]};
  catalog['black-hole-gun']={name:'Black Hole Gun',skill:'Weapon Systems',blackHoleGun:true,utility:'black-hole-gun',width:2,height:7,mixed:true,exteriorRows:5,interiorWidth:1,interiorRows:2,fixedStations:true,label:'BLACK HOLE',color:'#b77bf5',image:image('black-hole-gun-control.webp'),sprite:'black-hole-gun-barrel.webp',cardArt:'sic-art-black-hole-gun.webp',price:345000,energyCost:4,security:4,threshold:17,crafting:'Aethion, 3 weeks',cardNumber:'B-104',unstableOnImpairment:true,output:0,stations:[{x:0,y:5,mesh:1}]};
  catalog['planetary-cleanser']={name:'Planetary Cleanser',skill:'Weapon Systems',planetaryCleanser:true,utility:'planetary-cleanser',width:3,height:9,mixed:true,exteriorRows:6,interiorWidth:3,interiorRows:3,fixedStations:true,label:'CLEANSER',color:'#cb83f5',image:image('planetary-cleanser-room.webp'),sprite:'planetary-cleanser-barrel.webp',cardArt:'sic-art-planetary-cleanser.webp',price:500000,energyCost:50,security:5,threshold:23,crafting:'Aethion, 3 weeks',cardNumber:'B-110',unstableOnImpairment:true,output:0,stations:[{x:0,y:8,mesh:4},{x:2,y:8,mesh:4}]};
  catalog['probe-launcher']={name:'Probe Launcher',probeLauncher:true,utility:'probe-launcher',width:2,height:2,edge:true,fixedStations:true,label:'PROBES',color:'#5b9aab',image:image('probe-launcher.svg'),price:4700,energyCost:2,security:3,threshold:20,crafting:'Necronium, 1 day',cardNumber:'A-71',capacity:4,output:0,stations:[{x:1,y:1,mesh:4}]};
  for(const [type,name,card,price]of [['hull-plating','Hull Plating','B-68',450],['heat-resistance','Heat Resistance','B-69',75],['laser-resistance','Laser Resistance','B-70',300]])catalog[type]={name,cardNumber:card,price,hullSquarePrice:price,energyCost:0,security:null,threshold:null,crafting:'N/A',skill:'Engineering',addon:'hull',hullUpgrade:true,hullSystem:true,width:0,height:0,label:name,color:'#8297a5',image:image('sic-art-'+type+'.webp'),cardArt:image('sic-art-'+type+'.webp'),floorplanPreview:image(type+'-surface.webp'),output:0,stations:[]};
  for(const [type,name,price,en,card] of [['3d-printer','3D Printer',15000,3,22],['mineral-processor','Mineral Processor',8000,5,21],['blueprint','Blueprint',1000,0,23]])catalog[type]={name,price,energyCost:en,cardNumber:'B-'+card,security:type==='blueprint'?null:3,threshold:null,crafting:'Not Available',skill:type==='blueprint'?'Computer Systems':'Engineering',addon:'science',hullSystem:true,width:0,height:0,label:name,color:'#6aaebd',image:image('sic-art-'+type+'.webp'),cardArt:'sic-art-'+type+'.webp',stations:[]};
  for(const [type,name,price,crafting,cardNumber] of [['burst-shield-reactivator','Burst Shield Reactivator',2000,'Drakkonite, 10 hrs','B-38'],['emergency-shield-recharger','Emergency Shield Recharger',3000,'Phazon, 16 hrs','B-39']])catalog[type]={name,price,crafting,cardNumber,energyCost:0,security:3,threshold:null,skill:'Computer Systems',addon:'shield',shieldRecovery:true,hullSystem:true,width:0,height:0,label:name,color:'#79d9c9',image:image(type+'.webp'),cardArt:image(type+'.webp'),output:0,stations:[]};
  catalog['static-shield']={name:'Static Shields',cardNumber:'A-59',price:35000,energyCost:3,security:3,threshold:null,crafting:'Carmot, 1 week',skill:'Engineering',addon:'shield',staticShield:true,hullSystem:true,width:0,height:0,label:'STATIC',color:'#78b8bc',image:image('sic-art-static-shields.webp'),cardArt:image('sic-art-static-shields.webp'),floorplanPreview:image('static-shields-field.webp'),output:0,stations:[]};
  for(const [type,name,price,energyCost,security,crafting,cardNumber]of [['shield-breacher','Shield Breacher',900,0,3,'Paradon, 5 hrs','B-40'],['hacking-bug','Hacking Bug',275,1,3,'Ragnaron, 3 hrs','B-51'],['warp-bubble-inhibitor','Warp Bubble Inhibitor',1750,0,null,'Mirium, 1 day','B-120']])catalog[type]={name,price,energyCost,security,crafting,cardNumber,probeAttachment:true,addon:'probe-module',hullSystem:true,width:0,height:0,label:name,color:'#a28bd6',image:image(type+'.svg'),threshold:null,output:0,stations:[]};
  for(let tier=1;tier<=5;tier++)catalog[`probe-${tier}`]={name:`Probe ${tier}`,probe:true,addon:'probe',hullSystem:true,width:0,height:0,label:`PROBE ${tier}`,color:'#75cad7',image:image(`probe-${tier}.svg`),price:[100,250,450,700,1000][tier-1],energyCost:0,security:tier,threshold:5+tier*5,masking:8+tier*2,moveSpeed:2+tier*2,probeDice:Array([3,3,4,3,4][tier-1]).fill([8,10,10,12,12][tier-1]),tier,crafting:['Transpherion, 2 hrs','Ragnaron, 3 hrs','Crystilium, 4 hrs','Paradon, 4 hrs','Argol, 6 hrs'][tier-1],cardNumber:tier<4?'A-'+(71+tier):'B-'+(48+tier),destroyedOnImpairment:true,output:0,stations:[]};
  catalog['transporter']={name:'Transporter',utility:'transporter',transporter:true,width:3,height:3,label:'TRANSPORT',color:'#397d99',image:image('transporter-floorplan.webp'),cardArt:image('sic-art-transporter.webp'),price:20000,energyCost:15,security:4,threshold:18,crafting:'Carmot, 1 week',cardNumber:'B-19',stations:[{x:0,y:0,mesh:0},{x:2,y:0,mesh:2},{x:0,y:2,mesh:6},{x:2,y:2,mesh:8}]};
  catalog['surv-camera']={name:'Surv. Camera',utility:'surveillance',surveillance:true,fixedStations:true,localOnly:true,width:1,height:1,label:'CAM',color:'#41958d',image:image('surv-camera-floorplan.webp'),price:300,energyCost:1,security:4,threshold:10,crafting:'Dianium, 2 hrs',cardNumber:'A-87',destroyedOnImpairment:true,output:0,stations:[{x:0,y:0,mesh:7}]};
  for(let tier=1;tier<=5;tier++){
    const n=tier-1;
    catalog[`repair-drone-${tier}`]={name:`Repair Drone ${tier}`,utility:'repair-drone',repairDrone:true,tier,repairDie:4+n*2,masking:12+n*2,width:1,height:1,edge:true,label:`DRONE ${tier}`,color:['#66999a','#568bc3','#679b63','#9670b0','#b5a04e'][n],image:image('repair-drone-1-floorplan.webp'),cardArt:image(`repair-drone-${tier}-sprite.webp`),droneSprite:`repair-drone-${tier}-sprite.webp`,price:750+n*300,energyCost:[2,3,3,3,4][n],security:[2,3,4,4,5][n],threshold:9+n*3,crafting:['Argol, 6 hrs','Mirium, 16 hrs','Drakkonite, 16 hrs','Phazon, 16 hrs','Necronium, 1 day'][n],cardNumber:'B-'+(53+tier),destroyedOnImpairment:true,output:0,stations:[]};
  }
  catalog['backup-generator']={name:'Backup Generator',engine:true,clearance:1,impairmentImmune:true,width:1,height:1,label:'BACKUP',color:'#688f6f',image:image('backup-generator.webp'),price:525,energyCost:0,security:5,threshold:55,crafting:'Crystilium, 4 hrs',cardNumber:'B-71',output:3,stations:[]};
  for(let tier=1;tier<=4;tier++){
    const n=tier-1,type=`antenna-${tier}`;
    catalog[type]={name:`Antenna ${tier}`,antenna:true,tier,bonusDie:6+n*2,impairedDie:tier<3?4:6,rangeBonus:tier,width:1,height:2,exterior:true,label:`ANT ${tier}`,color:['#698aac','#6a92cb','#9574b3','#b8a365'][n],image:image(type+'.webp'),sprite:type+'.webp',price:1200*2**n,energyCost:[2,2,3,4][n],security:tier<3?2:3,threshold:[9,9,11,13][n],crafting:['Argol, 6 hrs','Drakkonite, 10 hrs','Necronium, 1 day','Carmot, 3 days'][n],cardNumber:'B-'+(26+tier),output:0,stations:[]};
  }
  for(const [type,name,card,width,height,price,en,security,threshold,crafting,extra] of [
    ['gym','Gym',66,3,3,75,0,null,13,'Xpidinium, 1.5 hrs',{crewRoom:true,localOnly:true,roomStation:true}],
    ['science-lab','Science Lab',65,2,3,1000,1,4,13,'Ragnaron, 3 hrs',{crewRoom:true,localOnly:true}],
    ['holographic-projector','Holographic Projector',79,0,0,400,0,3,null,'Ragnaron, 3 hrs',{addon:'bridge',bridgeAddon:true,hullSystem:true}],
    ['vulnerability-fortification','Vulnerability Fortification',116,0,0,500,0,null,null,'Not Available',{addon:'any',hullSystem:true}],
    ['power-core-damper','Power Core Damper',76,0,0,1800,1,null,null,'Argol, 6 hrs',{addon:'engine',hullSystem:true}],
    ['scramble-box','Scramble Box',119,1,1,3000,5,2,13,'Phazon, 16 hrs',{}],
  ])catalog[type]={name,cardNumber:'B-'+card,width,height,price,energyCost:en,security,threshold,crafting,...extra,utility:extra.crewRoom?type:undefined,label:name,color:'#668e91',output:0,image:image(type+'.svg'),stations:type==='science-lab'?[{x:1,y:1,mesh:4}]:[]};
  const lockDice = [[2,4],[3,4],[2,6],[3,6],[2,8],[3,8],[2,10],[3,10],[2,12],[4,12]];
  for(const [type,name,width,height,price,energyCost,security,threshold,crafting,card,color,seats] of [
    ['vr-training-room','VR Training Room',3,3,7500,2,3,13,'Endernium, 2 days',83,'#8467a5',2],
    ['medbay','Medbay',3,3,1000,1,4,13,'Argol, 6 hrs',84,'#4f957f',1],
    ['library','Library',2,2,150,1,5,13,'Transpherion, 2 hrs',85,'#57758a',2],
    ['meeting-room','Meeting Room',3,3,100,0,5,15,'Transpherion, 2 hrs',86,'#ab8b54',4],
    ['ship-ai','Ship AI',0,0,5000,1,5,null,'Drakkonite, 10 hrs',89,'#8ecec0',0],
  ])catalog[type]={name,width,height,price,energyCost,security,threshold,crafting,cardNumber:'A-'+card,color,output:0,utility:type,crewRoom:true,localOnly:type!=='ship-ai',shipAi:type==='ship-ai',bridgeAddon:type==='ship-ai',hullSystem:type==='ship-ai',label:name,image:image('sic-art-'+type+'.webp'),stations:Array.from({length:seats},(_,n)=>({x:n%2===0?0:width-1,y:n<2?0:height-1,mesh:n%2===0?0:2}))};

  for(const [type,name,width,height,price,en,security,threshold,crafting,card,color] of [
    ['bar','Bar',5,5,1000,0,2,13,'Argol, 6 hrs','B-64','#9b704b'],
    ['hibernation-chamber','Hibernation Chamber',1,1,300,1,4,null,'Ragnaron, 3 hrs','A-67','#6aabb1'],
    ['brig','Brig',1,1,100,0,null,13,'Transpherion, 2 hrs','B-67','#73808a'],
  ])catalog[type]={name,label:name,width,height,price,energyCost:en,security,threshold,crafting,cardNumber:card,color,output:0,utility:type,crewRoom:true,localOnly:true,roomStation:true,fixedStations:true,image:image(type+'-floorplan.webp'),cardArt:'sic-art-'+type+'.webp',stations:[{x:type==='bar'?2:0,y:type==='bar'?2:0,mesh:4}]};
  catalog['vr-training-room'].image=image('vr-training-room-3x3.webp');
  catalog['meeting-room'].roomStation=true;
  catalog['meeting-room'].stations=[0,2,3,5,6,8].map(mesh=>({x:1,y:1,mesh}));
  const impairedLockDice = [[2,2],[3,2],[2,4],[3,4],[2,6],[3,6],[2,8],[3,8],[2,10],[2,12]];
  const lockSizes = [[1,1],[1,1],[1,1],[1,1],[2,1],[2,1],[2,1],[2,2],[2,2],[2,2]];
  const lockCraft = ['Paradon, 6 hrs','Argol, 10 hrs','Mirium, 16 hrs','Drakkonite, 2 days','Phazon, 3 days','Necronium, 3 days','Endernium, 1 week','Dark Phazon, 1 week','Infinium, 10 days','Aethion, 3 weeks'];
  for(let tier=1;tier<=10;tier++){
    const n=tier-1,type=`lock-on-${tier}`;
    catalog[type]={...catalog['lock-on-1'],name:`Lock-On System ${tier}`,label:`LO ${tier}`,tier,width:lockSizes[n][0],height:lockSizes[n][1],price:[560,1600,3300,4500,8000,22000,24000,68000,108000,236000][n],energyCost:[1,1,1,2,2,2,3,3,3,4][n],security:Math.ceil(tier/2),threshold:tier*3,crafting:lockCraft[n],cardNumber:tier<=8?`A-${36+tier}`:`B-${22+tier}`,lockDice:Array(lockDice[n][0]).fill(lockDice[n][1]),impairedLockDice:Array(impairedLockDice[n][0]).fill(impairedLockDice[n][1]),breakDifficulty:12+tier,extraTargetAu:[4,4,3,3,2,2,1,1,0,0][n],maxTargets:tier>=9?6:2,unlimitedTargets:tier>=9,image:image(`${type}-floor-plan.png`)};
  }
  for(let tier=1;tier<=5;tier++){
    const n=tier-1,type=`rapid-laser-${tier}`;
    catalog[type]={...catalog['rapid-laser-1'],name:`Rapid Laser ${tier}`,label:`RL ${tier}`,tier,width:1,height:tier>=3?2:1,price:[450,850,2200,4100,5300][n],energyCost:tier,security:[1,1,2,3,4][n],threshold:2+tier*2,crafting:['Crystilium, 4 hrs','Crystilium, 4 hrs','Drakkonite, 10 hrs','Xpidinium, 1 day','Ragnaron, 1 day'][n],cardNumber:tier<=3?`A-${99+tier}`:`B-${78+tier}`,damageDie:[4,6,8,10,12][n],fireAu:5,image:image(`${type}-sprite.png`),sprite:`${type}-sprite.png`};
  }

  Object.assign(catalog, {
    "au-engine-1": { ...catalog["en-engine-1"], label: "AU 1", color: "#886b28", output: 0, auOutput: 3, price: 1200, security: 3, crafting: "Drakkonite, 16 hrs", threshold: 8, cardNumber: "A-19", image: image("au-engine-1-floor-plan.png") },
    "au-engine-2": { ...catalog["en-engine-2"], label: "AU 2", color: "#886b28", output: 0, auOutput: 7, price: 2800, security: 3, crafting: "Phazon, 16 hrs", threshold: 11, cardNumber: "A-20", image: image("au-engine-2-floor-plan.png") },
    "au-engine-3": { ...catalog["en-engine-3"], label: "AU 3", color: "#886b28", output: 0, auOutput: 15, price: 6000, security: 4, crafting: "Endernium, 2 days", threshold: 16, cardNumber: "A-21", image: image("au-engine-3-floor-plan.png") },
    "au-engine-4": { ...catalog["en-engine-4"], label: "AU 4", color: "#886b28", output: 0, auOutput: 25, price: 10000, security: 4, crafting: "Dark Phazon, 3 days", threshold: 20, cardNumber: "A-22", image: image("au-engine-4-floor-plan.png") },
    "au-engine-5": { ...catalog["en-engine-5"], label: "AU 5", color: "#886b28", output: 0, auOutput: 40, price: 16000, security: 5, crafting: "Carmot, 1 week", threshold: 27, cardNumber: "B-11", image: image("au-engine-5-floor-plan.png") },
    "au-engine-6": { ...catalog["en-engine-6"], label: "AU 6", color: "#886b28", output: 0, auOutput: 60, price: 24000, security: 5, crafting: "Infinium, 1 week", threshold: 33, cardNumber: "B-12", image: image("au-engine-6-floor-plan.png") },
  });

  const hybridFamilies = [
    { prefix: "en-au", name: "Power Hybrid", label: "PH", color: "#296e88", bonus: "en", en: [3, 9, 19, 33, 51, 73], au: [1, 2, 5, 10, 17, 26], prices: [1450, 3950, 8650, 15550, 24650, 35950], thresholds: [9, 14, 20, 26, 34, 42], firstCraft: "Argol, 6 hrs", cards: ["A-11", "A-12", "A-13", "A-14", "B-7", "B-8"] },
    { prefix: "au-en", name: "Action Hybrid", label: "AH", color: "#8b5378", bonus: "au", en: [1, 4, 9, 16, 25, 36], au: [2, 5, 12, 20, 30, 47], prices: [1150, 3400, 7950, 13600, 20750, 31400], thresholds: [8, 12, 17, 22, 29, 36], firstCraft: "Mirium, 8 hrs", cards: ["A-15", "A-16", "A-17", "A-18", "B-9", "B-10"] },
  ];
  for (let tier = 1; tier <= 6; tier += 1) {
    Object.assign(catalog[`en-engine-${tier}`], { name: `Power Engine ${tier}`, stationBonus: "en", crafting:["Paradon, 5 hrs","Drakkonite, 10 hrs","Necronium, 1 day","Endernium, 2 days","Dark Phazon, 3 days","Carmot, 3 days"][tier-1], engine: true, clearance:tier, threshold:[10,17,25,33,43,53][tier-1], price:[1750,4550,10150,17500,26950,38500][tier-1], cardNumber:tier<=4?`A-${6+tier}`:`B-${tier}` });
    Object.assign(catalog[`au-engine-${tier}`], { name: `Action Engine ${tier}`, stationBonus: "au", engine: true, clearance:tier });
    for (const family of hybridFamilies) {
      const type = `${family.prefix}-engine-${tier}`;
      catalog[type] = { ...catalog[`au-engine-${tier}`], name: `${family.name} Engine ${tier}`, label: `${family.label} ${tier}`, color: family.color,
        output: family.en[tier - 1], auOutput: family.au[tier - 1], stationBonus: family.bonus,
        price: family.prices[tier - 1], threshold: family.thresholds[tier - 1], cardNumber: family.cards[tier - 1],
        crafting: tier === 1 ? family.firstCraft : catalog[`au-engine-${tier}`].crafting,
        impairedAuOnly: true, image: image(`${type}-floor-plan.png`) };
    }
  }

  const exhaustSizes = [[1, 1], [2, 1], [3, 2], [3, 2], [4, 2]];
  const exhaustCraft = ["Dianium, 2 hrs", "Xpidinium, 3 hrs", "Crystilium, 4 hrs", "Argol, 4 hrs", "Drakkonite, 6 hrs"];
  const exhaustColors = ["#8ce8ff", "#bf83ff", "#679dff", "#52edcb", "#ff6679"];
  for (let tier = 1; tier <= 5; tier++) {
    const type = `exhaust-thruster-${tier}`;
    catalog[type] = { ...catalog["exhaust-thruster-1"], name: `Exhaust Thruster ${tier}`, label: `ET ${tier}`,
      width: exhaustSizes[tier - 1][0], height: exhaustSizes[tier - 1][1], impulseBonus: tier, exhaust: -1 - tier,
      energyCost: tier * 2, price: tier * 200, security: Math.ceil(tier / 2) + 1, threshold: 8 + tier * 2,
      crafting: exhaustCraft[tier - 1], cardNumber: tier < 5 ? `A-${22 + tier}` : "B-13",
      image: image(`${type}-graphic.png`), sprite: `${type}-sprite.png`, color: exhaustColors[tier - 1], auBoost: tier, auCost: 4 };
    catalog[type].emitters = [ [[50,90,50]], [[27.5,86,32],[72.5,86,32]], [[22,88,36],[78,88,36]],
      [[25,84,32],[75,84,32]], [[27,90,32],[73,90,32]] ][tier - 1];
    const ionicType = `ionic-pulse-thruster-${tier}`;
    catalog[ionicType] = { ...catalog[type], name: `Ionic Pulse Thruster ${tier}`, label: `IP ${tier}`, ionic: true,
      exhaust: 0, energyCost: tier * 5, price: tier * 350, security: [2, 2, 3, 3, 4][tier - 1], threshold: 7 + tier,
      crafting: ["Paradon, 4 hrs", "Argol, 4 hrs", "Mirium, 5 hrs", "Drakkonite, 6 hrs", "Mirium, 8 hrs"][tier - 1],
      cardNumber: `B-${13 + tier}`, image: image(`${ionicType}-graphic.png`), sprite: `${ionicType}-graphic.png`, auCost: 2,
      emitters: tier === 1 ? [[50,80,42]] : [[26,80,32],[74,80,32]] };
  }

  const bridgeRows = [
    ["cockpit-2", "Cockpit 2", 1, 2, 1100, 1, 4, "Crystilium, 5 hrs", 25, "A-2", 7],
    ["bridge-1", "Bridge 1", 2, 3, 1000, 2, 4, "Paradon, 8 hrs", 30, "A-3", 6],
    ["bridge-2", "Bridge 2", 2, 4, 2250, 2, 5, "Mirium, 10 hrs", 35, "A-4", 6],
    ["bridge-3", "Bridge 3", 3, 5, 4000, 3, 5, "Drakkonite, 16 hrs", 40, "A-5", 5],
    ["bridge-4", "Bridge 4", 3, 6, 6500, 3, 5, "Phazon, 1 day", 45, "A-6", 5],
    ["bridge-5", "Bridge 5", 4, 7, 10000, 4, 6, "Necronium, 2 days", 50, "B-1", 4],
    ["bridge-6", "Bridge 6", 4, 8, 16000, 4, 6, "Endernium, 2 days", 55, "B-2", 4],
    ["bridge-7", "Bridge 7", 5, 10, 24250, 5, 7, "Dark Phazon, 3 days", 60, "B-3", 3],
    ["bridge-8", "Bridge 8", 5, 12, 40000, 5, 8, "Carmot, 2 hrs", 65, "B-4", 2],
  ];
  catalog['cockpit-1'].rebootSeconds = 8 * 12;
  function perimeterStations(width, height, count) {
    if(width===1&&height===1&&count===2)return [{x:0,y:0,mesh:0},{x:0,y:0,mesh:2}];
    const points = [{ x: 0, y: 0, mesh: 0 }, { x: width - 1, y: height - 1, mesh: 8 },
      { x: width - 1, y: 0, mesh: 2 }, { x: 0, y: height - 1, mesh: 6 }];
    for (let x = 1; x < width - 1; x++) points.push({ x, y: 0, mesh: 0 }, { x, y: height - 1, mesh: 8 });
    for (let y = 1; y < height - 1; y++) points.push({ x: 0, y, mesh: 0 }, { x: width - 1, y, mesh: 8 });
    return points.slice(0, count);
  }
  for (const [type, name, size, seats, price, energyCost, security, crafting, threshold, cardNumber, rebootRounds] of bridgeRows) {
    catalog[type] = { ...catalog["cockpit-1"], name, width: size, height: size, price, energyCost, security, crafting, threshold, cardNumber,
      rebootSeconds: rebootRounds * 12, label: `${type.startsWith("cockpit") ? "CP" : "BR"} ${type.split("-")[1]}`,
      image: image(`${type}-floor-plan.png`), stations: perimeterStations(size, size, seats) };
  }
  catalog["shield-1"] = { name: "Shield 1", width: 1, height: 1, label: "SH 1", color: "#277b62", image: image("shield-1-floor-plan.png"),
    shield: true, energyCost: 5, price: 1000, security: 1, crafting: "Paradon, 6 hrs", threshold: 2, cardNumber: "A-51", output: 0,
    shieldHp: 10, shieldReduction: 1, shieldRegeneration: 1, restabilizeSeconds: 120, restabilizeAu: 20, stations: [{ x: 0, y: 0, mesh: 0 }] };
  const shieldRows = [
    [2, 2, 2, 2400, 1, 'Argol, 10 hrs', 1, 2, 20, 'A-52'],
    [3, 2, 2, 3900, 2, 'Mirium, 16 hrs', 2, 2, 30, 'A-53'],
    [4, 3, 3, 6000, 2, 'Drakkonite, 2 days', 2, 3, 30, 'A-54'],
    [5, 3, 3, 9500, 3, 'Phazon, 3 days', 3, 3, 40, 'A-55'],
    [6, 4, 3, 14250, 3, 'Necronium, 3 days', 3, 4, 40, 'A-56'],
    [7, 4, 4, 21000, 4, 'Endernium, 1 week', 4, 4, 50, 'A-57'],
    [8, 4, 4, 32500, 4, 'Dark Phazon, 1 week', 4, 5, 60, 'A-58'],
    [9, 5, 4, 50000, 5, 'Carmot, 10 days', 5, 5, 70, 'B-36'],
    [10, 5, 5, 80500, 5, 'Infinium, 10 days', 6, 6, 80, 'B-37'],
  ];
  for (const [tier,size,seats,price,security,crafting,shieldReduction,shieldRegeneration,restabilizeAu,cardNumber] of shieldRows) {
    catalog[`shield-${tier}`] = { ...catalog['shield-1'], name:`Shield ${tier}`,width:size,height:size,label:`SH ${tier}`,
      image:image(`shield-${tier}-floor-plan.png`),energyCost:tier*5,price,security,crafting,threshold:tier*2,cardNumber,
      shieldHp:tier*10,shieldReduction,shieldRegeneration,restabilizeAu,stations:perimeterStations(size,size,seats) };
  }

  const sensorRows = [
    [1,150,1,1,1,1,'Ragnaron, 3 hrs',6,2,4,8,4,2,'A-31'],
    [2,675,1,2,1,1,'Crystilium, 4 hrs',9,2,6,10,6,4,'A-32'],
    [3,1600,2,2,1,1,'Mirium, 8 hrs',12,3,6,12,8,4,'A-33'],
    [4,3500,2,3,1,1,'Phazon, 16 hrs',15,2,8,14,10,6,'A-34'],
    [5,6300,3,3,2,1,'Drakkonite, 2 days',18,3,8,16,12,6,'A-35'],
    [6,15750,3,4,2,1,'Necronium, 3 days',21,3,10,18,15,8,'A-36'],
    [7,30800,4,4,2,1,'Dark Phazon, 1 week',24,4,10,20,16,8,'B-24'],
    [8,63000,4,5,2,2,'Infinium, 10 days',27,3,12,22,18,10,'B-25'],
    [9,127000,5,5,2,2,'Aethion, 3 weeks',30,4,12,24,20,10,'B-26'],
  ];
  for (const [tier,price,energyCost,security,width,height,crafting,threshold,diceCount,die,range,impairedRange,impairedDie,cardNumber] of sensorRows) {
    catalog[`sensors-${tier}`] = { name:`Sensors ${tier}`, sensor:true, tier, price, energyCost, security, width, height,
      crafting, threshold, diceCount, die, range, impairedRange, impairedDie, cardNumber, output:0, stations:[],
      label:`SN ${tier}`, color:'#267f89', image:image(`sensors-${tier}-floor-plan.png`) };
  }

  for(let tier=1;tier<=10;tier++){
    const n=tier-1,type=`darkveil-${tier}`;
    catalog[type]={name:`Darkveil ${tier}`,label:`DV ${tier}`,tier,darkveil:8+2*tier,width:1,height:1,color:'#79599a',image:image('darkveil-floor-plan.png'),cardArt:'darkveil-card.png',output:0,stations:[],energyCost:tier,security:Math.ceil(tier/2),threshold:5+2*tier,price:[25,225,2400,8200,13200,20000,30000,41500,57000,76850][n],crafting:['Ragnaron, 5 hrs','Paradon, 8 hrs','Mirium, 16 hrs','Drakkonite, 16 hrs','Phazon, 2 days','Necronium, 2 days','Endernium, 2 days','Dark Phazon, 3 days','Carmot, 3 days','Infinium, 10 days'][n],cardNumber:tier<=8?`A-${74+tier}`:`B-${50+tier}`};
  }
  for(const family of ['beam-laser','ripple-cannon','ion-pulse-cannon'])for(let tier=1;tier<=(family==='ion-pulse-cannon'?5:8);tier++){
    const n=tier-1,beam=family==='beam-laser',ripple=family==='ripple-cannon',ext=beam?(tier<=2?1:tier===8?3:2):ripple?(tier<=2?1:tier===8?3:2):tier<=2?2:tier===5?4:3;
    catalog[`${family}-${tier}`]={name:`${beam?'Beam Laser':ripple?'Ripple Cannon':'Ion Pulse Cannon'} ${tier}`,label:`${beam?'BL':ripple?'RC':'IP'} ${tier}`,weapon:true,weaponFamily:family,tier,width:1,height:ext+2,mixed:true,exteriorRows:ext,color:beam?'#dcaf56':ripple?'#64b58d':'#a28fdd',image:image(`${family}-floor-plan.png`),sprite:`${family}-sprite.png`,cardArt:`${family}-card.png`,stations:beam||ripple?[{x:0,y:ext+1,mesh:7}]:[],output:0,energyCost:beam?tier:ripple?tier+1:[4,7,10,11,12][n],security:beam?[1,2,2,3,3,4,4,5][n]:ripple?[1,2,2,3,3,4,4,5][n]:tier,threshold:beam?6+3*tier:ripple?3+3*tier:3+5*tier,price:beam?[875,1750,2400,3500,5500,6500,7150,9750][n]:ripple?[1000,2500,4000,6000,8000,10500,12000,13500][n]:[1300,2800,5400,6600,10400][n],crafting:beam?['Argol, 5 hrs','Mirium, 8 hrs','Drakkonite, 16 hrs','Phazon, 16 hrs','Necronium, 2 days','Endernium, 2 days','Dark Phazon, 2 days','Carmot, 3 days'][n]:ripple?['Ragnaron, 5 hrs','Paradon, 8 hrs','Mirium, 16 hrs','Drakkonite, 16 hrs','Phazon, 2 days','Necronium, 2 days','Endernium, 2 days','Dark Phazon, 3 days'][n]:['Drakkonite, 10 hrs','Phazon, 16 hrs','Necronium, 1 day','Endernium, 2 days','Dark Phazon, 3 days'][n],cardNumber:beam?(tier<=6?`A-${93+tier}`:`B-${73+tier}`):ripple?(tier<=6?`A-${102+tier}`:`B-${77+tier}`):(tier<=3?`A-${108+tier}`:`B-${82+tier}`),damageDie:beam?[6,6,8,8,10,10,12,12][n]:8,damageCount:beam?(tier%2?1:2):tier,damageBonus:beam?[0,0,0,1,1,2,2,3][n]:0,boostAu:beam||ripple?3:0,fireAu:beam||ripple?0:tier+3,requiresLock:beam,rangeStep:ripple?Math.ceil(tier/2):0,shieldPiercing:!beam&&!ripple};
  }
  for (let tier=1;tier<=8;tier++) {
    const n=tier-1,art=`cpu-security-tiers.svg#tier-${tier}`;
    catalog[`cpu-security-${tier}`]={name:`CPU Security System ${tier}`,label:`CPU ${tier}`,tier,firewall:tier,
      width:tier<5?1:2,height:tier===8?2:1,color:'#478b6d',image:`${image('cpu-security-tiers.svg')}#tier-${tier}`,cardArt:art,output:0,stations:[],
      energyCost:[1,2,3,4,5,6,8,10][n],security:null,threshold:9+tier*3,price:[100,800,3600,11200,27500,57600,107800,192000][n],
      crafting:['Argol, 5 hrs','Mirium, 8 hrs','Drakkonite, 16 hrs','Phazon, 16 hrs','Necronium, 2 days','Endernium, 2 days','Dark Phazon, 2 days','Carmot, 3 days'][n],
      cardNumber:tier<=6?`A-${44+tier}`:`B-${27+tier}`};
  }
  for (let tier=1;tier<=5;tier++) {
    const n=tier-1,art=`hacking-module-tiers.svg#tier-${tier}`;
    catalog[`hacking-module-${tier}`]={name:`Hacking Module ${tier}`,label:`HACK ${tier}`,tier,hacking:true,hackingMinimum:Math.max(0,tier-1),hackingReduction:tier-1,
      width:1,height:tier<4?1:2,color:'#967eae',image:`${image('hacking-module-tiers.svg')}#tier-${tier}`,cardArt:art,output:0,stations:[],
      energyCost:[1,1,2,2,3][n],security:tier,threshold:6+tier*2,price:[500,2900,8100,16000,25000][n],
      crafting:['Crystilium, 4 hrs','Argol, 10 hrs','Endernium, 2 days','Endernium, 2 days','Dark Phazon, 3 days'][n],
      cardNumber:tier<=3?`A-${67+tier}`:`B-${45+tier}`};
  }
  function resourceArt(kind, tier = 0) {
    const id=kind==='warp'?'warp-drive-'+(tier===0?'zero':tier===6?'x':tier):kind==='fuel'?'warp-fuel-'+['f','d','c','b','a','s'][tier]:kind==='rail'?'ballistic-rail-cannon':'self-destruct';
    return image('sic-art-'+id+'.webp');
  }
  const fuelCatalog = Object.freeze(Object.fromEntries(['F','D','C','B','A','S'].map((grade,n)=>[grade,Object.freeze({
    name:`Grade ${grade} Fuel Cell`, fuel:true, grade, tier:n, price:[50,100,300,800,2400,5000][n],
    parsecs:[1/3,1,4,12,48,180][n], cardNumber:n<3?`A-${64+n}`:`B-${41+n}`,
    crafting:['Xpidinium, 1 hour','Paradon, 2 hours','Drakkonite, 3 hours','Phazon, 5 hours','Necronium, 8 hours','Endernium, 12 hours'][n],
    image:resourceArt('fuel',n), stations:[], width:0, height:0, energyCost:0,
  })])));
  for(let tier=0;tier<=6;tier++) {
    const suffix=tier===0?'zero':tier===6?'x':String(tier),size=[[1,1],[1,2],[2,2],[2,3],[3,3],[3,4],[4,4]][tier];
    catalog[`warp-drive-${suffix}`]={name:`Warp Drive ${tier===0?'Zero':tier===6?'X':tier}`,label:`WD ${tier===6?'X':tier}`,tier,warp:true,utility:'warp',
      width:size[0],height:size[1],stations:perimeterStations(...size,[1,1,1,1,2,3,3][tier]),color:['#70d6e8','#e0c55f','#85c58b','#e993ae','#98b5fa','#efa16a','#dedee5'][tier],
      price:[500,1750,6000,20000,75000,250000,1000000][tier],energyCost:tier+1,security:tier+1,threshold:12+tier*2,output:0,
      crafting:['Crystilium, 12 hrs','Mirium, 1 day','Drakkonite, 2 days','Carmot, 1 week','Phazon, 2 weeks','Endernium, 1 month','Dark Phazon, 2 months'][tier],
      cardNumber:tier<4?`A-${60+tier}`:`B-${37+tier}`,image:resourceArt('warp',tier),
      warpSecondsPerParsec:[2592000,604800,86400,36000,10800,3600,600][tier],warpRounds:[7,6,5,4,4,4,3][tier],
      warpThrusters:[1,2,2,2,2,3,4][tier],warpFuelGrades:[['F','D','C'],['F','D','C','B'],['F','D','C','B','A'],['F','D','C','B','A','S'],['D','C','B','A','S'],['C','B','A','S'],['B','A','S']][tier],
    };
  }
  catalog['ew-ftl-drive']={name:'EW-FTL Drive',label:'EW-FTL',tier:5.5,warp:true,instantWarp:true,utility:'warp',width:4,height:4,stations:[{x:0,y:0,mesh:4}],color:'#9778c9',price:850000,energyCost:12,security:5,threshold:16,output:0,crafting:'Aethion, 3 weeks',cardNumber:'B-48',image:image('sic-art-ew-ftl-drive.webp'),warpSecondsPerParsec:0,warpRounds:10,warpThrusters:0,warpFuelGrades:['S']};
  catalog['cloaking-device']={name:'Cloaking Device',label:'CLOAK',cloaking:true,skill:'Sensor Systems',utility:'cloaking',width:2,height:2,stations:[{x:0,y:0,mesh:4}],color:'#7563a1',price:185000,energyCost:5,security:4,threshold:20,output:0,crafting:'Infinium, 10 days',cardNumber:'B-61',image:image('sic-art-cloaking-device.webp')};
  for(const type of ['probe-launcher','science-lab','gym','scramble-box','holographic-projector','vulnerability-fortification','power-core-damper','shield-breacher','hacking-bug','warp-bubble-inhibitor',...Array.from({length:5},(_,i)=>'probe-'+(i+1))])catalog[type].image=image('sic-art-'+type+'.webp');
  for(let tier=1;tier<=5;tier++){
    const ext=tier<3?2:3,width=tier<4?1:2;
    const legacyLauncherArt='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 260"><rect x="12" y="12" width="156" height="236" rx="12" fill="#253c43" stroke="#a5bbc2" stroke-width="6"/>${Array.from({length:tier+1},(_,i)=>{const x=48+(i%2)*84,y=45+Math.floor(i/2)*70;return `<circle cx="${x}" cy="${y}" r="26" fill="#081014" stroke="#b89558" stroke-width="5"/><path d="M${x-8} ${y+13}V${y-5}L${x} ${y-18}L${x+8} ${y-5}V${y+13}" fill="#e8edf0"/><path d="M${x-5} ${y+15}v9h10v-9" fill="#ef7950"/>`;}).join('')}<path d="M23 231h134" stroke="#5be7c0" stroke-width="5"/></svg>`);
    const art='sic-art-missile-launcher-'+tier+'.webp';
    catalog[`missile-launcher-${tier}`]={name:`Missile Launcher ${tier}`,label:`ML ${tier}`,tier,weapon:true,weaponFamily:'missile-launcher',missileLauncher:true,requiresLock:true,capacity:[3,5,8,15,25][tier-1],width,height:ext+2,mixed:true,exteriorRows:ext,interiorWidth:1,interiorRows:2,stations:[{x:0,y:ext+1,mesh:7}],output:0,energyCost:1,security:tier,threshold:8+5*tier,price:[3100,4350,5550,6800,8000][tier-1],crafting:['Mirium, 16 hrs','Drakkonite, 10 hrs','Phazon, 16 hrs','Necronium, 1 day','Endernium, 2 days'][tier-1],cardNumber:tier<=3?`A-${111+tier}`:`B-${84+tier}`,color:'#cd9e61',image:image('weapon-room-floor-plan.png'),sprite:art,cardArt:art,damageDie:8,damageCount:2,fireAu:0,destroyedOnImpairment:true};
  }
  for(let tier=1;tier<=2;tier++)catalog['devastation-laser-'+tier]={name:'Devastation Laser '+tier,label:'DEVASTATION '+tier,weapon:true,weaponFamily:'devastation-laser',devastation:true,tier,damageCount:10,damageDie:tier===1?8:12,damageType:'laser',fireAu:0,chargeAu:tier===1?5:7,chargeSeconds:tier===1?36:60,cooldownSeconds:tier===1?36:60,skill:'Weapon Systems',price:tier===1?22000:50000,energyCost:tier===1?5:10,security:4,threshold:tier===1?19:21,crafting:tier===1?'Carmot, 1 week':'Infinium, 10 days',cardNumber:'B-'+(104+tier),width:2,height:6,mixed:true,exteriorRows:4,interiorWidth:1,interiorRows:2,fixedStations:true,stations:[{x:0,y:4,mesh:1}],output:0,color:'#a42c42',image:image('devastation-control.webp'),sprite:'devastation-barrel.webp',cardArt:'sic-art-devastation-'+tier+'.webp',unstableOnImpairment:true};
  catalog['ballistic-rail-cannon']={name:'Ballistic Rail Cannon',label:'RAIL',weapon:true,weaponFamily:'ballistic-rail-cannon',manualOnly:true,noShieldDamage:true,
    tier:1,damageCount:6,damageDie:6,damageBonus:0,energyCost:0,fireAu:0,price:1200,security:2,threshold:18,crafting:'Argol, 6 hrs',cardNumber:'A-119',
    width:1,height:4,mixed:true,exteriorRows:3,interiorRows:1,stations:[],output:0,color:'#bac8d0',image:image('lock-on-1-floor-plan.png'),sprite:resourceArt('rail'),cardArt:resourceArt('rail'),ammoMineral:'Iron',ammoPerShot:1};
  catalog['ballistic-rail-repeater']={name:'c.r. Ballistic Rail Repeater',label:'REPEATER',weapon:true,weaponFamily:'ballistic-rail-repeater',manualOnly:true,noShieldDamage:true,rangeDefensePerUnit:1,burstShots:4,
    tier:1,damageCount:1,damageDie:10,impairedDamageDie:6,damageBonus:0,damageType:'ballistic',energyCost:0,fireAu:0,price:800,security:2,threshold:18,crafting:'Paradon, 5 hrs',cardNumber:'B-103',
    width:1,height:3,mixed:true,exteriorRows:2,interiorWidth:1,interiorRows:1,stations:[],output:0,color:'#bac8d0',image:image('ballistic-rail-repeater-control.webp'),sprite:'ballistic-rail-repeater-barrel.webp',cardArt:'sic-art-ballistic-rail-repeater.webp',ammoMineral:'Iron',ammoPerShot:1};
  catalog['self-destruct']={name:'Self Destruct',label:'DESTRUCT',utility:'self-destruct',bridgeAddon:true,hullSystem:true,width:0,height:0,stations:[],output:0,
    energyCost:0,price:850,security:5,threshold:null,crafting:'Paradon, 5 hrs',cardNumber:'A-88',color:'#d55d65',image:resourceArt('self-destruct')};

  function resourceCounts(source, names) {
    const values=source&&typeof source==='object'&&!Array.isArray(source)?source:{};
    return Object.fromEntries((names||['Iron',...Object.keys(values).filter(key=>key!=='Iron'&&key.trim()&&!['__proto__','constructor','prototype'].includes(key))]).map(key=>[key,Number.isSafeInteger(values[key])&&values[key]>=0?values[key]:0]));
  }
  for(const [type,name,price,energyCost,security,threshold,card,crafting] of [
    ['manipulation-arm','Manipulation Arm',850,1,3,18,90,'Paradon, 5 hrs'],
    ['tractor-beam','Tractor Beam',5300,2,4,18,91,'Drakkonite, 10 hrs'],
    ['docking-bay','Docking Bay',2000,0,3,18,92,'Endernium, 2 days'],
    ['escape-pods','Escape Pods',300,0,3,10,93,'Ragnaron, 3 hrs'],
    ['ripple-reflector','Ripple Reflector',35000,4,2,20,122,'Phazon, 2 days'],
  ]){
    const mixed=type==='tractor-beam'||type==='manipulation-arm',pod=type==='escape-pods';
    catalog[type]={name,label:name,price,energyCost,security,threshold,crafting,cardNumber:'A-'+card,output:0,
      width:mixed||pod?1:2,height:mixed?5:pod?1:2,mixed,exteriorRows:mixed?3:undefined,interiorRows:mixed?2:undefined,
      edge:type==='ripple-reflector',utility:type,fieldUtility:true,localOnly:pod,color:mixed?'#7cc3aa':pod?'#edb86e':'#a98dc6',
      image:image('sic-art-'+type+'.webp'),sprite:'sic-art-'+type+'.webp',cardArt:'sic-art-'+type+'.webp',stations:pod?[{x:0,y:0,mesh:0},{x:0,y:0,mesh:2},{x:0,y:0,mesh:8}]:[{x:0,y:mixed?4:0,mesh:mixed?7:0}]};
  }
  function bridgeAddonPlacement(ship, cell) {
    return (ship.placements||[]).some(p=>{
      const item=(ship.sicInventory||[]).find(i=>i.id===p.sicId);
      return item&&definition(item.type).bridge&&placementSquares(ship,item,p).includes(cell);
    });
  }
  catalog['mine-launcher']={name:'Mine Launcher',label:'MINES',tier:1,weapon:true,weaponFamily:'mine-launcher',missileLauncher:true,mineLauncher:true,width:1,height:2,edge:true,capacity:4,stations:[{x:0,y:1,mesh:7}],output:0,energyCost:1,security:4,threshold:28,price:750,crafting:'Crystilium, 4 hrs',cardNumber:'B-97',color:'#bf925d',image:image('mine-launcher-floor.webp'),cardArt:'sic-art-mine-launcher.webp',damageDie:8,damageCount:2,fireAu:0,destroyedOnImpairment:true,description:'Four loaded mines; surplus in storage. Station here to reload. Lay one mine on the current hex every 12 active seconds. Maximum three mines per hex. The launching ship is immune. Detected mines must still be avoided or shot.'};
  function definition(type) {
    return catalog[type] || { width: 1, height: 1, label: type || "SIC", color: "#197a6f", image: "", output: 0, stations: [] };
  }

  for(const entry of Object.values(catalog)){
    if(['beam-laser','ripple-cannon','ion-pulse-cannon'].includes(entry.weaponFamily)){entry.image=image(entry.weaponFamily==='ion-pulse-cannon'?'lock-on-1-floor-plan.png':'weapon-room-floor-plan.png');entry.sprite=`${entry.weaponFamily}-tiers.svg#tier-${entry.tier}`;entry.cardArt=entry.sprite;}
    if(entry.darkveil){entry.cardArt=`darkveil-tiers.svg#tier-${entry.tier}`;entry.image=image('darkveil-tiers.svg')+`#tier-${entry.tier}`;}
  }

  catalog['ionic-force-displacers']={name:'Ionic Force Displacers',label:'ION FIELD',utility:'ionic-displacers',fieldUtility:true,width:2,height:3,stations:[{x:0,y:2,mesh:7}],fixedStations:true,output:0,skill:'Weapon Systems',price:100000,energyCost:12,security:4,threshold:20,crafting:'Infinium, 10 days',cardNumber:'B-108',color:'#67d9ef',image:image('ionic-displacers-floor.webp'),cardArt:'sic-art-ionic-displacers.webp',unstableOnImpairment:true};
  catalog['transport-scrambler']={name:'Transport Scrambler',label:'SCRAMBLER',utility:'transport-scrambler',fieldUtility:true,width:1,height:1,stations:[{x:0,y:0,mesh:7}],fixedStations:true,output:0,skill:'Engineering',price:8300,energyCost:4,security:4,threshold:13,crafting:'Endernium, 2 days',cardNumber:'B-20',color:'#bf92ee',image:image('transport-scrambler-floor.webp'),cardArt:'sic-art-transport-scrambler.webp'};
  catalog['hack-alert']={name:'Hack Alert',label:'HACK ALERT',addon:'any',width:0,height:0,stations:[],output:0,skill:'Computer Systems',price:2000,energyCost:1,security:null,threshold:null,crafting:'Drakkonite, 10 hours',cardNumber:'B-111',color:'#e5b76b',image:image('sic-art-hack-alert.webp'),cardArt:'sic-art-hack-alert.webp'};
  catalog['ion-disruptor']={name:'Ion Disruptor',label:'DISRUPTOR',weapon:true,weaponFamily:'ion-disruptor',ionDisruptor:true,tier:1,damageCount:5,damageDie:10,damageType:'ion',fireAu:20,shieldPiercing:true,ignoreReduction:true,cooldownSeconds:24,skill:'Weapon Systems',price:28500,energyCost:14,security:4,threshold:16,crafting:'Dark Phazon, 3 days',cardNumber:'B-107',width:2,height:6,mixed:true,exteriorRows:4,interiorWidth:1,interiorRows:2,fixedStations:true,stations:[{x:0,y:4,mesh:1}],output:0,color:'#75b4ff',image:image('ion-disruptor-control.webp'),sprite:'ion-disruptor-barrel.webp',cardArt:'sic-art-ion-disruptor.webp',unstableOnImpairment:true};
  catalog['gravity-absolution-field']={name:'Gravity Absolution Field',label:'GAF',gravityField:true,utility:'gravity-field',skill:'Engineering',width:4,height:4,stations:[{x:0,y:3,mesh:4}],fixedStations:true,color:'#7454b0',price:175000,energyCost:5,security:3,threshold:15,output:0,crafting:'Infinium, 10 days',cardNumber:'B-78',image:image('sic-art-gravity-absolution-field.webp')};
  catalog['land-wheels']={name:'Land Wheels',label:'WHEELS',exterior:true,multiMount:4,width:1,height:1,stations:[],color:'#6c97a7',price:200,energyCost:0,security:null,threshold:5,output:0,crafting:'Ragnaron, 3 hours',cardNumber:'B-72',image:image('sic-art-land-wheels.webp'),sprite:'sic-art-land-wheels.webp'};
  for(const entry of Object.values(catalog)){
    if(!entry.exterior&&!entry.bridgeAddon&&!entry.addon&&entry.width>0&&entry.height>0&&!entry.stations.length){entry.stations=[{x:0,y:entry.mixed?entry.exteriorRows:0,mesh:4}];entry.fixedStations=true;}
  }

  function componentDefinition(item) {
    const entry = definition(item?.type);
    let { width, height } = entry, stations = entry.stations;
    if(item?.type==='docking-bay'){width=Math.max(2,Math.min(60,Math.floor(Number(item.bayWidth)||2)));height=Math.max(2,Math.min(60,Math.floor(Number(item.bayHeight)||2)));}
    if(item?.type==='brig'){width=Math.max(1,Math.min(60,Math.floor(Number(item.brigWidth)||1)));height=Math.max(1,Math.min(60,Math.floor(Number(item.brigHeight)||1)));}
    if(entry.mixed){
      let exteriorCells=Array.from({length:entry.exteriorRows},(_,y)=>({x:0,y}));
      const turns=((Math.round(Number(item?.rotation||0)/90)%4)+4)%4;
      for(let i=0;i<turns;i++){const rotate=s=>({...s,x:height-1-s.y,y:s.x,mesh:s.mesh===undefined?undefined:s.mesh%3*3+2-Math.floor(s.mesh/3)});exteriorCells=exteriorCells.map(rotate);stations=stations.map(rotate);[width,height]=[height,width];}
      return {...entry,width,height,stations,exteriorCells};
    }
    if(entry.fixedStations){
      const turns=((Math.round(Number(item?.rotation||0)/90)%4)+4)%4;
      for(let n=0;n<turns;n++){stations=stations.map(s=>({...s,x:height-1-s.y,y:s.x,mesh:s.mesh%3*3+2-Math.floor(s.mesh/3)}));[width,height]=[height,width];}
      return {...entry,width,height,stations};
    }
    // New purchases use corners; old saves retain their station coordinates and occupants.
    if (item?.stationLayout === "corners-v1" && stations.length && !entry.fixedStations && item.type!=='meeting-room') {
      stations = perimeterStations(width, height, stations.length);
    }
    if (Number(item?.rotation) % 180 === 90) {
      stations = stations.map(s => ({ x: height - 1 - s.y, y: s.x, mesh: s.mesh % 3 * 3 + 2 - Math.floor(s.mesh / 3) }));
      [width, height] = [height, width];
    }
    return { ...entry, width, height, stations };
  }

  function gridColumns(record = {}) {
    const ship = record.ship || record;
    return Math.max(20, Math.min(60, Math.round(Number(ship.zoneColumns) || 20)));
  }
  function gridRows(record = {}) {
    const ship = record.ship || record, columns = gridColumns(ship);
    return Math.min(60, Math.max(20, Math.round(Number(ship.zoneRows) || 20), Math.floor(Math.max(0, ...(ship.gridCells || [])) / columns) + 1));
  }
  function gridSides(ship) {
    const columns = gridColumns(ship), rows = gridRows(ship);
    return [
      {name:'top', offset:-columns, valid:n=>n>=columns},
      {name:'right', offset:1, valid:n=>n%columns<columns-1},
      {name:'bottom', offset:columns, valid:n=>n<columns*(rows-1)},
      {name:'left', offset:-1, valid:n=>n%columns>0},
    ];
  }
  function rectangleCells(ship, origin, width, height) {
    const columns = gridColumns(ship), rows = gridRows(ship);
    if (!Number.isInteger(origin) || origin < 0 || origin % columns + width > columns || Math.floor(origin / columns) + height > rows) return [];
    return Array.from({length:width*height}, (_,i)=>origin + Math.floor(i/width)*columns + i%width);
  }
  function outerSpace(ship) {
    const columns=gridColumns(ship),rows=gridRows(ship),hull=new Set([...(ship.gridCells||[]),...triangleCells(ship)]),sides=gridSides(ship),outside=new Set(),queue=[];
    for(let n=0;n<rows*columns;n++) if((n<columns||n>=(rows-1)*columns||n%columns===0||n%columns===columns-1)&&!hull.has(n)){outside.add(n);queue.push(n);}
    for(let i=0;i<queue.length;i++)for(const side of sides){const n=queue[i]+side.offset;if(side.valid(queue[i])&&!hull.has(n)&&!outside.has(n)){outside.add(n);queue.push(n);}}
    return outside;
  }
  function segmentDefinition(item, segment) {
    const entry=definition(item.type);
    let width=segment==='exterior'?(entry.width||1):(entry.interiorWidth||1),height=segment==='exterior'?entry.exteriorRows:(entry.interiorRows||2);
    let stations=segment==='interior'?(entry.stations||[]).map(s=>({...s,y:s.y-entry.exteriorRows})):[];
    const rotation=Number(segment==='exterior'?item.exteriorRotation:item.rotation)||0;
    for(let i=0;i<((rotation/90)%4+4)%4;i++){stations=stations.map(s=>({...s,x:height-1-s.y,y:s.x,mesh:s.mesh%3*3+2-Math.floor(s.mesh/3)}));[width,height]=[height,width];}
    return {...entry,width,height,stations,exterior:segment==='exterior',segment,rotation,exteriorCells:[]};
  }
  function placementParts(item, placement) {
    if(definition(item?.type).addon)return [];
    const data=definition(item?.type);
    if(data.hullSystem)return [];
    if(data.multiMount)return (Array.isArray(placement.mountCells)?placement.mountCells:[]).map(cell=>({cell,entry:componentDefinition(item)}));
    if(definition(item?.type).mixed && Number.isInteger(placement.exteriorCell))return [
      {cell:placement.cell,entry:segmentDefinition(item,'interior')},
      {cell:placement.exteriorCell,entry:segmentDefinition(item,'exterior')},
    ];
    return [{cell:placement.cell,entry:componentDefinition(item)}];
  }
  function placementSquares(ship, item, placement) {
    return placementParts(item,placement).flatMap(part=>rectangleCells(ship,part.cell,part.entry.width,part.entry.height));
  }
  function exteriorPlacement(ship, type, origin, ignoreId = "") {
    const item=(ship.sicInventory||[]).find(i=>i.id===ignoreId),entry=item?componentDefinition(item):definition(type);
    const cells=rectangleCells(ship,origin,entry.width,entry.height),outside=outerSpace(ship),hull=new Set(ship.gridCells||[]),sides=gridSides(ship),occupied=buildLayout(ship).footprint;
    return cells.length===entry.width*entry.height && cells.every(n=>outside.has(n)&&(!occupied.has(n)||occupied.get(n).sicId===ignoreId)) &&
      (entry.thruster ? sides.some(side=>{const edge=cells.filter(n=>!cells.includes(n+side.offset));return edge.length>0&&edge.some(n=>side.valid(n)&&hull.has(n+side.offset)&&!triangleCells(ship).includes(n+side.offset));}) : cells.some(n=>sides.some(side=>side.valid(n)&&hull.has(n+side.offset))));
  }
  function mixedPlacement(ship,item,origin,exteriorCell) {
    const entry=componentDefinition(item);
    if(!entry.mixed)return false;
    const parts=placementParts(item,{cell:origin,exteriorCell}),hull=new Set(ship.gridCells||[]),outside=outerSpace(ship),occupied=buildLayout(ship).footprint;
    const interior=[],exterior=[];
    for(const part of parts){
      const cells=rectangleCells(ship,part.cell,part.entry.width,part.entry.height);
      if(cells.length!==part.entry.width*part.entry.height)return false;
      for(let i=0;i<cells.length;i++){
        const n=cells[i],ext=part.entry.exterior||part.entry.exteriorCells?.some(c=>c.x===i%part.entry.width&&c.y===Math.floor(i/part.entry.width));
        if(ext?!outside.has(n):!hull.has(n))return false;
        if(occupied.has(n)&&occupied.get(n).sicId!==item.id)return false;
        (ext?exterior:interior).push(n);
      }
    }
    const inside=new Set(interior),sides=gridSides(ship);
    return exterior.some(n=>sides.some(side=>side.valid(n)&&inside.has(n+side.offset)));
  }
  function multiMountPlacement(ship,item,cells,complete=true) {
    const count=definition(item?.type).multiMount;
    return Boolean(count&&Array.isArray(cells)&&cells.length>0&&cells.length<=(count)
      &&(!complete||cells.length===count)&&new Set(cells).size===cells.length
      &&cells.every(n=>Number.isInteger(n)&&exteriorPlacement(ship,item.type,n,item.id)));
  }
  function hullSymmetry(record) {
    const ship=record.ship||record,hull=new Set(ship.gridCells||[]),columns=gridColumns(ship);
    if(!hull.size)return {horizontal:false,vertical:false,symmetric:false};
    const xs=[...hull].map(n=>n%columns),ys=[...hull].map(n=>Math.floor(n/columns));
    const xSum=Math.min(...xs)+Math.max(...xs),ySum=Math.min(...ys)+Math.max(...ys);
    const vertical=[...hull].every(n=>hull.has(Math.floor(n/columns)*columns+xSum-n%columns));
    const horizontal=[...hull].every(n=>hull.has((ySum-Math.floor(n/columns))*columns+n%columns));
    return {horizontal,vertical,symmetric:horizontal||vertical};
  }
  catalog['mining-laser']={name:'Mining Lasers',label:'MINING',utility:'mining-laser',crewRoom:true,localOnly:true,skill:'Engineering',price:12000,energyCost:3,security:3,threshold:6,crafting:'Necronium, 1 day',cardNumber:'A-120',width:1,height:4,mixed:true,exteriorRows:3,interiorWidth:1,interiorRows:1,fixedStations:true,stations:[{x:0,y:3,mesh:7}],output:0,color:'#dbbb68',image:image('mining-laser-floor.webp'),sprite:'mining-laser-barrel.webp',cardArt:'mining-laser-card.webp'};
  catalog['vulture-drone']={name:'Vulture Drone',label:'SALVAGE',utility:'vulture-drone',crewRoom:true,localOnly:true,skill:'Engineering',price:12000,energyCost:2,security:3,threshold:25,masking:10,crafting:'Endernium, 2 days',cardNumber:'A-121',width:1,height:2,edge:true,fixedStations:true,stations:[{x:0,y:1,mesh:7}],output:0,color:'#d6a669',destroyedOnImpairment:true,image:image('vulture-drone-floor.webp'),cardArt:'vulture-drone-card.webp'};
  for(const type of ['vr-training-room','medbay','gym','library','meeting-room','docking-bay','science-lab','surv-camera','gravity-absolution-field'])catalog[type].cardArt='card-'+type+'-equipment.webp';
  catalog['science-lab'].image=image('science-lab-floorplan-v2.webp');catalog['science-lab'].cardArt='card-science-lab-equipment.webp';
  // Card equipment illustrations are independent from floorplans and exterior sprites.
  for(const [type,data] of Object.entries(catalog)) {
    const family=["missile-launcher","rapid-laser","ion-pulse-cannon","warp-drive","darkveil","antenna","beam-laser","ripple-cannon","cpu-security","hacking-module","repair-drone"].find(prefix=>type.startsWith(prefix+'-'));
    const single={"ballistic-rail-cannon":"rail-cannon","ew-ftl-drive":"ew-ftl-drive","cloaking-device":"cloaking-device","probe-launcher":"probe-launcher","backup-generator":"backup-generator","manipulation-arm":"manipulation-arm","tractor-beam":"tractor-beam","escape-pods":"escape-pods","ripple-reflector":"ripple-reflector","bar":"bar","brig":"brig","scramble-box":"scramble-box","ship-ai":"ship-ai","holographic-projector":"holographic-projector","decent-hover":"decent-hover","transporter":"transporter"}[type];
    if(family||single)data.cardArt=`card-${family||single}-equipment-v2.webp`;
  }
  // Jason-approved tier illustrations; map and Console assets remain independent.
  for(let tier=1;tier<=5;tier++)catalog[`rapid-laser-${tier}`].cardArt=`sic-rapid-laser-${tier}-approved.png`;
  // Reuse the verified original tier equipment on cards; placement assets stay unchanged.
  for(let tier=1;tier<=5;tier++)catalog[`missile-launcher-${tier}`].cardArt=`sic-art-missile-launcher-${tier}.webp`;
  for(let tier=1;tier<=4;tier++)catalog[`antenna-${tier}`].cardArt=`antenna-${tier}.webp`;
  for(const tier of ['zero',1,2,3,4,5,'x'])catalog[`warp-drive-${tier}`].cardArt=`sic-art-warp-drive-${tier}.webp`;
  for(let tier=1;tier<=5;tier++)catalog[`repair-drone-${tier}`].cardArt=`repair-drone-${tier}-sprite.webp`;
  for(let tier=1;tier<=8;tier++)catalog[`beam-laser-${tier}`].cardArtAtlas={src:'beam-laser-tier-atlas.png',columns:4,rows:2,index:tier-1,cellWidth:384,cellHeight:512};
  for(let tier=1;tier<=8;tier++)catalog[`ripple-cannon-${tier}`].cardArtAtlas={src:'ripple-cannon-tier-atlas.png',columns:4,rows:2,index:tier-1,cellWidth:384,cellHeight:512};
  [[0,0,400,724],[400,0,380,724],[780,0,455,724],[1235,0,425,724],[1660,0,512,724]].forEach((rect,index)=>{catalog[`ion-pulse-cannon-${index+1}`].cardArtAtlas={src:'ion-pulse-cannon-tier-atlas.png',sourceWidth:2172,sourceHeight:724,rect};});
  for(let tier=1;tier<=8;tier++)catalog[`cpu-security-${tier}`].cardArtAtlas={src:'cpu-security-tier-atlas.png',columns:4,rows:2,index:tier-1,cellWidth:443.5,cellHeight:443.5};
  for(let tier=1;tier<=5;tier++)catalog[`hacking-module-${tier}`].cardArtAtlas={src:'hacking-module-tier-atlas.png',sourceWidth:1983,sourceHeight:793,rect:[(tier-1)*396.6,120,396.6,520]};
  for(let tier=1;tier<=10;tier++)catalog[`darkveil-${tier}`].cardArtAtlas={src:'darkveil-tier-atlas.png',columns:5,rows:2,index:tier-1,cellWidth:396.6,cellHeight:396.5};
  function installedItems(record) {
    const ship=record.ship||record,ids=new Set((ship.placements||[]).map(p=>p.sicId));
    return (ship.sicInventory||[]).filter(i=>ids.has(i.id));
  }
  function operational(item) {return !item.disabled&&!['offline','powered-down','destroyed'].includes(item.status);}
  function oxygenEnabled(record) {
    const ship=record?.ship||record||{}, systems=installedItems(ship).filter(i=>i.type==='life-support');
    return ship.oxygenEnabled!==false&&(systems.some(i=>operational(i)&&!i.impaired&&i.status!=='impaired'&&!(i.impairmentPoints>0)));
  }
  function gravityEnabled(record) {
    const ship=record?.ship||record||{},systems=installedItems(ship).filter(i=>i.type==='life-support');
    return ship.gravityEnabled!==false&&(!systems.length||systems.some(i=>operational(i)&&!i.impaired&&i.status!=='impaired'));
  }
  function updateMovementGravity(action,scale) {
    if(action?.kind!=='move'||action.gravityScale===scale)return;
    const previous=action.gravityScale??1,ratio=previous/scale,route=action.routeSegment||[];
    const oldMove=Math.max(0,action.total-(action.doorDelay||0)),step=route.length?oldMove/route.length:oldMove;
    let elapsed=Math.max(0,action.total-action.remaining),adjusted=0;
    // Preserve progress through each door and walking segment when the speed changes.
    for(const point of route.length?route:[{}]){
      const door=point.doorKey? .6:0;
      const wait=Math.min(elapsed,door);adjusted+=wait;elapsed-=wait;
      const walked=Math.min(elapsed,step);adjusted+=walked*ratio;elapsed-=walked;
    }
    action.total=(action.doorDelay||0)+oldMove*ratio;
    action.remaining=Math.max(0,action.total-adjusted);
    action.moveSpeed=Math.max(.1,(Number(action.moveSpeed)||1)/ratio);
    action.gravityScale=scale;
  }
  // Installation alone imposes the runway rule; a working eligible Hover system overrides it.
  function requiresLandingStrip(record) {
    const items=installedItems(record.ship||record);
    if(!items.some(i=>i.type==='land-wheels'||definition(i.type).landing==='aerofoil'))return false;
    const hover=items.some(i=>definition(i.type).landing==='hover'&&operational(i)&&!i.impaired);
    return !(hover&&capabilities(record).some(c=>c.key==='hover'&&c.available));
  }
  function capabilities(record) {
    const ship=record.ship||record,items=installedItems(ship),speed=propulsion(ship).moveSpeed,result=[];
    const add=(key,title,detail,available=true)=>result.push({key,title,detail,available});
    const life=items.filter(i=>i.type==='life-support');
    if(items.some(i=>definition(i.type).surveillance))add('surveillance','Ship-wide surveillance','Automatic intruder alerts, door closure and a staffed camera station.',items.some(i=>definition(i.type).surveillance&&operational(i)&&!i.impaired&&!i.impairmentPoints&&i.status!=='impaired'));
    for(const [type,title,detail]of [['tractor-beam','Tractor manipulation','Range 2 units; target hull at most half this ship. Active shields block capture.'],['manipulation-arm','External robotic arm','Manipulates objects in the same hex; automatically rescues drifting characters into the ship beside an airlock.'],['docking-bay','Internal docking','Up to four ships; combined Hull at most half the carrier Hull. Decompression or shield doorway.'],['escape-pods','Emergency evacuation','Three occupants per pod; atmospheric entry, parachutes and a distress beacon.'],['ripple-reflector','Ripple reflection','Returns Ripple attacks at doubled-distance damage reduction.']])if(items.some(i=>i.type===type))add(type,title,detail,items.some(i=>i.type===type&&operational(i)));
    if(life.length){
      add('oxygen','Breathable atmosphere',ship.oxygenEnabled===false?'Oxygen recycling off: check the oxygen countdown.':'Life Support atmospheric recycling system',oxygenEnabled(ship)&&life.some(operational));
      add('gravity','Artificial gravity',gravityEnabled(ship)?'Gravity on': 'Gravity off: movement halved; characters float.',gravityEnabled(ship));
    }
    if(items.some(i=>i.type==='nutritional-supplement'))add('nutrition','On-board food dispenser','Nut Supplement flavor mixer',items.some(i=>i.type==='nutritional-supplement'&&operational(i)));
    for(const kind of ['hover','aerofoil']){
      const item=items.find(i=>definition(i.type).landing===kind);if(!item)continue;
      const def=definition(item.type),placement=(ship.placements||[]).find(p=>p.sicId===item.id);
      const valid=(ship.gridCells||[]).length<=def.hullLimit&&(kind==='hover'?multiMountPlacement(ship,item,placement?.mountCells):hullSymmetry(ship).symmetric);
      add(kind,kind==='hover'?'Vertical planetary landing':'Runway landing',`${speed*(kind==='hover'?10:40)} MPH maximum in atmosphere. ${kind==='hover'?'Four external hover generators.':'Requires Land Wheels and a long, flat runway; minimum Move 5 (200 MPH) to land.'}${item.impaired||item.status==='impaired'?' Impaired: atmospheric entry causes 8D10 Heat hull damage automatically.':''}`,operational(item)&&valid&&(kind==='hover'||speed>=5&&items.some(i=>i.type==='land-wheels'&&operational(i))));
    }
    if(items.some(i=>i.type==='land-wheels'))add('land-wheels','Surface driving','At 1–6 EN: maximum Move = 10 × EN; MPH = 20 + 10 × EN. Starts at Move 1; +1 per move action. Each impairment removes 25% of undamaged maximum. Narrative driving rule retained for future travel; installation costs 0 EN. Campaign surface arrival and departure require a Landing Strip unless eligible Hover Generators are available.',items.some(i=>i.type==='land-wheels'&&operational(i)));
    if(items.some(i=>i.type==='gravity-absolution-field'))add('gravity-absolution-field','Black-hole immunity','When active: no gravitational pull, movement penalty or center damage. Requires shields, suspends protection, costs 3 AU / 12 seconds.',items.some(i=>i.type==='gravity-absolution-field'&&operational(i)&&!i.impairmentPoints&&!i.impaired));
    if(items.some(i=>definition(i.type).shipAi))add('ai','On-board ship AI','Ship AI system installed',items.some(i=>definition(i.type).shipAi&&operational(i)));
    for(const [type,title,detail]of [['vr-training-room','Virtual training and recreation','Daily crew skill training and custom simulations.'],['medbay','On-board medical treatment','Automatic recovery: 1 HP every 3 seconds; 60-second preparation at 0 HP, five-minute revival deadline.'],['library','Galactic research library','Local database and shared crew research.'],['meeting-room','Crew briefing room','Private planning and shared briefing records.']])if(items.some(i=>i.type===type))add(type,title,detail,items.some(i=>i.type===type&&operational(i)));
    return result;
  }
  function capabilityMarkup(record) {
    const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const entries=capabilities(record);
    return `<h3>Ship Capabilities</h3>${entries.length?`<ul>${entries.map(c=>`<li data-capability="${c.key}" class="${c.available?'available':'unavailable'}"><strong>${escape(c.title)}</strong><span>${escape(c.detail)}</span>${c.available?'':'<b>Unavailable</b>'}</li>`).join('')}</ul>`:'<p>No installed landing or living-support systems.</p>'}`;
  }
  function remapSquare(square, from, to) {
    const x=Number(square)%gridColumns(from)+(Number(to.originX)||0)-(Number(from.originX)||0);
    const y=Math.floor(Number(square)/gridColumns(from))+(Number(to.originY)||0)-(Number(from.originY)||0);
    return y*gridColumns(to)+x;
  }
  function resizeZone(ship, columns, rows, dx=0, dy=0) {
    const next={...ship,zoneColumns:columns,zoneRows:rows,originX:(Number(ship.originX)||0)+dx,originY:(Number(ship.originY)||0)+dy};
    const map=n=>remapSquare(n,ship,next);
    next.gridCells=(ship.gridCells||[]).map(map);next.triangleCells=triangleCells(ship).map(map);
    const finishes = savedFloorFinishes(ship);
    if (finishes) next.floorFinishes = Object.fromEntries(Object.entries(finishes).map(([square, id]) => [map(Number(square)), id]));
    next.placements=(ship.placements||[]).map(p=>({...p,cell:map(p.cell),...(Number.isInteger(p.exteriorCell)?{exteriorCell:map(p.exteriorCell)}:{}),...(Array.isArray(p.mountCells)?{mountCells:p.mountCells.map(map)}:{})}));
    next.airlocks=(ship.airlocks||[]).map(a=>({...a,square:map(a.square)}));
    if(ship.breachState)next.breachState={...ship.breachState,holes:Object.fromEntries(Object.entries(ship.breachState.holes||{}).map(([id,h])=>[id,{...h,square:map(h.square)}]))};
    next.doorStates=Object.fromEntries(Object.entries(ship.doorStates||{}).map(([key,value])=>[key.split(':').map(n=>map(Number(n))).sort((a,b)=>a-b).join(':'),value]));
    return next;
  }
  function walkingMilliseconds(from, to, speed, columns=20) {
    const point=p=>({x:p.square%columns*3+p.mesh%3,y:Math.floor(p.square/columns)*3+Math.floor(p.mesh/3)});
    const a=point(from),b=point(to);
    return Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)*3000/Math.max(.1,Number(speed)||.1));
  }
  function playWalkingAnimation(animation,duration,hasGravity,onWalking,control) {
    return new Promise(resolve=>{
      let remaining=duration,last=performance.now(),rate=hasGravity()?1:.5,timer,interval,done=false;
      animation.playbackRate=rate;onWalking(rate===1);
      const finish=()=>{if(done)return;done=true;clearTimeout(timer);clearInterval(interval);onWalking(false);resolve();};
      const tick=()=>{
        const now=performance.now();remaining-=Math.max(0,now-last)*rate;last=now;
        control?.onProgress?.(Math.max(0,Math.min(1,1-remaining/duration)));
        if(control?.cancelled){animation.cancel();finish();return;}
        if(remaining<=0){finish();return;}
        const next=hasGravity()?1:.5;
        if(next!==rate){rate=next;animation.updatePlaybackRate(rate);onWalking(rate===1);}
        // Off-screen iframe painting must not keep a completed game move pending.
        clearTimeout(timer);timer=setTimeout(finish,remaining/rate+30);
      };
      tick();if(!done)interval=setInterval(tick,200);
      animation.finished.then(finish,finish);
    });
  }

  function propulsion(record) {
    const ship = record.ship || record, count = new Set(ship.gridCells || []).size;
    const limits = [4,5,6,7,8,9,10,11,12,13,14,16,18,20,23,26,30,34,40,50,70,90,100,120,150,200,250,300,350,400];
    const index = limits.findIndex(limit => count <= limit);
    const hsm = count < 4 ? 0 : index < 0 ? -10 - Math.floor((count - 401) / 50) : 20 - index;
    const inventory = new Map((ship.sicInventory || []).map(item => [item.id, item]));
    const thrusters = (ship.placements || []).map(p => ({ item: inventory.get(p.sicId), p })).filter(({item,p}) => item && definition(item.type).thruster && !item.disabled && !["destroyed","offline","powered-down"].includes(item.status) && exteriorPlacement(ship,item.type,p.cell,item.id)).slice(0,4);
    const impulses = thrusters.map(({item}) => Math.trunc(hsm / 2) + definition(item.type).impulseBonus);
    const rawSpeed = impulses.reduce((a,b) => a+b,0), moveSpeed = Math.max(0,rawSpeed);
    return { hsm, impulses, rawSpeed, moveSpeed, exhaust: thrusters.reduce((n,{item}) => n + definition(item.type).exhaust,0), evadeCount: thrusters.filter(({item}) => !item.impaired && item.status !== "impaired").length, evadeDie: moveSpeed < 4 ? 4 : moveSpeed < 8 ? 6 : moveSpeed < 12 ? 8 : moveSpeed < 16 ? 10 : 12 };
  }

  function exteriorError(ship = {}) {
    ship ||= {};
    if (['gridCells','sicInventory','placements'].some(key => ship[key] !== undefined && !Array.isArray(ship[key]))) return "Invalid starship construction data.";
    if ((ship.sicInventory || []).some(item => !item || typeof item !== 'object') || (ship.placements || []).some(item => !item || typeof item !== 'object')) return "Invalid starship component data.";
    const triangleIssue=triangleError(ship);if(triangleIssue)return triangleIssue;
    const inventory = ship.sicInventory || [];
    const installed = new Set((ship.placements || []).map(p => p.sicId));
    for(const item of inventory.filter(i=>definition(i.type).hullUpgrade&&!i.pendingDisposition)){
      if(inventory.filter(i=>i.type===item.type&&installed.has(i.id)&&!i.pendingDisposition).length>1)return `Only one ${definition(item.type).name} per ship.`;
      if(!installed.has(item.id)||item.storage)continue;
    }
    if(installed.size!==(ship.placements||[]).length)return 'Each SIC may be installed only once; Hover stores its four mounts together.';
    if (inventory.filter(item => installed.has(item.id) && definition(item.type).bridge).length > 1) return "A ship may have only one Bridge or Cockpit.";
    if (inventory.filter(item => installed.has(item.id) && definition(item.type).sensor).length > 1) return "A ship may have only one installed Sensor system.";
    if (inventory.filter(item => installed.has(item.id) && definition(item.type).darkveil).length > 1) return "A ship may have only one installed Darkveil.";
    if (inventory.filter(item => installed.has(item.id) && definition(item.type).warp).length > 1) return "A ship may have only one installed Warp Drive, including EW-FTL. Move the extra drive to Storage.";
    if (inventory.filter(item => installed.has(item.id) && definition(item.type).shipAi).length > 1) return "A ship may have only one Ship AI per bridge.";
    if (inventory.filter(item => installed.has(item.id) && definition(item.type).thruster).length > 4) return "A ship may have at most four installed thrusters.";
    const engines=(ship.placements||[]).map(p=>({p,item:inventory.find(i=>i.id===p.sicId)})).filter(e=>e.item&&definition(e.item.type).engine);
    for(let a=0;a<engines.length;a++)for(let b=a+1;b<engines.length;b++){
      const left=engines[a],right=engines[b];
      if(left.item.type!=='backup-generator'&&right.item.type!=='backup-generator'&&!attachments(ship,left.item.id,'power-core-damper').length&&!attachments(ship,right.item.id,'power-core-damper').length)continue;
      const ld=componentDefinition(left.item),rd=componentDefinition(right.item),columns=gridColumns(ship),gap=Math.max(engineClearance(ship,left.item),engineClearance(ship,right.item));
      const lc=rectangleCells(ship,left.p.cell,ld.width,ld.height),rc=rectangleCells(ship,right.p.cell,rd.width,rd.height);
      if(lc.some(x=>rc.some(y=>Math.abs(Math.floor(x/columns)-Math.floor(y/columns))+Math.abs(x%columns-y%columns)<=gap)))return `Engines require ${gap} clear grid square${gap===1?'':'s'} between them.`;
    }
    for (const p of ship.placements || []) {
      const item = inventory.find(item => item.id === p.sicId);
      const data=definition(item?.type);
      if(['bar','hibernation-chamber','brig'].includes(item?.type)){
        const d=componentDefinition(item),cells=placementSquares(ship,item,p),hull=new Set(ship.gridCells||[]);
        if(cells.length!==d.width*d.height||cells.some(n=>!hull.has(n)))return `${data.name} needs ${d.width*d.height} purchased Hull squares inside the ship.`;
        if((ship.placements||[]).some(other=>other.sicId!==p.sicId&&placementSquares(ship,inventory.find(i=>i.id===other.sicId),other).some(n=>cells.includes(n))))return `${data.name} cannot overlap another SIC.`;
      }
      if(data.probeLauncher&&(ship.sicInventory||[]).filter(i=>definition(i.type).probe&&i.attachTo===item.id&&!i.storage&&!i.pendingDisposition&&i.status!=='destroyed'&&(ship.placements||[]).some(p=>p.sicId===i.id)).length>4)return 'A Probe Launcher holds at most four probes.';
      if(data.addon){const host=addonHost(ship,item);if(!host||host.placement.cell!==p.cell)return `${data.name} must be attached to an installed ${data.addon==='any'?'SIC with a damage threshold':data.addon}.`;if(data.hullUpgrade&&inventory.filter(i=>i.type===item.type&&installed.has(i.id)&&!i.pendingDisposition).length>1)return `Only one ${data.name} per ship.`;if(data.shieldRecovery&&inventory.filter(i=>i.type===item.type&&i.attachTo===item.attachTo&&!i.pendingDisposition).length>1)return 'Only one of each recovery add-on per Shield system.';if(data.staticShield&&inventory.filter(i=>i.type===item.type&&i.attachTo===item.attachTo&&!i.pendingDisposition).length>1)return 'Only one Static Shields add-on per Shield system.';if(item.type==='power-core-damper'&&attachments(ship,item.attachTo,item.type).length>1)return 'Only one Power Core Damper per Engine.';continue;}
      if(data.bridgeAddon){
        if(!bridgeAddonPlacement(ship,p.cell))return `${data.name} must be installed on a Bridge or Cockpit.`;
        continue;
      }
      if(item?.type==='scramble-box'&&(ship.placements||[]).some(other=>other.sicId!==p.sicId&&inventory.find(i=>i.id===other.sicId)?.type==='scramble-box'&&Math.abs(other.cell%gridColumns(ship)-p.cell%gridColumns(ship))+Math.abs(Math.floor(other.cell/gridColumns(ship))-Math.floor(p.cell/gridColumns(ship)))===1))return 'Scramble Boxes cannot be adjacent to one another.';
      if(data.lockSharing){const layout=buildLayout(ship);if(!layout.sides.some(side=>side.valid(p.cell)&&definition(layout.footprint.get(p.cell+side.offset)?.type).lockOn))return 'Place the Lock-On Triangulator directly adjacent to an installed Lock-On system.';}
      if(data.landing||data.multiMount){
        if(inventory.filter(i=>installed.has(i.id)&&i.type===item.type).length>1)return `Only one ${data.name} may be installed.`;
        if((ship.gridCells||[]).length>data.hullLimit)return `${data.name} supports at most ${data.hullLimit} hull squares.`;
        if(data.landing==='aerofoil'&&!inventory.some(i=>i.type==='land-wheels'&&installed.has(i.id)&&!i.storage&&!i.pendingDisposition))return 'Decent (Aerofoil) requires installed Land Wheels.';
        if(data.hullSystem&&!hullSymmetry(ship).symmetric)return 'Decent (Aerofoil) requires a horizontally or vertically symmetrical hull.';
        if(data.multiMount&&!multiMountPlacement(ship,item,p.mountCells))return `${data.name} requires four separate exterior mounts, each attached to the hull.`;
        if(data.hullSystem||data.multiMount)continue;
      }
      if(item&&definition(item.type).mixed&&!mixedPlacement(ship,item,p.cell,p.exteriorCell))return `${definition(item.type).name} needs its control room inside the hull and its barrel outside an outer wall.`;
      if (item && definition(item.type).edge && !componentAtEdge(ship, p.cell, item)) return `${definition(item.type).name} must be inside the ship, against an outer hull wall.`;
      if (item && definition(item.type).exterior && !exteriorPlacement(ship, item.type, p.cell, item.id)) return "Exterior SICs must attach to an outer hull wall, outside the ship and clear of other SICs.";
    }
    return "";
  }

  function edgePlacement(ship, cell) {
    const SIDES=gridSides(ship);
    const hull = new Set(ship.gridCells || []);
    if (!Number.isInteger(cell) || !hull.has(cell)) return false;
    const queue = SIDES.filter(s => !s.valid(cell) || !hull.has(cell+s.offset));
    if (queue.some(s=>!s.valid(cell))) return true;
    const frontier = queue.map(s=>cell+s.offset), seen = new Set(frontier);
    for (let i=0;i<frontier.length;i++) for (const side of SIDES) {
      const current=frontier[i], next=current+side.offset;
      if (!side.valid(current)) return true;
      if (!hull.has(next) && !seen.has(next)) {seen.add(next);frontier.push(next);}
    }
    return false;
  }

  function componentAtEdge(ship, origin, item) {
    const {width,height}=componentDefinition(item),cells=rectangleCells(ship,origin,width,height),hull=new Set(ship.gridCells||[]);
    return cells.length===width*height && cells.every(n=>hull.has(n)) && cells.some(n=>edgePlacement(ship,n));
  }

  function sensorStats(record) {
    if(record.lazyLayout&&record.sensorSummary)return record.sensorSummary;
    const ship = record.ship || record, ids = new Set((ship.placements || []).map(p => p.sicId));
    const item = (ship.sicInventory || []).find(i => ids.has(i.id) && definition(i.type).sensor && !i.disabled && !['disabled','offline','powered-down','destroyed'].includes(i.status));
    if (!item) return {range:0,diceCount:0,die:0,dice:[]};
    const def = definition(item.type), impaired = item.impaired || item.status === 'impaired' || item.impairmentPoints>0;
    const antennas=(ship.sicInventory||[]).filter(i=>ids.has(i.id)&&definition(i.type).antenna&&!i.disabled&&!['disabled','offline','powered-down','destroyed'].includes(i.status));
    const dice=[...Array(def.diceCount).fill(impaired?def.impairedDie:def.die),...antennas.map(i=>{const d=definition(i.type);return i.impaired||i.status==='impaired'||i.impairmentPoints>0?d.impairedDie:d.bonusDie;})];
    return {range:(impaired?def.impairedRange:def.range)+antennas.reduce((sum,i)=>sum+definition(i.type).rangeBonus,0),diceCount:dice.length,die:dice[0],dice};
  }
  function firewallStats(record) {
    const ship=record.ship||record,ids=new Set((ship.placements||[]).map(p=>p.sicId));
    return Math.max(0,...(ship.sicInventory||[]).filter(i=>ids.has(i.id)&&!i.disabled&&!['offline','powered-down','destroyed'].includes(i.status)).map(i=>Math.max(0,(definition(i.type).firewall||0)-Math.max(0,Number(i.impairmentPoints)||(i.impaired||i.status==='impaired'?1:0)))));
  }

  function cloaked(record) {
    const ship=record.ship||record, id=ship.cloakState?.sicId;
    return Boolean(ship.cloakState?.active&&installedItems(ship).some(i=>i.id===id&&definition(i.type).cloaking&&operational(i)&&!i.impaired&&!i.impairmentPoints&&i.status!=='impaired'));
  }
  function scaleRank(record) { const n=(record.ship||record).gridCells?.length||record.hullCount||record.size||0;return n<=26?1:n<=50?2:n<=100?3:n<=200?4:5; }
  function shipHeading(record){const d=record.navigation?.direction;if(d&&Number.isFinite(d.q)&&Number.isFinite(d.r)&&(d.q||d.r))return Math.atan2(1.5*d.r,Math.sqrt(3)*(d.q+d.r/2))*180/Math.PI+90;return Number(record.mapHeading??record.ship?.mapHeading)||0;}
  function shipIconId(record={}) { const value=Number(record.ship?.mapIcon??record.mapIcon);return Number.isInteger(value)&&value>=1&&value<=8?value:1; }
  function shipIcon(record={}) { return `ship-token-${shipIconId(record)}-v1.webp`; }
  function shipColor(record) {const color=record.mapColor||record.ship?.mapColor;if(/^#[0-9a-f]{6}$/i.test(color||''))return color;const palette=['#65cbea','#ffa66b','#b29cff','#7ce0a0','#f38cbd','#f4db79'];let hash=0;for(const c of String(record.id||record.title||''))hash=(hash*31+c.charCodeAt(0))>>>0;return palette[hash%palette.length];}
  function gravityFieldActive(record) {
    const ship=record.ship||record,state=ship.gravityFieldState,items=installedItems(record);
    return Boolean(state?.active&&items.some(i=>definition(i.type).shield&&operational(i))&&items.some(i=>i.id===state.sicId&&definition(i.type).gravityField&&operational(i)&&!i.impaired&&!i.impairmentPoints&&i.status!=='impaired'));
  }
  function masking(record) {
    if((record.ship||record).cleanserState?.phase==='charging')return 0;
    const ship = record.ship || record, installed = new Set((ship.placements || []).map(p => p.sicId));
    const darkveils=(ship.sicInventory || []).filter(item => installed.has(item.id) && definition(item.type).darkveil && !item.disabled && !["destroyed", "offline", "powered-down"].includes(item.status));
    const darkveil = darkveils.length?Math.max(...darkveils.map(item=>Number(definition(item.type).darkveil)-5*Math.max(Number(item.impairmentPoints)||0,item.impaired||item.status==='impaired'?1:0))):0;
    const stats = propulsion(record);
    return stats.hsm + stats.exhaust + darkveil + (cloaked(record)?(Number(record.currentShieldHp??ship.currentShieldHp??Object.values(record.shieldSystems||ship.shieldSystems||{}).reduce((n,s)=>n+Number(s.hp||0),0))>0?10:['powered','drift'].includes(record.navigation?.phase)&&record.navigation.speed>0?25:50):0) + staticShieldCount(record)*4;
  }

  function floorplanStyle(type, column = 0, row = 0, cell=null) {
    const entry = cell||definition(type);
    if (!entry.image) return "";
    const x = entry.width === 1 ? 50 : (Number(column) / (entry.width - 1)) * 100;
    const y = entry.height === 1 ? 50 : (Number(row) / (entry.height - 1)) * 100;
    return `background-image:url('${entry.image}');background-size:${entry.width * 100}% ${entry.height * 100}%;background-position:${x}% ${y}%;background-repeat:no-repeat`;
  }

  function exteriorFacing(layout, square) {
    const SIDES=layout.sides;
    // The mount faces the neighboring hull; the exhaust points the opposite way.
    const sic = layout.footprint.get(square);
    const cells = sic ? [...layout.footprint].filter(([, other]) => other.sicId === sic.sicId&&other.exterior).map(([cell]) => cell) : [square];
    const side = SIDES.map(side => ({ ...side, contacts: cells.filter(cell => side.valid(cell) && layout.hull.has(cell + side.offset)).length }))
      .sort((a, b) => b.contacts - a.contacts).find(side => side.contacts);
    return { top: 0, right: 90, bottom: 180, left: 270 }[side?.name] ?? 0;
  }

  // Opaque sprite bounds measured from source artwork, not collision footprints.
  const exteriorArtBounds = {
  "exhaust-thruster-1": [
    1,
    0.20096,
    0.05024,
    0.79984,
    0.95534
  ],
  "exhaust-thruster-2": [
    2,
    0.02029,
    0.05524,
    0.98027,
    0.93912
  ],
  "exhaust-thruster-3": [
    1.5,
    0.01172,
    0.0127,
    0.98828,
    0.95605
  ],
  "exhaust-thruster-4": [
    1.5,
    0.05794,
    0.05176,
    0.94271,
    0.91406
  ],
  "exhaust-thruster-5": [
    2,
    0.06652,
    0.0124,
    0.93348,
    0.97069
  ],
  "ionic-pulse-thruster-1": [
    1,
    0.08134,
    0.05821,
    0.91946,
    0.93301
  ],
  "ionic-pulse-thruster-2": [
    2,
    0.00846,
    0.12401,
    0.99154,
    0.82864
  ],
  "ionic-pulse-thruster-3": [
    1.5,
    0.01693,
    0.0918,
    0.98372,
    0.8291
  ],
  "ionic-pulse-thruster-4": [
    1.5,
    0.01237,
    0.13086,
    0.98763,
    0.86035
  ],
  "ionic-pulse-thruster-5": [
    2,
    0.00789,
    0.08568,
    0.99267,
    0.8726
  ],
  "rapid-laser-1": [
    1,
    0.26954,
    0.07576,
    0.73046,
    0.90112
  ],
  "rapid-laser-2": [
    1,
    0.19458,
    0.05024,
    0.80463,
    0.94577
  ],
  "rapid-laser-3": [
    0.5,
    0.15558,
    0.03157,
    0.84442,
    0.9549
  ],
  "rapid-laser-4": [
    0.5,
    0.08568,
    0.04735,
    0.91545,
    0.90755
  ],
  "rapid-laser-5": [
    0.5,
    0.05524,
    0.0451,
    0.94589,
    0.90304
  ],
  "beam-laser-1": [
    0.75,
    0.29688,
    0.09375,
    0.70833,
    0.90234
  ],
  "beam-laser-2": [
    0.75,
    0.26042,
    0.10352,
    0.74479,
    0.90234
  ],
  "beam-laser-3": [
    0.75,
    0.27604,
    0.05664,
    0.72656,
    0.92188
  ],
  "beam-laser-4": [
    0.75,
    0.21615,
    0.05469,
    0.79167,
    0.91406
  ],
  "beam-laser-5": [
    0.75,
    0.21094,
    0.03516,
    0.79167,
    0.88477
  ],
  "beam-laser-6": [
    0.75,
    0.1224,
    0.01758,
    0.88021,
    0.88867
  ],
  "beam-laser-7": [
    0.75,
    0.21354,
    0.02148,
    0.78906,
    0.90625
  ],
  "beam-laser-8": [
    0.75,
    0.10417,
    0.04492,
    0.90104,
    0.87695
  ],
  "ripple-cannon-1": [
    0.75,
    0.2474,
    0.20508,
    0.81771,
    0.85352
  ],
  "ripple-cannon-2": [
    0.75,
    0.21094,
    0.16602,
    0.79167,
    0.86328
  ],
  "ripple-cannon-3": [
    0.75,
    0.24219,
    0.08594,
    0.7526,
    0.90234
  ],
  "ripple-cannon-4": [
    0.75,
    0.15625,
    0.16602,
    0.79948,
    0.89258
  ],
  "ripple-cannon-5": [
    0.75,
    0.21094,
    0.04297,
    0.85156,
    0.89258
  ],
  "ripple-cannon-6": [
    0.75,
    0.19271,
    0.05859,
    0.8125,
    0.88867
  ],
  "ripple-cannon-7": [
    0.75,
    0.08854,
    0.08594,
    0.90625,
    0.87891
  ],
  "ripple-cannon-8": [
    0.75,
    0.07552,
    0.08594,
    0.88021,
    0.87891
  ],
  "ion-pulse-cannon-1": [
    0.6,
    0.07366,
    0.07873,
    0.7988,
    0.86878
  ],
  "ion-pulse-cannon-2": [
    0.6,
    0.04834,
    0.08011,
    1.00138,
    0.91575
  ],
  "ion-pulse-cannon-3": [
    0.6,
    0,
    0.0511,
    0.99908,
    0.93785
  ],
  "ion-pulse-cannon-4": [
    0.6,
    0,
    0.05387,
    1.00138,
    0.9268
  ],
  "ion-pulse-cannon-5": [
    0.6,
    0,
    0.02762,
    0.93692,
    0.96685
  ]
};
  for(let tier=1;tier<=4;tier++)exteriorArtBounds['antenna-'+tier]=[.5,0,0,1,1];
  exteriorArtBounds['ion-disruptor']=[.5,0,0,1,1];
  exteriorArtBounds['black-hole-gun']=[.4,0,0,1,1];
  // Tight derivatives of the existing tier atlases prevent adjacent SVG views bleeding into EXT footprints.
  for(const [type,sprite] of Object.entries({"beam-laser-1":"weapon-floorplan-beam-laser-1.webp","beam-laser-2":"weapon-floorplan-beam-laser-2.webp","beam-laser-3":"weapon-floorplan-beam-laser-3.webp","beam-laser-4":"weapon-floorplan-beam-laser-4.webp","beam-laser-5":"weapon-floorplan-beam-laser-5.webp","beam-laser-6":"weapon-floorplan-beam-laser-6.webp","beam-laser-7":"weapon-floorplan-beam-laser-7.webp","beam-laser-8":"weapon-floorplan-beam-laser-8.webp","ripple-cannon-1":"weapon-floorplan-ripple-cannon-1.webp","ripple-cannon-2":"weapon-floorplan-ripple-cannon-2.webp","ripple-cannon-3":"weapon-floorplan-ripple-cannon-3.webp","ripple-cannon-4":"weapon-floorplan-ripple-cannon-4.webp","ripple-cannon-5":"weapon-floorplan-ripple-cannon-5.webp","ripple-cannon-6":"weapon-floorplan-ripple-cannon-6.webp","ripple-cannon-7":"weapon-floorplan-ripple-cannon-7.webp","ripple-cannon-8":"weapon-floorplan-ripple-cannon-8.webp","ion-pulse-cannon-1":"weapon-floorplan-ion-pulse-cannon-1.webp","ion-pulse-cannon-2":"weapon-floorplan-ion-pulse-cannon-2.webp","ion-pulse-cannon-3":"weapon-floorplan-ion-pulse-cannon-3.webp","ion-pulse-cannon-4":"weapon-floorplan-ion-pulse-cannon-4.webp","ion-pulse-cannon-5":"weapon-floorplan-ion-pulse-cannon-5.webp"})){catalog[type].sprite=sprite;exteriorArtBounds[type]=[1,0,0,1,1];}
  function exteriorShift(sic, angle, facing, lowResolution=false) {
    const data=definition(sic.type),[aspect,x0,y0,x1,y1]=exteriorArtBounds[sic.type]||[1,0,0,1,1];
    const sideways=angle%180!==0,w=sideways?sic.height:sic.width,h=sideways?sic.width:sic.height;
    let box;
    if(data.thruster)box=lowResolution?[.08*w,0,.92*w,.7*h]:[(.08+.84*x0)*w,(-.02+.76*y0)*h,(.08+.84*x1)*w,(-.02+.76*y1)*h];
    else if(data.weapon)box=[0,0,w,h];
    else { const iw=Math.min(w,h*aspect),ih=iw/aspect;box=[(w-iw)/2+iw*x0,(h-ih)/2+ih*y0,(w-iw)/2+iw*x1,(h-ih)/2+ih*y1]; }
    const radians=(angle+(data.weapon?180:0))*Math.PI/180,c=Math.cos(radians),s=Math.sin(radians);
    const corners=[[box[0],box[1]],[box[2],box[1]],[box[0],box[3]],[box[2],box[3]]].map(([x,y])=>[sic.width/2+(x-w/2)*c-(y-h/2)*s,sic.height/2+(x-w/2)*s+(y-h/2)*c]);
    const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]),overlap=.025;
    const dx=facing===90?sic.width-Math.max(...xs)+overlap:facing===270?-Math.min(...xs)-overlap:0;
    const dy=facing===180?sic.height-Math.max(...ys)+overlap:facing===0?-Math.min(...ys)-overlap:0;
    return [100*dx/sic.width,100*dy/sic.height];
  }
  function impairmentMarkup(cell) {
    if(!cell)return '';
    const points=Math.min(4,Math.max(Number(cell.item.impairmentPoints)||0,cell.item.impaired||cell.item.status==='impaired'?1:0));
    if(!points&&cell.item.status!=='destroyed')return '';
    const destroyed=points>=4||cell.item.status==='destroyed';
    const callout=!destroyed&&cell.offset===0&&!(cell.exterior&&definition(cell.type).mixed)?`<svg class="sa-sic-impairment-callout" viewBox="0 0 5.5 2" aria-hidden="true"><path d="M.6 .5 L1.6 1.5 H5" fill="none" stroke="currentColor" stroke-width=".07"/><text x="1.7" y="1.35" font-size=".55" fill="currentColor" stroke="#070e14" stroke-width=".1" paint-order="stroke">IMPAIRED ${points}</text></svg>`:'';
    const bottomLeft=(cell.column||0)===0&&(cell.row||0)===(cell.height||1)-1;
    const marks=points&&bottomLeft&&!(cell.exterior&&definition(cell.type).mixed)?'<span class="sa-sic-impairment-count" role="img" aria-label="'+points+' SIC impairment'+(points===1?'':'s')+'">'+Array.from({length:points},()=>'<i class="sa-sic-bullet-hole" aria-hidden="true"></i>').join('')+'</span>':'';
    return `<span class="sa-sic-impairment ${destroyed?'is-destroyed':''}" data-impairments="${points}" style="--impairment-period:${[0,2.8,1.8,1][Math.min(points,3)]||1}s" role="img" aria-label="${destroyed?'Destroyed SIC':points+' SIC impairment'+(points===1?'':'s')}"></span>${callout}${marks}`;
  }
  function roomOxygen(record,square){const ship=record.ship||record,value=ship.atmosphereState?.cells?.[square];return Number.isFinite(value)?Math.max(0,Math.min(100,value)):100;}
  const atmosphereLabels=new WeakMap();
  function atmosphereMarkup(layout,square){
    const cell=layout.footprint.get(square),oxygen=roomOxygen(layout.ship,square),pct=Math.ceil(oxygen-1e-7),fog=Math.min(.8,(100-oxygen)/100*.8);
    if(!atmosphereLabels.has(layout)){const labels=new Set(),seen=new Set();atmosphereLabels.set(layout,labels);for(const start of layout.hull){if(layout.footprint.has(start)||seen.has(start))continue;const queue=[start];seen.add(start);for(let n=0;n<queue.length;n++)for(const side of layout.sides){const next=queue[n]+side.offset;if(side.valid(queue[n])&&layout.hull.has(next)&&!layout.footprint.has(next)&&!seen.has(next)){seen.add(next);queue.push(next);}}const row=Math.max(...queue.map(k=>Math.floor(k/layout.columns))),bottom=queue.filter(k=>Math.floor(k/layout.columns)===row).sort((a,b)=>a-b);labels.add(bottom[Math.floor((bottom.length-1)/2)]);}}

    return `<span class="sa-room-fog" style="opacity:${fog}" aria-hidden="true"></span>${(cell?cell.offset===0:atmosphereLabels.get(layout).has(square))?`<small class="sa-room-oxygen ${pct<=10?'is-critical':''}" style="left:${(cell?.width||1)*50}%;top:calc(${(cell?.height||1)*100}% - var(--oxygen-lift,2px))" data-room-height="${cell?.height||1}">O₂ ${pct}%</small>`:''}`;
  }
  function dockedMarkup(layout,cell){
    if(cell?.type!=='docking-bay'||cell.offset!==0)return '';
    const ships=layout.ship.fieldState?.systems?.[cell.sicId]?.dockedShips||[];
    return `<span class="sa-bay-ships" style="width:${cell.width*100}%;height:${cell.height*100}%">${ships.slice(0,4).map((ship,i)=>`<img src="${shipIcon(ship)}" alt="Docked starship" style="left:${25+i%2*50}%;top:${25+Math.floor(i/2)*50}%;filter:drop-shadow(0 0 3px ${shipColor(ship)})">`).join('')}</span>`;
  }
  function airlockCandidates(record) {
    const ship=record.ship||record,l=buildLayout(ship),outside=outerSpace(ship),blank=[],rooms=[];
    const sizes=new Map();for(const square of l.hull){const cell=l.footprint.get(square);if(cell)sizes.set(cell.sicId,(sizes.get(cell.sicId)||0)+1);}
    for(const square of l.hull){
      const room=l.footprint.get(square),edges=l.sides.filter(side=>(!side.valid(square)||outside.has(square+side.offset))&&!l.footprint.has(square+side.offset));
      // An interior blank square may hold a deck hatch. Prefer an exposed edge
      // when available, but never displace an SIC while a blank square exists.
      for(const side of edges.length?edges:[l.sides[0]]){const candidate={square,side:side.name,exposed:edges.length>0,size:room?sizes.get(room.sicId)||0:0};(room?rooms:blank).push(candidate);}
    }
    const largest=Math.max(0,...rooms.map(r=>r.size));
    return (blank.length?blank:rooms.filter(r=>r.size===largest)).sort((a,b)=>Number(b.exposed)-Number(a.exposed)).map(({square,side})=>({square,side}));
  }

  function ensureAirlocks(record) {
    const ship=record.ship||record,candidates=airlockCandidates(ship),seen=new Set();
    ship.airlocks=(Array.isArray(ship.airlocks)?ship.airlocks:[]).filter(a=>a&&candidates.some(c=>c.square===a.square&&c.side===a.side)&&!seen.has(a.square)&&seen.add(a.square)).map(a=>({id:String(a.id||`airlock-${a.square}-${a.side}`).replace(/[^a-z0-9_-]/gi,'').slice(0,100),square:a.square,side:a.side}));
    if(!ship.airlocks.length&&candidates.length){const a=candidates[0];ship.airlocks.push({id:`airlock-${a.square}-${a.side}`,...a});}
    return ship.airlocks.length?'':'Add a hull square for an airlock; empty squares are preferred, then the largest SIC.';
  }
  function hazardMarkup(ship,square) {
    const a=(ship.airlocks||[]).find(a=>a.square===square),ground=Array.isArray(ship.openGroundAirlocks);
    const open=a&&(ground?ship.openGroundAirlocks.includes(a.id):ship.airlockStates?.[a.id]?.open);
    const breach=Object.values(ship.breachState?.holes||{}).find(h=>h.square===square&&!h.sealed);
    return `${a?`<span class="sa-airlock side-${a.side}${open?' is-open':''}" data-airlock-id="${a.id.replace(/[^a-z0-9_-]/gi,'')}" aria-label="Airlock ${open?'open':'closed'}"><img src="airlock-hatch.webp" alt="">${open&&!ground?'<i class="sa-vacuum-flow"></i>':''}</span>`:''}${breach?'<span class="sa-hull-breach" aria-label="Hull breach"><img src="hull-breach.webp" alt=""><i class="sa-vacuum-flow"></i></span>':''}`;
  }
  function surfaceMarkup(layout, square) {
    const triangle=triangleMarkup(layout.ship,square);if(triangle)return triangle;
    const SIDES=layout.sides,columns=layout.columns;
    if (layout.hull.has(square)) {
      const edges = SIDES.filter(side => !side.valid(square) || !layout.hull.has(square + side.offset)).map(side => `edge-${side.name}`).join(" ");
      const cell=layout.footprint.get(square),def=cell&&definition(cell.type);
      const canopy=def?.bridge?`<span class="sa-bridge-window" style="background-image:url('${def.image}');background-size:${cell.width*100}% ${cell.height*100}%;background-position:${cell.width>1?cell.column/(cell.width-1)*100:0}% ${cell.height>1?cell.row/(cell.height-1)*100:0}%"></span>`:'';
      const offline=cell&&(cell.item.disabled||['offline','powered-down','destroyed'].includes(cell.item.status));
      const status=offline?`<span class="sa-offline-shade"></span>${cell.offset===0?`<span class="sa-reboot-status">${cell.item.bootRemaining>0?`Restart ${Math.ceil(cell.item.bootRemaining)}s`:'OFFLINE'}</span>`:''}`:'';
      const rotated=Number(cell?.item.rotation||0)%180!==0;
      const room=def?.mixed&&cell.offset===0?`<span class="sa-mixed-room-art" style="width:${cell.width*100}%;height:${cell.height*100}%" aria-hidden="true"><img src="${def.image}" alt="" draggable="false" style="width:${rotated?cell.height/cell.width*100:100}%;height:${rotated?cell.width/cell.height*100:100}%;transform:translate(-50%,-50%) rotate(${Number(cell.item.rotation||0)}deg)"></span>`:'';
      const finish = !cell && floorFinishImage(layout.ship, square);
      const floor = finish ? `<span class="sa-floor-finish" aria-hidden="true" style="background-image:url('${finish}')"></span>` : '';
      return `${floor}${room}${atmosphereMarkup(layout,square)}${dockedMarkup(layout,cell)}${status}${impairmentMarkup(cell)}${hazardMarkup(layout.ship,square)}${cell?.blocked?'<span class="sa-blocked-floor" aria-hidden="true"></span>':''}<span class="sa-hull-plate ${edges}${layout.aerofoil?' sa-aerofoil-plate':''}" style="--plate-x:${square % columns % 2 * 100}%;--plate-y:${Math.floor(square / columns) % 2 * 100}%" aria-hidden="true">${canopy}</span>`;
    }
    let sic = layout.footprint.get(square);
    if (!sic?.exterior) return "";
    const mount=impairmentMarkup(sic);
    if(definition(sic.type).mixed&&!sic.segment){const entry=componentDefinition(sic.item),xs=entry.exteriorCells.map(c=>c.x),ys=entry.exteriorCells.map(c=>c.y),minX=Math.min(...xs),minY=Math.min(...ys);if(sic.column!==minX||sic.row!==minY)return mount+'<span class="sa-exterior-tile" aria-hidden="true"></span>';sic={...sic,width:Math.max(...xs)-minX+1,height:Math.max(...ys)-minY+1,offset:0};}
    if (sic.offset) return mount+'<span class="sa-exterior-tile" aria-hidden="true"></span>';
    const data = definition(sic.type), angle = layout.unifiedShipFacing&&(data.weapon||data.thruster)?((shipDirection(layout.ship)-shipRotation(layout.ship)+(data.weapon?180:0)+360)%360):data.weapon&&Number.isFinite(sic.item.weaponFacing)?(sic.item.weaponFacing+180)%360:sic.segment==="exterior"?(Number(sic.rotation)+180)%360:data.thruster&&layout.thrusterDirection!==null?layout.thrusterDirection:exteriorFacing(layout, square), sideways = angle % 180 !== 0;
    const active = !sic.item.disabled && !["destroyed", "offline", "powered-down"].includes(sic.item.status);
    const facing=exteriorFacing(layout,square),shift=exteriorShift(sic,angle,facing),low=exteriorShift(sic,angle,facing,true);
    const shiftStyle=`--art-shift-x:${shift[0]}%;--art-shift-y:${shift[1]}%;--shape-shift-x:${low[0]}%;--shape-shift-y:${low[1]}%;`;
    if(data.multiMount)return mount+`<span class="sa-hover-pod ${sic.type==='land-wheels'?'sa-land-wheel':''} ${active?'online':''}" aria-hidden="true"><img src="${data.sprite}" alt="" draggable="false"><i></i></span>`;
    if (data.weapon||data.fieldUtility||data.blackHoleGun) {
      const [,x0,y0,x1,y1]=exteriorArtBounds[sic.type]||[1,0,0,1,1];
      // Crop atlas padding, then map the canonical art to the actual EXT footprint.
      const art=data.weapon?`position:absolute;left:${-x0/(x1-x0)*100}%;top:${-y0/(y1-y0)*100}%;width:${100/(x1-x0)}%;height:${100/(y1-y0)}%;object-fit:fill;mask-size:100% 100%`:'width:100%;height:100%;object-fit:contain';
      return mount+`<span class="sa-exterior-weapon" style="${shiftStyle}position:absolute;left:0;top:0;width:${sic.width*100}%;height:${sic.height*100}%;opacity:${active ? 1 : .35}" aria-hidden="true"><span style="position:absolute;overflow:hidden;left:50%;top:50%;width:${sideways?sic.height/sic.width*100:100}%;height:${sideways?sic.width/sic.height*100:100}%;transform:translate(-50%,-50%) rotate(${angle+180}deg)"><img src="${data.sprite}" style="${art}" alt="" draggable="false"><i class="sa-weapon-silhouette" style="${art};--weapon-color:${data.color};--weapon-mask:url('${data.sprite}')"></i></span></span>`;
    }
    const jetClass = data.ionic ? "sa-ion-pulse" : "sa-thruster-flame";
    // Emission points are measured in the sprite frame, then transformed with the complete assembly.
    const jets = (data.emitters || []).map(([x,y,width], index) => `<i class="${jetClass}" style="left:${8 + .84 * (x - width / 2)}%;top:${-2 + .76 * y}%;width:${.84 * width}%;animation-delay:${index * -.8}s"></i>`).join("");
    return mount+`<span class="sa-exterior-thruster ${active ? "is-firing" : ""}" style="${shiftStyle}width:${sic.width * 100}%;height:${sic.height * 100}%;--thruster-angle:${angle}deg;--assembly-width:${sideways ? sic.height / sic.width * 100 : 100}%;--assembly-height:${sideways ? sic.width / sic.height * 100 : 100}%;--exhaust-color:${data.color}" aria-hidden="true"><span class="sa-thruster-assembly"><i class="sa-thruster-body"></i><img src="${data.sprite}" alt="" draggable="false">${jets}</span></span>`;
  }

  const VIEW_LABELS = Object.freeze({ labels: "Labels", highResolution: "High Res", combatMesh: "Combat Mesh", walls: "Walls", stations: "Stations", hull: "Hull" });
  function viewDisabled(view, key) { return Boolean(view.hull && ["combatMesh", "walls", "stations"].includes(key)); }
  function viewControls(view, attribute) {
    return Object.entries(VIEW_LABELS).filter(([key])=>key!=='hull'||!['data-inline-map-view','data-combat-map-view'].includes(attribute)).map(([key, label]) => `<label><input type="checkbox" ${attribute}="${key}" ${view[key] && !viewDisabled(view, key) ? "checked" : ""} ${viewDisabled(view, key) ? "disabled" : ""}> <span>${label}</span></label>`).join("");
  }

  function doorKey(first, second) {
    return [Number(first), Number(second)].sort((a, b) => a - b).join(":");
  }

  function blocksMovement(type, width, height, column, row) {
    if (!definition(type).engine || width < 3 || height < 3) return false;
    const centerColumns = width % 2 ? [Math.floor(width / 2)] : [width / 2 - 1, width / 2];
    const centerRows = height % 2 ? [Math.floor(height / 2)] : [height / 2 - 1, height / 2];
    return centerColumns.includes(column) && centerRows.includes(row);
  }

  function buildLayout(ship = {}) {
    const GRID_SIZE=gridColumns(ship),SIDES=gridSides(ship);
    const hull = new Set(Array.isArray(ship.gridCells) ? ship.gridCells.map(Number) : []);
    const inventory = new Map((ship.sicInventory || []).map((item) => [item.id, item]));
    const footprint = new Map();
    for (const placement of ship.placements || []) {
      const item = inventory.get(placement.sicId);
      const type = item?.type || "";
      for(const part of placementParts(item,placement)) {
      const entry = part.entry;
      const origin = Number(part.cell);
      const originRow = Math.floor(origin / GRID_SIZE);
      const originColumn = origin % GRID_SIZE;
      for (let row = 0; row < entry.height; row += 1) for (let column = 0; column < entry.width; column += 1) {
        const square = (originRow + row) * GRID_SIZE + originColumn + column;
        const label=entry.name||type.replace(/^en-engine/,'Power Engine').replace(/^au-engine/,'Action Engine').replaceAll('-',' ').replace(/\b\w/g,c=>c.toUpperCase());
        const exterior=Boolean(entry.exterior)||Boolean(entry.exteriorCells?.some(c=>c.x===column&&c.y===row));
        footprint.set(square, { segment:entry.segment, rotation:entry.rotation, placement, item, sicId: placement.sicId, type, exterior, width: entry.width, height: entry.height, label, color: entry.color, image: entry.segment==="interior"?"":entry.image, stations: entry.stations || [], offset: row * entry.width + column, row, column, blocked: exterior || blocksMovement(type, entry.width, entry.height, column, row) });
      }
      // Interior room coordinates stay independent from the exterior barrel footprint.
      if(entry.mixed&&!entry.segment){
        const inside=[...footprint.values()].filter(c=>c.sicId===item.id&&!c.exterior),minX=Math.min(...inside.map(c=>c.column)),minY=Math.min(...inside.map(c=>c.row)),width=Math.max(...inside.map(c=>c.column))-minX+1,height=Math.max(...inside.map(c=>c.row))-minY+1;
        for(const cell of inside){cell.image='';cell.width=width;cell.height=height;cell.column-=minX;cell.row-=minY;cell.offset=cell.row*width+cell.column;cell.stations=entry.stations.map(s=>({...s,x:s.x-minX,y:s.y-minY}));}
      }
    }

    }
    const bestConnections = new Map();
    for (const [square, current] of footprint) {
      for (const side of SIDES.filter((entry) => entry.name === "right" || entry.name === "bottom")) {
        if (!side.valid(square)) continue;
        const adjacent = square + side.offset;
        const other = footprint.get(adjacent);
        if (!other || current.exterior || other.exterior || other.sicId === current.sicId) continue;
        const currentCross = side.name === "right" ? current.row : current.column;
        const otherCross = side.name === "right" ? other.row : other.column;
        const currentSize = side.name === "right" ? current.height : current.width;
        const otherSize = side.name === "right" ? other.height : other.width;
        const stationPenalty = room => room.stations.some(s => s.x === room.column && s.y === room.row) ? 10 : 0;
        const score = Math.abs(currentCross - (currentSize - 1) / 2) + Math.abs(otherCross - (otherSize - 1) / 2) + stationPenalty(current) + stationPenalty(other);
        const pair = [current.sicId, other.sicId].sort().join(":");
        const key = doorKey(square, adjacent);
        const previous = bestConnections.get(pair);
        if (!previous || score < previous.score || (score === previous.score && key < previous.key)) bestConnections.set(pair, { key, score });
      }
    }
    const connectionDoors = new Set([...bestConnections.values()].map((entry) => entry.key));
    const hallwayDoors = new Map();
    for (const [square, room] of footprint) {
      if (room.exterior) continue;
      for (const side of SIDES) {
        const adjacent = square + side.offset;
        if (!side.valid(square) || !hull.has(adjacent) || footprint.has(adjacent)) continue;
        const horizontal = side.name === "top" || side.name === "bottom";
        const cross = horizontal ? room.column : room.row, size = horizontal ? room.width : room.height;
        const station = room.stations.some(s => s.x === room.column && s.y === room.row);
        const score = Math.abs(cross - (size - 1) / 2) + (station ? 10 : 0);
        const group = `${room.sicId}:${side.name}`, previous = hallwayDoors.get(group);
        if (!previous || score < previous.score) hallwayDoors.set(group, { square, score });
      }
    }

    function boundary(square, sideName) {
      if (!hull.has(Number(square))) return { kind: "none", side: sideName, key: "" };
      const side = SIDES.find((entry) => entry.name === sideName);
      if (!side) return { kind: "none", side: sideName, key: "" };
      const adjacent = Number(square) + side.offset;
      if(ship.boredWalls?.includes(doorKey(square,adjacent)))return {kind:"none",side:sideName,key:doorKey(square,adjacent)};
      if (!side.valid(Number(square)) || !hull.has(adjacent)) return { kind: "wall", side: sideName, key: "" };
      const current = footprint.get(Number(square));
      const other = footprint.get(adjacent);
      if (!current || current.sicId === other?.sicId) return { kind: "none", side: sideName, key: "" };
      if (other) {
        if (Number(square) > adjacent) return { kind: "none", side: sideName, key: "" };
        const key = doorKey(square, adjacent);
        return { kind: connectionDoors.has(key) ? "door" : "wall", side: sideName, key };
      }
      const centered = hallwayDoors.get(`${current.sicId}:${sideName}`)?.square === Number(square);
      return { kind: centered ? "door" : "wall", side: sideName, key: centered ? doorKey(square, adjacent) : "" };
    }

    function edge(first, second) {
      const difference = Number(second) - Number(first);
      if (Math.abs(difference) === 1 && Math.floor(Number(first) / GRID_SIZE) === Math.floor(Number(second) / GRID_SIZE)) {
        const left = Math.min(Number(first), Number(second));
        const fromLeft = boundary(left, "right");
        return fromLeft.kind === "none" ? boundary(left + 1, "left") : fromLeft;
      }
      if (Math.abs(difference) === GRID_SIZE) {
        const top = Math.min(Number(first), Number(second));
        const fromTop = boundary(top, "bottom");
        return fromTop.kind === "none" ? boundary(top + GRID_SIZE, "top") : fromTop;
      }
      return { kind: "none", side: "", key: "" };
    }

    return Object.freeze({ ship, hull, footprint, connectionDoors, boundary, edge, columns:GRID_SIZE, rows:gridRows(ship), sides:SIDES, aerofoil:installedItems(ship).some(i=>definition(i.type).landing==='aerofoil')&&hullSymmetry(ship).symmetric, unifiedShipFacing:ship.unifiedShipFacing===true, shipDirection:cardinal(ship.shipDirection)?ship.shipDirection:null, thrusterDirection:[0,90,180,270].includes(ship.thrusterDirection)?ship.thrusterDirection:null });
  }

  function meshStepAllowed(layout,from,to){
    if(!layout.hull.has(from.square)||!layout.hull.has(to.square)||layout.footprint.get(to.square)?.blocked)return false;
    const x=p=>(p.square%layout.columns)*3+p.mesh%3,y=p=>Math.floor(p.square/layout.columns)*3+Math.floor(p.mesh/3);
    if(Math.abs(x(from)-x(to))+Math.abs(y(from)-y(to))!==1)return false;
    if(from.square===to.square)return true;
    const edge=layout.edge(from.square,to.square);if(edge.kind==='wall')return false;
    if(edge.kind==='door')return x(from)===x(to)?from.mesh%3===1:Math.floor(from.mesh/3)===1;
    return true;
  }
  function meshRoute(layout,start,destination){
    const key=p=>p.square*9+p.mesh,decode=n=>({square:Math.floor(n/9),mesh:n%9});
    const first=key(start),last=key(destination),parents=new Map([[first,null]]),queue=[first];
    for(let i=0;i<queue.length&&!parents.has(last);i++){
      const from=decode(queue[i]),x=from.square%layout.columns*3+from.mesh%3,y=Math.floor(from.square/layout.columns)*3+Math.floor(from.mesh/3);
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=layout.columns*3||ny>=layout.rows*3)continue;
        const to={square:Math.floor(ny/3)*layout.columns+Math.floor(nx/3),mesh:ny%3*3+nx%3},id=key(to);
        if(!parents.has(id)&&meshStepAllowed(layout,from,to)){parents.set(id,queue[i]);queue.push(id);}
      }
    }
    if(!parents.has(last))return null;
    const route=[];for(let id=last;id!==first;id=parents.get(id))route.unshift(decode(id));return route;
  }
  function boundaryMarkup(layout, square, options = {}) {
    const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
    return SIDES.map(({ name }) => {
      const boundary = layout.boundary(square, name);
      if (boundary.kind === "none") return "";
      const axis = name === "top" || name === "bottom" ? "horizontal" : "vertical";
      const wall = (segment = "full") => `<i aria-hidden="true" class="sa-map-wall ${name} ${axis} ${segment}"></i>`;
      if (boundary.kind === "wall") return wall();
      const open = Boolean(options.isOpen?.(boundary.key));
      const attributes = Object.entries(options.doorAttributes?.(boundary.key) || {})
        .filter(([key]) => /^data-[a-z-]+$/.test(key))
        .map(([key, value]) => `${key}="${escape(value)}"`).join(" ");
      return `${wall("start")}${wall("end")}<button type="button" class="sa-map-door ${name} ${axis}${open ? " is-open" : ""}" ${attributes} aria-pressed="${open}" aria-label="${open ? "Close" : "Open"} door"><i class="sa-door-leaf"></i><i class="sa-door-leaf"></i></button>`;
    }).join("");
  }


  function triangleCells(record={}) {const s=record.ship||record;return [...new Set((Array.isArray(s.triangleCells)?s.triangleCells:[]).filter(n=>Number.isInteger(n)&&n>=0&&n<gridColumns(s)*gridRows(s)))];}
  function triangleOrientation(record,cell) {
    const s=record.ship||record,c=gridColumns(s),r=gridRows(s),h=new Set(s.gridCells||[]),solid=new Set([...h,...triangleCells(s)]);
    if(!Number.isInteger(cell)||cell<0||cell>=c*r||h.has(cell))return null;
    const x=cell%c,y=Math.floor(cell/c),at=(dx,dy)=>x+dx<0||x+dx>=c||y+dy<0||y+dy>=r?-1:cell+dy*c+dx;
    for(const [corner,dx,dy] of [['nw',-1,-1],['ne',1,-1],['se',1,1],['sw',-1,1]])
      if(h.has(at(dx,0))&&h.has(at(0,dy))&&!solid.has(at(-dx,0))&&!solid.has(at(0,-dy))&&!solid.has(at(-dx,-dy)))return corner;
    return null;
  }
  function triangleError(record) {
    const s=record.ship||record;
    if(s.triangleCells!==undefined&&!Array.isArray(s.triangleCells))return 'Invalid triangular hull data.';
    for(const n of s.triangleCells||[]){
      if(!triangleOrientation(s,n))return 'A triangle needs normal hull on both straight sides and open space beyond its diagonal wall.';
      for(const p of s.placements||[]){const i=(s.sicInventory||[]).find(i=>i.id===p.sicId);if(i&&placementSquares(s,i,p).includes(n))return 'Triangular hull cannot contain SICs or exterior equipment.';}
    }return '';
  }
  function hullSections(record){const s=record.ship||record;return new Set(s.gridCells||[]).size+triangleCells(s).length;}
  function hullHp(record){const base=hullSections(record);return base+(hullUpgrade(record,'hull-plating')?Math.floor(base*scaleRank(record)/10):0);}
  function hullUpgrade(record,type){return installedItems(record).some(item=>item.type===type&&!item.pendingDisposition&&operational(item)&&addonHost(record,item));}
  function hullDamage(record,amount,type){let value=Math.max(0,Number(amount)||0);if(type==='heat'&&hullUpgrade(record,'heat-resistance'))value*=.25;if(type==='laser'&&hullUpgrade(record,'laser-resistance'))value=Math.floor(value/2);return value;}
  function hullUpgradeResizeCost(working,confirmed){const old=confirmed.ship||confirmed;return (hullSections(working)-hullSections(confirmed))*((working.ship||working).sicInventory||[]).filter(item=>!item.pendingPurchase&&!item.pendingDisposition&&definition(item.type).hullUpgrade&&(old.sicInventory||[]).some(i=>i.id===item.id)).reduce((sum,item)=>sum+(item.pricePerHullSquare??definition(item.type).hullSquarePrice),0);}
  function staticShieldCount(record){
    if(gravityFieldActive(record))return 0;
    const systems=record.shieldSystems||(record.ship||record).shieldSystems,hosts=new Set();
    for(const item of installedItems(record)){
      if(!definition(item.type).staticShield||!operational(item)||item.pendingDisposition)continue;
      const host=addonHost(record,item);
      if(host&&operational(host.item)&&Number(systems?.[host.item.id]?.hp??definition(host.item.type).shieldHp)>0)hosts.add(host.item.id);
    }
    return hosts.size;
  }
  function staticShieldActive(record){return staticShieldCount(record)>0;}
  function triangleMarkup(ship={},cell,preview=false){
    if(!preview&&!triangleCells(ship).includes(cell))return '';
    const corner=triangleOrientation(ship,cell);if(!corner)return '';
    const points={nw:'0,0 100,0 0,100',ne:'0,0 100,0 100,100',se:'100,0 100,100 0,100',sw:'0,0 100,100 0,100'};
    return `<svg class="sa-hull-triangle${preview?' is-preview':''}" viewBox="0 0 100 100" data-triangle="${corner}" aria-label="Triangular hull: 300 credits, 1 Hull HP"><polygon points="${points[corner]}"/><image class="sa-triangle-art" href="sic-art-triangle-hull.webp" x="0" y="0" width="100" height="100" transform="rotate(${({nw:0,ne:90,se:180,sw:270})[corner]} 50 50)"/></svg>`;
  }
  function addonHost(ship,item){const s=ship.ship||ship,a=definition(item.type).addon;if(a==='hull')return item.attachTo==='hull'&&(s.gridCells||[]).length?{item:{id:'hull',type:'hull'},placement:{cell:s.gridCells[0]}}:null;
    const host=(s.sicInventory||[]).find(i=>i.id===item.attachTo),p=(s.placements||[]).find(p=>p.sicId===host?.id),d=definition(host?.type);
    return host&&p&&!host.pendingDisposition&&!host.storage&&((!d.addon&&(a==='any'&&Number(d.threshold)>0||a==='weapon'&&(d.weapon||d.missileLauncher||d.planetaryCleanser||d.blackHoleGun)||a==='science'&&host.type==='science-lab'||a==='engine'&&d.engine||a==='bridge'&&d.bridge||a==='shield'&&d.shield||a==='probe'&&d.probeLauncher))||(a==='probe-module'&&d.probe&&addonHost(s,host)))?{item:host,placement:p}:null;}
  function attachments(ship,id,type){return installedItems(ship).filter(i=>i.attachTo===id&&(!type||i.type===type)&&operational(i));}
  function effectiveThreshold(ship,item){return Number(definition(item.type).threshold)||0 ? Number(definition(item.type).threshold)+attachments(ship,item.id,'vulnerability-fortification').length : null;}
  function engineClearance(ship,item){return Math.max(0,(definition(item.type).clearance||0)-(attachments(ship,item.id,'power-core-damper').length?1:0));}
  // Stored fortifications pay only the additional host-stack cost when installed.
  function fortificationInstallPrices(working,confirmed){
    const ship=working.ship||working,old=confirmed.ship||confirmed,prior=new Map((old.sicInventory||[]).map(i=>[i.id,i])),oldInstalled=new Set((old.placements||[]).map(p=>p.sicId));
    const installed=installedItems(ship).filter(i=>i.type==='vulnerability-fortification'&&!i.pendingDisposition),counts=new Map(),prices={};
    const newlyInstalled=i=>i.shopPurchased&&(!oldInstalled.has(i.id)||prior.get(i.id)?.attachTo!==i.attachTo);
    for(const i of installed.filter(i=>!newlyInstalled(i)))counts.set(i.attachTo,(counts.get(i.attachTo)||0)+1);
    for(const i of installed.filter(newlyInstalled)){const count=counts.get(i.attachTo)||0;prices[i.id]=Math.max(Number(i.purchasePrice)||0,Math.round((i.fortificationBasePrice??i.purchasePrice??500)*2**count));counts.set(i.attachTo,count+1);}
    return prices;
  }
  function sicPrice(item,record){const d=definition(item.type);if(item.shopPurchased&&!d.hullUpgrade)return Math.max(0,Number(item.purchasePrice)||0);return d.hullUpgrade?(record?hullSections(record)*(item.pricePerHullSquare??d.hullSquarePrice):Math.max(0,Number(item.purchasePrice)||0)):item.type==='vulnerability-fortification'?Math.max(500,Number(item.purchasePrice)||500):d.price||0;}
  function scramblePenalty(ship,sicId){const s=ship.ship||ship,item=(s.sicInventory||[]).find(i=>i.id===sicId),p=(s.placements||[]).find(p=>p.sicId===sicId);if(!item||!p)return 0;const cells=placementSquares(s,item,p),c=gridColumns(s);
    return installedItems(s).some(i=>i.type==='scramble-box'&&operational(i)&&!i.impaired&&!i.impairmentPoints&&i.status!=='impaired'&&(s.placements||[]).some(p=>p.sicId===i.id&&cells.some(n=>Math.abs(n%c-p.cell%c)+Math.abs(Math.floor(n/c)-Math.floor(p.cell/c))===1)))?1:0;}
  function equipmentBonus(ship,location,skill){
    if(!ship||!location||!Number.isInteger(location.square))return {bonus:0,label:''};
    const s=ship.ship||ship;if(!(s.gridCells||[]).includes(location.square)||(ship.id&&location.starshipId&&ship.id!==location.starshipId))return {bonus:0,label:''};const items=installedItems(s).filter(i=>operational(i)&&!i.impaired&&!i.impairmentPoints&&i.status!=='impaired');
    if(['Navigate','Navigation'].includes(skill)&&items.some(i=>i.type==='holographic-projector'&&addonHost(s,i)))return {bonus:2,label:'Holographic Projector'};
    const room=buildLayout(s).footprint.get(location.square),lab=items.find(i=>i.id===room?.sicId&&i.type==='science-lab');
    if(lab&&['Research','Science','Astronomy'].includes(skill))return {bonus:4,label:'Science Lab'};
    return {bonus:0,label:''};
  }

  const viewKey='sa-map-view-preferences', viewKeys=['labels','highResolution','hull','combatMesh','walls','stations'];
  function loadViewPreferences(fallback={}) {
    let saved={};try{saved=JSON.parse(localStorage.getItem(viewKey)||'{}');}catch{}
    return Object.fromEntries(viewKeys.map(k=>[k,typeof saved[k]==='boolean'?saved[k]:typeof fallback[k]==='boolean'?fallback[k]:['labels','walls','stations'].includes(k)]));
  }
  function saveViewPreferences(value) {
    try{const next=JSON.stringify(loadViewPreferences());const prefs={...JSON.parse(next),...Object.fromEntries(viewKeys.filter(k=>typeof value[k]==='boolean').map(k=>[k,value[k]]))};
      if(JSON.stringify(prefs)===next)return;localStorage.setItem(viewKey,JSON.stringify(prefs));window.dispatchEvent(new Event('sa-map-view-changed'));
    }catch{}
  }
  function onViewPreferences(callback) {
    const apply=()=>callback(loadViewPreferences());window.addEventListener('sa-map-view-changed',apply);
    window.addEventListener('storage',e=>{if(e.key===viewKey)apply();});
  }
  return Object.freeze({ floorFinishes, floorFinishImage, savedFloorFinishes, shipDirection, shipRotation, shipViewKey, displayRotation, orientPoint, fortificationInstallPrices, airlockCandidates, ensureAirlocks, hazardMarkup, triangleCells, triangleOrientation, triangleError, triangleMarkup, hullSections, hullHp, hullUpgrade, hullDamage, hullUpgradeResizeCost, staticShieldActive, addonHost, attachments, effectiveThreshold, engineClearance, sicPrice, scramblePenalty, equipmentBonus, loadViewPreferences, saveViewPreferences, onViewPreferences, ASSET_VERSION, GRID_SIZE, HULL_COST, SIDES, fuelCatalog, resourceCounts, bridgeAddonPlacement, gridColumns, gridRows, gridSides, rectangleCells, outerSpace, segmentDefinition, placementParts, placementSquares, remapSquare, resizeZone, walkingMilliseconds, playWalkingAnimation, multiMountPlacement, hullSymmetry, installedItems, operational, oxygenEnabled, gravityEnabled, updateMovementGravity, requiresLandingStrip, capabilities, capabilityMarkup, catalog: Object.freeze(catalog), definition, componentDefinition, floorplanStyle, doorKey, blocksMovement, buildLayout, meshStepAllowed, meshRoute, boundaryMarkup, image, exteriorPlacement, mixedPlacement, exteriorError, edgePlacement, componentAtEdge, propulsion, masking, gravityFieldActive, cloaked, scaleRank, shipIconId, shipIcon, shipColor, shipHeading, sensorStats, firewallStats, exteriorFacing, surfaceMarkup, roomOxygen, viewDisabled, viewControls });
}));
