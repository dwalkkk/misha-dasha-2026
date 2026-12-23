// NODE_PATH must include playwright. Set PW_CHANNEL to use a system browser.
const {chromium}=require("playwright"),http=require("node:http"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const dir=path.resolve(__dirname,"..");
const server=http.createServer((req,res)=>{
 let name=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
 if(name.endsWith("/"))name+="index.html";
 const f=path.resolve(dir,"."+name);
 if(!f.startsWith(dir+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);res.end();return}
 res.setHeader("Content-Type",({".css":"text/css",".html":"text/html",".js":"application/javascript",".json":"application/json",".png":"image/png",".jpg":"image/jpeg"})[path.extname(f)]||"application/octet-stream");
 fs.createReadStream(f).pipe(res);
});
server.listen(0,"127.0.0.1",async()=>{
 let browser;
 try{
 browser=await chromium.launch({channel:process.env.PW_CHANNEL||undefined});
 const url="http://127.0.0.1:"+server.address().port+"/";
 const p=await browser.newPage({viewport:{width:844,height:390},hasTouch:true});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error(e.stack?.slice(0,400))});
 p.setDefaultTimeout(9000);
 const go=async q=>{await p.goto(url+q);await p.waitForFunction(()=>window.__mdBootReady)};
 const click=async selector=>p.locator(selector).first().click();
 await go("?screen=finale");
 await click("#btn-epilogue");
 await p.waitForSelector(".epilogue-overlay");
 await p.keyboard.press("4");
 await click('[aria-label*="На дачу"]');
 const bed="#season-scene .bed";
 await click(bed);await click(bed);await click("#season-scene footer button");
 await click(bed);await click("#season-scene footer button");await click(bed);
 await click("#season-scene footer button:last-child");
 assert.equal(await p.locator(bed+":visible").count(),0);
 await click("#season-scene header button");
 console.log("garden OK");
 await go("?screen=map&touch=1");
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.md2026_garden_v1).harvest),1);
 await p.evaluate(()=>__mdState().startTestDialogue());
 await p.waitForFunction(()=>__mdState().camZoom>1.02);
 console.log("zoom OK");
 await p.goto(url+"admin/");
 await p.fill("#search","Даш, посмотри чуть ниже");
 await click("#list button");
 await p.fill("#fieldValue","Проверка 119");
 await p.waitForFunction(()=>document.querySelector("#play").contentDocument?.querySelector("#rpg-text")?.textContent.includes("119"));
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.md2026_garden_v1).harvest),1);
 console.log("admin OK");
 await p.setViewportSize({width:844,height:285});
 await go("?screen=map&interior=school&touch=1");
 await p.evaluate(()=>__mdState().teleportInterior(620,320));
 await p.waitForFunction(()=>window.__schoolQuest?.stage==="boss_intro" && __mdState().camZoom>1.03);
 await p.waitForFunction(()=>window.__schoolQuest?.stage==="boss_fight" && __mdState().camZoom<1.02);
 console.log("school intro OK");
 await go("?screen=map&touch=1");
 await p.evaluate(()=>{Math.random=()=>.5;Seasons.boss(6,()=>{})});
 await click("#season-scene footer button");
 await p.keyboard.press("ArrowRight");
 await p.locator("#season-scene footer button").filter({hasText:"Повторить"}).click({timeout:15000});
 await p.locator("#season-scene canvas").tap();
 await click("#season-scene header button");
 assert.equal(await p.evaluate(()=>__mdState().openedChapters.includes(6)),false);
 console.log("retry and exit OK");
 await p.setViewportSize({width:844,height:390});
 if(!process.env.QUICK){
 for(const i of [3,6,11]){
   await go("?screen=map&touch=1");
   if(await p.evaluate(()=>__mdState().dialogueOpen()))await p.keyboard.press("Escape");
   await p.waitForFunction(()=>!__mdState().dialogueOpen());
   await p.evaluate(i=>{const a=TrailWorld.getChestSpot(i);__mdState().teleport(a.doorX,a.doorY)},i);
   console.log("enter",i,await p.evaluate(()=>[__mdState().openedChapters,__mdState().cinematicActive]));
   await p.waitForSelector("#season-scene");
   assert.equal(await p.evaluate(i=>__mdState().openedChapters.includes(i),i),false);
   // Deterministic spawn lanes in this isolated test only.
   await p.evaluate(()=>{Math.random=()=>.5});
   for(const label of ["начать","раунд 2","раунд 3","Открыть главу"]){
     await p.locator("#season-scene footer button").filter({hasText:label}).click({timeout:26000});
   }
   await p.waitForFunction(i=>__mdState().openedChapters.includes(i),i);
   console.log("boss OK",i);
 }
 await go("?screen=map");
 assert(await p.evaluate(()=>[3,6,11].every(i=>__mdState().openedChapters.includes(i))));
 }
 assert.deepEqual(errors,[]);
 console.log("PASS");
 }catch(err){console.error(err);process.exitCode=1}
 finally{await browser?.close();server.close()}
});
