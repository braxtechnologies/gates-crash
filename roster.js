'use strict';

const roster = {
  rob: {name:'Rob Braxman', team:'heroes', affiliation:'Braxtech'},
  dominic: {name:'Dominic Gingras', team:'heroes', affiliation:'Braxtech'},
  linus: {name:'Linus Torvalds', team:'heroes', affiliation:'Linux'},
  phil: {name:'Phil Zimmermann', team:'heroes', affiliation:'PGP'},
  edward: {name:'Edward Snowden', team:'heroes', affiliation:'Privacy advocate'},
  richard: {name:'Richard Stallman', team:'heroes', affiliation:'GNU'},
  bill: {name:'Bill Gates', team:'bosses', affiliation:'Microsoft'},
  sam: {name:'Sam Altman', team:'bosses', affiliation:'OpenAI'},
  jensen: {name:'Jensen Huang', team:'bosses', affiliation:'NVIDIA'},
  mark: {name:'Mark Zuckerberg', team:'bosses', affiliation:'Meta'},
  jeff: {name:'Jeff Bezos', team:'bosses', affiliation:'Amazon'},
  elon: {name:'Elon Musk', team:'bosses', affiliation:'Tesla / SpaceX'}
};

function readChoice(key, valid, fallback) {
  try {
    const saved=localStorage.getItem('gates-'+key);
    if(valid.includes(saved)) return saved;
  } catch {}
  return fallback;
}
function saveChoice(key,value) {
  try {localStorage.setItem('gates-'+key,value);} catch {}
}
const lineup = {
  player:readChoice('fighter',Object.keys(roster),'rob'),
  enemy:readChoice('enemy',Object.keys(roster),'bill')
};

function makeRosterPicker(slot) {
  const section=document.querySelector('#choose-'+slot);
  const grid=section.querySelector('.portraits');
  const team=section.querySelector('.team-picker');
  const info=section.querySelector('.fighter-info');
  let previewId;
  function show() {
    const selected=lineup[slot];
    grid.replaceChildren();
    for (const [id,fighter] of Object.entries(roster)) {
      if(fighter.team!==team.value) continue;
      const card=document.createElement('button');
      card.type='button';card.className='portrait';card.dataset.id=id;
      card.setAttribute('aria-pressed',String(selected===id));
      card.setAttribute('aria-label',fighter.name);
      const portrait=document.createElement('img');
      portrait.alt='';portrait.src='assets/roster/'+id+'-portrait.webp';
      const name=document.createElement('span');name.textContent=fighter.name;
      const compact=document.createElement('span');compact.className='compact-name';compact.textContent=fighter.name.split(' ').pop();
      card.append(portrait,name,compact);
      card.onfocus=()=>showDetails(id);card.onpointerenter=()=>showDetails(id);
      card.onclick=()=>{
        lineup[slot]=id;saveChoice(slot==='player'?'fighter':'enemy',id);
        for(const button of grid.children)button.setAttribute('aria-pressed',String(button===card));
        showDetails(id);updatePilotLabels();restartFighters();showSetup(slot==='player'?'enemy':'stage');
      };
      grid.append(card);
    }
    showDetails();
  }
  function showDetails(id=lineup[slot]) {
    const fighter=roster[id],move=RosterMoves[id];
    previewId=id;
    const image=preloadRosterFighter(id);
    const paint=()=>{
      if(previewId!==id)return;
      const view=info.querySelector('canvas'),g=view.getContext('2d');
      g.clearRect(0,0,view.width,view.height);g.save();g.translate(92,126);g.scale(1.09,1.09);
      drawRosterFighter(g,{x:0,y:0,face:1,ground:true,vx:0,rosterId:id},null,0);g.restore();
    };
    if(image.complete)paint();else image.addEventListener('load',paint,{once:true});
    const photo=info.querySelector('.source-photo');
    photo.hidden=!['rob','dominic'].includes(id);
    if(!photo.hidden)photo.href=id==='rob'?'https://braxtech.net/cdn/shop/files/rob-braxman.png?v=1782826343&width=600':'https://braxtech.net/cdn/shop/files/Dominic-Gingras.png?v=1782826343&width=600';
    info.querySelector('strong').textContent=fighter.name;
    info.querySelector('.affiliation').textContent=fighter.affiliation;
    const signature=info.querySelector('.signature');
    signature.replaceChildren();
    for (const variant of move.variants) {
      const item=document.createElement('span');
      item.className='special-item';
      const icon=document.createElement('canvas');
      icon.width=variant.width;icon.height=variant.height;
      icon.setAttribute('aria-hidden','true');
      const drawIcon=()=>drawRosterShot(icon.getContext('2d'),{
        variant,x:icon.width/2,y:icon.height/2,vx:1,life:0
      });
      if(signatureShotAtlas.naturalWidth)drawIcon();
      else signatureShotAtlas.addEventListener('load',drawIcon,{once:true});
      item.append(icon,variant.name);
      signature.append(item);
    }
  }
  team.value=roster[lineup[slot]].team;
  team.onchange=()=>{show();grid.querySelector('.portrait')?.focus();};
  show();
}

function updatePilotLabels(){
  const pilotSelect=document.querySelector('#pilot');
  pilotSelect.options[0].text='Play as '+roster[lineup.player].name;
  pilotSelect.options[1].text='Play as '+roster[lineup.enemy].name;
}
