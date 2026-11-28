"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {derive,sofa}=require("../dist/calculations.js");
const normal={E02:"95",E03:"21",E05:"0",E06:"153",E07:"18",E08:"73",E09:"0",E14:"15",E15:"83",E16:"1400"};
const visit=t=>({D01:t,D02:"1",D03:"1",D04:"1",D05:"1"});
function caseData(){
  return {S11:"1",S13:"1",S02:"2027-01-01T08:00",D:[visit("2027-01-03T10:00")]};
}
test("T0 uses earliest complete, in-window assessment regardless of entry order",()=>{
 const v=caseData();v.D.push(visit("2027-01-03T08:00"),visit("2027-01-03T07:59"),{...visit("2027-01-03T06:00"),D03:"UNK"});
 derive(v,"NC-A");assert.equal(v.D07,"2027-01-03T08:00");assert.equal(v.D10,"2027-01-04T08:00");assert.equal(v.D08,"48");
});
test("SOFA boundaries, missing data, ambiguous doses and late creatinine",()=>{
 assert.equal(sofa(normal).total,"0");
 assert.equal(sofa({...normal,E02:"60",E03:"80",E05:"3",E06:"19",E07:"205",E09:"1",E10:"0.11",E14:"5",E16:"199"}).total,"24");
 assert.equal(sofa({...normal,E14:"UNK"}).total,"");
 assert.equal(sofa({...normal,E09:"1",E10:"0",E11:"0",E12:"5",E13:"0"}).total,"2");
 assert.equal(sofa({...normal,E01:"2027-01-01T08:00",E15at:"2027-01-01T09:00",E16:""}).total,"");
});
test("creatinine in original units, pre-existing AKI, and missing AKI follow-up",()=>{
 const v={...caseData(),H02:"1",H01:"1",H01unit:"mgdl",H04:"0",H05:"0",H16:"0"};
 derive(v,"NC-A");assert.equal(v.H06,"1");assert.equal(v.H11,undefined);
 v.H08=[{at:"2027-01-04T08:30",value:"1",unit:"mgdl"},{at:"2027-01-05T08:00",value:"115",unit:"umol"}];
 derive(v,"NC-A");assert.equal(v.H11,"1");assert.equal(v.H09,"1");
 v.H04="1";derive(v,"NC-A");assert.equal(v.H06,"0");assert.equal(v.H11,undefined);
});
test("baseline and first post-landmark dose-day are never counted as observed negative when missing",()=>{
 const v={};derive(v,"NC-A");assert.equal(v.M02,undefined);assert.equal(v.K16,undefined);
 const c=caseData();c.Mdays=Array.from({length:14},()=>({v:"0",t:"0",l:"0",other:"0"}));
 c.Mdays[3].v="1";delete c.Mdays[4].v;derive(c,"NC-A");assert.equal(c.M02,undefined);
 c.Mdays[4].v="0";derive(c,"NC-A");assert.equal(c.M02,"0");assert.equal(c.M01,"1");
});
test("death at day 28 and unresolved status outside AKI risk set",()=>{
 const v={...caseData(),K11:"3"};derive(v,"NC-A");assert.equal(v.K16,"5");
 v.K11="1";v.H04="1";v.J12="0";v.J13="0";derive(v,"NC-A");assert.equal(v.K16,undefined);
});
