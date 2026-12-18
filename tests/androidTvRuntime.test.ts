import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Android supports portrait phones while retaining the Leanback TV launcher', () => {
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.match(manifest, /android:screenOrientation="unspecified"/);
  assert.match(manifest, /android\.software\.leanback/);
  assert.match(manifest, /android:required="false"/);
  assert.match(manifest, /android\.intent\.category\.LEANBACK_LAUNCHER/);
});

test('Android native keep-screen-on is limited to Leanback TVs', () => {
  const activity = readFileSync('android/app/src/main/java/com/playforja/miltvplus/MainActivity.java', 'utf8');
  assert.match(activity, /hasSystemFeature\(PackageManager\.FEATURE_LEANBACK\)/);
  assert.match(activity, /addFlags\(WindowManager\.LayoutParams\.FLAG_KEEP_SCREEN_ON\)/);
  assert.match(activity, /clearFlags\(WindowManager\.LayoutParams\.FLAG_KEEP_SCREEN_ON\)/);
});

test('Android back uses the modern dispatcher and lets the app consume Escape first', () => {
  const activity = readFileSync('android/app/src/main/java/com/playforja/miltvplus/MainActivity.java', 'utf8');
  assert.match(activity, /getOnBackPressedDispatcher\(\)\.addCallback\(this, new OnBackPressedCallback\(true\)/);
  assert.match(activity, /new KeyboardEvent\('keydown'.*key:'Escape'/);
  assert.match(activity, /querySelectorAll/);
  assert.match(activity, /getAttribute\('aria-hidden'\)==='true'/);
  assert.match(activity, /getClientRects\(\)\.length===0/);
  assert.match(activity, /visible\[visible\.length-1\]/);
  assert.match(activity, /setEnabled\(false\);[\s\S]*getOnBackPressedDispatcher\(\)\.onBackPressed\(\)/);
  assert.doesNotMatch(activity, /public void onBackPressed\(\)|super\.onBackPressed\(\)/);
});

test('the player requests and releases a Screen Wake Lock only while playing', () => {
  const player = readFileSync('src/components/HlsPlayer.tsx', 'utf8');
  assert.match(player, /wakeLockApi\.request\('screen'\)/);
  assert.match(player, /document\.addEventListener\('visibilitychange'/);
  assert.match(player, /current\.release\(\)/);
  assert.match(player, /\}, \[isPlaying\]\);/);
});

test('Android TV remote navigation script is loaded by the application shell', () => {
  const index = readFileSync('index.html', 'utf8');
  const remote = readFileSync('public/tv-remote.js', 'utf8');
  assert.match(index, /<script src="\/tv-remote\.js" defer><\/script>/);
  assert.match(remote, /function findTopVisibleDialog\(\)/);
  assert.match(remote, /querySelectorAll\('\[role="dialog"\], \[aria-modal="true"\]'\)/);
  assert.match(remote, /getAttribute\('aria-hidden'\) === 'true'/);
  assert.match(remote, /style\.visibility !== 'hidden'/);
  assert.match(remote, /visibleDialogs\[visibleDialogs\.length - 1\]/);
  assert.match(remote, /var dialog = keyName === 'Escape' \? findTopVisibleDialog\(\) : null/);
  assert.match(remote, /var target = dialog \|\| document\.activeElement \|\| document\.body \|\| document/);
  assert.match(remote, /target\.dispatchEvent\(new KeyboardEvent\('keydown'/);
  assert.match(remote, /event\.target\.closest\('\[data-sidebar\]'\)\) return/);
  assert.match(remote, /event\.target\.closest\('\[data-main-viewport\]'\)\) return/);
});

test('main remote navigation scopes arrow-key focus to the topmost visible dialog', () => {
  const layout = readFileSync('src/components/Layout.tsx', 'utf8');
  const navigation = readFileSync('src/utils/tvSpatialNavigation.ts', 'utf8');
  assert.match(layout, /getTopVisibleRemoteDialog\(main\)/);
  assert.match(layout, /findNextRemoteFocusableElement\(focusScope, active/);
  assert.match(layout, /if \(!activeDialog && event\.key === 'ArrowLeft'\)/);
  assert.match(navigation, /\[role="dialog"\], \[aria-modal="true"\]/);
});

test('TV spatial navigation stays inside the active dialog and includes fixed-position controls', () => {
  const remote = readFileSync('public/tv-remote.js', 'utf8');
  assert.ok(remote.includes('function findTopVisibleDialog()'));
  assert.ok(remote.includes('var activeDialog = findTopVisibleDialog()'));
  assert.ok(remote.includes('var focusScope = activeDialog || document'));
  assert.ok(remote.includes("dialog.getAttribute('aria-hidden') === 'true'"));
  assert.ok(remote.includes('visibleDialogs[visibleDialogs.length - 1]'));
  assert.ok(remote.includes('focusScope.querySelectorAll(selector)'));
  assert.ok(remote.includes('el.getClientRects().length === 0'));
  assert.ok(remote.includes('window.getComputedStyle(el)'));
  assert.ok(remote.includes("style.visibility !== 'hidden'"));
  assert.ok(!remote.includes('el.offsetParent === null'));
});
test('app and remaining modals ignore hidden dialogs and handle remote Back without a welcome guide', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const sidebar = readFileSync('src/components/Sidebar.tsx', 'utf8');
  const pinGate = readFileSync('src/components/PinGateModal.tsx', 'utf8');
  const importModal = readFileSync('src/components/ImportM3uModal.tsx', 'utf8');
  const cineModal = readFileSync('src/components/CineDetailModal.tsx', 'utf8');
  assert.match(app, /window\.getComputedStyle\(dialog\)/);
  assert.match(app, /style\.display !== 'none'/);
  assert.match(app, /style\.visibility !== 'hidden'/);
  assert.doesNotMatch(app, /WelcomeGuide|showGuide|onOpenGuide/);
  assert.doesNotMatch(sidebar, /CircleHelp|onOpenGuide|Ayuda y guía/);
  assert.match(sidebar, /btnRefs\.current\[\(index \+ 1\) % MENU_ITEMS\.length\]/);
  assert.match(pinGate, /event\.key === 'Escape'/);
  assert.match(pinGate, /onCancel\(\)/);
  assert.match(importModal, /event\.key === 'Escape'/);
  assert.match(importModal, /if \(!isBusy\) onClose\(\)/);
  assert.match(cineModal, /if \(e\.key === 'Escape'\)[\s\S]*onClose\(\)/);
});

test('Android disables cleartext and mixed-content traffic and app-data backup', () => {
  const manifest = readFileSync(new URL('../android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  const capacitor = readFileSync(new URL('../capacitor.config.ts', import.meta.url), 'utf8');
  assert.match(manifest, /android:allowBackup="false"/);
  assert.match(manifest, /android:usesCleartextTraffic="false"/);
  assert.match(capacitor, /cleartext: false/);
  assert.match(capacitor, /allowMixedContent: false/);
});

test('Android routes cross-origin HLS requests through Capacitor native HTTP', () => {
  const capacitor = readFileSync(new URL('../capacitor.config.ts', import.meta.url), 'utf8');
  assert.match(capacitor, /CapacitorHttp:\s*{[\s\S]*enabled:\s*true/);
});

test('Android debug builds use the current app version and a monotonic version code', () => {
  const gradle = readFileSync(new URL('../android/app/build.gradle', import.meta.url), 'utf8');
  assert.match(gradle, /:\s*2006001/);
  assert.match(gradle, /versionName releaseVersion \?: "2\.6\.1"/);
});


test('Android TV and Smart TV expose a high-contrast aqua focus state for remote users', () => {
  const styles = readFileSync('src/index.css', 'utf8');
  assert.match(styles, /\[data-device-kind="android-tv-box"\] \.tv-focus:focus-visible/);
  assert.match(styles, /\[data-device-kind="smart-tv"\] button:focus-visible/);
  assert.match(styles, /\.miltv-grid-card:has\(:focus-visible\)/);
  assert.match(styles, /outline: 3px solid #c1fff4/);
  assert.match(styles, /min-height: 56px/);
  assert.match(styles, /data-performance-mode="lite".*miltv-grid-card/s);
  assert.match(styles, /prefers-reduced-motion: no-preference/);
});


test('Android launcher and TV banner use original MILTVPLUS vector branding', () => {
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  const icon = readFileSync('android/app/src/main/res/drawable/ic_miltvplus_launcher.xml', 'utf8');
  const banner = readFileSync('android/app/src/main/res/drawable/tv_banner_miltvplus.xml', 'utf8');
  const splash = readFileSync('android/app/src/main/res/drawable/miltvplus_splash.xml', 'utf8');
  const colors = readFileSync('android/app/src/main/res/values/colors.xml', 'utf8');
  const splashTheme = readFileSync('android/app/src/main/res/values/styles.xml', 'utf8');
  assert.ok(manifest.includes('android:icon="@drawable/ic_miltvplus_launcher"'));
  assert.ok(manifest.includes('android:roundIcon="@drawable/ic_miltvplus_launcher"'));
  assert.ok(manifest.includes('android:banner="@drawable/tv_banner_miltvplus"'));
  assert.ok(icon.includes('#43D5C4') && icon.includes('#FF806D'));
  assert.ok(banner.includes('#43D5C4') && banner.includes('#FF806D'));
  assert.ok(splash.includes('#43D5C4') && splash.includes('#07111D'));
  assert.ok(colors.includes('#07111D') && colors.includes('#43D5C4'));
  assert.ok(splashTheme.includes('@drawable/miltvplus_splash'));
});

test('fullscreen player receives focus inside its visible dialog for Android TV media keys', () => {
  const player = readFileSync('src/components/HlsPlayer.tsx', 'utf8');
  assert.match(player, /const player = containerRef\.current;[\s\S]*const activeDialog = getTopVisibleRemoteDialog\(document\);[\s\S]*activeDialog\?\.contains\(player\)[\s\S]*player\.focus\(\{ preventScroll: true \}\)/);
  assert.match(player, /isRemotePlayerInActiveDialog\(activeEl, activeDialog\)/);
});
