const $=id=>document.getElementById(id),esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let images=[],cats=[],limit=60,editing;
const say=t=>$('msg').textContent=t;
const run=fn=>async(...a)=>{try{await fn(...a)}catch(e){say('Error: '+e.message)}};
const one={Prefer:'return=representation'};
async function change(table,filter,method,body){ // fails loudly if security rules block the row
  const r=await api(`/rest/v1/${table}?${filter}`,{method,body,headers:one});if(!r?.length)throw new Error('Nothing changed (permission or missing row)');return r;
}
const load=run(async()=>{
  cats=await api('/rest/v1/categories?select=*&order=position,name');
  let part;images=[];
  do{part=await api(`/rest/v1/images?select=*&order=created_at.desc,id&limit=1000&offset=${images.length}`);images=images.concat(part)}while(part.length===1000);
  const opts=cats.map(c=>`<option value="${esc(c.slug)}">${esc(c.icon+' '+c.name)}</option>`).join('');
  for(const [id,first] of [['upCat',''],['eCat',''],['fCat','<option value="">All categories</option>']]){const v=$(id).value;$(id).innerHTML=first+opts;if(v)$(id).value=v}
  $('cats').innerHTML=cats.map(c=>`<div class="row"><span>${esc(c.icon+' '+c.name)} (${images.filter(i=>i.category===c.slug).length})</span><button data-rename="${c.slug}">Rename</button><button data-drop="${c.slug}">Delete</button></div>`).join('');
  show();
});
function show(){
  $('total').textContent=images.length;$('live').textContent=images.filter(i=>i.published).length;
  const q=$('q').value.toLowerCase(),c=$('fCat').value,p=$('fPub').value;
  const list=images.filter(i=>i.title.toLowerCase().includes(q)&&(!c||i.category===c)&&(!p||String(i.published)===p));
  $('gallery').innerHTML=list.slice(0,limit).map(i=>`<div class="card"><img loading="lazy" src="${esc(i.thumb_url)}" alt="${esc(i.title)}" data-view="${i.id}"><b>${esc(i.title)}</b><div>${esc(cats.find(k=>k.slug===i.category)?.name||i.category)} · ${i.width}×${i.height}</div><div>${i.created_at.slice(0,10)} · ${i.published?'🟢 Published':'⚪ Hidden'}</div><small>ID ${i.id}<br><a href="${esc(i.url)}" target="_blank" rel="noopener" style="color:#93c5fd">Image URL</a></small><div class="row"><button data-pub="${i.id}">${i.published?'Unpublish':'Publish'}</button><button data-edit="${i.id}">Edit</button><button data-del="${i.id}">Delete</button></div></div>`).join('')||'<p>No images found.</p>';
  $('more').hidden=list.length<=limit;
}
const put=(path,blob)=>api('/storage/v1/object/fixtile/'+path,{method:'POST',body:blob,headers:{'cache-control':'max-age=31536000'}});
const remove=paths=>api('/storage/v1/object/fixtile',{method:'DELETE',body:{prefixes:paths}});
async function upload(file){
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
  if(!ext)throw new Error('only JPG, PNG and WebP are supported');
  if(file.size>10485760)throw new Error('larger than 10 MB');
  const bmp=await createImageBitmap(file),k=Math.min(1,400/Math.max(bmp.width,bmp.height)),cv=document.createElement('canvas');
  cv.width=Math.round(bmp.width*k)||1;cv.height=Math.round(bmp.height*k)||1;cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);
  const thumb=await new Promise(ok=>cv.toBlob(ok,'image/webp',.85));
  const id=crypto.randomUUID(),path=`full/${id}.${ext}`,thumb_path=`thumb/${id}.${thumb.type==='image/webp'?'webp':'png'}`,pub=p=>`${CFG.url}/storage/v1/object/public/fixtile/${p}`;
  await put(path,file); // original file, not recompressed
  try{
    await put(thumb_path,thumb);
    await change('images','select=id','POST',{id,title:file.name.replace(/\.\w+$/,'').slice(0,80)||'Untitled',category:$('upCat').value,published:$('upPub').checked,path,thumb_path,url:pub(path),thumb_url:pub(thumb_path),width:bmp.width,height:bmp.height});
  }catch(e){await remove([path,thumb_path]).catch(()=>{});throw e}
}
let chosen=[];
$('files').onchange=()=>{
  chosen=[...$('files').files];$('up').disabled=!chosen.length;
  $('preview').innerHTML=chosen.slice(0,40).map(f=>`<div class="card"><img src="${URL.createObjectURL(f)}" alt=""><small>${esc(f.name)}</small></div>`).join('');
};
$('up').onclick=async()=>{
  $('up').disabled=true;const failed=[];let n=0;
  for(const f of chosen){say(`Uploading ${++n} of ${chosen.length}: ${f.name}`);try{await upload(f)}catch(e){failed.push(`${f.name} (${e.message})`)}}
  $('files').value='';$('preview').innerHTML='';chosen=[];await load();
  say(`Uploaded ${n-failed.length} of ${n}.`+(failed.length?' Failed: '+failed.join(', '):''));
};
document.addEventListener('click',run(async e=>{
  const d=e.target.dataset,img=images.find(i=>i.id===(d.pub||d.edit||d.del||d.view));
  if(d.view){$('big').src=img.url;$('view').showModal()}
  if(d.pub){await change('images','id=eq.'+img.id,'PATCH',{published:!img.published});await load();say(img.published?'Unpublished':'Published')}
  if(d.edit){editing=img.id;$('eTitle').value=img.title;$('eCat').value=img.category;$('ePub').checked=img.published;$('edit').returnValue='';$('edit').showModal()}
  if(d.del&&confirm(`Delete “${img.title}” permanently?`)){
    await change('images','id=eq.'+img.id,'DELETE');await remove([img.path,img.thumb_path]);await load();say('Deleted');
  }
  if(d.rename){const name=prompt('New name',cats.find(c=>c.slug===d.rename).name);if(name?.trim()){await change('categories','slug=eq.'+d.rename,'PATCH',{name:name.trim()});await load()}}
  if(d.drop){
    if(images.some(i=>i.category===d.drop))throw new Error('Move or delete its images first');
    if(confirm('Delete this category? Built-in categories stay in the game with artwork.')){await change('categories','slug=eq.'+d.drop,'DELETE');await load()}
  }
}));
$('edit').onclose=run(async()=>{
  if($('edit').returnValue!=='save')return;
  await change('images','id=eq.'+editing,'PATCH',{title:$('eTitle').value.trim()||'Untitled',category:$('eCat').value,published:$('ePub').checked});await load();say('Saved');
});
$('addCat').onsubmit=run(async e=>{
  e.preventDefault();const name=$('cName').value.trim(),slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'cat-'+Date.now();
  await change('categories','select=slug','POST',{slug,name,icon:$('cIcon').value||'🖼️'});$('addCat').reset();await load();say('Category added');
});
for(const id of ['q','fCat','fPub'])$(id).oninput=()=>{limit=60;show()};
$('more').onclick=()=>{limit+=60;show()};
$('out').onclick=async()=>{await logout();location.replace('login.html')};
if(configError()||!session())location.replace('login.html');else load();

