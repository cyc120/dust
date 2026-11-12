// Contact and persistent-art regressions for chapter three only.
import assert from 'node:assert/strict';
import { characterPose } from '../dist/chapter-three-figures.js';
import { sceneVisualState, drawThreeScene } from '../dist/chapter-three-scenes.js';
import { HOME, DORM, ANCHORS, CONTACTS } from '../dist/chapter-three-geometry.js';
import { ACTS } from '../dist/chapter-three-story.js';

let passed=0;
const near=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-7,`${message}: ${a} != ${b}`);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const check=(name,fn)=>{fn();passed++;};
const desk={x:158,floorY:418,height:212,pose:'write',seatY:365,deskY:318};
const poses={
  standing:{x:453,floorY:414,height:214},
  desk,
  packing:{x:407,floorY:420,height:245,pose:'kneel',nearHand:{x:400,y:386},farHand:{x:357,y:386}},
  blanket:{x:605,floorY:410,height:219,nearHand:{x:597,y:316},farHand:{x:570,y:316}},
  sheet:{x:270,floorY:418,height:212,nearHand:{x:270,y:273},farHand:CONTACTS.sheetHand},
  lamp:{...desk,farHand:CONTACTS.lampHand},
  cup:{x:516,floorY:418,height:207,nearHand:CONTACTS.cupHand},
  bus:{x:446,floorY:414,height:212,nearHand:{x:491,y:234}},
  stairs:{x:390,floorY:306,height:211,nearHand:{x:416,y:218}},
  checkin:{x:485,floorY:415,height:211,nearHand:{x:441,y:308}},
  video:{x:168,floorY:277,height:212,pose:'call',seatY:209,deskY:207,nearHand:{x:200,y:125},farHand:{x:181,y:189}},
};
for(const[name,options]of Object.entries(poses))check(`${name}: two fixed bone lengths and reachable prop`,()=>{
  const p=characterPose(options);
  for(const [side,shoulder,elbow,wrist]of [['far',p.left,p.leftElbow,p.farHand],['near',p.right,p.rightElbow,p.nearHand]]){
    near(dist(shoulder,elbow),p.armLengths.upper,`${name}/${side} upper arm`);
    near(dist(elbow,wrist),p.armLengths.fore,`${name}/${side} forearm`);
    assert.equal(p.constrained[side],false,`${name}/${side} target is unreachable`);
    near(dist(wrist,p.requestedHands[side]),0,`${name}/${side} prop contact`);
  }
});
check('unreachable prop never stretches either bone',()=>{
  const p=characterPose({...desk,nearHand:{x:900,y:100}});
  assert.equal(p.constrained.near,true);
  near(dist(p.right,p.rightElbow),p.armLengths.upper,'constrained upper arm');
  near(dist(p.rightElbow,p.nearHand),p.armLengths.fore,'constrained forearm');
});
check('seated hip/hem, chair and both feet share their support',()=>{
  const p=characterPose(desk);
  assert.ok(Math.abs(p.hip.y+3*p.s-DORM.chair.seat)<=1.01);
  near(p.floor,DORM.chair.floor,'feet/chair floor');
  assert.ok(p.nearHand.y<DORM.desk.top&&p.nearHand.y>=DORM.desk.top-13,'hand is on the upper desk plane');
});
check('four lofts have equal world height and seated head clearance',()=>{
  assert.equal(DORM.units.length,4);
  const world=DORM.units.map(u=>(u.floor-u.mattressY)/u.scale);
  assert.ok(Math.max(...world)-Math.min(...world)<.2);
  const p=characterPose(desk),headTop=p.neckY-28*p.s;
  assert.ok(headTop>DORM.units[0].mattressY+20,'head intersects bed underside');
  for(const u of DORM.units)assert.ok((u.mattressY-u.railY)/u.scale>=32);
});
check('home wardrobe/bed and cuff use actual adult-scale props',()=>{
  assert.ok(HOME.closet.h/HOME.youth.height<1.25,'wardrobe is near ceiling height compared with adult');
  assert.ok((HOME.bed.w+HOME.bed.depth)/HOME.youth.height>1.05,'projected bed plane is shorter than adult');
  assert.equal(ANCHORS[0].rest.y,HOME.closet.y-Math.round(HOME.closet.depth*.55)-2);
  assert.ok(ANCHORS[0].cuff.x>=293&&ANCHORS[0].cuff.x<=333,'cuff follows the jacket on the original chair');
  assert.ok(ANCHORS[0].cuff.y>=HOME.desk.top&&ANCHORS[0].cuff.y<HOME.desk.floor,'cuff is on the hanging sleeve');
});
const fx=(act,...ids)=>Object.assign({},ACTS[act].initialEffects,...ids.map(id=>ACTS[act].moments.find(m=>m.id===id)?.effects||{}));
const view=(act,flags,extra={})=>sceneVisualState(act,{scene:{flags},...extra});
check('first meal removes both newcomers from the room',()=>{
  assert.equal(view(2,fx(2,'meal')).away,true);
  assert.equal(view(2,fx(2,'meal')).open,false);
  assert.equal(view(2,fx(2,'meal')).phoneOnDesk,false);
});
check('the first video call sits on the loft and takes the phone off the desk',()=>{
  const v=view(2,fx(2,'bunk','call'));
  assert.equal(v.bedsideCall,true);
  assert.equal(v.phoneOnDesk,false);
  const p=characterPose(poses.video);
  assert.ok(Math.abs(p.hip.y-DORM.units[0].mattressY)<1);
  assert.deepEqual(ANCHORS[2].call,poses.video.nearHand);
});
check('negotiated objects change their visible position and the morning lamp rests on a book',()=>{
  assert.ok(view(3,{rackMoved:true}).rackX>view(3,{}).rackX);
  assert.ok(view(3,{cupSteady:true}).cupX>view(3,{}).cupX);
  assert.equal(view(3,{}).lampRaised,false);
  assert.equal(view(5,{}).lampRaised,true);
});
check('the reported cup contact belongs to the moved neighbour cup',()=>{
  const v=view(3,{cupSteady:true},{action:'cup'}),p=characterPose(poses.cup);
  near(p.nearHand.x,v.cupX+3,'hand touches the neighbour cup');
  assert.ok(p.nearHand.y>=301&&p.nearHand.y<=313,'hand is within the cup height');
});
check('weekend remains daylight, clocks match chapter time',()=>{
  assert.equal(view(3,{}, {phase:'night'}).night,true);
  assert.deepEqual(view(3,{}, {phase:'morning'}).clockTime,[7,10]);
  assert.equal(view(3,{}, {phase:'weekend'}).night,false);
  assert.deepEqual(view(3,{}, {phase:'weekend'}).clockTime,[10,20]);
  assert.deepEqual(view(2,{}).clockTime,[10,20]);
  assert.deepEqual(view(4,{}).clockTime,[19,40]);
  assert.deepEqual(view(5,{}).clockTime,[7,40]);
});
check('fetching dinner leaves an empty room, phone and closed door',()=>{
  const v=view(4,fx(4,'coat','laptop','phone','meal','takeout'));
  assert.equal(v.away,true);assert.equal(v.seated,false);assert.equal(v.phoneOnDesk,false);assert.equal(v.open,false);
});
check('joined keys remain on the desk until actual departure',()=>{
  const v=view(5,fx(5,'call','result','keys'));
  assert.equal(v.keysOnDesk,true);assert.equal(v.pairedKeys,true);assert.equal(v.calling,false);
});
check('coat and umbrella transfer to the person together',()=>{
  const v=view(5,fx(5,'keys','coat'));
  assert.equal(v.coatTaken,true);assert.equal(v.umbrellaOnHook,false);assert.equal(v.byDoor,true);assert.equal(v.seated,false);
});
check('last footsteps leave neither person standing in the doorway',()=>{
  const flags={...fx(5,'keys','coat'),...ACTS[5].leave.effects};
  const v=view(5,flags,{kind:'leave',dialogueIndex:2});
  assert.equal(v.exitGone,true);assert.equal(v.roommateVisible,false);assert.equal(v.seated,false);assert.equal(v.keysOnDesk,false);
  assert.equal(view(5,flags).roommateVisible,false);
});
check('six scenes and six travel panels render without missing branches',()=>{
  const noop=()=>{},ctx=new Proxy({}, {get:()=>noop,set:()=>true});
  for(let act=0;act<6;act++)drawThreeScene(ctx,act,{time:4,gazeTime:64,phase:ACTS[act].phase,scene:{flags:ACTS[act].initialEffects}});
  for(const scene of ['station','train','arrival','bus','checkin','stairs'])drawThreeScene(ctx,0,{kind:'panel',scene:{panel:{scene}}});
});
console.log(JSON.stringify({passed,failed:0,poses:Object.keys(poses).length,renderBranches:12},null,2));
