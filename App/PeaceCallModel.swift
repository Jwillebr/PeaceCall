import SwiftUI
import CallKit

@MainActor
final class PeaceCallModel: ObservableObject {
    @Published private(set) var snapshot = Snapshot()
    @Published private(set) var status = "Checking protection…"
    @Published private(set) var enabled = false
    @Published private(set) var busy = false
    @Published private(set) var loaded = false
    @Published var errorMessage: String?

    private var extensionID: String { (Bundle.main.bundleIdentifier ?? "") + ".CallDirectory" }
    var plan: DirectoryPlan? { try? DirectoryPlan(snapshot: snapshot) }

    func refresh() async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        loaded = false
        do {
            snapshot = try SharedStore.load()
            loaded = true
            try await updateDirectory()
        } catch {
            status = "Protection needs attention"
            errorMessage = error.localizedDescription
        }
    }

    private func updateDirectory() async throws {
        let state: CXCallDirectoryManager.EnabledStatus = try await withCheckedThrowingContinuation { continuation in
            CXCallDirectoryManager.sharedInstance.getEnabledStatusForExtension(withIdentifier: extensionID) { state, error in
                if let error { continuation.resume(throwing: error) }
                else { continuation.resume(returning: state) }
            }
        }
        enabled = state == .enabled
        guard enabled else {
            status = state == .disabled ? "Enable Peace Call in Settings" : "Protection status unavailable"
            return
        }
        status = "Updating iPhone’s list…"
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
            CXCallDirectoryManager.sharedInstance.reloadExtension(withIdentifier: extensionID) { error in
                if let error { continuation.resume(throwing: error) }
                else { continuation.resume(returning: ()) }
            }
        }
        status = "Enabled · saved list loaded"
    }

    /// Commit locally first. A failed OS reload is surfaced and can be retried without losing edits.
    func commit(_ change: (inout Snapshot) throws -> Void) async {
        guard loaded, !busy else { return }
        busy = true
        defer { busy = false }
        do {
            var next = snapshot
            try change(&next)
            try SharedStore.save(next)
            snapshot = next
            do { try await updateDirectory() }
            catch {
                status = "Saved · iPhone list update failed"
                errorMessage = "Your changes are saved. The previous system list may still apply. Tap Refresh to retry. " + error.localizedDescription
            }
        } catch { errorMessage = error.localizedDescription }
    }

    func openSettings() {
        CXCallDirectoryManager.sharedInstance.openSettings { [weak self] error in
            if let error {
                Task { @MainActor in self?.errorMessage = error.localizedDescription }
            }
        }
    }
}
