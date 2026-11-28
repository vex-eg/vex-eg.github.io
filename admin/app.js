(function(){
'use strict';
var SB='https://jgrvjvuqtzoxandkcznx.supabase.co', KEY='sb_publishable_85fW_UpaLa6QFu5SvVJlAw_yMPEorj2', LS='vex_admin_sess';
var $=function(s){return document.querySelector(s)}, $$=function(s){return [].slice.call(document.querySelectorAll(s))};
var sess=null, settings={}, orders=[], items={}, signups=[], products=[], editing=null, imgs=[];
function toast(m){var t=$('#toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.add('hidden')},2200)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function save(){localStorage.setItem(LS,JSON.stringify(sess))}
function expired(){return !sess||Date.now()/1000>sess.expires_at-60}
async function refresh(){
  var r=await fetch(SB+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({refresh_token:sess.refresh_token})});
  if(!r.ok){sess=null;localStorage.removeItem(LS);throw new Error('auth')}
  sess=await r.json();save();
}
async function api(path,opt){
  opt=opt||{};
  if(expired())await refresh();
  var h=Object.assign({apikey:KEY,Authorization:'Bearer '+sess.access_token},opt.headers||{});
  if(opt.json!==undefined){h['content-type']='application/json';opt.body=JSON.stringify(opt.json)}
  var r=await fetch(SB+path,{method:opt.method||'GET',headers:h,body:opt.body});
  if(r.status===401){await refresh();return api(path,opt)}
  if(!r.ok){var t='';try{t=(await r.json()).message||''}catch(e){}throw new Error(t||('HTTP '+r.status))}
  var tx=await r.text();return tx?JSON.parse(tx):null;
}
function show(v){$('#loginView').classList.toggle('hidden',v!=='login');$('#appView').classList.toggle('hidden',v!=='app')}
async function login(e){
  e.preventDefault();var b=$('#loginForm button');b.disabled=true;$('#loginErr').textContent='';
  try{
    var r=await fetch(SB+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:KEY,'content-type':'application/json'},body:JSON.stringify({email:$('#em').value.trim(),password:$('#pw').value})});
    if(!r.ok)throw new Error('bad');
    sess=await r.json();save();$('#pw').value='';start();
  }catch(x){$('#loginErr').textContent='الإيميل أو الباسورد غلط'}
  b.disabled=false;
}
function cairo(d){return new Date(d).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',dateStyle:'full',timeStyle:'short'})}
function utcStr(s){return s?new Date(s.replace(' ','T')+'Z'):null}
function when(s){var d=utcStr(s);return d?d.toLocaleString('ar-EG',{timeZone:'Africa/Cairo',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):''}
async function loadSettings(){
  var rows=await api('/rest/v1/settings?select=key,value');settings={};rows.forEach(function(r){settings[r.key]=r.value});
  var mode=settings.site_mode||'coming_soon';
  $$('#modeBtns button').forEach(function(b){b.classList.toggle('on',b.dataset.mode===mode)});
  $('#modeNote').textContent=mode==='store'?'المتجر مفتوح للزوار.':'الموقع العام على صفحة "قريباً".';
  var la=settings.launch_at||'2026-12-09T00:00:00+02:00';
  $('#launchHuman').textContent=cairo(la);
  var ms=new Date(la)-Date.now();
  $('#launchLeft').textContent=ms>0?('فاضل '+Math.floor(ms/864e5)+' يوم و '+Math.floor(ms%864e5/36e5)+' ساعة'):'الميعاد عدّى';
  var loc=new Date(new Date(la).toLocaleString('en-US',{timeZone:'Africa/Cairo'}));
  var p=function(n){return String(n).padStart(2,'0')};
  $('#launchIn').value=loc.getFullYear()+'-'+p(loc.getMonth()+1)+'-'+p(loc.getDate())+'T'+p(loc.getHours())+':'+p(loc.getMinutes());
}
async function setSetting(k,v){await api('/rest/v1/settings?on_conflict=key',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},json:{key:k,value:v,updated_at:new Date().toISOString().slice(0,19).replace('T',' ')}})}
function cairoOffset(local){
  // find Cairo UTC offset for that wall-clock time
  var guess=new Date(local+':00Z');
  for(var off=2;off<=3;off++){var t=new Date(guess.getTime()-off*36e5);
    var back=new Date(t.toLocaleString('en-US',{timeZone:'Africa/Cairo'}));
    var want=new Date(local+':00');
    if(back.getTime()===want.getTime())return '+0'+off+':00'}
  return '+02:00';
}
async function loadOrders(){
  orders=await api('/rest/v1/orders?select=*&order=id.desc&limit=300');
  var its=orders.length?await api('/rest/v1/order_items?select=*&order_id=in.('+orders.map(function(o){return o.id}).join(',')+')'):[];
  items={};its.forEach(function(i){(items[i.order_id]=items[i.order_id]||[]).push(i)});
  renderOrders();
}
var ST={new:'جديد',confirmed:'متأكد',shipped:'اتشحن',delivered:'اتسلم',cancelled:'ملغي'};
function renderOrders(){
  var f=$('#orderFilter').value;
  var list=orders.filter(function(o){var done=o.status==='delivered'||o.status==='cancelled';return f==='open'?!done:f==='done'?done:true});
  $('#newPill').textContent=orders.filter(function(o){return o.status==='new'}).length;
  if(!list.length){$('#orders').innerHTML='<div class="card muted">مفيش أوردرات لسه.</div>';return}
  $('#orders').innerHTML=list.map(function(o){
    var its=(items[o.id]||[]).map(function(i){return esc(i.name)+' — مقاس <b>'+esc(i.size)+'</b> × '+i.qty}).join('<br>');
    var done=o.status==='delivered';
    return '<div class="card"><div><b>'+esc(o.code)+'</b><span class="badge '+esc(o.status)+'">'+(ST[o.status]||esc(o.status))+'</span><div class="muted">'+when(o.created_at)+'</div></div>'
    +'<div class="item"><b>'+esc(o.customer_name)+'</b><br><a dir="ltr" href="tel:'+esc(o.phone)+'">'+esc(o.phone)+'</a> · <a href="https://wa.me/'+esc(String(o.phone).replace(/[^0-9]/g,''))+'">واتساب</a><br>'+esc(o.governorate_ar||o.governorate)+' — '+esc(o.address)+(o.notes?'<br><span class="muted">ملاحظة: '+esc(o.notes)+'</span>':'')+'</div>'
    +'<div class="item">'+its+'<div style="margin-top:6px"><b>'+o.total_egp+' جنيه</b> <span class="muted">('+esc(o.payment)+')</span></div></div>'
    +'<div class="row"><button class="btn sm" data-done="'+o.id+'"'+(done?' disabled':'')+'>'+(done?'تم ✓':'علّم إنه خلص')+'</button>'
    +'<select data-st="'+o.id+'">'+Object.keys(ST).map(function(k){return '<option value="'+k+'"'+(k===o.status?' selected':'')+'>'+ST[k]+'</option>'}).join('')+'</select></div></div>';
  }).join('');
}
async function setStatus(id,st){
  await api('/rest/v1/orders?id=eq.'+id,{method:'PATCH',headers:{Prefer:'return=minimal'},json:{status:st,updated_at:new Date().toISOString().slice(0,19).replace('T',' ')}});
  orders.forEach(function(o){if(o.id==id)o.status=st});renderOrders();toast('اتحدّث');loadStats();
}
async function loadSignups(){
  signups=await api('/rest/v1/signups?select=id,phone,created_at&order=id.desc&limit=5000');
  $('#signCount').textContent=signups.length;
  $('#signups').innerHTML=signups.length?signups.map(function(s){return '<div class="item inline"><div dir="ltr" style="text-align:right">'+esc(s.phone)+'</div><span class="muted">'+when(s.created_at)+'</span></div>'}).join(''):'<div class="muted">لسه مفيش مسجلين.</div>';
}
async function copy(text,msg){
  try{await navigator.clipboard.writeText(text);toast(msg)}
  catch(e){var t=document.createElement('textarea');t.value=text;document.body.appendChild(t);t.select();try{document.execCommand('copy');toast(msg)}catch(x){toast('النسخ مش شغال')}t.remove()}
}
async function loadProducts(){
  products=await api('/rest/v1/products?select=*&order=sort.asc,id.asc');
  $('#products').innerHTML=products.length?products.map(function(p){
    var im=[];try{im=JSON.parse(p.images)}catch(e){}
    return '<div class="item inline" data-edit="'+p.id+'" style="cursor:pointer"><img class="pimg" src="'+esc(im[0]||'')+'" alt=""><div><b>'+esc(p.name)+'</b><div class="muted">'+p.price_egp+' جنيه'+(p.active?'':' · مخفي')+'</div></div><span class="muted">تعديل ›</span></div>';
  }).join(''):'<div class="muted">مفيش منتجات.</div>';
  loadStats();
}
function loadStats(){
  var n=orders.filter(function(o){return o.status==='new'}).length;
  $('#stats').innerHTML='<div class="stat"><b>'+signups.length+'</b><span class="muted">مسجلين</span></div><div class="stat"><b>'+orders.length+'</b><span class="muted">أوردرات</span></div><div class="stat"><b>'+n+'</b><span class="muted">أوردرات جديدة</span></div><div class="stat"><b>'+products.length+'</b><span class="muted">منتجات</span></div>';
}
function drawImgs(){
  $('#p_imgs').innerHTML=imgs.map(function(u,i){return '<div><img src="'+esc(u)+'" alt=""><button type="button" data-rm="'+i+'">×</button></div>'}).join('')||'<span class="muted">مفيش صور</span>';
}
function openEdit(id){
  editing=id?products.filter(function(p){return p.id==id})[0]:null;
  $('#sheetTitle').textContent=editing?'تعديل منتج':'منتج جديد';
  $('#p_name').value=editing?editing.name:'';$('#p_sub').value=editing?(editing.subtitle||''):'';
  $('#p_price').value=editing?editing.price_egp:'';
  var sz=['S','M','L','XL'];try{if(editing)sz=JSON.parse(editing.sizes)}catch(e){}
  $('#p_sizes').value=sz.join(',');
  $('#p_desc').value=editing?(editing.description||''):'';$('#p_det').value=editing?(editing.details||''):'';
  imgs=[];try{if(editing)imgs=JSON.parse(editing.images)}catch(e){}
  $('#p_active').checked=editing?!!editing.active:true;
  $('#pDelete').classList.toggle('hidden',!editing);$('#pErr').textContent='';$('#upMsg').textContent='';$('#p_file').value='';
  drawImgs();$('#sheet').classList.remove('hidden');$('#sheet').scrollTop=0;document.body.style.overflow='hidden';
}
function closeEdit(){$('#sheet').classList.add('hidden');document.body.style.overflow=''}
function shrink(file){
  return new Promise(function(res,rej){
    var img=new Image(),u=URL.createObjectURL(file);
    img.onload=function(){var m=1600,s=Math.min(1,m/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?res(b):rej(new Error('img'))},'image/jpeg',.88)};
    img.onerror=function(){rej(new Error('الصورة مش مقروءة'))};img.src=u;
  });
}
async function upload(files){
  for(var i=0;i<files.length;i++){
    $('#upMsg').textContent='برفع صورة '+(i+1)+' من '+files.length+'...';
    try{
      var blob=await shrink(files[i]);
      var name=Date.now().toString(36)+Math.random().toString(36).slice(2,7)+'.jpg';
      if(expired())await refresh();
      var r=await fetch(SB+'/storage/v1/object/product-images/'+name,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+sess.access_token,'content-type':'image/jpeg'},body:blob});
      if(!r.ok)throw new Error('upload '+r.status);
      imgs.push(SB+'/storage/v1/object/public/product-images/'+name);drawImgs();
    }catch(e){$('#upMsg').textContent='فشل الرفع: '+e.message;return}
  }
  $('#upMsg').textContent='اترفعت. اضغط حفظ.';
}
function slugify(s){var x=s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');return x||('item-'+Date.now().toString(36))}
async function saveProduct(e){
  e.preventDefault();$('#pErr').textContent='';var b=$('#pSave');b.disabled=true;
  try{
    var sizes=$('#p_sizes').value.split(',').map(function(s){return s.trim().toUpperCase()}).filter(Boolean);
    if(!sizes.length)throw new Error('لازم مقاس واحد على الأقل');
    var price=parseInt($('#p_price').value,10);if(!(price>0))throw new Error('السعر غلط');
    var body={name:$('#p_name').value.trim(),subtitle:$('#p_sub').value.trim(),price_egp:price,sizes:JSON.stringify(sizes),description:$('#p_desc').value.trim(),details:$('#p_det').value.trim(),images:JSON.stringify(imgs),active:$('#p_active').checked?1:0};
    if(editing){await api('/rest/v1/products?id=eq.'+editing.id,{method:'PATCH',headers:{Prefer:'return=minimal'},json:body})}
    else{
      body.slug=slugify(body.name);
      if(products.some(function(p){return p.slug===body.slug}))body.slug+='-'+Date.now().toString(36).slice(-4);
      body.sort=products.length?Math.max.apply(null,products.map(function(p){return p.sort||0}))+1:0;
      await api('/rest/v1/products',{method:'POST',headers:{Prefer:'return=minimal'},json:body});
    }
    closeEdit();await loadProducts();toast('اتحفظ');
  }catch(x){$('#pErr').textContent=x.message}
  b.disabled=false;
}
async function start(){
  show('app');
  try{await Promise.all([loadSettings(),loadOrders(),loadSignups(),loadProducts()]);loadStats()}
  catch(e){if(!sess){show('login')}else toast('مشكلة في التحميل: '+e.message)}
}
document.addEventListener('click',async function(e){
  var t=e.target.closest('button,[data-edit]');if(!t)return;
  try{
  if(t.dataset.tab){$$('#tabs button').forEach(function(b){b.setAttribute('aria-selected',b===t)});$$('[data-pane]').forEach(function(p){p.classList.toggle('hidden',p.dataset.pane!==t.dataset.tab)});window.scrollTo(0,0);if(t.dataset.tab==='orders')loadOrders();if(t.dataset.tab==='signups')loadSignups()}
  else if(t.dataset.mode){
    if(t.dataset.mode==='store'&&!confirm('تفتح المتجر للزوار دلوقتي؟'))return;
    await setSetting('site_mode',t.dataset.mode);await loadSettings();toast('اتحدّث')}
  else if(t.id==='launchSave'){var v=$('#launchIn').value;if(!v)return;await setSetting('launch_at',v+':00'+cairoOffset(v));await loadSettings();toast('اتحفظ')}
  else if(t.dataset.done){await setStatus(t.dataset.done,'delivered')}
  else if(t.id==='ordersRefresh'){await loadOrders();toast('اتحدّث')}
  else if(t.id==='copyNums'){copy(signups.map(function(s){return s.phone}).join('\n'),'اتنسخ '+signups.length+' رقم')}
  else if(t.id==='copyCsv'){copy('phone,created_at_utc\n'+signups.map(function(s){return s.phone+','+s.created_at}).join('\n'),'اتنسخ CSV')}
  else if(t.id==='addProduct'){openEdit(null)}
  else if(t.dataset.edit){openEdit(t.dataset.edit)}
  else if(t.dataset.rm!==undefined){imgs.splice(+t.dataset.rm,1);drawImgs()}
  else if(t.id==='pCancel'){closeEdit()}
  else if(t.id==='pDelete'){if(confirm('تحذف المنتج نهائياً؟')){await api('/rest/v1/products?id=eq.'+editing.id,{method:'DELETE',headers:{Prefer:'return=minimal'}});closeEdit();await loadProducts();toast('اتحذف')}}
  else if(t.id==='logout'){try{await fetch(SB+'/auth/v1/logout',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+sess.access_token}})}catch(x){}sess=null;localStorage.removeItem(LS);show('login')}
  }catch(x){toast('فشل: '+x.message)}
});
document.addEventListener('change',async function(e){
  var t=e.target;
  try{
  if(t.dataset&&t.dataset.st){await setStatus(t.dataset.st,t.value)}
  else if(t.id==='orderFilter')renderOrders();
  else if(t.id==='p_file'&&t.files.length){await upload([].slice.call(t.files));t.value=''}
  }catch(x){toast('فشل: '+x.message)}
});
$('#loginForm').addEventListener('submit',login);
$('#pform').addEventListener('submit',saveProduct);
try{sess=JSON.parse(localStorage.getItem(LS)||'null')}catch(e){sess=null}
if(sess&&sess.refresh_token)start();else show('login');
})();
