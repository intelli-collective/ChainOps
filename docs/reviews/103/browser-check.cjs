const { chromium } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 const page = await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const base='http://localhost:3000/orgs/chainops-team/projects/019ae000-0000-7000-8000-000000000301';
 const evidence=__dirname+'/evidence/';
 const activate=async()=>{const toggle=page.getByRole('button',{name:'Development navigation preview:'});await toggle.waitFor();if(await toggle.getAttribute('aria-pressed')==='false')await toggle.click();await page.getByRole('link',{name:'Overview',exact:true}).waitFor();};
 await page.goto(base+'/overview');await activate();await page.evaluate(()=>document.fonts.ready);
 const sizes=[];
 for(const width of [1440,1280,1024,768,360]){
  await page.setViewportSize({width,height:1000});
  if(width<768)await page.getByRole('button',{name:'Open navigation'}).click();
  const nav=page.getByRole('navigation',{name:'Project navigation',exact:true}).filter({visible:true});
  assert.equal(await nav.getByRole('link').count(),13);
  assert.equal(await nav.getByRole('button',{name:'Build (CI) Pipeline',exact:true}).count(),1);
  const link=nav.getByRole('link',{name:'Overview',exact:true});await link.focus();
  sizes.push(await page.evaluate(()=>({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth,font:document.fonts.check('14px "Inter Variable"')})));
  await page.screenshot({path:evidence+`browser-${width}.png`});
  if(width<768){await page.keyboard.press('Escape');assert.equal(await page.getByRole('button',{name:'Open navigation'}).evaluate(el=>el===document.activeElement),true);}
 }
 await page.setViewportSize({width:1440,height:1000});
 const nav=page.getByRole('navigation',{name:'Project navigation',exact:true}).filter({visible:true});
 await nav.getByRole('button',{name:'Build (CI) Pipeline',exact:true}).click();
 const links=await nav.getByRole('link').evaluateAll(els=>els.map(el=>({name:el.textContent,href:el.getAttribute('href')})));
 for(const link of links){await nav.getByRole('link',{name:link.name,exact:true}).click();await page.waitForURL('**'+link.href);assert.equal(await nav.getByRole('link',{name:link.name,exact:true}).getAttribute('aria-current'),'page');assert.ok((await page.locator('main').innerText()).includes('not implemented'));}
 await page.getByRole('navigation',{name:'Project settings'}).getByRole('link',{name:'Governance',exact:true}).click();await page.waitForURL('**/settings/governance');assert.equal(await page.getByRole('navigation',{name:'Project settings'}).getByRole('link',{name:'Governance',exact:true}).getAttribute('aria-current'),'page');
 await page.goto(base+'/build');await activate();
 const parent=nav.getByRole('button',{name:'Build (CI) Pipeline',exact:true,expanded:true});await parent.waitFor();
 const runs=nav.getByRole('link',{name:'Runs',exact:true});await runs.hover();
 const submenu=await runs.evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,border:s.borderLeftColor,borderWidth:s.borderLeftWidth,fontSize:s.fontSize,fontWeight:s.fontWeight,underline:s.textDecorationLine,indent:el.getBoundingClientRect().left-document.querySelector('aside').getBoundingClientRect().left};});
 assert.equal(submenu.background,'rgb(25, 25, 25)');assert.equal(submenu.border,'rgb(1, 212, 229)');assert.equal(submenu.borderWidth,'1px');assert.equal(submenu.underline,'none');
 await page.screenshot({path:evidence+'browser-builds.png'});
 await page.goto(base+'/settings/general');await activate();await page.screenshot({path:evidence+'browser-settings.png'});
 for(const path of ['/build/runs/128','/registry/entry/report','/security/scans/scan','/monitoring/events','/alerts/alert']){await page.goto(base+path);assert.ok((await page.locator('main').innerText()).includes('not implemented'));}
 await page.goto(base+'/overview');await activate();
 const context=page.getByRole('button',{name:/ChainOps Team.*ChainVault/}).filter({visible:true});await context.click();
 const dialog=page.getByRole('dialog',{name:'Switch organization / project'});await dialog.waitFor();assert.equal(await dialog.locator('input').evaluate(el=>el===document.activeElement),true);
 for(let i=0;i<15;i++){await page.keyboard.press('Tab');assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement) || document.activeElement === document.body));}
 await page.keyboard.press('Escape');assert.equal(await context.evaluate(el=>el===document.activeElement),true);
 await context.click();await dialog.getByRole('button',{name:'Intelli_collective',exact:true}).click();await dialog.getByRole('link',{name:'ReserveFlow',exact:true}).click();await page.waitForURL('**/orgs/intelli-collective/projects/demo-reserve-flow/overview');
 assert.ok((await page.locator('aside').innerText()).includes('ReserveFlow'));
 await page.goto(base+'/overview');await activate();
 await nav.getByRole('link',{name:'Overview',exact:true}).hover();
 assert.equal(await nav.getByRole('link',{name:'Overview',exact:true}).evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
 const measured=await nav.getByRole('link',{name:'Overview',exact:true}).evaluate(el=>{const s=getComputedStyle(el);return {width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,background:s.backgroundColor,overlay:s.backgroundImage,color:s.color,radius:s.borderRadius,font:s.fontFamily,size:s.fontSize,sidebar:document.querySelector('aside').getBoundingClientRect().width,padding:getComputedStyle(document.querySelector('main').parentElement).padding,canvas:getComputedStyle(document.querySelector('main').parentElement.parentElement).backgroundColor};});
 await nav.getByRole('link',{name:'Overview',exact:true}).focus();await page.keyboard.press('Tab');await page.screenshot({path:evidence+'keyboard-focus.png'});
 await page.getByRole('button',{name:'Development navigation preview:'}).click();assert.equal(await nav.getByRole('link').count(),0);await page.keyboard.press('Tab');assert.ok(!(await page.evaluate(()=>document.activeElement?.closest('nav[aria-label="Project navigation"]'))));
 for(const route of ['/','/sign-in','/account']){const response=await page.goto('http://localhost:3000'+route);assert.equal(response.status(),200);assert.equal(await page.locator('aside').count(),0);}
 const walk=(p)=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p+'/'+e.name):e.name==='page.tsx'?[p+'/page.tsx']:[]);
 const root=require('node:path').resolve(__dirname,'../../../apps/web/src/app/orgs/[orgSlug]/projects/[projectId]');
 const routes=walk(root).map(p=>p.slice(root.length,-9).replace(/\[runNumber\]/g,'128').replace(/\[[^\]]+\]/g,'example'));
 for(const route of routes){const response=await page.goto(base+route);assert.equal(response.status(),200);assert.ok((await page.locator('main').innerText()).includes('not implemented'));}
 assert.ok(sizes.every(s=>!s.overflow&&s.font));assert.deepEqual(errors,[]);
 fs.writeFileSync(evidence+'browser-results.json',JSON.stringify({sizes,measured,submenu,linksTested:links.length,directProjectRoutesTested:routes.length,keyboard:'drawer/switcher Escape and return-focus PASS; search autofocus PASS; hidden navigation absent PASS',errors},null,2));
 await browser.close();console.log('PASS browser viewport/navigation/switcher checks');
})().catch(e=>{console.error(e);process.exit(1)});
