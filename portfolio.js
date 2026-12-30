'use strict';
const $ = s => document.querySelector(s);
const all = s => Array.from(document.querySelectorAll(s));
const root = document.documentElement;
const theme = $('#theme'), menu = $('#hamburger'), nav = $('#links');
function setTheme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-pressed', String(dark));
  theme.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
}
setTheme(root.dataset.theme === 'dark');
theme.onclick = () => {
  setTheme(root.dataset.theme !== 'dark');
  try {localStorage.theme = root.dataset.theme} catch {}
};
function expand(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  nav.classList.toggle('open',open);
}
menu.onclick = () => expand(!nav.classList.contains('open'));
document.addEventListener('click', e => {if (!menu.contains(e.target)) expand(false)});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {expand(false);menu.focus()}
});
document.addEventListener('focusin',e => {
  if (!nav.contains(e.target) && !menu.contains(e.target)) expand(false);
});
const links = all('nav a');
const sections = links.map(link => $(link.hash));
const header = $('header'), track = $('.reading');
const die = $('.die'), carrier = $('.interposer'), guides = $('.guides');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const timelines = CSS.supports('(animation-timeline:scroll()) and (animation-range:0px 100px)');
const ease = 'cubic-bezier(.2,.75,.2,1)';
let frame = 0, previous = -2;

