(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const viewport = get('viewport');
  const world = get('world');
  const markers = get('markers');
  const panel = get('panel');
  const content = get('panel-content');
  const tip = get('tip');
  const allButton = get('all-breeds');
  // Separate callouts preserve the shared geographic points of the two Petersburg and Rostov breeds.
  // dx/dy are portrait offsets on the desktop reference map; phone positions use the overview frame.
  const placements = {
    neva:              {height:137, dx:-132, dy:-40, phone:[.13,.29]},
    peterbald:         {height:139, dx:-15,  dy:-108,phone:[.34,.20]},
    'karelian-bobtail':{height:138, dx:122,  dy:-99, phone:[.57,.25]},
    'russian-blue':    {height:141, dx:132,  dy:17,  phone:[.83,.32]},
    'mekong-bobtail':  {height:133, dx:82,   dy:47,  phone:[.095,.46]},
    'don-sphynx':      {height:145, dx:-91,  dy:-34, phone:[.11,.66]},
    toybob:            {height:121, dx:62,   dy:121, phone:[.32,.76]},
    'ural-rex':        {height:145, dx:68,   dy:-24, phone:[.52,.65]},
    altai:             {height:150, dx:66,   dy:13,  phone:[.58,.87]},
    siberian:          {height:164, dx:71,   dy:-23, phone:[.71,.50]},
    'kurilian-bobtail':{height:151, dx:72,   dy:-21, phone:[.88,.77]}
  };
  const landscapePositions = {
    neva:[.12,.34], peterbald:[.245,.25], 'karelian-bobtail':[.37,.28], 'russian-blue':[.51,.34],
    'mekong-bobtail':[.39,.69], 'don-sphynx':[.105,.72], toybob:[.255,.86], 'ural-rex':[.54,.78],
    altai:[.70,.85], siberian:[.72,.37], 'kurilian-bobtail':[.89,.53]
  };
  const shortLandscape = () => window.matchMedia('(orientation:landscape) and (max-height:520px)').matches;
  const mobile = () => window.matchMedia('(max-width:680px)').matches;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const normalize = text => text.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
  const collator = new Intl.Collator('ru');
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function portrait(cat, className) {
    const img = element('img', className);
    img.src = 'assets/cats/' + cat.id + '.webp';
    img.alt = '';
    img.draggable = false;
    return img;
  }
  const radians = degrees => degrees * Math.PI / 180;
  const n = Math.log(Math.cos(radians(50)) / Math.cos(radians(70))) / Math.log(Math.tan(radians(80)) / Math.tan(radians(70)));
  const factor = Math.cos(radians(50)) * Math.pow(Math.tan(radians(70)), n) / n;
  function project(cat) {
    const radius = 1110 * factor / Math.pow(Math.tan(radians(45 + cat.lat / 2)), n);
    const angle = n * radians((cat.lon - 100 + 540) % 360 - 180);
    return {...cat, x:875 + radius * Math.sin(angle), y:94 + radius * Math.cos(angle)};
  }
  const cats = window.CAT_BREEDS.map(project);
  const ordered = [...cats].sort((a,b) => a.x-b.x || a.y-b.y);
  const sorted = [...cats].sort((a, b) => collator.compare(a.name,b.name));
  const pins = new Map();
  const places = new Map();
  const svg = tag => document.createElementNS('http://www.w3.org/2000/svg',tag);
  let hot = null;
  let selected = null;
  let openedFrom = null;
  let cameraAtOpen = null;
  let directory = null;
  let readingAddress = false;
  let initialized = false;
  let lastViewport;
  let compactLayout = mobile();
  let overview = .8;
  let maxScale = 8;
  const camera = window.panzoom(world, {
    minZoom:.12, maxZoom:8, smoothScroll:false, zoomSpeed:.13, pinchSpeed:1,
    zoomDoubleClickSpeed:1, filterKey:() => true, onTouch:() => false
  });
  const transform = () => ({...camera.getTransform()});
  function cameraTo(scale, x, y) {
    camera.zoomTo(0, 0, scale / camera.getTransform().scale);
    camera.moveTo(x, y);
  }
  function fit(full) {
    const w = viewport.clientWidth, h = viewport.clientHeight;
    if (!full && lastViewport?.w === w && lastViewport.h === h) return;
    const lastOverview = overview;
    const t = transform();
    const wasOverview = Math.abs(t.scale-lastOverview)<.001;
    overview = Math.min(w / (mobile()?1490:1580), h / 920);
    maxScale = Math.max(5,overview*9);
    if (cameraAtOpen && lastViewport) {
      const saved = cameraAtOpen;
      if (Math.abs(saved.scale-lastOverview)<.001) {
        cameraAtOpen = {...overviewOrigin(), scale:overview};
      } else {
        const scale = clamp(saved.scale*overview/lastOverview,overview,maxScale);
        cameraAtOpen = {scale, x:w/2+(saved.x-lastViewport.w/2)*scale/saved.scale,
          y:h/2+(saved.y-lastViewport.h/2)*scale/saved.scale};
      }
    }
    lastViewport = {w,h};
    camera.setMinZoom(overview);
    camera.setMaxZoom(maxScale);
    if (full || wasOverview || !initialized || compactLayout !== mobile()) {
      const home = overviewOrigin();
      cameraTo(overview,home.x,home.y);
      compactLayout=mobile();
    } else {
      const adjusted=clamp(t.scale*overview/lastOverview,overview,maxScale);
      camera.zoomTo(w/2,h/2,adjusted/t.scale);
    }
    initialized = true;
    if (selected && !full) positionCard(selected, true);
    else paint();
  }
  function setZoom(multiplier) {
    const t = transform();
    camera.zoomTo(viewport.clientWidth/2, viewport.clientHeight/2, clamp(t.scale * multiplier,overview,maxScale)/t.scale);
  }
  function overviewOrigin() {
    return {x:viewport.clientWidth/2-765*overview, y:viewport.clientHeight*(mobile()?.51:.5)-548*overview};
  }
  function preferredLayout(cat,scale) {
    const p = placements[cat.id];
    const w = viewport.clientWidth, h = viewport.clientHeight;
    const ratio = scale/overview;
    const landscape = shortLandscape();
    const cap = landscape ? clamp(h/610,.32,.69) : mobile() ? clamp(Math.min(w/600,h/1050),.35,.7) : overview;
    const growth = clamp(Math.pow(ratio,.18),1,1.37);
    const unit = cap*growth;
    const height = Math.round(p.height*unit);
    let dx=p.dx*unit, dy=p.dy*unit;
    if (mobile() || landscape) {
      const home=overviewOrigin();
      const blend=clamp(Math.log2(ratio)/2,0,1);
      const spreadH=Math.min(h,w*1.86);
      const position=landscape ? landscapePositions[cat.id] : p.phone;
      const phoneX=position[0]*w-(home.x+cat.x*overview);
      const phoneY=(h-spreadH)/2+position[1]*spreadH-(home.y+cat.y*overview);
      dx=phoneX*(1-blend)+dx*blend;
      dy=phoneY*(1-blend)+dy*blend;
    }
    return {dx,dy,height,width:Math.max(44,height*.76)};
  }
  function boxesOverlap(a,b,gap=2) {
    return a.l<b.r+gap && a.r>b.l-gap && a.t<b.b+gap && a.b>b.t-gap;
  }
  // First reserve as many unobstructed points as possible. Only the remaining cats use callouts.
  function mostDirect(candidates) {
    let best=[];
    function visit(index,chosen) {
      if (chosen.length+candidates.length-index<=best.length) return;
      if (index===candidates.length) {best=chosen.slice();return;}
      const entry=candidates[index];
      if (chosen.every(other=>!entry.box.some(rect=>other.box.some(next=>boxesOverlap(rect,next))))) {
        chosen.push(entry);visit(index+1,chosen);chosen.pop();
      }
      visit(index+1,chosen);
    }
    visit(0,[]);
    return best;
  }
  let layoutCache;
  function portraitLayout(cat,scale) {
    const w=viewport.clientWidth,h=viewport.clientHeight;
    if (layoutCache?.scale===scale && layoutCache.w===w && layoutCache.h===h) return layoutCache.items.get(cat.id);
    const items=new Map(cats.map(item=>[item.id,preferredLayout(item,scale)]));
    const origin=overviewOrigin(), home=Math.abs(scale-overview)<.001;
    const names=mobile() && !shortLandscape();
    const controls=document.querySelector('.map-tools').getBoundingClientRect();
    const view=viewport.getBoundingClientRect();
    const toolsBox={l:controls.left-view.left,r:controls.right-view.left,t:controls.top-view.top,b:controls.bottom-view.top};
    const centers=new Map([...places].map(([key,p])=>[key,{x:p.x*scale+origin.x,y:p.y*scale+origin.y}]));
    const reserved=[];
    function bounds(item,dx,dy,direct,nameAbove=false) {
      const pose=items.get(item.id),point=centers.get(item.mapLabel);
      const x=point.x+dx,y=point.y+dy;
      const half=pose.width/2;
      const body={l:x-half,r:x+half,t:y-Math.max(44,pose.height),b:y};
      if (!names) return [body];
      const labelWidth=clamp(w*.21,67,98);
      const labelX=home?clamp(x,labelWidth/2+2,w-labelWidth/2-2):x;
      const top=nameAbove?body.t-28:y+(direct?12:3);
      return [body,{l:labelX-labelWidth/2,r:labelX+labelWidth/2,t:top,b:top+26}];
    }
    function clear(rects,ownPlace) {
      return rects.every(box=>{
        if (home && (box.l<1 || box.r>w-1 || box.t<1 || box.b>h-1 || boxesOverlap(box,toolsBox))) return false;
        for (const [key,dot] of centers) {
          if (key!==ownPlace && dot.x>box.l-2 && dot.x<box.r+2 && dot.y>box.t-2 && dot.y<box.b+2) return false;
        }
        return reserved.every(other=>!boxesOverlap(box,other));
      });
    }
    const pawGap=-6;
    const directCandidates=cats.map(item=>({item,box:bounds(item,0,pawGap,true)}))
        .filter(({item,box})=>clear(box,item.mapLabel));
    for (const {item,box} of mostDirect(directCandidates)) {
      Object.assign(items.get(item.id),{dx:0,dy:pawGap,direct:true});
      reserved.push(...box);
    }
    // A label can go above the ears, or the animal can sit slightly to one side
    // with its feet still over the dot. Both remain legible without a leader.
    for (const item of cats) {
      const pose=items.get(item.id);
      if (pose.direct) continue;
      const shifts=[0,-Math.round(pose.width*.20),Math.round(pose.width*.20)];
      tryDirect: for (const nameAbove of (names?[false,true]:[false])) {
        for (const dx of shifts) {
          const box=bounds(item,dx,pawGap,true,nameAbove);
          if (!clear(box,item.mapLabel)) continue;
          Object.assign(pose,{dx,dy:pawGap,direct:true,nameAbove});
          reserved.push(...box);
          break tryDirect;
        }
      }
    }
    for (const item of ordered) {
      const pose=items.get(item.id);
      if (pose.direct) continue;
      const initial={dx:pose.dx,dy:pose.dy};
      function place(dx,dy,nameAbove=false) {
        const box=bounds(item,dx,dy,false,nameAbove);
        if (!clear(box)) return false;
        Object.assign(pose,{dx,dy,direct:false,nameAbove});
        reserved.push(...box);
        return true;
      }
      if (place(initial.dx,initial.dy)) continue;
      // Search the neighbourhood of the composed callout; include the entire overview on small screens.
      const step=Math.max(5,pose.width/12);
      search: for (let radius=step;radius<=Math.max(190,w*.70,h*.65);radius+=step) {
        for (let k=0;k<24;k++) {
          const angle=k*Math.PI/12;
          const dx=initial.dx+Math.round(radius*Math.cos(angle)),dy=initial.dy+Math.round(radius*Math.sin(angle));
          if (place(dx,dy) || (names && place(dx,dy,true))) break search;
        }
      }
      if (home && pose.direct===undefined) {
        const anchor=centers.get(item.mapLabel);
        searchScreen: for (let y=pose.height;y<h;y+=7) {
          for (let x=pose.width/2;x<w;x+=7) {
            if (place(x-anchor.x,y-anchor.y) || (names && place(x-anchor.x,y-anchor.y,true))) break searchScreen;
          }
        }
      }
    }
    if (names && home) {
      const margin=clamp(w*.21,67,98)/2+2;
      for (const item of cats) {
        const pose=items.get(item.id),x=centers.get(item.mapLabel).x+pose.dx;
        pose.captionShift=clamp(x,margin,w-margin)-x;
      }
    }
    layoutCache={scale,w,h,items};
    return items.get(cat.id);
  }
  function setLine(pin, ax, ay, bx, by, layout) {
    const close=layout.direct || Math.hypot(ax-bx,ay-by)<=Math.max(12,layout.width*.18);
    pin.line.style.display=close?'none':'';
    if (close) {pin.line.removeAttribute('d');return;}
    const centerY=by-layout.height*.45;
    const dx=ax-bx, dy=ay-centerY;
    const dist=Math.hypot(dx,dy);
    if (dist<1) {pin.line.setAttribute('d','');return;}
    const rim=1/Math.hypot(dx/(layout.width*.34),dy/(layout.height*.41));
    const tail=Math.min(rim,Math.max(0,1-10/dist));
    const head=Math.max(tail,1-3.6/dist);
    pin.line.setAttribute('d','M'+(bx+dx*tail)+' '+(centerY+dy*tail)+' L'+(bx+dx*head)+' '+(centerY+dy*head));
  }
  function paintActive() {
    const active=hot || selected?.id;
    for (const cat of cats) {
      const pin=pins.get(cat.id);
      pin.line.classList.toggle('active',cat.id===active);
      pin.node.classList.toggle('is-selected',cat.id===active);
    }
    for (const place of places.values()) {
      place.group.classList.toggle('active',place.ids.includes(active));
    }
  }
  function hideTip() {
    if (hot) {
      const pin = pins.get(hot);
      pin.node.classList.remove('is-hot');
      pin.button.removeAttribute('aria-describedby');
    }
    hot = null;
    tip.hidden = true;
    paintActive();
  }
  function placeTip() {
    if (!hot) return;
    const pin = pins.get(hot);
    if (pin.node.hidden) return hideTip();
    const r = pin.button.getBoundingClientRect(), box = viewport.getBoundingClientRect();
    if (r.right < box.left || r.left > box.right || r.bottom < box.top || r.top > box.bottom) return hideTip();
    const right = r.right-box.left+4;
    const x = right+tip.offsetWidth < box.width-8 ? right : r.left-box.left-tip.offsetWidth-4;
    tip.style.left = clamp(x,8, Math.max(8,box.width-tip.offsetWidth-8))+'px';
    tip.style.top = clamp(r.top-box.top+r.height*.30,6,box.height-tip.offsetHeight-6)+'px';
  }
  function showTip(cat) {
    hideTip();
    if (!panel.hidden) return;
    hot = cat.id;
    const {node,button} = pins.get(cat.id);
    node.classList.add('is-hot');
    button.setAttribute('aria-describedby','tip');
    tip.textContent = cat.name;
    tip.hidden = false;
    paintActive();
    placeTip();
  }
  function paint() {
    if (!initialized) return;
    let {x,y,scale} = transform();
    const w = viewport.clientWidth, h = viewport.clientHeight;
    const px = Math.min(w*.32, 150);
    const py = selected && mobile() && !shortLandscape() ? 0 : Math.min(h*.28, 120);
    const x1 = clamp(x, px-1470*scale, w-px-160*scale);
    const y1 = clamp(y, py-952*scale, h-py-205*scale);
    if (x!==x1 || y!==y1) { camera.moveTo(x1,y1); x=x1; y=y1; }
    viewport.classList.toggle('close-view',scale/overview>2.3);
    for (const cat of cats) {
      const pin=pins.get(cat.id), layout=portraitLayout(cat,scale);
      const place=places.get(cat.mapLabel);
      const ax=x+place.x*scale, ay=y+place.y*scale;
      const bx=ax+layout.dx, by=ay+layout.dy;
      pin.node.hidden=bx+layout.width/2<0 || bx-layout.width/2>w || by+32<0 || by-layout.height>h;
      pin.node.classList.toggle('on-point',Boolean(layout.direct));
      pin.node.classList.toggle('name-above',Boolean(layout.nameAbove));
      pin.node.style.left=bx+'px';
      pin.node.style.top=by+'px';
      pin.node.style.setProperty('--cat-height',layout.height+'px');
      pin.node.style.setProperty('--cat-width',layout.width+'px');
      pin.node.style.setProperty('--caption-shift',(layout.captionShift||0)+'px');
      setLine(pin,ax,ay,bx,by,layout);
    }
    for (const place of places.values()) {
      place.group.setAttribute('transform','translate('+(x+place.x*scale)+' '+(y+place.y*scale)+')');
    }
    paintActive();
    get('zoom-in').disabled = scale>=maxScale-.001;
    get('zoom-out').disabled = scale<=overview+.001;
    placeTip();
  }
  function beginPanel(trigger) {
    if (panel.hidden) {cameraAtOpen = transform(); openedFrom = trigger || document.activeElement;}
    hideTip();
    panel.hidden = false;
    document.body.classList.add('panel-open');
  }
  function closePanel() {
    if (panel.hidden) return;
    const origin = openedFrom, saved = cameraAtOpen;
    selected = null; directory = null; openedFrom = null; cameraAtOpen = null;
    panel.hidden = true;
    document.body.classList.remove('panel-open');
    allButton.setAttribute('aria-expanded','false');
    if (saved) cameraTo(saved.scale,saved.x,saved.y);
    paint();
    (origin?.isConnected && origin.getClientRects().length ? origin : viewport).focus({preventScroll:true});
    saveAddress('return');
  }
  function photoGallery(cat, photos) {
    const gallery = element('section', 'photo-gallery');
    gallery.setAttribute('aria-label', 'Фотографии породы «' + cat.name + '»');
    const carousel = element('div', 'photo-carousel');
    const viewer = get('photo-viewer');
    const strip = element('div', 'photo-strip');
    strip.tabIndex = 0;
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', 'Снимки. Листай стрелками влево и вправо');
    const bar = element('div', 'photo-bar');
    const openButton = element('button', 'photo-open', 'Открыть галерею');
    openButton.type = 'button';
    openButton.setAttribute('aria-haspopup', 'dialog');
    const counter = element('span', 'photo-counter');
    counter.setAttribute('role', 'status');
    counter.setAttribute('aria-atomic', 'true');
    const nav = element('div', 'photo-nav');
    function arrow(label, className) {
      const button = element('button', className);
      button.type = 'button';
      button.setAttribute('aria-label', label);
      button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#back-icon"/></svg>';
      return button;
    }
    const previous = arrow('Предыдущее фото', 'photo-prev');
    const next = arrow('Следующее фото', 'photo-next');
    for (const photo of photos) {
      const img = element('img');
      img.src = photo.src;
      img.alt = photo.alt;
      img.decoding = 'async';
      img.draggable = false;
      strip.append(img);
    }
    let current = -1;
    function update(index) {
      if (current === index) return;
      current = index;
      counter.textContent = (index + 1) + ' / ' + photos.length;
      counter.setAttribute('aria-label', 'Фото ' + (index + 1) + ' из ' + photos.length);
      previous.setAttribute('aria-disabled', String(index === 0));
      next.setAttribute('aria-disabled', String(index === photos.length - 1));
    }
    function goTo(index) {
      strip.scrollLeft = strip.clientWidth * index;
      update(index);
    }
    function expand(index) {
      if (viewer.open) return;
      gallery.style.height = gallery.offsetHeight + 'px';
      get('viewer-title').textContent = cat.name;
      get('viewer-content').append(carousel);
      viewer.showModal();
      goTo(index);
      saveAddress();
      viewer.addEventListener('close', () => {
        const lastPhoto = current;
        gallery.append(carousel);
        gallery.style.height = '';
        goTo(lastPhoto);
        if (gallery.isConnected) {
          openButton.focus({preventScroll:true});
          saveAddress('return');
        }
      }, {once:true});
    }
    openButton.addEventListener('click', () => expand(current));
    strip.addEventListener('click', event => {
      if (event.target.tagName === 'IMG') expand(Array.from(strip.children).indexOf(event.target));
    });
    previous.addEventListener('click', () => goTo(Math.max(0, current - 1)));
    next.addEventListener('click', () => goTo(Math.min(photos.length - 1, current + 1)));
    strip.addEventListener('scroll', () => {
      if (strip.clientWidth) update(clamp(Math.round(strip.scrollLeft / strip.clientWidth), 0, photos.length - 1));
    }, {passive:true});
    nav.append(previous, counter, next);
    bar.append(openButton, nav);
    carousel.append(strip, bar);
    gallery.append(carousel);
    update(0);
    return gallery;
  }
  function cardParagraph(copy) {
    const paragraph = element('p');
    let start = 0;
    for (const match of copy.matchAll(/\[([^\]]+)\]\(\?breed=([a-z-]+)\)/g)) {
      const target = cats.find(cat => cat.id === match[2]);
      const link = element('a', 'breed-link', match[1]);
      link.href = '?breed=' + target.id;
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showCard(target, link, true);
      });
      paragraph.append(copy.slice(start, match.index), link);
      start = match.index + match[0].length;
    }
    paragraph.append(copy.slice(start));
    return paragraph;
  }
  function showCard(cat, trigger, centerOnBreed) {
    beginPanel(trigger);
    if (!centerOnBreed) directory = null;
    selected = cat;
    panel.classList.remove('directory');
    get('panel-back').hidden = !directory;
    allButton.setAttribute('aria-expanded','false');
    get('card-city').textContent = cat.location;
    const title = element('h2','',cat.name); title.id = 'panel-title'; title.tabIndex = -1;
    const intro=element('div','card-intro');
    const milestone=element('p','milestone');
    milestone.append(element('strong','milestone-year',cat.year),element('span','milestone-event',cat.event));
    intro.append(title,milestone,portrait(cat,'card-portrait'));
    const text=element('div','card-text');
    for (const {title, paragraphs} of cat.sections) {
      const section = element('section', 'card-section');
      section.append(element('h3', '', title));
      for (const copy of paragraphs) section.append(cardParagraph(copy));
      text.append(section);
    }
    content.replaceChildren(intro);
    const photos = window.CAT_PHOTOS?.[cat.id];
    if (photos && photos.length) content.append(photoGallery(cat, photos));
    content.append(text);
    content.scrollTop = 0;
    positionCard(cat, centerOnBreed);
    title.focus({preventScroll:true});
    saveAddress();
  }
  function positionCard(cat, centerOnBreed) {
    const w = viewport.clientWidth, h = viewport.clientHeight, t = transform();
    const currentX = t.x+cat.x*t.scale+portraitLayout(cat,t.scale).dx;
    const bottomSheet = mobile() && !shortLandscape();
    const left = !bottomSheet && currentX > w/2;
    panel.classList.toggle('on-left',left);
    const panelRect = panel.getBoundingClientRect(), box = viewport.getBoundingClientRect();
    const scale = (bottomSheet || centerOnBreed) ? Math.max(t.scale, Math.min(1.5,overview*2.2)) : t.scale;
    const layout = portraitLayout(cat,scale);
    if (bottomSheet) {
      const visible=Math.max(0,panelRect.top-box.top);
      cameraTo(scale,w/2-cat.x*scale-layout.dx,(visible+layout.height)*.5-cat.y*scale-layout.dy);
    } else {
      const leftEdge=left ? panelRect.right-box.left : 0;
      const rightEdge=left ? w : panelRect.left-box.left;
      const inset=layout.width/2+8;
      if (centerOnBreed) {
        cameraTo(scale,(leftEdge+rightEdge)/2-cat.x*scale-layout.dx,(h+layout.height)/2-cat.y*scale-layout.dy);
      } else {
        const visibleX=clamp(currentX,leftEdge+inset,rightEdge-inset);
        if (visibleX!==currentX) cameraTo(scale,t.x+visibleX-currentX,t.y);
      }
    }
    paint();
  }
  function wordForBreeds(n) {
    const end = n%10, teen = n%100>=11 && n%100<=14;
    return !teen && end===1 ? 'порода' : !teen && end>=2 && end<=4 ? 'породы' : 'пород';
  }
  function showDirectory(state, trigger, returning=false) {
    beginPanel(trigger);
    selected = null; directory = state;
    panel.classList.add('directory'); panel.classList.remove('on-left');
    allButton.setAttribute('aria-expanded','true');
    get('panel-back').hidden = true;
    const title = element('h2','','Все породы'); title.id='panel-title';
    const search = element('label','search-box');
    search.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#search-icon"/></svg>';
    const input = element('input'); input.type='search'; input.placeholder='Порода или место'; input.setAttribute('aria-label','Найти породу или место'); input.value=state.query;
    search.append(input);
    const count = element('div','result-count'); count.setAttribute('role','status');
    const results = element('div','results');
    function filterList() {
      state.query = input.value;
      const query = normalize(input.value);
      const matches = sorted.filter(cat => normalize(cat.name+' '+cat.location+' '+cat.mapLabel).includes(query));
      count.textContent = matches.length+' '+wordForBreeds(matches.length);
      results.replaceChildren();
      for (const cat of matches) {
        const row = element('button','result'); row.dataset.breed=cat.id;
        const label = element('span');
        label.append(element('strong','',cat.name),element('small','',cat.location));
        row.append(portrait(cat),label);
        row.addEventListener('click',() => {
          state.scroll=results.scrollTop; state.last=cat.id;
          saveAddress('replaceState');
          showCard(cat,row,true);
        });
        results.append(row);
      }
      if (!matches.length) results.append(element('p','empty','Совпадений нет. Попробуйте другое название или место.'));
    }
    input.addEventListener('input',() => {filterList();saveAddress('replaceState');});
    content.replaceChildren(title,search,count,results);
    filterList(); results.scrollTop=state.scroll||0;
    paint();
    const last = state.last && results.querySelector('[data-breed="'+state.last+'"]');
    (last || (mobile()?get('panel-close'):input)).focus({preventScroll:true});
    saveAddress(returning ? 'return' : 'pushState');
  }
  for (const cat of ordered) {
    const node=element('div','pin'); node.dataset.breed=cat.id;
    const button=element('button','cat-button');
    button.setAttribute('aria-label',cat.name); button.setAttribute('aria-haspopup','dialog');
    button.append(portrait(cat));
    button.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch' && !gesture) showTip(cat);});
    button.addEventListener('pointerleave',hideTip);
    button.addEventListener('focus',()=>{if(button.matches(':focus-visible'))showTip(cat);});
    button.addEventListener('blur',hideTip);
    button.addEventListener('click',()=>showCard(cat,button,false));
    const name=element('span','pin-name',cat.name);
    name.setAttribute('aria-hidden','true');
    button.append(name);
    node.append(button); markers.append(node);
    const line=svg('path'); line.classList.add('leader');
    line.setAttribute('marker-end','url(#arrow)'); line.dataset.breed=cat.id;
    get('leaders').insertBefore(line,get('leaders').querySelector('.map-place'));
    pins.set(cat.id,{node,button,line});
    // Coordinates from independent historical records may differ by a few hundred metres.
    const key=cat.mapLabel;
    if (!places.has(key)) {
      const group=svg('g'); group.classList.add('map-place'); group.dataset.place=key;
      const dot=svg('circle'); dot.setAttribute('r','2.6');
      const label=svg('text'); label.textContent=key;
      const west=['Санкт-Петербург','Москва','Ростов-на-Дону','Усть-Каменогорск'].includes(key);
      label.setAttribute('text-anchor',west?'end':'start');
      label.setAttribute('x',west?'-6':'6');
      label.setAttribute('y',key==='Санкт-Петербург'?'1':key.startsWith('Архангельск')?'24':'13');
      group.append(dot,label); get('leaders').append(group);
      places.set(key,{group,x:cat.x,y:cat.y,ids:[]});
    }
    places.get(key).ids.push(cat.id);
  }
  let gesture = null, suppressUntil = 0;
  viewport.addEventListener('pointerdown',event => {
    if (!gesture) {
      suppressUntil = 0;
      gesture={id:event.pointerId,x:event.clientX,y:event.clientY,drag:false};
    }
    else gesture.drag=true;
  },true);
  window.addEventListener('pointermove',event=>{
    if (!gesture || gesture.id!==event.pointerId) return;
    if (Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)>7) {
      gesture.drag=true; viewport.classList.add('dragging'); hideTip();
    }
  },true);
  const finishGesture = () => {
    if (gesture?.drag) suppressUntil = performance.now()+300;
    viewport.classList.remove('dragging'); gesture=null;
  };
  window.addEventListener('pointerup',finishGesture,true);
  window.addEventListener('pointercancel',finishGesture,true);
  viewport.addEventListener('click',event=>{
    if (performance.now()<suppressUntil && event.detail!==0) { event.preventDefault(); event.stopImmediatePropagation(); }
  },true);
  viewport.addEventListener('wheel',hideTip,{passive:true});
  allButton.addEventListener('click',()=> {
    if (!panel.hidden && directory && !selected) closePanel();
    else showDirectory({query:''},allButton);
  });
  get('panel-close').addEventListener('click',closePanel);
  get('panel-back').addEventListener('click',()=>{if(directory)showDirectory(directory,null,true);});
  get('zoom-in').addEventListener('click',()=>setZoom(1.48));
  get('zoom-out').addEventListener('click',()=>setZoom(1/1.48));
  get('reset-view').addEventListener('click',()=>fit(true));
  const viewer = get('photo-viewer');
  get('viewer-close').addEventListener('click', () => viewer.close());
  function photoKeys(event) {
    if (!selected || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const button = event.currentTarget.querySelector(event.key === 'ArrowLeft' ? '.photo-prev' : '.photo-next');
    if (button) {
      event.preventDefault();
      button.click();
    }
  }
  panel.addEventListener('keydown', event => {
    if (event.target.closest('.photo-gallery')) photoKeys(event);
  });
  viewer.addEventListener('keydown', photoKeys);
  window.addEventListener('keydown',event=>{
    if (viewer.open) return;
    if(event.key==='Escape' && !panel.hidden){event.preventDefault();closePanel();return;}
    if(event.altKey || event.metaKey || event.ctrlKey || !viewport.contains(document.activeElement)) return;
    const t=transform(), step=event.shiftKey ? 160 : 70;
    const delta={ArrowLeft:[step,0],ArrowRight:[-step,0],ArrowUp:[0,step],ArrowDown:[0,-step]}[event.key];
    if(delta) camera.moveTo(t.x+delta[0],t.y+delta[1]);
    else if(event.key==='+' || event.key==='=') setZoom(1.48);
    else if(event.key==='-') setZoom(1/1.48);
    else if(event.key==='Home') fit(true);
    else return;
    event.preventDefault(); hideTip();
  });
  camera.on('transform',paint);
  fit(false);
  function saveAddress(mode='pushState') {
    if (readingAddress) return;
    const url = new URL(location.href);
    for (const key of ['breed','view','list']) url.searchParams.delete(key);
    if (selected) url.searchParams.set('breed',selected.id);
    else if (directory) url.searchParams.set('list','1');
    if (viewer.open) url.searchParams.set('view','photos');
    if (mode==='return' && url.href!==location.href && history.state?.previous===url.href) {
      history.back();
      return;
    }
    if (url.href===location.href || mode==='return') mode='replaceState';
    const previous = mode==='pushState' ? location.href : history.state?.previous;
    history[mode]({directory,previous},'',url);
  }
  function readAddress() {
    const params = new URLSearchParams(location.search);
    const cat = cats.find(item => item.id===params.get('breed'));
    const photos = Boolean(cat && params.get('view')==='photos');
    readingAddress = true;
    try {
      if (viewer.open && (!photos || selected!==cat)) viewer.close();
      if (cat) {
        if (selected!==cat) {
          directory = history.state?.directory || null;
          showCard(cat,directory ? allButton : pins.get(cat.id).button,true);
        }
        if (photos && !viewer.open) content.querySelector('.photo-open')?.click();
      } else if (params.get('list')==='1') {
        const restored = history.state?.directory || {query:''};
        if (selected || !directory || directory.query!==restored.query || directory.last!==restored.last) {
          showDirectory(restored,allButton);
        }
      } else {
        closePanel();
      }
    } finally {
      readingAddress = false;
    }
  }
  window.addEventListener('popstate',readAddress);
  readAddress();
  let frame;
  const observer = new ResizeObserver(()=>{
    cancelAnimationFrame(frame); frame=requestAnimationFrame(()=>fit(false));
  });
  observer.observe(viewport);
})();
