import SwiftUI

@main
struct PeaceCallApp: App {
    @StateObject private var model = PeaceCallModel()
    var body: some Scene {
        WindowGroup { ContentView().environmentObject(model) }
    }
}
