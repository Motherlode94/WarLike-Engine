import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveUiRect,uiLayoutTree,validateUiCanvas} from '../js/core/ui-canvas-layout.js';
import {uiRectPlacing,applyUiAnchorPreset,uiAnchorPresetOf,uiRectOffsets,setUiRectOffset,dragUiRect} from '../js/core/ui-rect-edit.js';
import {worldCanvasQuad,quadMatrix3d} from '../js/core/ui-world-canvas.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {emitUiEvent,takeUiEvents} from '../js/core/ui-events.js';

const close=(a,b,msg)=>{for(const k of ['x','y','width','height'])assert.ok(Math.abs(a[k]-b[k])<1e-6,(msg||'')+' '+k+': '+a[k]+' ≠ '+b[k])};
const parent={x:0,y:0,width:1920,height:1080};
const rect={anchorMin:[.2,.1],anchorMax:[.8,.3],pivot:[.3,.7],anchoredPosition:[10,20],sizeDelta:[5,6],rotation:0,enabled:true};

test('RectTransform editing: placing, anchor presets keep the rectangle, Shift = pivot, Alt = position',()=>{
 const target={x:100,y:200,width:300,height:50};close(resolveUiRect(uiRectPlacing(rect,parent,target),parent),target,'placing');
 const current=resolveUiRect(rect,parent);
 const topLeft=applyUiAnchorPreset(rect,parent,current,'left','top');
 assert.deepEqual(uiAnchorPresetOf(topLeft),{h:'left',v:'top'});close(resolveUiRect(topLeft,parent),current,'kept in place');
 const withPivot=applyUiAnchorPreset(rect,parent,current,'right','bottom',{pivot:true});assert.deepEqual(withPivot.pivot,[1,0]);close(resolveUiRect(withPivot,parent),current,'pivot kept place');
 close(resolveUiRect(applyUiAnchorPreset(rect,parent,current,'stretch','stretch',{position:true}),parent),parent,'Alt + stretch fills the parent');
 const centred=resolveUiRect(applyUiAnchorPreset(rect,parent,current,'center','middle',{pivot:true,position:true}),parent);
 assert.ok(Math.abs(centred.x+centred.width/2-960)<1e-6&&Math.abs(centred.y+centred.height/2-540)<1e-6,'Alt + Shift centre');
 const o=uiRectOffsets(rect),back=setUiRectOffset(rect,'left',o.left+10);close(resolveUiRect(back,parent),{...current,x:current.x+10,width:current.width-10},'Left offset');
 assert.throws(()=>applyUiAnchorPreset(rect,parent,current,'up','top'),/inconnu/);
});

test('Rect Tool drags: move, resize from a corner (opposite corner fixed), Alt resizes around the centre',()=>{
 const start=resolveUiRect(rect,parent);
 close(resolveUiRect(dragUiRect(rect,parent,start,'move',15,-5),parent),{...start,x:start.x+15,y:start.y-5});
 close(resolveUiRect(dragUiRect(rect,parent,start,'se',10,20),parent),{...start,width:start.width+10,height:start.height+20});
 close(resolveUiRect(dragUiRect(rect,parent,start,'nw',10,20),parent),{x:start.x+10,y:start.y+20,width:start.width-10,height:start.height-20});
 close(resolveUiRect(dragUiRect(rect,parent,start,'e',10,0,{symmetric:true}),parent),{...start,x:start.x-10,width:start.width+20});
});

const canvas=(props={})=>({id:1,name:'Canvas',type:'object',x:0,y:0,w:64,h:64,uiCanvas:{renderMode:'overlay',referenceResolution:[1920,1080],scaleMode:'scaleWithScreenSize',matchWidthOrHeight:.5,sortOrder:0,enabled:true,...props},uiRect:{anchorMin:[.5,.5],anchorMax:[.5,.5],pivot:[.5,.5],anchoredPosition:[0,0],sizeDelta:[800,600],rotation:0,enabled:true}});
const child=(id,parentId,props={})=>({id,name:'UI'+id,type:'object',x:0,y:0,w:32,h:32,parentId,uiRect:{anchorMin:[.5,.5],anchorMax:[.5,.5],pivot:[.5,.5],anchoredPosition:[0,0],sizeDelta:[200,60],rotation:0,enabled:true},...props});

test('layout for the editor: empty RectTransforms, parent rectangles, layout-group driven children, hidden graphic',()=>{
 const entities=[canvas(),child(2,1),child(3,2,{uiElement:{kind:'text',text:'a'}}),child(4,1,{verticalLayoutGroup:{enabled:true},uiElement:{kind:'panel'}}),child(5,4,{uiElement:{kind:'image',enabled:false}})];
 const plain=uiLayoutTree(entities,1920,1080);assert.ok(!plain.some(i=>i.id===2),'the game overlay still skips empty objects');
 const all=uiLayoutTree(entities,1920,1080,{all:true});
 const empty=all.find(i=>i.id===2);assert.equal(empty.empty,true);close(empty.parentRect,{x:0,y:0,width:1920,height:1080});
 close(all.find(i=>i.id===3).parentRect,empty.rect,'parent of the text is the empty object');
 const image=all.find(i=>i.id===5);assert.equal(image.hiddenGraphic,true,'Image.enabled = false hides its graphic');
 assert.equal(image.driven,true,'placed by the Vertical Layout Group');assert.equal(empty.driven,false);
});

