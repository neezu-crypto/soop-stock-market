// series-kit login-modal — 시리즈 공통 로그인 창(2026-11-27). 원본은 비공개 저장소 series-kit, 사본을 직접 고치지 말 것.
// 로그인 3종(Google·카카오·스트리머 인증 신청/확인)과 "로그인 뒤 하던 동작 이어가기"를 한 부품으로 둔다.
// 창(dialog)·스타일은 부품이 직접 만든다. 서비스는 auth·functions와 몇 가지 설정만 넘긴다.
// 로그인 뒤 처리(지갑·권한 조회 등)는 onChange에서 서비스 코드가 한다.
//
//   import { createSeriesLogin } from './series-login.js?v=...';
//   const login = createSeriesLogin({ auth, functions, source: 'game-series-shop', kakaoAppKey: '...', onChange });
//   login.open();                       // 창 열기
//   login.open({ streamer: true });     // 스트리머 인증 화면으로 바로
//   login.require(() => doSomething()); // 로그인돼 있으면 바로 실행, 아니면 창을 열고 로그인 성공 뒤 실행
//   await login.isLoggedIn();           // Google·카카오 계정 또는 인증 스트리머면 true
//
// 브라우저 알림창(alert·confirm)은 쓰지 않는다. 안내는 창 안 상태 문구로만 보인다.
// Firebase 함수는 화면과 같은 SDK 판본을 써야 한다(판본이 다르면 auth 객체를 못 알아봄).
// sdk 옵션을 주면 그것을, 없으면 12.16.0을 필요할 때 불러온다.
const SDK_BASE = 'https://www.gstatic.com/firebasejs/12.16.0/';
const SOOP_CONFIG_URL = 'https://soop-stock-market-default-rtdb.firebaseio.com/soopVerifyConfig.json';
const SOOP_RESULT_KEY = 'soopVerifyResult';

