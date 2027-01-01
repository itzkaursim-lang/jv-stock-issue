package com.jv.stockissue;

import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.Manifest;
import android.content.pm.PackageManager;
import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

public class MainActivity extends AppCompatActivity {

    static final String DEF_ISSUE = "https://staff.cuchd.in/frmStoreIssueReceiveLC.aspx";
    static final String DEF_MGR = "https://staff.cuchd.in/frmItemStatementLC.aspx";
    static final String ASSET_URL = "file:///android_asset/www/index.html";
    static final String DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

    FrameLayout root;
    WebView appView, siteView, mgrView;
    android.widget.ImageView cover;
    android.widget.LinearLayout shield;
    android.widget.TextView shieldMsg, shieldTitle;
    android.widget.ImageView shieldLogo;
    android.graphics.drawable.GradientDrawable shieldBg;
    java.util.ArrayList<android.animation.Animator> shieldAnims = new java.util.ArrayList<>();
    boolean coverMode = false;
    volatile long peekUntil = 0;
    int freezeTok = 0;
    boolean frozenLoading = false;
    FrameLayout appSplash;
    final java.util.ArrayList<android.animation.Animator> splashAnims = new java.util.ArrayList<>();
    FrameLayout loadBar;
    android.animation.ObjectAnimator loadAnim;
    WebView kittyView;
    String kittyState = "", pendingTap = null;
    boolean kittyWant = false, kittyBundled = false;
    static final String KITTY_START = "{\"st\":\"check\",\"title\":\"Kitty is waking up\",\"sub\":\"Stretching paws and whiskers\",\"cnt\":\"\",\"prog\":0,\"rows\":[],\"chip\":false}";
    final java.util.HashMap<String, Boolean> painted = new java.util.HashMap<>();
    final android.os.Handler h = new android.os.Handler(android.os.Looper.getMainLooper());
    final Runnable uncoverR = () -> { frozenLoading = false; freezeTok++; hideLoadBar(); if (kittyView != null) kittyView.evaluateJavascript("window.K&&K.loading&&K.loading(false)", null); if (cover != null) { cover.setVisibility(View.GONE); cover.setImageBitmap(null); } if (shield != null && shield.getVisibility() == View.VISIBLE) { shield.animate().alpha(0f).setDuration(180).withEndAction(() -> { shield.setVisibility(View.GONE); shield.setAlpha(1f); for (android.animation.Animator a : shieldAnims) a.cancel(); }).start(); } };
    SharedPreferences prefs;
    File dataFile, jobFile, fillCache;
    ValueCallback<Uri[]> fileCb;
    String lastAlert = "";
    boolean unlocked = false, usingBundled = false, mgrSeparate = false, dlRegistered = false;
    long pausedAt = 0, updateDownloadId = -1;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = getSharedPreferences("jv", MODE_PRIVATE);
        dataFile = new File(getFilesDir(), "data.json");
        jobFile = new File(getFilesDir(), "job.json");
        fillCache = new File(getFilesDir(), "fill.js");

