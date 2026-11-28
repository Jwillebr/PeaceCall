import Foundation

public enum RuleAction: String, Codable, CaseIterable, Identifiable {
    case block, identify, allow
    public var id: String { rawValue }
    public var title: String {
        switch self {
        case .block: return "Block"
        case .identify: return "Label only"
        case .allow: return "Allow in Peace Call"
        }
    }
}

public struct NumberRule: Codable, Equatable, Identifiable {
    public var number: String
    public var action: RuleAction
    public var label: String
    public var id: String { number }

    public init(number: String, action: RuleAction, label: String) throws {
        self.number = try PhoneNumber.normalize(number)
        self.action = action
        self.label = label.trimmingCharacters(in: .whitespacesAndNewlines)
        guard (1...60).contains(self.label.count),
              !self.label.unicodeScalars.contains(where: { CharacterSet.controlCharacters.contains($0) }) else {
            throw PeaceCallError.invalidLabel
        }
    }

    public func validated() throws -> NumberRule {
        try NumberRule(number: number, action: action, label: label)
    }
}

public enum ReportReason: String, Codable, CaseIterable, Identifiable {
    case robocall = "Robocall", scam = "Suspected scam", telemarketing = "Unwanted marketing", other = "Other unwanted call"
    public var id: String { rawValue }
}

public struct LocalReport: Codable, Identifiable, Equatable {
    public var id: UUID
    public var number: String
    public var reason: ReportReason
    public var createdAt: Date

    public init(number: String, reason: ReportReason, createdAt: Date = Date()) throws {
        id = UUID()
        self.number = try PhoneNumber.normalize(number)
        self.reason = reason
        self.createdAt = createdAt
    }
}

public struct ReputationFeed: Codable, Equatable {
    public var schemaVersion: Int
    public var source: String
    public var updatedAt: Date
    public var rules: [NumberRule]

    public init(source: String, updatedAt: Date, rules: [NumberRule]) {
        schemaVersion = 1
        self.source = source
        self.updatedAt = updatedAt
        self.rules = rules
    }

    public func validated() throws -> ReputationFeed {
        guard schemaVersion == 1 else { throw PeaceCallError.unsupportedVersion }
        guard rules.count <= 50_000 else { throw PeaceCallError.tooManyEntries }
        let source = source.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !source.isEmpty, source.count <= 120 else { throw PeaceCallError.invalidFeed }
        let clean = try rules.map { try $0.validated() }
        guard Set(clean.map(\.number)).count == clean.count else { throw PeaceCallError.duplicateNumber }
        guard !clean.contains(where: { $0.action == .allow }) else { throw PeaceCallError.invalidFeed }
        return ReputationFeed(source: source, updatedAt: updatedAt, rules: clean)
    }
}

public struct Snapshot: Codable, Equatable {
    public var schemaVersion = 1
    public var personalRules: [NumberRule] = []
    public var feed: ReputationFeed?
    public var reports: [LocalReport] = []
    public init() {}

    public func validated() throws -> Snapshot {
        guard schemaVersion == 1 else { throw PeaceCallError.unsupportedVersion }
        var result = self
        result.personalRules = try personalRules.map { try $0.validated() }
        guard Set(result.personalRules.map(\.number)).count == personalRules.count else {
            throw PeaceCallError.duplicateNumber
        }
        result.feed = try feed?.validated()
        for report in reports { _ = try PhoneNumber.normalize(report.number) }
        return result
    }

    public mutating func setRule(_ rule: NumberRule) {
        personalRules.removeAll { $0.number == rule.number }
        personalRules.append(rule)
        personalRules.sort { $0.number < $1.number }
    }
}

public enum PeaceCallJSON {
    public static func encoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        return encoder
    }
    public static func decoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return decoder
    }
}
