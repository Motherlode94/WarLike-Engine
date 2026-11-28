import {writeFile} from 'node:fs/promises';

// These acceptance tests run in Chromium with a continuously drawn WebGL canvas.
// Capture the visible view directly: asking the compositor for a surface while
// gameplay keeps submitting frames can stall in headless SwiftShader.
// Capturing remains mandatory; failures propagate instead of hiding assertions.
export async function captureBrowserFrame(page,path){
 const session=await page.context().newCDPSession(page);let timer;
 try{
  const result=await Promise.race([
   session.send('Page.captureScreenshot',{format:'png',fromSurface:false,captureBeyondViewport:false}),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Browser frame capture timed out')),60000)})
  ]);
  const bytes=Buffer.from(result.data,'base64');
  if(bytes.length<24||bytes.readUInt32BE(0)!==0x89504e47||!bytes.readUInt32BE(16)||!bytes.readUInt32BE(20))throw Error('Browser frame is not a valid PNG');
  await writeFile(path,bytes);
 }finally{clearTimeout(timer);await session.detach().catch(()=>{})}
}
