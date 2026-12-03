(function(){
  'use strict';
  const D=window.HKU_DATA||{meta:{},classes:[]},C=window.HKUCore,$=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const storageKey=document.body.dataset.storageKey||'hku-sem2-favorites';
  let initial={};try{initial=JSON.parse(decodeURIComponent(location.hash.slice(1)))}catch(e){}
  let savedFav=[];try{savedFav=JSON.parse(localStorage.getItem(storageKey)||'[]')}catch(e){}
  const mobile=matchMedia('(max-width:760px)').matches;
  const splitLayout=matchMedia('(min-width:761px) and (min-height:480px)');
  const filterPane=$('filter-pane'),calendarPane=$('calendar-pane');
  let state=C.normalizeState(initial,D.classes,{view:mobile?'agenda':'month',favorites:savedFav,filtersOpen:!mobile});
  let active=-1,searchItems=[];
  function scrollPositions(){
    return {scroll:scrollY,filterScroll:filterPane.scrollTop,calendarScroll:calendarPane.scrollTop};
  }
  function restorePositions(position){
    scrollTo(0,position.scroll);
    filterPane.scrollTop=position.filterScroll;
    calendarPane.scrollTop=position.calendarScroll;
  }
  // The shared title and search scroll away before the active pane scrolls down.
  // On the way back up, the active pane reaches its own top first.
  function scrollAcrossHeader(pane,delta){
    const page=document.scrollingElement;
    if(delta>0&&page.scrollTop<page.scrollHeight-page.clientHeight){
      const before=page.scrollTop;
      page.scrollTop+=delta;
      pane.scrollTop+=Math.max(0,delta-(page.scrollTop-before));
      return true;
    }
    if(delta<0&&page.scrollTop>0&&-delta>pane.scrollTop){
      const remaining=delta+pane.scrollTop;
      pane.scrollTop=0;
      page.scrollTop+=remaining;
      return true;
    }
    return false;
  }
  for(const pane of [filterPane,calendarPane]){
    pane.addEventListener('wheel',event=>{
      if(!splitLayout.matches||!event.cancelable||event.ctrlKey||event.metaKey||event.shiftKey)return;
      const unit=event.deltaMode===1?16:event.deltaMode===2?pane.clientHeight:1;
      if(Math.abs(event.deltaY)<=Math.abs(event.deltaX))return;
      if(scrollAcrossHeader(pane,event.deltaY*unit))event.preventDefault();
    },{passive:false});
    pane.addEventListener('keydown',event=>{
      if(!splitLayout.matches||event.target!==pane||event.altKey||event.ctrlKey||event.metaKey)return;
      if(event.key==='Home'){
        pane.scrollTop=0;
        scrollTo(0,0);
        event.preventDefault();
      }else if(event.key==='PageDown'||event.key==='PageUp'){
        const delta=(event.key==='PageDown'?1:-1)*pane.clientHeight;
        if(scrollAcrossHeader(pane,delta))event.preventDefault();
      }
    });
  }
  function encoded(){return encodeURIComponent(JSON.stringify({...state,...scrollPositions()}));}
  function persist(){try{localStorage.setItem(storageKey,JSON.stringify(state.favorites))}catch(e){}try{history.replaceState(null,'','#'+encoded())}catch(e){}}
  function href(c){return 'classes/'+encodeURIComponent(String(c.id))+'.html#'+encoded();}
  function siteLabel(c){return C.siteLabels[c.site]||'地区待核实';}
  function siteBadge(c){return '<span class="badge campus">'+esc(siteLabel(c))+'</span>';}
  function badge(c){return '<span class="badge '+(c.writtenExam==='待确认'?'unknown':c.writtenExam==='有'?'yes':'')+'">笔试状态 · '+esc(c.writtenExam||'待确认')+'</span>';}
  function eventTime(s){if(!s)return '课次待核实';const day=C.weekday(s.date);const kind=s.kind==='class'?'上课':s.kind==='exam'?'考试':s.kind==='assessment'?'考核':'其他安排';return day+' · '+kind+(s.name?' · '+s.name:'')+' · '+(s.deadline?'截止 '+s.deadline:s.start?(s.start+'–'+(s.end||'结束待定')):'时间待定');}
  function portalAssessmentBadge(c){const items=c.portalAssessments||[];return items.length?'<span class="badge">门户备注：'+esc(items.map(item=>item.name).join('、'))+'</span>':'';}
  function card(c,s,pending){return '<a class="card '+(s&&s.kind!=='class'?'assessment-card':'')+'" data-course="'+esc(c.id)+'" href="'+esc(href(c))+'"><strong>'+esc(c.code)+'</strong><span class="name">'+esc(c.name)+'</span>'+siteBadge(c)+badge(c)+portalAssessmentBadge(c)+(pending?'<span class="badge unknown">待核实</span>':'')+'<div class="time">'+esc(eventTime(s))+'</div><div class="range">班别 '+esc(C.dateLabel(c.startDate))+' 至 '+esc(C.dateLabel(c.endDate))+'</div></a>';}
  document.addEventListener('click',e=>{const a=e.target.closest('a[data-course]');if(!a)return;persist();const c=D.classes.find(x=>String(x.id)===a.dataset.course);if(c)a.href=href(c);});
  function loadControls(){
    $('duration').value=state.maxDays; $('duration-label').textContent=Number(state.maxDays)?state.maxDays+' 天以内':'不限';
    for(const k of ['site','teacher','direction','type','exam','lessonMatch'])$(k).value=state[k];
    for(const k of ['days','slots'])$(k).querySelectorAll('input').forEach(el=>el.checked=state[k].includes(el.value));
    $('only-favorites').checked=state.onlyFavorites;$('show-favorite-calendar').setAttribute('aria-pressed',String(state.onlyFavorites));$('search').value=state.q;
  }
  function renderCoverage(){const m=D.meta,ok=m.status==='complete';if(m.status==='synthetic-test-only'){$('coverage').innerHTML='<div class="notice demo-banner"><strong>交互演示 · 全部为模拟数据</strong><p>用于检查搜索、筛选、收藏、考核日期和时间冲突，不代表任何真实课程或考核安排。</p><a href="../calendar.html">返回正式日历</a></div>';return;}$('coverage').innerHTML='<div class="'+(ok?'panel':'notice')+'"><strong>'+(ok?'官方数据已采集':'官方资料采集中')+'</strong><p>目标范围：'+esc(m.academicYear)+' · Sem 2 · '+esc((m.locations||m.filters?.location||[m.location]).filter(Boolean).join(' + '))+'；隐藏报名已关闭班别，显示选修课。</p><p>采集时间（HKT）：'+esc(m.collectedAt||'尚无成功采集')+' · 已核对官方范围 '+esc((m.filters?.location||[]).join(' + ')||'待核实')+'：'+esc(m.portalFilteredCount??'未核对')+' / '+esc(m.portalTotalCount??'未核对')+' · 已采集 '+D.classes.length+' 个班别'+(m.public?'':(' · 本地大纲 '+D.classes.filter(c=>c.outline?.localPath).length+' 份'))+'</p><p>'+Object.entries(C.siteLabels).map(([site,label])=>esc(label)+' '+D.classes.filter(c=>c.site===site).length+' 个已采集'+(m.officialCountsBySite?.[site]==null?'（官方数量待核实）':' / '+esc(m.officialCountsBySite[site]))).join(' · ')+'</p>'+(m.blockers||[]).map(x=>'<p>'+esc(x)+'</p>').join('')+'</div>';}
  function filterLabel(){const parts=[];if(state.days.length||state.slots.length)parts.push(state.lessonMatch==='all'?'全部课次符合':'至少一节课符合');if(state.site)parts.push(C.siteLabels[state.site]);if(Number(state.maxDays))parts.push('≤ '+state.maxDays+' 天（含首尾）');if(state.days.length)parts.push(state.days.map(x=>'周'+['日','一','二','三','四','五','六'][x]).join('、'));if(state.slots.length)parts.push(state.slots.map(x=>({morning:'上午',afternoon:'下午',evening:'晚间 ≥18:00'})[x]).join('、'));for(const k of ['teacher','direction','type','exam'])if(state[k])parts.push((k==='exam'?'笔试状态：':'')+state[k]);if(state.onlyFavorites)parts.push('收藏课表日历');return parts.length?parts.join(' · '):'全部已采集班别';}
  const resultPreviewCount=8;
  function renderFilterResults(courses){
    const hasFilter=Boolean(state.maxDays||state.days.length||state.slots.length||state.teacher||
      state.site||state.direction||state.type||state.exam||state.onlyFavorites);
    $('filter-results').hidden=!hasFilter;
    if(!hasFilter)return;
    const toggle=$('show-filter-results');
    const expanded=state.resultsExpanded;
    const sorted=courses.map(x=>x.c).sort((a,b)=>a.code.localeCompare(b.code));
    $('filter-results-empty').hidden=sorted.length>0;
    $('filter-results-empty').textContent=state.site&&D.meta.officialCountsBySite?.[state.site]==null&&!D.classes.some(c=>c.site===state.site)?C.siteLabels[state.site]+' 班别资料待采集。':'没有班别符合当前筛选。';
    toggle.hidden=sorted.length<=resultPreviewCount;
    toggle.setAttribute('aria-expanded',String(expanded));
    toggle.textContent=expanded?'收起班别':'显示全部 '+sorted.length+' 个班别';
    $('filter-result-list').innerHTML=(expanded?sorted:sorted.slice(0,resultPreviewCount)).map(c=>
      '<li><a data-course="'+esc(c.id)+'" href="'+esc(href(c))+'"><strong>'+esc(c.code)+
      '</strong> · '+esc(c.name)+' '+siteBadge(c)+'</a></li>').join('');
  }
  function filterChanged(){
    state.resultsExpanded=false;
    if(splitLayout.matches)calendarPane.scrollTop=0;
    render();
  }
  function render(){
    $('show-favorite-calendar').setAttribute('aria-pressed',String(state.onlyFavorites));
    const selected=D.classes.map(c=>({c,status:C.matches(c,state)})).filter(x=>x.status!=='no');
    const confirmed=selected.filter(x=>x.status==='yes');
    $('combination').hidden=!state.combination;$('show-combination').textContent=state.combination?'收起收藏与冲突':'查看收藏与冲突';$('show-combination').setAttribute('aria-expanded',String(state.combination));
    const pending=selected.filter(x=>x.status==='pending'||!C.lessons(x.c).length||C.span(x.c)===null||x.c.scheduleComplete!==true);
    const [y,m]=state.month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).getUTCDate();
    const events=[];for(const x of selected)for(const s of C.occurrences(x.c))if(C.dayNumber(s.date)!==null&&s.date.startsWith(state.month))events.push({...x,s});
    events.sort((a,b)=>(a.s.date+(a.s.start||'99')).localeCompare(b.s.date+(b.s.start||'99'))||a.c.code.localeCompare(b.c.code));
    $('month-title').textContent=y+' 年 '+m+' 月';$('month-jump').value=state.month;$('month-view').setAttribute('aria-pressed',String(state.view==='month'));$('agenda-view').setAttribute('aria-pressed',String(state.view==='agenda'));
    $('filter-summary').textContent=filterLabel();$('summary').innerHTML='<span>'+confirmed.length+' 个班别符合筛选</span>'+Object.entries(C.siteLabels).map(([site,label])=>'<span>'+esc(label)+' '+confirmed.filter(x=>x.c.site===site).length+'</span>').join('')+'<span>'+events.length+' 条本月上课及考核安排</span><span>'+pending.length+' 个班别有待核实信息</span>';
    renderFilterResults(confirmed);
    if(!D.classes.length){$('calendar').innerHTML='<div class="empty"><h2>等待官方课程数据</h2><p>当前可先体验独立模拟演示；官方采集接续后，这里将展示逐次课表。</p><p class="small">目前没有可验证的班别，搜索、筛选和收藏均不会显示示例课程。</p><p><a href="demo/calendar.html">打开交互演示（全部为模拟数据）</a></p></div>';}
    else if(state.view==='agenda'){$('calendar').innerHTML=events.length?[...new Set(events.map(e=>e.s.date))].map(date=>'<div class="agenda-day"><h3>'+date+' · 周'+['日','一','二','三','四','五','六'][new Date(date+'T00:00:00Z').getUTCDay()]+'</h3>'+events.filter(e=>e.s.date===date).map(e=>card(e.c,e.s,e.status==='pending')).join('')+'</div>').join(''):'<div class="empty">本月没有匹配的已排定课次。可切换月份或调整筛选。</div>';}
    else{const first=new Date(Date.UTC(y,m-1,1)),offset=(first.getUTCDay()+6)%7,count=Math.ceil((offset+last)/7)*7;let html='<div class="calendar-scroll"><div class="calendar">'+['一','二','三','四','五','六','日'].map(x=>'<div class="weekhead">周'+x+'</div>').join('');for(let i=0;i<count;i++){const dt=new Date(Date.UTC(y,m-1,1-offset+i)),date=dt.toISOString().slice(0,10),other=dt.getUTCMonth()!==m-1;html+='<div class="day '+(other?'other':'')+'"><div class="date-number">'+(other?(dt.getUTCMonth()+1)+' / ':'')+dt.getUTCDate()+'</div>'+events.filter(e=>e.s.date===date).map(e=>card(e.c,e.s,e.status==='pending')).join('')+'</div>';} $('calendar').innerHTML=html+'</div></div>';}
    $('pending').hidden=!pending.length;$('pending').innerHTML='<h2>待核实班别</h2><p class="small">课表、班别日期或完整性不足的班别列在这里。标为「待核实」的结果不代表已满足所选日期与时段要求。</p>'+pending.map(x=>card(x.c,null,true)).join('');
    const fav=D.classes.filter(c=>state.favorites.includes(String(c.id))),credits=fav.reduce((n,c)=>n+(Number(c.credits)||0),0),unknown=fav.filter(c=>c.credits===null||c.credits===undefined).length;
    $('favorite-summary').textContent=fav.length+' 个班别 · 已知 '+credits+' 学分'+(unknown?'（'+unknown+' 个学分待核实）':'');
    const warning=$('favorite-site-conflict');
    const siteConflict=C.hasSiteConflict(D.classes,state.favorites);
    warning.hidden=!siteConflict;
    warning.textContent=siteConflict?C.siteConflictMessage:'';
    renderCombination(fav,credits,siteConflict);persist();
  }
  function favoriteSessionRow(course,session,collisions){
    const others=C.conflictingCourses(course,session,collisions);
    const time=session.deadline?'截止 '+session.deadline:(session.start||'待定')+'–'+(session.end||'待定');
    const cellClass=others.length?' class="conflict-cell"':'';
    const note=others.length?'<span class="conflict-label">时间冲突 · 与 '+esc(others.join('、'))+'</span>':'';
    const kind=session.kind==='class'?'上课':session.kind==='exam'?'考试':session.name||'考核';
    return '<tr><td'+cellClass+'>'+esc(C.dateLabel(session.date))+'</td><td>'+esc(course.code)+'</td><td'+cellClass+'>'+esc(time)+note+'</td><td>'+esc(kind)+' / '+esc(session.location||'待定')+'</td></tr>';
  }
  function renderCombination(fav,credits,siteConflict){const cs=C.conflictPairs(fav),collisions=C.conflicts(fav);$('combination').innerHTML='<h2>我的组合课表</h2><p>'+fav.length+' 个班别 · 已知 '+credits+' 学分</p>'+(siteConflict?'<p class="site-conflict">'+esc(C.siteConflictMessage)+'</p>':'')+'<div class="favorite-list">'+fav.map(c=>'<div class="favorite-row"><a data-course="'+esc(c.id)+'" href="'+esc(href(c))+'">'+esc(c.code)+' · '+esc(c.name)+' '+siteBadge(c)+'</a><button class="compact" data-remove="'+esc(c.id)+'">移除收藏</button></div>').join('')+'</div><h3 style="margin-top:20px">已知时间冲突</h3>'+(cs.length?cs.map(x=>'<p class="rule">'+esc(x.a)+' 与 '+esc(x.b)+' 存在时间冲突</p>').join(''):'<p>未发现已知时间冲突。</p>')+'<p class="small">仅比较具有确定日期和起止时间的已排课次与考核。相邻时段、日期待定或只有截止时间的考核不触发冲突；未知安排仍需核实。</p><h3>官方互斥规则</h3>'+fav.map(c=>'<div class="rule"><strong>'+esc(c.code)+'</strong><p>'+esc(c.mutualExclusions||'官方信息尚未说明，待核实')+'</p></div>').join('')+'<h3 style="margin-top:20px">收藏班别逐次课表（HKT）</h3><div class="table-scroll"><table><thead><tr><th>日期</th><th>班别</th><th>时间</th><th>性质 / 地点</th></tr></thead><tbody>'+fav.flatMap(c=>C.occurrences(c).map(s=>({c,s}))).sort((a,b)=>((a.s.date||'9999')+(a.s.start||'')).localeCompare((b.s.date||'9999')+(b.s.start||''))).map(({c,s})=>favoriteSessionRow(c,s,collisions)).join('')+'</tbody></table></div>';
    $('combination').querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>{state.favorites=state.favorites.filter(id=>id!==b.dataset.remove);render();}));
  }
  function searchRender(){searchItems=C.search(D.classes,state.q);active=-1;$('search-results').innerHTML=state.q.trim()?(searchItems.length?searchItems.map((c,i)=>'<a role="option" aria-selected="false" class="result" id="search-option-'+i+'" data-course="'+esc(c.id)+'" href="'+esc(href(c))+'"><strong>'+esc(c.code)+'</strong>'+esc(c.name)+' '+siteBadge(c)+'</a>').join(''):'<div class="result">没有匹配的已采集班别</div>'):'';$('search').setAttribute('aria-expanded',String(Boolean(state.q.trim())));$('search').removeAttribute('aria-activedescendant');$('search-status').textContent=state.q.trim()?searchItems.length+' 条结果（搜索全部 '+D.classes.length+' 个班别，不受筛选影响）':'搜索覆盖全部班别，不受日历筛选影响。方向键选择，Enter 打开，Esc 收起。';}
  $('days').innerHTML=['1','2','3','4','5','6','0'].map(x=>'<label><input type="checkbox" value="'+x+'">周'+['日','一','二','三','四','五','六'][x]+'</label>').join('');
  for(const [id,key] of [['teacher','instructors'],['direction','directions'],['type','types']])for(const v of [...new Set(D.classes.flatMap(c=>c[key]||[]))].sort()){const o=document.createElement('option');o.value=v;o.textContent=v;$(id).append(o);}
  $('duration').max=Math.max(200,...D.classes.map(c=>C.span(c)||0));
  $('duration').addEventListener('input',e=>{state.maxDays=Number(e.target.value);loadControls();filterChanged();});
  for(const k of ['days','slots'])$(k).addEventListener('change',()=>{state[k]=[...$(k).querySelectorAll('input:checked')].map(el=>el.value);filterChanged();});
  for(const k of ['site','teacher','direction','type','exam','lessonMatch'])$(k).addEventListener('change',e=>{state[k]=e.target.value;filterChanged();});
  $('show-favorite-calendar').addEventListener('click',()=>{
    Object.assign(state,{onlyFavorites:true,maxDays:0,days:[],slots:[],site:'',teacher:'',direction:'',type:'',exam:'',view:'month'});
    const dates=D.classes.filter(c=>state.favorites.includes(String(c.id))).flatMap(c=>C.occurrences(c).map(s=>s.date)).filter(d=>C.dayNumber(d)!==null).sort();
    if(dates.length&&!dates.some(d=>d.startsWith(state.month)))state.month=dates[0].slice(0,7);
    loadControls();filterChanged();calendarPane.focus();calendarPane.scrollIntoView({block:'start'});
  });
  $('only-favorites').addEventListener('change',e=>{state.onlyFavorites=e.target.checked;filterChanged();});
  $('reset').addEventListener('click',()=>{Object.assign(state,{maxDays:0,days:[],slots:[],site:'',teacher:'',direction:'',type:'',exam:'',onlyFavorites:false});loadControls();filterChanged();});
  $('show-filter-results').addEventListener('click',()=>{state.resultsExpanded=!state.resultsExpanded;render();});
  for(const [id,delta] of [['prev',-1],['next',1]])$(id).addEventListener('click',()=>{const [y,m]=state.month.split('-').map(Number);state.month=new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);render();});
  for(const v of ['month','agenda'])$(v+'-view').addEventListener('click',()=>{state.view=v;render();});
  $('search').addEventListener('input',e=>{state.q=e.target.value;searchRender();persist();});
  $('search').addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp'].includes(e.key)&&!$('search-results').querySelector('a')&&state.q.trim())searchRender();const els=[...$('search-results').querySelectorAll('a')];if(e.key==='Escape'){e.preventDefault();$('search-results').innerHTML='';$('search').setAttribute('aria-expanded','false');$('search').removeAttribute('aria-activedescendant');active=-1;return;}if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(!els.length)return;active=active<0?(e.key==='ArrowDown'?0:els.length-1):(active+(e.key==='ArrowDown'?1:-1)+els.length)%els.length;els.forEach((el,i)=>{el.classList.toggle('active',i===active);el.setAttribute('aria-selected',String(i===active));});$('search').setAttribute('aria-activedescendant',els[active].id);els[active].scrollIntoView({block:'nearest'});}if(e.key==='Enter'&&els.length){e.preventDefault();els[active<0?0:active].click();}});
  $('show-combination').addEventListener('click',()=>{state.combination=!state.combination;$('combination').hidden=!state.combination;$('show-combination').textContent=state.combination?'收起收藏与冲突':'查看收藏与冲突';$('show-combination').setAttribute('aria-expanded',String(state.combination));persist();if(state.combination){$('combination').focus();$('combination').scrollIntoView({behavior:'smooth',block:'start'});}});
  window.addEventListener('pagehide',persist);
  $('month-jump').addEventListener('change',e=>{if(/^(19|20)\d{2}-(0[1-9]|1[012])$/.test(e.target.value)){state.month=e.target.value;render();}});
  $('filter-panel').open=state.filtersOpen;
  $('filter-panel').addEventListener('toggle',()=>{state.filtersOpen=$('filter-panel').open;persist();});
  window.addEventListener('pageshow',e=>{if(!e.persisted)return;const positions=scrollPositions();try{const latest=JSON.parse(localStorage.getItem(storageKey)||'[]');state.favorites=C.normalizeState({favorites:latest},D.classes).favorites;}catch(err){}render();requestAnimationFrame(()=>{restorePositions(positions);persist();});});
  const initialPositions=state;
  renderCoverage();loadControls();render();searchRender();
  requestAnimationFrame(()=>{restorePositions(initialPositions);persist();});
})();
