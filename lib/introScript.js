// Runs in <head> before first paint (see app/layout.jsx). The first visit in a browser tab marks the
// intro as seen; repeat visits, or people who prefer reduced motion, get the `cb-skip-intro` class on
// <html>, which hides the server-rendered intro overlay so it never flashes.
export const INTRO_HEAD_SCRIPT =
  "try{var k='callbox-idea-lab:intro-seen',d=document.documentElement;" +
  "if(sessionStorage.getItem(k)==='1'||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){d.classList.add('cb-skip-intro')}" +
  "else{sessionStorage.setItem(k,'1')}}catch(e){}";
