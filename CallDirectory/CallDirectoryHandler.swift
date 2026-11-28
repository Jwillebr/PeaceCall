import CallKit

final class CallDirectoryHandler: CXCallDirectoryProvider {
    override func beginRequest(with context: CXCallDirectoryExtensionContext) {
        do {
            // Load and validate everything before modifying the system's existing list.
            let plan = try DirectoryPlan(snapshot: SharedStore.load())
            if context.isIncremental {
                context.removeAllBlockingEntries()
                context.removeAllIdentificationEntries()
            }
            for number in plan.blocked {
                context.addBlockingEntry(withNextSequentialPhoneNumber: number)
            }
            for caller in plan.identified {
                context.addIdentificationEntry(withNextSequentialPhoneNumber: caller.number, label: caller.label)
            }
            context.completeRequest()
        } catch {
            context.cancelRequest(withError: error)
        }
    }
}
