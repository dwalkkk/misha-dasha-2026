/* Data-only editing for the game and its static GitHub Pages studio.
   No authentication, uploads or writes to any server occur in this module. */
(() => {
  'use strict';
  const baseURL=new URL('.',document.currentScript.src), publishedURL=new URL('content-overrides.json',baseURL);
  const draftKey='md-content-draft-v1:'+baseURL.pathname, localKey=draftKey+':local', blank=()=>({version:1,values:{}});
  const PROJECT_ID='misha-dasha-2026', PUBLISHER_API='https://album-publisher-api.vercel.app';
  const clone=v=>JSON.parse(JSON.stringify(v)), obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
  const original=clone(window.LOVE_DATA||{meta:{},months:[],extraPhotos:[]});
  const rows=[], byId=new Map(), actions=new Map(), memories=new Map(), monthById=new Map(), baselines=new Set();
  const colors=['pink','green','blue','yellow'], extensions={image:/\.(?:jpe?g|png|webp|gif|avif)$/i,video:/\.(?:mp4|webm|mov|m4v)$/i,audio:/\.(?:m4a|mp3|wav|ogg|aac|opus)$/i};
  const text=(x,max=2400)=>typeof x==='string'&&x.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x);
  function mediaPath(value,type='media',optional=false){
    if(value===''&&optional)return true;
    if(typeof value!=='string'||value.length>520)return false;
    const isBlob=/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[^\s"'<>\\]+$/i.test(value);
    if(!isBlob){
      if(!/^media\/(?:photos|thumbs|videos|audio)\//.test(value))return false;
      if(/[\\%?#:<>"'\u0000-\u001f\u007f]/.test(value)||value.split('/').some(s=>!s||s==='.'||s==='..'||s.trim()!==s))return false;
    }
    const clean=value.split('?')[0];
    return type==='media'?(extensions.image.test(clean)||extensions.video.test(clean)):extensions[type].test(clean);
  }
  function register(row,apply){
    if(byId.has(row.id))throw Error('Повторяющийся ключ каталога: '+row.id);
    rows.push(row);byId.set(row.id,row);if(apply)actions.set(row.id,apply);
  }
  // V1 keeps text at the original ID. The optional .who and .avatar inherit
  // the scene when absent; editing this line never changes some other actor.
  const roster=new Map((window.MD_DIALOGUE_SPEAKERS||[]).map(p=>[p.key,p]));
  const exact=new Map(), patterns=[], authored=new Set(), dialogue=new Set();
  const personProp=id=>typeof id==='string' && /^(line\.[a-zA-Z0-9_-]+)\.(who|avatar)$/.exec(id);
  function indexText(value,id){
    if(/\{[1-9]\}/.test(value)){
      const parts=value.split(/(\{[1-9]\})/);
      const regex=new RegExp('^'+parts.map(s=>/^\{[1-9]\}$/.test(s)?'([\\s\\S]{1,600}?)':s.replace(/[.*+?^\$\{\}()|[\]\\]/g,'\\$&')).join('')+'$','u');
      patterns.push({id,regex});
    }else if(!exact.has(value))exact.set(value,id);
  }
  for(const entry of window.MD_AUTHORED_LINES||[]){
    const r={...entry,type:'multiline'};
    register(r);authored.add(r.id);
    if(r.who || (r.group==='Реплики' && r.id.startsWith('line.')))dialogue.add(r.id);
    if(!r.optionalReply)for(const value of [r.value,...(r.aliases||[])])indexText(value,r.id);
  }
  const redirects=new Map();
  for(const entry of rows)if(entry.replacedBy&&byId.has(entry.replacedBy)){
    redirects.set(entry.id,entry.replacedBy);
    for(const raw of [entry.value,...(entry.aliases||[])])if(exact.get(raw)===entry.id)exact.set(raw,entry.replacedBy);
    for(const pattern of patterns)if(pattern.id===entry.id)pattern.id=entry.replacedBy;
  }
  function normalize(doc){
    const out=clone(doc), values=out.values;
    for(const [old,id] of redirects)for(const suffix of ['','.who','.avatar']){
      const k=old+suffix,target=id+suffix;
      if(!Object.hasOwn(values,k))continue;
      if(!Object.hasOwn(values,target))values[target]=values[k];
      delete values[k];
    }
    return out;
  }
  function field(id,group,label,type,value,apply,params={}){register({id,group,label,type,value,...params},apply);}
  const metaLabels={titleLeft:'Название слева',titleRight:'Название справа',subtitle:'Подзаголовок на старте',year:'Год календаря',boyName:'Имя героя на карте',girlName:'Имя героини на карте',showEditorButton:'Кнопка редактора поверх игры',finaleTitle:'Заголовок письма',finaleLetter:'Финальное письмо'};
  for(const [key,val] of Object.entries(original.meta)){
    if(!Object.hasOwn(metaLabels,key))continue;
    const type=key==='year'?'number':typeof val==='boolean'?'boolean':key==='finaleLetter'?'multiline':'text';
    field('meta.'+key,key.startsWith('finale')?'Финал':'Оформление',metaLabels[key],type,val,d=>d.meta,
      key==='year'?{min:1900,max:2200}:key==='finaleLetter'?{maxLength:20000}:{});
  }
  function memDefaults(m){return {enabled:true,day:m.day,type:m.type,src:m.src,thumb:m.thumb||'',caption:m.caption||'',badge:m.badge||'',badgeColor:m.badgeColor||'pink',isCircle:!!m.isCircle};}
  const memMeta={enabled:['Показывать','boolean'],day:['День','number'],type:['Вид','select'],src:['Файл','media'],thumb:['Миниатюра','image'],caption:['Подпись','multiline'],badge:['Наклейка','text'],badgeColor:['Цвет наклейки','select'],isCircle:['Круглое видео','boolean']};
  const monthFields={name:['Название','text'],place:['Место','text'],subtitle:['Подзаголовок','text'],season:['Сезон','select'],landmark:['Место на карте','select'],mapX:['Координата X','number'],mapY:['Координата Y','number']};
  for(const m of original.months){
    monthById.set(m.id,m);
    const chapter=m.name, lookup=d=>d.months.find(el=>el.id===m.id);
    for(const [key,[label,type]] of Object.entries(monthFields))field('month.'+m.id+'.'+key,'Главы',label,type,m[key],lookup,{
      chapter,...(key==='season'?{options:['winter','spring','summer','autumn']}:key==='landmark'?{options:[...new Set(original.months.map(it=>it.landmark))]}:type==='number'?{min:0,max:5000}:{})});
    for(const [key,label,type] of [['label','Подпись плеера','text'],['src','Аудиофайл','audio'],['durationText','Длительность (м:сс)','text'],['bars','Высоты столбиков волны','json']]){
      field('voice.'+m.id+'.'+key,'Голосовые',label,type,m.voice[key],d=>lookup(d).voice,{chapter,optional:key==='src'});
    }
    field('month.'+m.id+'.additions','Воспоминания','Добавить фото / видео в этот месяц','json',[],null,{chapter,monthId:m.id,editor:'memories'});
    for(const mem of m.memories){
      if(baselines.has(mem.id))throw Error('Повторяющееся воспоминание');
      baselines.add(mem.id);memories.set(mem.id,{month:m,mem});
      const defs=memDefaults(mem);
      for(const [key,[label,type]] of Object.entries(memMeta)){
        field('memory.'+mem.id+'.'+key,'Воспоминания',mem.day+' · '+label,type,defs[key],null,{chapter,monthId:m.id,memoryId:mem.id,
          ...(key==='badgeColor'?{options:colors}:key==='type'?{options:['photo','video']}:key==='day'?{min:1,max:31}:key==='thumb'?{optional:true}:{})});
      }
    }
  }
  field('finale.extraPhotos','Финал','Дополнительные фотографии сердца','json',original.extraPhotos||[],null,{editor:'finalePhotos'});
  function check(id,value){
    const p=personProp(id);
    if(p && dialogue.has(p[1]))return value===''||roster.has(value)?null:'Выберите персонажа из игрового набора';
    const r=byId.get(id);
    if(!r)return 'Неизвестный ключ: '+String(id).slice(0,100);
    const expect='Недопустимое значение ('+r.label+')';
    if(r.type==='boolean')return typeof value==='boolean'?null:expect;
    if(r.type==='number')return Number.isSafeInteger(value)&&value>=r.min&&value<=r.max?null:'Введите целое число от '+r.min+' до '+r.max;
    if(r.type==='select')return r.options.includes(value)?null:'Выберите значение из списка';
    if(['image','video','media','audio'].includes(r.type))return mediaPath(value,r.type,r.optional)?null:'Нужен относительный путь к медиафайлу внутри media/ без ссылки или перехода на уровень выше';
    if(r.type==='json'){
      if(!Array.isArray(value))return 'Ожидается список';
      if(id.endsWith('.bars'))return value.length<=128&&value.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100)?null:'Волна: до 128 целых высот от 0 до 100';
      if(value.length>150)return 'В одном списке не более 150 файлов';
      const seen=new Set(),extra=id==='finale.extraPhotos';
      for(const [i,m] of value.entries()){
        const why='Элемент '+(i+1)+': ';
        if(!obj(m)||Object.keys(m).some(k=>!['id','type','day','src','thumb','caption','badge','badgeColor','isCircle'].includes(k)))return why+'неизвестное поле';
        if(typeof m.id!=='string'||!/^custom-[a-zA-Z0-9_-]{1,72}$/.test(m.id)||seen.has(m.id))return why+'нужен уникальный ID custom-… из латинских букв и цифр';
        seen.add(m.id);
        const t=extra?'photo':m.type;
        if(!['photo','video'].includes(t)||(extra&&m.type!==undefined&&m.type!=='photo'))return why+'вид должен быть photo или video';
        if(!extra&&(!Number.isInteger(m.day)||m.day<1||m.day>31))return why+'день от 1 до 31';
        if(!mediaPath(m.src,t==='photo'?'image':'video')||(m.thumb!==undefined&&!mediaPath(m.thumb,'image',true)))return why+'проверь путь к файлу или миниатюре';
        if(t==='video'&&!m.thumb)return why+'для нового видео нужна картинка-миниатюра';
        if(!text(m.caption??'')||!text(m.badge??'',160)||(m.badgeColor!==undefined&&!colors.includes(m.badgeColor))||(m.isCircle!==undefined&&typeof m.isCircle!=='boolean'))return why+'неверная подпись, наклейка или цвет';
      }
      return null;
    }
    if(!text(value,r.maxLength||2400))return 'Слишком длинный текст или управляющие символы';
    if(id.endsWith('.durationText')&&!/^\d{1,3}:[0-5]\d$/.test(value))return 'Введите длительность, например 1:05';
    if(authored.has(id)){
      if(!value.trim()&&(!r.optionalReply || value!==''))return 'Реплика или титр не может быть пустым';
      for(const token of value.match(/\{\d+\}/g)||[])if(!r.value.includes(token))return 'Такой переменной в исходной реплике нет: '+token;
    }
    return null;
  }
  function validate(doc){
    const errors=[];
    if(!obj(doc)||doc.version!==1||!obj(doc.values)||Object.keys(doc).some(k=>k!=='version'&&k!=='values'))return {ok:false,errors:['Ожидается документ version: 1 с объектом values']};
    const values=doc.values;
    if(Object.keys(values).length>rows.length+2*dialogue.size)return {ok:false,errors:['Слишком много полей']};
    for(const [id,value] of Object.entries(values)){const error=check(id,value);if(error)errors.push(id+': '+error);if(errors.length>=15)break;}
    if(errors.length)return {ok:false,errors};
    const val=(id,fallback)=>Object.hasOwn(values,id)?values[id]:fallback,year=val('meta.year',original.meta.year);
    const ids=new Set(baselines);
    for(const month of original.months){
      const maxDay=new Date(year,month.monthIndex+1,0).getDate();
      for(const m of month.memories){
        const p='memory.'+m.id+'.', t=val(p+'type',m.type), src=val(p+'src',m.src);
        if(!val(p+'enabled',true))continue;
        if(!mediaPath(src,t==='video'?'video':'image'))errors.push(m.id+': вид и расширение файла не совпадают');
        if(val(p+'day',m.day)>maxDay)errors.push(m.id+': в этом месяце только '+maxDay+' дней');
        if(t==='video'&&src!==m.src&&!val(p+'thumb',''))errors.push(m.id+': при замене видео укажите его миниатюру');
      }
      for(const m of val('month.'+month.id+'.additions',[])){
        if(m.day>maxDay)errors.push(m.id+': в этом месяце только '+maxDay+' дней');
        if(ids.has(m.id))errors.push(m.id+': ID воспоминания уже занят');ids.add(m.id);
      }
    }
    for(const m of val('finale.extraPhotos',[])){if(ids.has(m.id))errors.push(m.id+': ID уже занят');ids.add(m.id);}
    return {ok:!errors.length,errors:errors.slice(0,15)};
  }
  let active=blank(), exactOverrides=new Map(),templateOverrides=[],preferPublished=false;
  function apply(doc){
    const result=validate(doc);if(!result.ok)throw Error(result.errors[0]);
    active=normalize(doc);
    exactOverrides=new Map();templateOverrides=[];
    const d=clone(original), values=active.values;
    for(const [id,v] of Object.entries(values)){
      if(actions.has(id)){const target=actions.get(id)(d);target[id.slice(id.lastIndexOf('.')+1)]=v;}

    }
    for(const [raw,id] of exact)if(Object.hasOwn(values,id))exactOverrides.set(raw,values[id]);
    for(const p of patterns)if(Object.hasOwn(values,p.id))templateOverrides.push({...p,v:values[p.id]});
    for(const m of d.months){
      m.memories=m.memories.filter(mem=>values['memory.'+mem.id+'.enabled']!==false);
      for(const mem of m.memories){
        const p='memory.'+mem.id+'.', oldSrc=mem.src;
        for(const k of Object.keys(memMeta))if(k!=='enabled'&&Object.hasOwn(values,p+k))mem[k]=values[p+k];
        if(mem.src!==oldSrc&&!values[p+'thumb']&&mem.type==='photo')mem.thumb=mem.src;
      }
      for(const mem of values['month.'+m.id+'.additions']||[])m.memories.push({...mem,thumb:mem.thumb||(mem.type==='photo'?mem.src:'')});
      m.memories.sort((a,b)=>(a.day||0)-(b.day||0));
    }
    if(Object.hasOwn(values,'finale.extraPhotos'))d.extraPhotos=values['finale.extraPhotos'].map(m=>({...m,thumb:m.thumb||m.src}));
    window.LOVE_DATA=d;
    return d;
  }
  function line(s){
    if(typeof s!=='string')return s;
    if(exactOverrides.has(s))return exactOverrides.get(s);
    for(const p of templateOverrides){const match=p.regex.exec(s);if(match)return p.v.replace(/\{([1-9])\}/g,(_,n)=>match[+n]??'');}
    return s;
  }
  // ID-based reads also cover the opt-in seller replies, which all start empty.
  function lineFor(key,source){
    const id=redirects.get(key)||key,r=byId.get(id);
    if(!r||!authored.has(id))return line(source);
    if(!Object.hasOwn(active.values,id))return source??r.value;
    const value=active.values[id];
    if(typeof source==='string')for(const p of patterns)if(p.id===id){
      const m=p.regex.exec(source);if(m)return value.replace(/\{([1-9])\}/g,(_,n)=>m[+n]??'');
    }
    return value;
  }
  function shopReply(role){
    const id='line.shop_'+role,r=byId.get(id);
    if(!r?.optionalReply)return null;
    const value=lineFor(id);
    return value?.trim()?{sourceId:id,who:r.who,avatar:r.avatar,text:value,expr:'happy'}:null;
  }
  function findDialogue(keyOrText){
    if(typeof keyOrText!=='string')return null;
    if(dialogue.has(keyOrText))return redirects.get(keyOrText)||keyOrText;
    const id=exact.get(keyOrText);
    if(dialogue.has(id))return id;
    for(const p of patterns)if(dialogue.has(p.id)&&p.regex.test(keyOrText))return p.id;
    return null;
  }
  function dialogueMeta(keyOrText,fallbackWho,fallbackAvatar,source=active){
    const id=findDialogue(keyOrText), r=byId.get(id), values=source?.values||{};
    const customWho=id&&values[id+'.who'], customAvatar=id&&values[id+'.avatar'];
    const speaker=customWho||fallbackWho||r?.who||'misha';
    const avatar=customAvatar||customWho||fallbackAvatar||(speaker==='npc'?r?.avatar:null)||speaker;
    return {speaker,avatar,speakerChanged:!!customWho,avatarChanged:!!customAvatar};
  }
  const speakerFor=(key,fallback)=>dialogueMeta(key,fallback).speaker;
  const avatarFor=(key,fallback)=>dialogueMeta(key,undefined,fallback).avatar;
  function speakerName(key,fallback,source=active){
    const id='speaker.'+key, values=source?.values||{};
    return (Object.hasOwn(values,id)&&values[id]) || byId.get(id)?.value || roster.get(key)?.label || fallback || (key==='npc'?'Житель':key||'');
  }
  function portraitInfo(key,season='summer'){
    if(!roster.has(key))return null;
    return roster.get(key).preset?{who:'npc',npcPreset:key,season}:{who:key,season};
  }
  async function loadPublished(){
    if(baseURL.protocol==='file:')return blank();
    const isLocalHost=location.hostname==='127.0.0.1'||location.hostname==='localhost';
    if(PUBLISHER_API&&!isLocalHost){
      const c2=new AbortController(),t2=setTimeout(()=>c2.abort(),3000);
      try{
        const r2=await fetch(PUBLISHER_API+'/api/state?project='+encodeURIComponent(PROJECT_ID),{cache:'no-store',signal:c2.signal});
        if(r2.ok){const body2=await r2.text();if(body2.length<=2000000){const d2=JSON.parse(body2);if(validate(d2).ok)return d2;}}
      }catch{}finally{clearTimeout(t2);}
    }
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),3500);
    try{
      const response=await fetch(publishedURL,{cache:'no-cache',credentials:'same-origin',signal:controller.signal});
      if(!response.ok)throw Error('Не удалось загрузить content-overrides.json (HTTP '+response.status+')');
      if(Number(response.headers.get('content-length'))>2000000)throw Error('Файл настроек слишком большой');
      const body=await response.text();if(body.length>2000000)throw Error('Файл настроек слишком большой');
      const doc=JSON.parse(body), result=validate(doc);if(!result.ok)throw Error(result.errors[0]);return doc;
    }finally{clearTimeout(timeout);}
  }
  async function start(){
    let useLocal=false;
    try{useLocal=localStorage.getItem(localKey)==='1';}catch{}
    const preview=new URL(location.href).searchParams.get('preview')==='admin'||useLocal;
    let doc;
    if(preview){try{const raw=localStorage.getItem(draftKey);if(raw&&raw.length<=2000000){const draft=JSON.parse(raw);if(validate(draft).ok)doc=draft;}}catch{}}
    if(!doc){try{doc=await loadPublished();}catch(e){if(location.protocol!=='file:')console.warn('Оригинальное содержание игры сохранено: '+e.message);doc=blank();}}
    preferPublished=preview||Object.keys(doc.values).length>0;apply(doc);
  }
  window.MDContent=Object.freeze({version:1,draftKey,localKey,publisherApi:PUBLISHER_API,projectId:PROJECT_ID,baseURL:baseURL.href,catalog:()=>clone(rows),sourceMonths:()=>clone(original.months),speakers:()=>clone([...roster.values()]),check,validate,apply,loadPublished,start,line,
    normalize,lineFor,shopReply,dialogueMeta,speakerFor,avatarFor,speakerName,portraitInfo,
    hasOverrides:()=>preferPublished,publishedURL:publishedURL.href});
})();
