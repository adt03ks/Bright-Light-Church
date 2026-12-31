window.BLC_SUPABASE_URL =
  "https://rockplrgevprthgnodej.supabase.co";

window.BLC_SUPABASE_ANON_KEY =
  "sb_publishable_Un3aMaMJzVTghv3QiJbJzg_Edko16I6";
/* Bright Light Church — Global Icons */

(() => {
  if (document.querySelector(
    'script[data-blc-site-icons]'
  )) return;

  const script = document.createElement('script');

  script.src = '/site-icons.js?v=1';
  script.setAttribute('data-blc-site-icons', '');
  document.head.appendChild(script);
})();
