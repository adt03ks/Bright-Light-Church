// Supabase TOTP enrollment and challenge. No external QR service or secret storage.
export function createMfaGate({client, gate, onVerified, onExit}) {
  const panel = document.createElement('section');
  panel.className = 'mfa-panel'; panel.hidden = true;
  panel.setAttribute('aria-label','Board security verification');
  gate.append(panel);
  let generation = 0, openedFor = null;
  const node = (tag, text, cls) => {const e=document.createElement(tag); if(text)e.textContent=text; if(cls)e.className=cls;return e;};
  function clear(){generation++; openedFor=null; panel.hidden=true; panel.replaceChildren();}
  async function open(userId) {
    if(openedFor===userId && !panel.hidden)return;
    clear(); openedFor=userId; panel.hidden=false; const run=generation;
    const current=()=>run===generation;
    const message=node('p','','status');message.setAttribute('role','status');
    const body=node('div');
    const leave=node('button','Return to church portal','mfa-secondary');leave.type='button';leave.onclick=()=>{clear();onExit();};
    panel.append(node('h2','Verify your identity'),node('p','Use a six-digit code from Apple Passwords or a compatible verification-code manager. No SMS subscription or separate app is required on devices with a compatible built-in manager.','muted'),body,message,leave);
    const say=(text,err=false)=>{if(current()){message.textContent=text;message.classList.toggle('error',err);}};
    const call=async(promise)=>{const {data,error}=await promise;if(error)throw error;return data;};
    async function checkAccount(){const data=await call(client.auth.getUser());if(data?.user?.id!==userId)throw Error('Your account changed. Return to the church portal and sign in again.');const status=await call(client.rpc('blc_board_security_status'));if(!status?.authorized)throw Error('Board access is no longer authorized.');return status;}
    function codeForm(factorId, enrolling){
      const form=node('form');const label=node('label','Six-digit verification code'); const input=node('input');input.id='board-mfa-code';label.htmlFor=input.id;input.type='text';input.inputMode='numeric';input.autocomplete='one-time-code';input.maxLength=6;input.pattern='[0-9]{6}';input.required=true;input.placeholder='000000';const submit=node('button',enrolling?'Activate & continue':'Verify & continue');submit.type='submit';form.append(label,input,submit);body.append(form);
      form.onsubmit=async e=>{e.preventDefault();if(!/^\d{6}$/.test(input.value))return;submit.disabled=true;try{say('Verifying…');await checkAccount();if(!current())return;const challenge=await call(client.auth.mfa.challenge({factorId}));if(!current())return;await call(client.auth.mfa.verify({factorId,challengeId:challenge.id,code:input.value}));input.value='';if(!current())return;const status=await checkAccount();if(!status.resource_access)throw Error('Verification did not establish an authorized board session. Return to the portal and try again.');clear();onVerified();}catch(e){input.value='';say(e.message||'Verification failed. Try a fresh code.',true);}finally{if(current())submit.disabled=false;}};
    }
    try{
      const status=await checkAccount();if(!current())return;if(status.resource_access){clear();onVerified();return;}
      const factors=await call(client.auth.mfa.listFactors());if(!current())return;
      const verified=(factors.all||[]).filter(f=>f.status==='verified');
      const totp=verified.filter(f=>f.factor_type==='totp');
      if(totp.length){
        body.append(node('p','Open the verification code saved for your church account.'));
        const select=node('select');select.setAttribute('aria-label','Verification-code device');totp.forEach((f,i)=>select.add(new Option(f.friendly_name||`Verification code ${i+1}`,f.id)));body.append(select);const formArea=node('div');body.append(formArea);
        const render=()=>{body.querySelector('form')?.remove();codeForm(select.value,false);};select.onchange=render;render();return;
      }
      if(verified.length){say('Your account has a different verified security factor. Contact church administration for assistance; this page currently supports verification codes (TOTP).',true);return;}
      body.append(node('p','First-time setup: save a verification key in Apple Passwords or your existing code manager. You will only need to do this once per enrollment.'));
      const start=node('button','Set up verification code');start.type='button';body.append(start);
      start.onclick=async()=>{start.disabled=true;try{
        say('Preparing your private setup key…');await checkAccount();if(!current())return;
        const fresh=await call(client.auth.mfa.listFactors());if(!current())return;
        if((fresh.all||[]).some(f=>f.status==='verified'))throw Error('A security factor was added elsewhere. Reload this page.');
        // Only replace this page's own incomplete setup; never remove verified factors.
        for(const f of fresh.all||[]){if(f.status==='unverified'&&f.factor_type==='totp'&&f.friendly_name==='Bright Light Board'){await call(client.auth.mfa.unenroll({factorId:f.id}));if(!current())return;}}
        const enrolled=await call(client.auth.mfa.enroll({factorType:'totp',friendlyName:'Bright Light Board',issuer:'Bright Light Church'}));if(!current())return;
        body.replaceChildren(node('p','On another device, scan the QR code with your verification-code manager. On the same iPhone, open Passwords, choose your church website entry, and use Set Up Verification Code / Enter Setup Key.'));
        const qr=enrolled.totp?.qr_code;
        if(typeof qr==='string'&&(qr.startsWith('data:image/svg+xml')||qr.trimStart().startsWith('<svg'))){const image=node('img');image.className='mfa-qr';image.alt='Private verification setup QR code';image.src=qr.startsWith('data:')?qr:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr);body.append(image);}
        const details=node('details');details.append(node('summary','Use a manual setup key'));const key=node('code',enrolled.totp.secret,'mfa-secret');details.append(key,node('p','Keep this key private. Do not email it or share a screenshot.','muted'));const copy=node('button','Copy setup key','mfa-secondary');copy.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(key.textContent);say('Setup key copied. Paste it into your code manager, then clear the clipboard.');}catch{say('Select and copy the setup key manually.',true);}};details.append(copy);body.append(details);
        body.append(node('p','Enter the current six-digit code shown by your code manager to finish setup.'));codeForm(enrolled.id,true);say('');
      }catch(e){say(e.message||'Could not set up verification.',true);}finally{if(current())start.disabled=false;}};
    }catch(e){say(e.message||'Unable to load security verification.',true);}
  }
  return {open,clear};
}
