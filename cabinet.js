'use strict';

const setupPanel=document.querySelector('.panel');
const setupSteps=['player','enemy','stage'];
function showSetup(page,focus=true,title=''){
  finishSelect(false);setupPanel.dataset.page=page;
  const heading={player:'Choose your combatant',enemy:'Choose your enemy',stage:'Choose your arena'};
  setupPanel.querySelector('h1').textContent=title || heading[page];
  setupPanel.querySelector('.eyebrow').textContent=title?'MATCH RESULT':'MATCH SETUP';
  for(const entry of document.querySelectorAll('[data-progress]')){
    if(entry.dataset.progress===page)entry.setAttribute('aria-current','step');else entry.removeAttribute('aria-current');
  }
  document.querySelector('#previous-step').hidden=page==='player';
  document.querySelector('#menu-hint').textContent=page==='stage'?'Choose a stage or mix a layout and backdrop, then start the fight.':'Pick a portrait · D-pad to highlight · A, J or Enter to select';
  document.querySelector('#matchup-recap').textContent=roster[lineup.player].name+'  vs  '+roster[lineup.enemy].name;
  if(focus){
    const target=page==='stage'?setupPanel.querySelector('.arena-card[aria-pressed=true]')||setupPanel.querySelector('.arena-card'):
      setupPanel.querySelector('#choose-'+page+' .portrait[aria-pressed=true]') || setupPanel.querySelector('#choose-'+page+' .portrait');
    target?.focus({preventScroll:true});
  }
}
function goBack(){const index=setupSteps.indexOf(setupPanel.dataset.page);if(index>0)showSetup(setupSteps[index-1]);}
document.querySelector('#previous-step').onclick=goBack;
const fullScreenButton=document.querySelector('#cabinet-fullscreen');
if(!document.fullscreenEnabled)fullScreenButton.hidden=true;
fullScreenButton.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    if(match)canvas.focus();
  }catch{fullScreenButton.textContent='FULL SCREEN UNAVAILABLE';}
};
document.addEventListener('fullscreenchange',()=>{fullScreenButton.textContent=document.fullscreenElement?'EXIT FULL SCREEN':'FULL SCREEN';});

function visibleControls(){
  return [...setupPanel.querySelectorAll('button,select,input,summary')].filter(el=>el.getClientRects().length && !el.disabled);
}
function moveMenuFocus(dx,dy){
  const controls=visibleControls(),current=document.activeElement;
  if(!controls.includes(current)){controls[0]?.focus();return;}
  const bbox=current.getBoundingClientRect(),x=bbox.x+bbox.width/2,y=bbox.y+bbox.height/2;
  let best=null,score=Infinity;
  for(const candidate of controls){
    if(candidate===current)continue;
    const rect=candidate.getBoundingClientRect();
    const cx=rect.x+rect.width/2-x,cy=rect.y+rect.height/2-y;
    const ahead=cx*dx+cy*dy,across=Math.abs(cx*dy-cy*dx);
    if(ahead<2)continue;
    const cost=ahead+across*2.8;
    if(cost<score){best=candidate;score=cost;}
  }
  if(best)best.focus();
}
let editingSelect=null, originalIndex=0;
function finishSelect(cancel){
  if(!editingSelect)return;
  if(cancel && originalIndex!==editingSelect.selectedIndex){
    editingSelect.selectedIndex=originalIndex;
    editingSelect.dispatchEvent(new Event('change'));
  }
  delete editingSelect.dataset.adjust;
  editingSelect=null;
}
function menuAction(key){
  const el=document.activeElement;
  if(editingSelect && el!==editingSelect)finishSelect(false);
  if(editingSelect){
    if(key==='confirm'||key==='back'){finishSelect(key==='back');return;}
    const direction=(key==='left'||key==='up')?-1:1;
    editingSelect.selectedIndex=(editingSelect.selectedIndex+direction+editingSelect.length)%editingSelect.length;
    editingSelect.dispatchEvent(new Event('change'));return;
  }
  if(key==='confirm'){
    if(el?.tagName==='SELECT'){editingSelect=el;originalIndex=el.selectedIndex;el.dataset.adjust='true';}
    else if(visibleControls().includes(el))el.click();
    else visibleControls()[0]?.focus();
  }else if(key==='back'){
    if(document.activeElement?.closest('details[open]'))setupPanel.querySelector('details').open=false;
    goBack();
  }else{
    const vectors={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
    moveMenuFocus(...vectors[key]);
  }
}
let menuPadReady=false, lastMenuPad={};
function pollCabinetMenu(){
  const pad=Array.from(navigator.getGamepads?.()||[]).find(Boolean);
  if(!pad){menuPadReady=false;return;}
  const btn=n=>!!pad.buttons[n]?.pressed;
  const keys={up:btn(12)||pad.axes[1]<-.55,down:btn(13)||pad.axes[1]>.55,
    left:btn(14)||pad.axes[0]<-.55,right:btn(15)||pad.axes[0]>.55,
    confirm:btn(0),back:btn(1),start:btn(9)};
  if(menuPadReady){
    for(const key of Object.keys(keys)){
      if(!keys[key]||lastMenuPad[key])continue;
      if(key==='start'){
        finishSelect(false);
        if(setupPanel.dataset.page==='stage')start.click();
        else if(document.activeElement?.classList.contains('portrait'))document.activeElement.click();
        else setupPanel.querySelector('#choose-'+setupPanel.dataset.page+' .portrait')?.click();
      }
      else menuAction(key);
      break;
    }
  }
  lastMenuPad=keys;menuPadReady=true;
}
window.addEventListener('keydown',e=>{
  if(match||rebinding||e.ctrlKey||e.altKey||e.metaKey)return;
  const key={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyJ:'confirm',KeyK:'back',Escape:'back'}[e.code];
  if(!key)return;
  // A native select and Tab remain available to keyboard and assistive-technology users.
  if(e.target?.tagName==='SELECT' && e.code.startsWith('Arrow') && !editingSelect)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat)menuAction(key);
});
