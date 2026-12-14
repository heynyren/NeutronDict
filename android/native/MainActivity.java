package com.neutrondict.app;

import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

  @Override
  protected void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    getWindow().setSoftInputMode(android.view.WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
    watchShiroKeyboard();
    handleIntent(getIntent());
  }

  // Report only the part of the IME that actually covers the Capacitor WebView.
  // adjustResize has already removed this area on many devices.
  private void watchShiroKeyboard() {
    if (getBridge() == null || getBridge().getWebView() == null) return;
    final android.webkit.WebView web = getBridge().getWebView();
    final android.view.View root = getWindow().getDecorView();
    web.getViewTreeObserver().addOnGlobalLayoutListener(new android.view.ViewTreeObserver.OnGlobalLayoutListener() {
      private int last = 0;
      private final int[] location = new int[2];
      @Override public void onGlobalLayout() {
        if (!web.isAttachedToWindow()) return;
        androidx.core.view.WindowInsetsCompat insets = androidx.core.view.ViewCompat.getRootWindowInsets(web);
        if (insets == null) return;
        int ime = insets.getInsets(androidx.core.view.WindowInsetsCompat.Type.ime()).bottom;
        web.getLocationInWindow(location);
        int covered = ime == 0 ? 0 : Math.max(0, location[1] + web.getHeight() - (root.getHeight() - ime));
        if (covered == last) return;
        last = covered;
        web.evaluateJavascript("window.dispatchEvent(new CustomEvent('rakulang-ime',{detail:" + covered + "}))", null);
      }
    });
  }

  @Override
  protected void onNewIntent(Intent intent) {
    super.onNewIntent(intent);
    handleIntent(intent);
  }

  /** Phân loại intent: menu bôi đen (PROCESS_TEXT) hoặc Chia sẻ (SEND). */
  private void handleIntent(Intent intent) {
    if (intent == null) return;
    String action = intent.getAction();
    if (Intent.ACTION_VIEW.equals(action) && "rakulang://jlpt/n2".equals(intent.getDataString())) {
      save("n2Launch", Long.toString(System.currentTimeMillis()), "rakulang-n2");
      intent.setData(null);
    } else if (Intent.ACTION_PROCESS_TEXT.equals(action)) {
      handleProcessText(intent);
    } else if (Intent.ACTION_SEND.equals(action)) {
      String type = intent.getType();
      if (type != null && type.startsWith("text/")) handleSend(intent);
    }
  }

  /** Nhận chữ từ menu bôi đen của Android (ACTION_PROCESS_TEXT). */
  private void handleProcessText(Intent intent) {
    CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT);
    if (text == null || text.toString().trim().isEmpty()) return;
    String json;
    try {
      json = new org.json.JSONObject()
        .put("word", text.toString().trim())
        .put("ts", System.currentTimeMillis())
        .toString();
    } catch (org.json.JSONException e) { return; }
    save("processText", json, "neutrondict-process-text");
  }

  /** Nhận nội dung Chia sẻ (ACTION_SEND) — thường kèm cả đường link của trang. */
  private void handleSend(Intent intent) {
    CharSequence textCs = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
    String text = textCs == null ? "" : textCs.toString().trim();
    String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
    if (subject == null) subject = "";
    subject = subject.trim();
    if (text.isEmpty() && subject.isEmpty()) return;
    String json;
    try {
      json = new org.json.JSONObject()
        .put("text", text)
        .put("subject", subject)
        .put("ts", System.currentTimeMillis())
        .toString();
    } catch (org.json.JSONException e) { return; }
    save("shareData", json, "neutrondict-share");
  }

  /** Ghi vào đúng kho mà plugin Capacitor Preferences dùng, rồi báo cho phần web. */
  private void save(String key, String json, String eventName) {
    SharedPreferences prefs = getSharedPreferences("CapacitorStorage", MODE_PRIVATE);
    prefs.edit().putString(key, json).apply();
    if (getBridge() != null && getBridge().getWebView() != null) {
      getBridge().getWebView().post(() ->
        getBridge().getWebView().evaluateJavascript(
          "window.dispatchEvent(new Event('" + eventName + "'))", null)
      );
    }
  }
}
