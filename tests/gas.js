// Runs the real backend/Code.gs on an in-memory spreadsheet (just the Apps Script calls it uses).
const fs=require('fs'),vm=require('vm'),crypto=require('crypto');
module.exports=function(src){
  const st={calls:0,sheets:[]};
  const tick=()=>{st.calls++};
  class Sheet{constructor(n){this.n=n;this.d=[];this.f=[];}
    getName(){return this.n}setName(n){this.n=n;return this}getLastRow(){tick();let i=this.d.length;while(i&&!(this.d[i-1]||[]).some((v,c)=>v!==''&&v!=null||(this.f[i-1]||[])[c]))i--;return i}
    deleteRow(r){tick();this.d.splice(r-1,1);this.f.splice(r-1,1)}setFrozenRows(){}setColumnWidth(){}setRowHeight(){tick()}hideSheet(){}setConditionalFormatRules(){}
    getRange(r,c,h=1,w=1){const s=this,each=f=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>f(r-1+i,c-1+j,i,j)));
      const cell=(a,y,x)=>(a[y]=a[y]||[],a[y][x]===undefined?'':a[y][x]);
      const R={getValues(){tick();return each((y,x)=>cell(s.d,y,x))},getValue(){return R.getValues()[0][0]},getFormulas(){tick();return each((y,x)=>cell(s.f,y,x))},getFormula(){return R.getFormulas()[0][0]},
        setValues(v){tick();each((y,x,i,j)=>{cell(s.d,y,x);s.d[y][x]=v[i][j]});return R},setValue(v){return R.setValues([[v]])},setFormula(v){tick();cell(s.f,r-1,c-1);s.f[r-1][c-1]=v;return R},clearContent(){tick();each((y,x)=>{cell(s.d,y,x);s.d[y][x]='';cell(s.f,y,x);s.f[y][x]=''});return R}};
      for(const m of ['setNumberFormat','setFontWeight','setVerticalAlignment','setHorizontalAlignment'])R[m]=()=>R;return R}}
  const book={getId:()=>'b',getUrl:()=>'https://docs.google.com/x',getSheetByName:n=>st.sheets.find(s=>s.n===n)||null,insertSheet:n=>{const s=new Sheet(n);st.sheets.push(s);return s}};
  const props={},cache={};
  const cf={whenTextEqualTo:()=>cf,setBackground:()=>cf,setRanges:()=>cf,build:()=>1};let fid=0;
  const folder={getFoldersByName:()=>({hasNext:()=>true,next:()=>folder}),createFolder:()=>folder,createFile:()=>({getId:()=>'file'+(++fid),setSharing(){}})};
  const g={console,SpreadsheetApp:{getActiveSpreadsheet:()=>book,newConditionalFormatRule:()=>cf},
   PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},
   CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v,remove:k=>delete cache[k],removeAll:a=>a.forEach(k=>delete cache[k])})},
   LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
   Utilities:{getUuid:()=>crypto.randomUUID(),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>Buffer.from(s,'base64'),newBlob:()=>({}),computeDigest:(a,s)=>crypto.createHash('sha256').update(s).digest(),DigestAlgorithm:{},Charset:{},formatDate:()=>'2026-12-22'},
   DriveApp:{getFoldersByName:()=>({hasNext:()=>true,next:()=>folder}),getFileById:()=>({setTrashed(){}}),Access:{},Permission:{}},
   ContentService:{MimeType:{},createTextOutput:t=>({t,setMimeType(){return this}})}};
  vm.createContext(g);vm.runInContext(fs.readFileSync(src||require('path').join(__dirname,'../backend/Code.gs'),'utf8'),g);
  props.pinSalt='s';props.pinHash=g.hash_('s'+'123456');
  st.post=b=>g.doPost({postData:{contents:b}}).t;
  st.call=(fn,...args)=>JSON.parse(st.post(JSON.stringify({fn,args,pin:'123456'})));
  st.scores=t=>{const s=st.sheets.find(s=>s.n===t);return s?s.d.slice(1).map(r=>[r[0],r[1],r[2]]):null};
  st.cache=cache;st.props=props;st.g=g;return st;
};
