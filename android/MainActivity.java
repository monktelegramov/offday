package io.github.monktelegramov.offday;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.print.PrintManager;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.util.*;
import java.util.concurrent.Executors;

/** A single bundled origin. No network permissions, remote pages or JS object injection. */
public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String ENTRY = ORIGIN + "/index.html";
    private static final int OPEN = 31, SAVE = 32;
    private static final int LIMIT = 49 * 1024 * 1024;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private byte[] outgoing;
    private int written;
    private boolean saving;
    private final Set<String> resources = new HashSet<>();
    private final java.util.concurrent.ExecutorService io = Executors.newSingleThreadExecutor();

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false);
        getWindow().setStatusBarColor(Color.rgb(28,66,156));
        try (BufferedReader r = new BufferedReader(new InputStreamReader(getAssets().open("inventory")))) {
            String path;
            while ((path = r.readLine()) != null) resources.add(path);
        } catch (IOException e) {
            toast("Повреждена установка. Установите APK заново."); finish(); return;
        }
        web = new WebView(this);
        android.widget.FrameLayout layout = new android.widget.FrameLayout(this);
        layout.addView(web);
        if (Build.VERSION.SDK_INT >= 35) {
            layout.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets edges = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(edges.left,edges.top,edges.right,edges.bottom);
                return insets;
            });
            getWindow().getInsetsController().setSystemBarsAppearance(
                WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS,
                WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
        }
        setContentView(layout);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true); // Only system-selected content URIs for file inputs
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setBlockNetworkLoads(true);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setGeolocationEnabled(false);
        settings.setSupportMultipleWindows(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest request) {
                return !ENTRY.equals(request.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest req) {
                Uri u = req.getUrl();
                String path = u.getPath();
                if (path != null && path.startsWith("/") && u.toString().startsWith(ORIGIN + "/")
                        && "GET".equals(req.getMethod()) && resources.contains(path.substring(1))) {
                    try {
                        InputStream stream = getAssets().open("web" + path);
                        return new WebResourceResponse(mime(path), null, stream);
                    } catch (IOException ignored) { }
                }
                return new WebResourceResponse("text/plain","utf-8",404,"Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> result,
                                                        FileChooserParams params) {
                if (!ENTRY.equals(w.getUrl())) return false;
                if (picker != null) picker.onReceiveValue(null);
                picker = result;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("*/*").putExtra(Intent.EXTRA_LOCAL_ONLY,true);
                try { startActivityForResult(i,OPEN); }
                catch (ActivityNotFoundException ex) {
                    picker = null; result.onReceiveValue(null); toast("Нет системного выбора файлов.");
                }
                return true;
            }
            @Override public boolean onJsPrompt(WebView w, String url, String msg, String value, JsPromptResult result) {
                if (!ENTRY.equals(url) || !ENTRY.equals(w.getUrl()) || !msg.startsWith("offday:")) {
                    result.cancel(); return true;
                }
                try { result.confirm(handle(msg,value)); }
                catch (Exception ex) {
                    if (!saving) outgoing=null;
                    result.cancel(); toast("Операция недоступна на этом устройстве.");
                }
                return true;
            }
        });
        web.loadUrl(ENTRY);
    }

    private static String mime(String path) {
        String ext=path.substring(path.lastIndexOf('.')+1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "mjs": case "js": return "application/javascript";
            case "wasm": return "application/wasm";
            case "woff2": return "font/woff2";
            case "webmanifest": return "application/manifest+json";
            case "svg": return "image/svg+xml";
            case "html": return "text/html";
            case "css": return "text/css";
            case "png": return "image/png";
            default: return "application/octet-stream";
        }
    }

    // Only the embedded top-level document may request these operations. No paths are accepted.
    private String handle(String msg, String value) throws Exception {
        if ("offday:audit".equals(msg)) {
            int missing=0;
            for (String file : resources) {
                try (InputStream source = getAssets().open("web/"+file)) {
                    if (source.read() == -1) missing++;
                } catch (IOException ex) { missing++; }
            }
            return resources.size()+","+missing;
        }
        if ("offday:print".equals(msg)) {
            web.post(() -> {
                PrintManager pm = (PrintManager)getSystemService(PRINT_SERVICE);
                if (pm != null) pm.print("План дня",web.createPrintDocumentAdapter("План дня"),null);
                else toast("Печать недоступна.");
            });
            return "ok";
        }
        if (saving) throw new IOException();
        if ("offday:begin".equals(msg)) {
            int size = Integer.parseInt(value);
            if (size < 1 || size > LIMIT) throw new IOException();
            outgoing = new byte[size]; written=0;
        } else if ("offday:part".equals(msg) && outgoing != null && value.length() <= 65536) {
            byte[] part=Base64.decode(value,Base64.NO_WRAP);
            System.arraycopy(part,0,outgoing,written,part.length);
            written+=part.length;
        } else if ("offday:save".equals(msg) && outgoing != null && written == outgoing.length) {
            String name = new File(value).getName();
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(name.endsWith(".pdf")?"application/pdf":"application/octet-stream")
                .putExtra(Intent.EXTRA_LOCAL_ONLY,true).putExtra(Intent.EXTRA_TITLE,name);
            startActivityForResult(i,SAVE); saving=true;
        } else { throw new IOException(); }
        return "ok";
    }

    @Override protected void onActivityResult(int request, int code, Intent data) {
        super.onActivityResult(request,code,data);
        Uri uri = code==RESULT_OK && data!=null ? data.getData() : null;
        final Uri target=uri!=null && "content".equals(uri.getScheme()) ? uri : null;
        if (request==OPEN && picker!=null) {
            picker.onReceiveValue(target==null?null:new Uri[]{target});
            picker=null;
        } else if (request==SAVE) {
            byte[] bytes=outgoing; outgoing=null; saving=false;
            if (target!=null && bytes!=null) io.execute(()->{
                try (OutputStream s = getContentResolver().openOutputStream(target,"wt")) {
                    if (s==null) throw new IOException();
                    s.write(bytes); s.flush();
                } catch (IOException|RuntimeException ex) {
                    toast("Не удалось сохранить файл. Проверьте свободное место."); return;
                } finally { Arrays.fill(bytes,(byte)0); }
                toast("Файл сохранён");
            });
        }
    }
    private void toast(String text) {
        runOnUiThread(()->Toast.makeText(getApplicationContext(),text,Toast.LENGTH_LONG).show());
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("(function(){const b=document.querySelector('dialog .modalhead button');if(b){b.click();return true}return false})()",
            handled->{if (!"true".equals(handled)) finish();});
    }
    @Override protected void onDestroy() {
        if (picker!=null) picker.onReceiveValue(null);
        if (web!=null) web.destroy();
        io.shutdown();
        super.onDestroy();
    }
}

