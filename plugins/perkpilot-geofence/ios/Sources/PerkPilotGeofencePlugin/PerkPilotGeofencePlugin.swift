import Foundation
import Capacitor
import CoreLocation

@objc(PerkPilotGeofencePlugin)
public class PerkPilotGeofencePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PerkPilotGeofencePlugin"
    public let jsName = "PerkPilotGeofence"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "permissionStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestWhenInUse", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestAlways", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setRegions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearRegions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "testAlert", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?
    private var waitingFor: Set<String> = []

    override public func load() {
        // Touching the singleton here makes sure iOS's background relaunch for a region event reaches our delegate.
        _ = GeofenceCore.shared
        GeofenceCore.shared.onAuthChange = { [weak self] in self?.authChanged() }
    }

    private func reply(_ call: CAPPluginCall) { call.resolve(["location": GeofenceCore.shared.locationState]) }
    private func authChanged() {
        guard let call = pending else { return }
        // iOS first reports "not determined" immediately at startup; wait for a real answer.
        let s = GeofenceCore.shared.locationState
        if waitingFor.contains(s) || s == "denied" { return }
        pending = nil
        reply(call)
    }

    @objc func permissionStatus(_ call: CAPPluginCall) { reply(call) }

    @objc func requestWhenInUse(_ call: CAPPluginCall) {
        let s = GeofenceCore.shared.locationState
        if s != "prompt" { return reply(call) }
        pending = call; waitingFor = ["prompt"]
        DispatchQueue.main.async { GeofenceCore.shared.requestWhenInUse() }
    }

    /// iOS shows the "Always" upgrade prompt only once; if it was already answered, we just report the state.
    @objc func requestAlways(_ call: CAPPluginCall) {
        let s = GeofenceCore.shared.locationState
        if s != "whenInUse" { return reply(call) }
        pending = call; waitingFor = ["whenInUse"]
        DispatchQueue.main.async { GeofenceCore.shared.requestAlways() }
        // The upgrade prompt can be dismissed with no delegate change ("Keep While Using"): don't hang the screen.
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
            guard let self = self, let c = self.pending else { return }
            self.pending = nil
            self.reply(c)
        }
    }

    @objc func setRegions(_ call: CAPPluginCall) {
        let n = GeofenceCore.shared.apply(config: call.options as? [String: Any] ?? [:])
        call.resolve(["count": n])
    }

    @objc func clearRegions(_ call: CAPPluginCall) { GeofenceCore.shared.clear(); call.resolve() }

    @objc func testAlert(_ call: CAPPluginCall) {
        GeofenceCore.shared.post(id: "test", title: call.getString("title") ?? "Test alert", body: call.getString("body") ?? "", route: call.getString("route") ?? "#/which-card")
        call.resolve()
    }
}
