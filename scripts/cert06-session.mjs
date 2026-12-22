// CERT.06 — real Hub and Play modules in private browser storage, no renderer.
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']});
const report={chromium:browser.version(),cases:[]};
try {
  const context=await browser.newContext({serviceWorkers:'block'});
  const errors=[];
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=='http://localhost') return route.abort();
    if(path==='/') return route.fulfill({contentType:'text/html',body:
      '<!doctype html><body><div id="history"></div><button id="undo"></button><button id="redo"></button><button id="play"></button><span id="status"></span></body>'});
    if(!/^\/(js|script-editor)\/[\w./-]+\.m?js$/.test(path))return route.abort();
    try {return await route.fulfill({contentType:'text/javascript',body:await readFile(new URL(path.slice(1),root))})}
    catch(e){console.error(path);errors.push(e.message);return route.abort()}
  });
  async function fresh(){
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto('http://localhost/');
    await page.evaluate(async()=>{
      const modules=['state','project-hub','game-project','workspaces','play-session','runtime-session',
        'game-session','history','durable-storage','lighting'];
      const m=Object.assign({},...await Promise.all(modules.map(x=>import('/js/core/'+x+'.js'))));
      window.engine=m;
      const {state:s,workspace:w,gameProject:g}=m;
      window.snapshot=()=>JSON.parse(JSON.stringify({mode:w.mode,entities:s.entities,
        selected:s.selected,nextId:s.nextId,camera:s.camera,title:g.title,id:g.id}));
    });
    return page;
  }
  for(const mode of ['2d','3d']){
    const page=await fresh();
    const result=await page.evaluate(async mode=>{
      const {state:s,gameProject:g,hub,createProject,saveProject,openProject,record,
        togglePlay,gameSession,runtimeSession,runRuntimeFrame,tickGameSession,
        setGamePhase,startTimer,switchWorkspace,lighting,flushDurableStorage}=window.engine;
      const check=(ok,message)=>{if(!ok)throw Error(mode+' '+message)};
      createProject('CERT06 '+mode,mode);
      s.entities.push({id:1,type:mode==='3d'?'mesh3d':'object',name:'Box',x:64,y:32,w:32,h:32,
        depth3d:32,elevation3d:1,color:'#123456',enabled:true});
      s.selected=[1];s.nextId=2;s.camera={x:48,y:96,zoom:1.5};
      record('Box');check(saveProject(),'initial save');
      const expected=window.snapshot(),history=document.querySelector('#history').textContent;
      const before=JSON.stringify({expected,g,hour:lighting.hour});
      const cycles=25;
      for(let i=0;i<cycles;i++){
        const original=s.entities[0];
        togglePlay();
        check(s.playing && runtimeSession.phase==='ready' && s.entities[0]!==original,'Play clone');
        const frame=()=>runRuntimeFrame(1/60,{update:tickGameSession});
        check(startTimer('audit',10),'timer');
        for(let j=0;j<12;j++)frame();
        const t=gameSession.elapsed,remaining=gameSession.timers.audit.remaining;
        check(t>0 && remaining<10,'clock');
        setGamePhase('paused');
        for(let j=0;j<60;j++)frame();
        check(gameSession.elapsed===t && gameSession.timers.audit.remaining===remaining,'pause');
        setGamePhase('playing');frame();
        check(gameSession.elapsed>t && gameSession.timers.audit.remaining<remaining,'resume');
        s.entities[0].x+=100;s.entities[0].name='runtime';
        s.entities.push({...s.entities[0],id:2});s.selected=[2];s.nextId=3;
        s.camera.x+=7;g.title='runtime';lighting.hour=3;
        s.keys.add('KeyA');s.keyPresses.add('KeyA');
        check(original.x===64 && !saveProject(),'isolation');
        check(!switchWorkspace(mode==='2d'?'3d':'2d'),'workspace guard');
        let refused=false;
        try{openProject(hub.projectId)}catch{refused=true}
        check(refused,'open guard');
        if(i%2===0)setGamePhase('paused');
        togglePlay();
        check(!s.playing && runtimeSession.phase==='stopped' && !s.keys.size && !s.keyPresses.size,'Stop');
        check(JSON.stringify({expected:window.snapshot(),g,hour:lighting.hour})===before,'restore '+i);
        check(document.querySelector('#history').textContent===history,'history');
      }
      await flushDurableStorage();
      return {id:hub.projectId,cycles,expected};
    },mode);
    await page.close();
    const reopened=await fresh();
    const actual=await reopened.evaluate(id=>{
      window.engine.openProject(id);
      return window.snapshot();
    },result.id);
    assert.deepEqual(actual,result.expected);
    const storageMode=await reopened.evaluate(async id=>{
      const {state,saveProject,durableStorage,flushDurableStorage,durableStorageStatus}=window.engine;
      state.entities[0].x=77;
      if(!saveProject() || !saveProject())throw Error('Second revision and identical save');
      // Deliberately corrupt only the disposable origin created by this test.
      durableStorage.setItem('warlike.hub.project.'+id,'{broken');
      await flushDurableStorage();
      const status=durableStorageStatus();
      if(status.pendingWrites || status.error)throw Error(JSON.stringify(status));
      return status.mode;
    },result.id);
    await reopened.close();
    const recovery=await fresh();
    const backup=await recovery.evaluate(id=>{
      const {openProject,durableStorage}=window.engine;
      const key='warlike.hub.project.'+id;
      if(durableStorage.getItem(key)!=='{broken')throw Error('Fault not persisted');
      openProject(id);
      if(durableStorage.getItem(key)!=='{broken')throw Error('Unexpected overwrite');
      return window.snapshot();
    },result.id);
    assert.deepEqual(backup,result.expected);
    report.cases.push({mode,cycles:result.cycles,reopened:true,backupRecovered:true,storageMode});
    await recovery.close();
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify(report,null,2));
} finally {await browser.close()}
