const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'../..'),URL_='https://script.google.com/macros/s/AKfycbxTESTTESTTESTTEST123/exec',TYPE={html:'text/html',js:'text/javascript',json:'application/json',png:'image/png',woff2:'font/woff2'};
/* serves the whole repository, so the green app at / and this one at /fon/ share an origin as they do on the web */
exports.boot=async()=>{const srv=http.createServer((q,r)=>{const f=path.join(ROOT,q.url.split(/[?#]/)[0].replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':TYPE[f.split('.').pop()]||'application/octet-stream'});r.end(d)})}).listen(0);
  const b=await chromium.launch({executablePath:process.env.CH||undefined,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
  const root='http://localhost:'+srv.address().port+'/';return {b,root,base:root+'fon/',end:async()=>{await b.close();srv.close()}}};
exports.ctx=async(B,be,opt={})=>{const c=await B.b.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true,deviceScaleFactor:2,permissions:['camera'],acceptDownloads:true});
  const net={delay:opt.delay||0,mode:'ok',log:[]};
  await c.route('https://script.google.com/**',async rt=>{const body=rt.request().postData(),q=JSON.parse(body);const m=typeof net.mode==='function'?net.mode(q):net.mode;net.log.push(q.fn);
    const out=m==='fail'?null:be.post(body);           // server handles it on arrival, reply is slow
    await new Promise(r=>setTimeout(r,typeof net.delay==='function'?net.delay(q):net.delay));
    if(!out)return rt.abort().catch(()=>{});rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:out}).catch(()=>{})});
  if(!opt.nologin)await c.addInitScript(u=>{if(!localStorage.getItem('fon.url')){localStorage.setItem('fon.url',u);localStorage.setItem('fon.pin','123456');}},URL_);
  return {c,net}};
exports.open=async(B,c)=>{const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERROR',e.message));await p.goto(B.base);return p};
/* Runs in the page: a photo of a filled-in sheet drawn by the app's own printing code. o={no:'07', cfg, skew, dim, noise, blur, rot, fill (0-1 darkness), cut, name (written on the name line)}
   ans[i] = choice, -1 blank, or [a,b] for two bubbles. Returns a jpeg data url. */
exports.synth=`(async function(ans,o={}){
 await assets;const cfg=o.cfg||S,L=layout(cfg),k=16,rnd=(s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296))(o.seed||7);
 const c=document.createElement('canvas');c.width=L.W*k;c.height=L.H*k;const g=c.getContext('2d');g.fillStyle='#f7f6f2';g.fillRect(0,0,c.width,c.height);drawSheet(g,cfg,Object.assign({},HEAD0),0,0,k,logoImg);
 const blob=(b,f)=>{const v=Math.round(235-190*f);g.fillStyle='rgb('+v+','+v+','+(v+5)+')';g.beginPath();for(let a=0;a<12;a++){const r=L.r*k*(.8+.22*rnd()),t=a*Math.PI/6;g.lineTo(b.x*k+r*Math.cos(t),b.y*k+r*Math.sin(t));}g.fill();};
 if(o.name){g.textAlign='left';g.fillStyle='#555';g.font='italic 400 '+3.6*k+'px Sheet';g.fillText(o.name,18*k,20*k);}
 if(o.no)[...o.no].forEach((d,i)=>{if(d!=='-')blob(L.id[i][+d],o.fill||.75);});
 ans.forEach((a,i)=>[].concat(a).forEach(v=>{if(v>=0&&L.q[i])blob(L.q[i][v],o.fill||.75);}));
 const W=1350,H=1800,sk=o.skew||0,sc=Math.min(W*.86/(o.rot%2?L.H:L.W),H*.86/(o.rot%2?L.W:L.H))*(o.scale||1),odd=(o.rot||0)%2,w=(odd?L.H:L.W)*sc,h=(odd?L.W:L.H)*sc,x=(W-w)/2+(o.cut?w*.2:0),y=(H-h)/2,j=()=>sk*w*(rnd()-.5);
 const cs=[[x+j(),y+j()],[x+w+j(),y+j()],[x+w+j(),y+h+j()],[x+j(),y+h+j()]];for(let i=0;i<(o.rot||0);i++)cs.push(cs.shift());
 const m=homography(cs,[[0,0],[c.width,0],[c.width,c.height],[0,c.height]]),src=g.getImageData(0,0,c.width,c.height).data,out=new ImageData(W,H),s=k/sc;
 for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){const q=proj(m,X,Y),u=q[0],v=q[1],i=4*(Y*W+X);let r=105,G=82,B=62;
  if(u>=1&&v>=1&&u<c.width-2&&v<c.height-2){r=0;for(const d of [-.25,.25])for(const e of [-.25,.25])r+=src[4*((v+e*s|0)*c.width+(u+d*s|0))]/4;G=r;B=r;}
  const l=(o.dim||1)*(o.shadow?1-o.shadow/(1+Math.exp(-(X/W+Y/H*.6-.8)*18)):1),n=(rnd()-.5)*(o.noise||8);out.data[i]=r*l+n;out.data[i+1]=G*l+n;out.data[i+2]=B*l+n;out.data[i+3]=255;}
 const f=document.createElement('canvas');f.width=W;f.height=H;const z=f.getContext('2d');z.putImageData(out,0,0);
 if(o.blur){const t=document.createElement('canvas');t.width=W;t.height=H;const y=t.getContext('2d');y.filter='blur('+o.blur+'px)';y.drawImage(f,0,0);return t.toDataURL('image/jpeg',.85);}
 return f.toDataURL('image/jpeg',.85);})`;
