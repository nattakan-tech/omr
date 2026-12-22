/* Code.gs on an in-memory spreadsheet */
const fs=require('fs'),vm=require('vm'),crypto=require('crypto');
module.exports=()=>{const st={sheets:[]};
 class Sheet{constructor(n){this.n=n;this.d=[]}setName(n){this.n=n}getLastRow(){let i=this.d.length;while(i&&!(this.d[i-1]||[]).some(v=>v!==''&&v!=null))i--;return i}deleteRow(r){this.d.splice(r-1,1)}setFrozenRows(){}setColumnWidth(){}
  getRange(r,c,h=1,w=1){const s=this;if(r<1||c<1||h<1||w<1)throw Error('bad range');let text=false;const R={getValues:()=>Array.from({length:h},(_,i)=>Array.from({length:w},(_,j)=>((s.d[r-1+i]||[])[c-1+j])??'')),
   setValues(v){if(v.length!==h||v.some(x=>x.length!==w))throw Error('size mismatch');v.forEach((x,i)=>x.forEach((y,j)=>{(s.d[r-1+i]=s.d[r-1+i]||[])[c-1+j]=y}));return R},setValue(v){return R.setValues([[v]])},setNumberFormat:()=>R,setFontWeight:()=>R,
   sort(k){const rows=R.getValues().sort((a,b)=>a[k-1]-b[k-1]);R.setValues(rows)}};return R}}
 const book={getId:()=>'b',getUrl:()=>'https://docs.google.com/x',getSheetByName:n=>st.sheets.find(s=>s.n===n)||null,insertSheet:n=>{if(book.getSheetByName(n))throw Error('exists');const s=new Sheet(n);st.sheets.push(s);return s}};
 const props={},cache={};
 const g={SpreadsheetApp:{getActiveSpreadsheet:()=>book,flush(){}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},
  CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  Utilities:{getUuid:()=>crypto.randomUUID(),base64Encode:b=>Buffer.from(b).toString('base64'),base64Decode:s=>Buffer.from(s,'base64'),newBlob:(b,t,n)=>({b,t,n}),computeDigest:(a,s)=>crypto.createHash('sha256').update(s).digest(),DigestAlgorithm:{},Charset:{},formatDate:()=>'2026-12-22'},
  ContentService:{MimeType:{},createTextOutput:t=>({t,setMimeType(){return this}})}};
 vm.createContext(g);vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../backend/Code.gs'),'utf8'),g);props.pinSalt='s';props.pinHash=g.hash_('s123456');st.post=b=>g.doPost({postData:{contents:b}}).t;st.g=g;st.cache=cache;st.sheet=n=>book.getSheetByName(n);return st};
