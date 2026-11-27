// Approved Explore-only Lantern/Cinderwake designs. Existing saved ships are untouched.
const maps=require('./ship-map-core'),power=require('./ship-power');
module.exports=function(id,side,crew=[],npcs=[]){
 const pc=side==='pc',title=pc?'Lantern':'Cinderwake',columns=24,cell=(x,y)=>(y+5)*columns+x+5;
 const ship={id,title,zoneColumns:columns,zoneRows:22,confirmedOnce:true,thrusterDirection:270,gridCells:[],triangleCells:[],sicInventory:[],placements:[],doorStates:{},mapColor:pc?'#58caff':'#f4b49a',mapIcon:pc?1:2,groupCredits:999999,minerals:{},warpFuel:{F:1,D:1,C:2,B:1,A:0,S:0},missileAmmo:{},missileStorage:{}};
 // Half-widths are measured on either side of the central fore-to-aft corridor.
 const corridor = 4;
 const halfWidths = pc ? [0,1,2,2,3,3,4,4,4,4,2,2] : [1,2,3,2,2,4,4,4,4,2,2,2];
 halfWidths.forEach((halfWidth, x) => {
   for (let y = corridor - halfWidth; y <= corridor + halfWidth; y++) ship.gridCells.push(cell(x,y));
 });
 const add=(type,x,y,extra={})=>{const item={id:id+'-'+type+'-'+ship.sicInventory.filter(i=>i.type===type).length,type,status:'installed',stationLayout:'corners-v1',...extra.item};ship.sicInventory.push(item);ship.placements.push({sicId:item.id,cell:cell(x,y),...extra.placement});};
 add('en-au-engine-4', pc ? 6 : 5, 5);
 add('en-au-engine-2', pc ? 2 : 1, 2);
 add('bridge-2', pc ? 4 : 5, pc ? 1 : 0);
 add('life-support', pc ? 8 : 7, 2);
 add('sensors-2', 3, 5);
 add('lock-on-3', 4, 5);
 add('shield-1', pc ? 5 : 2, 5);
 add(pc ? 'beam-laser-6' : 'ripple-cannon-2', 7, 0, {placement:{exteriorCell:cell(7,pc ? -2 : -1)}});
 add('warp-drive-1', pc ? 6 : 9, pc ? 1 : 2);
 add('repair-drone-1', 11, 5);
 add('exhaust-thruster-3', 12, 1);
 add('exhaust-thruster-3', 12, 6);
 const bowMount = corridor - halfWidths[0] - 1;
 add('decent-hover', 0, bowMount, {placement:{mountCells:[
   cell(0,bowMount), cell(0,corridor + halfWidths[0] + 1), cell(11,1), cell(11,7)
 ]}});
 ship.airlocks=[{id:'airlock-main',square:cell(11,corridor),side:'right'}];
 const record={id,title,controlType:side,crewCharacterIds:[...crew],crewNpcUnitIds:[...npcs],characterLocations:{},ship};
 record.currentHullHp=record.maximumHullHp=maps.hullHp(ship);ship.currentHullHp=ship.maximumHullHp=record.maximumHullHp;
 const error=maps.ensureAirlocks(ship)||maps.exteriorError(ship)||power.constructionError(record);if(error)throw Error(title+': '+error);
 return record;
};