const CSS = `
.sk-login{width:min(440px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:0;border:0;border-radius:20px;background:var(--sk-login-bg,#fffdfa);color:var(--sk-login-ink,#28253e);box-shadow:0 24px 60px #0005;font:15px/1.6 system-ui,-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif}
.sk-login::backdrop{background:#0008}
.sk-login *{box-sizing:border-box}
.sk-login-shell{position:relative;padding:26px 22px 22px}
.sk-login h2{margin:0 0 4px;font-size:20px}
.sk-login p{margin:0 0 10px;color:var(--sk-login-muted,#55526a);font-size:14px}
.sk-login-close{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;border-radius:12px;background:transparent;color:inherit;font-size:24px;cursor:pointer}
.sk-login-choices{display:grid;gap:10px;margin-top:14px}
.sk-login button.sk-choice{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:10px 14px;border:1.5px solid var(--sk-login-line,#e2dbd2);border-radius:14px;background:#fff;color:#28253e;font:inherit;font-weight:700;cursor:pointer}
.sk-login button.sk-kakao{background:#fee500;border-color:#fee500;color:#191600}
.sk-login button.sk-choice:hover{filter:brightness(.97)}
.sk-login form{display:grid;gap:8px;margin-top:10px}
.sk-login label{font-size:14px;font-weight:700}
.sk-login input{width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--sk-login-line,#e2dbd2);border-radius:12px;background:#fff;color:#28253e;font:inherit;font-size:16px}
.sk-login .sk-submit{min-height:48px;border:0;border-radius:12px;background:var(--sk-login-accent,#28253e);color:#fff;font:inherit;font-weight:700;cursor:pointer}
.sk-login .sk-sub{min-height:44px;border:1px solid var(--sk-login-line,#e2dbd2);border-radius:12px;background:#fff;color:#28253e;font:inherit;font-size:14px;cursor:pointer}
.sk-login .sk-back{justify-self:start;min-height:44px;border:0;background:none;color:#5b4fd1;font:inherit;font-size:14px;cursor:pointer;padding:0}
.sk-login .sk-status{min-height:1.4em;margin-top:10px;font-size:14px;color:#b0284f;line-height:1.6;overflow-wrap:anywhere}
.sk-login .sk-status.ok{color:#22804a}
.sk-login [hidden]{display:none!important}
.sk-login .sk-done{margin:14px 0 4px;color:#22804a;font-size:16px;font-weight:800}
.sk-login .sk-steps{display:grid;gap:12px;margin:12px 0 0;padding:0;list-style:none;counter-reset:sk}
.sk-login .sk-steps>li{counter-increment:sk;position:relative;padding:12px 12px 12px 48px;border:1.5px solid var(--sk-login-line,#e2dbd2);border-radius:14px;background:#fff;color:#28253e}
.sk-login .sk-steps>li::before{content:counter(sk);position:absolute;left:12px;top:12px;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:var(--sk-login-accent,#28253e);color:#fff;font-size:14px;font-weight:800}
.sk-login .sk-steps b{display:block;font-size:15px;line-height:26px}
.sk-login .sk-steps small{display:block;margin-top:4px;color:var(--sk-login-muted,#55526a);font-size:13px;line-height:1.5}
.sk-login .sk-code{width:100%;min-height:52px;margin-top:8px;border:2px dashed var(--sk-login-accent,#28253e);border-radius:12px;background:#f6f4ff;color:#28253e;font:800 24px/1 ui-monospace,Menlo,monospace;letter-spacing:4px;cursor:pointer}
.sk-login .sk-note{display:flex;align-items:center;justify-content:center;min-height:48px;margin-top:8px;border-radius:12px;background:#28253e;color:#fff;font-weight:700;text-decoration:none}
.sk-login .sk-steps .sk-submit{width:100%;margin-top:8px}
.sk-login .sk-pend-links{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 12px;margin-top:6px}
.sk-login button:disabled{opacity:.55;cursor:wait}
.sk-login .sk-soop{width:100%;min-height:52px;font-size:17px}
.sk-login .sk-soop-title{font-size:18px}
.sk-login .sk-note-why{margin:0;padding:10px 12px;border-radius:10px;background:rgba(91,69,201,.12);font-size:14px;font-weight:600}
.sk-login .sk-note-why[hidden]{display:none}
.sk-login .sk-soop-lead{margin:0 0 6px;font-size:14px}
.sk-login .sk-soop-more{margin:0 0 10px;font-size:13px}
.sk-login .sk-soop-more summary{min-height:28px;cursor:pointer}
.sk-login .sk-soop-tonote{justify-self:center;margin-top:8px}
.sk-login .sk-soop-info{margin:4px 0 6px;padding-left:18px;font-size:13px;line-height:1.6}
.sk-login .sk-soop-agree{display:flex;gap:8px;align-items:flex-start;margin:0 0 10px;font-size:14px}
.sk-login .sk-soop-agree input{flex:none;width:20px;height:20px;min-height:0;margin:1px 0 0}
.sk-login .sk-soop-status{min-height:0;margin:6px 0 0;text-align:center;font-size:13px}
.sk-login [data-sk=noteParts]{display:grid;gap:8px}
.sk-login [data-sk=noteParts][hidden]{display:none}
.sk-login [data-sk=soopBox]{display:grid;gap:4px}
.sk-login [data-sk=soopBox][hidden]{display:none}
`;

function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

