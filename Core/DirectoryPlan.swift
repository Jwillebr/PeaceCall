import Foundation

public struct CallerLabel: Equatable {
    public let number: Int64
    public let label: String
}

public struct DirectoryPlan: Equatable {
    public let blocked: [Int64]
    public let identified: [CallerLabel]

    public init(snapshot: Snapshot) throws {
        let snapshot = try snapshot.validated()
        var effective = Dictionary(uniqueKeysWithValues: (snapshot.feed?.rules ?? []).map { ($0.number, $0) })
        // Personal choices always win over imported reputation, including personal allow rules.
        for rule in snapshot.personalRules { effective[rule.number] = rule }
        var blocked: [Int64] = []
        var identified: [CallerLabel] = []
        for rule in effective.values {
            let number = try PhoneNumber.directoryValue(rule.number)
            switch rule.action {
            case .block: blocked.append(number)
            case .identify: identified.append(CallerLabel(number: number, label: rule.label))
            case .allow: break
            }
        }
        self.blocked = blocked.sorted()
        self.identified = identified.sorted { $0.number < $1.number }
    }
}
