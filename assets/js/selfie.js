/* Face capture for the prototype. The live preview is never recorded or sent anywhere.
   With face detection available (MediaPipe, running on the phone), each step waits for the
   real face: inside the oval, then close enough, then held still. Without it (no camera,
   no network, an old browser), the same steps run on a timer. */

/* Timed fallback (ms from the previous step). */
const GUIDE_MS = 600;    /* oval + first cue appear, ring searching */
const LOCK1_MS = 1500;   /* face "found": ring locks */
const CLOSE_MS = 1000;   /* second cue, oval grows, ring searching again */
const LOCK2_MS = 1500;   /* face "found" again */
const HOLD_MS = 1200;    /* orange progress traces the ring */
const VERIFY_MS = 3000;

/* Live detection. */
const STEADY_MS = 500;        /* face must stay in place this long before a step counts */
const FOUND_PAUSE_MS = 700;   /* pause on the sky oval before asking to come closer */
const NO_FACE_MS = 6000;      /* then hint about light and framing */
const MP_VERSION = '1.2.3';
const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
const MP_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

const CUE_FAR = 'הביטו למצלמה<br>ומקמו את הפנים במסגרת';
const CUE_CLOSE = 'קרבו מעט את הטלפון אל הפנים';
const CUE_NO_FACE = 'לא רואים את הפנים.<br>ודאו שיש מספיק אור';

const screen = document.querySelector('.selfie');
const video = document.querySelector('.camera-feed');
const cue = document.querySelector('.camera-cue');
const oval = document.querySelector('.camera-oval');
const statusText = document.querySelector('.camera-status-text');
const action = document.querySelector('.selfie-action');
let stream = null;
let timers = [];
let detector = null;
let loop = 0;

const setState = (state) => { screen.dataset.state = state; };

const setLock = (lock) => {
  if (lock) screen.dataset.lock = lock;
  else delete screen.dataset.lock;
};

const buzz = () => navigator.vibrate?.(35);

screen.style.setProperty('--hold-ms', `${HOLD_MS}ms`);

/* Each timed step is scheduled relative to the previous one. */
let at = 0;
const later = (ms, fn) => {
  at += ms;
  timers.push(setTimeout(fn, at));
};

const clearTimers = () => {
  timers.forEach(clearTimeout);
  timers = [];
  at = 0;
  cancelAnimationFrame(loop);
};

async function startCamera() {
  if (stream) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    video.srcObject = stream;
    screen.classList.remove('no-camera');
  } catch {
    screen.classList.add('no-camera');
  }
}

function stopCamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