test('Canvas render modes: Overlay (old canvases), Screen Space - Camera, World Space laid out on its own size',()=>{
 assert.equal(validateUiCanvas({}).renderMode,'overlay');
 const world=[canvas({renderMode:'world'}),child(2,1,{uiElement:{kind:'button',text:'OK'},uiRect:{anchorMin:[0,1],anchorMax:[0,1],pivot:[0,1],anchoredPosition:[0,0],sizeDelta:[100,50],rotation:0,enabled:true}})];
 const [button]=uiLayoutTree(world,1280,720);
 assert.equal(button.world,1);assert.deepEqual(button.worldSize,[800,600]);close(button.rect,{x:0,y:0,width:100,height:50},'top-left of the 800 × 600 world canvas');
 const camera=uiLayoutTree([canvas({renderMode:'camera'}),child(2,1,{uiElement:{kind:'panel'}})],1920,1080);assert.equal(camera[0].world,undefined);
});

test('World Space canvas: projected corners in 2D and 3D, and the CSS perspective matrix maps the canvas onto them',()=>{
 const c2=worldCanvasQuad({x:100,y:50,rotation:0,uiCanvas:{worldScale:.01}},[800,600],{mode:'2d',width:800,height:600,camera2d:{x:10,y:0,zoom:2}});
 assert.deepEqual(c2.map(p=>[p.x,p.y]),[[-302,-284],[722,-284],[722,484],[-302,484]],'800 × 600 px × 0.01 m = 8 × 6 m = 512 × 384 world px, zoom 2');
 const cam={eye:[0,1,-5],forward:[0,0,1],right:[1,0,0],up:[0,1,0],fieldOfView:60};
 const c3=worldCanvasQuad({x:0,y:0,elevation3d:1,rotation:0,uiCanvas:{worldScale:.01}},[200,100],{mode:'3d',width:800,height:600,camera3d:cam});
 assert.ok(Math.abs(c3[0].x+c3[1].x-800)<1e-6&&c3[0].y<300&&c3[2].y>300,'centred in front of the camera');
 assert.equal(worldCanvasQuad({x:0,y:0,elevation3d:1,rotation:0,uiCanvas:{}},[200,100],{mode:'3d',width:800,height:600,camera3d:{...cam,forward:[0,0,-1],right:[-1,0,0]}}),null,'behind the camera: hidden');
 const quad=[{x:10,y:20},{x:210,y:30},{x:200,y:140},{x:5,y:120}],m=quadMatrix3d(400,200,quad).slice(9,-1).split(',').map(Number);
 const map=(x,y)=>{const w=m[3]*x+m[7]*y+m[15];return {x:(m[0]*x+m[4]*y+m[12])/w,y:(m[1]*x+m[5]*y+m[13])/w}};
 [[0,0],[400,0],[400,200],[0,200]].forEach(([x,y],i)=>{const p=map(x,y);assert.ok(Math.abs(p.x-quad[i].x)<1e-3&&Math.abs(p.y-quad[i].y)<1e-3,'corner '+i)});
});

