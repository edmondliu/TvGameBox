package com.tvgamebox.app

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader

/**
 * TvGameBox Android TV 宿主容器
 *
 * - 使用官方 WebViewAssetLoader 将本地 assets（platform/ + games/）映射为
 *   https://appassets.androidplatform.net/assets/...，原生支持 fetch() 动态读取
 *   games/catalog.json 与独立游戏包 manifest.json，无跨域限制。
 * - 预留 InternalStoragePathHandler 扩展点，后续接入后台导入新游戏包到 filesDir/games/
 *   即可直接动态加载。
 * - 原生层统一捕获遥控器 D-Pad 按键并注入 TvInputBridge，避免不同电视 WebView 焦点漂移。
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var lastBackPressedAt: Long = 0L

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        enterImmersiveFullscreen()

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0b1120"))
            isFocusable = true
            isFocusableInTouchMode = true
            setLayerType(View.LAYER_TYPE_HARDWARE, null)

            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = false
                allowContentAccess = false
                mediaPlaybackRequiresUserGesture = false
                cacheMode = WebSettings.LOAD_DEFAULT
                useWideViewPort = true
                loadWithOverviewMode = true
                builtInZoomControls = false
                displayZoomControls = false
            }

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                @Deprecated("For API < 21 compatibility")
                override fun shouldInterceptRequest(
                    view: WebView,
                    url: String
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(Uri.parse(url))
                }
            }

            webChromeClient = WebChromeClient()
            addJavascriptInterface(TvNativeBridge(this@MainActivity), "TvNativeBridge")
        }

        setContentView(webView)
        webView.loadUrl("https://appassets.androidplatform.net/assets/platform/index.html")
        webView.requestFocus()
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            enterImmersiveFullscreen()
        }
    }

    private fun enterImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.systemBars())
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val actionName = mapKeyCodeToAction(event.keyCode) ?: return super.dispatchKeyEvent(event)

        if (event.action == KeyEvent.ACTION_DOWN) {
            val isRepeat = event.repeatCount > 0
            dispatchToWeb("down", actionName, isRepeat)
            return true
        } else if (event.action == KeyEvent.ACTION_UP) {
            dispatchToWeb("up", actionName, false)
            return true
        }
        return super.dispatchKeyEvent(event)
    }

    private fun mapKeyCodeToAction(keyCode: Int): String? {
        return when (keyCode) {
            KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_W -> "UP"
            KeyEvent.KEYCODE_DPAD_DOWN, KeyEvent.KEYCODE_S -> "DOWN"
            KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_A -> "LEFT"
            KeyEvent.KEYCODE_DPAD_RIGHT, KeyEvent.KEYCODE_D -> "RIGHT"

            KeyEvent.KEYCODE_DPAD_CENTER,
            KeyEvent.KEYCODE_ENTER,
            KeyEvent.KEYCODE_NUMPAD_ENTER,
            KeyEvent.KEYCODE_SPACE,
            KeyEvent.KEYCODE_BUTTON_A -> "OK"

            KeyEvent.KEYCODE_BACK,
            KeyEvent.KEYCODE_ESCAPE,
            KeyEvent.KEYCODE_BUTTON_B -> "BACK"

            KeyEvent.KEYCODE_M, KeyEvent.KEYCODE_VOLUME_MUTE -> "MUTE"
            else -> null
        }
    }

    private fun dispatchToWeb(type: String, action: String, isRepeat: Boolean) {
        val js = "window.TvInputBridge && window.TvInputBridge.onNativeKey('$type', '$action', $isRepeat);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun handleBackAtHome() {
        runOnUiThread {
            val now = System.currentTimeMillis()
            if (now - lastBackPressedAt < 2000L) {
                finish()
            } else {
                lastBackPressedAt = now
                Toast.makeText(this, "再按一次返回键退出 TvGameBox", Toast.LENGTH_SHORT).show()
            }
        }
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }

    class TvNativeBridge(private val activity: MainActivity) {
        private val prefs = activity.getSharedPreferences("tvgamebox_prefs", Context.MODE_PRIVATE)

        @JavascriptInterface
        fun saveData(key: String, value: String) {
            prefs.edit().putString(key, value).apply()
        }

        @JavascriptInterface
        fun loadData(key: String): String {
            return prefs.getString(key, "") ?: ""
        }

        @JavascriptInterface
        fun onBackUnhandled() {
            activity.handleBackAtHome()
        }

        @JavascriptInterface
        fun exitApp() {
            activity.runOnUiThread { activity.finish() }
        }
    }
}