// Preserve native wheel, touch and keyboard scrolling. Older browsers use
// the same vertical offsets as the compositor-driven timelines in CSS.
function trackPosition() {
  frame = 0;
  const y = Math.max(0,window.scrollY);
  const maxY = Math.max(1,root.scrollHeight - innerHeight);
  const section = y >= maxY - 2 ? sections.length - 1 :
    sections.reduce((index,el,i) => el.getBoundingClientRect().top <= Math.max(100,innerHeight * .31) ? i : index,-1);
  if (section !== previous) {
    links.forEach((a,i) => {
      a.classList.toggle('active',i === section);
      if (i === section) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
    previous = section;
  }
  header.classList.toggle('scrolled',y > 6);
  if (!timelines && !reduced.matches) {
    const run = innerWidth <= 760 ? Math.min(540,Math.max(365,innerHeight * .62)) :
      Math.min(430,Math.max(300,innerWidth * .29));
    const t = Math.min(1,y/run);
    die.style.transform = 'translate3d(0,'+t*27+'%,0)';
    carrier.style.transform = 'translate3d(0,'+t*13+'%,0)';
    guides.style.opacity = String(.62*Math.max(0,1-t/.64));
    track.style.transform = 'scaleX('+Math.min(1,y/maxY)+')';
  }
}
function queueUpdate() {
  if (!frame) frame = requestAnimationFrame(trackPosition);
}
window.addEventListener('scroll',queueUpdate,{passive:true});
window.addEventListener('resize',queueUpdate);
window.addEventListener('pageshow',queueUpdate);
trackPosition();

// Content is fully visible by default, including with scripts disabled.
// Only animate newly arriving items. A fast jump never hides the destination.
const moving = new Map();
function move(el,from,ms=610,delay=0) {
  if (reduced.matches || !el.animate) return;
  moving.get(el)?.cancel();
  const animation = el.animate([from,{opacity:1,translate:'0 0'}],
    {duration:ms,delay,easing:ease,fill:'backwards'});
  moving.set(el,animation);
  animation.onfinish = () => moving.delete(el);
}
function rise(el,delay=0,offset=30) {
  move(el,{opacity:.12,translate:'0 '+offset+'px'},640,delay);
}
if (!reduced.matches && !location.hash && scrollY < 2) {
  all('.bio > *').forEach((el,i) => rise(el,i*48,16));
  if ($('.processor').animate) $('.processor').animate([{opacity:.25,scale:'.975'},{opacity:1,scale:'1'}],{duration:720,easing:ease});
}
let arrivals;
if ('IntersectionObserver' in window) {
  arrivals = new IntersectionObserver(entries => {
    let lastY = -Infinity, delay = 0;
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      arrivals.unobserve(e.target);
      const y = e.boundingClientRect.top;
      if (y < innerHeight*.48 || reduced.matches || e.target.matches(':focus-within')) continue;
      delay = Math.abs(lastY-y)<8 ? delay+55 : 0;
      lastY = y;
      rise(e.target,delay,e.target.matches('.card') ? 38 : 25);
    }
  });
  all('#skills h2,.expertise>div,.project-head,.card,#experience .split>div:first-child,.jobs article,#education h2,.knowledge article,#contact .split>*')
    .forEach(el => {if (el.getBoundingClientRect().top >= innerHeight - 2) arrivals.observe(el)});
}
reduced.addEventListener('change',() => {
  for (const animation of moving.values()) animation.cancel();
  moving.clear();
  if (!timelines) [die,carrier,track,guides].forEach(el=>el.removeAttribute('style'));
  queueUpdate();
});

const filters = all('[data-filter]'), cards = all('.card');
filters.forEach(f => f.onclick = () => {
  if (f.getAttribute('aria-pressed') === 'true') return;
  const old = new Map(cards.filter(c=>!c.hidden).map(c=>[c,c.getBoundingClientRect()]));
  filters.forEach(b => b.setAttribute('aria-pressed',String(b===f)));
  cards.forEach(c => {
    arrivals?.unobserve(c);
    moving.get(c)?.cancel();
    moving.delete(c);
    c.hidden = f.dataset.filter !== 'all' && !c.dataset.focus.split(' ').includes(f.dataset.filter);
  });
  const next = cards.filter(c=>!c.hidden).map(c=>[c,c.getBoundingClientRect()]);
  for (const [c,rect] of next) {
    if (rect.top > innerHeight || rect.bottom < 0) continue;
    const start = old.get(c);
    if (!start) move(c,{opacity:.12,translate:'0 16px'},380,45);
    else if (rect.x !== start.x || rect.y !== start.y) {
      const dx = start.x-rect.x, dy = start.y-rect.y;
      move(c, {opacity:.76,translate:Math.abs(dy)>48 ? '0 24px' : dx+'px '+dy+'px'},420);
    }
  }
  queueUpdate();
});
let resetCopy;
$('#copy-email').onclick = async () => {
  const feedback = $('.email small'), email = $('.email a');
  clearTimeout(resetCopy);
  try {
    await navigator.clipboard.writeText(email.textContent);
    feedback.textContent = 'Copied!';
  } catch {
    const range = document.createRange(), selection = window.getSelection();
    range.selectNodeContents(email);
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = document.execCommand('copy') ? 'Copied!' : 'Email selected';
  }
  resetCopy = setTimeout(() => feedback.textContent = '',3000);
};

// Program-order expectations from the RISC-V testbench, independent of cycle timing.
const program = [
  ['addi x1, x0, 10',10,'x0 is always zero. Adding 10 sets the first input.'],
  ['addi x2, x0, 3',3,'This instruction also reads x0, so it can execute independently of the first.'],
  ['add x3, x1, x2',13,'The adder needs both inputs. Once x1 and x2 are ready, it adds 10 and 3.'],
  ['sub x4, x1, x2',7,'The subtraction uses the same two inputs as the add. It can run without waiting for x3.'],
  ['xor x5, x3, x4',10,'Both arithmetic results must be available. Bitwise XOR of 1101 and 0111 gives 1010.'],
  ['addi x6, x5, 5',15,'Adding 5 to x5 finishes the dependency chain. The testbench checks all six registers.']
];
function walkthrough(demo) {
  const box = demo.querySelector('.cases');
  const output = demo.querySelector('output'), note = demo.querySelector('[aria-live] p');
  function add(label, onClick) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => {
      onClick();
      const rect = demo.getBoundingClientRect(), frame = dialog.getBoundingClientRect();
      if (rect.bottom > frame.bottom - 10) {
        dialog.scrollTop += Math.min(rect.top - frame.top, rect.bottom - frame.bottom + 18);
      }
    };
    box.append(button);
  }
  if (demo.dataset.demo === 'cache') {
    let lines, dirty;
    const update = message => {
      output.textContent = lines.map(x => x + (dirty && x === 'A' ? '*' : '')).join(' > ');
      note.textContent = message;
    };
    const reset = () => {
      lines = ['A','B','C','D'];
      dirty = true;
      update('Least to most recently used. The asterisk marks a dirty line.');
    };
    for (const key of 'ABCDE') add('Read '+key, () => {
      const index = lines.indexOf(key);
      const [victim] = lines.splice(Math.max(index,0),1);
      lines.push(key);
      if (index !== -1) update('Hit. '+key+' moves to the most recently used position. No eviction.');
      else {
        const write = victim === 'A' && dirty;
        if (write) dirty = false;
        update('Miss. '+ (write ? 'Write back dirty A' : 'Evict clean '+victim+' without a writeback') + ', then fill '+key+'.');
      }
    });
    add('Reset',reset);
    reset();
  } else if (demo.dataset.demo === 'core') {
    function show(i) {
      Array.from(box.children).forEach((b,j) => b.setAttribute('aria-pressed',String(i === j)));
      const [asm, result, explanation] = program[i];
      output.textContent = asm + '  |  x' + (i+1) + ' = ' + result;
      note.textContent = explanation;
    }
    program.forEach((_,i) => add('x'+(i+1), () => show(i)));
    show(0);
  } else {
    let valid = true, ready = false;
    function edge() {
      [valid,ready].forEach((v,i) => {
        const button = box.children[i];
        button.setAttribute('aria-pressed',String(v));
        button.textContent = (i ? 'TREADY' : 'TVALID') + ' = ' + Number(v);
      });
      output.textContent = valid && ready ? 'Transfer · packet complete' : valid ? 'Stall · no transfer' : 'Idle · no transfer';
      note.textContent = !valid ? 'No valid beat is offered. TLAST has no effect on this edge.' :
        ready ? 'Both signals are high. The receiver accepts the final beat and the monitor can close the packet.' :
        'The receiver is applying backpressure. The sender must keep TVALID high and hold TDATA and TLAST steady until acceptance.';
    }
    add('TVALID', () => {valid = !valid;edge()});
    add('TREADY', () => {ready = !ready;edge()});
    edge();
  }
}
const dialog = $('#case'), detail = $('#detail');
let activeHash = '';
function route() {
  const hash = location.hash;
  if (hash === activeHash) return;
  const template = /^#project\/[a-z]+$/.test(hash) && document.getElementById('case-'+hash.slice(9));
  if (!template) {
    if (dialog.open) dialog.close();
    activeHash = '';
    return;
  }
  activeHash = hash;
  detail.replaceChildren(template.content.cloneNode(true));
  const demo = detail.querySelector('.demo');
  if (demo) walkthrough(demo);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
all('a[href^="#project/"]').forEach(a => a.onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState({fromPortfolio:true},'',a.hash);
  route();
});
function dismiss() {
  if (history.state?.fromPortfolio) history.back();
  else {
    const section = activeHash === '#project/cache' ? '#skills' : '#projects';
    history.replaceState(null,'',section);
    route();
    $(section).scrollIntoView({behavior:'instant'});
  }
}
$('#exit').onclick = dismiss;
dialog.oncancel = event => {event.preventDefault();dismiss()};
dialog.onclick = event => {if (event.target === dialog) dismiss()};
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);
route();
