// Circle-reveal approach adapted from Magic UI Animated Theme Toggler (MIT).
// Rewritten for Vanilla JS, two explicit buttons, and existing Three/Mermaid state.
// Original: github.com/magicuidesign/magicui/apps/www/registry/magicui/animated-theme-toggler.tsx
// Copyright (c) Magic UI. License is distributed in public/licenses/MagicUI-LICENSE.txt.

export const currentTheme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
const symbols = {
  light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  dark:'<path d="M20.5 13.5A8.7 8.7 0 0 1 10.5 3a9 9 0 1 0 10 10.5Z"/>',
};
export function themeControlsMarkup(){
  return `<div class="theme-switch" role="group" aria-label="网站皮肤"><span class="theme-switch-thumb" aria-hidden="true"></span>${['light','dark'].map(theme=>`<button type="button" data-set-theme="${theme}" aria-label="切换到${theme==='light'?'浅色':'深色'}皮肤" aria-pressed="${currentTheme()===theme}" title="${theme==='light'?'浅色':'深色'}皮肤"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[theme]}</svg><span>${theme==='light'?'浅色':'深色'}</span></button>`).join('')}</div><span class="theme-announcement" role="status" aria-live="polite"></span>`;
}
export function mountThemeControls(root){
  let switching=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function apply(theme,persist=true){
    document.documentElement.dataset.theme=theme;
    document.documentElement.style.colorScheme=theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='light'?'#f7fafb':'#080d12');
    root.querySelectorAll('[data-set-theme]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.setTheme===theme)));
    root.querySelector('.theme-announcement').textContent=`已切换到${theme==='light'?'浅色':'深色'}皮肤`;
    if(persist)try{localStorage.setItem('minimind-theme',theme);}catch{}
    window.dispatchEvent(new CustomEvent('minimind:themechange',{detail:{theme}}));
  }
  async function choose(event){
    const button=event.target.closest('[data-set-theme]');
    if(!button||switching||button.dataset.setTheme===currentTheme())return;
    const next=button.dataset.setTheme;
    if(!document.startViewTransition||reduced.matches){apply(next);return;}
    switching=true;
    const rect=button.getBoundingClientRect(),w=innerWidth,h=innerHeight;
    const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
    const r=Math.hypot(Math.max(x,w-x),Math.max(y,h-y));
    const at=`${x/w*100}% ${y/h*100}%`;
    const radius=r/(Math.hypot(w,h)/Math.SQRT2)*100;
    const from=`circle(0% at ${at})`,to=`circle(${radius}% at ${at})`;
    const doc=document.documentElement;
    doc.dataset.themeTransition='active';doc.style.setProperty('--theme-clip-from',from);
    let transition,animation;
    try{
      transition=document.startViewTransition(()=>apply(next));
      await transition.ready;
      animation=doc.animate({clipPath:[from,to]},{duration:650,easing:'cubic-bezier(.4,0,.2,1)',fill:'forwards',pseudoElement:'::view-transition-new(root)'});
      await animation.finished;
    }catch{if(currentTheme()!==next)apply(next);}
    finally{
      transition?.skipTransition();animation?.cancel();
      delete doc.dataset.themeTransition;doc.style.removeProperty('--theme-clip-from');switching=false;
    }
  }
  function storage(event){if(event.key==='minimind-theme'&&(event.newValue==='light'||event.newValue==='dark'))apply(event.newValue,false);}
  root.addEventListener('click',choose);window.addEventListener('storage',storage);
  return ()=>{root.removeEventListener('click',choose);window.removeEventListener('storage',storage);};
}
