// Motion (MIT) native JS: a short entry response for navigation, no perpetual reading animation.
import { animate } from 'motion/mini';

export function mountInterfaceMotion(root,type){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return()=>{};
  const targets=type==='home'?[...root.querySelectorAll('.hero-copy h1,.hero-copy>p,.hero-actions')]:[root.querySelector('.reader-heading,.page-intro')].filter(Boolean);
  const animations=targets.map((element,index)=>animate(element,{opacity:[.75,1],transform:['translateY(10px)','translateY(0px)']},{duration:.42,delay:index*.06,ease:[.22,1,.36,1]}));
  return()=>animations.forEach(animation=>animation.cancel());
}
