/* shared/app-bar.js — 상단 바 왼쪽 [포트폴리오 | 매매전략 | 현금흐름] 앱 전환(포트폴리오·매매전략·현금흐름 공용, 2026-12-25).
   세 앱이 같은 자리·같은 모양을 쓰도록 모양과 동작을 여기 한 곳에 둔다. 지금 앱이 파란 칩이라 화면 제목을 겸한다 —
   앱 제목(.app-name)은 눈에서만 감추고 화면 읽기 프로그램에는 남긴다.
   - 사용: <nav class="app-seg" data-app="portfolio"></nav><script src="../shared/app-bar.js?v=…"></script>
     nav 바로 뒤에서 동기로 불러 첫 그림부터 자리를 차지하게 한다(나중에 끼우면 옆 버튼이 밀린다).
   - 접힘(≤480px)에는 자리가 없어 감춘다 — 앱 이동은 ⋯ 메뉴가 맡는다. 비교 화면 안(html.embed)에서도 감춘다.
   - ⋯ 메뉴는 appBar.shown()으로 이미 보이는 항목(앱 이동)을 뺀다.
   - 색: 매매전략은 자기 변수(--fill·--accent), 나머지는 기본값 */
(function () {
  if (window.appBar) return;
  var APPS = [['portfolio', '포트폴리오'], ['signals', '매매전략'], ['retirement', '현금흐름']];
  var st = document.createElement('style');
  st.textContent =
    '.app-seg{display:flex;flex:0 0 auto;gap:2px;padding:2px;border-radius:10px;background:var(--fill,rgba(118,118,128,.12));}' +
    '.app-seg a{display:flex;align-items:center;height:28px;padding:0 12px;border-radius:8px;font-size:12.5px;font-weight:600;line-height:1;' +
      'white-space:nowrap;text-decoration:none;color:var(--text-secondary,#636366);transition:background .15s,color .15s;}' +
    '.app-seg a.on{background:rgba(0,122,255,.14);background:color-mix(in srgb,var(--accent,#007aff) 14%,transparent);color:var(--accent,#007aff);}' +
    '.app-seg a:not(.on):active{opacity:.6;}' +
    '.app-seg a:focus-visible{outline:2px solid var(--accent,#007aff);outline-offset:1px;}' +
    '.app-name{position:absolute!important;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}' +
    '@media(max-width:600px){.app-seg a{padding:0 9px;font-size:12px;}}' +
    '@media(max-width:480px){.app-seg{display:none;}}' +
    'html.embed .app-seg{display:none;}';
  (document.head || document.documentElement).appendChild(st);

  var nav = document.querySelector('nav.app-seg');
  function paint(app) {
    if (nav) [].forEach.call(nav.children, function (a) {
      var on = a.dataset.app === app;
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  if (nav) {
    var here = nav.dataset.app;
    nav.setAttribute('aria-label', '앱 전환');
    nav.innerHTML = APPS.map(function (x) { return '<a href="../' + x[0] + '/" data-app="' + x[0] + '">' + x[1] + '</a>'; }).join('');
    paint(here);
    nav.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;   // 새 탭으로 여는 동작은 브라우저에 맡긴다
      if (a.dataset.app === here) { e.preventDefault(); return; }   // 지금 앱 = 제목이라 눌러도 새로 부르지 않는다
      paint(a.dataset.app);   // 넘어가는 동안 누른 쪽이 파랗게 — 다음 화면의 칩 자리와 그대로 이어진다
    });
    // 뒤로 가기로 되살아난 화면은 누른 칩이 파란 채로 남아 있다
    window.addEventListener('pageshow', function (e) { if (e.persisted) paint(here); });
  }
  window.appBar = { shown: function () { return !!nav && getComputedStyle(nav).display !== 'none'; } };
})();
