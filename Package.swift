// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "PeaceCallCore",
    platforms: [.macOS(.v13), .iOS(.v17)],
    products: [.library(name: "PeaceCallCore", targets: ["PeaceCallCore"])],
    targets: [
        .target(name: "PeaceCallCore", path: "Core"),
        .testTarget(name: "PeaceCallCoreTests", dependencies: ["PeaceCallCore"], path: "Tests")
    ]
)
