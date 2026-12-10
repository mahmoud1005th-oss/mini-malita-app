package com.mahmoud1005th.minimalita

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

/**
 * The app is the game, and the game is the same JavaScript that runs on the web
 * build. It is loaded from a server inside this process rather than from
 * file://, because ES modules do not load from file:// on Android.
 *
 * The same server, when this phone is hosting, is the room: other phones on the
 * hotspot reach it at this phone's hotspot address.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var server: GameServer
    private lateinit var discovery: Discovery
    private lateinit var web: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemBars()

        server = GameServer(this, PORT, DISCOVERY_PORT)
        try {
            server.start()
            GameServer.listening = true
        } catch (e: Exception) {
            // A port clash should not be a black screen: the game still plays
            // alone, which is exactly what the web build does when the room
            // server is not reachable.
        }

        discovery = Discovery(this, PORT, DISCOVERY_PORT)
        discovery.start()

        web = WebView(this)
        setContentView(web)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.allowFileAccess = false
        web.webViewClient = WebViewClient()
        web.setBackgroundColor(0xFF121820.toInt())
        web.loadUrl("http://127.0.0.1:$PORT/")
    }

    private fun hideSystemBars() {
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
    }

    override fun onBackPressed() {
        if (::web.isInitialized && web.canGoBack()) web.goBack() else super.onBackPressed()
    }

    override fun onResume() {
        super.onResume()
        hideSystemBars()
        if (::discovery.isInitialized) discovery.resume()
    }

    override fun onPause() {
        if (::discovery.isInitialized) discovery.pause()
        super.onPause()
    }

    override fun onDestroy() {
        if (::discovery.isInitialized) discovery.stop()
        GameServer.listening = false
        if (::server.isInitialized) server.stop()
        super.onDestroy()
    }

    companion object {
        const val PORT = 8787
        const val DISCOVERY_PORT = 8788
    }
}
