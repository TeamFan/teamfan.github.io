(() => {
  'use strict';
  const $ = (sel, scope=document) => scope.querySelector(sel);
  const html=document.documentElement;
  const theme=$('#theme');
  const syncLabel=()=>{
    const label=html.dataset.theme==='dark' ? 'Switch to light theme' : 'Switch to dark theme';
    theme.setAttribute('aria-label', label);
    theme.title=label;
  };
  syncLabel();
  theme.addEventListener('click',()=>{
    const next=html.dataset.theme==='dark' ? 'light':'dark';
    html.dataset.theme=next;
    try{localStorage.setItem('xy-theme',next)}catch(_){}
    syncLabel();
    document.dispatchEvent(new Event('themechange'));
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',e=>{
    try{if(localStorage.getItem('xy-theme'))return}catch(_){}
    html.dataset.theme=e.matches?'dark':'light';
    syncLabel();
    document.dispatchEvent(new Event('themechange'));
  });
  const nav=$('#menu');
  const toggle=$('#nav-toggle');
  function showMenu(open){
    nav.classList.toggle('open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
  }
  toggle.addEventListener('click',event=>{
    const open=!nav.classList.contains('open');
    showMenu(open);
    if(open&&event.detail===0)nav.querySelector('a').focus();
  });
  document.addEventListener('click',e=>{
    if(!toggle.contains(e.target))showMenu(false);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&nav.classList.contains('open')){
      showMenu(false);toggle.focus();
    }
  });
  document.addEventListener('focusin', e=>{
    if(!nav.contains(e.target)&&!toggle.contains(e.target))showMenu(false);
  });
  const currentLinks=Array.from(nav.querySelectorAll('a'));
  const isHome=!!$('#about');
  let pending=false,selected;
  function markLocation(){
    pending=false;
    let index=isHome?0:2;
    const foot=$('#contact').getBoundingClientRect();
    if(isHome&&window.scrollY>15&&$('#research').getBoundingClientRect().top<window.innerHeight*.34)index=1;
    if(window.scrollY>30 && (foot.top<window.innerHeight*.58||foot.bottom<=window.innerHeight+2) &&
      (isHome||location.hash==='#contact'||document.body.scrollHeight>window.innerHeight*1.45))index=3;
    if(isHome && location.hash==='#research' && Math.abs($('#research').getBoundingClientRect().top-parseFloat(getComputedStyle(html).scrollPaddingTop))<3)index=1;
    if(selected===index)return;
    currentLinks.forEach((el,n)=>{
      if(index===n)el.setAttribute('aria-current',index===2?'page':'location');
      else el.removeAttribute('aria-current');
    });
    selected=index;
  }
  function queueLocation(){if(!pending){pending=true;requestAnimationFrame(markLocation)}}
  window.addEventListener('scroll',queueLocation,{passive:true});
  window.addEventListener('resize',queueLocation);
  markLocation();

  // Use stable public addresses for links copied from previews and filtered lists.
  const canonical=$('link[rel="canonical"]').href;
  const notice=$('.notice');
  function announce(message,box=notice){
    clearTimeout(box.timer);
    box.textContent=message;
    box.timer=setTimeout(()=>{box.textContent=''},2100);
  }
  async function copy(value){
    try{
      await navigator.clipboard.writeText(value);
      return true;
    }catch(_){
      const previous=document.activeElement;
      const field=document.createElement('textarea');
      field.style.cssText='position:fixed;left:-8000px;top:0;opacity:0;font-size:16px';
      field.readOnly=true;
      field.value=value;
      ($('dialog[open]')||document.body).append(field);
      field.select();
      let copied=false;
      try{copied=document.execCommand('copy')}catch(_){}
      field.remove();
      previous?.focus({preventScroll:true});
      return copied;
    }
  }
  $('#copy-email').addEventListener('click',async()=>{
    const link=$('.address a');
    const done=await copy(link.textContent);
    announce(done?'Copied':'Select the email to copy it',$('.address .copy-status'));
  });
  document.querySelectorAll('.copy-link').forEach(button=>{
    button.addEventListener('click',async()=>{
      const box=button.closest('dialog');
      const target=box?studyURL(box).href:canonical+'#'+button.dataset.anchor;
      if(!(await copy(target))){
        window.prompt('Copy this link',target);
        return;
      }
      clearTimeout(button.timer);
      button.classList.add('copied');
      if(box)announce('Link copied',$('.feedback',box));
      else announce('Link copied');
      button.timer=setTimeout(()=>button.classList.remove('copied'),2100);
    });
  });

  const search=$('#search');
  function focusSearch(){
    if(search){
      search.focus({preventScroll:true});
      if(search.getBoundingClientRect().top<parseFloat(getComputedStyle(html).scrollPaddingTop))window.scrollTo({top:0,behavior:'instant'});
      search.select();
    }else location.assign('archive.html#search');
  }
  document.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.isComposing||event.ctrlKey||event.metaKey||event.altKey||
       event.target.isContentEditable||event.target.closest('dialog,input,textarea,select'))return;
    if(event.key==='/'){event.preventDefault();focusSearch()}
  });
  if(search){
    $('.find-work').addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      focusSearch();
    });
  }

  // Open a study in place. Each one also has its own shareable fragment.
  const studies=[...document.querySelectorAll('dialog.study')];
  const homeTitle=document.title;
  const series=$('#dispatch-series');
  const records=series?JSON.parse(series.textContent):[];
  function studyURL(box,base=canonical){
    const url=new URL(base);
    url.searchParams.delete('view');
    url.searchParams.delete('month');
    url.hash=box?box.id:'research';
    if(box){
      const panel=$('figure:not([hidden])',box);
      const slider=$('.pick-month',panel);
      if(panel.dataset.result)url.searchParams.set('view',panel.dataset.result);
      if(slider && slider.value!==slider.defaultValue)url.searchParams.set('month',records[slider.valueAsNumber][0]);
    }
    return url;
  }
  function updateStudyURL(box){
    if(!box.open)return;
    const url=studyURL(box,location.href);
    if(url.href!==location.href){
      try{history.replaceState(history.state,'',url)}catch(_){}
    }
  }
  function selectFigure(box,result,period){
    const panels=[...box.querySelectorAll('figure')];
    const chosen=panels.find(e=>e.dataset.result===result)||panels[0];
    for(const panel of panels){
      const active=panel===chosen;
      $('[aria-controls="'+panel.id+'"]',box).setAttribute('aria-pressed',String(active));
      panel.hidden=!active;
      const input=$('.pick-month',panel);
      if(input&&period!==undefined){
        const index=active?records.findIndex(row=>row[0]===period):-1;
        input.value=index<0?input.defaultValue:String(index);
        input.dispatchEvent(new Event('input'));
      }
    }
  }
  function showStudy(box){
    if(!box||box.open)return;
    for(const other of studies)if(other.open)other.close();
    const params=new URL(location.href).searchParams;
    $('.feedback',box).textContent='';
    $('.copy-link',box).classList.remove('copied');
    selectFigure(box,params.get('view'),params.get('month'));
    document.title=box.dataset.title+' · Xiangyu Luo';
    box.showModal();
    box.scrollTop=0;
  }
  function restoreStudy(event){
    const box=studies.find(el=>'#'+el.id===location.hash);
    if(box){
      const trigger=$('[aria-controls="'+box.id+'"]');
      if(trigger&&!box.open){
        trigger.focus({preventScroll:true});
        if(trigger.getBoundingClientRect().top>=window.innerHeight)
          trigger.scrollIntoView({block:'center',behavior:'instant'});
      }
      showStudy(box);
    }else{
      for(const dialog of studies)if(dialog.open)dialog.close();
      document.title=homeTitle;
      // Returning to an anchor can move focus to the body after native dialog dismissal.
      if(event?.oldURL && document.activeElement===document.body){
        const previous=studies.find(el=>'#'+el.id===new URL(event.oldURL).hash);
        if(previous)$('[aria-controls="'+previous.id+'"]')?.focus({preventScroll:true});
      }
    }
  }
  for(const box of studies){
    const feedback=document.createElement('span');
    feedback.className='feedback';
    feedback.setAttribute('role','status');
    $('.copy-link',box).before(feedback);
    const discuss=$('.discuss',box);
    discuss.addEventListener('click',()=>{
      const topic=encodeURIComponent(box.dataset.title);
      const body=encodeURIComponent('\r\n\r\n'+studyURL(box).href);
      discuss.href='mailto:'+$('.address a').textContent+'?subject='+topic+'&body='+body;
    });
    const close=$('.close-study',box);
    box.addEventListener('focus',()=>close.focus({preventScroll:true}));
    close.addEventListener('click',dismiss);
    box.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
    box.addEventListener('click',event=>{
      const r=box.getBoundingClientRect();
      if(event.target===box&&(event.clientX<r.left||event.clientX>r.right||
         event.clientY<r.top||event.clientY>r.bottom))dismiss();
    });
    // Only a deliberate dismissal should navigate. A Back/Forward traversal can
    // deliver a queued native 'close' event after another study has already opened.
    function dismiss(){
      if(!box.open)return;
      box.close();
      document.title=homeTitle;
      if(location.hash!=='#'+box.id)return;
      if(history.state?.fromStudy===box.id)history.back();
      else {
        try{history.replaceState(null,'',studyURL(null,location.href))}catch(_){}
        const source=$('[aria-controls="'+box.id+'"]');
        source?.focus({preventScroll:true});
        (source?.closest('.feature')||$('#research')).scrollIntoView({block:'center',behavior:'instant'});
      }
    }
    box.querySelectorAll('[data-exhibit]').forEach(button=>button.addEventListener('click',()=>{
      const figure=document.getElementById(button.getAttribute('aria-controls'));
      selectFigure(box,figure.dataset.result);
      updateStudyURL(box);
    }));
  }
  document.querySelectorAll('.expand').forEach(trigger=>{
    const box=document.getElementById(trigger.getAttribute('aria-controls'));
    trigger.addEventListener('click',()=>{
      if(location.hash!=='#'+box.id){
        try{history.pushState({fromStudy:box.id},'','#'+box.id)}catch(_){}
      }
      showStudy(box);
    });
  });

  // No network request or raw records are needed to inspect a month.
  if(records.length){
    const label=new Intl.DateTimeFormat('en',{month:'short',year:'numeric',timeZone:'UTC'});
    for(const panel of document.querySelectorAll('.monthly')){
      const losses=panel.dataset.measure==='losses';
      const input=$('.pick-month',panel);
      const values=records.map(([,days,savings,worse])=>losses?worse/days*100:savings);
      const top=Math.ceil(Math.max(...values));
      const columns=$('.columns',panel);
      const bars=values.map(n=>{
        const bar=document.createElement('span');
        bar.style.height=n/top*100+'%';
        columns.append(bar);
        return bar;
      });
      input.max=records.length-1;
      function display(){
        const k=input.valueAsNumber;
        const [period,days,savings,worse]=records[k];
        const month=label.format(new Date(period+'-01T00:00:00Z'));
        const quantity=losses?(worse+' of '+days+' days · '+values[k].toFixed(1)+'%'):
          savings.toFixed(2)+' kg CO₂/MWh';
        $('.month',panel).textContent=month;
        $('.value',panel).textContent=quantity;
        input.setAttribute('aria-valuetext',month+', '+quantity);
        bars.forEach((bar,i)=>bar.classList.toggle('active',i===k));
      }
      function pick(event){
        const rect=columns.getBoundingClientRect();
        const pos=Math.floor((event.clientX-rect.left)/rect.width*records.length);
        input.valueAsNumber=Math.min(records.length-1,Math.max(0,pos));
        display();
      }
      input.addEventListener('input',display);
      input.addEventListener('pointermove',event=>{
        if(event.pointerType==='mouse'||event.buttons===1)pick(event);
      });
      const sync=()=>updateStudyURL(panel.closest('dialog'));
      input.addEventListener('change',sync);
      input.addEventListener('click',event=>{if(event.detail){pick(event);sync()}});
      display();
    }
  }
  if(studies.length){
    restoreStudy();
    window.addEventListener('hashchange',restoreStudy);
    window.addEventListener('pageshow',restoreStudy);
  }

  if(search){
    const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
      .replace(/[–—‑\-/&+_,·]/g,' ').replace(/\s+/g,' ').trim();
    const subjects=[...document.querySelectorAll('[data-filter]')];
    const kind=$('#kind'),compact=$('#compact'),archive=$('.archive'),toolbar=$('.search-tools');
    const works=[...document.querySelectorAll('.archive-item')].map(item=>{
      const area=item.dataset.topics,type=item.dataset.kind;
      const topic=subjects.find(b=>b.dataset.filter===area);
      const text=clean([item.id,item.dataset.terms,$('.wide-name',topic).textContent,'Xiangyu Luo 罗翔宇',
        $('.when span',item).textContent,$('.work-info .label',item).textContent,
        $('.work-info h2',item).textContent,$('.work-info p',item).textContent].join(' '));
      const aliases=[];
      if(area==='learning'||text.includes('machine learning'))aliases.push('ml artificial intelligence ai');
      if(area==='decisions')aliases.push('operations research or decision making');
      if(text.includes('explainable'))aliases.push('explainability interpretable');
      if(item.id==='carbon')aliases.push('DK1 DK2 denmark forecast CO2 CO₂');
      const all=clean(text+' '+aliases.join(' '));
      return {item,area,type,all,words:new Set(all.split(/[^a-z0-9]+/))};
    });
    let selected='all';
    function reflect(){
      const url=new URL(location.href);
      const fields={area:selected==='all'?'':selected,type:kind.value==='all'?'':kind.value,q:search.value.trim()};
      for(const [key,value] of Object.entries(fields)){
        if(value)url.searchParams.set(key,value);
        else url.searchParams.delete(key);
      }
      url.hash='';
      try{history.replaceState(null,'',url)}catch(_){}
    }
    function filter(){
      const terms=clean(search.value).split(' ');
      let visible=0;
      for(const w of works){
        const match=(selected==='all'||w.area===selected) &&
          (kind.value==='all'||w.type===kind.value) &&
          terms.every(q=>['ai','ml','or','xai'].includes(q)?w.words.has(q):w.all.includes(q));
        w.item.hidden=!match;
        if(match)visible++;
      }
      subjects.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===selected)));
      $('#empty').hidden=visible>0;
      $('#count').textContent=visible+(visible===1?' work':' works');
      queueLocation();
    }
    function apply(){
      const top=toolbar.getBoundingClientRect().top;
      const offset=$('.header-row').clientHeight;
      const pinned=top<=offset+1;
      filter();
      reflect();
      if(pinned){
        // A sticky toolbar has no reliable scroll target. Align the first result below it.
        const first=works.find(w=>!w.item.hidden)?.item||$('#empty');
        const anchor=first.getBoundingClientRect().top+window.scrollY;
        window.scrollTo({top:anchor-offset-toolbar.offsetHeight-4,behavior:'instant'});
      }
    }
    function restore(){
      const params=new URL(location.href).searchParams;
      selected=subjects.some(b=>b.dataset.filter===params.get('area'))?params.get('area'):'all';
      kind.value=Array.from(kind.options).some(o=>o.value===params.get('type'))?params.get('type'):'all';
      search.value=params.get('q')||'';
      const target=works.find(w=>'#'+w.item.id===location.hash);
      if(target){selected='all';kind.value='all';search.value=''}
      filter();
      if(location.hash==='#search')focusSearch();
    }
    function setCompact(active){
      compact.setAttribute('aria-pressed',String(active));
      compact.title=active?'Show summaries':'Compact view';
      archive.classList.toggle('is-compact',active);
    }
    compact.addEventListener('click',()=>{
      const active=compact.getAttribute('aria-pressed')!=='true';
      const current=works.find(w=>!w.item.hidden&&w.item.getBoundingClientRect().bottom>toolbar.getBoundingClientRect().bottom+40);
      const offset=current?.item.getBoundingClientRect().top;
      setCompact(active);
      if(current)window.scrollBy({top:current.item.getBoundingClientRect().top-offset,behavior:'instant'});
      try{localStorage.setItem('xy-compact',String(active))}catch(_){}
      queueLocation();
    });
    subjects.forEach(b=>b.addEventListener('click',()=>{selected=b.dataset.filter;apply()}));
    kind.addEventListener('change',apply);
    search.addEventListener('input',apply);
    search.addEventListener('keydown',event=>{
      if(event.key==='Escape'){
        event.preventDefault();
        if(search.value){search.value='';apply()}else search.blur();
      }
    });
    $('#reset').addEventListener('click',()=>{
      selected='all';search.value='';kind.value='all';apply();focusSearch();
    });
    try{setCompact(localStorage.getItem('xy-compact')==='true')}catch(_){}
    restore();
    window.addEventListener('popstate',restore);
    window.addEventListener('pageshow',e=>{if(e.persisted)restore()});
  }
})();
