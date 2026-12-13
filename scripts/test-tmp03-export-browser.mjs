// TMP.03 — Text Pro in an exported Web game (2D and 3D): the player bundles the renderer, the text is shaded and reaches the screen,
// and a script-free scene keeps rendering identically after a reload.   node scripts/test-tmp03-export-browser.mjs [2d|3d]
// Needs a locally built player (npm run build:runtime, not committed).
import {exportScene,serve,launch,play,until} from './ws-export-browser.mjs';
const MODE=process.argv[2]==='3d'?'3d':'2d';
const comp=(text,extra={})=>({version:1,enabled:true,text,richText:true,font:'default',fallbackFonts:[],fontSize:56,fontStyle:{bold:false,italic:false,underline:false,strike:false,textCase:'none'},autoSize:{enabled:false,min:18,max:72},color:'#00ff00',alpha:1,colorGradient:{enabled:false,topLeft:'#ffffff',topRight:'#ffffff',bottomLeft:'#ffffff',bottomRight:'#ffffff'},styleSheet:{},spriteAsset:'',alignment:'left',verticalAlignment:'top',direction:'auto',width:0,height:0,margins:{left:0,top:0,right:0,bottom:0},wrapping:true,overflow:'overflow',pageToDisplay:1,characterSpacing:0,wordSpacing:0,lineSpacing:0,paragraphSpacing:0,kerning:true,maxVisibleCharacters:null,maxVisibleWords:null,maxVisibleLines:null,material:{face:{color:'#ffffff',alpha:1,dilate:0,softness:0},outline:{enabled:true,color:'#ff0000',alpha:1,width:.35},underlay:{enabled:false,color:'#000000',alpha:.6,offsetX:.04,offsetY:-.04,dilate:0,softness:.1},glow:{enabled:false,color:'#39d0ff',alpha:.8,offset:0,inner:.05,outer:.3,power:1}},...extra});
const three=MODE==='3d';
const entities=[{id:1,name:'Titre',type:'object',x:60,y:three?100:60,w:8,h:8,depth3d:8,color:'#101820',elevation3d:three?1.2:undefined,textMeshPro:comp('Salut éàü')}];
// FIX.CAMERA.01: an exported game is drawn through a game camera. 3D: the pose that the test used to give the orbit view; 2D: a Camera2D on the text.
entities.push(three?{id:2,name:'Caméra',type:'object',x:166,y:484,w:24,h:24,depth3d:24,elevation3d:1.52,rotation:180,rotationX3d:1.1,visible:false,collision3d:false,sceneCamera3d:{enabled:true,priority:0,mode:'fixed',targetId:0,fieldOfView:60,nearClip:.3,farClip:1000,clearFlags:'skybox',depth:0,backgroundColor:'#314d79',viewportRect:{x:0,y:0,w:1,h:1},independent:false,orientation:'unity'}}:{id:2,name:'Caméra',type:'object',x:60,y:60,w:32,h:24,visible:false,camera2d:{enabled:true,priority:0,mode:'fixed',targetId:0,sizeMode:'orthographic',orthographicSize:350,zoom:1,followSharpness:9,offsetX:0,offsetY:0,backgroundMode:'solid',backgroundColor:'#203040',backgroundBottomColor:'#203040',sortMode:'default'}});
const folder=await exportScene({entities,mode:MODE,id:'tmp03-export',title:'TMP03 export',camera:three?undefined:{x:0,y:0,zoom:1}});
const {server,origin}=await serve(folder);const browser=await launch(),errors=[],checks=[];const ok=(c,m)=>{checks.push((c?'OK   ':'FAIL ')+m);if(!c)process.exitCode=1};
const pixels=async page=>{const shot=await page.screenshot();return page.evaluate(async b64=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),bmp=await createImageBitmap(new Blob([bytes],{type:'image/png'})),c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;const x=c.getContext('2d');x.drawImage(bmp,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let red=0,green=0;for(let i=0;i<d.length;i+=4){if(d[i]>150&&d[i+1]<90&&d[i+2]<90)red++;else if(d[i+1]>150&&d[i]<80&&d[i+2]<80)green++}return {red,green}},shot.toString('base64'))};
try{
 const context=await browser.newContext({viewport:{width:1100,height:700}});
 let page=await play(context,origin,{errors});
 if(three)await page.evaluate(async()=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js');Object.assign(view3d,{yaw:0,pitch:.02,radius:6,target:[2.6,1.4,1.56],followPlayer:false})});
 await until(page,async()=>{const {textProRenderer}=await globalThis.__WARLIKE_IMPORT__('js/core/text-pro-render.js');return textProRenderer().stats().builds>=1},null,{timeout:30000});
 await page.waitForTimeout(1500);
 const a=await pixels(page);ok(a.red>120&&a.green>120,'exported game draws the Text Pro outline and face ('+JSON.stringify(a)+')');
 const stats=await page.evaluate(async()=>{const {textProRenderer}=await globalThis.__WARLIKE_IMPORT__('js/core/text-pro-render.js');return textProRenderer().stats()});
 ok(stats.entries===1&&stats.atlas.pages===1,'one look and one atlas page ('+JSON.stringify(stats.atlas)+')');
 await page.reload({waitUntil:'load'});await page.close();
 page=await play(context,origin,{errors});
 if(three)await page.evaluate(async()=>{const {view3d}=await globalThis.__WARLIKE_IMPORT__('js/core/viewport-3d-shared.js');Object.assign(view3d,{yaw:0,pitch:.02,radius:6,target:[2.6,1.4,1.56],followPlayer:false})});
 await page.waitForTimeout(2500);const b=await pixels(page);ok(b.red>120&&b.green>120,'same picture after a reload ('+JSON.stringify(b)+')');
 ok(errors.length===0,'no page error'+(errors.length?': '+errors.join(' | '):''));
}finally{console.log(checks.join('\n'));await browser.close();server.close()}