export function createSeriesLogin({
  auth, functions, source, kakaoAppKey = 'ed4f01d6903ca41d5dc0ab32b6ae143c',
  verifySearchFunction = 'streamerFanPageVerifySearch', soopSearchScript = './soop-verify-search.js?v=20261118-svs1',
  title = '계정 로그인', intro = 'Google·카카오 계정이나 스트리머 인증으로 로그인해요. 시리즈 전체에서 같은 계정을 써요.',
  onChange = () => {},
  beforeSwitch = null, // 다른 계정으로 전환하기 직전에 할 일(예: 지금 계정의 접속 표시 정리)
  sdk = null, // { GoogleAuthProvider, linkWithPopup, signInAnonymously, signInWithCustomToken, signInWithPopup, httpsCallable }
  reloadAfterSwitch = false, // 다른 계정으로 전환하면 새로고침(로그인 시점에 상태를 한 번만 계산하는 서비스용)
  reloadAfterVerify = false, // 스트리머 인증 완료(같은 UID)에도 새로고침
} = {}) {
  if (!auth || !functions) throw new Error('createSeriesLogin: auth·functions가 필요해요.');
  const lib = sdk ? Promise.resolve(sdk) : Promise.all([import(`${SDK_BASE}firebase-auth.js`), import(`${SDK_BASE}firebase-functions.js`)])
    .then(([a, f]) => ({ ...a, httpsCallable: f.httpsCallable }));
  let L = null; lib.then((x) => { L = x; }).catch((e) => console.error('로그인 SDK를 불러오지 못했어요:', e));
  // 팝업은 클릭 직후 바로 열어야 막히지 않으므로, 이미 불러온 SDK(L)를 기다림 없이 쓴다.
  const call = (name) => async (data) => (L || await lib).httpsCallable(functions, name)(data);
  const linkGoogleAccount = call('linkGoogleAccount');
  const linkKakaoAccount = call('linkKakaoAccount');
  const requestStreamerVerification = call('requestStreamerVerification');
  const startSoopVerification = call('startSoopVerification');
  let pending = null; // 로그인 성공 뒤 이어서 할 동작
  let verifiedCache = { uid: '', value: false };

  if (!document.getElementById('sk-login-style')) {
    const style = document.createElement('style'); style.id = 'sk-login-style'; style.textContent = CSS; document.head.append(style);
  }
  const dlg = el(`<dialog class="sk-login" aria-labelledby="skLoginTitle"><div class="sk-login-shell">
    <button type="button" class="sk-login-close" data-sk="close" aria-label="로그인 창 닫기">×</button>
    <h2 id="skLoginTitle"></h2><p data-sk="intro"></p>
    <div class="sk-login-choices" data-sk="choices">
      <button type="button" class="sk-choice" data-sk="google">🔵 Google로 로그인</button>
      <button type="button" class="sk-choice sk-kakao" data-sk="kakao">💬 카카오로 로그인</button>
      <button type="button" class="sk-choice" data-sk="streamer">🎙️ 스트리머 인증하기(신청/확인)</button>
    </div>
    <form data-sk="form" hidden novalidate>
      <button type="button" class="sk-back" data-sk="back">← 로그인 방법으로 돌아가기</button>
      <div data-sk="soopBox" hidden>
        <b class="sk-soop-title">스트리머 인증</b>
        <p class="sk-soop-lead">방송 중에 한 번 로그인하면 스트리머 인증과 후원 연동까지 끝나요.</p>
        <label class="sk-soop-agree"><input type="checkbox" data-sk="soopAgree"><span>로그인·스트리머 인증·후원 연동에 동의해요</span></label>
        <details class="sk-soop-more"><summary>이용하는 정보와 보관 기간</summary><ul class="sk-soop-info">
          <li>이용: SOOP 아이디·닉네임, 방송 중 여부, 별풍선 개수, 후원한 사람의 아이디·닉네임</li>
          <li>목적: 로그인, 스트리머 인증, 후원 룰렛과 ‘당신이 여기에 온 이유’ 의상 선택</li>
          <li>보관: 후원 연동은 마지막 갱신부터 14일, 인증 정보는 인증 해제·계정 삭제 때까지</li>
        </ul><a href="https://neezu-crypto.github.io/streamer-fanpage/privacy.html#soop-login" target="_blank" rel="noopener">개인정보 처리방침</a></details>
        <button type="button" class="sk-submit sk-soop" data-sk="soop" disabled>SOOP으로 로그인</button>
        <p class="sk-soop-status" data-sk="soopStatus" role="status" aria-live="polite"></p>
        <button type="button" class="sk-back sk-soop-tonote" data-sk="toNote">방송 중이 아니면 쪽지로 인증</button>
      </div>
      <div data-sk="noteParts">
      <p class="sk-note-why" data-sk="noteWhy" role="status" hidden></p>
      <p>SOOP에서 본인을 검색해 신청하고, 안내되는 코드를 SOOP 쪽지로 보내면 자동 승인돼요.</p>
      <label for="skLoginNick">SOOP 닉네임</label>
      <input id="skLoginNick" type="text" maxlength="40" autocomplete="off">
      <label for="skLoginSoopId">SOOP 아이디</label>
      <input id="skLoginSoopId" type="text" maxlength="20" autocapitalize="off" autocomplete="off" spellcheck="false">
      <button type="submit" class="sk-submit" data-sk="submit">스트리머 인증 신청</button>
      <button type="button" class="sk-back" data-sk="recheck">이미 신청했나요? 인증 상태 확인하기</button>
      <button type="button" class="sk-back" data-sk="toSoop" hidden>방송 중이면 SOOP으로 인증</button>
      </div>
    </form>
    <div data-sk="pending" hidden>
      <p class="sk-done" data-sk="pendTitle">✅ 신청이 접수됐어요</p>
      <p data-sk="pendLead">아래 순서대로 하면 바로 자동 승인돼요.</p>
      <ol class="sk-steps">
        <li data-sk="stepCode"><b>인증 코드를 복사해요</b>
          <button type="button" class="sk-code" data-sk="copy" aria-label="인증 코드 복사"></button>
          <small data-sk="expire"></small></li>
        <li data-sk="stepNote"><b>SOOP 쪽지로 코드를 보내요</b>
          <small data-sk="noteHow"></small>
          <a class="sk-note" data-sk="note" href="https://note.sooplive.com/app/index.php?page=write&amp;id_list=skftodwocks2" target="_blank" rel="noopener noreferrer">SOOP 쪽지 쓰기 ↗</a></li>
        <li><b data-sk="checkTitle">쪽지를 보낸 뒤 확인을 눌러요</b>
          <small data-sk="checkHow"></small>
          <button type="button" class="sk-submit" data-sk="check">인증 상태 확인</button></li>
      </ol>
      <div class="sk-pend-links">
        <button type="button" class="sk-back" data-sk="restart">← 다시 검색해서 신청</button>
        <button type="button" class="sk-back" data-sk="renew">새 코드 받기</button>
      </div>
    </div>
    <div data-sk="confirm" hidden>
      <p data-sk="confirmText"></p>
      <div class="sk-login-choices"><button type="button" class="sk-submit" data-sk="yes">그 계정으로 이어서 하기</button><button type="button" class="sk-sub" data-sk="no">취소</button></div>
    </div>
    <div class="sk-status" data-sk="status" role="status" aria-live="polite"></div>
  </div></dialog>`);
  dlg.querySelector('#skLoginTitle').textContent = title;
  dlg.querySelector('[data-sk=intro]').textContent = intro;
  document.body.append(dlg);
  const $ = (k) => dlg.querySelector(`[data-sk=${k}]`);
  const status = (text, ok = false) => { $('status').textContent = text || ''; $('status').classList.toggle('ok', ok); };
  const busy = (on) => dlg.querySelectorAll('button:not([data-sk=close])').forEach((b) => { b.disabled = on; });

  // 이미 다른 계정에 연결된 로그인 수단이면 전환 전에 창 안에서 묻는다(브라우저 confirm은 팝업 직후 억제될 수 있음).
  let confirmResolve = null;
  function confirmSwitch(text) {
    $('choices').hidden = true; $('form').hidden = true; $('pending').hidden = true; $('confirm').hidden = false;
    $('confirmText').textContent = text; status('');
    if (!dlg.open) dlg.showModal();
    return new Promise((resolve) => { confirmResolve = resolve; });
  }
  function answerConfirm(yes) {
    const r = confirmResolve; confirmResolve = null; $('confirm').hidden = true; $('choices').hidden = false;
    if (r) r(yes);
  }
  const SWITCH_NOTE = '\n(이 기기에서 로그인 없이 쌓인 기록은 옮겨지지 않아요)';

  // SOOP 로그인과 쪽지 인증은 한 화면에 하나씩만 보인다. noteOnly면 쪽지 화면.
  let noteOnly = false;
  function showLoginPart() {
    const soopView = soopAvailable && !noteOnly;
    $('soopBox').hidden = !soopView; $('noteParts').hidden = soopView; $('toSoop').hidden = !soopAvailable;
    $('intro').hidden = !$('form').hidden && soopView;
  }
  // 방송을 확인하지 못하면 안내 한 줄과 함께 쪽지 인증으로 바로 이어진다.
  const NOTE_REASONS = ['not-live', 'sdk-timeout', 'sdk-error', 'sdk-load', 'soop-status-failed', 'soop-id-unavailable', 'not-configured', 'disabled'];
  function continueWithNote(reason) {
    showStreamerForm(true, true);
    $('noteWhy').textContent = reason === 'not-live' ? '지금은 방송 중이 아니라서 쪽지로 인증할게요.' : '방송을 확인하지 못해서 쪽지로 인증할게요.';
    $('noteWhy').hidden = false;
  }
  function showStreamerForm(on, note = false) {
    noteOnly = note;
    $('confirm').hidden = true; $('pending').hidden = true; $('intro').hidden = false;
    $('choices').hidden = on; $('form').hidden = !on;
    $('form').classList.remove('svs-pending');
    dlg.querySelector('#skLoginNick').value = ''; dlg.querySelector('#skLoginSoopId').value = '';
    status('');
    $('noteWhy').hidden = true; soopStatus('');
    refreshSoopOption();
  }

  // SOOP 통합 로그인(2026-12-23, 시리즈 공통): 로그인·스트리머 인증·후원 연동을 한 번에. 관리센터 스위치(soopVerifyConfig, 공개 읽기)가 켜져 있을 때만 버튼을 보이고,
  // 방송 중에만 되므로 쪽지 인증도 함께 보인다. 설정은 페이지당 한 번만 읽는다. 판정은 서버가 한다.
  let soopConfigPromise = null;
  let soopAvailable = false;
  function refreshSoopOption() {
    showLoginPart();
    if (!soopConfigPromise) {
      soopConfigPromise = fetch(SOOP_CONFIG_URL, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
        .then(async (c) => {
          if (!c || c.enabled !== true || !c.clientId) return false;
          if (c.adminOnly === false) return true;
          // 관리자 전용 시험 단계: 서버에 사용 가능 여부만 묻는다(기록·한도 없음).
          try {
            await auth.authStateReady();
            if (!auth.currentUser || auth.currentUser.isAnonymous) return false;
            const r = await startSoopVerification({ service: source, probe: true });
            return r.data?.action === 'available';
          } catch { return false; }
        });
    }
    soopConfigPromise.then((ok) => { soopAvailable = ok; if (!$('form').hidden) showLoginPart(); });
  }
  const soopStatus = (text) => { $('soopStatus').textContent = text || ''; };
  // 콜백 화면이 다른 계정으로 바꿔 로그인했으면, 이 화면의 로그인 상태가 따라 바뀔 때까지 기다린다.
  let soopStartUid = '';
  async function waitForSwitchedAccount() {
    if (!soopStartUid) return true;
    for (let i = 0; i < 40; i += 1) {
      if (auth.currentUser && auth.currentUser.uid !== soopStartUid) return true;
      await new Promise((r) => setTimeout(r, 200));
    }
    return false;
  }
  async function handleSoopResult(payload) {
    if (!payload || payload.type !== 'soop-verify-result' || !payload.result) return;
    if (payload.at && payload.at === handleSoopResult.lastAt) return; // postMessage와 storage로 두 번 올 수 있다
    handleSoopResult.lastAt = payload.at;
    try { localStorage.removeItem(SOOP_RESULT_KEY); } catch {}
    const r = payload.result;
    $('soop').disabled = !$('soopAgree').checked;
    if (!r.ok) {
      if (NOTE_REASONS.includes(r.reason)) { continueWithNote(r.reason); return; }
      soopStatus(r.message || 'SOOP 로그인을 마치지 못했어요.');
      return;
    }
    if (r.action === 'held') { soopStatus('확인 완료 · 관리자 승인을 기다려요.'); return; }
    soopStatus(r.donation === 'linked' ? '로그인·인증·후원 연동을 마쳤어요!' : '로그인했어요. 후원 연동은 마치지 못해 나중에 다시 연동해 주세요.');
    if (r.switched && !(await waitForSwitchedAccount())) { window.location.reload(); return; }
    await done({ switched: r.switched === true, verified: true });
  }
  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin) return;
    // 콜백 화면이 계정을 바꾸기 직전: 지금 계정으로 해야 할 정리(접속 표시 등)를 먼저 한다.
    if (e.data?.type === 'soop-login-before-switch') {
      Promise.resolve().then(() => (beforeSwitch ? beforeSwitch() : null)).catch(() => {}).then(() => e.source?.postMessage({ type: 'soop-login-switch-ready' }, location.origin));
      return;
    }
    void handleSoopResult(e.data);
  });
  window.addEventListener('storage', (e) => {
    if (e.key !== SOOP_RESULT_KEY || !e.newValue) return;
    try { void handleSoopResult(JSON.parse(e.newValue)); } catch {}
  });
  $('soopAgree').addEventListener('change', () => { $('soop').disabled = !$('soopAgree').checked; });
  // 로그인 창을 그냥 닫으면 버튼을 다시 켠다.
  function watchSoopPopup(popup) {
    const timer = setInterval(() => {
      if (!popup.closed) return;
      clearInterval(timer);
      if ($('soopStatus').textContent !== '열린 창에서 로그인해 주세요.') return;
      $('soop').disabled = !$('soopAgree').checked; soopStatus('');
    }, 1000);
  }
  async function startSoop() {
    $('soop').disabled = true; soopStatus('SOOP 로그인 창을 여는 중…');
    // 팝업은 클릭 직후 열어야 막히지 않는다. 주소는 서버 응답 뒤에 넣는다.
    const w = 520, h = 760;
    const left = Math.max(0, Math.round((window.screenX || 0) + ((window.outerWidth || w) - w) / 2));
    const top = Math.max(0, Math.round((window.screenY || 0) + ((window.outerHeight || h) - h) / 2));
    const popup = window.open('', 'soopVerify', `width=${w},height=${h},left=${left},top=${top}`);
    try {
      await auth.authStateReady();
      if (!auth.currentUser) await (L || await lib).signInAnonymously(auth);
      soopStartUid = auth.currentUser.uid;
      const r = await startSoopVerification({ service: source, agreed: $('soopAgree').checked });
      const d = r.data || {};
      try { localStorage.setItem('soopVerifyPending', JSON.stringify({ state: d.state, returnUrl: location.pathname + location.search + location.hash, at: Date.now() })); } catch {}
      if (popup && !popup.closed) { popup.location.href = d.authUrl; soopStatus('열린 창에서 로그인해 주세요.'); watchSoopPopup(popup); }
      else window.location.href = d.authUrl;
    } catch (error) {
      if (popup && !popup.closed) popup.close();
      $('soop').disabled = false;
      soopStatus(error?.message || 'SOOP 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
  }
  function open(options = {}) {
    if (typeof options.then === 'function') pending = options.then;
    showStreamerForm(options.streamer === true);
    if (!dlg.open) dlg.showModal();
  }
  function close() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', () => { busy(false); if (confirmResolve) answerConfirm(false); });

  // 로그인 성공: 창을 닫고, 서비스에 알리고, 미뤄 둔 동작을 이어서 실행한다.
  async function done({ switched = false, verified = false } = {}) {
    verifiedCache = { uid: '', value: false };
    close();
    if ((switched && reloadAfterSwitch) || (verified && reloadAfterVerify)) { window.location.reload(); return; }
    try { await onChange(auth.currentUser); } catch (e) { console.error('로그인 후 처리 실패:', e); }
    const next = pending; pending = null;
    if (next) { try { await next(); } catch (e) { console.error('로그인 후 이어서 하던 동작 실패:', e); } }
  }

  async function isLoggedIn() {
    await auth.authStateReady();
    const user = auth.currentUser;
    if (!user) return false;
    if (!user.isAnonymous) return true;
    // 스트리머 인증은 익명 UID를 그대로 쓴다 → 서버 확인 전용 호출로 판정(신청·코드를 만들지 않음).
    if (verifiedCache.uid === user.uid) return verifiedCache.value;
    try {
      const r = await requestStreamerVerification({ checkOnly: true, source });
      const a = r.data && r.data.action;
      verifiedCache = { uid: user.uid, value: a === 'already-verified' || a === 'auto-approved' };
    } catch { verifiedCache = { uid: user.uid, value: false }; }
    return verifiedCache.value;
  }
  async function require(fn) {
    if (await isLoggedIn()) return fn();
    open({ then: fn });
    return undefined;
  }

  async function loginWithGoogle() {
    busy(true); status('Google 로그인 창을 기다리고 있어요.');
    try {
      const provider = new (L || await lib).GoogleAuthProvider();
      if (auth.currentUser?.isAnonymous) {
        try { await (L || await lib).linkWithPopup(auth.currentUser, provider); }
        catch (error) {
          if (error?.code !== 'auth/credential-already-in-use' && error?.code !== 'auth/email-already-in-use') throw error;
          busy(false);
          if (!(await confirmSwitch('이미 연결된 Google 계정이에요. 그 계정으로 이어서 할까요?' + SWITCH_NOTE))) { status(''); return; }
          busy(true);
          if (beforeSwitch) await beforeSwitch();
          await (L || await lib).signInWithPopup(auth, new (L || await lib).GoogleAuthProvider()); // 이미 다른 계정에 연결된 Google → 그 계정으로 전환
          await linkGoogleAccount();
          await done({ switched: true });
          return;
        }
      } else await (L || await lib).signInWithPopup(auth, provider);
      await linkGoogleAccount();
      await done();
    } catch (error) {
      busy(false);
      if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') { status(''); return; }
      console.error('Google 로그인 실패:', error);
      status(`Google 로그인에 실패했어요. ${error?.message || error}`);
    }
  }

  function loginWithKakao() {
    if (typeof window.Kakao === 'undefined') { status('카카오 로그인을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'); return; }
    if (!window.Kakao.isInitialized()) window.Kakao.init(kakaoAppKey);
    busy(true); status('카카오 로그인 창을 기다리고 있어요.');
    window.Kakao.Auth.login({
      success: async (kakaoAuth) => {
        try {
          const result = await linkKakaoAccount({ kakaoAccessToken: kakaoAuth.access_token });
          if (result.data?.action === 'switch') {
            busy(false);
            if (!(await confirmSwitch('이미 연결된 카카오 계정이에요. 그 계정으로 이어서 할까요?' + SWITCH_NOTE))) { status(''); return; }
            if (beforeSwitch) await beforeSwitch();
            await (L || await lib).signInWithCustomToken(auth, result.data.customToken);
            await done({ switched: true });
            return;
          }
          await done();
        } catch (error) {
          busy(false); console.error('카카오 로그인 실패:', error);
          status(`카카오 로그인에 실패했어요. ${error?.message || error}`);
        }
      },
      fail: () => { busy(false); status('카카오 로그인이 취소되었거나 실패했어요.'); },
    });
  }

  async function submitStreamer(data) {
    busy(true); status('스트리머 인증 상태를 확인하고 있어요.');
    try {
      await auth.authStateReady();
      if (!auth.currentUser) await (L || await lib).signInAnonymously(auth);
      const result = await requestStreamerVerification({ ...data, source });
      const p = result.data || {};
      if (p.action === 'switch' && p.customToken) { if (beforeSwitch) await beforeSwitch(); await (L || await lib).signInWithCustomToken(auth, p.customToken); await done({ switched: true }); return; }
      if (p.action === 'already-verified' || p.action === 'auto-approved') { await done({ verified: true }); return; }
      const expiresAt = Number(p.verificationCodeExpiresAt) || 0;
      const liveCode = p.verificationCode && expiresAt > Date.now() ? p.verificationCode : '';
      const kind = p.isSwitch ? '계정 전환' : '인증';
      const viaNote = !!liveCode && (p.noteEligible === true || (!p.isSwitch && p.noteEligible !== false));
      $('stepCode').hidden = !viaNote; $('stepNote').hidden = !viaNote;
      $('pendTitle').textContent = `✅ ${kind} 신청이 접수됐어요`;
      if (viaNote) {
        const minutes = Math.max(1, Math.round((expiresAt - Date.now()) / 60000));
        $('pendLead').textContent = '아래 순서대로 하면 자동으로 승인돼요.';
        $('copy').textContent = liveCode;
        $('expire').textContent = `코드를 누르면 복사돼요 · ${minutes}분 안에 보내 주세요`;
        $('noteHow').textContent = (p.isSwitch ? '기존에 인증한 SOOP 아이디로 로그인해서 보내야 해요. ' : '본인 SOOP 아이디로 로그인해서 보내야 해요. ')
          + '받는 사람은 자동으로 들어가 있어요. 내용에 복사한 코드만 붙여 넣고 보내면 돼요.';
        $('checkTitle').textContent = '쪽지를 보낸 뒤 확인을 눌러요';
        $('checkHow').textContent = '이 창은 그대로 두고, 쪽지를 보낸 뒤 돌아와 눌러 주세요.';
        $('copy').onclick = async () => {
          try { await navigator.clipboard.writeText(liveCode); $('expire').textContent = '✅ 복사했어요. 이제 2번에서 쪽지를 보내 주세요.'; }
          catch { $('expire').textContent = '복사가 안 되면 코드를 직접 적어 보내 주세요.'; }
        };
      } else if (p.noteEligible === false || p.isSwitch) {
        $('pendLead').textContent = '이 신청은 관리자가 직접 확인해요. 승인되면 아래 버튼으로 확인할 수 있어요.';
        $('checkTitle').textContent = '승인된 뒤 확인을 눌러요';
        $('checkHow').textContent = '확인까지 시간이 걸릴 수 있어요. 창을 닫았다가 나중에 다시 와서 눌러도 돼요.';
      } else {
        $('pendTitle').textContent = data.checkOnly ? '⏳ 아직 인증 전이에요' : `✅ ${kind} 신청이 접수되어 있어요`;
        $('pendLead').textContent = '코드를 잃어버렸거나 시간이 지났다면 [새 코드 받기]를 눌러 새 코드로 다시 보내 주세요.';
        $('checkTitle').textContent = '쪽지를 보냈다면 확인을 눌러요';
        $('checkHow').textContent = '';
      }
      status('');
      $('form').hidden = true; $('pending').hidden = false; $('intro').hidden = true;
      $('form').classList.add('svs-pending');
    } catch (error) {
      if (data.checkOnly && /invalid-argument/.test(error?.code || '')) { status('이 기기에서 신청한 기록이 없어요. 위에서 본인을 검색해 신청해 주세요.'); return; }
      console.error('스트리머 인증 처리 실패:', error);
      status(`인증 처리를 완료하지 못했어요. ${error?.message || error}`);
    } finally { busy(false); }
  }

  $('yes').addEventListener('click', () => answerConfirm(true));
  $('no').addEventListener('click', () => answerConfirm(false));
  $('close').addEventListener('click', () => { pending = null; close(); });
  dlg.addEventListener('cancel', () => { pending = null; });
  dlg.addEventListener('click', (e) => { if (e.target === dlg) { pending = null; close(); } });
  $('google').addEventListener('click', loginWithGoogle);
  $('kakao').addEventListener('click', loginWithKakao);
  $('streamer').addEventListener('click', () => showStreamerForm(true));
  $('toSoop').addEventListener('click', () => showStreamerForm(true));
  $('toNote').addEventListener('click', () => showStreamerForm(true, true));
  $('back').addEventListener('click', () => showStreamerForm(false));
  $('soop').addEventListener('click', () => void startSoop());
  // 팝업이 막혀 같은 탭으로 돌아온 경우: 남은 결과를 한 번 처리한다.
  try {
    const left = JSON.parse(localStorage.getItem(SOOP_RESULT_KEY) || 'null');
    if (left && Date.now() - Number(left.at || 0) < 10 * 60 * 1000) setTimeout(() => { open({ streamer: true }); void handleSoopResult(left); }, 1200);
    else if (left) localStorage.removeItem(SOOP_RESULT_KEY);
  } catch {}
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nickname = dlg.querySelector('#skLoginNick').value.trim();
    const soopId = dlg.querySelector('#skLoginSoopId').value.trim().toLowerCase();
    if (!nickname) { status('SOOP 닉네임을 입력해 주세요.'); return; }
    if (!/^[a-z0-9]{2,20}$/.test(soopId)) { status('SOOP 아이디는 영문 소문자·숫자 2~20자로 입력해 주세요.'); return; }
    void submitStreamer({ nickname, soopId });
  });
  $('recheck').addEventListener('click', () => void submitStreamer({ checkOnly: true }));
  $('restart').addEventListener('click', () => showStreamerForm(true, true));
  $('check').addEventListener('click', () => void submitStreamer({ checkOnly: true }));
  $('renew').addEventListener('click', () => void submitStreamer({ renewCode: true }));

  // SOOP 검색 위젯(공통 부품 soop-verify-search)을 붙인다. 검색은 로그인 없이 익명 세션으로 한다.
  const searchFn = call(verifySearchFunction);
  const attach = () => {
    if (!window.attachSoopVerifySearch) return;
    window.attachSoopVerifySearch({
      nicknameInput: 'skLoginNick', soopIdInput: 'skLoginSoopId',
      steps: {
        root: $('form'),
        isPending: () => $('form').classList.contains('svs-pending'),
        afterSelect: [$('submit')],
        pendingOnly: [],
      },
      search: async (query) => {
        await auth.authStateReady();
        if (!auth.currentUser) await (L || await lib).signInAnonymously(auth);
        const r = await searchFn({ query });
        return (r.data && r.data.streamers) || [];
      },
    });
  };
  if (window.attachSoopVerifySearch) attach();
  else if (soopSearchScript) {
    const s = document.createElement('script'); s.src = new URL(soopSearchScript, document.baseURI).href; s.onload = attach; document.head.append(s);
  }

  // SOOP 통합 로그인을 지금 이 이용자가 쓸 수 있는지(관리센터 스위치)
  const soopLoginAvailable = () => { refreshSoopOption(); return soopConfigPromise; };
  return { open, close, require, isLoggedIn, soopLoginAvailable, dialog: dlg };
}
