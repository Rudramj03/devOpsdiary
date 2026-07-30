package com.devopsdiary.app;

import android.app.Activity;
import android.content.res.Configuration;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private static final String URL = "https://devops.13-61-25-153.sslip.io/";

    /* The site's two --paper tones. Kept in sync with res/values/styles.xml and
       res/values-night/styles.xml, which colour the system bars to match. */
    private static final int PAPER_LIGHT = 0xFFE7EAEE;
    private static final int PAPER_DARK = 0xFF0E1218;

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        // The arcade and the theme toggle both persist progress in localStorage.
        s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        /* Shown for the instant before the first paint. Matching the theme the
           page is about to choose avoids a white flash on a dark launch. */
        web.setBackgroundColor(isNightMode() ? PAPER_DARK : PAPER_LIGHT);
        setContentView(web);
        if (state != null) web.restoreState(state);
        else web.loadUrl(URL);
    }

    private boolean isNightMode() {
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent e) {
        // Chapter-to-chapter navigation is ordinary links, so Back should walk
        // the WebView history before it leaves the app.
        if (code == KeyEvent.KEYCODE_BACK && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(code, e);
    }
}
