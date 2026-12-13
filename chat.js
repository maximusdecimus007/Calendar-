(function(){
'use strict';
var C=window.C,$=C.$,el=C.el,auth=C.auth,db=C.db;
var FV=window.firebase&&firebase.firestore&&firebase.firestore.FieldValue;
var noop=function(){},ts=function(){return FV.serverTimestamp()};
var me=C.me={uid:'',name:''};
var list=$('list'),docs=[],pres={},seen={},first=true,unsub=null,unsubP=null,iv=0,idleT=0;
var RE=['❤️','👍','👎','😂','‼️','❓'];
C.pick={on:false};C.lpAt=0;C.chat={};

function ms(t){return t&&t.toMillis?t.toMillis():0}
function map(d){
  var x=d.data({serverTimestamps:'estimate'});
  return{id:d.id,type:x.type||'text',text:String(x.text||''),uid:x.uid,user:x.user,t:x.createdAt?x.createdAt.toMillis():Date.now(),
    thumb:x.thumb||'',w:x.w||4,h:x.h||3,mode:x.mode||'keep',views:x.views||{},re:x.reactions||{},hid:x.hiddenFor||[],del:!!x.deleted};
}
C.chat.get=function(id){for(var i=0;i<docs.length;i++)if(docs[i].id===id)return docs[i]};
function vis(){return docs.filter(function(m){return m.hid.indexOf(me.uid)<0})}
function stampText(t){
  var d=new Date(t),n=new Date(),y=new Date(n);y.setDate(n.getDate()-1);
  var tm=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
  if(d.toDateString()===n.toDateString())return'Today '+tm;
  if(d.toDateString()===y.toDateString())return'Yesterday '+tm;
  return d.toLocaleDateString([],{month:'short',day:'numeric'})+', '+tm;
}
function jumbo(t){
  try{var s=t.replace(/\s/g,''),n=(s.match(/\p{Extended_Pictographic}/gu)||[]).length;
    return n>0&&n<=3&&s.replace(/\p{Extended_Pictographic}|‍|️|[\u{1F3FB}-\u{1F3FF}]/gu,'')===''}catch(e){return false}
}
function reactEl(m){
  var g={};Object.keys(m.re).forEach(function(u){var e=m.re[u];(g[e]=g[e]||[]).push(u)});
  var w=el('div','reacts');
  Object.keys(g).forEach(function(e){var s=el('span','rx'+(g[e].indexOf(me.uid)>=0?' mine':''));s.textContent=e+(g[e].length>1?' '+g[e].length:'');w.appendChild(s)});
  return w;
}

/* ===== Draw messages ===== */
function render(){
  var near=list.scrollHeight-list.scrollTop-list.clientHeight<170,v=vis(),lastMine=v.length&&v[v.length-1].uid===me.uid;
  list.innerHTML='';
  if(!v.length){var em=el('div','empty');em.innerHTML='<div class="big">💬</div>No messages yet.<br>Say hi!';list.appendChild(em)}
  var G=120000,GAP=1200000;
  v.forEach(function(m,i){
    var p=v[i-1],n=v[i+1],mine=m.uid===me.uid,gap=!p||m.t-p.t>GAP;
    if(gap){var s=el('div','stamp');s.textContent=stampText(m.t);list.appendChild(s)}
    if(m.del){var dr=el('div','row del');var tb=el('div','tomb');tb.textContent=(mine?'You':m.user)+' deleted a message';dr.appendChild(tb);list.appendChild(dr);seen[m.id]=1;return}
    var starts=gap||p.uid!==m.uid||m.t-p.t>G||p.del,ends=!n||n.uid!==m.uid||n.t-m.t>G||n.del;
    var cnt=Object.keys(m.re).length;
    var row=el('div','row '+(mine?'me':'them')+(starts?' start':'')+(cnt?' hasr':''));row.dataset.id=m.id;
    if(!mine&&starts){var sn=el('div','sender');sn.textContent=m.user||'friend';row.appendChild(sn)}
    var line=el('div','line'),bw=el('div','bwrap'),b;
    if(m.type==='image')b=C.media.bubble(m,mine);
    else{b=el('div','bubble'+(ends?' tail':'')+(jumbo(m.text)?' jumbo':''));b.textContent=m.text}
    if(!first&&!seen[m.id])b.classList.add('pop');
    seen[m.id]=1;bw.appendChild(b);if(cnt)bw.appendChild(reactEl(m));line.appendChild(bw);
    var tm=el('span','rtime');tm.textContent=new Date(m.t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});line.appendChild(tm);
    row.appendChild(line);list.appendChild(row);
  });
  var tail=el('div');tail.id='tail';list.appendChild(tail);status(true);
  if(first||near||lastMine)list.scrollTop=list.scrollHeight;
}
function status(skip){
  var tail=$('tail');if(!tail)return;
  var near=list.scrollHeight-list.scrollTop-list.clientHeight<170;tail.innerHTML='';
  var v=vis(),last=v[v.length-1];
  if(last&&last.uid===me.uid&&!last.del){
    var rd=C.cfg.MEMBERS.filter(function(n){return n!==me.name&&pres[n]&&pres[n].lr>=last.t});
    var s=el('div','status');s.textContent=rd.length?'Seen by '+rd.join(', '):'Delivered';tail.appendChild(s);
  }
  var ty=C.cfg.MEMBERS.filter(function(n){return n!==me.name&&pres[n]&&pres[n].ty&&Date.now()-pres[n].ta<7000});
  if(ty.length){
    var r=el('div','row them start'),sn=el('div','sender');sn.textContent=ty.join(', ')+(ty.length>1?' are typing':' is typing');r.appendChild(sn);
    var l=el('div','line'),bw=el('div','bwrap'),tb=el('div','bubble tail typing');tb.innerHTML='<i></i><i></i><i></i>';
    bw.appendChild(tb);l.appendChild(bw);r.appendChild(l);tail.appendChild(r);
  }
  if(!skip&&near)list.scrollTop=list.scrollHeight;
}

/* ===== Start / stop ===== */
C.chat.start=function(){
  var u=auth.currentUser;if(!u){C.openLock();return}
  me.uid=u.uid;me.name=(u.email||'').split('@')[0];
  C.show('chat');stop();first=true;seen={};
  $('members').textContent=C.cfg.MEMBERS.join(', ');
  unsub=db.collection('messages').orderBy('createdAt','desc').limit(200).onSnapshot(function(s){
    docs=s.docs.map(map).reverse();render();first=false;markRead();
  },function(e){C.toast(e&&e.code==='permission-denied'?'No access to messages':'Could not load messages')});
  unsubP=db.collection('presence').onSnapshot(function(s){
    pres={};s.forEach(function(d){var x=d.data();pres[d.id]={ty:!!x.typing,ta:ms(x.typingAt),lr:ms(x.lastRead)}});status(false);
  },noop);
  iv=setInterval(function(){status(false)},3000);bump();
};
function stop(){
  if(unsub){unsub();unsub=null}if(unsubP){unsubP();unsubP=null}
  clearInterval(iv);clearTimeout(rt);docs=[];pres={};list.innerHTML='';
  if(C.media)C.media.reset();
}

/* ===== Hide + lock ===== */
function closeAll(){$('ctx').classList.remove('on');$('ctx').innerHTML='';$('menu').classList.remove('open')}
C.lock=function(){
  var had=!!(auth&&auth.currentUser);
  closeAll();stop();clearTimeout(idleT);clearTimeout(tTimer);
  $('msg').value='';$('composer').classList.remove('has-text');$('msg').blur();
  var p=(had&&tOn)?setTyping(false):null;tOn=false;
  if(C.lockReset)C.lockReset();
  C.show('cal');
  if(had)Promise.race([p||Promise.resolve(),new Promise(function(r){setTimeout(r,700)})]).then(function(){auth.signOut().catch(noop)});
};
C.chat.lock=C.lock;
$('hdrBtn').addEventListener('click',C.lock);
$('backBtn').addEventListener('click',C.lock);
$('signOut').addEventListener('click',C.lock);
$('moreBtn').addEventListener('click',function(e){e.stopPropagation();$('menu').classList.toggle('open')});
document.addEventListener('click',function(e){if(!e.target.closest('#menu'))$('menu').classList.remove('open')});
document.addEventListener('visibilitychange',function(){
  if(document.hidden){if(!C.pick.on&&C.cur!=='cal')C.lock()}
  else setTimeout(function(){C.pick.on=false},1500);
});
window.addEventListener('pagehide',function(){if(!C.pick.on&&C.cur!=='cal')C.lock()});
function bump(){clearTimeout(idleT);idleT=setTimeout(function(){if(C.cur!=='cal')C.lock()},C.cfg.IDLE)}
['pointerdown','keydown'].forEach(function(t){document.addEventListener(t,function(){if(C.cur!=='cal')bump()},true)});
/* shake the phone to hide */
var sk={t:0,n:0,x:0,y:0,z:0};
window.addEventListener('devicemotion',function(e){
  if(C.cur==='cal')return;var a=e.accelerationIncludingGravity;if(!a)return;
  var d=Math.abs(a.x-sk.x)+Math.abs(a.y-sk.y)+Math.abs(a.z-sk.z);sk.x=a.x;sk.y=a.y;sk.z=a.z;
  if(d>C.cfg.SHAKE){var n=Date.now();sk.n=(n-sk.t<700)?sk.n+1:1;sk.t=n;if(sk.n>=2){sk.n=0;C.lock()}}
});

/* ===== Seen + typing ===== */
var lastRW=0,rt=0,tOn=false,tTimer=0,tW=0;
function markRead(){
  clearTimeout(rt);
  rt=setTimeout(function(){
    if(C.cur!=='chat'||document.hidden||!me.name)return;lastRW=Date.now();
    db.collection('presence').doc(me.name).set({lastRead:ts()},{merge:true}).catch(noop);
  },Math.max(0,1500-(Date.now()-lastRW)));
}
function setTyping(v){
  tOn=v;tW=Date.now();
  return db.collection('presence').doc(me.name).set({typing:v,typingAt:ts()},{merge:true}).catch(noop);
}
$('msg').addEventListener('input',function(){
  var has=this.value.trim().length>0;$('composer').classList.toggle('has-text',has);
  clearTimeout(tTimer);
  if(has){if(!tOn||Date.now()-tW>4000)setTyping(true);tTimer=setTimeout(function(){setTyping(false)},3500)}
  else if(tOn)setTyping(false);
});
$('msg').addEventListener('focus',function(){setTimeout(function(){list.scrollTop=list.scrollHeight},320)});
window.addEventListener('resize',function(){if(C.cur==='chat'&&document.activeElement===$('msg'))list.scrollTop=list.scrollHeight});

/* ===== Send ===== */
$('composer').addEventListener('submit',function(e){
  e.preventDefault();
  var inp=$('msg'),t=inp.value.trim();if(!t||!auth.currentUser)return;
  inp.value='';$('composer').classList.remove('has-text');clearTimeout(tTimer);if(tOn)setTyping(false);inp.focus();
  db.collection('messages').add({type:'text',text:t,uid:me.uid,user:me.name,createdAt:ts()}).catch(function(){C.toast('Message not sent')});
});

/* ===== Swipe sideways to reveal times ===== */
var sx=0,sy=0,lk=0;
list.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY;lk=0},{passive:true});
list.addEventListener('touchmove',function(e){
  var t=e.touches[0],dx=t.clientX-sx,dy=t.clientY-sy;
  if(!lk){if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.4)lk=1;else if(Math.abs(dy)>10)lk=2}
  if(lk!==1)return;list.classList.add('drag');list.style.setProperty('--dx',Math.max(-72,Math.min(0,dx))+'px');
},{passive:true});
function endDrag(){if(lk===1){list.classList.remove('drag');list.style.setProperty('--dx','0px')}lk=0}
list.addEventListener('touchend',endDrag);list.addEventListener('touchcancel',endDrag);

