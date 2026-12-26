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
    if(window.scrollY>30 && (foot.top<window.innerHeight*.58||foot.bottom<=window.innerHeight+2))index=3;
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
  // Keep the text accessible even when clipboard access is unavailable.
  async function copy(value, node, status){
    let copied=false;
    try{
      await navigator.clipboard.writeText(value);
      copied=true;
    }catch(_){
      const range=document.createRange();
      range.selectNodeContents(node);
      const selection=window.getSelection();
      selection.removeAllRanges();selection.addRange(range);
      try{copied=document.execCommand('copy')}catch(_){}
      if(copied)selection.removeAllRanges();
    }
    status.textContent=copied?'Copied':'Text selected. Use Copy.';
    clearTimeout(status.timer);
    status.timer=setTimeout(()=>status.textContent='',2400);
  }
  $('#copy-email').addEventListener('click',()=>{
    const link=$('.address a');
    copy(link.textContent,link,$('.address .copy-status'));
  });
  // Study cards and citation windows use the browser's native focus handling.
  document.querySelectorAll('dialog').forEach(box=>{
    box.addEventListener('click',e=>{
      const rect=box.getBoundingClientRect();
      if(e.target===box&&(e.clientX<rect.left||e.clientX>rect.right||
        e.clientY<rect.top||e.clientY>rect.bottom))box.close();
    });
  });
  document.querySelectorAll('.expand').forEach(trigger=>{
    const detail=document.getElementById(trigger.getAttribute('aria-controls'));
    trigger.addEventListener('click',()=>{detail.showModal();detail.scrollTop=0});
    $('.close-study',detail).addEventListener('click',()=>detail.close());
  });
  const search=$('#search');
  if(search){
    const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—‑]/g,'-');
    const subjects=[...document.querySelectorAll('[data-filter]')];
    const works=[...document.querySelectorAll('.archive-item')].map(item=>{
      const groups=item.dataset.topics.split(' ');
      const topics=subjects.filter(b=>groups.includes(b.dataset.filter)).map(b=>$('.wide-name',b).textContent);
      const text=clean([item.id,item.dataset.terms,topics.join(' '),'Xiangyu Luo 罗翔宇',item.querySelector('.when').textContent,item.querySelector('.work-info').textContent].join(' '));
      const aliases=[];
      if(groups.includes('learning')||text.includes('machine learning'))aliases.push('ml artificial intelligence ai');
      if(groups.includes('decisions'))aliases.push('operations research or decision making');
      if(text.includes('explainable'))aliases.push('explainability interpretable');
      const searchable=text+' '+aliases.join(' ');
      const words=new Set(searchable.split(/[^a-z0-9]+/));
      return {item,groups,text:searchable,words};
    });
    const url = new URL(window.location.href);
    const initialArea = url.searchParams.get('area');
    let selected=subjects.some(el=>el.dataset.filter===initialArea)?initialArea:'all';
    function rememberFilter(){
      const next = new URL(window.location.href);
      if(selected==='all')next.searchParams.delete('area');
      else next.searchParams.set('area',selected);
      if(next.hash && next.hash!=='#contact')next.hash='';
      try{history.replaceState(null,'',next)}catch(_){}
    }
    function filter(){
      const query=clean(search.value).trim().split(/[\s&+,]+/);
      let visible=0;
      for(const w of works){
        const match=(selected==='all'||w.groups.includes(selected))&&query.every(word=>
          ['ai','ml','or','xai'].includes(word)?w.words.has(word):w.text.includes(word));
        w.item.hidden=!match;
        if(match)visible++;
      }
      subjects.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===selected)));
      $('#empty').hidden=visible>0;
      $('#count').textContent=visible+(visible===1?' work':' works');
      queueLocation();
    }
    subjects.forEach(b=>b.addEventListener('click',()=>{
      selected=b.dataset.filter;filter();rememberFilter();
    }));
    search.addEventListener('input',filter);
    $('#reset').addEventListener('click',()=>{
      selected='all';search.value='';filter();rememberFilter();search.focus();
    });
    filter();
  }
  const dialog=$('#cite-dialog');
  if(dialog){
    const text=$('#citation');
    document.querySelectorAll('.cite').forEach(btn=>{
      btn.addEventListener('click',()=>{
        text.textContent=$('template',btn.closest('article')).content.textContent.trim();
        $('.copy-status',dialog).textContent='';
        dialog.showModal();
      });
    });
    $('#close-cite').addEventListener('click',()=>dialog.close());
    $('#copy-cite').addEventListener('click',()=>copy(text.textContent,text,$('.copy-status',dialog)));
  }
})();
