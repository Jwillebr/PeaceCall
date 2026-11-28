import Foundation

public enum PeaceCallError: LocalizedError {
    case invalidNumber, invalidLabel, duplicateNumber, invalidFeed, unsupportedVersion, tooManyEntries

    public var errorDescription: String? {
        switch self {
        case .invalidNumber: return "Enter a 10-digit U.S./Canadian number or an international number beginning with +. Extensions and short codes are not supported."
        case .invalidLabel: return "A caller label must contain 1–60 characters."
        case .duplicateNumber: return "The list contains duplicate numbers. Remove duplicates before importing."
        case .invalidFeed: return "This file is not a valid Peace Call reputation list."
        case .unsupportedVersion: return "This file uses an unsupported data version. Update the app before opening it."
        case .tooManyEntries: return "This starter version supports up to 50,000 reputation entries."
        }
    }
}

public enum PhoneNumber {
    /// Structural normalization, not proof of assignment, ownership, or caller authenticity.
    public static func normalize(_ input: String) throws -> String {
        let raw = input.trimmingCharacters(in: .whitespacesAndNewlines)
        let permitted = Set("+0123456789 ()-.")
        guard !raw.isEmpty, raw.allSatisfy({ permitted.contains($0) }) else {
            throw PeaceCallError.invalidNumber
        }
        let digits = raw.filter { "0123456789".contains($0) }
        let plusCount = raw.filter { $0 == "+" }.count
        if raw.hasPrefix("+") {
            guard plusCount == 1, (8...15).contains(digits.count), digits.first != "0" else {
                throw PeaceCallError.invalidNumber
            }
            if digits.hasPrefix("1") { try validateNANP(digits) }
            return "+" + digits
        }
        guard plusCount == 0 else { throw PeaceCallError.invalidNumber }
        let nanp = digits.count == 10 ? "1" + digits : digits
        try validateNANP(nanp)
        return "+" + nanp
    }

    private static func validateNANP(_ digits: String) throws {
        let chars = Array(digits)
        guard chars.count == 11, chars[0] == "1",
              "23456789".contains(chars[1]), "23456789".contains(chars[4]) else {
            throw PeaceCallError.invalidNumber
        }
    }

    public static func directoryValue(_ normalized: String) throws -> Int64 {
        let canonical = try normalize(normalized)
        guard let value = Int64(canonical.dropFirst()) else { throw PeaceCallError.invalidNumber }
        return value
    }
}
