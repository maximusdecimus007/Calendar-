(function(){
'use strict';
var C=window.C,$=C.$,el=C.el,db=C.db;
var FV=window.firebase&&firebase.firestore&&firebase.firestore.FieldValue;
var noop=function(){},cache={},inflight={},pend=null,mode='keep',io=null,cur=null,sending=false;
C.media={};

C.media.reset=function(){
  cache={};inflight={};pend=null;cur=null;
  $('vImg').removeAttribute('src');$('shImg').removeAttribute('src');
  $('viewer').classList.remove('on');$('sheet').classList.remove('on');
};
function allowed(m){return m.mode==='once'?1:m.mode==='twice'?2:999}
function done(m){
  if(m.mode==='keep')return false;var a=allowed(m);
  return C.cfg.MEMBERS.filter(function(n){return n!==m.user}).every(function(n){return(m.views[n]||0)>=a});
}
function loadFull(id,keep){
  if(cache[id])return Promise.resolve(cache[id]);
  if(inflight[id])return inflight[id];
  return inflight[id]=db.collection('media').doc(id).get().then(function(d){
    delete inflight[id];if(!d.exists)throw new Error('gone');
    var u=d.data().data;if(keep)cache[id]=u;return u;
  },function(e){delete inflight[id];throw e});
}
if('IntersectionObserver' in window){
  io=new IntersectionObserver(function(es){es.forEach(function(e){
    if(!e.isIntersecting)return;io.unobserve(e.target);
    loadFull(e.target.dataset.id,true).then(function(u){
      var i=e.target.querySelector('img');if(i&&e.target.isConnected){i.src=u;i.className=''}
    }).catch(noop);
  })},{root:$('list'),rootMargin:'250px'});
}

/* ===== Photo bubble in the chat ===== */
C.media.bubble=function(m,mine){
  var b=el('div','img-b');b.dataset.id=m.id;b.style.aspectRatio=m.w+'/'+m.h;
  var im=el('img');im.alt='';im.src=m.thumb||'';b.appendChild(im);
  if(m.mode==='keep'){
    im.className='blur';
    if(cache[m.id]){im.src=cache[m.id];im.className=''}else if(io)io.observe(b);
    return b;
  }
  im.className='blur strong';
  var a=allowed(m),used=m.views[C.me.name]||0,chip=el('div','chip glass'),label=m.mode==='once'?'View once':'View twice';
  if(done(m)||(!mine&&used>=a)){chip.textContent='Opened';b.classList.add('off')}
  else if(mine){chip.textContent='Sent · '+label.toLowerCase();b.classList.add('off')}
  else chip.textContent=label+(used?' · 1 left':'');
  b.appendChild(chip);return b;
};

/* ===== Full screen viewer ===== */
function view(url,info,m){
  $('vImg').src=url;$('vInfo').textContent=info;$('vInfo').style.display=info?'':'none';
  cur=m||null;$('viewer').classList.add('on');
}
function closeView(){
  $('viewer').classList.remove('on');$('vImg').removeAttribute('src');
  var m=cur;cur=null;if(!m||m.mode==='keep')return;
  var f=C.chat.get(m.id)||m,v=Object.assign({},f.views);
  v[C.me.name]=Math.max(v[C.me.name]||0,(m.views[C.me.name]||0)+1);
  var a=allowed(m);
  if(C.cfg.MEMBERS.filter(function(n){return n!==m.user}).every(function(n){return(v[n]||0)>=a}))
    db.collection('media').doc(m.id).delete().catch(noop);
}
C.media.open=function(m){
  var mine=m.uid===C.me.uid,a=allowed(m),used=m.views[C.me.name]||0;
  if(m.mode==='keep'){loadFull(m.id,true).then(function(u){view(u,'')}).catch(function(){C.toast('Photo not available')});return}
  if(mine){C.toast('Only the others can open this');return}
  if(used>=a||done(m))return;
  var u={};u['views.'+C.me.name]=FV.increment(1);
  db.collection('messages').doc(m.id).update(u).then(function(){return loadFull(m.id,false)}).then(function(url){
    view(url,a-used-1>0?'You can view this once more':'Disappears when you close it',m);
  }).catch(function(){C.toast('Photo not available')});
};
$('list').addEventListener('click',function(e){
  var b=e.target.closest('.img-b');if(!b||Date.now()-C.lpAt<600)return;
  var m=C.chat.get(b.dataset.id);if(m&&!m.del)C.media.open(m);
});
$('viewer').addEventListener('click',closeView);

/* ===== Pick, shrink, send ===== */
function load(f){return new Promise(function(res,rej){var u=URL.createObjectURL(f),im=new Image();im.onload=function(){URL.revokeObjectURL(u);res(im)};im.onerror=rej;im.src=u})}
function shrink(im,max,q){
  var s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.max(1,Math.round(im.naturalWidth*s)),h=Math.max(1,Math.round(im.naturalHeight*s));
  var c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(im,0,0,w,h);
  return{url:c.toDataURL('image/jpeg',q),w:w,h:h};
}
function prepare(f){
  C.toast('Preparing photo…');
  load(f).then(function(im){
    var a,q=.72,mx=1280;
    do{a=shrink(im,mx,q);mx*=.82;q=Math.max(.5,q-.04)}while(a.url.length>650000&&mx>300);
    var t=shrink(im,32,.5);pend={full:a.url,thumb:t.url,w:a.w,h:a.h};
    setMode('keep');$('shImg').src=a.url;$('sheet').classList.add('on');$('toast').classList.remove('show');
  }).catch(function(){C.toast('Could not read that photo')});
}
function setMode(m){mode=m;[].forEach.call($('seg').children,function(b){b.classList.toggle('on',b.dataset.m===m)})}
$('seg').addEventListener('click',function(e){var b=e.target.closest('button');if(b)setMode(b.dataset.m)});
function closeSheet(){$('sheet').classList.remove('on');$('shImg').removeAttribute('src');pend=null}
$('shCancel').addEventListener('click',closeSheet);
$('shSend').addEventListener('click',function(){
  if(!pend||sending||!C.auth.currentUser)return;sending=true;$('shSend').textContent='Sending…';
  var id=db.collection('messages').doc().id,batch=db.batch(),me=C.me,p=pend;
  batch.set(db.collection('media').doc(id),{data:p.full,uid:me.uid});
  batch.set(db.collection('messages').doc(id),{type:'image',text:'',uid:me.uid,user:me.name,createdAt:FV.serverTimestamp(),thumb:p.thumb,w:p.w,h:p.h,mode:mode});
  batch.commit().then(function(){closeSheet()}).catch(function(){C.toast('Photo not sent')}).then(function(){sending=false;$('shSend').textContent='Send'});
});
$('attachBtn').addEventListener('click',function(){C.pick.on=true;$('file').value='';$('file').click()});
$('file').addEventListener('change',function(){var f=this.files&&this.files[0];if(f)prepare(f);else C.pick.on=false});
$('file').addEventListener('cancel',function(){C.pick.on=false});
C.mediaOk=true;
})();
