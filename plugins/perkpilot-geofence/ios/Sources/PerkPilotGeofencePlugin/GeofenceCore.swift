import Foundation
import CoreLocation
import UserNotifications

/// Owns the CLLocationManager. A singleton so iOS can relaunch the app in the background for a region event and we still get the delegate call.
/// Saved places and the "last alerted" times live in UserDefaults on the phone only. No network, no location history.
final class GeofenceCore: NSObject, CLLocationManagerDelegate {
    static let shared = GeofenceCore()
    static let prefix = "perkpilot."   // our region identifiers start with this so we never touch anyone else's regions

    private let manager = CLLocationManager()
    private let defaults = UserDefaults.standard
    private let configKey = "perkpilot.geofence.v1"
    private let lastKey = "perkpilot.geofence.lastFired"
    var onAuthChange: (() -> Void)?

    override init() {
        super.init()
        manager.delegate = self
    }

    // MARK: permission
    /// 'prompt' | 'denied' | 'whenInUse' | 'always'
    var locationState: String {
        switch manager.authorizationStatus {
        case .authorizedAlways: return "always"
        case .authorizedWhenInUse: return "whenInUse"
        case .denied, .restricted: return "denied"
        default: return "prompt"
        }
    }
    func requestWhenInUse() { manager.requestWhenInUseAuthorization() }
    func requestAlways() { manager.requestAlwaysAuthorization() }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) { onAuthChange?() }

    // MARK: regions
    func apply(config: [String: Any]) -> Int {
        defaults.set(config, forKey: configKey)
        for r in manager.monitoredRegions where r.identifier.hasPrefix(GeofenceCore.prefix) { manager.stopMonitoring(for: r) }
        guard manager.authorizationStatus == .authorizedAlways, CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self) else { return 0 }
        let regions = (config["regions"] as? [[String: Any]]) ?? []
        var n = 0
        // iOS allows 20 monitored regions per app; we cap favourites at 15.
        for r in regions.prefix(20) {
            guard let id = r["id"] as? String, let lat = r["lat"] as? Double, let lng = r["lng"] as? Double else { continue }
            let radius = min((r["radiusM"] as? Double) ?? 150, manager.maximumRegionMonitoringDistance)
            let region = CLCircularRegion(center: CLLocationCoordinate2D(latitude: lat, longitude: lng), radius: radius, identifier: GeofenceCore.prefix + id)
            region.notifyOnEntry = true
            region.notifyOnExit = false
            manager.startMonitoring(for: region)
            n += 1
        }
        return n
    }

    func clear() {
        for r in manager.monitoredRegions where r.identifier.hasPrefix(GeofenceCore.prefix) { manager.stopMonitoring(for: r) }
        defaults.removeObject(forKey: configKey)
        defaults.removeObject(forKey: lastKey)
    }

    // MARK: entering a place
    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
        guard region.identifier.hasPrefix(GeofenceCore.prefix), let cfg = defaults.dictionary(forKey: configKey) else { return }
        let id = String(region.identifier.dropFirst(GeofenceCore.prefix.count))
        guard let r = ((cfg["regions"] as? [[String: Any]]) ?? []).first(where: { ($0["id"] as? String) == id }) else { return }
        guard shouldShowAndRecord(id: id, cfg: cfg) else { return }
        post(id: id, title: (r["title"] as? String) ?? "", body: (r["body"] as? String) ?? "", route: (r["route"] as? String) ?? "#/which-card")
    }

    /// Mirrors isQuietHour() and dedupeAllows() in src/lib/nearby/favourites.ts (unit-tested there).
    func shouldShowAndRecord(id: String, cfg: [String: Any], now: Date = Date()) -> Bool {
        let q = cfg["quiet"] as? [String: Any]
        let enabled = (q?["enabled"] as? Bool) ?? true
        let start = (q?["startHour"] as? Int) ?? 21, end = (q?["endHour"] as? Int) ?? 8
        let hour = Calendar.current.component(.hour, from: now)
        if enabled && start != end {
            let quiet = start < end ? (hour >= start && hour < end) : (hour >= start || hour < end)
            if quiet { return false }
        }
        let windowSec = Double((cfg["dedupeHours"] as? Int) ?? 4) * 3600
        var last = (defaults.dictionary(forKey: lastKey) as? [String: Double]) ?? [:]
        let t = now.timeIntervalSince1970
        if let prev = last[id], t >= prev, t - prev < windowSec { return false }
        last[id] = t
        defaults.set(last, forKey: lastKey)
        return true
    }

    func post(id: String, title: String, body: String, route: String) {
        let c = UNMutableNotificationContent()
        c.title = title
        c.body = body
        c.sound = .default
        // "cap_extra" is where @capacitor/local-notifications reads `extra` from, so tapping opens the route through its existing listener.
        c.userInfo = ["cap_extra": ["route": route]]
        let req = UNNotificationRequest(identifier: "perkpilot.store." + id, content: c, trigger: nil)
        UNUserNotificationCenter.current().add(req, withCompletionHandler: nil)
    }
}
