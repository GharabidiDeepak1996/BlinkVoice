package com.blinkvoice

import android.content.Intent
import android.location.Geocoder
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.Promise
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.Locale

class VoiceInputModule(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {

  private var speechRecognizer: SpeechRecognizer? = null

  override fun getName(): String = "VoiceInput"

  @ReactMethod
  fun isVoiceAccessEnabled(promise: Promise) {
    val enabledServices =
        Settings.Secure.getString(
            context.contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES,
        ).orEmpty()
    promise.resolve(enabledServices.contains("voiceaccess", ignoreCase = true))
  }

  @ReactMethod
  fun openVoiceAccessSettings() {
    val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    context.startActivity(intent)
  }

  @ReactMethod
  fun reverseGeocode(latitude: Double, longitude: Double, promise: Promise) {
    Thread {
      try {
        val address =
            Geocoder(context, Locale.getDefault())
                .getFromLocation(latitude, longitude, 1)
                ?.firstOrNull()
                ?.getAddressLine(0)
                ?.trim()

        if (address.isNullOrEmpty()) {
          promise.reject("ADDRESS_NOT_FOUND", "No readable address was found.")
        } else {
          promise.resolve(address)
        }
      } catch (error: Exception) {
        promise.reject("GEOCODER_ERROR", error.message, error)
      }
    }.start()
  }

  @ReactMethod
  fun startListening() {
    context.runOnUiQueueThread {
      speechRecognizer?.destroy()
      speechRecognizer = SpeechRecognizer.createSpeechRecognizer(context).also { recognizer ->
        recognizer.setRecognitionListener(object : RecognitionListener {
          override fun onReadyForSpeech(params: Bundle?) = emit("voiceInputReady", "ready")
          override fun onBeginningOfSpeech() = Unit
          override fun onRmsChanged(rmsdB: Float) = Unit
          override fun onBufferReceived(buffer: ByteArray?) = Unit
          override fun onEndOfSpeech() = Unit
          override fun onPartialResults(partialResults: Bundle?) = Unit
          override fun onEvent(eventType: Int, params: Bundle?) = Unit

          override fun onError(error: Int) {
            emit("voiceInputError", error.toString())
            destroyRecognizer()
          }

          override fun onResults(results: Bundle?) {
            val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
            val numberWords =
                Regex("zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple")
            val bestMatch = matches?.maxByOrNull { candidate ->
              candidate.count { it.isDigit() } * 3 +
                  numberWords.findAll(candidate.lowercase()).count()
            }
            emit("voiceInputResult", bestMatch.orEmpty())
            destroyRecognizer()
          }
        })

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
          putExtra(
              RecognizerIntent.EXTRA_LANGUAGE_MODEL,
              RecognizerIntent.LANGUAGE_MODEL_FREE_FORM,
          )
          putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-IN")
          putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
          putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
          putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 3000L)
          putExtra(
              RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,
              1800L,
          )
          putExtra(
              RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS,
              1200L,
          )
        }
        recognizer.startListening(intent)
      }
    }
  }

  @ReactMethod
  fun stopListening() {
    context.runOnUiQueueThread { destroyRecognizer() }
  }

  private fun emit(event: String, value: String) {
    context
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(event, value)
  }

  private fun destroyRecognizer() {
    speechRecognizer?.destroy()
    speechRecognizer = null
  }

  override fun invalidate() {
    destroyRecognizer()
    super.invalidate()
  }
}