        root = new FrameLayout(this);
        appView = makeView(null);
        siteView = makeView(null);
        mgrView = makeView("manager");
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        root.addView(siteView, lp);
        cover = new android.widget.ImageView(this);
        cover.setScaleType(android.widget.ImageView.ScaleType.FIT_XY);
        cover.setVisibility(View.GONE);
        cover.setClickable(true);
        root.addView(cover, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        buildShield();
        root.addView(shield, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        buildLoadBar();
        kittyView = makeView(null);
        kittyView.setBackgroundColor(0xFFEEE8FF);
        kittyView.getSettings().setSupportZoom(false);
        kittyView.getSettings().setBuiltInZoomControls(false);
        kittyView.setVerticalScrollBarEnabled(false);
        kittyView.setHorizontalScrollBarEnabled(false);
        kittyView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        kittyView.addJavascriptInterface(new KittyBridge(), "KV");
        kittyView.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) { jvRenderGone(); return true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame() && !kittyBundled) { kittyBundled = true; v.loadUrl("file:///android_asset/www/kitty.html"); } }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse resp) { if (r.isForMainFrame() && !kittyBundled && resp.getStatusCode() >= 400) { kittyBundled = true; v.loadUrl("file:///android_asset/www/kitty.html"); } }
        });
        root.addView(kittyView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        kittyView.setVisibility(View.INVISIBLE);
        root.addView(mgrView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        root.addView(appView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        siteView.setVisibility(View.GONE);
        mgrView.setVisibility(View.GONE);
        setContentView(root);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(siteView, true);

        appView.addJavascriptInterface(new Bridge("app"), "JVS");
        siteView.addJavascriptInterface(new Bridge("emp"), "JVS");
        mgrView.addJavascriptInterface(new Bridge("mgr"), "JVS");

        appView.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) { jvRenderGone(); return true; }
            @Override
            public void onPageFinished(WebView v, String u) { h.postDelayed(() -> hideSplash(), 450); }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                if (u.startsWith(BuildConfig.PAGES_URL) || u.startsWith("file:///android_asset/")) return false;
                openExternal(u);
                return true;
            }
            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame() && !usingBundled) { usingBundled = true; v.loadUrl(ASSET_URL); }
            }
            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse resp) {
                if (r.isForMainFrame() && !usingBundled && resp.getStatusCode() >= 400) { usingBundled = true; v.loadUrl(ASSET_URL); }
            }
        });
        appView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                String[] acc = p.getAcceptTypes();
                boolean img = acc != null && acc.length > 0 && acc[0] != null && acc[0].startsWith("image");
                if (img) {
                    i.setType("image/*");
                    try {
                        File cf = new File(getCacheDir(), "cam_" + System.currentTimeMillis() + ".jpg");
                        camUri = FileProvider.getUriForFile(MainActivity.this, "com.jv.stockissue.files", cf);
                        Intent cam = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE);
                        cam.putExtra(android.provider.MediaStore.EXTRA_OUTPUT, camUri);
                        cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        Intent ch = Intent.createChooser(i, "Paper photo");
                        ch.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
                        startActivityForResult(ch, 42);
                        return true;
                    } catch (Exception ex) { camUri = null; }
                } else {
                    i.setType("*/*");
                    i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                            "application/vnd.ms-excel", "text/csv", "text/comma-separated-values", "text/plain", "application/octet-stream"});
                }
                try { startActivityForResult(i, 42); } catch (Exception ex) { fileCb = null; return false; }
                return true;
            }
        });

        setupSite(siteView, "emp");
        setupSite(mgrView, "mgr");

        fetchFillScript();
        loadApp();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel("jvjob", "Live entry progress", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shows the CUIMS entry the app is filling");
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(ch);
        }
        ContextCompat.registerReceiver(this, actReceiver, new IntentFilter("com.jv.stockissue.ACT"), ContextCompat.RECEIVER_NOT_EXPORTED);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7);
        }
    }

    boolean svcOn = false;
    Uri lastUri, camUri; String lastMime = "*/*";
    void postData(String json, boolean ongoing) {
        try {
            JSONObject d = new JSONObject(json);
            if (d.optBoolean("spy", false) || prefs.getBoolean("spy_on", false)) { if (svcOn) { stopService(new Intent(this, JobService.class)); svcOn = false; } NotificationManagerCompat.from(this).cancel(JobService.ID); return; }
            if (ongoing) {
                if (!svcOn) { Intent si = new Intent(this, JobService.class); si.putExtra("data", json); ContextCompat.startForegroundService(this, si); svcOn = true; }
                else NotificationManagerCompat.from(this).notify(JobService.ID, JobService.build(this, d, true));
            } else {
                if (svcOn) { stopService(new Intent(this, JobService.class)); svcOn = false; }
                NotificationManagerCompat.from(this).notify(JobService.ID, JobService.build(this, d, false));
            }
        } catch (SecurityException ignored) { } catch (Exception ignored) { }
    }
    void postProgress(String title, String text, int done, int total, boolean ongoing) {
        try { JSONObject d = new JSONObject(); d.put("title", title); d.put("sub", text); d.put("done", done); d.put("total", total); d.put("kind", text != null && text.startsWith("Paused") ? "paused" : "fill"); postData(d.toString(), ongoing); } catch (Exception ignored) { }
    }

    final BroadcastReceiver actReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            String cmd = i.getStringExtra("cmd");
            if (cmd == null) return;
            siteView.evaluateJavascript("window.JVFill&&window.JVFill.cmd&&window.JVFill.cmd(" + JSONObject.quote(cmd) + ")", null);
        }
    };

    void setFull(boolean on) {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), root);
        if (on) {
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsetsCompat.Type.systemBars());
        } else c.show(WindowInsetsCompat.Type.systemBars());
    }

    WebView makeView(String profile) {
        WebView w = new WebView(this);
        w.setBackgroundColor(0xFFF2F1F6);
        if (profile != null) {
            try {
                if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
                    ProfileStore.getInstance().getOrCreateProfile(profile);
                    WebViewCompat.setProfile(w, profile);
                    mgrSeparate = true;
                }
            } catch (Throwable t) { mgrSeparate = false; }
        }
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        return w;
    }

    void setupSite(WebView v, String who) {
        WebSettings s = v.getSettings();
        s.setUserAgentString(DESKTOP_UA);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setTextZoom(100);
        s.setLayoutAlgorithm(WebSettings.LayoutAlgorithm.NORMAL);
        s.setOffscreenPreRaster(true);
        float sc = prefs.getFloat("scale_" + who, 0f);
        if (sc > 0) v.setInitialScale(Math.round(sc * 100));
        v.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) { jvRenderGone(); return true; }
            @Override
            public boolean shouldOverrideUrlLoading(WebView wv, WebResourceRequest r) {
                String host = r.getUrl().getHost();
                if (host != null && host.endsWith("cuchd.in")) return false;
                openExternal(r.getUrl().toString());
                return true;
            }
            @Override
            public void onPageStarted(WebView wv, String url, android.graphics.Bitmap fav) {
                if (wv.getVisibility() == View.VISIBLE) { // never show a blank reload: freeze the last frame + gradient bar
                    boolean snap = Boolean.TRUE.equals(painted.get(who)) && wv.getWidth() > 0 && wv.getHeight() > 0;
                    painted.put(who, false);
                    if (snap) freeze(wv);
                    else showShield("mgr".equals(who) ? "Loading Manager CUIMS" : "Loading the next step");
                    h.removeCallbacks(uncoverR);
                    h.postDelayed(uncoverR, 12000);
                }
                float sc2 = prefs.getFloat("scale_" + who, 0f);
                if (sc2 > 0) wv.setInitialScale(Math.round(sc2 * 100));
            }
            @Override
            public void onPageCommitVisible(WebView wv, String url) { injectFill(wv); }
            @Override
            public void onPageFinished(WebView wv, String url) { injectFill(wv); }
            @Override
            public void onScaleChanged(WebView wv, float oldScale, float newScale) {
                prefs.edit().putFloat("scale_" + who, newScale).apply();
            }
        });
        v.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsAlert(WebView wv, String url, String msg, JsResult res) {
                lastAlert = msg == null ? "" : msg;
                if ("mgr".equals(who)) { res.confirm(); return true; } // manager login is read only: press OK by itself
                String jb = readFile(jobFile);
                if ("emp".equals(who) && (jb.contains("\"phase\":\"capture\"") || jb.contains("\"phase\":\"await\"") || jb.contains("\"phase\":\"erp\""))) {
                    // entry already submitted: take the message (Serial No) silently, no popup
                    res.confirm();
                    wv.evaluateJavascript("window.JVFill&&window.JVFill.onAlertClosed&&window.JVFill.onAlertClosed()", null);
                    return true;
                }
                new AlertDialog.Builder(MainActivity.this)
                        .setTitle("CUIMS says")
                        .setMessage(lastAlert)
                        .setCancelable(false)
                        .setPositiveButton("OK", (d, w2) -> {
                            res.confirm();
                            wv.evaluateJavascript("window.JVFill&&window.JVFill.onAlertClosed&&window.JVFill.onAlertClosed()", null);
                        })
                        .show();
                return true;
            }
        });
        v.setDownloadListener((url, ua, cd, mime, len) -> {
            if ("mgr".equals(who) && prefs.getBoolean("autoStockOn", false)) { fetchStock(url, URLUtil.guessFileName(url, cd, mime)); return; }
            try {
                String name = URLUtil.guessFileName(url, cd, mime);
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                CookieManager c = CookieManager.getInstance();
                try {
                    if ("mgr".equals(who) && mgrSeparate) c = ProfileStore.getInstance().getProfile("manager").getCookieManager();
                } catch (Throwable ignored) { }
                String ck = c.getCookie(url);
                if (ck != null) r.addRequestHeader("Cookie", ck);
                r.addRequestHeader("User-Agent", DESKTOP_UA);
                r.setMimeType(mime);
                r.setTitle(name);
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
                toast("Downloading " + name + " to Downloads…");
            } catch (Exception e) { toast("Download failed: " + e.getMessage()); }
        });
    }

    boolean online() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
            NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) { return false; }
    }

    String mode() { return prefs.getString("mode", "online"); }
    String url(String who) { return "mgr".equals(who) ? prefs.getString("url_mgr", DEF_MGR) : prefs.getString("url_emp", DEF_ISSUE); }

    void loadApp() {
        showSplash();
        usingBundled = !"online".equals(mode()) || !online();
        if (usingBundled) appView.loadUrl(ASSET_URL);
        else appView.loadUrl(BuildConfig.PAGES_URL + "index.html?b=" + (System.currentTimeMillis() / 300000L));
        loadKitty();
    }

    void loadKitty() {
        if (kittyView == null) return;
        kittyBundled = usingBundled;
        if (kittyBundled) kittyView.loadUrl("file:///android_asset/www/kitty.html");
        else kittyView.loadUrl(BuildConfig.PAGES_URL + "kitty.html?b=" + (System.currentTimeMillis() / 300000L));
    }

    // Kitty Care: a separate layer that never reloads, so it stays on screen while CUIMS pages change underneath
    void kittyShow(String st) {
        if (st != null && st.length() > 0 && !st.equals(kittyState)) { kittyState = st; kittyView.evaluateJavascript("window.K&&K.set(" + JSONObject.quote(st) + ")", null); }
        if (System.currentTimeMillis() < peekUntil) return;
        kittyWant = true;
        if (siteView.getVisibility() == View.VISIBLE && kittyView.getVisibility() != View.VISIBLE) { kittyView.setVisibility(View.VISIBLE); kittyView.bringToFront(); }
        if (shield.getVisibility() == View.VISIBLE || cover.getVisibility() == View.VISIBLE) { h.removeCallbacks(uncoverR); h.postDelayed(uncoverR, 50); }
    }

    void kittyHide() { kittyWant = false; if (kittyView.getVisibility() != View.INVISIBLE) kittyView.setVisibility(View.INVISIBLE); }

    class KittyBridge {
        @JavascriptInterface public String state() { return kittyState; }
        @JavascriptInterface public void tap(String id) {
            if (id == null) return;
            final String k = id.replaceAll("[^A-Za-z]", "");
            runOnUiThread(() -> sendTap(k));
        }
    }

    void sendTap(String k) {
        siteView.evaluateJavascript("(window.JVFill&&window.JVFill.tap)?(window.JVFill.tap('" + k + "'),'1'):'0'", v -> { if (!"\"1\"".equals(v)) pendingTap = k; else pendingTap = null; });
    }

    void fetchFillScript() {
        if (!"online".equals(mode())) return;
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(BuildConfig.PAGES_URL + "fill.js?t=" + System.currentTimeMillis()).openConnection();
                c.setConnectTimeout(8000);
                c.setReadTimeout(8000);
                if (c.getResponseCode() == 200) {
                    String js = readAll(c.getInputStream());
                    if (js.contains("JVFill")) writeFile(fillCache, js);
                }
                c.disconnect();
            } catch (Exception ignored) { }
        }).start();
    }

    String fillSource() {
        try {
            if ("online".equals(mode()) && fillCache.exists()) return readFile(fillCache);
            return readAll(getAssets().open("www/fill.js"));
        } catch (Exception e) { return ""; }
    }

    void injectFill(WebView v) {
        String src = fillSource();
        if (!src.isEmpty()) v.evaluateJavascript(src, null);
        if (v == siteView && pendingTap != null) { final String k = pendingTap; pendingTap = null; h.postDelayed(() -> sendTap(k), 700); }
    }

    void loadFresh(WebView v, String who, String u) {
        long at = prefs.getLong("login_" + who, 0);
        if (at > 0 && System.currentTimeMillis() - at > 3600000L) {
            prefs.edit().putLong("login_" + who, 0).apply();
            CookieManager c = CookieManager.getInstance();
            try { if ("mgr".equals(who) && mgrSeparate) c = ProfileStore.getInstance().getProfile("manager").getCookieManager(); } catch (Throwable ignored) { }
            final CookieManager cm = c;
            cm.removeAllCookies(ok -> { cm.flush(); v.loadUrl(u); });
            toast("Login is over 1 hour old. Logging in fresh…");
            return;
        }
        v.loadUrl(u);
    }

    void fetchStock(String url, String name) {
        CookieManager c0 = CookieManager.getInstance();
        try { if (mgrSeparate) c0 = ProfileStore.getInstance().getProfile("manager").getCookieManager(); } catch (Throwable ignored) { }
        final String ck = c0.getCookie(url);
        mgrView.evaluateJavascript("window.JVFill&&window.JVFill.autoMsg&&window.JVFill.autoMsg('download')", null);
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                if (ck != null) c.setRequestProperty("Cookie", ck);
                c.setRequestProperty("User-Agent", DESKTOP_UA);
                c.setConnectTimeout(20000); c.setReadTimeout(120000);
                InputStream in = c.getInputStream();
                ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                in.close(); c.disconnect();
                String b64 = Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP);
                String nm = name == null ? "stock.xlsx" : name;
                runOnUiThread(() -> {
                    prefs.edit().putBoolean("autoStockOn", false).putBoolean("cover_mgr", false).apply();
                    setFull(false); coverMode = false; h.post(uncoverR);
                    appView.evaluateJavascript("window.jvStockFile&&window.jvStockFile(" + JSONObject.quote(b64) + "," + JSONObject.quote(nm) + ")", null);
                    backToApp();
                });
            } catch (Exception e) {
                runOnUiThread(() -> mgrView.evaluateJavascript("window.JVFill&&window.JVFill.autoMsg&&window.JVFill.autoMsg('fail'," + JSONObject.quote(String.valueOf(e.getMessage())) + ")", null));
            }
        }).start();
    }

    int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    void buildShield() {
        shield = new android.widget.LinearLayout(this);
        shield.setOrientation(android.widget.LinearLayout.VERTICAL);
        shield.setGravity(android.view.Gravity.CENTER);
        android.graphics.drawable.GradientDrawable sg = shieldBg = new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TL_BR, new int[]{0xFFE4DCFF, 0xFFF3EEFF, 0xFFFFF4E3});
        shield.setBackground(sg);
        shield.setClickable(true);
        FrameLayout orb = new FrameLayout(this);
        int[] rings = {R.drawable.sh_ring_pnk, R.drawable.sh_ring_lav, R.drawable.sh_ring_org};
        int[] sizes = {150, 128, 104};
        long[] speeds = {2200, 1100, 1600};
        for (int i = 0; i < 3; i++) {
            android.widget.ImageView r = new android.widget.ImageView(this);
            r.setImageResource(rings[i]);
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(dp(sizes[i]), dp(sizes[i]), android.view.Gravity.CENTER);
            orb.addView(r, lp);
            android.animation.ObjectAnimator an = android.animation.ObjectAnimator.ofFloat(r, "rotation", i == 1 ? 360f : 0f, i == 1 ? 0f : 360f);
            an.setDuration(speeds[i]); an.setRepeatCount(android.animation.ValueAnimator.INFINITE); an.setInterpolator(new android.view.animation.LinearInterpolator());
            shieldAnims.add(an);
        }
        android.widget.ImageView lg = new android.widget.ImageView(this);
        shieldLogo = lg;
        lg.setImageResource(R.mipmap.ic_launcher);
        lg.setElevation(dp(10));
        orb.addView(lg, new FrameLayout.LayoutParams(dp(68), dp(68), android.view.Gravity.CENTER));
        android.animation.ObjectAnimator bob = android.animation.ObjectAnimator.ofFloat(lg, "translationY", 0f, -dp(7), 0f);
        bob.setDuration(1400); bob.setRepeatCount(android.animation.ValueAnimator.INFINITE); bob.setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator());
        shieldAnims.add(bob);
        android.animation.ObjectAnimator tilt = android.animation.ObjectAnimator.ofFloat(lg, "rotation", 0f, -6f, 0f);
        tilt.setDuration(1400); tilt.setRepeatCount(android.animation.ValueAnimator.INFINITE);
        shieldAnims.add(tilt);
        shield.addView(orb, new android.widget.LinearLayout.LayoutParams(dp(160), dp(160)));
        orb.setVisibility(View.GONE);
        android.widget.TextView t1 = new android.widget.TextView(this);
        shieldTitle = t1; t1.setText("JV StoreOps"); t1.setTextSize(20); t1.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD)); t1.setTextColor(0xFF141414);
        t1.setGravity(android.view.Gravity.CENTER); t1.setPadding(0, dp(14), 0, 0);
        shield.addView(t1);
        t1.setVisibility(View.GONE);
        shieldMsg = new android.widget.TextView(this);
        shieldMsg.setText("Working on CUIMS"); shieldMsg.setTextSize(14.5f); shieldMsg.setTextColor(0xFF6E6B7B); shieldMsg.setGravity(android.view.Gravity.CENTER); shieldMsg.setPadding(0, dp(4), 0, dp(14));
        shield.addView(shieldMsg);
        FrameLayout track = new FrameLayout(this);
        track.setBackgroundResource(R.drawable.sh_track);
        View thumb = new View(this);
        thumb.setBackgroundResource(R.drawable.sh_thumb);
        track.addView(thumb, new FrameLayout.LayoutParams(dp(56), dp(6)));
        track.setClipChildren(true);
        shield.addView(track, new android.widget.LinearLayout.LayoutParams(dp(150), dp(6)));
        track.setVisibility(View.GONE);
        android.animation.ObjectAnimator sl = android.animation.ObjectAnimator.ofFloat(thumb, "translationX", -dp(56), dp(150));
        sl.setDuration(1100); sl.setRepeatCount(android.animation.ValueAnimator.INFINITE); sl.setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator());
        shieldAnims.add(sl);
        android.widget.TextView t3 = new android.widget.TextView(this);
        t3.setText("Your work keeps going in the background"); t3.setTextSize(12); t3.setTextColor(0xFF9A97A8); t3.setGravity(android.view.Gravity.CENTER); t3.setPadding(0, dp(18), 0, 0);
        shield.addView(t3);
        t3.setVisibility(View.GONE);
        shield.setVisibility(View.GONE);
    }
    static final String[] FUN_MSG = {"Kitty is fetching the next page", "Kitty is chasing the loading bar", "Paws crossed, almost there", "Kitty is on a secret mission", "Hold tight, kitty is working"};
    // thin gradient bar at the very top: the only sign that a page is loading
    void buildLoadBar() {
        loadBar = new FrameLayout(this);
        loadBar.setClipChildren(true);
        loadBar.setBackgroundColor(0x1A7C66E0);
        View thumb = new View(this);
        android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.LEFT_RIGHT, new int[]{0x00B9A7FF, 0xFFB9A7FF, 0xFFF6A8EE, 0xFFFFC48A, 0x00FFC48A});
        thumb.setBackground(g);
        int w = getResources().getDisplayMetrics().widthPixels;
        loadBar.addView(thumb, new FrameLayout.LayoutParams(Math.max(dp(120), w / 2), dp(4)));
        loadAnim = android.animation.ObjectAnimator.ofFloat(thumb, "translationX", -Math.max(dp(120), w / 2), w);
        loadAnim.setDuration(1100); loadAnim.setRepeatCount(android.animation.ValueAnimator.INFINITE); loadAnim.setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator());
        loadBar.setVisibility(View.GONE);
        root.addView(loadBar, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(4), android.view.Gravity.TOP));
    }
    void showLoadBar() {
        if (loadBar == null) return;
        loadBar.bringToFront();
        if (loadBar.getVisibility() != View.VISIBLE) { loadBar.setAlpha(1f); loadBar.setVisibility(View.VISIBLE); }
        if (!loadAnim.isStarted()) loadAnim.start();
    }
    void hideLoadBar() {
        if (loadBar == null || loadBar.getVisibility() != View.VISIBLE) return;
        loadBar.animate().alpha(0f).setDuration(200).withEndAction(() -> { loadBar.setVisibility(View.GONE); loadAnim.cancel(); }).start();
    }
    // freeze: copy exactly what is on screen (Android PixelCopy) so a reload never flashes white
    void freeze(WebView wv) {
        boolean fun = (prefs.getBoolean("fun_emp", false) || prefs.getBoolean("spy_on", false)) && siteView.getVisibility() == View.VISIBLE && mgrView.getVisibility() != View.VISIBLE && System.currentTimeMillis() >= peekUntil;
        if (fun) { kittyShow(null); if (kittyView != null) kittyView.evaluateJavascript("window.K&&K.loading&&K.loading(true)", null); return; }
        showLoadBar();
        frozenLoading = true;
        if (Build.VERSION.SDK_INT < 26 || wv.getWidth() <= 0 || wv.getHeight() <= 0) return;
        final int tok = ++freezeTok;
        try {
            int[] loc = new int[2]; wv.getLocationInWindow(loc);
            final int w = wv.getWidth(), hh = wv.getHeight();
            final android.graphics.Bitmap bm = android.graphics.Bitmap.createBitmap(w, hh, android.graphics.Bitmap.Config.ARGB_8888);
            android.view.PixelCopy.request(getWindow(), new android.graphics.Rect(loc[0], loc[1], loc[0] + w, loc[1] + hh), bm, res -> {
                if (res == android.view.PixelCopy.SUCCESS && tok == freezeTok && frozenLoading) {
                    cover.setImageBitmap(bm); cover.setVisibility(View.VISIBLE); cover.bringToFront(); if (loadBar != null) loadBar.bringToFront();
                }
            }, h);
        } catch (Throwable ignored) { }
    }
    // opening screen for the app itself: logo, turning ring, gradient bar
    void buildSplash() {
        appSplash = new FrameLayout(this);
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.TL_BR, new int[]{0xFFE4DCFF, 0xFFF3EEFF, 0xFFFFF4E3});
        appSplash.setBackground(bg); appSplash.setClickable(true);
        android.widget.LinearLayout col = new android.widget.LinearLayout(this); col.setOrientation(android.widget.LinearLayout.VERTICAL); col.setGravity(android.view.Gravity.CENTER_HORIZONTAL);
        FrameLayout orb = new FrameLayout(this);
        android.widget.ImageView ring = new android.widget.ImageView(this); ring.setImageResource(R.drawable.sh_ring_lav);
        orb.addView(ring, new FrameLayout.LayoutParams(dp(132), dp(132), android.view.Gravity.CENTER));
        android.animation.ObjectAnimator rr = android.animation.ObjectAnimator.ofFloat(ring, "rotation", 0f, 360f); rr.setDuration(1600); rr.setRepeatCount(android.animation.ValueAnimator.INFINITE); rr.setInterpolator(new android.view.animation.LinearInterpolator()); splashAnims.add(rr);
        android.widget.ImageView lg = new android.widget.ImageView(this); lg.setImageResource(R.mipmap.ic_launcher); lg.setElevation(dp(10));
        orb.addView(lg, new FrameLayout.LayoutParams(dp(84), dp(84), android.view.Gravity.CENTER));
        col.addView(orb, new android.widget.LinearLayout.LayoutParams(dp(140), dp(140)));
        android.widget.TextView t1 = new android.widget.TextView(this); t1.setText("JV StoreOps"); t1.setTextSize(22); t1.setTypeface(android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD)); t1.setTextColor(0xFF141414); t1.setGravity(android.view.Gravity.CENTER); t1.setPadding(0, dp(18), 0, 0);
        col.addView(t1);
        android.widget.TextView t2 = new android.widget.TextView(this); t2.setText("Getting your requests ready"); t2.setTextSize(14.5f); t2.setTextColor(0xFF6E6B7B); t2.setGravity(android.view.Gravity.CENTER); t2.setPadding(0, dp(4), 0, dp(16));
        col.addView(t2);
        FrameLayout track = new FrameLayout(this); track.setBackgroundResource(R.drawable.sh_track); track.setClipChildren(true);
        View thumb = new View(this);
        android.graphics.drawable.GradientDrawable tg = new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.LEFT_RIGHT, new int[]{0xFFB9A7FF, 0xFFF6A8EE, 0xFFFFC48A}); tg.setCornerRadius(dp(3));
        thumb.setBackground(tg);
        track.addView(thumb, new FrameLayout.LayoutParams(dp(70), dp(6)));
        col.addView(track, new android.widget.LinearLayout.LayoutParams(dp(150), dp(6)));
        android.animation.ObjectAnimator sl = android.animation.ObjectAnimator.ofFloat(thumb, "translationX", -dp(70), dp(150)); sl.setDuration(1100); sl.setRepeatCount(android.animation.ValueAnimator.INFINITE); sl.setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator()); splashAnims.add(sl);
        appSplash.addView(col, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, android.view.Gravity.CENTER));
        appSplash.setVisibility(View.GONE);
        root.addView(appSplash, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }
    void showSplash() {
        if (appSplash == null) buildSplash();
        if (appView.getVisibility() != View.VISIBLE && appSplash.getVisibility() != View.VISIBLE) return;
        appSplash.setAlpha(1f); appSplash.setVisibility(View.VISIBLE); appSplash.bringToFront();
        for (android.animation.Animator a : splashAnims) if (!a.isStarted()) a.start();
        h.postDelayed(this::hideSplash, 9000);
    }
    void hideSplash() {
        if (appSplash == null || appSplash.getVisibility() != View.VISIBLE) return;
        appSplash.animate().alpha(0f).setDuration(220).withEndAction(() -> { appSplash.setVisibility(View.GONE); for (android.animation.Animator a : splashAnims) a.cancel(); }).start();
    }
    void showShield(String msg) {
        boolean fun = (prefs.getBoolean("fun_emp", false) || prefs.getBoolean("spy_on", false)) && siteView.getVisibility() == View.VISIBLE && mgrView.getVisibility() != View.VISIBLE;
        if (fun && System.currentTimeMillis() >= peekUntil) { kittyShow(null); if (kittyView != null) kittyView.evaluateJavascript("window.K&&K.loading&&K.loading(true)", null); return; }
        fun = false;
        showLoadBar();
        if (fun && msg != null) msg = FUN_MSG[(int) ((System.currentTimeMillis() / 2000) % FUN_MSG.length)];
        if (shieldLogo != null) { shieldLogo.setImageResource(fun ? R.drawable.jv_cat_round : R.mipmap.ic_launcher); android.view.ViewGroup.LayoutParams lp = shieldLogo.getLayoutParams(); int sz = dp(fun ? 112 : 68); if (lp != null && lp.width != sz) { lp.width = sz; lp.height = sz; shieldLogo.setLayoutParams(lp); } }
        if (shieldTitle != null) shieldTitle.setText(fun ? "Kitty Care" : "JV StoreOps");
        if (shieldBg != null) shieldBg.setColors(fun ? new int[]{0xFFE8E0FF, 0xFFF6F2FF, 0xFFFFE6F4} : new int[]{0xFFE4DCFF, 0xFFF3EEFF, 0xFFFFF4E3});
        if (shieldMsg != null && msg != null) shieldMsg.setText(msg);
        if (shield.getVisibility() != View.VISIBLE) {
            shield.setAlpha(1f); shield.setVisibility(View.VISIBLE);
        }
    }

    WebView gmailView; ValueCallback<Uri[]> gmailCb; String gmailPend = null; String gmailFiles = "[]"; String gmailText = "";
    static final String GMAIL_HOME = "https://mail.google.com/mail/u/0/";
    /* Org Gmail lives in its own profile: no bridge to the app, no phone storage, only the files the app prepared for this email. */
    void openGmail(String json) {
        if (gmailView == null) {
            WebView w = new WebView(this);
            try { if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) { ProfileStore.getInstance().getOrCreateProfile("orgmail"); WebViewCompat.setProfile(w, "orgmail"); } } catch (Throwable ignored) { }
            WebSettings s = w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setGeolocationEnabled(false);
            s.setUserAgentString(DESKTOP_UA); s.setUseWideViewPort(true); s.setLoadWithOverviewMode(true); s.setSupportZoom(true); s.setBuiltInZoomControls(true); s.setDisplayZoomControls(false);
            w.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { String hst = r.getUrl().getHost(); if (hst != null && (hst.endsWith("google.com") || hst.endsWith("googleusercontent.com") || hst.endsWith("gstatic.com"))) return false; openExternal(r.getUrl().toString()); return true; }
                @Override public void onPageFinished(WebView v, String url) { fillGmailBody(); if (gmailTesting) v.evaluateJavascript(GM_LOCK, null); }
            });
            w.setWebChromeClient(new WebChromeClient() {
                @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                    File d = new File(getCacheDir(), "mail"); File[] fs = d.listFiles(); java.util.ArrayList<Uri> L = new java.util.ArrayList<>();
                    if (fs != null) for (File f : fs) { try { L.add(FileProvider.getUriForFile(MainActivity.this, "com.jv.stockissue.files", f)); } catch (Exception ignored) { } }
                    if (L.isEmpty()) { toast("No files prepared for this email."); cb.onReceiveValue(null); return true; }
                    cb.onReceiveValue(L.toArray(new Uri[0])); toast(L.size() + (L.size() == 1 ? " file attached" : " files attached")); return true;
                }
            });
            root.addView(w, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            gmailView = w;
        }
        String u = GMAIL_HOME; gmailPend = null;
        if (json != null) { try { JSONObject o = new JSONObject(json);
            gmailText = o.optString("text", ""); gmailTesting = o.optBoolean("test", false);
            u = GMAIL_HOME + "?view=cm&fs=1&tf=1&to=" + Uri.encode(o.optString("to")) + "&cc=" + Uri.encode(o.optString("cc")) + "&su=" + Uri.encode(o.optString("subject")) + (gmailText.isEmpty() ? "" : "&body=" + Uri.encode(gmailText));
            gmailPend = o.optString("html", ""); } catch (Exception ignored) { } }
        else gmailFiles = "[]";
        gmailView.setVisibility(View.VISIBLE); gmailView.loadUrl(u);
        if (json != null) gmailFront(false); else gmailFront(true);
    }
    void fillGmailBody() {
        if (gmailView == null || gmailPend == null) return;
        final String js = "(function(T,F){if(window.__jvMail)return;window.__jvMail=1;var n=0,bodyDone=!T,filesDone=!F||!F.length;" +
            "function box(){return document.querySelector('div[aria-label=\"Message Body\"][contenteditable=\"true\"],div[g_editable=\"true\"][contenteditable=\"true\"],div.editable[contenteditable=\"true\"],div[role=\"textbox\"][contenteditable=\"true\"]');}" +
            "function mk(x){if(typeof x==='string')return document.createTextNode(x);var e=document.createElement(x[0]);var a=x[1]||{};for(var k in a){try{e.setAttribute(k,a[k]);}catch(z){}}(x[2]||[]).forEach(function(c){e.appendChild(mk(c));});return e;}" +
            "function files(){return F.map(function(f){var b=atob(f.b64),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new File([u],f.name,{type:f.mime||'application/octet-stream'});});}" +
            "function attach(b){try{var dt=new DataTransfer();files().forEach(function(x){dt.items.add(x);});var inp=document.querySelector('input[type=file][name=Filedata]');" +
            "if(inp){inp.files=dt.files;inp.dispatchEvent(new Event('change',{bubbles:true}));return true;}" +
            "['dragenter','dragover','drop'].forEach(function(t){b.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt}));});return true;}catch(e){return false;}}" +
            "var t=setInterval(function(){n++;var b=box();if(b){if(!bodyDone){try{while(b.firstChild)b.removeChild(b.firstChild);T.forEach(function(c){b.appendChild(mk(c));});b.dispatchEvent(new Event('input',{bubbles:true}));}catch(e){}bodyDone=true;}" +
            "if(!filesDone&&n>2){filesDone=attach(b);}}if((bodyDone&&filesDone)||n>160)clearInterval(t);},500);})(" +
            (gmailPend.isEmpty() ? "null" : gmailPend) + "," + (gmailFiles == null || gmailFiles.isEmpty() ? "[]" : gmailFiles) + ")";
        gmailView.evaluateJavascript(js, null); if (gmailTesting) gmailView.evaluateJavascript(GM_LOCK, null);
        h.postDelayed(() -> { if (gmailView != null) { gmailView.evaluateJavascript(js, null); if (gmailTesting) gmailView.evaluateJavascript(GM_LOCK, null); } }, 4000);
    }

    /* Gmail in front (with a bottom bar) or hidden behind the app (still loaded, so the app can check and send) */
    boolean gmailIsFront = false; android.widget.LinearLayout gmailBar;
    void gmailFront(boolean front) {
        if (gmailView == null) return;
        gmailView.setVisibility(View.VISIBLE);
        if (gmailBar != null && gmailBarTest != gmailTesting) { root.removeView(gmailBar); gmailBar = null; }
        if (gmailBar == null && gmailTesting) { gmailBarTest = true; gmailBar = gmailTestBar(); }
        if (gmailBar == null) { gmailBarTest = false;
            gmailBar = new android.widget.LinearLayout(this); gmailBar.setOrientation(android.widget.LinearLayout.HORIZONTAL); gmailBar.setPadding(dp(12), dp(10), dp(12), dp(10));
            android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(); bg.setColor(0xFF1A1828); bg.setCornerRadius(dp(22)); gmailBar.setBackground(bg); gmailBar.setElevation(dp(8));
            String[][] bs = {{"Back to app", "back"}, {"Check & send in app", "check"}};
            for (String[] b : bs) { android.widget.TextView t = new android.widget.TextView(this); t.setText(b[0]); t.setTextColor(b[1].equals("check") ? 0xFF1A1828 : 0xFFFFFFFF); t.setTextSize(15); t.setTypeface(null, android.graphics.Typeface.BOLD); t.setGravity(android.view.Gravity.CENTER); t.setPadding(dp(14), dp(12), dp(14), dp(12));
                android.graphics.drawable.GradientDrawable tb = new android.graphics.drawable.GradientDrawable(); tb.setColor(b[1].equals("check") ? 0xFFE8A33D : 0xFF3A3850); tb.setCornerRadius(dp(16)); t.setBackground(tb);
                android.widget.LinearLayout.LayoutParams lp = new android.widget.LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); lp.setMargins(dp(4), 0, dp(4), 0);
                t.setOnClickListener(v -> { gmailFront(false); if (b[1].equals("check")) appView.evaluateJavascript("window.jvMailCheck&&window.jvMailCheck()", null); }); gmailBar.addView(t, lp); }
            FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, android.view.Gravity.BOTTOM); flp.setMargins(dp(12), 0, dp(12), dp(14));
            root.addView(gmailBar, flp);
        }
        gmailIsFront = front;
        if (front) { appView.setVisibility(View.GONE); gmailView.bringToFront(); gmailBar.setVisibility(View.VISIBLE); gmailBar.bringToFront(); }
        else { gmailBar.setVisibility(View.GONE); appView.setVisibility(View.VISIBLE); appView.bringToFront(); }
    }
    static final String GMAIL_READ = "(function(){try{var q=function(s){return Array.prototype.slice.call(document.querySelectorAll(s));};" +
        "var body=document.querySelector('div[aria-label=\"Message Body\"][contenteditable=\"true\"],div[g_editable=\"true\"][contenteditable=\"true\"]');" +
        "var rec=q('[data-hovercard-id],span[email],div[data-name] [email]').map(function(e){return (e.getAttribute('data-hovercard-id')||e.getAttribute('email')||'').toLowerCase();}).filter(function(x){return x.indexOf('@')>0;});" +
        "var subj=(document.querySelector('input[name=subjectbox]')||{}).value||'';" +
        "var names=q('[aria-label],div,span,a').filter(function(e){return (!body||!body.contains(e))&&e.children.length<=1&&/\\.(pdf|xlsx)$/i.test((e.textContent||'').trim());}).map(function(e){return e.textContent.trim();});" +
        "var up=q('[role=progressbar]').length;var sendBtn=q('div[role=button]').filter(function(b){return /^send/i.test(b.getAttribute('data-tooltip')||b.getAttribute('aria-label')||b.textContent||'');})[0];" +
        "return JSON.stringify({ok:true,rec:Array.from(new Set(rec)),subject:subj,bodyLen:body?body.innerText.length:0,html:body?body.innerHTML.slice(0,200000):'',sig:!!(body&&/Regards/i.test(body.innerText)),table:!!(body&&body.querySelector('table')),files:Array.from(new Set(names)),uploading:up,canSend:!!sendBtn,sent:/message sent/i.test(document.body.innerText)});}catch(e){return JSON.stringify({ok:false,err:String(e)});}})()";

    /* ---- Email test mode: Send locked, draft discarded, only [JV TEST] mails cleaned from Drafts and Trash ---- */
    boolean gmailTesting = false, gmailBarTest = false;
    static final String GM_CLICK = "function ck(b){['mousedown','mouseup','click'].forEach(function(k){b.dispatchEvent(new MouseEvent(k,{bubbles:true,cancelable:true,view:window}));});}" +
        "function lab(b){return ((b.getAttribute('data-tooltip')||b.getAttribute('aria-label')||b.textContent||'')+'').trim();}" +
        "function vis(e){return !!(e&&(e.offsetWidth||e.offsetHeight||e.getClientRects().length));}";
    static final String GM_LOCK = "(function(){if(window.__jvLock)return;window.__jvLock=1;function isSend(e){var b=e.target&&e.target.closest&&e.target.closest('div[role=button],button');if(!b)return false;var s=((b.getAttribute('data-tooltip')||b.getAttribute('aria-label')||b.textContent||'')+'').trim();return /^send\\b/i.test(s)&&!/later|schedule/i.test(s);}" +
        "['pointerdown','pointerup','mousedown','mouseup','click','touchstart','touchend'].forEach(function(k){document.addEventListener(k,function(e){if(isSend(e)){e.stopImmediatePropagation();e.preventDefault();}},true);});" +
        "document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&(e.key==='Enter'||e.keyCode===13)){e.stopImmediatePropagation();e.preventDefault();}},true);" +
        "try{var d=document.createElement('div');d.textContent='TEST: the Send button is blocked while testing';d.style.cssText='position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#C8184A;color:#fff;font:bold 13px Arial;text-align:center;padding:6px;pointer-events:none';(document.body||document.documentElement).appendChild(d);}catch(e){}})()";
    static final String GM_DISCARD = "(function(){" + GM_CLICK + "var b=Array.prototype.slice.call(document.querySelectorAll('div[role=button],button')).filter(function(x){return vis(x)&&/^Discard draft/i.test(lab(x));})[0];if(!b)return JSON.stringify({r:'nobtn'});ck(b);return JSON.stringify({r:'clicked'});})()";
    static final String GM_ROWS = "(function(SEL){try{" + GM_CLICK + "var main=document.querySelector('div[role=main]');" +
        "var rows=main?Array.prototype.slice.call(main.querySelectorAll('tr.zA')).filter(vis):[];var txt=main?main.innerText:'';" +
        "var empty=/No (messages|conversations) matched|Nothing in Trash|No drafts|No sent messages|Trash is empty/i.test(txt);" +
        "var onSearch=/#search\\//.test(location.hash);var t=0,o=0,sel=0,selOther=0;" +
        "rows.forEach(function(r){var c=r.querySelector('[role=checkbox]');var on=c&&c.getAttribute('aria-checked')==='true';if(/JV TEST/.test(r.innerText)){t++;if(SEL&&c&&!on){ck(c);}if(c)sel++;}else{o++;if(on)selOther++;}});" +
        "return JSON.stringify({rows:rows.length,test:t,other:o,sel:sel,selOther:selOther,empty:empty,ready:onSearch&&(rows.length>0||empty)});}catch(e){return JSON.stringify({err:String(e)});}})";
    static final String GM_ACT = "(function(L){" + GM_CLICK + "var main=document.querySelector('div[role=main]');var rows=main?Array.prototype.slice.call(main.querySelectorAll('tr.zA')).filter(vis):[];" +
        "var bad=rows.filter(function(r){var c=r.querySelector('[role=checkbox]');return c&&c.getAttribute('aria-checked')==='true'&&!/JV TEST/.test(r.innerText);}).length;if(bad)return JSON.stringify({r:'unsafe'});" +
        "var re=L==='drafts'?/^Discard drafts$/i:/^Delete forever$/i;var b=Array.prototype.slice.call(document.querySelectorAll('div[role=button],button')).filter(function(x){return vis(x)&&re.test(lab(x));})[0];if(!b)return JSON.stringify({r:'nobtn'});ck(b);return JSON.stringify({r:'clicked'});})";
    static final String GM_CONFIRM = "(function(){" + GM_CLICK + "var d=Array.prototype.slice.call(document.querySelectorAll('[role=alertdialog],[role=dialog]')).filter(vis)[0];if(!d)return JSON.stringify({r:'none'});var b=Array.prototype.slice.call(d.querySelectorAll('button,div[role=button]')).filter(function(x){return /^(OK|Delete forever|Discard drafts?)$/i.test(lab(x));})[0];if(!b)return JSON.stringify({r:'nobtn'});ck(b);return JSON.stringify({r:'clicked'});})()";
    void mtReport(String step, String v) { appView.evaluateJavascript("window.jvMailTest&&window.jvMailTest('" + step + "'," + (v == null || v.isEmpty() ? "null" : v) + ")", null); }
    void gmailCleanRun(String step) {
        if (gmailView == null) { mtReport(step, JSONObject.quote("{\"err\":\"Gmail is closed\"}")); return; }
        String js;
        switch (step) {
            case "discard": js = GM_DISCARD; break;
            case "pick": js = GM_ROWS + "(true)"; break;
            case "scan": js = GM_ROWS + "(false)"; break;
            case "act:drafts": js = GM_ACT + "('drafts')"; break;
            case "act:trash": js = GM_ACT + "('trash')"; break;
            case "confirm": js = GM_CONFIRM; break;
            case "go:drafts": case "go:trash": case "go:sent": {
                gmailPend = null; String box = step.substring(3);
                String q = "in:" + box + " subject:\"JV TEST\"" + ("sent".equals(box) ? " newer_than:2d" : "");
                gmailView.loadUrl(GMAIL_HOME + "#search/" + Uri.encode(q)); mtReport(step, JSONObject.quote("{\"ok\":true}")); return; }
            case "end": gmailTesting = false; gmailPend = null; gmailView.loadUrl(GMAIL_HOME); gmailFront(false); mtReport(step, JSONObject.quote("{\"ok\":true}")); return;
            default: mtReport("bad", JSONObject.quote("{\"err\":\"unknown step\"}")); return;
        }
        gmailView.evaluateJavascript(js, v -> mtReport(step, v));
    }
    android.widget.LinearLayout gmailTestBar() {
        android.widget.LinearLayout col = new android.widget.LinearLayout(this); col.setOrientation(android.widget.LinearLayout.VERTICAL); col.setPadding(dp(10), dp(10), dp(10), dp(10));
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable(); bg.setColor(0xFF1A1828); bg.setCornerRadius(dp(22)); col.setBackground(bg); col.setElevation(dp(8));
        android.widget.LinearLayout r1 = new android.widget.LinearLayout(this); r1.setOrientation(android.widget.LinearLayout.HORIZONTAL); col.addView(r1);
        String[][] bs = {{"Back to app", "back", "1"}, {"Looks right · discard", "ok", "1"}, {"Something is wrong · discard and report", "bad", "2"}};
        for (String[] b : bs) { android.widget.TextView t = new android.widget.TextView(this); t.setText(b[0]); t.setTextColor(0xFFFFFFFF); t.setTextSize(14); t.setTypeface(null, android.graphics.Typeface.BOLD); t.setGravity(android.view.Gravity.CENTER); t.setPadding(dp(10), dp(12), dp(10), dp(12));
            android.graphics.drawable.GradientDrawable tb = new android.graphics.drawable.GradientDrawable(); tb.setColor(b[1].equals("ok") ? 0xFF2BB673 : b[1].equals("bad") ? 0xFFC8184A : 0xFF3A3850); tb.setCornerRadius(dp(14)); t.setBackground(tb);
            t.setOnClickListener(v -> { gmailFront(false); if (!b[1].equals("back")) appView.evaluateJavascript("window.jvMtDecide&&window.jvMtDecide('" + b[1] + "')", null); });
            if (b[2].equals("1")) { android.widget.LinearLayout.LayoutParams lp = new android.widget.LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); lp.setMargins(dp(4), 0, dp(4), 0); r1.addView(t, lp); }
            else { android.widget.LinearLayout.LayoutParams lp = new android.widget.LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT); lp.setMargins(dp(4), dp(8), dp(4), 0); col.addView(t, lp); } }
        FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, android.view.Gravity.BOTTOM); flp.setMargins(dp(12), 0, dp(12), dp(14));
        root.addView(col, flp); return col;
    }
    void gmailReport(String raw) { appView.evaluateJavascript("window.jvMailState&&window.jvMailState(" + raw + ")", null); }



    void show(String which) {
        if ("app".equals(which)) appView.bringToFront();
        else { WebView w = "mgr".equals(which) ? mgrView : siteView; w.bringToFront(); cover.bringToFront(); shield.bringToFront(); if (loadBar != null) loadBar.bringToFront(); }
        if (gmailView != null) { gmailIsFront = false; if (gmailBar != null) gmailBar.setVisibility(View.GONE); }
        siteView.setVisibility("emp".equals(which) ? View.VISIBLE : View.GONE);
        mgrView.setVisibility("mgr".equals(which) ? View.VISIBLE : View.GONE);
        appView.setVisibility("app".equals(which) ? View.VISIBLE : View.GONE);
        if ("emp".equals(which) && kittyWant) { kittyView.setVisibility(View.VISIBLE); kittyView.bringToFront(); }
        else if (kittyView.getVisibility() != View.INVISIBLE) kittyView.setVisibility(View.INVISIBLE);
    }

    void backToApp() {
        h.post(uncoverR);
        show("app");
        appView.evaluateJavascript("window.jvOnReturnFromSite&&window.jvOnReturnFromSite()", null);
    }

    void openExternal(String u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(u))); } catch (Exception ignored) { }
    }

    static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        in.close();
        return bo.toString("UTF-8");
    }
    static String readFile(File f) {
        try { return f.exists() ? readAll(new FileInputStream(f)) : ""; } catch (Exception e) { return ""; }
    }
    static void writeFile(File f, String s) {
        try {
            File tmp = new File(f.getPath() + ".tmp");
            FileOutputStream o = new FileOutputStream(tmp);
            o.write(s.getBytes(StandardCharsets.UTF_8));
            o.close();
            tmp.renameTo(f);
        } catch (Exception ignored) { }
    }

    void toast(String m) { runOnUiThread(() -> Toast.makeText(this, m, Toast.LENGTH_LONG).show()); }

    void authenticate(Runnable ok, Runnable fail) {
        int auth = BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
        if (BiometricManager.from(this).canAuthenticate(auth) != BiometricManager.BIOMETRIC_SUCCESS) { ok.run(); return; }
        BiometricPrompt p = new BiometricPrompt(this, ContextCompat.getMainExecutor(this), new BiometricPrompt.AuthenticationCallback() {
            @Override public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult r) { ok.run(); }
            @Override public void onAuthenticationError(int code, @NonNull CharSequence s) { fail.run(); }
        });
        p.authenticate(new BiometricPrompt.PromptInfo.Builder()
                .setTitle("JV StoreOps")
                .setSubtitle("Confirm it's you")
                .setAllowedAuthenticators(auth)
                .build());
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (i != null && i.getBooleanExtra("showSite", false)) show("emp");
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == 42 && fileCb != null) {
            Uri[] r = null;
            if (res == RESULT_OK && data != null && data.getData() != null) r = new Uri[]{data.getData()};
            else if (res == RESULT_OK && camUri != null) r = new Uri[]{camUri};
            camUri = null;
            fileCb.onReceiveValue(r);
            fileCb = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (siteView.getVisibility() == View.VISIBLE && (prefs.getBoolean("spy_on", false) || kittyView.getVisibility() == View.VISIBLE)) {
            authenticate(() -> { prefs.edit().putBoolean("spy_on", false).putBoolean("fun_emp", false).apply(); kittyHide(); siteView.evaluateJavascript("window.JVFill&&window.JVFill.authOk('door')", null); backToApp(); }, () -> { });
            return;
        }
        if (gmailView != null && gmailIsFront) { if (gmailView.canGoBack() && !String.valueOf(gmailView.getUrl()).contains("view=cm")) gmailView.goBack(); else gmailFront(false); return; }
        if (siteView.getVisibility() == View.VISIBLE || mgrView.getVisibility() == View.VISIBLE) { backToApp(); return; }
        appView.evaluateJavascript("(window.jvBack&&window.jvBack())?'1':'0'", v -> {
            if (!"\"1\"".equals(v)) finish();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        pausedAt = System.currentTimeMillis();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pausedAt > 0 && System.currentTimeMillis() - pausedAt > 120000) {
            appView.evaluateJavascript("window.jvRelock&&window.jvRelock()", null);
        }
        if (!prefs.getBoolean("lock", false)) { unlocked = true; root.setVisibility(View.VISIBLE); return; }
        if (unlocked && System.currentTimeMillis() - pausedAt < 60000) return;
        unlocked = false;
        int auth = BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
        if (BiometricManager.from(this).canAuthenticate(auth) != BiometricManager.BIOMETRIC_SUCCESS) { unlocked = true; return; }
        root.setVisibility(View.INVISIBLE);
        authenticate(() -> { unlocked = true; root.setVisibility(View.VISIBLE); }, () -> { if (!unlocked) finish(); });
    }

    final BroadcastReceiver dlReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            long id = i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
            if (id != updateDownloadId) return;
            File f = new File(getExternalFilesDir(null), "updates/jv-stock-issue.apk");
            if (!f.exists()) { toast("Update download failed."); return; }
            Uri u = FileProvider.getUriForFile(MainActivity.this, "com.jv.stockissue.files", f);
            Intent inst = new Intent(Intent.ACTION_VIEW);
            inst.setDataAndType(u, "application/vnd.android.package-archive");
            inst.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            try { startActivity(inst); } catch (Exception e) { toast("Could not open the installer."); }
        }
    };

    public class Bridge {
        final String who;
        Bridge(String w) { who = w; }

        @JavascriptInterface public String who() { return who; }
        @JavascriptInterface public boolean paperSave(String id, String b64) {
            if (!"app".equals(who) || id == null || !id.matches("[A-Za-z0-9_\\-]+")) return false;
            try { File d = new File(getFilesDir(), "paper"); d.mkdirs(); FileOutputStream o = new FileOutputStream(new File(d, id + ".jpg")); o.write(Base64.decode(b64, Base64.DEFAULT)); o.close(); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public String paperGet(String id) {
            if (!"app".equals(who) || id == null || !id.matches("[A-Za-z0-9_\\-]+")) return "";
            try { File f = new File(new File(getFilesDir(), "paper"), id + ".jpg"); if (!f.exists()) return ""; FileInputStream in = new FileInputStream(f); ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); in.close(); return Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void paperDel(String id) { if ("app".equals(who) && id != null && id.matches("[A-Za-z0-9_\\-]+")) new File(new File(getFilesDir(), "paper"), id + ".jpg").delete(); }
        @JavascriptInterface public void openLastFile() { if (lastUri == null) return; runOnUiThread(() -> { Intent i = new Intent(Intent.ACTION_VIEW); i.setDataAndType(lastUri, lastMime); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); try { startActivity(i); } catch (Exception e) { MainActivity.this.toast("No app found to open this file."); } }); }
        @JavascriptInterface public void shareLastFile() { if (lastUri == null) return; runOnUiThread(() -> { Intent i = new Intent(Intent.ACTION_SEND); i.setType(lastMime); i.putExtra(Intent.EXTRA_STREAM, lastUri); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION); startActivity(Intent.createChooser(i, "Share file")); }); }
        @JavascriptInterface public void openMgrAuto(String cfg) {
            prefs.edit().putString("autoStockCfg", cfg).putBoolean("autoStockOn", true).putLong("autoStockAt", System.currentTimeMillis()).apply();
            prefs.edit().putBoolean("cover_mgr", true).apply();
            runOnUiThread(() -> { show("mgr"); setFull(true); showShield("Opening Manager CUIMS for live stock"); painted.put("mgr", false); h.removeCallbacks(uncoverR); h.postDelayed(uncoverR, 15000); loadFresh(mgrView, "mgr", url("mgr")); });
        }
        @JavascriptInterface public String autoCfg() {
            if (!"mgr".equals(who) || !prefs.getBoolean("autoStockOn", false)) return "";
            if (System.currentTimeMillis() - prefs.getLong("autoStockAt", 0) > 15 * 60000L) { prefs.edit().putBoolean("autoStockOn", false).apply(); return ""; }
            return prefs.getString("autoStockCfg", "");
        }
        @JavascriptInterface public void autoStop() { prefs.edit().putBoolean("autoStockOn", false).putBoolean("cover_mgr", false).apply(); runOnUiThread(() -> { setFull(false); coverMode = false; h.post(uncoverR); }); }
        @JavascriptInterface public void fetchStockUrl(String u) { if ("mgr".equals(who) && prefs.getBoolean("autoStockOn", false)) runOnUiThread(() -> fetchStock(u, "stock.xlsx")); }
        @JavascriptInterface public void kitty(String json) { if (!"emp".equals(who)) return; runOnUiThread(() -> { if (json == null || json.isEmpty()) kittyHide(); else kittyShow(json); }); }
        @JavascriptInterface public void appReady() { if ("app".equals(who)) runOnUiThread(MainActivity.this::hideSplash); }
        @JavascriptInterface public void setPeek(String until) {
            long u = 0; try { u = Long.parseLong(until == null ? "0" : until.trim()); } catch (Exception ignored) { }
            peekUntil = u;
            if (u > System.currentTimeMillis()) runOnUiThread(() -> { kittyHide(); h.removeCallbacks(uncoverR); h.post(uncoverR); });
        }
        @JavascriptInterface public void setFun(boolean on) { prefs.edit().putBoolean("fun_" + who, on).apply(); }
        @JavascriptInterface public void setCover(boolean on) { prefs.edit().putBoolean("cover_" + who, on).apply(); coverMode = on; if (!on) runOnUiThread(uncoverR); }
        @JavascriptInterface public void uncover() { painted.put(who, true); h.removeCallbacks(uncoverR); h.postDelayed(uncoverR, 60); }
        @JavascriptInterface public void markLogin() { if (!"app".equals(who)) prefs.edit().putLong("login_" + who, System.currentTimeMillis()).apply(); }
        @JavascriptInterface public void progress(String title, String text, int done, int total, boolean ongoing) { runOnUiThread(() -> postProgress(title, text, done, total, ongoing)); }
        @JavascriptInterface public void progress2(String json, boolean ongoing) { runOnUiThread(() -> postData(json, ongoing)); }
        @JavascriptInterface public void progressClear() { runOnUiThread(() -> { try { if (svcOn) { stopService(new Intent(MainActivity.this, JobService.class)); svcOn = false; } NotificationManagerCompat.from(MainActivity.this).cancel(77); } catch (Exception ignored) { } }); }
        @JavascriptInterface public void setFullscreen(boolean on) { runOnUiThread(() -> setFull(on)); }
        @JavascriptInterface public void keepAwake(boolean on) { runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
        @JavascriptInterface public String getCred2() {
            if ("app".equals(who)) return "";
            try { String k = who + "2"; String u = prefs.getString("cu_" + k, ""); String p = prefs.getString("cp_" + k, "");
                if (u.isEmpty() || p.isEmpty()) { u = prefs.getString("cu_" + who, ""); p = prefs.getString("cp_" + who, ""); }
                JSONObject o = new JSONObject(); o.put("u", u); o.put("p", p); o.put("auto", true); return o.toString(); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public String gpGet() { return prefs.getString("gp_job", ""); }
        @JavascriptInterface public void gpSet(String j) { prefs.edit().putString("gp_job", j == null ? "" : j).apply(); }
        @JavascriptInterface public void gpStart(String j) {
            if (!"app".equals(who)) return;
            String w = "emp", u = ""; boolean bg = false;
            try { JSONObject o = new JSONObject(j); w = "mgr".equals(o.optString("who")) ? "mgr" : "emp"; u = o.optString("url", ""); bg = o.optBoolean("bg", false); } catch (Exception ignored) { }
            prefs.edit().putString("gp_job", j).apply();
            final String fw = w, fu = u; final boolean fbg = bg;
            runOnUiThread(() -> { WebView v = "mgr".equals(fw) ? mgrView : siteView;
                if (fbg) { v.setVisibility(View.VISIBLE); appView.setVisibility(View.VISIBLE); appView.bringToFront(); } else show(fw);
                if (fu.startsWith("https://")) v.loadUrl(fu); });
        }
        @JavascriptInterface public void gpShow(String w) { if ("app".equals(who)) runOnUiThread(() -> show("mgr".equals(w) ? "mgr" : "emp")); }
        @JavascriptInterface public void backApp() { runOnUiThread(MainActivity.this::backToApp); }
        @JavascriptInterface public boolean mailFiles(String json) {
            if (!"app".equals(who)) return false;
            try { File d = new File(getCacheDir(), "mail"); if (d.exists()) { File[] old = d.listFiles(); if (old != null) for (File f : old) f.delete(); } d.mkdirs();
                gmailFiles = json == null ? "[]" : json;
                org.json.JSONArray a = new org.json.JSONArray(json == null ? "[]" : json);
                for (int i = 0; i < a.length(); i++) { JSONObject o = a.getJSONObject(i); String nm = o.optString("name", "file").replaceAll("[^A-Za-z0-9._\\- ]", "_");
                    byte[] b = android.util.Base64.decode(o.optString("b64", ""), android.util.Base64.DEFAULT);
                    try (java.io.FileOutputStream fo = new java.io.FileOutputStream(new File(d, nm))) { fo.write(b); } }
                return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void gmailCompose(String json) { if ("app".equals(who)) runOnUiThread(() -> openGmail(json)); }
        @JavascriptInterface public void gmailSignOut() { if (!"app".equals(who)) return; runOnUiThread(() -> {
            try { if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) { androidx.webkit.Profile pr = ProfileStore.getInstance().getOrCreateProfile("orgmail"); pr.getCookieManager().removeAllCookies(null); pr.getCookieManager().flush(); try { pr.getWebStorage().deleteAllData(); } catch (Throwable ignored) { } } } catch (Throwable ignored) { }
            if (gmailView != null) { try { gmailView.clearCache(true); gmailView.clearHistory(); gmailView.loadUrl("about:blank"); root.removeView(gmailView); gmailView.destroy(); } catch (Throwable ignored) { } gmailView = null; }
            if (gmailBar != null) gmailBar.setVisibility(View.GONE); gmailIsFront = false; File d = new File(getCacheDir(), "mail"); File[] fs = d.listFiles(); if (fs != null) for (File f : fs) f.delete(); show("app"); }); }
        @JavascriptInterface public void gmailShow(boolean front) { if ("app".equals(who)) runOnUiThread(() -> gmailFront(front)); }
        @JavascriptInterface public void gmailCheck() { if ("app".equals(who)) runOnUiThread(() -> { if (gmailView == null) { gmailReport(JSONObject.quote("{\"ok\":false,\"err\":\"closed\"}")); return; } gmailView.evaluateJavascript(GMAIL_READ, v -> gmailReport(v)); }); }
        @JavascriptInterface public void gmailSend() { if ("app".equals(who)) runOnUiThread(() -> { if (gmailView == null || gmailTesting) { if (gmailTesting) toast("Test mode: Send is blocked."); return; } gmailView.evaluateJavascript("(function(){var b=Array.prototype.slice.call(document.querySelectorAll('div[role=button]')).filter(function(x){return /^send/i.test(x.getAttribute('data-tooltip')||x.getAttribute('aria-label')||x.textContent||'');})[0];if(!b)return 'nobtn';['mousedown','mouseup','click'].forEach(function(t){b.dispatchEvent(new MouseEvent(t,{bubbles:true,cancelable:true,view:window}));});return 'clicked';})()", v -> h.postDelayed(() -> gmailView.evaluateJavascript(GMAIL_READ, r -> gmailReport(r)), 3500)); }); }
        @JavascriptInterface public void gmailClean(String step) { if ("app".equals(who) && step != null) runOnUiThread(() -> gmailCleanRun(step)); }
        @JavascriptInterface public void copyText(String t) { if (!"app".equals(who)) return; runOnUiThread(() -> { try { android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE); cm.setPrimaryClip(android.content.ClipData.newPlainText("JV report", t)); } catch (Exception ignored) { } }); }
        @JavascriptInterface public void gmailOpen() { if ("app".equals(who)) runOnUiThread(() -> openGmail(null)); }
        @JavascriptInterface public String getCred() {
            if ("app".equals(who)) return "";
            try { JSONObject o = new JSONObject(); o.put("u", prefs.getString("cu_" + who, "")); o.put("p", prefs.getString("cp_" + who, "")); o.put("auto", prefs.getBoolean("ca_" + who, true)); return o.toString(); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void setCred(String forWho, String u, String p, boolean auto) {
            if (!"app".equals(who)) return;
            if (!"emp".equals(forWho) && !"mgr".equals(forWho) && !"emp2".equals(forWho) && !"mgr2".equals(forWho)) return;
            String pw = "__keep__".equals(p) ? prefs.getString("cp_" + forWho, "") : (p == null ? "" : p);
            prefs.edit().putString("cu_" + forWho, u == null ? "" : u).putString("cp_" + forWho, pw).putBoolean("ca_" + forWho, auto).apply();
        }
        @JavascriptInterface public String credInfo() {
            if (!"app".equals(who)) return "{}";
            try { JSONObject o = new JSONObject();
                for (String w : new String[]{"emp", "mgr", "emp2", "mgr2"}) { JSONObject x = new JSONObject(); x.put("u", prefs.getString("cu_" + w, "")); x.put("has", prefs.getString("cp_" + w, "").length() > 0); x.put("auto", prefs.getBoolean("ca_" + w, true)); o.put(w, x); }
                return o.toString(); } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public String targetUrl() { return url(who); }
        @JavascriptInterface public String storeGet() { return readFile(dataFile); }
        @JavascriptInterface public void storeSet(String s) { writeFile(dataFile, s); }
        @JavascriptInterface public String jobGet() { return "mgr".equals(who) ? "" : readFile(jobFile); }
        @JavascriptInterface public void jobSet(String s) { if (!"mgr".equals(who)) writeFile(jobFile, s == null ? "" : s); }

        @JavascriptInterface public void startJob(String j) {
            writeFile(jobFile, j);
            boolean fj = false; try { fj = new JSONObject(j).optBoolean("fun", false); } catch (Exception ignored) { }
            final boolean funJob = fj || prefs.getBoolean("spy_on", false);
            prefs.edit().putBoolean("fun_emp", funJob).apply();
            runOnUiThread(() -> { if (funJob) { kittyState = ""; kittyShow(KITTY_START); } show("emp"); if (prefs.getBoolean("cover_emp", false)) { showShield("Opening Issue CUIMS"); painted.put("emp", false); h.removeCallbacks(uncoverR); h.postDelayed(uncoverR, 15000); } loadFresh(siteView, "emp", url("emp")); });
        }
        @JavascriptInterface public void openSite() {
            runOnUiThread(() -> {
                show("emp");
                String u = siteView.getUrl();
                long at = prefs.getLong("login_emp", 0);
                if (u == null || !u.contains("cuchd.in") || (at > 0 && System.currentTimeMillis() - at > 3600000L)) loadFresh(siteView, "emp", url("emp"));
            });
        }
        @JavascriptInterface public void openMgr() {
            runOnUiThread(() -> {
                show("mgr");
                String u = mgrView.getUrl();
                long at = prefs.getLong("login_mgr", 0);
                if (u == null || !u.contains("cuchd.in") || (at > 0 && System.currentTimeMillis() - at > 3600000L)) loadFresh(mgrView, "mgr", url("mgr"));
            });
        }
        @JavascriptInterface public void setUrls(String emp, String mgr) {
            SharedPreferences.Editor e = prefs.edit();
            if (emp != null && emp.startsWith("https://")) e.putString("url_emp", emp);
            if (mgr != null && mgr.startsWith("https://")) e.putString("url_mgr", mgr);
            e.apply();
        }
        @JavascriptInterface public void resetZoom() {
            prefs.edit().remove("scale_emp").remove("scale_mgr").apply();
            runOnUiThread(() -> { siteView.setInitialScale(0); mgrView.setInitialScale(0); });
        }
        @JavascriptInterface public void siteGo(String u) { runOnUiThread(() -> ("mgr".equals(who) ? mgrView : siteView).loadUrl(u)); }
        @JavascriptInterface public void showApp() { if ("emp".equals(who) && (prefs.getBoolean("spy_on", false) || kittyWant)) return; runOnUiThread(MainActivity.this::backToApp); }
        @JavascriptInterface public void setSpy(boolean on) { prefs.edit().putBoolean("spy_on", on).putBoolean("fun_emp", on).apply(); if (on) runOnUiThread(() -> { if (svcOn) { stopService(new Intent(MainActivity.this, JobService.class)); svcOn = false; } NotificationManagerCompat.from(MainActivity.this).cancel(JobService.ID); }); }
        @JavascriptInterface public void spyAuth(String kind) {
            final String k = kind == null ? "peek" : kind.replaceAll("[^a-z]", "");
            final WebView wv = "mgr".equals(who) ? mgrView : siteView;
            runOnUiThread(() -> MainActivity.this.authenticate(() -> {
                if ("door".equals(k) || "off".equals(k)) { prefs.edit().putBoolean("spy_on", false).putBoolean("fun_emp", false).apply(); kittyHide(); }
                wv.evaluateJavascript("window.JVFill&&window.JVFill.authOk('" + k + "')", null);
                if ("door".equals(k)) backToApp();
            }, () -> { }));
        }
        @JavascriptInterface public void siteEvent(String json) {
            runOnUiThread(() -> appView.evaluateJavascript("window.onSiteEvent&&window.onSiteEvent(" + JSONObject.quote(json) + ")", null));
        }
        @JavascriptInterface public String lastAlert() { return lastAlert; }
        @JavascriptInterface public void clearAlert() { lastAlert = ""; }

        @JavascriptInterface public void authenticate() {
            runOnUiThread(() -> MainActivity.this.authenticate(
                    () -> appView.evaluateJavascript("window.jvAuth&&window.jvAuth(true)", null),
                    () -> appView.evaluateJavascript("window.jvAuth&&window.jvAuth(false)", null)));
        }

        @JavascriptInterface public String saveFile(String b64, String name, String mime) {
            try {
                byte[] data = Base64.decode(b64, Base64.DEFAULT);
                Uri out;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    cv.put(MediaStore.Downloads.MIME_TYPE, mime);
                    cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/JV Stock Issue");
                    out = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    OutputStream os = getContentResolver().openOutputStream(out);
                    os.write(data);
                    os.close();
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    dir.mkdirs();
                    File f = new File(dir, name);
                    FileOutputStream os = new FileOutputStream(f);
                    os.write(data);
                    os.close();
                    out = FileProvider.getUriForFile(MainActivity.this, "com.jv.stockissue.files", f);
                }
                lastUri = out; lastMime = mime;
                runOnUiThread(() -> appView.evaluateJavascript("window.jvSaved?window.jvSaved(" + JSONObject.quote(name) + "," + JSONObject.quote(mime) + "):0", null));
                return "ok";
            } catch (Exception e) {
                return "error: " + e.getMessage();
            }
        }

        @JavascriptInterface public String info() {
            try {
                JSONObject o = new JSONObject();
                o.put("native", 2);
                o.put("version", getPackageManager().getPackageInfo(getPackageName(), 0).versionName);
                o.put("code", getPackageManager().getPackageInfo(getPackageName(), 0).versionCode);
                o.put("pages", BuildConfig.PAGES_URL);
                o.put("repo", BuildConfig.REPO);
                o.put("mode", mode());
                o.put("bundled", usingBundled);
                o.put("lock", prefs.getBoolean("lock", false));
                o.put("urlEmp", url("emp"));
                o.put("urlMgr", url("mgr"));
                o.put("mgrSeparate", mgrSeparate);
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public void setMode(String m) {
            prefs.edit().putString("mode", m).apply();
            if ("online".equals(m)) fetchFillScript();
            runOnUiThread(MainActivity.this::loadApp);
        }
        @JavascriptInterface public void reloadApp() { fetchFillScript(); runOnUiThread(MainActivity.this::loadApp); }
        @JavascriptInterface public void setLock(boolean on) { prefs.edit().putBoolean("lock", on).apply(); unlocked = true; }
        @JavascriptInterface public void openUrl(String u) { openExternal(u); }
        @JavascriptInterface public void toast(String m) { MainActivity.this.toast(m); }

        @JavascriptInterface public void installUpdate(String u) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                    MainActivity.this.toast("Allow 'Install unknown apps' for JV StoreOps, then tap Update again.");
                    startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                    return;
                }
                File dir = new File(getExternalFilesDir(null), "updates");
                dir.mkdirs();
                File f = new File(dir, "jv-stock-issue.apk");
                if (f.exists()) f.delete();
                DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(u));
                r.setTitle("JV StoreOps update");
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE);
                r.setDestinationUri(Uri.fromFile(f));
                if (!dlRegistered) {
                    ContextCompat.registerReceiver(MainActivity.this, dlReceiver,
                            new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED);
                    dlRegistered = true;
                }
                updateDownloadId = dm.enqueue(r);
                MainActivity.this.toast("Downloading update…");
            });
        }
    }

    // the phone's web engine was closed (usually out of memory): restart the screen instead of staying white
    static boolean jvRestarting = false;
    void jvRenderGone() {
        if (jvRestarting) return; jvRestarting = true;
        try { getSharedPreferences("jv", MODE_PRIVATE).edit().putLong("renderGone", System.currentTimeMillis()).apply(); } catch (Exception e) {}
        runOnUiThread(() -> { try { Intent i = getIntent(); finish(); overridePendingTransition(0, 0); startActivity(i); overridePendingTransition(0, 0); } catch (Exception e) { } finally { jvRestarting = false; } });
    }
}
