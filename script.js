document.getElementById('year').textContent=new Date().getFullYear();const menu=document.querySelector('.menu-toggle');const nav=document.getElementById('main-nav');if(menu&&nav){menu.addEventListener('click',()=>{let open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));menu.textContent=open?'✕':'☰'})}document.querySelectorAll('[data-image]').forEach(el=>{const path=el.dataset.image;const probe=new Image();probe.onload=()=>{el.style.backgroundImage=`url("${path}")`;el.classList.add('image-loaded')};probe.src=path});const hero=document.querySelector('[data-video]');if(hero){const v=document.createElement('video');v.autoplay=true;v.loop=true;v.muted=true;v.playsInline=true;v.setAttribute('aria-hidden','true');v.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover';v.src=hero.dataset.video;v.addEventListener('loadeddata',()=>{hero.prepend(v);hero.style.opacity='1'});v.load()}
/* Bright Light Church — Global Navigation and Footer */
(() => {
  if (/\/(membership|admin|staff)(\/|$)/i.test(location.pathname)) return;

  if (!document.querySelector('link[href="/global-site.css"]')) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/global-site.css';
    document.head.append(css);
  }

  if (!document.querySelector('script[src="/global-site.js"]')) {
    const script = document.createElement('script');
    script.src = '/global-site.js';
    script.defer = true;
    document.head.append(script);
  }
})();
