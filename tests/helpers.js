const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),URL_='https://script.google.com/macros/s/AKfycbxTESTTESTTESTTEST123/exec';
exports.boot=async()=>{const srv=http.createServer((q,r)=>{const f=path.join(ROOT,q.url.split(/[?#]/)[0].replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'content-type':f.endsWith('html')?'text/html':'application/octet-stream'});r.end(d)})}).listen(0);
  const b=await chromium.launch({executablePath:process.env.CH||undefined,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
  return {b,base:'http://localhost:'+srv.address().port+'/',end:async()=>{await b.close();srv.close()}}};
exports.ctx=async(B,be,opt={})=>{const c=await B.b.newContext({viewport:{width:390,height:780},isMobile:true,hasTouch:true,deviceScaleFactor:2,permissions:['camera']});
  const net={delay:opt.delay||0,mode:'ok',log:[]};
  await c.route('https://script.google.com/**',async rt=>{const body=rt.request().postData(),q=JSON.parse(body);const m=typeof net.mode==='function'?net.mode(q):net.mode;net.log.push(q.fn);
    const out=m==='fail'?null:be.post(body);           // server handles it on arrival, reply is slow
    await new Promise(r=>setTimeout(r,typeof net.delay==='function'?net.delay(q):net.delay));
    if(!out)return rt.abort().catch(()=>{});rt.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:out}).catch(()=>{})});
  if(!opt.nologin)await c.addInitScript(u=>{if(!localStorage.getItem('omr.url')){localStorage.setItem('omr.url',u);localStorage.setItem('omr.pin','123456');}},URL_);
  return {c,net}};
exports.open=async(B,c)=>{const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERROR',e.message));await p.goto(B.base);return p};
// Draws a photo of a filled-in answer sheet (no real students). marks[i]={k,pen,old,kill}|null; returns a jpeg data url.
exports.synth=`(function(marks,o={}){
 const rnd=(s=>()=>(s=Math.imul(s^s>>>15,1|s),s^=s+Math.imul(s^s>>>7,61|s),((s^s>>>14)>>>0)/4294967296))(o.seed||7);
 const FW=1200,FH=1178,TY=223,PW=1360,PH=1700,c=document.createElement('canvas');c.width=PW;c.height=PH;const g=c.getContext('2d');
 g.fillStyle='#f6f5ef';g.fillRect(0,0,PW,PH);const OX=80,OY=330;
 const T=TPL,raw=atob(T.data),t=document.createElement('canvas');t.width=T.w;t.height=T.h;const id=new ImageData(T.w,T.h);
 for(let i=0;i<raw.length;i++){const v=Math.min(120,raw.charCodeAt(i));id.data[4*i]=246-v*1.1;id.data[4*i+1]=245-v*.35;id.data[4*i+2]=239-v*.8;id.data[4*i+3]=255;}
 t.getContext('2d').putImageData(id,0,0);g.drawImage(t,OX,OY,FW,FH);g.translate(OX,OY+TY);
 g.strokeStyle='rgb(90,165,120)';g.lineWidth=2.5;
 for(const x of XL){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
 COLS.forEach((cs,b)=>ROWS[b].forEach(y=>{g.beginPath();g.moveTo(cs[0]-48,y);g.lineTo(cs[5],y);g.stroke()}));
 const j=a=>(rnd()-.5)*a;
 const X=(q,k,col,lw,sz=1)=>{const b=q/15|0,r=q%15,x0=COLS[b][k],x1=COLS[b][k+1],y0=ROWS[b][r],y1=ROWS[b][r+1],cx=(x0+x1)/2+j(5),cy=(y0+y1)/2+j(5),a=17*sz;g.strokeStyle=col;g.lineWidth=lw;g.lineCap='round';
   g.beginPath();g.moveTo(cx-a+j(5),cy-a+j(5));g.lineTo(cx+a+j(5),cy+a+j(5));g.moveTo(cx+a+j(5),cy-a+j(5));g.lineTo(cx-a+j(5),cy+a+j(5));g.stroke();return[cx,cy,a]};
 const PEN={pen:['#1c2f8f',3.6],black:['#222',3.6],pencil:['#6b6b6b',3],light:['#9d9d99',2.6],vlight:['#b9b9b4',2.2]};
 marks.forEach((m,q)=>{if(!m)return;const p=PEN[m.pen||'pen'];
   if(m.old!=null){const [cx,cy,a]=X(q,m.old,...p);g.beginPath();
     if(m.kill==='line2'){for(const d of [-5,5]){g.moveTo(cx-a-4,cy+d);g.lineTo(cx+a+4,cy+d+j(4));}}
     else if(m.kill==='scrib'){g.moveTo(cx-a,cy-a);for(let i=0;i<9;i++)g.lineTo(cx+(i%2?-a:a)+j(5),cy-a+i*a/4);}
     else{g.moveTo(cx-a-4,cy);g.lineTo(cx+a+4,cy+j(5));}g.stroke();}
   if(m.k!=null)X(q,m.k,...p,m.sz);});
 g.setTransform(1,0,0,1,0,0);
 const IW=o.iw||1350,IH=o.ih||1800,sk=o.skew||0,cs=[[IW*(.04+sk*rnd()),IH*(.05+sk*rnd())],[IW*(.96-sk*rnd()),IH*(.05+sk*rnd())],[IW*(.96-sk*rnd()),IH*(.92-sk*rnd())],[IW*(.04+sk*rnd()),IH*(.92-sk*rnd())]];
 if(o.rot)for(let i=0;i<o.rot;i++)cs.push(cs.shift());
 const m=homography([[0,0],[PW,0],[PW,PH],[0,PH]],cs.map(p=>p)),src=g.getImageData(0,0,PW,PH).data,out=new ImageData(IW,IH);
 for(let y=0;y<IH;y++)for(let x=0;x<IW;x++){const z=m[6]*x+m[7]*y+1,u=(m[0]*x+m[1]*y+m[2])/z,v=(m[3]*x+m[4]*y+m[5])/z,i=4*(y*IW+x);let r=105,G=82,B=62;
  if(u>=0&&v>=0&&u<PW-1&&v<PH-1){const a=u|0,b=v|0,fx=u-a,fy=v-b,p=4*(b*PW+a),L=n=>(src[p+n]*(1-fx)+src[p+4+n]*fx)*(1-fy)+(src[p+PW*4+n]*(1-fx)+src[p+PW*4+4+n]*fx)*fy;r=L(0);G=L(1);B=L(2);}
  let l=1;if(o.shadow){const d=(x/IW+y/IH*.6)-.8;l=1-o.shadow/(1+Math.exp(-d*18));}if(o.dim)l*=o.dim;const nz=(rnd()-.5)*(o.noise||8);
  out.data[i]=r*l*(o.warm||1)+nz;out.data[i+1]=G*l+nz;out.data[i+2]=B*l/(o.warm||1)+nz;out.data[i+3]=255;}
 const f=document.createElement('canvas');f.width=IW;f.height=IH;const q=f.getContext('2d');q.putImageData(out,0,0);
 if(o.blur){const z=document.createElement('canvas');z.width=IW;z.height=IH;const y=z.getContext('2d');y.filter='blur('+o.blur+'px)';y.drawImage(f,0,0);return z.toDataURL('image/jpeg',.85)}
 return f.toDataURL('image/jpeg',.85)})`;
