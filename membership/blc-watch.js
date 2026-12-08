/* Bright Light TV library. Uses the existing CMS and its authorization policies. */
(() => {
  'use strict';
  const admin = document.getElementById('watch-manager');
  const grid = document.querySelector('.sermon-grid');
  if (!admin && !grid) return;
  const $ = id => document.getElementById(id);
  const titles = ['Carry or Be Carried','Where Is Your Eternal Place?','Keep Doing the Work','What Am I Fighting?','Itching Ears','The Sting of Death','I’m Thankful','Spiritual Fatigue','Christian Revival'];
  const original = new Map(titles.map((title,i)=>['card-02-'+String(i+1).padStart(2,'0'),{title,caption:'Pastor Archie F. Speights',video_category:'Weekly Bible Study'}]));
  const isSermon = key => original.has(key) || /^sermon-[a-f0-9-]{36}$/.test(key);
  const columns = 'slot_key,title,caption,image_path,image_alt,image_fit,image_position,video_url,video_category,video_date,published';
  const hosts = new Set(['youtube.com','www.youtube.com','m.youtube.com','youtu.be','www.youtu.be','facebook.com','www.facebook.com','m.facebook.com','fb.watch','vimeo.com','www.vimeo.com','player.vimeo.com']);
  function safeVideo(value) {
    if (typeof value !== 'string' || !value.trim()) return '';
    try { const u = new URL(value.trim()); if (u.protocol==='https:' && hosts.has(u.hostname) && !u.username && !u.password && !u.port) return u.href; } catch {}
    return '';
  }
  function node(tag,text,cls) {const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;}
  if (!window.supabase?.createClient || !window.BLC_SUPABASE_URL || !window.BLC_SUPABASE_ANON_KEY) {if(admin) $('watch-status').textContent='Database configuration unavailable.';return;}
  const db=window.supabase.createClient(window.BLC_SUPABASE_URL,window.BLC_SUPABASE_ANON_KEY);
  const imageUrl=path=>path ? db.storage.from('blc-site-images').getPublicUrl(path).data?.publicUrl : '';
  function action(row) {
    const url=safeVideo(row?.video_url);
    if(!url) return node('span','Video coming soon','pending');
    const a=node('a','Watch video ↗','watch-video-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
  }
  function newCard(row) {
    const article=node('article','','sermon-card');const media=node('div','','media-placeholder');const url=imageUrl(row.image_path);
    if(url) {const img=node('img');img.src=url;img.alt=row.image_alt||row.title||'Sermon thumbnail';img.loading='lazy';img.style.cssText='width:100%;height:100%;position:absolute;inset:0;';img.style.objectFit=row.image_fit==='contain'?'contain':'cover';img.style.objectPosition=['center','center top','center bottom','left center','right center'].includes(row.image_position)?row.image_position:'center';media.append(img);}
    else {media.append(node('div','✦  BRIGHT LIGHT TV','watch-thumb-default'));}
    const info=node('div');info.append(node('span',row.video_category||'Sermon','tiny-label'),node('h3',row.title||'Message from Bright Light Church'),node('p',row.caption||'Pastor Archie F. Speights'));
    if(row.video_date)info.append(node('p',row.video_date));info.append(action(row));article.append(media,info);return article;
  }
  async function publicPage() {
    // Clear developer-only notes even when the database is not yet migrated.
    grid.parentElement.querySelectorAll('.editor-note').forEach(el=>el.hidden=true);
    grid.querySelectorAll('.pending').forEach(el=>el.textContent='Video coming soon');
    const {data,error}=await db.from('blc_page_content').select(columns).eq('page_key','watch').eq('published',true).order('video_date',{ascending:false,nullsFirst:false}).order('updated_at',{ascending:false});
    if(error){console.warn('[Bright Light TV]',error.message);return;}
    const rows=(data||[]).filter(r=>isSermon(r.slot_key));const byKey=new Map(rows.map(r=>[r.slot_key,r]));
    [...grid.querySelectorAll('.sermon-card')].forEach((card,i)=>{
      const key=card.dataset.blcSlot||'card-02-'+String(i+1).padStart(2,'0');const row=byKey.get(key);const pending=card.querySelector('.pending');if(pending)pending.replaceWith(action(row));
      if(row?.video_category){const label=card.querySelector('.tiny-label');if(label)label.textContent=row.video_category;}
      if(row?.video_date){const info=card.lastElementChild;info.insertBefore(node('p',row.video_date),info.lastElementChild);}
    });
    const extra=document.createDocumentFragment();rows.filter(r=>!original.has(r.slot_key)).forEach(r=>extra.append(newCard(r)));grid.prepend(extra);
  }
  async function manager() {
    const status=message=>{$('watch-status').textContent=message;};const form=$('watch-form'),list=$('watch-list'),save=$('watch-save');let current=null,user=null,records=[];
    function must(result){if(result.error)throw result.error;return result.data;}
    function fill(key){current=key;const base=original.get(key)||{caption:'Pastor Archie F. Speights',video_category:'Sermon'};const row=records.find(r=>r.slot_key===key)||{};form.reset();
      $('watch-title').value=row.title||base.title||'';$('watch-speaker').value=row.caption||base.caption||'';$('watch-category').value=row.video_category||base.video_category||'';$('watch-date').value=row.video_date||'';$('watch-url').value=row.video_url||'';$('watch-published').checked=!!row.published;$('watch-alt').value=row.image_alt||'';
      $('watch-current-image').textContent=row.image_path?'A custom thumbnail is saved.':original.has(key)?'The original website thumbnail will be retained.':'No custom thumbnail yet.';$('watch-selection').textContent=key?'Edit message':'Add a new message';form.hidden=false;render();}
    function render(){list.replaceChildren();const keys=[...records.filter(r=>!original.has(r.slot_key)).map(r=>r.slot_key),...original.keys()];for(const key of keys){const r=records.find(x=>x.slot_key===key),base=original.get(key);const button=node('button',(r?.title||base?.title||'Untitled message')+' — '+(r?.published?'Published':r?'Unpublished':'Original'),'watch-list-button');button.type='button';button.setAttribute('aria-pressed',String(current===key));button.addEventListener('click',()=>fill(key));list.append(button);}}
    async function load(){records=(must(await db.from('blc_page_content').select(columns).eq('page_key','watch').order('updated_at',{ascending:false}))||[]).filter(r=>isSermon(r.slot_key));render();}
    const session=await db.auth.getUser();user=session.data?.user;if(!user){status('Sign in through the Visual Content Manager, then return here.');return;}
    const role=must(await db.from('blc_content_roles').select('role').eq('auth_user_id',user.id).maybeSingle());if(!['content_admin','content_editor'].includes(role?.role)){status('Your account does not have website editing permission.');return;}
    await load();$('watch-workspace').hidden=false;status('Signed in. Choose a message or add a new one.');$('watch-new').addEventListener('click',()=>fill(null));fill(null);
    form.addEventListener('submit',async event=>{event.preventDefault();const key=current||'sermon-'+crypto.randomUUID(),existing=records.find(r=>r.slot_key===key);const raw=$('watch-url').value.trim(),url=safeVideo(raw),published=$('watch-published').checked,title=$('watch-title').value.trim();
      if(raw&&!url){status('Enter a valid HTTPS YouTube, Facebook or Vimeo video link.');return;}if(published&&!url){status('Add a video link before publishing.');return;}if(!title){status('Enter a sermon title.');return;}
      save.disabled=true; $('watch-new').disabled=true;list.querySelectorAll('button').forEach(b=>b.disabled=true);
      try{let path=existing?.image_path||null;const file=$('watch-image').files[0];if(file){const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'}[file.type];if(!ext||file.size>5*1024*1024)throw Error('Choose a JPEG, PNG, WebP or GIF no larger than 5 MB.');path='watch/'+key+'/'+crypto.randomUUID()+'.'+ext;must(await db.storage.from('blc-site-images').upload(path,file,{contentType:file.type,upsert:false}));}
        const row={page_key:'watch',slot_key:key,title,caption:$('watch-speaker').value.trim(),video_category:$('watch-category').value.trim(),video_date:$('watch-date').value||null,video_url:url||null,image_path:path,image_alt:$('watch-alt').value.trim(),image_fit:existing?.image_fit||'cover',image_position:existing?.image_position||'center',published,updated_by:user.id,updated_at:new Date().toISOString()};
        must(await db.from('blc_page_content').upsert(row,{onConflict:'page_key,slot_key'}).select('slot_key').single());current=key;await load();fill(key);status(published?'Saved and published. Open Bright Light TV to verify.':'Saved as unpublished. New messages are hidden; original cards retain their default appearance without a video link.');
      }catch(error){status('Save failed: '+error.message);}finally{save.disabled=false;$('watch-new').disabled=false;list.querySelectorAll('button').forEach(b=>b.disabled=false);}
    });
  }
  if(admin)manager().catch(error=>{$('watch-status').textContent='Unable to load the library: '+error.message+'. Confirm the Watch database setup has been applied.';});else publicPage().catch(error=>console.warn('[Bright Light TV]',error));
})();
