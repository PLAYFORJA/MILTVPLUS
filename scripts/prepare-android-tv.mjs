import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

const root = process.cwd()
const androidRoot = resolve(root, process.env.CAPACITOR_ANDROID_DIR ?? 'android')
const manifestPath = join(androidRoot, 'app/src/main/AndroidManifest.xml')
const capacitorConfig = await readFile(join(root, 'capacitor.config.ts'), 'utf8')
const appIdMatch = capacitorConfig.match(/appId\s*:\s*['"]([^'"]+)['"]/)

if (!appIdMatch) throw new Error('No se encontró appId en capacitor.config.ts.')
const appId = appIdMatch[1]
const packagePath = appId.replaceAll('.', '/')
const javaPath = join(androidRoot, 'app/src/main/java', packagePath, 'MainActivity.java')

let manifest
try {
  manifest = await readFile(manifestPath, 'utf8')
} catch {
  throw new Error('No existe android/. Ejecutá primero: npm run android:add')
}

function setAttribute(tag, name, value) {
  const expression = new RegExp(name + '\\s*=\\s*"[^"]*"')
  return expression.test(tag)
    ? tag.replace(expression, name + '="' + value + '"')
    : tag.replace(/>$/, ' ' + name + '="' + value + '">')
}

for (const feature of ['android.software.leanback', 'android.hardware.touchscreen']) {
  if (!manifest.includes('android:name="' + feature + '"')) {
    manifest = manifest.replace(
      /(<manifest\b[^>]*>)/,
      '$1\n    <uses-feature android:name="' + feature + '" android:required="false" />',
    )
  }
}

if (!manifest.includes('android.permission.INTERNET')) {
  manifest = manifest.replace(
    /(<manifest\b[^>]*>)/,
    '$1\n    <uses-permission android:name="android.permission.INTERNET" />',
  )
}

const applicationMatch = manifest.match(/<application\b[^>]*>/)
if (!applicationMatch) throw new Error('AndroidManifest.xml no contiene <application>.')
let applicationTag = applicationMatch[0]
for (const [name, value] of [
  ['android:allowBackup', 'false'],
  ['android:hardwareAccelerated', 'true'],
  ['android:usesCleartextTraffic', 'false'],
  ['android:banner', '@drawable/tv_banner'],
  ['android:icon', '@drawable/ic_launcher_foreground'],
  ['android:roundIcon', '@drawable/ic_launcher_foreground'],
  ['android:label', '@string/app_name'],
]) {
  applicationTag = setAttribute(applicationTag, name, value)
}
manifest = manifest.replace(applicationMatch[0], applicationTag)

const activityExpression = /<activity\b[^>]*android:name="\.MainActivity"[^>]*>/
const activityMatch = manifest.match(activityExpression)
if (!activityMatch) throw new Error('No se encontró la actividad principal .MainActivity.')
manifest = manifest.replace(
  activityMatch[0],
  setAttribute(activityMatch[0], 'android:screenOrientation', 'landscape'),
)

const mainFilter = /(<intent-filter>[\s\S]*?<action android:name="android\.intent\.action\.MAIN"\s*\/>[\s\S]*?)(<\/intent-filter>)/
if (!mainFilter.test(manifest)) throw new Error('No se encontró el filtro MAIN del launcher.')
manifest = manifest.replace(mainFilter, (match, start, end) =>
  start.includes('android.intent.category.LEANBACK_LAUNCHER')
    ? match
    : start + '\n                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />\n            ' + end,
)
await writeFile(manifestPath, manifest)

const stringsPath = join(androidRoot, 'app/src/main/res/values/strings.xml')
await mkdir(dirname(stringsPath), { recursive: true })
await writeFile(stringsPath, [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<resources>',
  '    <string name="app_name">MILTVPLUS</string>',
  '    <string name="title_activity_main">MILTVPLUS</string>',
  '    <string name="package_name">' + appId + '</string>',
  '    <string name="custom_url_scheme">' + appId + '</string>',
  '</resources>',
  ''
].join('\n'))

