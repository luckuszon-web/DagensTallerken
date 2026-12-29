// Skønner protein og energi pr. person i aftensmaden: node scripts/protein.mjs [fil med resultatet].
// Kilde: DTU Fødevareinstituttet, Frida (frida.fooddata.dk). Tallene er et skøn og må ikke vises som næringstal på siden.
// Regler: laveste mængde ved intervaller, "evt." tæller ikke som protein, tilbehør uden mængde lægges til energien.
import fs from "node:fs";import matter from "gray-matter";import {genkend} from "./varer.mjs";import {etTal} from "../src/assets/js/tal.js";
const N=JSON.parse(fs.readFileSync("scripts/protein/dtu.json")).varer,V=JSON.parse(fs.readFileSync("scripts/protein/dtu.json")).valg;
Object.assign(V,{broccoli:17,pommes:1847,porrer:824,champignon:961,salat:1394,agurk:388,loeg:716,mango:1859,ananas:423,aeg:1662,ris:1252,nudler:305,tortillas:1704,naanbroed:1704,kokosmaelk:662,floede:1174,"revet-ost":1768,mozzarella:1768,roedloeg:716,foraarsloeg:716,gnocchi:801,tahin:370,nachos:132,butterdej:132,mornaysauce:662});
// Ord i teksten, der peger på en bestemt DTU-fødevare
const ORD=[[/glasnudl/i,409],[/risnudl/i,1252],[/fiskefilet.*paner|stegte fiskefilet/i,548],[/edamam/i,1806],[/quinoa/i,1724],[/kikærtemel/i,1803],[/skyr/i,1693],[/røget laks/i,1552],[/søde? kart|batat/i,714],[/bønnespir/i,970],[/fuldkornspasta/i,377],[/madlavningsfl/i,468],[/creme ?fraiche 9/i,300],[/tun i olie/i,1088],[/baked beans|bagte bønner/i,1808],[/tigerrej/i,1549],[/rugbrød/i,1670]];
// Vægt i gram pr. stk, dl og spsk
const STK={kyllingebryst:130,"hel-kylling":1300,kyllingelaar:200,svinemoerbrad:450,koteletter:140,medister:75,aeg:56,bacon:10,"toerret-skinke":12,cheddar:20,mozzarella:125,loeg:100,roedloeg:80,foraarsloeg:15,guleroedder:75,kartofler:90,squash:250,peberfrugt:150,aubergine:250,tomater:80,avocado:140,blomkaal:600,broccoli:300,spidskaal:600,hvidkaal:1000,porrer:150,agurk:300,champignon:15,rodfrugter:100,burgerboller:65,pitabroed:70,tortillas:60,naanbroed:90,broed:60,"flaaede-tomater":80,and:180,"hvid-fisk":100,oliven:4,salat:100,mango:200,ananas:40,nudler:60,aebler:100,oksekoed:125,bladselleri:40,spinat:30};
const DAASE={kikaerter:240,boenner:240,"groenne-boenner":220,tun:120,tomatpure:140,"flaaede-tomater":400,kokosmaelk:400,majs:285,passata:400,ananas:140,floede:250,"creme-fraiche":250,mornaysauce:500,bacon:125,rejer:150,mozzarella:125,"toerret-skinke":80,aerter:400,groentsager:450,nudler:200,medister:300,kyllingelaar:1000,oliven:150,asparges:200,broccoli:400,blomkaal:400,spinat:250,butterdej:270,gnocchi:500,pommes:600,feta:200,pasta:250,skinke:125,nachos:180,champignon:200,tortillas:360};
const DL={mel:55,ris:80,bulgur:80,pasta:75,"revet-ost":40,cheddar:40,mozzarella:40,parmesan:45,havregryn:35,noedder:60,hytteost:100,rasp:60,aerter:65,kikaerter:70,sukker:85,feta:60,majs:65,linser:85,boenner:70,groentsager:50,avocado:70,maizena:55},SP={mel:8,parmesan:6,"revet-ost":6,cheddar:6,olie:12,smoer:14,sesam:9,rasp:9,havregryn:5,hytteost:15,floedeost:15,peanutbutter:16,tahin:15,sukker:12,honning:20,pesto:15,maizena:8,mayonnaise:14,noedder:9,feta:12};
const SPISELIG={kyllingelaar:.65,"hel-kylling":.6,and:.75,koteletter:.85,flaeskesteg:.85,lam:.9,aeg:1,avocado:.75,rejer:1};
const KOED=new Set(Object.keys(V).slice(0,38).concat("oksekoed")),SIDE=new Set(["ris","pasta","bulgur","kartofler","nudler","broed","naanbroed","pommes","tortillas","pitabroed","burgerboller","butterdej","nachos"]);
const SMAA=/^(salt|vand|.*pulver|oregano|friske-urter|persille|karry|paprika|spidskommen|ingefaer|hvidloeg|bouillon|soya|citron|lime|andre-krydderier|eddike|timian|rosmarin|kanel|laurbaer|gurkemeje|kuloer|stoedt-koriander|sennep|syltet|asiatiske-saucer|chili|chilisauce|karrypasta|mangochutney|salsa|vin|frugt|gele|ketchup)$/;
const S="(\\d+ \\d\\/\\d|\\d\\/\\d|\\d+(?:[.,]\\d+)?(?: ?[½¼¾])?|[½¼¾])",lav=t=>{const m=String(t).match(new RegExp(S));return m?etTal(m[1])??Number(m[1].replace(",",".")):null};
function gram(i,id){const t=`${i.navn} ${i.note??""}`,e=(i.enhed??"").toLowerCase().replace(".",""),n=i.maengde?lav(i.maengde):lav((i.navn.match(/^(?:evt\.? )?([\d½¼¾][\d\/.,]*)/i)??[])[1]??"");
 if(/^(g|gram|gr)$/.test(e))return /pr\.? ?(person|mand|pers)/i.test(t)?["pr",n]:n;if(e==="kg")return n*1000;
 const hver=t.match(/(?:à|á|a)\s*(?:ca\.?\s*)?(\d+)(?:-\d+)?\s*(?:g\b|gr)/i),ialt=t.match(/(\d[\d.]*(?:,\d+)?)(?:\s*-\s*[\d.,]+)?\s*(kg|g\b|gr\b|gram)/i);
 if(hver&&n)return n*Number(hver[1]);const stk=t.match(/(\d+)(?:-\d+)? ?g pr\.? ?stk/i);if(stk&&n)return n*Number(stk[1]);if(ialt&&!/skær|pr\.? burger/.test(t)&&(n==null||KOED.has(id)||/ca|svarende/.test(t))){const x=Number(ialt[1].replace(",","."))*(ialt[2]==="kg"?1000:1);return x>=1000&&/pr/.test(t)?null:x}
 if(n==null)return null;if(/cocktail/i.test(t)&&!e&&!/^pakke/i.test(i.navn))return n*12;if(/inderfilet/i.test(t)&&/^(stk)?$/.test(e))return n*50;if(/^(stk|stykker|)$/.test(e)&&/^(stykker )?kylling\b/.test(i.navn)&&n>=4)return n*130;
 if(e==="dl")return n*(DL[id]??100);if(e==="ml")return n;if(/^(l|liter)$/.test(e))return n*1000;if(/spsk|sosk/.test(e))return n*(SP[id]??15);if(/tsk/.test(e))return n*(SP[id]??15)/3;
 if(/dåse|pose|pakke|karton|glas|rulle|bakke/.test(e)||/^(\w+ )?(dåse|dåser|pose|poser|pakke|pakker|karton|kartoner|glas|rulle|bakke)\b/.test(i.navn))return DAASE[id]?n*DAASE[id]:null;
 if(/håndfuld/.test(e+t.slice(0,10)))return n*30;if(/fed|drys|knivsp|knidsp|dråbe/.test(e))return n*3;if(/bundt|potte|blad|stilk|stængl/.test(e))return n*40;
 if(/skive/.test(e+" "+i.navn.slice(0,8))&&/revet-ost|mozzarella|broed/.test(id))return n*25;
 return STK[id]?n*STK[id]:null}