/* Loaded in the background while the page is open; ready by the time the button is tapped. */
async function loadDetector() {
  try {
    const { FilesetResolver, FaceDetector } = await import(`${MP_BASE}/vision_bundle.mjs`);
    const files = await FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
    detector = await FaceDetector.createFromOptions(files, {
      baseOptions: { modelAssetPath: MP_MODEL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      minDetectionConfidence: 0.6,
    });
  } catch {
    detector = null;
  }
}

function setButton(label, { disabled = false, done = false } = {}) {
  action.textContent = label;
  action.disabled = disabled;
  action.classList.toggle('is-done', done);
}

function verifying() {
  video.pause();
  buzz();
  statusText.innerHTML = 'מוודאים את<br>הזהות שלכם…';
  setButton('נא להמתין…', { disabled: true });
  setState('verifying');
  at = 0;
  later(VERIFY_MS, verified);
}

function verified() {
  clearTimers();
  setLock(null);
  stopCamera();
  statusText.textContent = 'הזהות שלכם אומתה';
  setButton('להצבעה', { done: true });
  setState('verified');
  action.focus();
}

/* Where the face is, relative to the oval on screen.
   dist: 0 at the oval's centre, 1 on its edge. size: face width / oval width. */
function faceInOval(box) {
  const v = video.getBoundingClientRect();
  const o = oval.getBoundingClientRect();
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const scale = Math.max(v.width / vw, v.height / vh);       /* object-fit: cover */
  const offX = (v.width - vw * scale) / 2;
  const offY = (v.height - vh * scale) / 2;
  const cx = box.originX + box.width / 2;
  const cy = box.originY + box.height / 2;
  const x = v.left + v.width - (cx * scale + offX);           /* the preview is mirrored */
  const y = v.top + cy * scale + offY;
  const dx = (x - (o.left + o.width / 2)) / (o.width / 2);
  const dy = (y - (o.top + o.height / 2)) / (o.height / 2);
  return { dist: Math.hypot(dx, dy), size: (box.width * scale) / o.width, px: box.width * scale };
}

/* Live run: the oval waits for the real face at each step. */
function runLive() {
  let step = 'far';          /* far → close → hold → done */
  let since = 0;             /* when the current condition started holding */
  let lastFace = performance.now();
  let lastVideoTime = -1;
  let holdUntil = 0;
  let foundPx = 0;           /* face width on screen when first found */

  later(GUIDE_MS, () => {
    cue.innerHTML = CUE_FAR;
    setState('guiding');
    lastFace = performance.now();
    loop = requestAnimationFrame(tick);
  });

  function tick(now) {
    loop = requestAnimationFrame(tick);
    if (video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;

    const faces = detector.detectForVideo(video, now).detections;
    const face = faces.length === 1 ? faceInOval(faces[0].boundingBox) : null;
    if (face) lastFace = now;

    if (step === 'far') {
      const ok = face && face.dist < 0.35 && face.size > 0.35;
      if (!ok) { since = 0; if (now - lastFace > NO_FACE_MS) cue.innerHTML = CUE_NO_FACE; return; }
      cue.innerHTML = CUE_FAR;
      since ||= now;
      if (now - since < STEADY_MS) return;
      step = 'found';
      foundPx = face.px;
      since = 0;
      setLock('found');
      buzz();
      timers.push(setTimeout(() => {
        setLock(null);
        cue.textContent = CUE_CLOSE;
        setState('closing');
        step = 'close';
      }, FOUND_PAUSE_MS));
      return;
    }

    if (step === 'close' || step === 'hold') {
      /* Counts only once the face is clearly bigger than when it was found: the phone really came closer. */
      const ok = face && face.dist < 0.35 && face.size > 0.6 && face.px > foundPx * 1.15;
      if (!ok) {
        since = 0;
        if (step === 'hold') { step = 'close'; setLock(null); }   /* moved away: start the hold again */
        if (now - lastFace > NO_FACE_MS) cue.innerHTML = CUE_NO_FACE;
        else cue.textContent = CUE_CLOSE;
        return;
      }
      cue.textContent = CUE_CLOSE;
      since ||= now;
      if (step === 'close' && now - since >= STEADY_MS) {
        step = 'hold';
        setLock('hold');
        buzz();
        holdUntil = now + HOLD_MS;
      }
      if (step === 'hold' && now >= holdUntil) {
        step = 'done';
        cancelAnimationFrame(loop);
        verifying();
      }
    }
  }
}

/* Timed run, when there's no camera or no face detection. */
function runTimed() {
  later(GUIDE_MS, () => {
    cue.innerHTML = CUE_FAR;
    setState('guiding');
  });

  later(LOCK1_MS, () => { setLock('found'); buzz(); });

  later(CLOSE_MS, () => {
    setLock(null);
    cue.textContent = CUE_CLOSE;
    setState('closing');
  });

  later(LOCK2_MS, () => { setLock('hold'); buzz(); });

  later(HOLD_MS, verifying);
}

action.addEventListener('click', async () => {
  if (action.classList.contains('is-done')) {
    location.href = 'drafts/4-wheel.html';
    return;
  }

  clearTimers();
  setButton('הצילום מתבצע…', { disabled: true });
  setState('recording');
  cue.textContent = '';
  setLock(null);
  await startCamera();  /* already running since the page opened; this only matters if it failed */

  screen.dataset.mode = detector && stream ? 'live' : 'timed';  /* visible in dev tools */
  if (detector && stream) runLive();
  else runTimed();
});

/* Demo shortcut: tap the title three times quickly (or press S) to skip straight to verified. */
let taps = [];
document.querySelector('.selfie .page-title').addEventListener('click', () => {
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 800), now];
  if (taps.length >= 3) { taps = []; verified(); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 's' || e.key === 'S' || e.key === 'ד') verified();
});

/* The camera opens with the page, dimmed, so the frame shows a live picture from the start;
   התחלת צילום brightens it. Face detection loads alongside. */
startCamera();
loadDetector();
addEventListener('pageshow', (e) => { if (e.persisted && screen.dataset.state === 'idle') startCamera(); });

addEventListener('pagehide', () => { clearTimers(); stopCamera(); });
