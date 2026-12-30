/* Future Forward — shared, permission-aware center navigation.
   Call FutureForwardNavigation.connect(existingSupabaseClient) after client creation. */
(function () {
  'use strict';
  const permissions = ['view','manage','outreach','letters','finance','graduates','publish','reports'];
  const modules = [
    ['admin', 'Dashboard', p => permissions.some(k => p[k])],
    ['directory', 'Business Directory', p => p.outreach],
    ['outreach', 'Outreach & Follow-Up', p => p.outreach],
    ['letters', 'Official Letters', p => p.letters],
    ['finance', 'Financial Center', p => p.financeRead],
    ['graduates', 'Graduate Support', p => p.graduates],
    ['in-kind', 'In-Kind Resources', p => p.outreach || p.manage || p.graduates || p.financeRead],
    ['recognition', 'Business Recognition', p => p.publish],
    ['renewal', 'Annual Renewal', p => p.manage || p.outreach]
  ];
  let client = null, subscription = null, generation = 0, timer = null, nav = null, list = null;
  function make(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function mount() {
    if (nav && nav.isConnected) return;
    nav = make('nav', null, 'ff-center-nav');
    nav.id = 'ff-center-nav';
    nav.hidden = true;
    nav.setAttribute('aria-label', 'Future Forward center navigation');
    const heading = make('div', null, 'ff-center-nav-heading');
    heading.append(make('span', 'Future Forward', 'ff-center-nav-title'),
      make('em', 'The Lester Ray Speights Foundation', 'ff-center-nav-subtitle'));
    list = make('ul', null, 'ff-center-nav-links');
    nav.append(heading, list);
    const main = document.querySelector('main');
    if (main) main.prepend(nav);
    else {
      const header = document.querySelector('header');
      if (header) header.after(nav);
      else document.body.prepend(nav);
    }
  }
  function hide() {
    generation += 1;
    if (nav) nav.hidden = true;
    if (list) list.replaceChildren();
  }
  async function rpc(name, params) {
    const result = await client.rpc(name, params);
    if (result.error) throw new Error('Permission check unavailable');
    return result.data === true;
  }
  async function refresh() {
    if (!client) return;
    mount();
    hide();
    const ticket = generation;
    const source = client;
    try {
      const result = await source.auth.getUser();
      if (ticket !== generation || source !== client || result.error || !result.data?.user) return;
      const values = await Promise.all(permissions.map(k => rpc('blc_ff_has_any_permission', {requested: ['future_forward_' + k]})));
      if (ticket !== generation || source !== client) return;
      const rights = Object.fromEntries(permissions.map((k, i) => [k, values[i]]));
      if (!permissions.some(k => rights[k])) return;
      rights.financeRead = await rpc('blc_ff_can_view_finance').catch(() => false);
      if (ticket !== generation || source !== client) return;
      const current = location.pathname.split('/').pop();
      for (const [slug, title, allowed] of modules) {
        if (!allowed(rights)) continue;
        const href = 'future-forward-' + slug + '.html';
        const item = make('li');
        const link = make('a', title);
        link.href = href;
        if (slug === 'admin') link.classList.add('ff-center-dashboard');
        if (current === href) link.setAttribute('aria-current', 'page');
        item.append(link);
        list.append(item);
      }
      nav.hidden = false;
    } catch (error) {
      if (ticket === generation && source === client) hide();
      // Fail closed: existing page authorization remains independent.
    }
  }
  function schedule() {
    hide();
    clearTimeout(timer);
    timer = setTimeout(refresh, 0);
  }
  function connect(existingClient) {
    if (!existingClient?.auth || typeof existingClient.rpc !== 'function') return;
    if (client === existingClient) return;
    hide();
    clearTimeout(timer);
    subscription?.unsubscribe();
    client = existingClient;
    const result = client.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        clearTimeout(timer);
        hide();
      } else if (['INITIAL_SESSION','SIGNED_IN','TOKEN_REFRESHED','USER_UPDATED','PASSWORD_RECOVERY'].includes(event)) {
        // Defer Supabase requests until the auth event callback has completed.
        schedule();
      }
    });
    subscription = result.data.subscription;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule, {once:true});
    else schedule();
  }
  window.addEventListener('pageshow', event => { if (event.persisted && client) schedule(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && client) schedule(); });
  window.FutureForwardNavigation = Object.freeze({connect});
})();