/* ===== Long press: reactions + delete ===== */
var lp={t:0,x:0,y:0,el:null};
function lpClear(){clearTimeout(lp.t);lp.t=0}
list.addEventListener('contextmenu',function(e){e.preventDefault()});
list.addEventListener('pointerdown',function(e){
  var b=e.target.closest('.bubble,.img-b');if(!b||b.classList.contains('typing'))return;
  lp.x=e.clientX;lp.y=e.clientY;lp.el=b;lpClear();
  lp.t=setTimeout(function(){lp.t=0;C.lpAt=Date.now();C.vib(15);openCtx(b)},430);
});
list.addEventListener('pointermove',function(e){if(lp.t&&(Math.abs(e.clientX-lp.x)>8||Math.abs(e.clientY-lp.y)>8))lpClear()});
['pointerup','pointercancel','pointerleave'].forEach(function(t){list.addEventListener(t,lpClear)});

function copyText(t){
  try{navigator.clipboard.writeText(t).then(function(){C.toast('Copied')},fb)}catch(e){fb()}
  function fb(){var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy');C.toast('Copied')}catch(e){}a.remove()}
}
function react(m,e){var u={};u['reactions.'+me.uid]=(m.re[me.uid]===e)?FV.delete():e;db.collection('messages').doc(m.id).update(u).catch(noop)}
function delMe(m){db.collection('messages').doc(m.id).update({hiddenFor:FV.arrayUnion(me.uid)}).catch(noop)}
function delAll(m){
  db.collection('messages').doc(m.id).update({deleted:true,text:'',thumb:FV.delete(),reactions:FV.delete()}).catch(function(){C.toast('Could not delete')});
  if(m.type==='image')db.collection('media').doc(m.id).delete().catch(noop);
}
function openCtx(b){
  var row=b.closest('.row'),m=row&&C.chat.get(row.dataset.id);if(!m||m.del)return;
  var mine=m.uid===me.uid,ov=$('ctx'),r=b.getBoundingClientRect(),vw=window.innerWidth,vh=window.innerHeight;
  ov.innerHTML='';var bg=el('div','ctx-bg');bg.addEventListener('click',closeAll);ov.appendChild(bg);
  var wrap=el('div','ctx-wrap '+(mine?'me':'them'));wrap.appendChild(b.cloneNode(true));ov.appendChild(wrap);
  var bar=el('div','glass react-bar');
  RE.forEach(function(e){var x=el('button',m.re[me.uid]===e?'on':'');x.type='button';x.textContent=e;
    x.addEventListener('click',function(){react(m,e);closeAll()});bar.appendChild(x)});
  ov.appendChild(bar);
  var menu=el('div','glass act-menu');
  function item(t,cls,fn){var x=el('button',cls||'');x.type='button';x.textContent=t;x.addEventListener('click',function(){closeAll();fn()});menu.appendChild(x)}
  if(m.type!=='image')item('Copy','',function(){copyText(m.text)});
  item('Delete for me','',function(){delMe(m)});
  if(mine)item('Delete for everyone','red',function(){delAll(m)});
  ov.appendChild(menu);ov.classList.add('on');
  var bh=bar.offsetHeight,mh=menu.offsetHeight,H=bh+10+r.height+10+mh,top=r.top-bh-10;
  if(top+H>vh-12)top=vh-12-H;if(top<56)top=56;
  var bl=mine?r.right-bar.offsetWidth:r.left;bl=Math.max(8,Math.min(vw-8-bar.offsetWidth,bl));
  bar.style.top=top+'px';bar.style.left=bl+'px';
  wrap.style.cssText='top:'+(top+bh+10)+'px;left:'+r.left+'px;width:'+r.width+'px';
  var ml=mine?r.right-menu.offsetWidth:r.left;ml=Math.max(8,Math.min(vw-8-menu.offsetWidth,ml));
  menu.style.top=(top+bh+10+r.height+10)+'px';menu.style.left=ml+'px';
}
C.chatOk=true;
})();
