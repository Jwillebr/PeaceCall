import XCTest
@testable import PeaceCallCore

final class PeaceCallCoreTests: XCTestCase {
    func testUSAndCanadianFormatting() throws {
        XCTAssertEqual(try PhoneNumber.normalize(" (212) 555-0100 "), "+12125550100")
        XCTAssertEqual(try PhoneNumber.normalize("1-416-555-0100"), "+14165550100")
        XCTAssertEqual(try PhoneNumber.directoryValue("+1 (416) 555-0100"), 14165550100)
    }

    func testInternationalRequiresExplicitCountryCode() throws {
        XCTAssertEqual(try PhoneNumber.normalize("+44 20 7946 0958"), "+442079460958")
        XCTAssertThrowsError(try PhoneNumber.normalize("442079460958"))
        XCTAssertThrowsError(try PhoneNumber.normalize("02079460958"))
    }

    func testRejectsAmbiguousAndUnsupportedNumbers() {
        for invalid in ["", "911", "988", "anonymous", "0000000000", "1125550100",
                        "2121550100", "+0123456789", "++12125550100", "1+2125550100",
                        "2125550100 ext 9", "2125550100#9", "２１２５５５０１００", "+1234567890123456"] {
            XCTAssertThrowsError(try PhoneNumber.normalize(invalid), invalid)
        }
    }

    func testAllowOverridesImportedBlockAndLabel() throws {
        var state = Snapshot()
        state.feed = ReputationFeed(source: "Test list", updatedAt: Date(), rules: [
            try NumberRule(number: "2125550100", action: .block, label: "Suspected spam"),
            try NumberRule(number: "4165550100", action: .identify, label: "Unknown business")
        ])
        state.setRule(try NumberRule(number: "2125550100", action: .allow, label: "Trusted"))
        state.setRule(try NumberRule(number: "4165550100", action: .allow, label: "Trusted"))
        let plan = try DirectoryPlan(snapshot: state)
        XCTAssertTrue(plan.blocked.isEmpty)
        XCTAssertTrue(plan.identified.isEmpty)
    }

    func testRemovingPersonalChoiceRestoresFeed() throws {
        var state = Snapshot()
        state.feed = ReputationFeed(source: "Test", updatedAt: Date(), rules: [
            try NumberRule(number: "2125550100", action: .block, label: "Spam")
        ])
        state.setRule(try NumberRule(number: "2125550100", action: .allow, label: "Trusted"))
        state.personalRules = []
        XCTAssertEqual(try DirectoryPlan(snapshot: state).blocked, [12125550100])
    }

    func testPersonalLabelCanReplaceImportedBlock() throws {
        var state = Snapshot()
        state.feed = ReputationFeed(source: "Test", updatedAt: Date(), rules: [
            try NumberRule(number: "2125550100", action: .block, label: "Spam")
        ])
        state.setRule(try NumberRule(number: "2125550100", action: .identify, label: "My delivery"))
        let plan = try DirectoryPlan(snapshot: state)
        XCTAssertTrue(plan.blocked.isEmpty)
        XCTAssertEqual(plan.identified, [CallerLabel(number: 12125550100, label: "My delivery")])
    }

    func testDirectoryEntriesAreNumericallyOrderedAndDisjoint() throws {
        var state = Snapshot()
        for (number, action) in [("+442079460958", RuleAction.block), ("4165550100", .block),
                                 ("2125550100", .block), ("6045550100", .identify), ("3055550100", .identify)] {
            state.setRule(try NumberRule(number: number, action: action, label: "Test"))
        }
        let plan = try DirectoryPlan(snapshot: state)
        XCTAssertEqual(plan.blocked, [12125550100, 14165550100, 442079460958])
        XCTAssertEqual(plan.identified.map(\.number), [13055550100, 16045550100])
        XCTAssertTrue(Set(plan.blocked).isDisjoint(with: Set(plan.identified.map(\.number))))
    }

    func testReplacingPersonalRuleDoesNotProduceDuplicates() throws {
        var state = Snapshot()
        state.setRule(try NumberRule(number: "2125550100", action: .block, label: "Test"))
        state.setRule(try NumberRule(number: "+1 (212) 555-0100", action: .allow, label: "Trusted"))
        XCTAssertEqual(state.personalRules.count, 1)
        XCTAssertTrue(try DirectoryPlan(snapshot: state).blocked.isEmpty)
    }

    func testRejectsDuplicateFeedAfterNormalization() throws {
        let json = """
        {"schemaVersion":1,"source":"Test","updatedAt":"2026-11-28T00:00:00Z","rules":[
          {"number":"2125550100","action":"block","label":"One"},
          {"number":"+12125550100","action":"identify","label":"Two"}
        ]}
        """
        let feed = try PeaceCallJSON.decoder().decode(ReputationFeed.self, from: Data(json.utf8))
        XCTAssertThrowsError(try feed.validated())
    }

    func testRejectsUnknownVersionsAndFeedAllowRules() throws {
        var state = Snapshot()
        state.schemaVersion = 2
        XCTAssertThrowsError(try DirectoryPlan(snapshot: state))
        var feed = ReputationFeed(source: "Test", updatedAt: Date(), rules: [])
        feed.schemaVersion = 2
        XCTAssertThrowsError(try feed.validated())
        feed.schemaVersion = 1
        feed.rules = [try NumberRule(number: "2125550100", action: .allow, label: "Trusted")]
        XCTAssertThrowsError(try feed.validated())
    }

    func testDecodingDoesNotBypassValidation() throws {
        let json = """
        {"schemaVersion":1,"source":"Test","updatedAt":"2026-11-28T00:00:00Z","rules":[
          {"number":"911","action":"block","label":"Invalid"}
        ]}
        """
        let feed = try PeaceCallJSON.decoder().decode(ReputationFeed.self, from: Data(json.utf8))
        XCTAssertThrowsError(try feed.validated())
    }

    func testLabelValidation() throws {
        XCTAssertEqual(try NumberRule(number: "2125550100", action: .identify, label: "  Delivery  ").label, "Delivery")
        for label in [" ", String(repeating: "x", count: 61), "Bad\nLabel", "Bad\tLabel"] {
            XCTAssertThrowsError(try NumberRule(number: "2125550100", action: .identify, label: label))
        }
    }

    func testReportDoesNotAutomaticallyBlock() throws {
        var state = Snapshot()
        state.reports.append(try LocalReport(number: "2125550100", reason: .robocall))
        XCTAssertTrue(try DirectoryPlan(snapshot: state).blocked.isEmpty)
    }

    func testSnapshotRoundTripPreservesRulesAndReports() throws {
        var state = Snapshot()
        state.setRule(try NumberRule(number: "2125550100", action: .block, label: "Unwanted"))
        state.reports = [try LocalReport(number: "4165550100", reason: .scam, createdAt: Date(timeIntervalSince1970: 1_800_000_000))]
        let data = try PeaceCallJSON.encoder().encode(state)
        let decoded = try PeaceCallJSON.decoder().decode(Snapshot.self, from: data).validated()
        XCTAssertEqual(decoded, state)
    }

    func testEmptySnapshotDoesNotBlockAnything() throws {
        let plan = try DirectoryPlan(snapshot: Snapshot())
        XCTAssertTrue(plan.blocked.isEmpty)
        XCTAssertTrue(plan.identified.isEmpty)
    }
}
