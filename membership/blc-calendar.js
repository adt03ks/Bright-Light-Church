/* Bright Light Church public events + 30-day birthdays. No access to private blc_members. */
(() => {
  'use strict';
  const mount = document.getElementById('blc-events-calendar');
  if (!mount) return;
  const CHURCH_TIMEZONE = 'America/Chicago';
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const db = window.supabase?.createClient && window.BLC_SUPABASE_URL && window.BLC_SUPABASE_ANON_KEY
    ? window.supabase.createClient(window.BLC_SUPABASE_URL, window.BLC_SUPABASE_ANON_KEY) : null;
  let events = [], birthdays = [], birthdayMedia = [], selected = null, currentMonth = null, requestToken = 0;
  const el = (tag, cls, text) => { const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e; };
  function churchToday() {
    const parts = new Intl.DateTimeFormat('en-US',{timeZone:CHURCH_TIMEZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const get = key => Number(parts.find(part=>part.type===key)?.value || 1);
    return formatYMD(get('year'),get('month'),get('day'));
  }
  
  // Hide expired church events from the public calendar.

  function isUpcomingChurchEvent(event) {
    const today = churchToday();

    if (!event.event_date) return false;

    const endDate =
      event.end_date || event.event_date;

    if (endDate < today) return false;
    if (endDate > today) return true;

    if (event.end_time) {
      const nowTime = new Intl.DateTimeFormat('en-GB', {
        timeZone: CHURCH_TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23'
      }).format(new Date());

      const match = String(event.end_time).match(
        /^(\d{1,2}):(\d{2})(?::(\d{2}))?/
      );

      if (match) {
        const endTime = [
          match[1].padStart(2, '0'),
          match[2],
          match[3] || '00'
        ].join(':');

        if (endTime <= nowTime) {
          return false;
        }
      }
    }

    return true;
  }

  function formatYMD(year,month,day){return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;}
  function parseYMD(iso){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));return m?new Date(Date.UTC(+m[1],+m[2]-1,+m[3])):null;}
  function isoDay(date){return formatYMD(date.getUTCFullYear(),date.getUTCMonth()+1,date.getUTCDate());}
  function plusDays(iso,amount){const date=parseYMD(iso);date.setUTCDate(date.getUTCDate()+amount);return isoDay(date);}
  function dateLabel(iso){const date=parseYMD(iso);return date?new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'long',month:'long',day:'numeric',year:'numeric'}).format(date):iso;}
  function birthMonthDay(iso){const date=parseYMD(iso);return {month:monthNames[date.getUTCMonth()].slice(0,3),day:date.getUTCDate()};}
  function niceTime(value){if(!value)return '';const parts=String(value).split(':').map(Number);const h=parts[0];return `${h%12||12}${parts[1] ? ':'+String(parts[1]).padStart(2,'0'):''} ${h<12?'AM':'PM'}`;}
  function link(href,label){try{const u=new URL(href,location.origin);if(u.protocol!=='https:')return null;const a=el('a','',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}}
  function shell(){
    mount.classList.add('blc-events-app');mount.replaceChildren();
    const heading=el('div','blc-calendar-heading');const introduction=el('div');
    introduction.append(el('p','blc-calendar-eyebrow','CHURCH LIFE & CELEBRATIONS'),el('h2','', 'Church Calendar'),el('p','', 'Explore upcoming gatherings and celebrate the birthdays of church members who have chosen to be listed.'));
    const legend=el('div','blc-calendar-legend');
    for(const [label,type] of [['Church events','event'],['Member birthdays','birthday']]){const span=el('span');span.append(el('span','blc-legend-dot'+(type==='birthday'?' birthday':'')),document.createTextNode(label));legend.append(span);}
    heading.append(introduction,legend);
    const grid=el('div','blc-calendar-grid');const calendar=el('div','blc-calendar-panel');
    const toolbar=el('div','blc-month-toolbar');const month=el('h3');month.id='blc-month-label';const nav=el('div','blc-month-nav');
    for(const [label,text,method] of [['Previous month','‹',-1],['Today','Today',0],['Next month','›',1]]){
      const b=el('button','',text);b.type='button';b.setAttribute('aria-label',label);b.addEventListener('click',()=>{const today=churchToday();if(method===0){const d=parseYMD(today);currentMonth={year:d.getUTCFullYear(),month:d.getUTCMonth()};selected=today;}else{const d=new Date(Date.UTC(currentMonth.year,currentMonth.month+method,1));currentMonth={year:d.getUTCFullYear(),month:d.getUTCMonth()};selected=null;}void load();});nav.append(b);
    }
    toolbar.append(month,nav);const weekdaysRow=el('div','blc-weekdays');weekdays.forEach(x=>weekdaysRow.append(el('span','',x)));
    const days=el('div','blc-calendar-days');days.id='blc-calendar-days';days.setAttribute('role','grid');days.setAttribute('aria-label','Monthly calendar');
    const detail=el('div','blc-day-detail');detail.id='blc-calendar-detail';calendar.append(toolbar,weekdaysRow,days,detail);
    const sidebar=el('aside','blc-upcoming-panel');const head=el('div','blc-upcoming-head');
    head.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.7 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.7 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
    head.append(el('h3','', 'Upcoming Birthdays'));
    sidebar.append(head,el('p','blc-subtitle','Today through the next 30 days · Dates shown without birth years'));
    const birthdayList=el('div','blc-birthday-list');birthdayList.id='blc-birthday-list';sidebar.append(birthdayList);
    const status=el('p','blc-events-status');status.id='blc-calendar-status';status.setAttribute('aria-live','polite');
    grid.append(calendar,sidebar);
    const media=el('section','blc-birthday-media-panel');media.id='blc-birthday-media-panel';media.hidden=true;media.setAttribute('aria-label','Birthday announcements');
    const style=document.createElement('style');style.textContent='#blc-birthday-media-panel[hidden]{display:none!important}#blc-birthday-media-panel{margin:24px 0;padding:20px;border:1px solid #c6a66e;border-radius:14px;background:#fffaf2;color:#142e42}#blc-birthday-media-panel .blc-birthday-media-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:18px}#blc-birthday-media-panel figure{margin:0;background:#081b30;color:#fff;border-radius:10px;overflow:hidden}#blc-birthday-media-panel img{width:100%;height:auto;max-height:620px;object-fit:contain;display:block}#blc-birthday-media-panel figcaption{padding:12px 16px;color:#fff}';
    mount.append(heading,grid,media,status,style);
  }

  function itemsOn(day) {
    return [
      ...events
        .filter(event =>
          event.event_date <= day &&
(event.end_date || event.event_date) >= day &&
day >= churchToday() &&
isUpcomingChurchEvent(event)
        )
        .map(event => ({
          kind: 'event',
          data: event
        })),

      ...birthdays
        .filter(birthday =>
          birthday.birthday_on === day
        )
        .map(birthday => ({
          kind: 'birthday',
          data: birthday
        }))
    ];
  }

  function renderDays(){
    const days=document.getElementById('blc-calendar-days');days.replaceChildren();
    const today=churchToday(),first=new Date(Date.UTC(currentMonth.year,currentMonth.month,1));
    const firstGrid=new Date(first);firstGrid.setUTCDate(firstGrid.getUTCDate()-firstGrid.getUTCDay());
    const lastMonthDay=new Date(Date.UTC(currentMonth.year,currentMonth.month+1,0));
    const span=Math.ceil((first.getUTCDay()+lastMonthDay.getUTCDate())/7)*7;
    document.getElementById('blc-month-label').textContent=`${monthNames[currentMonth.month]} ${currentMonth.year}`;
    for(let i=0;i<span;i++){
      const date=new Date(firstGrid);date.setUTCDate(date.getUTCDate()+i);const day=isoDay(date),todayDay=day===today;
      const items=itemsOn(day);
      const b=el('button','blc-calendar-day'+(date.getUTCMonth()!==currentMonth.month?' is-outside':'')+(day===selected?' is-selected':'')+(todayDay?' is-today':''));
      b.type='button';b.setAttribute('role','gridcell');b.setAttribute('aria-label',`${dateLabel(day)}: ${items.length} event${items.length===1?'':'s'}`);b.setAttribute('aria-pressed',String(day===selected));
      b.append(el('span','blc-day-number',String(date.getUTCDate())));
      const dots=el('div','blc-day-dots');for(const item of items.slice(0,5)){dots.append(el('span','blc-day-dot'+(item.kind==='birthday'?' birthday':'')));}
      if(items.length>0)b.append(dots,el('span','blc-day-title',items[0].kind==='birthday'?`🎂 ${items[0].data.display_name}`:items[0].data.event_title));
      b.addEventListener('click',()=>{selected=day;if(date.getUTCMonth()!==currentMonth.month){currentMonth={year:date.getUTCFullYear(),month:date.getUTCMonth()};void load();}else{renderDays();renderDetails();}});days.append(b);
    }
  }
  
function openEventDetails(event) {

  if (!isUpcomingChurchEvent(event)) {
    return;
  }

  document.getElementById(
    'blc-event-dialog'
  )?.remove();

  const dialog = el(
    'dialog',
    'blc-event-dialog'
  );

  dialog.id = 'blc-event-dialog';

  const panel = el(
    'div',
    'blc-event-modal-panel'
  );

  const closeButton = el(
    'button',
    'blc-event-modal-close',
    '×'
  );

  closeButton.type = 'button';

  closeButton.setAttribute(
    'aria-label',
    'Close event details'
  );

  closeButton.addEventListener(
    'click',
    () => dialog.close()
  );

  panel.append(closeButton);

  // Display the promotional flyer.

  if (event.flyer_url) {

    const validImageLink = link(
      event.flyer_url,
      ''
    );

    if (validImageLink) {

      const image = el(
        'img',
        'blc-event-modal-image'
      );

      image.src = validImageLink.href;

      image.alt =
        `${event.event_title} promotional flyer`;

      image.addEventListener(
        'error',
        () => image.remove()
      );

      panel.append(image);
    }
  }

  const content = el(
    'div',
    'blc-event-modal-content'
  );

  content.append(
    el(
      'div',
      'blc-event-modal-label',
      'BRIGHT LIGHT CHURCH'
    )
  );

  const heading = el(
    'h2',
    '',
    event.event_title
  );

  heading.id = 'blc-event-dialog-title';

  dialog.setAttribute(
    'aria-labelledby',
    heading.id
  );

  content.append(heading);

  content.append(
    el(
      'p',
      'blc-event-modal-meta',
      '📅 ' + dateLabel(event.event_date)
    )
  );

  if (event.start_time) {

    let timeText =
      niceTime(event.start_time);

    if (event.end_time) {
      timeText +=
        ' – ' + niceTime(event.end_time);
    }

    content.append(
      el(
        'p',
        'blc-event-modal-meta',
        '🕒 ' + timeText + ' CT'
      )
    );
  }

  if (event.event_location) {

    content.append(
      el(
        'p',
        'blc-event-modal-meta',
        '📍 ' + event.event_location
      )
    );
  }

  if (event.event_description) {

    content.append(
      el(
        'h3',
        '',
        'About This Event'
      )
    );

    content.append(
      el(
        'p',
        'blc-event-modal-description',
        event.event_description
      )
    );
  }

  const actions = el(
    'div',
    'blc-event-modal-actions'
  );

  if (event.details_url) {

    const externalLink = link(
      event.details_url,
      'More Information / Registration ↗'
    );

    if (externalLink) {

      externalLink.className =
        'blc-event-modal-button';

      actions.append(externalLink);
    }
  }

  const shareButton = el(
    'button',
    'blc-event-modal-button',
    'Share Event'
  );

  shareButton.type = 'button';

  shareButton.addEventListener(
    'click',
    async () => {

      const shareUrl = new URL(
        window.location.pathname,
        window.location.origin
      );

      shareUrl.searchParams.set(
        'event',
        event.event_id
      );

      shareUrl.searchParams.set(
        'date',
        event.event_date
      );

      try {

        if (navigator.share) {

          await navigator.share({
            title: event.event_title,
            text: 'Join us at Bright Light Church!',
            url: shareUrl.href
          });

        } else {

          await navigator.clipboard.writeText(
            shareUrl.href
          );

          shareButton.textContent =
            'Link Copied!';

        }

      } catch (error) {

        if (error.name !== 'AbortError') {

          window.prompt(
            'Copy this event link:',
            shareUrl.href
          );

        }
      }

    }
  );

  actions.append(shareButton);
  content.append(actions);
  panel.append(content);
  dialog.append(panel);

  document.body.append(dialog);

  dialog.addEventListener(
    'click',
    event => {
      if (event.target === dialog) {
        dialog.close();
      }
    }
  );

  dialog.addEventListener(
    'close',
    () => dialog.remove()
  );

  dialog.showModal();

}

  
function renderDetails() {

  const holder = document.getElementById(
    'blc-calendar-detail'
  );

  holder.replaceChildren();

  const on = selected || churchToday();

  holder.append(
    el('h4', '', dateLabel(on))
  );

  const found = itemsOn(on);

  if (!found.length) {

    holder.append(
      el(
        'p',
        'blc-calendar-empty',
        'Nothing listed for this date.'
      )
    );

    return;
  }

  for (const item of found) {

    const entry = el(
      'div',
      'blc-event-detail'
    );

    if (item.kind === 'birthday') {

      entry.append(
        el(
          'div',
          'blc-event-type birthday',
          'Member Birthday'
        ),

        el(
          'strong',
          '',
          `🎂 ${item.data.display_name}`
        )
      );

    } else {

      const event = item.data;

      entry.append(
        el(
          'div',
          'blc-event-type',
          'Church Event'
        )
      );

      const button = el(
        'button',
        'blc-calendar-event-card'
      );

      button.type = 'button';

      button.addEventListener(
        'click',
        () => openEventDetails(event)
      );

      if (event.flyer_url) {

        const validImage = link(
          event.flyer_url,
          ''
        );

        if (validImage) {

          const image = el(
            'img',
            'blc-calendar-event-thumbnail'
          );

          image.src = validImage.href;

          image.alt =
            `${event.event_title} flyer`;

          image.loading = 'lazy';

          image.addEventListener(
            'error',
            () => image.remove()
          );

          button.append(image);
        }
      }

      const copy = el(
        'div',
        'blc-calendar-event-copy'
      );

      copy.append(
        el(
          'strong',
          '',
          event.event_title
        )
      );

      if (event.start_time) {

        copy.append(
          el(
            'p',
            '',
            niceTime(event.start_time) + ' CT'
          )
        );
      }

      if (event.event_location) {

        copy.append(
          el(
            'p',
            '',
            event.event_location
          )
        );
      }

      copy.append(
        el(
          'span',
          'blc-calendar-view-details',
          'View Event Details →'
        )
      );

      button.append(copy);
      entry.append(button);

    }

    holder.append(entry);

  }

}

  function renderBirthdays(){
    const target=document.getElementById('blc-birthday-list');target.replaceChildren();
    if(!birthdays.length){target.append(el('p','blc-calendar-empty','No public birthdays are listed for the next 30 days. Members must opt in before their birthdays appear.'));return;}
    for(const birth of birthdays){const row=el('div','blc-birthday-item'),d=birthMonthDay(birth.birthday_on),box=el('div','blc-birthday-date');box.append(el('small','',d.month),el('strong','',String(d.day)));const copy=el('div');copy.append(el('div','blc-birthday-name',birth.display_name),el('div','blc-birthday-note',birth.birthday_on===churchToday()?'Today!':'Upcoming celebration'));row.append(box,copy);target.append(row);}
  }
  function renderBirthdayMedia(){
    const panel=document.getElementById('blc-birthday-media-panel');if(!panel)return;
    panel.replaceChildren();panel.hidden=true;
    const today=churchToday();
    const visible=birthdayMedia.filter(b=>b.announcement_start<=today&&b.announcement_end>=today&&/^birthdays\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/.test(b.image_path||''));
    if(!visible.length)return;
    panel.append(el('h3','','Celebrating Our Church Family'));
    const grid=el('div','blc-birthday-media-grid');
    for(const b of visible){
      const figure=el('figure');const image=el('img');
      const endpoint=new URL(window.BLC_SUPABASE_URL.replace(/\/$/,'')+'/functions/v1/birthday-media-public');
      endpoint.searchParams.set('path',b.image_path);
      image.src=endpoint.href;image.alt='Birthday announcement for '+b.display_name;image.loading='lazy';
      image.addEventListener('error',()=>{figure.remove();if(!grid.children.length)panel.hidden=true;});
      const md=birthMonthDay(b.birthday_on);
      figure.append(image,el('figcaption','',b.display_name+' · '+md.month+' '+md.day));grid.append(figure);
    }
    panel.append(grid);panel.hidden=false;
  }

  async function load(){
    const token=++requestToken;const status=document.getElementById('blc-calendar-status');
    const first=new Date(Date.UTC(currentMonth.year,currentMonth.month,1));first.setUTCDate(first.getUTCDate()-first.getUTCDay());
    const start=isoDay(first),end=plusDays(start,41);status.textContent='Loading church calendar…';
    if(!db){status.textContent='Calendar configuration is missing. Contact the website administrator.';renderDays();renderBirthdays();return;}
    try{
      const [e,b,media]=await Promise.all([
       db.rpc('blc_public_calendar_events_v3', {
  p_start_date: start,
  p_end_date: end
}),
        db.rpc('blc_public_next_30_birthdays'),
        db.rpc('blc_public_birthday_announcements')
      ]);
      if(token!==requestToken)return;
      if(e.error)throw e.error;if(b.error)throw b.error;
      events = (Array.isArray(e.data) ? e.data : [])
  .filter(isUpcomingChurchEvent);

birthdays = Array.isArray(b.data) ? b.data : [];
      birthdayMedia = !media.error && Array.isArray(media.data) ? media.data : [];
      renderBirthdayMedia();
      renderDays();renderDetails();renderBirthdays();
if (requestedEventId) {

  const requestedEvent = events.find(
    event =>
      String(event.event_id) ===
      String(requestedEventId)
  );

  if (requestedEvent) {

    selected = requestedEvent.event_date;

    renderDays();
    renderDetails();

    openEventDetails(requestedEvent);

  } else {

    status.textContent =
      'This event is no longer available.';

  }

  requestedEventId = null;

}
status.textContent=`Updated for Bright Light Church · ${monthNames[currentMonth.month]} ${currentMonth.year}`;
    }catch(error){if(token!==requestToken)return;events=[];birthdays=[];birthdayMedia=[];renderBirthdayMedia();renderDays();renderDetails();renderBirthdays();status.textContent='Unable to load events or birthdays. Check that the database upgrade has been installed.';console.warn('[BLC Calendar]',error);}
  }
  
const eventParams = new URLSearchParams(
  window.location.search
);

let requestedEventId =
  eventParams.get('event');

const requestedEventDate =
  eventParams.get('date');

const today = churchToday();

const validRequestedDate =
  requestedEventDate &&
  parseYMD(requestedEventDate) &&
  requestedEventDate >= today
    ? requestedEventDate
    : today;

const initial = parseYMD(
  validRequestedDate
);

currentMonth = {
  year: initial.getUTCFullYear(),
  month: initial.getUTCMonth()
};

selected = validRequestedDate;

    /* BLC FEATURED EVENTS — insert immediately BEFORE the original shell(); call. */
  (() => {
    const originalShell = shell;
    const originalRenderDays = renderDays;
    const originalRenderDetails = renderDetails;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const style = document.createElement('style');
    style.textContent = `
      #blc-events-calendar .blc-featured-events[hidden],
      #blc-events-calendar .blc-featured-controls[hidden],
      #blc-events-calendar .blc-featured-key[hidden] {display:none!important}
      #blc-events-calendar .blc-featured-events {margin:26px 0 0;min-width:0;text-align:left;border:1px solid #c6a66e;border-radius:14px;overflow:hidden;background:#fffaf2;color:#142e42;box-shadow:0 15px 36px rgba(0,0,0,.18)}
      #blc-events-calendar .blc-featured-header {display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:20px 24px;background:linear-gradient(110deg,#f3e4c6,#d7b47b);border-bottom:1px solid #c6a66e}
      #blc-events-calendar .blc-featured-header .blc-featured-kicker {margin:0 0 4px;color:#684b21;font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase}
      #blc-events-calendar .blc-featured-header h3 {margin:0;color:#142e42;font:600 clamp(23px,3vw,34px)/1.2 'Playfair Display',Georgia,serif}
      #blc-events-calendar .blc-featured-controls {display:flex;align-items:center;gap:7px;flex-wrap:wrap}
      #blc-events-calendar .blc-featured-controls button {font:700 13px 'DM Sans',Arial,sans-serif;background:#fffaf0;border:1px solid #b39360;border-radius:7px;color:#142e42;min-height:40px;min-width:40px;padding:8px 12px;cursor:pointer}
      #blc-events-calendar .blc-featured-controls button:hover {background:#142e42;color:white}
      #blc-events-calendar .blc-featured-controls button:focus-visible,#blc-events-calendar .blc-featured-open:focus-visible,#blc-events-calendar .blc-featured-link:focus-visible {outline:3px solid #326481;outline-offset:3px}
      #blc-events-calendar .blc-featured-count {font-size:12px;font-weight:700;color:#142e42;white-space:nowrap}
      #blc-events-calendar .blc-featured-track {display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;direction:ltr;background:#101f2d;min-width:0}
      #blc-events-calendar .blc-featured-track::-webkit-scrollbar {display:none}
      #blc-events-calendar .blc-featured-slide {flex:0 0 100%;min-width:0;scroll-snap-align:start;scroll-snap-stop:always;display:flex;flex-direction:column;background:#fffaf2}
      #blc-events-calendar .blc-featured-open {display:block;width:100%;border:0;padding:0;background:#101f2d;cursor:pointer;color:#fff;font:inherit}
      #blc-events-calendar .blc-featured-image {display:block;width:100%;height:clamp(230px,52vw,650px);object-fit:contain;object-position:center;background:#101f2d}
      #blc-events-calendar .blc-featured-no-image {min-height:clamp(150px,23vw,260px);display:grid;place-content:center;gap:10px;padding:28px;background:radial-gradient(ellipse at top right,#344755,#101f2d 65%);font:500 clamp(24px,4vw,40px)/1.25 'Playfair Display',Georgia,serif;text-align:center;color:#f3dfb8}
      #blc-events-calendar .blc-featured-copy {padding:20px 24px;display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;flex:1}
      #blc-events-calendar .blc-featured-copy h4 {font:600 clamp(22px,3vw,31px)/1.25 'Playfair Display',Georgia,serif;margin:4px 0 8px;color:#142e42}
      #blc-events-calendar .blc-featured-copy p {margin:4px 0;color:#46596a;font-size:14px;line-height:1.55}
      #blc-events-calendar .blc-featured-copy .blc-featured-date {font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:#78551f}
      #blc-events-calendar .blc-featured-link {font:700 13px 'DM Sans',Arial,sans-serif;background:#142e42;color:#fff;border:1px solid #142e42;border-radius:5px;padding:13px 19px;cursor:pointer}
      #blc-events-calendar .blc-featured-link:hover {background:#d7b47b;color:#142e42}
      #blc-events-calendar .blc-calendar-day.is-featured {background:#e8cf9f!important;border:2px solid #a67936!important;box-shadow:inset 0 0 0 1px #fff7e4;color:#152e42}
      #blc-events-calendar .blc-calendar-day.is-featured.is-selected {outline:2px solid #183b53;outline-offset:-3px}
      #blc-events-calendar .blc-featured-key {display:inline-flex;align-items:center;gap:6px;color:inherit}
      #blc-events-calendar .blc-featured-key i {width:11px;height:11px;background:#e8cf9f;border:1px solid #a67936;border-radius:3px;display:inline-block}
      #blc-events-calendar.has-featured-events .blc-calendar-event-thumbnail {display:none}
      @media(max-width:600px){#blc-events-calendar .blc-featured-header,#blc-events-calendar .blc-featured-copy{padding:14px}#blc-events-calendar .blc-featured-events{margin-top:17px}#blc-events-calendar .blc-featured-image{height:clamp(200px,65vw,430px)}#blc-events-calendar .blc-featured-link{width:100%}}
    `;
    document.head.append(style);
    let section, track, controls, count, pause, legendKey;
    let slides = [], active = 0, signature = '', lastSelected, lastMonth;
    let paused = reduceMotion.matches, lastInteraction = 0, scrollTimer;
    const eventKey = e => String(e.event_id ?? `${e.event_date}|${e.event_title}`);
    const monthKey = () => `${currentMonth.year}-${currentMonth.month}`;
    const includesDay = (event, day) => !!day && day >= churchToday() && event.event_date <= day && (event.end_date || event.event_date) >= day;
    const markInteraction = () => { lastInteraction = Date.now(); };

    function highlight() {
      const event = slides[active];
      mount.querySelectorAll('.blc-calendar-day[data-feature-date]').forEach(day => {
        day.classList.toggle('is-featured', !!event && isUpcomingChurchEvent(event) && includesDay(event, day.dataset.featureDate));
      });
      if (count) count.textContent = slides.length ? `${active + 1} / ${slides.length}` : '';
      if (legendKey) legendKey.hidden = !slides.length;
    }
    function syncPause() {
      pause.textContent = paused ? 'Play' : 'Pause';
      pause.setAttribute('aria-label', paused ? 'Play automatic event rotation' : 'Pause automatic event rotation');
    }
    function go(index, smooth = false) {
      if (!slides.length) { highlight(); return; }
      active = (index + slides.length) % slides.length;
      track.scrollTo({left: active * track.clientWidth, behavior: smooth && !reduceMotion.matches ? 'smooth' : 'instant'});
      highlight();
    }
    function matchDate(day, preserve = false) {
      if (preserve && slides[active] && includesDay(slides[active], day)) return;
      const i = slides.findIndex(event => includesDay(event, day));
      if (i >= 0) { markInteraction(); go(i); }
    }
    function dateRange(event) {
      const end = event.end_date || event.event_date;
      return end !== event.event_date ? `${dateLabel(event.event_date)} – ${dateLabel(end)}` : dateLabel(event.event_date);
    }
    function buildSlide(event) {
      const slide = el('article','blc-featured-slide');
      const open = el('button','blc-featured-open');
      open.type = 'button';
      open.setAttribute('aria-label',`View details for ${event.event_title}`);
      open.addEventListener('click', () => { markInteraction(); openEventDetails(event); });
      const fallback = () => open.replaceChildren(el('span','blc-featured-no-image',event.event_title));
      const url = event.flyer_url && link(event.flyer_url,'');
      if (url) {
        const image = el('img','blc-featured-image');
        image.src = url.href; image.alt = `${event.event_title} promotional flyer`; image.decoding = 'async';
        image.addEventListener('error',fallback,{once:true});
        open.append(image);
      } else fallback();
      const copy = el('div','blc-featured-copy');
      const info = el('div');
      info.append(el('p','blc-featured-date',dateRange(event)),el('h4','',event.event_title));
      if (event.start_time) info.append(el('p','',niceTime(event.start_time)+(event.end_time ? ' – '+niceTime(event.end_time) : '')+' CT'));
      if (event.event_location) info.append(el('p','',event.event_location));
      const details = el('button','blc-featured-link','View Event Details →');
      details.type='button'; details.addEventListener('click',() => {markInteraction();openEventDetails(event);});
      copy.append(info,details);slide.append(open,copy);return slide;
    }
    function refresh() {
      if (!section) return;
      const first = formatYMD(currentMonth.year,currentMonth.month+1,1);
      const last = isoDay(new Date(Date.UTC(currentMonth.year,currentMonth.month+1,0)));
      const unique = new Map();
      events.filter(e => isUpcomingChurchEvent(e) && e.event_date <= last && (e.end_date || e.event_date) >= first)
        .sort((a,b) => a.event_date.localeCompare(b.event_date) || String(a.start_time||'').localeCompare(String(b.start_time||'')) || eventKey(a).localeCompare(eventKey(b)))
        .forEach(e => unique.set(eventKey(e),e));
      const next = [...unique.values()];
      const nextSignature = JSON.stringify(next);
      const month = monthKey();
      const changedMonth = month !== lastMonth;
      const changedDate = selected !== lastSelected;
      const previousKey = slides[active] && eventKey(slides[active]);
      const rebuilt = nextSignature !== signature || changedMonth;
      slides = next;
      section.hidden = !slides.length;
      controls.hidden = slides.length < 2;
      mount.classList.toggle('has-featured-events',!!slides.length);
      if (rebuilt) {
        clearTimeout(scrollTimer);
        track.replaceChildren(...slides.map(buildSlide));
        signature = nextSignature;
        const previousIndex = changedMonth ? -1 : slides.findIndex(e => eventKey(e) === previousKey);
        active = previousIndex >= 0 ? previousIndex : 0;
        if (slides.length) go(active);
      }
      if (requestedEventId) {
        const i = slides.findIndex(e => eventKey(e) === String(requestedEventId));
        if (i >= 0) go(i);
        else if (changedDate || changedMonth) matchDate(selected,true);
      } else if (changedDate || changedMonth || (rebuilt && !previousKey)) matchDate(selected,true);
      lastSelected = selected; lastMonth = month;
      highlight();
    }
    shell = function() {
      originalShell();
      section = el('section','blc-featured-events');section.hidden=true;section.setAttribute('aria-label','Featured church events');
      const heading = el('div','blc-featured-header'), intro = el('div');
      intro.append(el('p','blc-featured-kicker','Life at Bright Light'),el('h3','','Featured Church Events'));
      controls = el('div','blc-featured-controls');controls.hidden=true;
      const previous=el('button','','‹'), next=el('button','','›');
      previous.type=next.type='button';previous.setAttribute('aria-label','Previous event');next.setAttribute('aria-label','Next event');
      previous.addEventListener('click',()=>{markInteraction();go(active-1,true);});
      next.addEventListener('click',()=>{markInteraction();go(active+1,true);});
      count=el('span','blc-featured-count');
      pause=el('button');pause.type='button';pause.addEventListener('click',()=>{paused=!paused;markInteraction();syncPause();});syncPause();
      controls.append(previous,count,next,pause);heading.append(intro,controls);
      track=el('div','blc-featured-track');track.tabIndex=0;track.setAttribute('aria-label','Swipe or use the arrow keys to browse featured events');
      track.addEventListener('keydown',e=>{if(e.target===track && (e.key==='ArrowRight'||e.key==='ArrowLeft')){e.preventDefault();markInteraction();go(active+(e.key==='ArrowRight'?1:-1),true);}});
      track.addEventListener('pointerdown',markInteraction,{passive:true});
      track.addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(track.clientWidth && slides.length){active=Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/track.clientWidth)));highlight();}},120);},{passive:true});
      section.append(heading,track);
      mount.insertBefore(section,document.getElementById('blc-calendar-status'));
      legendKey=el('span','blc-featured-key');legendKey.append(el('i'),document.createTextNode('Featured event dates'));legendKey.hidden=true;
      mount.querySelector('.blc-calendar-legend')?.append(legendKey);
      // Preserve the current slide across viewport changes.
      window.addEventListener('resize',()=>{if(slides.length)go(active);});
      reduceMotion.addEventListener?.('change',e=>{if(e.matches){paused=true;syncPause();}});
      setInterval(()=>{
        if(paused || document.hidden || slides.length<2 || Date.now()-lastInteraction<8000 || section.matches(':hover,:focus-within') || document.querySelector('#blc-event-dialog[open]')) return;
        const rect=section.getBoundingClientRect();
        if(rect.bottom<=0 || rect.top>=window.innerHeight)return;
        go(active+1,true);
      },8000);
    };
    renderDays = function() {
      originalRenderDays();
      const first=new Date(Date.UTC(currentMonth.year,currentMonth.month,1));
      first.setUTCDate(first.getUTCDate()-first.getUTCDay());
      mount.querySelectorAll('.blc-calendar-day').forEach((button,i)=>{
        const day=plusDays(isoDay(first),i);button.dataset.featureDate=day;
        button.addEventListener('click',()=>{if(day.slice(0,7)===formatYMD(currentMonth.year,currentMonth.month+1,1).slice(0,7))matchDate(day,true);});
      });
      highlight();
    };
    renderDetails = function() {originalRenderDetails();refresh();};
  })();
  /* END BLC FEATURED EVENTS */

  shell();
  void load();

  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) {
        void load();
      }
    }
  );

  // Refresh public events every 60 seconds.

  setInterval(() => {
    if (!document.hidden) {
      events = events.filter(isUpcomingChurchEvent);

      renderDays();
      renderDetails();

      void load();
    }
  }, 60000);

})();
