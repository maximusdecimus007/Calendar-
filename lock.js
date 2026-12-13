(function(){
'use strict';
var C=window.C,$=C.$,el=C.el;
var pin='',busy=false,mem={},uname=ls('cu')||'';
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){if(v===undefined)return mem[k];mem[k]=v}}
var dots=$('dots'),keys=$('keys'),del;
for(var i=0;i<6;i++)dots.appendChild(el('i'));

function bind(b,fn){
  b.addEventListener('pointerdown',function(e){e.preventDefault();b.classList.add('down');fn()});
  ['pointerup','pointercancel','pointerleave'].forEach(function(t){b.addEventListener(t,function(){b.classList.remove('down')})});
}
var SUB={2:'ABC',3:'DEF',4:'GHI',5:'JKL',6:'MNO',7:'PQRS',8:'TUV',9:'WXYZ'};
function mk(d){var b=el('button','key glass');b.type='button';b.innerHTML='<b>'+d+'</b><small>'+(SUB[d]||'')+'</small>';bind(b,function(){press(String(d))});keys.appendChild(b)}
for(var d=1;d<=9;d++)mk(d);
keys.appendChild(el('span','key ghost'));
mk(0);
del=el('button','key txt');del.type='button';del.id='pinDel';del.textContent='Cancel';
bind(del,function(){if(busy)return;if(pin.length){pin=pin.slice(0,-1);paint()}else C.show('cal')});
keys.appendChild(del);

function paint(){
  for(var i=0;i<6;i++)dots.children[i].classList.toggle('on',i<pin.length);
  del.textContent=pin.length?'Delete':'Cancel';
}
function msg(t){$('pinMsg').textContent=t||' '}
function press(d){
  if(busy||pin.length>=6)return;
  pin+=d;C.vib(8);paint();
  if(pin.length===6)submit();
}
function fail(t){
  dots.classList.add('shake');C.vib([30,40,30]);
  setTimeout(function(){dots.classList.remove('shake');pin='';busy=false;paint();msg(t)},480);
}
function submit(){
  busy=true;msg('');
  C.auth.signInWithEmailAndPassword(uname+'@'+C.cfg.DOMAIN,pin).then(function(){
    ls('cu',uname);pin='';busy=false;paint();C.chat.start();
  }).catch(function(e){
    var c=e&&e.code||'';
    fail(c==='auth/network-request-failed'?'No connection':c==='auth/too-many-requests'?'Too many tries. Wait a bit.':c==='auth/operation-not-allowed'?'Sign-in is switched off':'Try again');
  });
}
function step(n){
  $('stepUser').classList.toggle('on',n==='user');
  $('stepPin').classList.toggle('on',n==='pin');
  if(n==='user'){$('uname').value=uname;setTimeout(function(){$('uname').focus()},350)}
}
$('stepUser').addEventListener('submit',function(e){
  e.preventDefault();
  var u=$('uname').value.trim().toLowerCase().replace(/[^a-z0-9._-]/g,'');
  if(!u){C.vib(30);return}
  uname=u;$('uname').blur();pin='';paint();msg('');step('pin');
});
$('uCancel').addEventListener('click',function(){$('uname').blur();C.show('cal')});
$('switchUser').addEventListener('click',function(){pin='';paint();step('user')});

C.openLock=function(){
  if(!C.auth){C.toast('Check your connection');return}
  pin='';busy=false;paint();msg('');step(uname?'pin':'user');C.show('pin');
};
C.lockReset=function(){pin='';busy=false;paint();msg('');$('uname').blur()};
C.lockOk=true;
})();
