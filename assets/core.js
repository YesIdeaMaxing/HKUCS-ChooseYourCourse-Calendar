(function(root){
  'use strict';
  const dayMs=86400000;
  const siteLabels={HK:'香港 HK',SH:'上海 SH'};
  const siteConflictMessage='地区冲突：香港与上海班别不能同时选修';
  function hasSiteConflict(classes, favorites){
    const selected=new Set(favorites.map(String));
    const sites=new Set(classes.filter(c=>selected.has(String(c.id))).map(c=>c.site));
    return sites.has('HK')&&sites.has('SH');
  }
  function dayNumber(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s||''))return null;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n/dayMs:null;}
  function span(c){const a=dayNumber(c.startDate),b=dayNumber(c.endDate);return a===null||b===null||b<a?null:b-a+1;}
  function minutes(t){if(!/^\d{2}:\d{2}$/.test(t||''))return null;const [h,m]=t.split(':').map(Number);return h<24&&m<60?h*60+m:null;}
  function slot(t){const m=minutes(t);return m===null?null:m<720?'morning':m<1080?'afternoon':'evening';}
  function lessons(c){return (c.sessions||[]).filter(s=>s.kind==='class');}
  function weekday(value){const n=dayNumber(value);return n===null?'星期待核实':'周'+['日','一','二','三','四','五','六'][new Date(n*dayMs).getUTCDay()];}
  function dateLabel(value){return value?value+'（'+weekday(value)+'）':'日期待定';}
  function lessonMatch(session,filters){
    const day=dayNumber(session.date),period=slot(session.start);
    if((filters.days||[]).length&&day!==null&&!filters.days.includes(String(new Date(day*dayMs).getUTCDay())))return 'no';
    if((filters.slots||[]).length&&period!==null&&!filters.slots.includes(period))return 'no';
    if(day===null||period===null||minutes(session.end)===null||minutes(session.end)<=minutes(session.start))return 'pending';
    return 'yes';
  }
  function temporal(c,f){
    const d=span(c),sessions=lessons(c);let pending=d===null||c.scheduleComplete!==true||!sessions.length;
    if(f.maxDays&&d!==null&&d>Number(f.maxDays))return 'no';
    if(f.maxDays&&d===null)pending=true;
    const results=sessions.map(s=>lessonMatch(s,f));
    const anyLesson=f.lessonMatch==='any'&&((f.days||[]).length||(f.slots||[]).length);
    if(anyLesson){
      if(results.includes('yes'))return d===null?'pending':'yes';
      if(pending||results.includes('pending'))return 'pending';
      return 'no';
    }
    if(results.includes('no'))return 'no';
    if(results.includes('pending'))pending=true;
    return pending?'pending':'yes';
  }
  function matches(c,f){
    if(f.site&&c.site!==f.site)return 'no';
    if(f.teacher&&!(c.instructors||[]).includes(f.teacher))return 'no';
    if(f.direction&&!(c.directions||[]).includes(f.direction))return 'no';
    if(f.type&&!(c.types||[]).includes(f.type))return 'no';
    if(f.exam&&c.writtenExam!==f.exam)return 'no';
    if(f.onlyFavorites&&!(f.favorites||[]).includes(String(c.id)))return 'no';
    return temporal(c,f);
  }
  function search(classes,q){q=(q||'').trim().toLocaleLowerCase();if(!q)return [];return classes.filter(c=>[c.code,c.courseCode,c.name,String(c.id)].some(v=>(v||'').toLocaleLowerCase().includes(q))).sort((a,b)=>Number(b.code.toLowerCase()===q)-Number(a.code.toLowerCase()===q)||a.code.localeCompare(b.code));}
  function occurrences(c){const seen=new Set();return [...(c.sessions||[]),...(c.assessments||[]).filter(a=>a.appliesToClass!==false&&a.date).map(a=>({...a,kind:a.isWrittenExam?'exam':'assessment'}))].filter(s=>{const key=[s.date,s.start,s.end,s.deadline||'',s.kind==='class'?'class':'other',s.start&&s.end?'':s.name||''].join('|');if(seen.has(key))return false;seen.add(key);return true;});}
  function conflicts(classes){const out=[],seen=new Set();for(let i=0;i<classes.length;i++)for(let j=i+1;j<classes.length;j++)for(const a of occurrences(classes[i]))for(const b of occurrences(classes[j])){const a0=minutes(a.start),a1=minutes(a.end),b0=minutes(b.start),b1=minutes(b.end);if(dayNumber(a.date)!==null&&a.date===b.date&&[a0,a1,b0,b1].every(x=>x!==null)&&a0<a1&&b0<b1&&a0<b1&&b0<a1){const key=[classes[i].id,classes[j].id,a.date,a.start,a.end,b.start,b.end].join('|');if(!seen.has(key)){seen.add(key);out.push({a:classes[i].code,b:classes[j].code,date:a.date,start:a.start,end:a.end,otherStart:b.start,otherEnd:b.end});}}}return out;}
  function conflictPairs(classes){
    const pairs=new Map();
    for(const conflict of conflicts(classes)){const key=JSON.stringify([conflict.a,conflict.b].sort());if(!pairs.has(key))pairs.set(key,{a:conflict.a,b:conflict.b});}
    return [...pairs.values()];
  }
  function conflictingCourses(course,session,collisions){
    const others=new Set();
    for(const collision of collisions){
      if(collision.date!==session.date)continue;
      if(collision.a===course.code&&collision.start===session.start&&collision.end===session.end)others.add(collision.b);
      if(collision.b===course.code&&collision.otherStart===session.start&&collision.otherEnd===session.end)others.add(collision.a);
    }
    return [...others];
  }
  function normalizeState(input,classes,defaults={}){
    const raw=input&&typeof input==='object'&&!Array.isArray(input)?input:{};
    const first=classes.flatMap(c=>occurrences(c).map(s=>s.date)).filter(d=>dayNumber(d)!==null).sort()[0]||'2027-01-01';
    const month=raw.month||defaults.month||first.slice(0,7),validIds=new Set(classes.map(c=>String(c.id)));
    const list=(v,allowed)=>Array.isArray(v)?[...new Set(v.map(String).filter(x=>allowed.has(x)))]:[];
    const choice=(key,allowed)=>typeof raw[key]==='string'&&allowed.includes(raw[key])?raw[key]:'';
    const maxDays=Number(raw.maxDays);
    const scrollPosition=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?Math.min(value,10000000):0;
    return {month:/^(19|20)\d{2}-(0[1-9]|1[012])$/.test(month)?month:first.slice(0,7),lessonMatch:raw.lessonMatch==='any'?'any':'all',view:['month','agenda'].includes(raw.view)?raw.view:(defaults.view||'month'),maxDays:Number.isInteger(maxDays)&&maxDays>0?Math.min(maxDays,10000):0,days:list(raw.days,new Set(['0','1','2','3','4','5','6'])),slots:list(raw.slots,new Set(['morning','afternoon','evening'])),site:choice('site',Object.keys(siteLabels)),teacher:choice('teacher',classes.flatMap(c=>c.instructors||[])),direction:choice('direction',classes.flatMap(c=>c.directions||[])),type:choice('type',classes.flatMap(c=>c.types||[])),exam:choice('exam',['有','无','待确认']),onlyFavorites:raw.onlyFavorites===true,q:typeof raw.q==='string'?raw.q.slice(0,500):'',favorites:list(raw.favorites??defaults.favorites,validIds),scroll:scrollPosition(Number(raw.scroll)),filterScroll:scrollPosition(raw.filterScroll),calendarScroll:scrollPosition(raw.calendarScroll),resultsExpanded:raw.resultsExpanded===true,combination:raw.combination===true,filtersOpen:typeof raw.filtersOpen==='boolean'?raw.filtersOpen:defaults.filtersOpen!==false};
  }
  const api={dayNumber,span,minutes,slot,lessons,temporal,matches,search,occurrences,conflicts,normalizeState,siteLabels,hasSiteConflict,siteConflictMessage,weekday,dateLabel,lessonMatch,conflictPairs,conflictingCourses};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.HKUCore=api;
})(typeof window!=='undefined'?window:this);
