/* Current race-week presentation. Official totals already include stage points. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), P = window.ASCRL_PRESEASON;
  const el = (tag,text,cls) => {const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
  const link = name => 'drivers.html?driver='+encodeURIComponent(name);
  const date = value => new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z'));
  const today = () => new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const resultLink = e => 'preseason.html#'+P.eventId(e);
  const venues = {
    'San Diego': {file:'san-diego.jpg',alt:'Pit lane and the waterfront at Naval Base Coronado in San Diego',credit:'U.S. Navy / August Clawson',source:'https://www.dvidshub.net/image/9763674/nascar-races-naval-base-coronado'},
    'Martinsville': {file:'martinsville.jpg',alt:'Martinsville Speedway viewed from the grandstands',credit:'Jarrett Campbell · CC BY 2.0',source:'https://commons.wikimedia.org/wiki/File:Martinsville_Speedway_(4470053670).jpg',license:'https://creativecommons.org/licenses/by/2.0/'},
    'St. Pete': {file:'st-pete.jpg',alt:'An IndyCar on the street circuit in St. Petersburg',credit:'U.S. Air Force / Mariette Adams',source:'https://commons.wikimedia.org/wiki/File:Firestone_Grand_Prix_of_St._Petersburg_160313-F-GH858-086.jpg'}
  };
  function state(data,day=today()) {
    if(data.schema_version!==2||data.season!=='2026-2027 Preseason'||!Array.isArray(data.events)||!Array.isArray(data.standings))throw Error('Unexpected preseason data');
    if(data.events.some(e=>!e||!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||typeof e.track!=='string'||!Array.isArray(e.results)))throw Error('Invalid event');
    const events=data.events.slice().sort((a,b)=>a.date.localeCompare(b.date));
    const complete=P.completed(data), upcoming=events.filter(e=>!e.results.length&&!P.cancelled(e)&&e.date>=day);
    return {events,complete,upcoming,ended:events.length>0&&!upcoming.length&&events.every(e=>P.cancelled(e)||e.results.length||e.date<day)};
  }
  function picture(name){const img=el('img');img.src=window.ASCRL_DRIVER_IMAGE(name);img.alt='';img.loading='lazy';img.decoding='async';return img;}
  function person(name,cls){const a=el('a',name,cls);a.href=link(name);return a;}
  function countdown(start,now=Date.now()) {
    const remaining=start.getTime()-now;if(remaining<=0)return null;
    const m=Math.ceil(remaining/60000);return [Math.floor(m/1440),Math.floor(m%1440/60),m%60];
  }
  let timer;
  function spotlight(s) {
    const next=s.upcoming[0], photo=$('next-photo'), credit=$('next-photo-credit');
    clearInterval(timer);$('next-countdown').hidden=true;$('next-times').hidden=true;
    if(!next){
      $('next-tag').textContent='THE NEXT CHAPTER';$('next-track').textContent='More racing ahead.';
      $('next-meta').textContent='Watch for the next confirmed race announcement.';
      $('next-detail').textContent='Join Discord for upcoming dates and entry details.';
      $('next-series').textContent='ASCRL';photo.hidden=true;credit.hidden=true;
      if(s.ended)$('now-phase').textContent='Follow the league for the next confirmed race dates. Published preseason results remain below.';
      return;
    }
    $('next-track').textContent=next.track;$('next-meta').textContent=date(next.date)+' · '+next.date.slice(0,4);
    $('next-series').textContent=P.series(next)+(P.series(next)==='ORAP'?' · O’Reilly Auto Parts Series':' SERIES');
    $('next-detail').textContent='Published race-night times. Check Discord for event-specific changes and entry.';
    const venue=venues[next.track];photo.hidden=!venue;credit.hidden=!venue;
    if(venue){
      photo.src='assets/venues/'+venue.file;photo.alt=venue.alt;
      const a=el('a',venue.credit);a.href=venue.source;a.target='_blank';a.rel='noopener noreferrer';
      credit.replaceChildren(document.createTextNode('Venue photo · '),a);
      if(venue.license){const license=el('a','License');license.href=venue.license;credit.append(document.createTextNode(' · '),license);}
    }
    const start=P.greenFlag(next);
    if(start){
      $('next-times').hidden=false;$('next-green-time').dateTime=start.toISOString();$('next-qual-time').dateTime=new Date(start.getTime()-900000).toISOString();
      const update=()=>{
        const values=countdown(start);$('next-countdown').hidden=!values;
        $('next-race-status').textContent=values?'TO THE SCHEDULED GREEN FLAG':'Scheduled start has passed · Results will appear once posted.';
        if(values)for(const [i,id] of ['count-days','count-hours','count-minutes'].entries())$(id).textContent=String(values[i]).padStart(2,'0');
      };update();timer=setInterval(update,30000);
    }else $('next-race-status').textContent='Race time will be confirmed in Discord.';
  }
  function recap(event) {
    const card=el('article',null,'race-recap'), header=el('header',null,'recap-header'), title=el('div');
    title.append(el('span','LATEST RACE · '+P.series(event).toUpperCase(),'recap-eyebrow'),el('h3',event.track));
    header.append(title,el('p',date(event.date)+' · '+event.date.slice(0,4)+' · '+event.results.length+' classified drivers'));card.append(header);
    const podium=el('ol',null,'recap-podium');podium.setAttribute('aria-label','Race podium');
    for(const position of [1,2,3]){
      const row=event.results.find(r=>Number(r.position)===position), item=el('li',null,'podium-driver');item.append(el('span',String(position).padStart(2,'0'),'podium-place'));
      if(row){const a=el('a',null,'podium-portrait');a.href=link(row.driver);a.setAttribute('aria-label',row.driver+' driver profile');a.append(picture(row.driver));item.append(a);}
      const text=el('div',null,'podium-copy');text.append(el('span',position===1?'RACE WINNER':position===2?'RUNNER-UP':'THIRD PLACE','podium-label'));
      if(row)text.append(person(row.driver,'podium-name'),el('small',row.points+' TOTAL POINTS'));else text.append(el('strong','Not classified'));
      item.append(text);podium.append(item);
    }
    card.append(podium);const stages=el('div',null,'recap-stages');
    for(const n of [1,2]){
      const block=el('div'), winner=event.results.find(r=>Number(r['stage'+n+'_position'])===1);
      block.append(el('span','STAGE '+n+' WINNER'),winner?person(winner.driver):el('strong','Not posted'),el('small',winner?'10 stage points':'Awaiting the official stage finish'));stages.append(block);
    }
    const foot=el('footer',null,'recap-footer'), a=el('a','FULL RACE & STAGE RESULTS ↗','btn btn-primary');a.href=resultLink(event);
    foot.append(el('p','Total points include posted stage points and race bonuses.'),a);card.append(stages,foot);return card;
  }
  function render(data) {
    const s=state(data);spotlight(s);$('now-completed').textContent=String(s.complete.length).padStart(2,'0');$('now-remaining').textContent=String(s.upcoming.length).padStart(2,'0');
    const events=s.upcoming.slice(0,4).map((e,i)=>{const a=el('a',null,'now-event');a.href='preseason.html#preseason-dates-title';const t=el('time',date(e.date));t.dateTime=e.date;a.append(t,el('strong',e.track),el('span',P.series(e)+' SERIES','event-series'),el('small',i===0?'NEXT RACE ↗':'VIEW SCHEDULE ↗'));return a;});
    $('event-list').replaceChildren(...(events.length?events:[el('p','New race dates will appear here when announced. Follow Discord for the next opportunity to join the grid.','now-empty')]));
    const rows=data.standings.slice().sort((a,b)=>a.rank-b.rank);
    if(rows.length){
      const table=el('table',null,'points');table.setAttribute('aria-label','Current combined preseason standings');
      const head=table.createTHead().insertRow();for(const name of ['Rank','Driver','Change','Behind','Points']){const th=el('th',name);th.scope='col';head.append(th);}
      for(const row of rows.slice(0,6)){const tr=(table.tBodies[0]||table.createTBody()).insertRow();for(const [value,cls] of [[row.rank,'place'],[person(row.driver),'driver'],[P.movementCell(row.driver),'movement'],[row===rows[0]?'Leader':P.gap(rows[0],row),'gap'],[row.points,'score']]){const td=tr.insertCell();td.className=cls;td.append(value??'—');}}
      $('standings-table').replaceChildren(table);P.applyMovement(data,$('standings-table'),$('standings-comparison-note'));
      const leader=rows[0];$('leader-name').textContent=leader.driver;$('leader-profile').href=link(leader.driver);$('leader-score').replaceChildren(document.createTextNode(String(leader.points)+' '),el('span','POINTS'));
      $('leader-status').textContent=leader.starts+' starts · '+leader.wins+' wins · Official total includes stage points.';
      $('leader-photo').src=window.ASCRL_DRIVER_IMAGE(leader.driver);$('leader-photo').alt=leader.driver;$('leader-photo').hidden=false;
    }else $('standings-table').replaceChildren(el('p','The points table starts with the first published race. There is still time to join the grid.','loading'));
    const recent=s.complete.slice(-3).reverse(), cards=recent.length?[recap(recent[0])]:[el('p','The first checkered flag is still ahead. Race reports will appear here after they are published.','now-empty')];
    if(recent.length>1){const more=el('nav',null,'recent-races');more.setAttribute('aria-label','Earlier race results');for(const e of recent.slice(1)){const a=el('a');a.href=resultLink(e);a.append(el('small',date(e.date)+' · '+P.series(e)),el('strong',e.track+' ↗'),el('span','Winner · '+(e.results.find(r=>Number(r.position)===1)?.driver||'Not posted')));more.append(a);}cards.push(more);}
    $('results-grid').replaceChildren(...cards);
  }
  const feed=fetch('preseason.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Preseason unavailable');return r.json();}).then(data=>{state(data);return data;});
  feed.then(render).catch(()=>{
    for(const id of ['event-list','standings-table','results-grid'])$(id).replaceChildren(el('p','Current preseason data is temporarily unavailable. Visit the preseason hub or Discord for race updates.','now-empty'));
    $('next-tag').textContent='CALENDAR UPDATE';$('next-track').textContent='Check the preseason hub';$('next-meta').textContent='Live race details are temporarily unavailable.';
    $('leader-name').textContent='STANDINGS UNAVAILABLE';$('leader-status').textContent='Please check back for the current preseason update.';
  });
  if(window.ASCRL_POWER)window.ASCRL_POWER.load(window.ASCRL_DRIVER_IMAGE,feed);
  window.ASCRL_FRONT={state,countdown};
})();
