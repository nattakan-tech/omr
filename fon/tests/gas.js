// The real fon/backend/Code.gs on the in-memory spreadsheet of the parent app's tests.
const gas=require('../../tests/gas'),path=require('path');
module.exports=()=>gas(path.join(__dirname,'../backend/Code.gs'));
