import Foundation

enum SharedStore {
    static func fileURL() throws -> URL {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "PeaceCallAppGroup") as? String,
              !group.isEmpty,
              let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else {
            throw NSError(domain: "PeaceCall", code: 1, userInfo: [NSLocalizedDescriptionKey:
                "Shared storage is unavailable. Enable the same App Group for the app and Call Directory extension in Xcode."])
        }
        return container.appendingPathComponent("peace-call-v1.json")
    }

    static func load() throws -> Snapshot {
        let url = try fileURL()
        guard FileManager.default.fileExists(atPath: url.path) else { return Snapshot() }
        // Never replace corrupt or unreadable data with an empty block list.
        return try PeaceCallJSON.decoder().decode(Snapshot.self, from: Data(contentsOf: url)).validated()
    }

    /// The main app is the only writer. The extension reads an atomic snapshot.
    static func save(_ snapshot: Snapshot) throws {
        let valid = try snapshot.validated()
        let data = try PeaceCallJSON.encoder().encode(valid)
        try data.write(to: fileURL(), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