const valuesPath = join(androidRoot, 'app/src/main/res/values')
await mkdir(valuesPath, { recursive: true })
await writeFile(join(valuesPath, 'colors.xml'), [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<resources>',
  '    <color name="colorPrimary">#030817</color>',
  '    <color name="colorPrimaryDark">#06132b</color>',
  '    <color name="colorAccent">#2F8CFF</color>',
  '</resources>',
  ''
].join('\n'))

const drawablePath = join(androidRoot, 'app/src/main/res/drawable')
await mkdir(drawablePath, { recursive: true })
await writeFile(join(drawablePath, 'ic_launcher_background.xml'), [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
  '    android:width="108dp" android:height="108dp"',
  '    android:viewportWidth="108" android:viewportHeight="108">',
  '    <path android:fillColor="#030817" android:pathData="M0,0h108v108h-108z" />',
  '    <path android:fillColor="#00000000" android:strokeColor="#2F8CFF"',
  '        android:strokeWidth="1.2" android:pathData="M8,8h92v92h-92z" />',
  '</vector>',
  ''
].join('\n'))
await writeFile(join(drawablePath, 'ic_launcher_foreground.xml'), [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
  '    android:width="108dp" android:height="108dp"',
  '    android:viewportWidth="108" android:viewportHeight="108">',
  '    <path android:fillColor="#eff6ff" android:strokeColor="#2F8CFF" android:strokeWidth="2"',
  '        android:pathData="M32,18L20,7 M76,18L89,7" />',
  '    <path android:fillColor="#246cc7" android:strokeColor="#eff6ff" android:strokeWidth="2"',
  '        android:pathData="M14,27Q14,21 21,21H87Q94,21 94,29V65Q94,73 86,73H64L72,89H36L44,73H22Q14,73 14,65Z" />',
  '    <path android:fillColor="#251033" android:pathData="M23,31H85V62H23Z" />',
  '    <path android:fillColor="#eff6ff" android:pathData="M44,36L67,47L44,58Z" />',
  '</vector>',
  ''
].join('\n'))

const bannerPath = join(androidRoot, 'app/src/main/res/drawable-xhdpi/tv_banner.png')
await mkdir(dirname(bannerPath), { recursive: true })
const bannerBase64 = (await readFile(join(root, 'android-assets/tv_banner.png.base64'), 'utf8')).trim()
await writeFile(bannerPath, Buffer.from(bannerBase64, 'base64'))

await mkdir(dirname(javaPath), { recursive: true })
await writeFile(javaPath, [
  'package ' + appId + ';',
  '',
  'import android.os.Bundle;',
  'import android.view.View;',
  'import android.webkit.WebSettings;',
  'import android.webkit.WebView;',
  '',
  'import com.getcapacitor.BridgeActivity;',
  '',
  'public class MainActivity extends BridgeActivity {',
  '    @Override',
  '    public void onCreate(Bundle savedInstanceState) {',
  '        super.onCreate(savedInstanceState);',
  '        applyImmersiveMode();',
  '',
  '        WebView webView = getBridge() != null ? getBridge().getWebView() : null;',
  '        if (webView != null) {',
  '            webView.setFocusable(true);',
  '            webView.setFocusableInTouchMode(true);',
  '            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);',
  '            WebSettings settings = webView.getSettings();',
  '            settings.setMediaPlaybackRequiresUserGesture(false);',
  '            webView.requestFocus(View.FOCUS_DOWN);',
  '        }',
  '    }',
  '',
  '    @Override',
  '    public void onWindowFocusChanged(boolean hasFocus) {',
  '        super.onWindowFocusChanged(hasFocus);',
  '        if (hasFocus) applyImmersiveMode();',
  '    }',
  '',
  '    private void applyImmersiveMode() {',
  '        getWindow().getDecorView().setSystemUiVisibility(',
  '            View.SYSTEM_UI_FLAG_FULLSCREEN',
  '            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION',
  '            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY',
  '            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE',
  '            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN',
  '            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION',
  '        );',
  '    }',
  '}',
  ''
].join('\n'))

console.log('MILTVPLUS Android TV project configured:', appId)
