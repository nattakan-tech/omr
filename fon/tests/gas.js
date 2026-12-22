// The real fon/backend/Code.gs on the in-memory spreadsheet of the parent app's tests.
const gas=require('../../tests/gas'),path=require('path');
module.exports=()=>{const be=gas(path.join(__dirname,'../backend/Code.gs')),S=Object.getPrototypeOf(be.g.SpreadsheetApp.getActiveSpreadsheet().insertSheet('x'));be.sheets.pop();
  S.getColumnWidth=function(c){return (this.w||{})[c]||100};S.setColumnWidth=function(c,w){(this.w=this.w||{})[c]=w};S.setRowHeight=function(r,h){(this.rh=this.rh||{})[r]=h};return be};
