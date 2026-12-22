// Real page + real Code.gs on an in-memory sheet. Filled-in sheets are drawn here: no student data.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),gas=require('./gas.js');
const ROOT=path.join(__dirname,'../..'),ID='AKfycbxFONTESTFONTESTFONTEST1',EXEC='https://script.google.com/a/macros/school.example/s/'+ID+'/exec',SHOT=process.env.SHOTS;
let n=0,bad=0;const ok=(c,t,x)=>{n++;if(!c){bad++;console.log('FAIL',t,x===undefined?'':JSON.stringify(x))}};
const MIME={html:'text/html',js:'text/javascript',json:'application/json',png:'image/png',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,q.url.replace(/^\/omr/,'').split(/[?#]/)[0].replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':MIME[f.split('.').pop()]||'text/plain'});r.end(d)})}).listen(0);
const KEY='01234012340123401234',TH='กขคงจ',score=(a,k=KEY)=>[...a].filter((c,i)=>c===k[i]).length;
/* one filled sheet as a slightly turned photo; '*' fills two bubbles */
const photo=(p,cfg,no,ans,seed)=>p.evaluate(([cfg,no,ans,seed])=>{const L=layout(cfg),k=1500/L.H,s=document.createElement('canvas');s.width=L.W*k;s.height=L.H*k;const g=s.getContext('2d');g.fillStyle='#f6f5f0';g.fillRect(0,0,s.width,s.height);drawSheet(g,cfg,{title:'กระดาษคำตอบ',name:1,no:1},0,0,k,null);
  const f=b=>{g.fillStyle='#55555c';g.beginPath();g.ellipse(b.x*k,b.y*k,L.r*k*.95,L.r*k*.85,seed,0,7);g.fill()};[...no].forEach((d,i)=>f(L.id[i][d]));[...ans].forEach((a,i)=>{if(a==='-')return;if(a==='*'){f(L.q[i][0]);f(L.q[i][1])}else f(L.q[i][a])});
  const c=document.createElement('canvas');c.width=s.width*1.25;c.height=s.height*1.2;const q=c.getContext('2d');q.fillStyle='#7d6550';q.fillRect(0,0,c.width,c.height);q.translate(c.width/2,c.height/2);q.rotate(Math.sin(seed)*.09);q.drawImage(s,-s.width/2,-s.height/2);return c.toDataURL('image/jpeg',.88).split(',')[1]},[cfg,no,ans,seed]).then(b=>({name:no+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(b,'base64')}));
(async()=>{const br=await chromium.launch(),base='http://localhost:'+srv.address().port+'/omr/fon/',st=gas();let net='ok',stub=null;
 const mk=async()=>{const c=await br.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});await c.route('https://script.google.com/**',async r=>{if(!r.request().url().endsWith('/macros/s/'+ID+'/exec'))ok(false,'backend url',r.request().url());const b=r.request().postData();if(net==='down')return r.abort();const o=stub||st.post(b);if(net==='lost'){net='ok';return r.abort()}r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:o})});return c};
 const c=await mk(),p=await c.newPage();p.setDefaultTimeout(9000);p.on('pageerror',e=>ok(false,'pageerror '+e.message));const T=t=>p.getByRole('button',{name:t}),toast=()=>p.textContent('#toast'),shot=x=>SHOT&&p.screenshot({path:path.join(SHOT,x+'.png'),fullPage:true});
 const list=()=>p.evaluate(()=>[...document.querySelectorAll('.li')].filter(l=>l.querySelector('.no')).map(l=>[+l.querySelector('.no').textContent,+l.querySelector('.sc').textContent]));
 /* login */
 await p.goto(base);await p.fill('#pin','123456');await T('เข้าใช้งาน').click();ok((await toast()).includes('วางลิงก์'),'asks for link');await shot('login');
 await p.fill('#url',EXEC);stub='{"ok":false,"code":"BAD_FN","error":"x"}';await T('เข้าใช้งาน').click();await p.getByText('แอปกระดาษเขียว').waitFor();stub='<html>';await T('เข้าใช้งาน').click();await p.getByText('ชีตไม่ตอบกลับ').waitFor();stub=null;
 await p.fill('#pin','999999');await T('เข้าใช้งาน').click();await p.getByText('PIN ไม่ถูกต้อง').first().waitFor();await p.fill('#pin','123456');await T('เข้าใช้งาน').click();await T('สร้างชุดข้อสอบ').waitFor();
 ok(p.url()===base+'#s='+ID,'address keeps sheet id',p.url());ok(await p.inputValue('#invite')===base+'#s='+ID,'invite link');ok(!p.url().includes('123456'),'no pin in address');await shot('home');
 /* create + key */
 await T('สร้างชุดข้อสอบ').click();await p.fill('#f-sub','ภาษาไทย');await p.fill('#f-room','ม.1/2');await T('เพิ่ม จำนวนข้อ').click();ok(await p.locator('.seg').nth(1).locator('.on').textContent()==='4','21 questions move to 4 per A4');await T('ลด จำนวนข้อ').click();await p.locator('.seg').nth(1).getByText('8').click();await T('บันทึก').click();
 await T('ใส่เฉลย').click();for(let i=0;i<20;i++)await p.getByRole('button',{name:`ข้อ ${i+1} ${TH[KEY[i]]}`,exact:true}).click();await T('บันทึกเฉลย').click();await p.getByText('เฉลย 20/20 ข้อ').waitFor();
 /* the phone's back button walks the app */
 await T(/^เฉลย/).click();await p.goBack();await T('พิมพ์กระดาษ').waitFor();ok(p.url().includes('#s='),'still in the app');await p.goBack();await p.locator('#invite').waitFor();await p.waitForTimeout(150);await T(/ภาษาไทย/).click();await T('พิมพ์กระดาษ').waitFor();
 /* scan */
 const cfg={n:20,ch:5,digits:2,up:8},A=[['07','01234012340123401234'],['12','0123401234012340123-'],['03','11234012340*23401234'],['25','44444444444444444444']],many=p.locator('input[type=file][multiple]'),one=p.locator('input[type=file][capture]');
 await many.setInputFiles(await Promise.all(A.map((a,i)=>photo(p,cfg,a[0],a[1],i+1))));await p.getByText('อ่านได้ 4 แผ่น').waitFor({timeout:30000});ok(await T('บันทึก 3 แผ่นที่พร้อม').count(),'double mark held back');await shot('batch');
 await p.reload();await T(/ภาษาไทย/).click();await p.getByText('รอบันทึก 4 แผ่น').waitFor();await p.locator('.li',{hasText:'ให้ดู'}).click();await p.locator('#pick').getByText('ผิด').click();await p.goBack();
 net='down';await T('บันทึก 4 แผ่นที่พร้อม').click();await p.getByText('ต่อชีตไม่ได้').waitFor();ok(await p.getByText('รอบันทึก 4 แผ่น').count(),'kept when offline');
 net='lost';await T('บันทึก 4 แผ่นที่พร้อม').click();await p.waitForTimeout(300);net='ok';await T('บันทึก 4 แผ่นที่พร้อม').click();await p.getByText('บันทึกแล้ว 4 แผ่น').waitFor();
 const want=A.map(a=>[+a[0],score(a[1])]).sort((a,b)=>a[0]-b[0]);ok(JSON.stringify(await list())===JSON.stringify(want),'scores',[await list(),want]);
 const tab=()=>st.sheet('คะแนน ภาษาไทย ม.1-2').d.slice(1);ok(JSON.stringify(tab().map(r=>[r[0],r[2]]))===JSON.stringify(want),'scores in the sheet, once each',tab());tab()[0][1]='ทดสอบ';await shot('results');
 /* same number again, wrong kind of sheet */
 await one.setInputFiles(await photo(p,cfg,'03','0'.repeat(20),2));await p.locator('#sheet').waitFor();await T('บันทึกเลขที่ 3').click();await p.getByText('มีผลอยู่แล้ว').waitFor();ok(tab()[0][2]===18,'not overwritten yet',tab()[0]);await T('ใช้แผ่นนี้แทนผลเดิม').click();await p.getByText('บันทึกเลขที่ 3 ได้').waitFor();ok(tab()[0][2]===4&&tab()[0][1]==='ทดสอบ'&&tab().length===4,'overwritten on request, name kept',tab());
 await one.setInputFiles(await photo(p,{n:20,ch:4,digits:2,up:8},'09','0'.repeat(20),1));await p.getByText('กระดาษคนละแบบกับชุดนี้').waitFor();ok(!await p.getByText('รอบันทึก').count(),'wrong form not queued');
 /* key change rescores */
 await T(/^เฉลย/).click();for(let i=1;i<20;i++)await p.getByRole('button',{name:`ข้อ ${i+1} ${TH[KEY[i]]}`,exact:true}).click();await T('บันทึกเฉลย').click();await p.getByText('คิดคะแนนใหม่แล้ว').waitFor();ok(tab().every(r=>r[2]<=1),'rescored');
 /* PDF */
 await T('พิมพ์กระดาษ').click();const[d]=await Promise.all([p.waitForEvent('download'),p.locator('#dl').click({timeout:20000})]);ok(fs.readFileSync(await d.path()).subarray(0,5).toString()==='%PDF-','pdf');
 /* colleague with the invite link types only the PIN; an old icon does not undo a later choice */
 const c2=await mk(),f=await c2.newPage();await f.goto(base+'#s='+ID);ok(!await f.locator('#url').count(),'invite asks PIN only');await f.fill('#pin','123456');await f.getByText('เข้าใช้งาน').click();await f.getByText('ภาษาไทย').first().waitFor();
 await f.evaluate(()=>localStorage.setItem('fon.seen',JSON.stringify('OLDOLDOLDOLDOLDOLDOLDOLD')));await f.goto('about:blank');await f.goto(base+'#s=OLDOLDOLDOLDOLDOLDOLDOLD');await f.getByText('ภาษาไทย').first().waitFor();ok(f.url().endsWith(ID),'old icon keeps the chosen sheet');
 /* green app next door: separate storage keys and caches */
 ok((await p.evaluate(()=>Object.keys(localStorage))).every(k=>k.startsWith('fon.')),'own storage keys');
 const g=await c2.newPage();await g.goto(base);const ks=await g.evaluate(async()=>{const act=async(u,s)=>{const r=await navigator.serviceWorker.register(u,{scope:s}),w=r.installing||r.waiting||r.active;while(w.state!=='activated')await new Promise(f=>setTimeout(f,30))};await act('/omr/sw.js','/omr/');await act('/omr/fon/sw.js','/omr/fon/');return caches.keys()});ok(ks.some(k=>k.startsWith('omr-'))&&ks.some(k=>k.startsWith('fon-')),'fon keeps the green cache',ks);
 await g.reload();await c2.setOffline(true);await g.reload();ok((await g.title())==='ตรวจแบบฝน','opens offline as itself',await g.title());const e=await c2.newPage();await e.goto(base.replace('fon/',''));ok((await e.title())==='ตรวจกระดาษคำตอบ','green app still opens offline as itself',await e.title());await c2.setOffline(false);
 /* delete, lockout */
 await T('แก้ชุดข้อสอบ').click();ok(await T('เพิ่ม จำนวนข้อ').isDisabled(),'form locked after scores');await T('ลบชุดข้อสอบนี้').click();await T('แตะอีกครั้งเพื่อยืนยันลบ').click();await p.getByText('ลบแล้ว').waitFor();ok(st.sheets.some(s=>s.n.includes('ลบแล้ว')),'score tab kept');
 for(let i=0;i<6;i++)st.post(JSON.stringify({fn:'init',pin:'bad'+i}));ok(JSON.parse(st.post(JSON.stringify({fn:'init',pin:'123456'}))).code==='LOCKED','lockout');ok(JSON.parse(st.post('junk')).ok===false,'junk body');
 ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll');
 console.log(`${n-bad}/${n} ผ่าน`);await br.close();srv.close();process.exit(bad?1:0)})().catch(e=>{console.log('CRASH',e.message.slice(0,700));process.exit(1)});
