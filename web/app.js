(() => {
  'use strict';
  const chapters = JSON.parse(document.getElementById('novel-data').textContent);
  const $ = id => document.getElementById(id);
  const mainBook = chapters[0].book;
  const books = [...new Set(chapters.map(ch => ch.book))].reverse();
  const chaptersByBook = new Map(books.map(book => [book, chapters.filter(ch => ch.book === book)]));
  const smallScreen = matchMedia('(max-width:760px)');
  const storage = {get(key) {try {return localStorage.getItem(key);} catch {return null;}}, set(key,value) {try {localStorage.setItem(key,value);} catch {}}};
  let current = 0, frame = 0, restorePending = false;
  let fontSize = Number(storage.get('ethan-font-size')) || (smallScreen.matches ? 18 : 19);
  let saved = null;
  try {saved = JSON.parse(storage.get('ethan-reading'));} catch {}
  if (!saved || !chaptersByBook.get(mainBook).some(ch => ch.slug === saved.slug)) saved = null;
  const initialSaved = saved;
  function titleParts(ch) {
    const [label,...rest] = ch.title.split('：');
    const [title,...subtitle] = rest.join('：').split('——');
    return {label,title:title || label,subtitle:subtitle.join('——')};
  }
  function escapeHTML(value) {return String(value).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function href(ch) {return '#chapter/' + encodeURIComponent(ch.slug);}
  function chapterLink(ch) {
    const t = titleParts(ch);
    return `<a class="chapter-link" href="${href(ch)}" data-slug="${ch.slug}" data-search="${escapeHTML(ch.book + ' ' + ch.title + ' ' + ch.chapter)}"><span class="chapter-number">${ch.chapter ? String(ch.chapter).padStart(2,'0') : '序'}</span><span class="chapter-link-title">${escapeHTML(t.title)}${t.subtitle ? `<small>${escapeHTML(t.subtitle)}</small>` : ''}</span></a>`;
  }
  $('chapter-list').innerHTML = books.map(book =>
    `<div class="chapter-group"><h3>${escapeHTML(book)}</h3>${chaptersByBook.get(book).map(chapterLink).join('')}</div>`
  ).join('');
  const links = [...$('chapter-list').querySelectorAll('.chapter-link')];
  const groups = [...$('chapter-list').querySelectorAll('.chapter-group')];
  function closeMenu(focus = false) {
    $('contents').classList.remove('open'); $('backdrop').hidden = true;
    document.body.classList.remove('menu-open'); $('menu-toggle').setAttribute('aria-expanded','false');
    if (focus && smallScreen.matches) $('menu-toggle').focus();
  }
  function openMenu() {
    $('chapter-search').value = ''; filterChapters();
    if (smallScreen.matches) {
      $('contents').classList.add('open'); $('backdrop').hidden = false;
      document.body.classList.add('menu-open'); $('menu-toggle').setAttribute('aria-expanded','true');
    }
    $('chapter-search').focus();
    links.find(link => link.dataset.slug === chapters[current].slug).scrollIntoView({block:'nearest'});
  }
  $('menu-toggle').onclick = () => $('contents').classList.contains('open') ? closeMenu(true) : openMenu();
  $('close-menu').onclick = () => closeMenu(true);
  $('backdrop').onclick = () => closeMenu(true);
  $('show-contents').onclick = openMenu;
  smallScreen.addEventListener('change',() => closeMenu());
  document.addEventListener('keydown',event => {
    if (!$('contents').classList.contains('open')) return;
    if (event.key === 'Escape') closeMenu(true);
    if (event.key === 'Tab') {
      const focusable = [...$('contents').querySelectorAll('button,input,a')].filter(el => !el.hidden);
      const first=focusable[0], last=focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {event.preventDefault();last.focus();}
      else if (!event.shiftKey && document.activeElement === last) {event.preventDefault();first.focus();}
    }
  });
  function filterChapters() {
    const query = $('chapter-search').value.trim().toLowerCase();
    links.forEach(link => link.hidden = !link.dataset.search.toLowerCase().includes(query));
    for (const group of groups) group.hidden = !group.querySelector('.chapter-link:not([hidden])');
    $('no-results').hidden = links.some(link => !link.hidden);
  }
  $('chapter-search').addEventListener('input',filterChapters);
  function updateFont() {
    fontSize = Math.min(26,Math.max(16,fontSize));
    document.documentElement.style.setProperty('--font-size',fontSize + 'px');
    $('font-value').textContent = fontSize;
    $('font-smaller').disabled = fontSize <= 16; $('font-larger').disabled = fontSize >= 26;
    storage.set('ethan-font-size',String(fontSize));
  }
  $('font-smaller').onclick = () => {fontSize--;updateFont();updateProgress();};
  $('font-larger').onclick = () => {fontSize++;updateFont();updateProgress();};
  updateFont();
  document.querySelector('.skip').onclick = event => {event.preventDefault();$('reader').scrollIntoView();$('reader').focus({preventScroll:true});};
  function setNavigation(id,ch) {
    const link=$(id);
    if (ch) {link.href=href(ch);link.removeAttribute('aria-disabled');link.removeAttribute('tabindex');link.title=ch.title;}
    else {link.removeAttribute('href');link.setAttribute('aria-disabled','true');link.tabIndex=-1;link.title='';}
  }
  function formatParagraph(paragraph) {
    if (paragraph.startsWith('> ')) return `<blockquote>${escapeHTML(paragraph.slice(2))}</blockquote>`;
    const note = /^[（(]|^——.*（/.test(paragraph) ? ' class="note"' : '';
    return `<p${note}>${escapeHTML(paragraph).replace(/\n/g,'<br>')}</p>`;
  }
  function render(scroll = true) {
    let slug;
    try {slug=decodeURIComponent(location.hash.replace(/^#chapter\//,''));} catch {slug='';}
    const index=chapters.findIndex(ch => ch.slug === slug);
    current = index >= 0 ? index : 0;
    const ch=chapters[current], t=titleParts(ch);
    const isMain = ch.book === mainBook;
    const bookChapters = chaptersByBook.get(ch.book);
    const bookIndex = bookChapters.indexOf(ch);
    $('featured-book').hidden = index >= 0;
    const cover = $('chapter-cover');
    cover.hidden = ch.slug !== cover.dataset.chapter;
    $('book-title').textContent = ch.book;
    $('book-genre').textContent = isMain ? 'ETHAN NOVELS · 经济学小说' : '新篇 · 现代玄幻';
    $('main-summary').hidden = !isMain;
    $('companion-summary').hidden = isMain;
    $('chapter-count').textContent = isMain ? `序章 + ${bookChapters.length - 1} 章` : `${bookChapters.length} 章`;
    const kicker = isMain ? t.label : ch.book + ' · ' + t.label;
    $('chapter-content').innerHTML = `<p class="chapter-kicker">${escapeHTML(kicker)}</p><h2 id="chapter-title">${escapeHTML(t.title)}</h2>${t.subtitle ? `<p class="chapter-subtitle">${escapeHTML(t.subtitle)}</p>` : ''}<div class="chapter-divider" aria-hidden="true"></div><div class="prose">${ch.paragraphs.map(formatParagraph).join('')}</div>`;
    document.title = index < 0 ? 'Ethan 的书房' : ch.title + ' · ' + ch.book;
    $('reading-position').textContent = `${String(bookIndex+1).padStart(2,'0')} / ${bookChapters.length} 篇 · 约 ${Math.max(1,Math.ceil(ch.characters / 450))} 分钟`;
    links.forEach(link => link.dataset.slug === ch.slug ? link.setAttribute('aria-current','page') : link.removeAttribute('aria-current'));
    setNavigation('previous',bookChapters[bookIndex-1]);setNavigation('next',bookChapters[bookIndex+1]);
    $('reading-end').textContent = bookIndex === bookChapters.length-1 ? '已读至最新章节 · 未完待续' : '不必赶路，故事会等你。';
    $('resume-banner').hidden = Boolean(location.hash) || !initialSaved;
    closeMenu();
    if (scroll) {$('reader').scrollIntoView({block:'start'});$('reader').focus({preventScroll:true});}
    updateProgress();
  }
  function position() {
    const article=$('chapter-content');
    return Math.max(0,Math.min(1,-article.getBoundingClientRect().top / Math.max(1,article.offsetHeight - innerHeight * .5)));
  }
  function updateProgress() {
    frame=0;
    const fraction=position();$('progress-bar').style.width = (fraction*100)+'%';
    const chapter = chapters[current];
    if (chapter.book === mainBook && !restorePending && $('resume-banner').hidden) {
      storage.set('ethan-reading',JSON.stringify({slug:chapter.slug,fraction}));
    }
  }
  function scheduleProgress() {if (!frame) frame=requestAnimationFrame(updateProgress);}
  addEventListener('scroll',scheduleProgress,{passive:true});
  addEventListener('resize',scheduleProgress);
  addEventListener('hashchange',() => render(Boolean(location.hash)));
  // A second tap on the current chapter still dismisses the mobile drawer.
  $('chapter-list').addEventListener('click',event => {
    const link=event.target.closest('a');
    if (link && link.hash === location.hash) {closeMenu();$('reader').scrollIntoView();$('reader').focus({preventScroll:true});}
  });
  $('resume-button').onclick = () => {
    if (!initialSaved) return;
    restorePending=true;
    history.replaceState(null,'',href(initialSaved));render(false);
    requestAnimationFrame(() => {
      const article=$('chapter-content');
      const fraction=Number.isFinite(initialSaved.fraction) ? Math.max(0,Math.min(1,initialSaved.fraction)) : 0;
      scrollTo(0,scrollY+article.getBoundingClientRect().top+fraction*Math.max(1,article.offsetHeight-innerHeight*.5));
      restorePending=false;updateProgress();
    });
  };
  render(Boolean(location.hash));
})();
