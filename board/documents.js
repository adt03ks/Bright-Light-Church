import { config } from './board-config.js';
import { createMfaGate } from './board-mfa.js';

const $ = id => document.getElementById(id);
const gate = $('board-gate'), content = $('board-content');
const BUCKET = 'blc-board-documents', MAX = 20971520, PAGE = 30, HISTORY_PAGE = 40;
const ROLES = {super_admin:'Super Administrator',board_admin:'Pastor · Primary Board Administrator',board_secretary:'Board Secretary',board_chairman:'Board Chairman',board_member:'Board Director'};
const dedicated = document.body.dataset.governanceCenter === 'constitution_bylaws';
const FOUNDATIONS = [
  {code:'BLC-GOV-001',title:'Bright Light Church Constitution',symbol:'§',description:'Spiritual identity, mission, faith and foundational authority.'},
  {code:'BLC-GOV-002',title:'Bright Light Church Governing Bylaws',symbol:'⚖',description:'Leadership, elections, financial stewardship and governance procedures.'}
];
const SYMBOLS = {tax_exemption:'⚖',constitution_bylaws:'§',meeting_minutes:'▤',financial_oversight:'＄',church_policies:'◇',official_documents:'▣',compliance:'▦',strategic_planning:'◎'};
let db, mfa, uid = null, role = null, unlocked = false, epoch = 0;
let categories = [], permissions = new Map(), activeCategory = null, existing = null, page = 0, busy = false, listRun = 0;
const node = (tag, text, cls) => { const e = document.createElement(tag); if(text !== undefined && text !== null)e.textContent = text; if(cls)e.className=cls; return e; };
function button(text, action, cls='secondary'){const b=node('button',text,cls);b.type='button';b.addEventListener('click',action);return b;}
function say(id, text, error=false){const e=$(id);e.textContent=text;e.classList.toggle('error',error);}
function assertCurrent(run){if(!unlocked || run!==epoch)throw new Error('Authorization changed. Sign in again.');}
function requireData(result){if(result.error)throw result.error;return result.data;}
function lock(message, login=false, preserveMfa=false){
  epoch++; unlocked=false; role=null; permissions.clear(); categories=[]; activeCategory=null; existing=null;
  content.hidden=true;gate.hidden=false;$('gate-message').textContent=message;$('board-login').hidden=!login;
  $('category-cards').replaceChildren();$('document-list').replaceChildren();$('upload-form').reset();$('upload-panel').hidden=true;$('workspace').hidden=true;
  if(!preserveMfa)mfa?.clear();
}
async function loadSDK(){
  if(window.supabase?.createClient)return;
  await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=config.sdkUrl;s.onload=resolve;s.onerror=()=>reject(Error('Could not load the approved Supabase client.'));document.head.append(s);});
  if(!window.supabase?.createClient)throw Error('Supabase client unavailable.');
}
async function verify(){
  const run=epoch;
  const result=await db.auth.getUser();
  if(run!==epoch)return false;
  if(result.error||!result.data?.user||result.data.user.is_anonymous){uid=null;lock('Sign in with your existing church account.',true);return false;}
  const user=result.data.user;
  if(uid&&uid!==user.id){lock('Your account changed. Reloading…');location.reload();return false;}
  const result2=await db.rpc('blc_board_security_status');
  if(run!==epoch)return false;
  const s=result2.data;
  if(result2.error||!s){lock('Board access could not be verified. Reload to try again.',true);return false;}
  if(s.authorized!==true||!Object.hasOwn(ROLES,s.board_role)){lock('Your account is not authorized for board resources.',true);return false;}
  uid=user.id;
  if(s.mfa_verified!==true||s.resource_access!==true){lock('Additional security verification is required.',false,true);void mfa.open(uid);return false;}
  if(unlocked&&role!==s.board_role){lock('Board permissions changed. Reloading…');location.reload();return false;}
  role=s.board_role;return true;
}
async function authorized(){if(!await verify())throw Error('Board access and MFA are required.');}
async function canUpload(category,visibility='board'){
  const r=await db.rpc('blc_board_document_can_upload',{p_category:category,p_visibility:visibility});
  return !r.error&&r.data===true;
}
function date(v){try{return new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short'}).format(new Date(v));}catch{return 'Date unavailable';}}
function showCards(){
  const grid=$('category-cards');grid.replaceChildren();
  if(dedicated){
    if(!categories.some(c=>c.category_code==='constitution_bylaws'))return;
    for(const f of FOUNDATIONS){
      const card=node('article',null,'gov-card');
      const symbol=node('span',f.symbol,'gov-symbol');symbol.setAttribute('aria-hidden','true');
      card.append(symbol,node('h3',f.title),node('p',f.code),node('p',f.description));
      const actions=node('div',null,'actions');
      actions.append(button('View record and history',()=>openFoundation(f,false)));
      if(permissions.get('constitution_bylaws'))actions.append(button('＋ Upload or add revision',()=>openFoundation(f,true)));
      card.append(actions);grid.append(card);
    }
    const all=node('article',null,'gov-card');all.append(node('h3','Amendments and adoption records'),node('p','Browse all governing-document records, including related resolutions and signed copies.'));
    const actions=node('div',null,'actions');actions.append(button('Browse all records',()=>openCategory('constitution_bylaws')));
    if(permissions.get('constitution_bylaws'))actions.append(button('＋ Register supporting document',()=>openCategory('constitution_bylaws',true)));
    all.append(actions);grid.append(all);return;
  }
  for(const c of categories){
    const card=node('article',null,'gov-card'), symbol=node('span',SYMBOLS[c.category_code]||'◇','gov-symbol');symbol.setAttribute('aria-hidden','true');
    card.append(symbol,node('h3',c.category_name),node('p',c.description));
    const actions=node('div',null,'actions');
    if(permissions.get(c.category_code))actions.append(button('＋ Upload document',()=>openCategory(c.category_code,true)));
    actions.append(button('Version history',()=>openCategory(c.category_code)),button('View records',()=>openCategory(c.category_code)));
    if(c.category_code==='constitution_bylaws'){const a=node('a','Open Constitution & Bylaws Center →');a.href='./constitution-bylaws.html';a.style.color='#e7c992';actions.append(a);}
    card.append(actions);grid.append(card);
  }
}
async function openCategory(code, upload=false){
  if(busy)return;
  try{
    await authorized();const run=epoch;
    const c=categories.find(x=>x.category_code===code);if(!c)return;
    const allowed=await canUpload(code);assertCurrent(run);permissions.set(code,allowed);showCards();
    activeCategory=c;page=0;existing=null;$('workspace').hidden=false;$('category-title').textContent=c.category_name;$('category-description').textContent=c.description;$('new-document').hidden=!allowed;$('search').value='';$('upload-panel').hidden=true;
    const links=$('legacy-links');links.replaceChildren();
    if(code==='tax_exemption'||code==='meeting_minutes'){
      const a=node('a',code==='tax_exemption'?'Existing nonprofit reference':'Existing approved minutes archive');a.href=code==='tax_exemption'?'./501(c)(3).html':'./meeting-minutes.html';links.append(a);
    }
    await loadDocuments();
    if(upload&&allowed&&unlocked&&activeCategory?.category_code===code)await showUpload(null);
    $('workspace').scrollIntoView({behavior:'smooth',block:'start'});
  }catch(e){if(unlocked)say('workspace-status','Could not open category: '+(e.message||'Try again.'),true);}
}
async function openFoundation(f, upload){
  if(busy)return;
  try{
    await openCategory('constitution_bylaws');
    if(!unlocked||activeCategory?.category_code!=='constitution_bylaws')return;
    const run=epoch;
    $('search').value=f.code;page=0;await loadDocuments();assertCurrent(run);
    if(!upload)return;
    const doc=requireData(await db.from('blc_board_documents').select('id,document_code,title,visibility,category_code').eq('document_code',f.code).maybeSingle());assertCurrent(run);
    if(doc&&doc.category_code!=='constitution_bylaws')throw Error('This document ID is registered in another category. Contact the administrator.');
    await showUpload(doc||null);assertCurrent(run);
    if(!doc&&!$('upload-panel').hidden){$('document-code').value=f.code;$('document-title').value=f.title;$('version-label').value='1.1 — Review Copy';$('document-code').readOnly=true;$('document-title').readOnly=true;}
  }catch(e){if(unlocked)say('archive-status',e.message||'Unable to open governing document.',true);}
}
async function showUpload(doc){
  if(!activeCategory||busy)return;
  const category=activeCategory.category_code,run=epoch;
  await authorized();
  const allowed=await canUpload(category,doc?.visibility||'board');assertCurrent(run);
  if(!allowed||activeCategory?.category_code!==category){say('archive-status','Upload permission is not available.',true);return;}
  existing=doc;$('upload-form').reset();
  const code=$('document-code'), title=$('document-title'), visibility=$('visibility');
  code.readOnly=title.readOnly=Boolean(doc);visibility.disabled=Boolean(doc);
  visibility.options[1].disabled=role==='board_secretary';
  code.value=doc?.document_code||'';title.value=doc?.title||'';visibility.value=doc?.visibility||'board';
  $('upload-title').textContent=doc?'Add revision · '+doc.document_code:'Register a document';
  $('upload-panel').hidden=false;say('upload-status','');$('upload-panel').scrollIntoView({behavior:'smooth',block:'start'});
}
function safeShowUpload(doc){showUpload(doc).catch(e=>{if(unlocked)say('archive-status',e.message||'Unable to open upload form.',true);});}
async function loadDocuments(){
  if(!activeCategory)return;
  const local=++listRun, run=epoch, category=activeCategory.category_code;
  $('document-list').replaceChildren();say('archive-status','Loading authorized records…');
  let q=db.from('blc_board_documents').select('id,document_code,title,visibility,created_at').eq('category_code',category).order('document_code').range(page*PAGE,page*PAGE+PAGE);
  const term=$('search').value.trim();
  // Use only a conservative filter alphabet to avoid PostgREST filter syntax injection.
  if(term){const safe=term.replace(/[^\p{L}\p{N} ._\-]/gu,' ').trim();if(safe)q=q.or(`document_code.ilike.%${safe}%,title.ilike.%${safe}%`);}
  const result=await q;
  if(run!==epoch||!unlocked||local!==listRun||activeCategory?.category_code!==category)return;
  if(result.error){say('archive-status','Unable to load records. Please refresh.',true);return;}
  const data=result.data||[];const visible=data.slice(0,PAGE);
  $('previous-page').hidden=page===0;$('next-page').hidden=data.length<=PAGE;
  say('archive-status',visible.length?`Showing ${page*PAGE+1}–${page*PAGE+visible.length} authorized records.`:'No matching authorized documents.');
  for(const d of visible){
    const card=node('article',null,'document-record');card.append(node('h3',d.title),node('p',`${d.document_code} · ${d.visibility==='admin_only'?'Administrator only':'Board access'}`,'meta'));
    const actions=node('div',null,'actions'), history=node('div',null,'version-list');history.hidden=true;
    actions.append(button('View version history',async e=>{const b=e.currentTarget;if(!history.hidden){history.hidden=true;b.textContent='View version history';return;}b.disabled=true;try{await authorized();history.hidden=false;await loadHistory(d,history,0);b.textContent='Hide version history';}catch(err){if(unlocked)say('archive-status',err.message||'History unavailable.',true);}finally{b.disabled=false;}}));
    if(permissions.get(category)&&(d.visibility==='board'||role!=='board_secretary'))actions.append(button('＋ Add revision',()=>safeShowUpload(d)));
    card.append(actions,history);$('document-list').append(card);
  }
}
async function loadHistory(doc, host, offset){
  const run=epoch;
  const {data,error}=await db.from('blc_board_document_versions').select('id,version_number,version_label,revision_notes,original_filename,file_size,object_path,uploaded_by,uploaded_at,upload_state,stored_at,sha256').eq('document_id',doc.id).order('version_number',{ascending:false}).range(offset,offset+HISTORY_PAGE);
  if(run!==epoch||!unlocked||!host.isConnected)return;
  if(error)throw Error('Unable to read authorized version history.');
  if(offset===0)host.replaceChildren();else host.querySelector('.more-history')?.remove();
  if(!data?.length&&offset===0){host.append(node('p','No versions available.','muted'));return;}
  for(const v of (data||[]).slice(0,HISTORY_PAGE)){
    const item=node('article',null,'version-record');
    item.append(node('strong',`Revision ${v.version_number} · ${v.version_label}`),node('p',`${v.original_filename} · ${(Number(v.file_size)/1048576).toFixed(2)} MiB · ${date(v.uploaded_at)}`,'meta'));
    const ready=v.upload_state==='ready';item.append(node('span',ready?'File validated · approval not recorded':'Pending file validation',ready?'state ready':'state'));
    if(v.revision_notes)item.append(node('p',v.revision_notes));
    const actions=node('div',null,'actions');
    if(ready){
      actions.append(button('Download PDF',async e=>{const b=e.currentTarget;b.disabled=true;try{await authorized();const r=epoch;const file=requireData(await db.storage.from(BUCKET).download(v.object_path));assertCurrent(r);const url=URL.createObjectURL(file);const a=node('a');a.href=url;a.download=v.original_filename||'governance-document.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(err){if(unlocked)say('archive-status','Download unavailable: '+(err.message||'Try again.'),true);}finally{b.disabled=false;}}));
      if(v.sha256){const details=node('details');details.append(node('summary','File integrity checksum'),node('code',v.sha256));item.append(details);}
    }else if(v.uploaded_by===uid){
      actions.append(button('Retry validation',async e=>{const b=e.currentTarget;b.disabled=true;try{await authorized();const r=epoch;if(!await canUpload(activeCategory.category_code,doc.visibility))throw Error('Upload permission required.');assertCurrent(r);await validate(v.id);assertCurrent(r);say('archive-status','PDF validated. Open history to review.');await loadHistory(doc,host,0);}catch(err){if(unlocked)say('archive-status',err.message||'Validation unavailable.',true);}finally{b.disabled=false;}}));
    }
    item.append(actions);host.append(item);
  }
  if((data||[]).length>HISTORY_PAGE){const b=button('Load older versions',async()=>{b.disabled=true;try{await authorized();await loadHistory(doc,host,offset+HISTORY_PAGE);}catch(e){if(unlocked)say('archive-status',e.message||'Could not load history.',true);b.disabled=false;}});b.classList.add('more-history');host.append(b);}
}
async function validate(versionId){
  const r=await db.functions.invoke('blc-board-validate-document',{body:{version_id:versionId}});
  if(r.error){let msg='Validation did not complete. Use Retry validation in version history if the PDF was stored.';try{const response=r.error.context;if(response&&typeof response.json==='function'){const body=await response.json();if(typeof body?.error==='string')msg=body.error;}}catch{}throw Error(msg);}
  if(r.data?.success!==true||r.data?.upload_state!=='ready')throw Error('The validation service did not confirm completion.');
  return r.data;
}
async function upload(e){
  e.preventDefault();if(busy||!activeCategory)return;
  const file=$('pdf-file').files[0], category=activeCategory.category_code;
  const code=$('document-code').value.trim().toUpperCase(),title=$('document-title').value.trim(),visibility=$('visibility').value,label=$('version-label').value.trim(),notes=$('revision-notes').value.trim()||null;
  if(!file||!file.name.toLowerCase().endsWith('.pdf')||file.name.length>255||file.size<1||file.size>MAX||!code||!title||!label){say('upload-status','Choose a PDF no larger than 20 MiB and complete the required fields.',true);return;}
  // Reject ambiguous new IDs in the UI; the database still enforces exact existing metadata.
  if(!existing&&!/^[A-Z0-9][A-Z0-9._-]{0,79}$/.test(code)){say('upload-status','Use letters, numbers, periods, hyphens or underscores for the document ID.',true);return;}
  busy=true;const submit=$('upload-submit');submit.disabled=true;let reserved=null, stored=false;
  try{
    await authorized();const run=epoch;
    if(!await canUpload(category,visibility))throw Error('Upload permission is not available for this category.');assertCurrent(run);
    const header=new TextDecoder().decode(await file.slice(0,5).arrayBuffer());if(header!=='%PDF-')throw Error('This file does not have a valid PDF signature.');
    if(!existing){const check=await db.from('blc_board_documents').select('id').eq('document_code',code).maybeSingle();assertCurrent(run);if(check.error)throw check.error;if(check.data)throw Error('This document ID already exists. Open its record and choose Add revision.');}
    say('upload-status','Reserving a permanent version…');
    const versionId=crypto.randomUUID();
    reserved=requireData(await db.rpc('blc_board_reserve_document_version',{p_version_id:versionId,p_document_code:code,p_category:category,p_title:title,p_visibility:visibility,p_version_label:label,p_original_filename:file.name,p_file_size:file.size,p_revision_notes:notes}));assertCurrent(run);
    if(reserved?.version_id!==versionId||reserved?.upload_state!=='pending'||typeof reserved.object_path!=='string'||reserved.object_path!==`${reserved.document_id}/${versionId}.pdf`)throw Error('The reservation response did not match the requested version.');
    say('upload-status',`Uploading revision ${reserved.version_number} privately…`);
    const up=await db.storage.from(BUCKET).upload(reserved.object_path,file,{contentType:'application/pdf',upsert:false});assertCurrent(run);if(up.error)throw up.error;stored=true;
    say('upload-status','PDF stored. Verifying file structure and SHA-256 checksum…');
    await validate(versionId);assertCurrent(run);
    $('upload-form').reset();$('upload-panel').hidden=true;existing=null;page=0;$('search').value='';
    say('workspace-status',`Revision ${reserved.version_number} validated and preserved. Formal approval has not been recorded.`);await loadDocuments();
  }catch(err){
    if(unlocked){const message=reserved?(stored?'PDF stored but validation is pending. Open version history and retry validation. ':'A version was reserved; the file may not have been stored. Check its history before retrying. '):'';say('upload-status',message+(err.message||'Upload unavailable.'),true);if(reserved){page=0;$('search').value='';await loadDocuments().catch(()=>{});}}
  }finally{busy=false;submit.disabled=false;}
}
async function init(){
  try{
    if([config.supabaseUrl,config.publishableKey,config.sdkUrl].some(v=>!v||v.startsWith('REPLACE_')))throw Error('Board setup is not configured. Check the existing board-config.js.');
    await loadSDK();db=window.supabase.createClient(config.supabaseUrl,config.publishableKey,config.storageKey?{auth:{storageKey:config.storageKey}}:{});
    $('board-login').href=config.loginUrl||'/membership/login.html';mfa=createMfaGate({client:db,gate,onVerified:()=>location.reload(),onExit:()=>location.assign('/membership/portal.html')});
    db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){uid=null;lock('Your session has ended. Sign in again.',true);}else if(event==='SIGNED_IN'||event==='TOKEN_REFRESHED'||event==='USER_UPDATED'){setTimeout(()=>{if(unlocked)verify().catch(()=>lock('Board authorization could not be reverified.',true));},0);}});
    if(!await verify())return;
    const run=epoch;categories=requireData(await db.from('blc_board_document_categories').select('category_code,category_name,description,display_order').order('display_order'))||[];
    const checks=await Promise.all(categories.map(async c=>[c.category_code,await canUpload(c.category_code)]));if(run!==epoch)return;
    if(!await verify()||run!==epoch)return;
    permissions=new Map(checks);mfa.clear();unlocked=true;gate.hidden=true;content.hidden=false;$('board-role').textContent=ROLES[role];showCards();
    $('board-signout').onclick=async()=>{lock('Signing out…');const r=await db.auth.signOut();if(r.error){lock('Sign-out could not be confirmed. Return to the church portal to retry.',true);return;}location.assign(config.loginUrl||'/membership/login.html');};
    $('new-document').onclick=()=>safeShowUpload(null);$('close-upload').onclick=()=>{if(!busy){$('upload-panel').hidden=true;existing=null;}};$('upload-form').onsubmit=upload;
    $('refresh').onclick=()=>{if(!busy){page=0;authorized().then(loadDocuments).catch(e=>{if(unlocked)say('archive-status',e.message,true);});}};
    $('search').onchange=$('refresh').onclick;
    $('previous-page').onclick=()=>{if(!busy&&page>0){page--;authorized().then(loadDocuments).catch(()=>{});}};$('next-page').onclick=()=>{if(!busy){page++;authorized().then(loadDocuments).catch(()=>{});}};
    window.addEventListener('focus',()=>{if(unlocked)verify().catch(()=>lock('Board access could not be reverified.',true));});window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
    const query=new URLSearchParams(location.search),category=dedicated?'constitution_bylaws':query.get('category');if(categories.some(c=>c.category_code===category))await openCategory(category,!dedicated&&query.get('action')==='upload');
  }catch(e){lock(e.message||'Governance document center could not be initialized.');}
}
init();
