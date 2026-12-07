package com.gymdeck.member

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class StepsyPedometerModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), SensorEventListener {

  private val sensorManager =
    reactContext.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
  private val stepCounterSensor: Sensor? =
    sensorManager?.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
  private val prefs =
    reactContext.getSharedPreferences("stepsy_android_hw", Context.MODE_PRIVATE)
  private var isListening = false
  private var lastTodaySteps = 0

  override fun getName(): String = "StepsyPedometer"

  private fun todayKey(): String =
    SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter
  }

  @ReactMethod
  fun isStepCountingAvailable(promise: Promise) {
    promise.resolve(stepCounterSensor != null)
  }

  @ReactMethod
  fun getAuthorizationStatus(promise: Promise) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      val granted = ContextCompat.checkSelfPermission(
        reactContext,
        Manifest.permission.ACTIVITY_RECOGNITION
      ) == PackageManager.PERMISSION_GRANTED
      promise.resolve(if (granted) "authorized" else "denied")
    } else {
      promise.resolve("authorized")
    }
  }

  @ReactMethod
  fun queryTodaySteps(promise: Promise) {
    val map = Arguments.createMap()
    map.putBoolean("available", stepCounterSensor != null)
    map.putInt("steps", lastTodaySteps)
    map.putDouble("distanceMeters", lastTodaySteps * 0.72)
    promise.resolve(map)
  }

  @ReactMethod
  fun queryTodayHourlyAndHistory(daysBack: Int, promise: Promise) {
    val map = Arguments.createMap()
    map.putBoolean("available", stepCounterSensor != null)
    map.putInt("todaySteps", lastTodaySteps)
    val hourly = Arguments.createArray()
    for (i in 0 until 24) hourly.pushInt(0)
    map.putArray("hourly", hourly)
    val daily = Arguments.createMap()
    daily.putInt(todayKey(), lastTodaySteps)
    map.putMap("daily", daily)
    promise.resolve(map)
  }

  @ReactMethod
  fun startLiveUpdates() {
    if (stepCounterSensor != null && !isListening) {
      isListening = true
      sensorManager?.registerListener(
        this,
        stepCounterSensor,
        SensorManager.SENSOR_DELAY_NORMAL
      )
    }
  }

  @ReactMethod
  fun stopLiveUpdates() {
    if (isListening) {
      sensorManager?.unregisterListener(this)
      isListening = false
    }
  }

  override fun onSensorChanged(event: SensorEvent?) {
    if (event?.sensor?.type != Sensor.TYPE_STEP_COUNTER) return
    val rawTotal = event.values[0].toInt()
    val today = todayKey()
    val savedDate = prefs.getString("baseline_date", null)
    var baseline = prefs.getInt("baseline_raw", -1)

    if (savedDate != today || baseline < 0 || rawTotal < baseline) {
      baseline = rawTotal
      prefs.edit()
        .putString("baseline_date", today)
        .putInt("baseline_raw", baseline)
        .apply()
    }

    val deltaSinceBoot = (rawTotal - baseline).coerceAtLeast(0)
    lastTodaySteps = deltaSinceBoot

    if (reactContext.hasActiveReactInstance()) {
      val params = Arguments.createMap()
      params.putInt("steps", lastTodaySteps)
      params.putDouble("distanceMeters", lastTodaySteps * 0.72)
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit("StepsyStepUpdate", params)
    }
  }

  override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {}
}