const MENU=`using UnityEngine;
using UnityEngine.UI;
using TMPro;
public class Menu : MonoBehaviour {
  public Button play; public Slider volume; public Text title; public TMP_InputField pseudo; public Image bar; public CanvasGroup group;
  public int clicks; public float vol = -1; public string seen = ""; public int bonus; public float width;
  void Start() {
    play.onClick.AddListener(OnPlay);
    volume.onValueChanged.AddListener((float v) => { vol = v; bar.fillAmount = v; });
    pseudo.onEndEdit.AddListener(name => seen = name);
    title.text = "Prêt"; title.color = Color.yellow; title.fontSize = 32;
    RectTransform rt = play.GetComponent<RectTransform>(); rt.anchoredPosition = new Vector2(10, 20); rt.sizeDelta += new Vector2(40, 0);
    width = rt.rect.width;
    group.alpha = 0.5f; volume.value = 0.25f;
  }
  void OnPlay() { clicks++; title.text = $"Clic {clicks}"; if (clicks == 2) play.onClick.RemoveListener(OnPlay); }
  public void AddBonus(int amount) { bonus += amount; }
}`;
test('scripts drive the UI like Unity: Text, Image, RectTransform, CanvasGroup, onClick / onValueChanged / onEndEdit, « On Click () » list',()=>{
 takeUiEvents();
 const entities=[canvas(),
  child(2,1,{name:'Play',uiElement:{kind:'button',text:'Jouer',color:'#ffffff',textColor:'#000000',interactable:true,onClick:[{targetId:7,method:'AddBonus',argument:'5'}]}}),
  child(3,1,{name:'Volume',uiElement:{kind:'panel',text:''},uiSlider:{enabled:true,minValue:0,maxValue:1,value:.5,interactable:true}}),
  child(4,1,{name:'Title',uiElement:{kind:'text',text:'x',color:'#000000',textColor:'#ffffff'}}),
  child(5,1,{name:'Pseudo',uiElement:{kind:'panel',text:''},uiInputField:{enabled:true,text:'',interactable:true}}),
  child(6,1,{name:'Bar',uiElement:{kind:'image',color:'#ff0000',imageType:'filled',fillAmount:1},canvasGroup:{enabled:true,alpha:1,interactable:true,blocksRaycasts:true}}),
  {id:7,name:'Game',type:'object',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'menu',name:'Menu.wls',enabled:true,unityAxes:true,values:{play:2,volume:3,title:4,pseudo:5,bar:6,group:6}}]}];
 const ctx={mode:'2d',entities,project:{id:'t',scripts:[{id:'menu',name:'Menu.wls',language:'warscript',source:MENU}]},globals:{},keys:new Set(),pressedKeys:new Set(),camera2d:{x:0,y:0,zoom:1,width:1920,height:1080}};
 const r=new WarScriptRuntime();r.update(.02,ctx);assert.deepEqual(r.errors,[]);
 assert.deepEqual([entities[3].uiElement.text,entities[3].uiElement.textColor,entities[3].uiElement.fontSize],['Prêt','#ffeb04',32]);
 assert.deepEqual([entities[1].uiRect.anchoredPosition,entities[1].uiRect.sizeDelta],[[10,20],[240,60]]);
 assert.equal(entities[5].canvasGroup.alpha,.5);assert.equal(entities[2].uiSlider.value,.25);
 const f=()=>entities[6].warScripts[0].runtime.fields;assert.equal(f().width,240,'rect.width in canvas units');
 assert.equal(f().vol,.25,'setting Slider.value from a script fires onValueChanged at once, as in Unity');
 for(let i=0;i<3;i++)emitUiEvent(2,'click');emitUiEvent(3,'valueChanged',.8);emitUiEvent(5,'endEdit','Hardi');r.update(.02,ctx);
 assert.deepEqual(r.errors,[]);
 assert.equal(f().clicks,2,'RemoveListener after the second click');assert.equal(f().bonus,15,'« On Click () » list: AddBonus(5) on each click');
 assert.equal(f().vol,.8);assert.equal(entities[5].uiElement.fillAmount,.8);assert.equal(f().seen,'Hardi');assert.equal(entities[3].uiElement.text,'Clic 2');
 r.stop();
});

test('scripted Toggle changes keep the Toggle Group rules; an empty « On Click () » argument is an empty string',()=>{
 takeUiEvents();
 const SRC=`using UnityEngine;
using UnityEngine.UI;
public class Opts : MonoBehaviour {
  public Toggle a; public Toggle b; public string label = "x"; public int changes;
  void Start() { a.onValueChanged.AddListener(v => changes++); b.onValueChanged.AddListener(v => changes++); b.isOn = true; a.isOn = false; }
  public void SetLabel(string text) { label = text; }
}`;
 const toggle=(id,isOn)=>child(id,1,{uiElement:{kind:'panel',text:''},uiToggle:{enabled:true,isOn,label:'T',interactable:true,groupId:9}});
 const entities=[canvas(),{id:9,name:'Group',type:'object',x:0,y:0,w:32,h:32,parentId:1,uiRect:{anchorMin:[.5,.5],anchorMax:[.5,.5],pivot:[.5,.5],anchoredPosition:[0,0],sizeDelta:[10,10],rotation:0,enabled:true},toggleGroup:{enabled:true,allowSwitchOff:false}},
  toggle(2,true),toggle(3,false),
  child(4,1,{uiElement:{kind:'button',text:'Effacer',interactable:true,onClick:[{targetId:7,method:'SetLabel',argument:''}]}}),
  {id:7,name:'Game',type:'object',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'opts',name:'Opts.wls',enabled:true,unityAxes:true,values:{a:2,b:3}}]}];
 const ctx={mode:'2d',entities,project:{id:'t',scripts:[{id:'opts',name:'Opts.wls',language:'warscript',source:SRC}]},globals:{},keys:new Set(),pressedKeys:new Set()};
 const r=new WarScriptRuntime();r.update(.02,ctx);assert.deepEqual(r.errors,[]);
 assert.deepEqual([entities[2].uiToggle.isOn,entities[3].uiToggle.isOn],[false,true],'b.isOn = true switches a off (one per group); a.isOn = false is then a no-op');
 r.update(.02,ctx);assert.equal(entities[5].warScripts[0].runtime.fields.changes,2,'both toggles notified');
 emitUiEvent(4,'click');r.update(.02,ctx);assert.equal(entities[5].warScripts[0].runtime.fields.label,'','SetLabel("") runs');
 r.stop();
});
