(function(){
'use strict';
var C=window.C=window.C||{};
var $=C.$=function(id){return document.getElementById(id)};
C.el=function(t,c){var e=document.createElement(t);if(c)e.className=c;return e};
/* ===== Easy settings ===== */
C.cfg={START:{y:2026,m:10},END:{y:2027,m:11},DAY:3,TAPS:3,GAP:650,DOMAIN:'calendar.app',
  MEMBERS:['galaxy','orbit','nebula'],IDLE:120000,SHAKE:35};
C.cur='cal';
var MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
var WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

/* ===== Firebase ===== */
try{
  firebase.initializeApp({
    apiKey:"AIzaSyDxFXHoMrvULeh-VT1KtiOJwCb8x98r2GQ",
    authDomain:"calendar-app-c61c3.firebaseapp.com",
    projectId:"calendar-app-c61c3",
    storageBucket:"calendar-app-c61c3.firebasestorage.app",
    messagingSenderId:"662996683826",
    appId:"1:662996683826:web:34f872fb2c01cc52f8c02b"
  });
  C.auth=firebase.auth();C.db=firebase.firestore();
  C.auth.setPersistence(firebase.auth.Auth.Persistence.NONE).catch(function(){});
}catch(e){console.error(e)}

/* ===== Helpers ===== */
var tt;
C.toast=function(t){var e=$('toast');e.textContent=t;e.classList.add('show');clearTimeout(tt);tt=setTimeout(function(){e.classList.remove('show')},2600)};
C.show=function(n){['cal','pin','chat'].forEach(function(i){$(i).classList.toggle('on',i===n)});C.cur=n};
C.vib=function(p){try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};

/* ===== Calendar icon (home screen + tab) ===== */
function icon(s){
  var c=document.createElement('canvas');c.width=c.height=s;var g=c.getContext('2d'),r=s*.22;
  g.beginPath();g.moveTo(r,0);g.arcTo(s,0,s,s,r);g.arcTo(s,s,0,s,r);g.arcTo(0,s,0,0,r);g.arcTo(0,0,s,0,r);g.closePath();
  g.fillStyle='#fff';g.fill();g.save();g.clip();g.fillStyle='#ff3b30';g.fillRect(0,0,s,s*.27);g.restore();
  g.fillStyle='#fff';[.28,.72].forEach(function(x){g.beginPath();g.arc(s*x,s*.135,s*.032,0,7);g.fill()});
  g.fillStyle='#202124';g.textAlign='center';g.font='500 '+(s*.5)+'px Roboto,Arial,sans-serif';g.fillText('31',s/2,s*.8);
  return c.toDataURL('image/png');
}
try{var ic=icon(192);$('favicon').type='image/png';$('favicon').href=ic;$('touchIcon').href=ic}catch(e){}

/* ===== Fake events so the calendar looks lived-in ===== */
var NM=['Study group','Lab record','Library','Gym','Assignment due','Club meeting','Call home','Laundry'];
var TM=['9:00 AM','11:30 AM','2:00 PM','4:30 PM','6:00 PM','8:30 PM'];
function hash(n){n=Math.imul(n^61,0x45d9f3b);n^=n>>>16;n=Math.imul(n,0x45d9f3b);n^=n>>>16;return n>>>0}
function evs(y,m,d){var h=hash(y*10000+m*100+d+7);if(h%100>=26)return[];
  var a=[{t:NM[h%8],w:TM[(h>>>3)%6]}];
  if((h>>>9)%4===0){var t2=NM[(h>>>5)%8];if(t2!==a[0].t)a.push({t:t2,w:TM[(h>>>7)%6]})}
  return a}

/* ===== Month list ===== */
var box,secs=[],sel={y:0,m:0,d:0},hh=100,tick=0;
function build(){
  box=$('months');var f=document.createDocumentFragment(),y=C.cfg.START.y,m=C.cfg.START.m,E=C.cfg.END;
  while(y<E.y||(y===E.y&&m<=E.m)){
    var s=C.el('section','month');s.dataset.y=y;s.dataset.m=m;
    var h=C.el('h3');h.textContent=MON[m];var sm=C.el('small');sm.textContent=y;h.appendChild(sm);s.appendChild(h);
    var g=C.el('div','grid'),lead=new Date(y,m,1).getDay(),dim=new Date(y,m+1,0).getDate();
    for(var i=0;i<lead;i++)g.appendChild(C.el('div','day blank'));
    for(var d=1;d<=dim;d++){var b=C.el('button','day');b.type='button';b.dataset.y=y;b.dataset.m=m;b.dataset.d=d;
      var n=C.el('b');n.textContent=d;b.appendChild(n);if(evs(y,m,d).length)b.appendChild(C.el('i','dot'));g.appendChild(b)}
    s.appendChild(g);f.appendChild(s);secs.push(s);
    if(++m>11){m=0;y++}
  }
  box.appendChild(f);
}
function cell(y,m,d){return box.querySelector('.day[data-y="'+y+'"][data-m="'+m+'"][data-d="'+d+'"]')}
function markToday(){
  var o=box.querySelector('.day.today');if(o)o.classList.remove('today');
  var t=new Date(),c=cell(t.getFullYear(),t.getMonth(),t.getDate());if(c)c.classList.add('today');
}
function agenda(){
  var d=new Date(sel.y,sel.m,sel.d),e=evs(sel.y,sel.m,sel.d);
  $('agenda').innerHTML='<h4>'+WD[d.getDay()]+', '+d.getDate()+' '+MON[d.getMonth()]+'</h4>'+
    (e.length?e.map(function(x){return'<div class="ev"><i></i>'+x.t+'<span>'+x.w+'</span></div>'}).join(''):'<div class="ev none">No events</div>');
}
function select(b){
  var o=box.querySelector('.day.sel');if(o)o.classList.remove('sel');
  b.classList.add('sel');sel={y:+b.dataset.y,m:+b.dataset.m,d:+b.dataset.d};agenda();
}
function idxOf(y,m){var i=(y-C.cfg.START.y)*12+(m-C.cfg.START.m);return Math.max(0,Math.min(secs.length-1,i))}
function goTo(y,m,smooth){var s=secs[idxOf(y,m)];box.scrollTo({top:s.offsetTop-hh,behavior:smooth?'smooth':'auto'})}
function setHdr(s){$('hM').textContent=MON[+s.dataset.m];$('hY').textContent=s.dataset.y}
function onScroll(){
  if(tick)return;
  tick=requestAnimationFrame(function(){tick=0;var st=box.scrollTop+hh+50,cur=secs[0];
    for(var i=0;i<secs.length;i++){if(secs[i].offsetTop<=st)cur=secs[i]}setHdr(cur)});
}
function goToday(smooth){
  var t=new Date(),i=idxOf(t.getFullYear(),t.getMonth()),s=secs[i];
  var c=cell(t.getFullYear(),t.getMonth(),t.getDate())||s.querySelector('.day[data-d="1"]');
  select(c);goTo(+s.dataset.y,+s.dataset.m,smooth);setHdr(s);
}

/* ===== Secret: tap the 3rd of any month three times ===== */
var last=null,lastT=0,taps=0;
function onTap(e){
  var b=e.target.closest('.day');if(!b||b.classList.contains('blank'))return;
  select(b);
  if(+b.dataset.d===C.cfg.DAY){
    var n=Date.now();taps=(last===b&&n-lastT<C.cfg.GAP)?taps+1:1;last=b;lastT=n;
    if(taps>=C.cfg.TAPS){taps=0;last=null;if(C.openLock)C.openLock()}
  }else{taps=0;last=null}
}

function measure(){hh=$('calHead').offsetHeight;document.documentElement.style.setProperty('--hh',hh+'px')}
build();measure();markToday();
$('months').addEventListener('click',onTap);
$('months').addEventListener('scroll',onScroll,{passive:true});
$('todayBtn').addEventListener('click',function(){goToday(true)});
window.addEventListener('resize',measure);
document.addEventListener('visibilitychange',function(){if(!document.hidden)markToday()});
goToday(false);
C.calOk=true;
})();
