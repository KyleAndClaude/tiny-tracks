package com.tinytracks;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;

/** The game plus Amazon's purchase system, for the Amazon Appstore build only. assets/shop.js talks to this as `TinyStore`. */
public class AmazonActivity extends MainActivity {
    private Store store;

    @Override
    protected void prepare(final WebView web) {
        store = new Store(getApplicationContext(), new Store.Page() {
            @Override public void tell(String what, String value) {
                if (!isDestroyed()) web.evaluateJavascript("window.onShop && onShop(" + quote(what) + "," + quote(value) + ")", null);
            }
        });
        web.addJavascriptInterface(new Object() { // the page is always our own: MainActivity never opens anything else
            @JavascriptInterface public boolean owned() { return store.owned(); }
            @JavascriptInterface public void load() { runOnUiThread(new Runnable() { @Override public void run() { store.load(); } }); }
            @JavascriptInterface public void buy() { runOnUiThread(new Runnable() { @Override public void run() { store.buy(); } }); }
        }, "TinyStore");
    }

    private static String quote(String s) { return org.json.JSONObject.quote(s); }

    @Override
    protected void onResume() {
        super.onResume();
        store.refresh(); // a parent may have just approved the purchase
    }
}
