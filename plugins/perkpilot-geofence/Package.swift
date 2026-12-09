// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "PerkpilotGeofence",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "PerkpilotGeofence", targets: ["PerkPilotGeofencePlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "PerkPilotGeofencePlugin",
            dependencies: [.product(name: "Capacitor", package: "capacitor-ios")],
            path: "ios/Sources/PerkPilotGeofencePlugin")
    ]
)