const ud=[];
for(const f of fs.readdirSync("src/opskrifter").filter(f=>f.endsWith(".md"))){const {data:d}=matter.read("src/opskrifter/"+f);if(d.type!=="opskrift"||!d.kategorier.includes("aftensmad"))continue;
 const r={s:f.slice(0,-3),t:d.title,em:d.emner??[],P:0,K:0,linjer:[],usikker:[],side:false};ud.push(r);r.foto=d.foto??d.billede;
 if(!d.ingredienser){r.usikker.push("ingen ingrediensliste");continue}
 if(!/^person/i.test(d.portionsenhed??"")||!(d.portioner>=1)){r.usikker.push("antal personer ukendt");continue}
 r.n=d.portioner;
 for(const g of d.ingredienser)for(const i of g.punkter){const tekst=`${i.maengde??""} ${i.enhed??""} ${i.navn} ${i.note??""}`.trim(),id=/^kylling$/i.test(i.navn)&&!i.enhed?"hel-kylling":genkend(i.navn);
  if(!id){if(/portion|kød|fyld|bolle/i.test(i.navn))r.usikker.push("ukendt: "+tekst);continue}if(SMAA.test(id))continue;
  const nr=ORD.find(([x])=>x.test(i.navn))?.[1]??V[id],nv=N[nr];if(!nr)continue;if(!nv||nv.p==null){r.mangler=(r.mangler??[]).concat(id);continue}
  let w=gram(i,id);if(Array.isArray(w))w=w[1]*r.n;else if(/pr\.? person/i.test(i.navn)&&w)w*=r.n;const evt=/^\W*evt\b|kan udelades|til servering/i.test(i.navn)||/kan (udelades|undværes)/i.test(i.note??"")||/til servering/i.test(g.titel??"");
  if(w==null||Number.isNaN(w)){if(SIDE.has(id))r.side=true;else if(KOED.has(id)&&!evt)r.usikker.push("uden mængde: "+tekst);continue}
  if(/tørre[td]e?/.test(tekst)===false&&nr===681)w*=.4;if(/kogte?\b|afkølede/.test(tekst)&&/ris|pasta|bulgur/.test(id))w*=.4;
  w*=/kamben|ribben|spareribs/i.test(tekst)?.6:SPISELIG[id]??1;if(/frisk(lavet)? (pasta|fett|tagl)|tortellini/i.test(tekst))w*=.75;if(!evt)r.P+=w*nv.p/100;r.K+=w*(nv.kcal??0)/100;r.linjer.push(`${tekst} = ${Math.round(w)} g, ${Math.round(w*nv.p/100)} g protein${evt?" (ikke talt)":""}`)}
 if(r.side)r.K+=r.n*260;r.p=r.P/r.n;r.k=r.K/r.n;r.e=r.k?r.p*4/r.k:0}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(ud,null,1));
const ok=ud.filter(r=>!r.usikker.length);console.log("retter",ud.length,"beregnet",ok.length,"usikre",ud.length-ok.length);
for(const g of [25,30,35,40])console.log(g,ok.filter(r=>r.p>=g&&r.e>=.2).length,"| kun gram",ok.filter(r=>r.p>=g).length);
const j=ok.filter(r=>r.p>=30&&r.e>=.2).sort((a,b)=>b.p-a.p);console.log(j.map(r=>`${r.s} ${Math.round(r.p)}g ${Math.round(r.k)}kcal ${Math.round(r.e*100)}%${r.side?" +side":""}`).join("\n"));
const m={};ud.forEach(r=>(r.mangler??[]).forEach(x=>m[x]=(m[x]??0)+1));console.log("mangler tal",JSON.stringify(m));
const u={};ud.forEach(r=>{if(r.usikker.length){const k=r.usikker[0].split(":")[0];u[k]=(u[k]??0)+1}});console.log(JSON.stringify(u));
