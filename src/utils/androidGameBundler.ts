
import { VNProject } from '../types/project';
import { BuildProgress } from './gameBundler';
import { prepareAppIcon } from './appIcon';
import { shrinkOptionsFor } from './buildShrink';
import { firstCharacter } from '../features/dialogue-effects/model';

const isElectron = typeof window !== 'undefined' && typeof (window as any).electronAPI !== 'undefined';

const WRAPPER_NAMESPACE = 'com.flourish.player';
const WRAPPER_PKG_PATH = 'com/flourish/player';

export type AndroidOrientation = 'landscape' | 'portrait' | 'auto';

export type AndroidArtifactFormat = 'apk' | 'aab';

export interface AndroidBuildOptions {
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  orientation: AndroidOrientation;
  iconDataUrl?: string;
  format?: AndroidArtifactFormat;
  playStoreGuideText?: string;
  signingReadmeTemplate?: string;
  signingOwnPasswordLabel?: string;
}

export function defaultPackageName(title: string): string {
  const slug = (title || 'game')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .replace(/^[^a-z]+/, '');
  return `com.flourish.${slug || 'game'}`;
}

export function isValidPackageName(pkg: string): boolean {
  return /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(pkg);
}

function xmlEscape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

export function androidText(s: string): string {
  return xmlEscape(s.replace(/\s+/g, ' ').trim().replace(/[\\'"]/g, '\\$&').replace(/^[@?]/, '\\$&'));
}

export function buildBridgeScript(): string {
  return `<script>(function(){
  if (typeof AndroidStorage === 'undefined') return; // only inside the Android wrapper
  window.electronAPI = window.electronAPI || {};
  window.electronAPI.isAndroid = true;
  window.electronAPI.storage = {
    getItem: function(key){ return new Promise(function(res){ var s = null; try { s = AndroidStorage.getItem(key); } catch(e){} if (s == null) { res(null); return; } try { res(JSON.parse(s)); } catch(e){ res(s); } }); },
    setItem: function(key, value){ return new Promise(function(res, rej){ var ok = false; try { ok = AndroidStorage.setItem(key, JSON.stringify(value)) === true; } catch(e){} if (ok) res(); else rej(new Error('This phone could not store the save.')); }); },
    removeItem: function(key){ return new Promise(function(res){ try { AndroidStorage.removeItem(key); } catch(e){} res(); }); },
    clear: function(){ return new Promise(function(res){ try { AndroidStorage.clear(); } catch(e){} res(); }); },
    keys: function(){ return new Promise(function(res){ try { res(JSON.parse(AndroidStorage.keys() || '[]')); } catch(e){ res([]); } }); }
  };
  window.electronAPI.quitApp = function(){ try { AndroidApp.quit(); } catch(e){} };
})();</script>`;
}

function injectBridge(html: string): string {
  const bridge = buildBridgeScript();
  if (html.includes('<head>')) return html.replace('<head>', `<head>\n${bridge}`);
  if (html.includes('<head ')) return html.replace(/<head([^>]*)>/, `<head$1>\n${bridge}`);
  return bridge + html;
}


export function androidManifest(opts: AndroidBuildOptions): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <application
      android:label="@string/app_name"
      android:icon="@mipmap/ic_launcher"
      android:hardwareAccelerated="true"
      android:allowBackup="true"
      android:appCategory="game"
      android:enableOnBackInvokedCallback="true"
      android:theme="@android:style/Theme.Material.NoActionBar.Fullscreen">
    <activity
        android:name="${WRAPPER_NAMESPACE}.MainActivity"
        android:exported="true"
        android:configChanges="orientation|screenSize|keyboardHidden|screenLayout|smallestScreenSize|uiMode"
        android:screenOrientation="\${screenOrientation}">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
      </intent-filter>
    </activity>
  </application>
</manifest>
`;
}

export function stringsXml(opts: Pick<AndroidBuildOptions, 'appName'>): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="app_name" formatted="false">${androidText(opts.appName || 'Visual Novel') || 'Visual Novel'}</string>
</resources>
`;
}

export const MAIN_ACTIVITY = `package ${WRAPPER_NAMESPACE};

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.Context;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import org.json.JSONArray;

import java.io.File;
import java.io.FileOutputStream;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;

public class MainActivity extends Activity {
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        webView = new WebView(this);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        try { ws.setAllowFileAccessFromFileURLs(true); } catch (Throwable t) {}
        try { ws.setAllowUniversalAccessFromFileURLs(true); } catch (Throwable t) {}
        ws.setLoadWithOverviewMode(true);
        ws.setUseWideViewPort(true);

        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new StorageBridge(this), "AndroidStorage");
        webView.addJavascriptInterface(new AppBridge(this), "AndroidApp");

        // The game sits in a black frame. From Android 15 an app is drawn right to the edges of the screen,
        // under a camera cutout too; the frame keeps the game beside the cutout, as older Android did itself.
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(Color.BLACK);
        frame.addView(webView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(frame);
        if (Build.VERSION.SDK_INT >= 28) CutoutFrame.keepClear(frame);
        hideSystemUi();
        if (Build.VERSION.SDK_INT >= 33) SystemBack.listen(this);
        webView.loadUrl("file:///android_asset/www/index.html");
    }

    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= 30) { SystemBars.hide(getWindow()); return; }
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    // Back asks the game what to do (2026-12-05): close what's open, open the pause menu, or ask
    // "Quit the game?" on the title screen. Only a page without the game (still loading) closes at once.
    void askGameAboutBack(final Runnable withoutGame) {
        if (webView == null) { withoutGame.run(); return; }
        if (webView.canGoBack()) { webView.goBack(); return; }
        webView.evaluateJavascript(
            "(function(){try{return typeof window.__flourishBack==='function'?String(window.__flourishBack()):'none';}catch(e){return 'error';}})()",
            new ValueCallback<String>() {
                @Override public void onReceiveValue(String value) {
                    if (value == null || value.contains("none")) withoutGame.run();
                }
            });
    }

    // Android 12 and older send Back here; newer ones send it to SystemBack below.
    @Override
    public void onBackPressed() {
        askGameAboutBack(new Runnable() { @Override public void run() { MainActivity.super.onBackPressed(); } });
    }

    // Each newer piece of Android lives in its own small class, so an older phone never loads it.

    // Android 13+: Back arrives through this callback (from Android 16 onBackPressed is no longer called).
    @TargetApi(33)
    static class SystemBack {
        static void listen(final MainActivity activity) {
            activity.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, new OnBackInvokedCallback() {
                @Override public void onBackInvoked() {
                    activity.askGameAboutBack(new Runnable() { @Override public void run() { activity.finish(); } });
                }
            });
        }
    }

    // Android 11+: hide the status and navigation bars; a swipe from the edge shows them for a moment.
    @TargetApi(30)
    static class SystemBars {
        static void hide(Window window) {
            window.setDecorFitsSystemWindows(false);
            WindowInsetsController bars = window.getInsetsController();
            if (bars == null) return;
            bars.hide(WindowInsets.Type.systemBars());
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        }
    }

    // Android 9+: leave the part of the screen behind a camera cutout black.
    @TargetApi(28)
    static class CutoutFrame {
        static void keepClear(View frame) {
            frame.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
                @Override public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
                    DisplayCutout cutout = insets.getDisplayCutout();
                    if (cutout == null) view.setPadding(0, 0, 0, 0);
                    else view.setPadding(cutout.getSafeInsetLeft(), cutout.getSafeInsetTop(), cutout.getSafeInsetRight(), cutout.getSafeInsetBottom());
                    return insets;
                }
            });
            frame.requestApplyInsets();
        }
    }

    @Override protected void onPause() { super.onPause(); if (webView != null) webView.onPause(); }
    @Override protected void onResume() { super.onResume(); if (webView != null) webView.onResume(); }

    // ── File-backed storage bridge (mirrors electronAPI.storage) ──
    public static class StorageBridge {
        private final File dir;
        StorageBridge(Context ctx) {
            dir = new File(ctx.getFilesDir(), "saves");
            if (!dir.exists()) dir.mkdirs();
        }
        private File fileFor(String key) {
            String safe = key.replaceAll("[^A-Za-z0-9._-]", "_");
            return new File(dir, safe + ".json");
        }
        @JavascriptInterface
        public synchronized String getItem(String key) {
            try {
                File f = fileFor(key);
                if (!f.exists()) return null;
                FileInputStream in = new FileInputStream(f);
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) != -1) bos.write(buf, 0, n);
                in.close();
                return new String(bos.toByteArray(), "UTF-8");
            } catch (Throwable t) { return null; }
        }
        // Written beside the old save and then put in its place in one step. Writing over the old one lost it
        // when the phone was full or the app was closed halfway. False = not stored, and the old save is still there.
        @JavascriptInterface
        public synchronized boolean setItem(String key, String value) {
            File file = fileFor(key), part = new File(dir, file.getName() + ".part");
            try {
                if (!dir.exists()) dir.mkdirs();
                FileOutputStream out = new FileOutputStream(part);
                try {
                    out.write(value.getBytes("UTF-8"));
                    out.flush();
                    out.getFD().sync();
                } finally { out.close(); }
                if (part.renameTo(file)) return true;
            } catch (Throwable t) {}
            part.delete();
            return false;
        }
        @JavascriptInterface
        public synchronized void removeItem(String key) {
            try { File f = fileFor(key); if (f.exists()) f.delete(); } catch (Throwable t) {}
        }
        @JavascriptInterface
        public synchronized void clear() {
            try { File[] fs = dir.listFiles(); if (fs != null) for (File f : fs) f.delete(); } catch (Throwable t) {}
        }
        @JavascriptInterface
        public synchronized String keys() {
            JSONArray arr = new JSONArray();
            try {
                File[] fs = dir.listFiles();
                if (fs != null) for (File f : fs) {
                    String n = f.getName();
                    if (n.endsWith(".json")) arr.put(n.substring(0, n.length() - 5));
                }
            } catch (Throwable t) {}
            return arr.toString();
        }
    }

    // ── App bridge (ExitGame) ──
    public static class AppBridge {
        private final Activity activity;
        AppBridge(Context ctx) { this.activity = (Activity) ctx; }
        @JavascriptInterface
        public void quit() { activity.runOnUiThread(new Runnable() { public void run() { activity.finishAffinity(); } }); }
    }
}
`;

export const defaultIconLetter = (appName: string): string => firstCharacter((appName || 'V').trim()).toUpperCase() || 'V';

async function generateDefaultIcon(appName: string): Promise<ArrayBuffer | null> {
  try {
    const size = 432;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#ff7eb3');
    grad.addColorStop(1, '#8a2be2');
    ctx.fillStyle = grad;
    const r = 96;
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(size - r, 0); ctx.arcTo(size, 0, size, r, r);
    ctx.lineTo(size, size - r); ctx.arcTo(size, size, size - r, size, r);
    ctx.lineTo(r, size); ctx.arcTo(0, size, 0, size - r, r);
    ctx.lineTo(0, r); ctx.arcTo(0, 0, r, 0, r);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.floor(size * 0.5)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(defaultIconLetter(appName), size / 2, size / 2 + size * 0.04);
    const dataUrl = canvas.toDataURL('image/png');
    const { dataURLToBlob } = await import('./gameBundler');
    return await dataURLToBlob(dataUrl).arrayBuffer();
  } catch {
    return null;
  }
}

export async function buildAndroidGame(
  project: VNProject,
  onProgress: (progress: BuildProgress) => void,
  options: AndroidBuildOptions,
  signal?: AbortSignal
): Promise<{ path: string; folder: string; newKey: boolean }> {
  const report = onProgress;
  onProgress = progress => { signal?.throwIfAborted(); report(progress); };
  signal?.throwIfAborted();
  if (!isElectron) {
    throw new Error('Android builds are only available in the desktop version of Flourish Visual Novel Engine.');
  }
  const api = (window as any).electronAPI;
  if (!api?.buildAndroidGame) {
    throw new Error('This version of Flourish does not support Android builds. Please update the desktop app.');
  }

  onProgress({ step: 'prepare', progress: 8, message: 'Preparing Android build...' });
  let iconBuf = options.iconDataUrl
    ? (await prepareAppIcon(options.iconDataUrl, signal)).bytes
    : null;
  signal?.throwIfAborted();

  const { generateStandaloneHTML, collectAllAssets, buildLeanProject, dataURLToBlob, prepareGameAssets, pruneUnusedAssets } =
    await import('./gameBundler');

  const wwwRoot = 'app/src/main/assets/www';

  const prunedResult = pruneUnusedAssets(project);
  if (prunedResult.pruned > 0) console.log(`[Android Build] Skipped ${prunedResult.pruned} unused asset(s)`);
  project = prunedResult.project;

  const streamedFiles: Record<string, ArrayBuffer> = {};
  const storedFiles: { name: string; store: string; rel: string; label: string }[] = [];
  const copiesStored = api.buildCopiesStoredMedia === true;
  const resolvedProject = await prepareGameAssets(project, (rel, bytes) => {
    streamedFiles[`${wwwRoot}/${rel}`] = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  }, onProgress, copiesStored ? (name, store, rel, label) => { storedFiles.push({ name: `${wwwRoot}/${name}`, store, rel, label }); } : undefined,
    shrinkOptionsFor(project, 'android'));

  const assetUrls = collectAllAssets(resolvedProject);
  const leanProject = buildLeanProject(resolvedProject, assetUrls);
  let htmlContent = await generateStandaloneHTML(leanProject);
  htmlContent = injectBridge(htmlContent);

  onProgress({ step: 'assets', progress: 22, message: 'Collecting assets...' });

  const androidFiles: Record<string, string | ArrayBuffer> = {
    'app/src/main/AndroidManifest.xml': androidManifest(options),
    'app/src/main/res/values/strings.xml': stringsXml(options),
    [`app/src/main/java/${WRAPPER_PKG_PATH}/MainActivity.java`]: MAIN_ACTIVITY,
    [`${wwwRoot}/index.html`]: htmlContent,
    [`${wwwRoot}/THIRD_PARTY_NOTICES.txt`]: (await import('./offlineRuntime')).getOfflineRuntime().notices,
    ...streamedFiles,
  };

  const assetEntries = Object.entries(assetUrls);
  let i = 0;
  for (const [name, dataUrl] of assetEntries) {
    i++;
    onProgress({ step: 'assets', progress: 22 + (i / Math.max(1, assetEntries.length)) * 16, message: `Processing asset ${i}/${assetEntries.length}...` });
    if (dataUrl.startsWith('data:')) {
      try {
        androidFiles[`${wwwRoot}/assets/${name}`] = await dataURLToBlob(dataUrl).arrayBuffer();
      } catch {
        throw new Error(`Couldn't package the asset "${name}" — its stored data appears damaged. Try re-importing that file in the editor, then build again.`);
      }
    }
  }

  onProgress({ step: 'generate', progress: 40, message: 'Preparing app icon...' });
  if (!options.iconDataUrl) iconBuf = await generateDefaultIcon(options.appName);
  if (!iconBuf) throw new Error('The app icon could not be prepared. Choose a PNG, JPEG or ICO image in the app icon picker and retry.');
  for (const density of ['mipmap-xxxhdpi', 'mipmap-xhdpi', 'mipmap-hdpi', 'mipmap-mdpi']) {
    androidFiles[`app/src/main/res/${density}/ic_launcher.png`] = iconBuf;
  }

  onProgress({ step: 'build', progress: 48, message: options.format === 'aab' ? 'Building app bundle (.aab)...' : 'Building APK...' });
  signal?.throwIfAborted();
  const unsubscribe = api.onAndroidBuildProgress?.((data: BuildProgress) => { if (!signal?.aborted) report(data); });
  let result;
  try { result = copiesStored ? await api.buildAndroidGame({ title: project.title }, androidFiles, options, storedFiles) : await api.buildAndroidGame(project, androidFiles, options); }
  finally { if (typeof unsubscribe === 'function') unsubscribe(); }
  if (!result || !result.success) {
    throw new Error((result && result.error) || 'The Android build failed.');
  }
  onProgress({ step: 'complete', progress: 100, message: 'Build complete!' });
  return { path: result.path, folder: result.folder, newKey: !!result.newKey };
}
