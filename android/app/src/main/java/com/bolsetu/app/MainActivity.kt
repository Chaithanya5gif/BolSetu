package com.bolsetu.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.webkit.JsResult
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import java.util.Locale

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var speechRecognizer: SpeechRecognizer? = null
    private var pendingLangCode: String? = null
    private var gotReadyForSpeech = false
    private val RECORD_AUDIO_PERMISSION_CODE = 101

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        // Request RECORD_AUDIO at runtime
        checkAudioPermission()

        // WebView settings
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            useWideViewPort = true
            loadWithOverviewMode = true
        }

        // Grant WebView permission requests (for any Web Speech fallback), and
        // actually show JS alert()s — WebView swallows them silently unless a
        // WebChromeClient explicitly handles onJsAlert, which is how error
        // messages from input.js (mic permission denied, etc.) were going
        // completely unseen on Android.
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                request?.grant(request.resources)
            }

            override fun onJsAlert(
                view: WebView?, url: String?, message: String?, result: JsResult?
            ): Boolean {
                AlertDialog.Builder(this@MainActivity)
                    .setMessage(message)
                    .setPositiveButton("OK") { _, _ -> result?.confirm() }
                    .setOnCancelListener { result?.confirm() }
                    .show()
                return true
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?) = false
        }

        // Inject the Android Speech JS bridge
        webView.addJavascriptInterface(AndroidSpeechBridge(), "AndroidSpeech")

        webView.loadUrl("file:///android_asset/bolsetu.html")
    }

    // ── Native Android Speech Recognizer bridge ──────────────────────────────
    inner class AndroidSpeechBridge {

        @JavascriptInterface
        fun startListening(langCode: String) {
            runOnUiThread {
                // Request the permission just-in-time if it isn't granted yet (or was
                // denied earlier) instead of failing silently — the mic button itself
                // is the user's clear intent to grant it, so re-prompt here and resume
                // once they answer.
                if (!hasAudioPermission()) {
                    pendingLangCode = langCode
                    requestAudioPermission()
                    return@runOnUiThread
                }
                startRecognition(langCode)
            }
        }

        @JavascriptInterface
        fun stopListening() {
            runOnUiThread {
                speechRecognizer?.stopListening()
            }
        }

        @JavascriptInterface
        fun isAvailable(): Boolean {
            return SpeechRecognizer.isRecognitionAvailable(this@MainActivity)
        }
    }

    private fun startRecognition(langCode: String, isFallbackAttempt: Boolean = false) {
        runOnUiThread {
            if (!SpeechRecognizer.isRecognitionAvailable(this@MainActivity)) {
                webView.evaluateJavascript("window.onAndroidSpeechError('not_available')", null)
                return@runOnUiThread
            }

            gotReadyForSpeech = false

            speechRecognizer?.destroy()
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this@MainActivity)

            speechRecognizer?.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(p: Bundle?) {
                        gotReadyForSpeech = true
                        webView.evaluateJavascript("window.onAndroidSpeechReady()", null)
                    }
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {}

                    override fun onResults(results: Bundle?) {
                        val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        val text = matches?.firstOrNull() ?: ""
                        val escaped = text.replace("\\", "\\\\").replace("\"", "\\\"")
                        webView.evaluateJavascript("window.onAndroidSpeechResult(\"$escaped\")", null)
                    }

                    override fun onPartialResults(partial: Bundle?) {
                        val matches = partial?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        val text = matches?.firstOrNull() ?: ""
                        val escaped = text.replace("\\", "\\\\").replace("\"", "\\\"")
                        webView.evaluateJavascript("window.onAndroidSpeechPartial(\"$escaped\")", null)
                    }

                    override fun onError(error: Int) {
                        // A handful of devices don't have the requested language's
                        // on-device/offline recognition model installed (Hindi in
                        // particular, since that's our default) and fail almost
                        // instantly, before onReadyForSpeech ever fires. Retry once
                        // with the device's own default locale instead of just
                        // giving up — this is the fix for "mic flashes and reverts
                        // immediately with no input".
                        val failedInstantly = !gotReadyForSpeech
                        val retryableError = error == SpeechRecognizer.ERROR_CLIENT ||
                            error == SpeechRecognizer.ERROR_SERVER ||
                            error == 13 // ERROR_LANGUAGE_NOT_SUPPORTED (not in all SDKs)

                        if (!isFallbackAttempt && failedInstantly && retryableError) {
                            val fallbackLang = Locale.getDefault().toString().replace("_", "-")
                            if (!fallbackLang.equals(langCode, ignoreCase = true)) {
                                startRecognition(fallbackLang, isFallbackAttempt = true)
                                return
                            }
                        }

                        val msg = when (error) {
                            SpeechRecognizer.ERROR_NO_MATCH -> "no_match"
                            SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "timeout"
                            SpeechRecognizer.ERROR_AUDIO -> "audio_error"
                            SpeechRecognizer.ERROR_NETWORK -> "network"
                            SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "no_permission"
                            else -> "error_$error"
                        }
                        webView.evaluateJavascript("window.onAndroidSpeechError('$msg')", null)
                    }

                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })

            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, langCode)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, langCode)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
                // A shopkeeper pausing mid-sentence (e.g. between naming items)
                // was getting cut off by the default ~1s silence timeout before
                // finishing the phrase. Give it more room.
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
                putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 15000L)
            }
            speechRecognizer?.startListening(intent)
        }
    }

    private fun hasAudioPermission(): Boolean {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun requestAudioPermission() {
        ActivityCompat.requestPermissions(
            this,
            arrayOf(Manifest.permission.RECORD_AUDIO),
            RECORD_AUDIO_PERMISSION_CODE
        )
    }

    private fun checkAudioPermission() {
        if (!hasAudioPermission()) requestAudioPermission()
    }

    override fun onRequestPermissionsResult(
        requestCode: Int, permissions: Array<out String>, grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == RECORD_AUDIO_PERMISSION_CODE) {
            val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
            webView.evaluateJavascript("window.onAndroidPermissionResult($granted)", null)

            // If the user tapped the mic before permission was granted, resume
            // that request now instead of leaving the mic silently dead.
            val lang = pendingLangCode
            pendingLangCode = null
            if (lang != null) {
                if (granted) {
                    startRecognition(lang)
                } else {
                    webView.evaluateJavascript("window.onAndroidSpeechError('no_permission')", null)
                }
            }
        }
    }

    override fun onDestroy() {
        speechRecognizer?.destroy()
        speechRecognizer = null
        super.onDestroy()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
