/*
 * 오목지면시그 시그니처 오프닝 — 스트리머 게임시리즈 공통 부품(series-kit/parts/sig-opening).
 * 원본은 series-kit에만 있다. 이 사본을 직접 고치지 말고 원본을 고친 뒤 `node tools/sync.mjs sig-opening`.
 * 흐름(2.8초): 명찰 "오목지면시그" 등장 → 별 반짝임 → 게임 이름 카드 펼침 → 머무름 → 위로 사라짐.
 * 모든 움직임은 performance.now() 경과 시간 기준. 누르기·Enter·Space로 건너뜀. 브라우저당 24시간 1번.
 */
(function () {
  'use strict';
  var SIG = {"game":"스트리머 주식시장","accent":"#2f6bff","key":"stockMarket","autoStart":true,"icon":"<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"34\" height=\"34\" rx=\"9\" fill=\"#fff\" stroke=\"#2b2420\" stroke-width=\"3\"/><path d=\"M9 27l7-7 5 5 10-11\" fill=\"none\" stroke=\"#2f6bff\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"};
  var INTERVAL_MS = 24 * 60 * 60 * 1000;
  var T = { letter0: 250, step: 80, spark: 1000, lift: 1250, card: 1250, name: 1400, out: 2450, end: 2800 };
  var started = false;

  var CSS = '' +
    '.ojm-sig{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;background:#fff6e6;cursor:pointer;color:#2b2420;font-weight:700;-webkit-tap-highlight-color:transparent}' +
    '.ojm-sig::before{content:"";position:absolute;inset:-20%;background:radial-gradient(circle at 20% 25%,#ffe1ec 0 9%,transparent 10%),radial-gradient(circle at 82% 70%,#dff1ff 0 11%,transparent 12%),radial-gradient(circle at 75% 18%,#fff0b8 0 6%,transparent 7%),radial-gradient(circle at 15% 80%,#e4f6dc 0 8%,transparent 9%)}' +
    '.ojm-sig-stack{position:relative;display:grid;justify-items:center;gap:clamp(10px,2.2vw,18px);padding:0 16px;max-width:100%}' +
    '.ojm-sig-tag{position:relative;padding:clamp(10px,2vw,16px) clamp(18px,4vw,30px);background:#fff;border:3px solid #2b2420;border-radius:22px;box-shadow:5px 5px 0 #2b2420;opacity:0;transform-origin:50% 60%}' +
    '.ojm-sig-tag::after{content:"";position:absolute;left:50%;bottom:-13px;width:20px;height:20px;background:#fff;border:3px solid #2b2420;border-top:0;border-left:0;transform:translateX(-50%) rotate(45deg)}' +
    '.ojm-sig-name{display:flex;font-size:clamp(28px,6.4vw,54px);line-height:1.05;letter-spacing:-.01em}' +
    '.ojm-sig-name i{font-style:normal;display:inline-block;opacity:0}' +
    '.ojm-sig-spark{position:absolute;width:16px;height:16px;opacity:0}' +
    '.ojm-sig-card{display:flex;align-items:center;gap:clamp(8px,1.6vw,14px);max-width:100%;padding:clamp(10px,2vw,16px) clamp(16px,3.4vw,28px);background:var(--ojm-sig-accent);color:#fff;border:3px solid #2b2420;border-radius:18px;box-shadow:5px 5px 0 #2b2420;transform-origin:50% 0;transform:scaleY(0);opacity:0;font-size:clamp(20px,4.4vw,38px);line-height:1.15}' +
    '.ojm-sig-card span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;opacity:0}' +
    '.ojm-sig-card svg{width:clamp(26px,5vw,44px);height:auto;flex:none;opacity:0}' +
    '.ojm-sig.is-calm .ojm-sig-tag,.ojm-sig.is-calm .ojm-sig-name i,.ojm-sig.is-calm .ojm-sig-card,.ojm-sig.is-calm .ojm-sig-card span,.ojm-sig.is-calm .ojm-sig-card svg{opacity:1;transform:none}';

  function now() {
    return (window.performance && typeof window.performance.now === 'function') ? window.performance.now() : Date.now();
  }
  function clamp(v) { return Math.max(0, Math.min(1, v)); }
  function prog(t, s, d) { return clamp((t - s) / d); }
  function outBack(p) { var c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
  function outCubic(p) { return 1 - Math.pow(1 - p, 3); }
  function escapeText(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function track(name, data) {
    if (typeof window.onyuTelemetryTrack === 'function') { try { window.onyuTelemetryTrack(name, data); } catch (e) {} }
  }
  function reduceMotion() {
    var s = window.ONYU_STATE && window.ONYU_STATE.settings;
    if (s && s.reduceMotion) return true;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function build() {
    if (!document.getElementById('ojm-sig-style')) {
      var style = document.createElement('style');
      style.id = 'ojm-sig-style';
      style.textContent = CSS;
      (document.head || document.documentElement).appendChild(style);
    }
    var old = document.getElementById('sig-opening-stage');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var stage = document.createElement('div');
    stage.className = 'ojm-sig';
    stage.setAttribute('role', 'button');
    stage.setAttribute('tabindex', '0');
    stage.setAttribute('aria-label', SIG.game + ' 오프닝, 누르면 건너뛰기');
    stage.style.setProperty('--ojm-sig-accent', SIG.accent);
    var letters = '오목지면시그'.split('').map(function (c) { return '<i>' + c + '</i>'; }).join('');
    var sparks = [['-34px', '-18px', '#ffcf3f'], ['calc(100% + 14px)', '-8px', SIG.accent], ['-22px', '70%', '#ff8fb1'], ['calc(100% + 6px)', '78%', '#7fd3ff']]
      .map(function (s) {
        return '<svg class="ojm-sig-spark" style="left:' + s[0] + ';top:' + s[1] + '" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0l2.6 7.4L20 10l-7.4 2.6L10 20l-2.6-7.4L0 10l7.4-2.6z" fill="' + s[2] + '" stroke="#2b2420" stroke-width="1.5"/></svg>';
      }).join('');
    stage.innerHTML = '<div class="ojm-sig-stack"><div class="ojm-sig-tag"><span class="ojm-sig-name" aria-label="오목지면시그">' + letters + '</span>' + sparks +
      '</div><div class="ojm-sig-card">' + SIG.icon + '<span>' + escapeText(SIG.game) + '</span></div></div>';
    (document.body || document.documentElement).appendChild(stage);
    return stage;
  }

  function play(onDone) {
    var stage = build();
    var tag = stage.querySelector('.ojm-sig-tag');
    var letters = Array.prototype.slice.call(stage.querySelectorAll('.ojm-sig-name i'));
    var sparks = Array.prototype.slice.call(stage.querySelectorAll('.ojm-sig-spark'));
    var card = stage.querySelector('.ojm-sig-card');
    var name = card.querySelector('span');
    var icon = card.querySelector('svg');
    var stack = stage.firstChild;
    var calm = reduceMotion();
    var done = false;
    var raf = null;
    var t0 = now();
    var raf$ = window.requestAnimationFrame || function (cb) { return setTimeout(function () { cb(now()); }, 16); };
    var cancel$ = window.cancelAnimationFrame || clearTimeout;
    var hardStop = setTimeout(function () { finish('auto'); }, calm ? 900 : T.end + 200);
    track('signature_shown');

    function finish(reason) {
      if (done) return;
      done = true;
      clearTimeout(hardStop);
      if (raf !== null) cancel$(raf);
      document.removeEventListener('visibilitychange', onHide);
      track('signature_completed', { reason: reason || 'auto' });
      if (reason === 'skip') track('signature_skipped', { method: 'tap' });
      stage.style.transition = calm ? 'none' : 'opacity .25s ease';
      stage.style.opacity = '0';
      setTimeout(function () {
        if (stage.parentNode) stage.parentNode.removeChild(stage);
        if (typeof onDone === 'function') onDone();
      }, calm ? 0 : 260);
    }
    function onHide() { if (document.hidden) finish('hidden'); }
    stage.addEventListener('click', function () { finish('skip'); });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish('skip'); }
    });
    document.addEventListener('visibilitychange', onHide);
    try { stage.focus({ preventScroll: true }); } catch (e) {}

    if (calm) { stage.classList.add('is-calm'); return; }

    function frame(ts) {
      var t = Math.max(0, (typeof ts === 'number' ? ts : now()) - t0);
      var p = prog(t, 0, 550), lift = outCubic(prog(t, T.lift, 350));
      tag.style.opacity = String(Math.min(1, p * 3));
      tag.style.transform = 'translateY(' + ((1 - p) * 24 - lift * 6) + 'px) scale(' + ((0.6 + 0.4 * outBack(p)) * (1 - 0.12 * lift)) + ') rotate(' + ((1 - p) * -6) + 'deg)';
      for (var i = 0; i < letters.length; i += 1) {
        var q = prog(t, T.letter0 + i * T.step, 260);
        letters[i].style.opacity = String(Math.min(1, q * 2));
        letters[i].style.transform = 'translateY(' + ((1 - outBack(q)) * 10) + 'px)';
      }
      for (var j = 0; j < sparks.length; j += 1) {
        var r = prog(t, T.spark + j * 60, 400);
        sparks[j].style.opacity = String(r > 0 && r < 1 ? Math.sin(r * Math.PI) : 0);
        sparks[j].style.transform = 'scale(' + (0.4 + r) + ') rotate(' + (r * 90) + 'deg)';
      }
      var c = prog(t, T.card, 350);
      card.style.opacity = c > 0 ? '1' : '0';
      card.style.transform = 'scaleY(' + outBack(c) + ')';
      var n = prog(t, T.name, 300);
      name.style.opacity = String(n);
      if (icon) { icon.style.opacity = String(n); icon.style.transform = 'scale(' + (0.5 + 0.5 * outBack(n)) + ')'; }
      var o = prog(t, T.out, 350);
      stage.style.opacity = String(1 - o);
      stack.style.transform = 'translateY(' + (-6 * o) + 'px)';
      if (t >= T.end) { finish('auto'); return; }
      raf = raf$(frame);
    }
    raf = raf$(frame);
  }

  function maybeShow(onDone) {
    if (started) { if (typeof onDone === 'function') onDone(); return; }
    started = true;
    var key = 'ojmSigSplashLastShown_' + SIG.key + '_v2';
    var t = Date.now(), last = 0;
    try { last = Number(localStorage.getItem(key)) || 0; } catch (e) {}
    if (last > 0 && t >= last && t - last < INTERVAL_MS) { if (typeof onDone === 'function') onDone(); return; }
    var go = function () {
      play(function () {
        try { localStorage.setItem(key, String(Date.now())); } catch (e) {}
        if (typeof onDone === 'function') onDone();
      });
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go, { once: true });
  }

  window.ojmMaybeShowBootSplash = maybeShow;
  window.onyuMaybeShowBootSplash = maybeShow;
  if (SIG.autoStart) maybeShow();
}());
