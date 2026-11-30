/* Inline SVG icons replace emoji glyphs so they render on every device. */
(function(){
const P={
'🎧':'<path d="M4 15v-3a8 8 0 0116 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
'🧒':'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8" fill="currentColor"/><circle cx="15" cy="10" r=".8" fill="currentColor"/><path d="M8 14.5c1.2 1.6 2.600 2.200 4 2.200s2.800-.6 4-2.200"/>',
'⏳':'<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
'🔺':'<path d="M12 4l9 16H3z"/><path d="M7.500 14h9M10 9h4"/>',
'🪨':'<path d="M4 18l2-7 5-4 6 2 3 5-2 5z"/><path d="M11 7l1 6 6 1"/>',
'🔍':'<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l6 6"/>',
'🏔':'<path d="M2 20l7-12 4 6 3-4 6 10z"/>',
'🐾':'<circle cx="7" cy="9" r="2"/><circle cx="12" cy="6" r="2"/><circle cx="17" cy="9" r="2"/><path d="M7 17c0-3 2-5 5-5s5 2 5 5c0 2-2 2-5 2s-5 0-5-2z"/>',
'🏆':'<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3M12 14v4M8 21h8M9 18h6"/>',
'🎮':'<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.500 12.500h5"/><circle cx="16" cy="11" r=".9" fill="currentColor"/><circle cx="18.500" cy="13.500" r=".9" fill="currentColor"/>',
'🧭':'<circle cx="12" cy="12" r="9"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>',
'👁':'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
'🪲':'<ellipse cx="12" cy="13" rx="5" ry="7"/><path d="M12 6v14M7 10L3 8M7 14l-4 1M17 10l4-2M17 14l4 1M9 6L7 3M15 6l2-3"/>',
'🦅':'<path d="M2 8c5 0 8 2 10 6 2-4 5-6 10-6-2 5-5 8-10 11C7 16 4 13 2 8z"/>',
'🏛':'<path d="M3 9l9-5 9 5zM5 9v9M9.500 9v9M14.500 9v9M19 9v9M3 21h18M4 18h16"/>',
'💡':'<path d="M9 18h6M10 21h4M12 3a6 6 0 00-4 10.500c.7.7 1 1.500 1 2.500h6c0-1 .3-1.800 1-2.500A6 6 0 0012 3z"/>',
'🆘':'<circle cx="12" cy="12" r="9"/><path d="M12 7v6"/><circle cx="12" cy="16.500" r=".9" fill="currentColor"/>',
'✅':'<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>'
};
const re=new RegExp('('+Object.keys(P).join('|')+')\uFE0F?','g');
const NS='http://www.w3.org/2000/svg';
function mk(k){const s=document.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class','ic');s.setAttribute('aria-hidden','true');s.setAttribute('fill','none');s.setAttribute('stroke','currentColor');s.setAttribute('stroke-width','1.8');s.setAttribute('stroke-linecap','round');s.setAttribute('stroke-linejoin','round');s.innerHTML=P[k];return s}
function walk(n){
 if(n.nodeType===3){const t=n.nodeValue;if(!re.test(t)){re.lastIndex=0;return}re.lastIndex=0;
  const f=document.createDocumentFragment();let last=0,m;while((m=re.exec(t))){f.appendChild(document.createTextNode(t.slice(last,m.index)));f.appendChild(mk(m[1]));last=m.index+m[0].length}
  f.appendChild(document.createTextNode(t.slice(last)));n.parentNode.replaceChild(f,n);return}
 if(n.nodeType===1&&!/^(SCRIPT|STYLE|SVG|TEXTAREA|INPUT)$/i.test(n.nodeName)){[...n.childNodes].forEach(walk)}
}
let busy=false;
const mo=new MutationObserver(ms=>{if(busy)return;busy=true;ms.forEach(m=>m.addedNodes.forEach(walk));busy=false});
function init(){walk(document.body);mo.observe(document.body,{childList:true,subtree:true})}
if(document.body)init();else document.addEventListener('DOMContentLoaded',init);
})();
