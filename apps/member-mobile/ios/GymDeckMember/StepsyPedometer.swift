import Foundation
import CoreMotion
import React

@objc(StepsyPedometer)
class StepsyPedometer: RCTEventEmitter {
  private let pedometer = CMPedometer()
  private var hasListeners = false
  private var isUpdating = false

  override static func requiresMainQueueSetup() -> Bool {
    return false
  }

  override func supportedEvents() -> [String]! {
    return ["StepsyStepUpdate"]
  }

  override func startObserving() {
    hasListeners = true
  }

  override func stopObserving() {
    hasListeners = false
  }

  @objc
  func isStepCountingAvailable(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    resolve(CMPedometer.isStepCountingAvailable())
  }

  @objc
  func getAuthorizationStatus(_ resolve: RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    if #available(iOS 11.0, *) {
      switch CMPedometer.authorizationStatus() {
      case .authorized:
        resolve("authorized")
      case .denied:
        resolve("denied")
      case .restricted:
        resolve("restricted")
      case .notDetermined:
        resolve("notDetermined")
      @unknown default:
        resolve("notDetermined")
      }
    } else {
      resolve("authorized")
    }
  }

  @objc
  func queryTodaySteps(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard CMPedometer.isStepCountingAvailable() else {
      resolve(["available": false, "steps": 0, "distanceMeters": 0])
      return
    }

    let now = Date()
    let startOfDay = Calendar.current.startOfDay(for: now)

    pedometer.queryPedometerData(from: startOfDay, to: now) { data, error in
      if let error = error {
        reject("PEDOMETER_ERROR", error.localizedDescription, error)
        return
      }
      let steps = data?.numberOfSteps.intValue ?? 0
      let distance = data?.distance?.doubleValue ?? 0.0
      resolve([
        "available": true,
        "steps": steps,
        "distanceMeters": distance
      ])
    }
  }

  @objc
  func queryTodayHourlyAndHistory(
    _ daysBack: NSNumber,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    guard CMPedometer.isStepCountingAvailable() else {
      resolve(["available": false, "todaySteps": 0, "hourly": Array(repeating: 0, count: 24), "daily": [:]])
      return
    }

    let cal = Calendar.current
    let now = Date()
    let startOfToday = cal.startOfDay(for: now)
    let group = DispatchGroup()
    let lock = NSLock()

    var hourly = Array(repeating: 0, count: 24)
    var daily: [String: Int] = [:]
    var todaySteps = 0

    let fmt = DateFormatter()
    fmt.locale = Locale(identifier: "en_US_POSIX")
    fmt.dateFormat = "yyyy-MM-dd"

    let currentHour = cal.component(.hour, from: now)
    for h in 0...currentHour {
      guard let hStart = cal.date(byAdding: .hour, value: h, to: startOfToday) else { continue }
      let hEndRaw = cal.date(byAdding: .hour, value: 1, to: hStart) ?? now
      let hEnd = min(hEndRaw, now)
      if hEnd <= hStart { continue }

      group.enter()
      pedometer.queryPedometerData(from: hStart, to: hEnd) { data, _ in
        let c = data?.numberOfSteps.intValue ?? 0
        lock.lock()
        hourly[h] = c
        lock.unlock()
        group.leave()
      }
    }

    // CoreMotion supports querying up to 7 days of historical hardware pedometer data
    let maxDays = min(max(daysBack.intValue, 1), 7)
    for offset in 0..<maxDays {
      guard let dayStart = cal.date(byAdding: .day, value: -offset, to: startOfToday) else { continue }
      let dayEnd = offset == 0 ? now : (cal.date(byAdding: .day, value: 1, to: dayStart) ?? now)
      let key = fmt.string(from: dayStart)

      group.enter()
      pedometer.queryPedometerData(from: dayStart, to: dayEnd) { data, _ in
        let c = data?.numberOfSteps.intValue ?? 0
        lock.lock()
        daily[key] = c
        if offset == 0 {
          todaySteps = c
        }
        lock.unlock()
        group.leave()
      }
    }

    group.notify(queue: .main) {
      resolve([
        "available": true,
        "todaySteps": todaySteps,
        "hourly": hourly,
        "daily": daily
      ])
    }
  }

  @objc
  func startLiveUpdates() {
    guard CMPedometer.isStepCountingAvailable(), !isUpdating else { return }
    isUpdating = true
    let startOfToday = Calendar.current.startOfDay(for: Date())
    pedometer.startUpdates(from: startOfToday) { [weak self] data, error in
      guard let self = self, error == nil, let data = data, self.hasListeners else { return }
      self.sendEvent(withName: "StepsyStepUpdate", body: [
        "steps": data.numberOfSteps.intValue,
        "distanceMeters": data.distance?.doubleValue ?? 0.0
      ])
    }
  }

  @objc
  func stopLiveUpdates() {
    guard isUpdating else { return }
    pedometer.stopUpdates()
    isUpdating = false
  }
}
