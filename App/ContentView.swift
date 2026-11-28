import SwiftUI
import UniformTypeIdentifiers

struct ReportExport: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    var data: Data
    init(reports: [LocalReport]) throws { data = try PeaceCallJSON.encoder().encode(reports) }
    init(configuration: ReadConfiguration) throws { data = configuration.file.regularFileContents ?? Data() }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

struct ContentView: View {
    @EnvironmentObject private var model: PeaceCallModel
    @Environment(\.scenePhase) private var scenePhase
    @State private var editor: EditorMode?
    @State private var importing = false
    @State private var pendingFeed: ReputationFeed?
    @State private var export: ReportExport?
    @State private var exporting = false
    @State private var confirmErase = false

    var body: some View {
        TabView {
            protection.tabItem { Label("Protection", systemImage: "shield.lefthalf.filled") }
            numbers.tabItem { Label("My numbers", systemImage: "phone.badge.checkmark") }
            reports.tabItem { Label("Reports", systemImage: "text.bubble") }
        }
        .tint(.teal)
        .task { await model.refresh() }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { Task { await model.refresh() } }
        }
        .sheet(item: $editor) { mode in NumberEditor(mode: mode).environmentObject(model) }
        .alert("Peace Call", isPresented: Binding(get: { model.errorMessage != nil }, set: { if !$0 { model.errorMessage = nil } })) {
            Button("OK") { model.errorMessage = nil }
        } message: { Text(model.errorMessage ?? "") }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.json]) { result in importFeed(result) }
        .confirmationDialog("Replace reputation list?", isPresented: Binding(get: { pendingFeed != nil }, set: { if !$0 { pendingFeed = nil } }), titleVisibility: .visible) {
            Button("Import reviewed list") {
                if let feed = pendingFeed { Task { await model.commit { $0.feed = feed } } }
                pendingFeed = nil
            }
            Button("Cancel", role: .cancel) { pendingFeed = nil }
        } message: {
            if let feed = pendingFeed {
                Text("\(feed.source): \(feed.rules.filter { $0.action == .block }.count) blocking entries, \(feed.rules.filter { $0.action == .identify }.count) labels. Updated \(feed.updatedAt.formatted(date: .abbreviated, time: .omitted)). Only import a source you trust. Personal choices take priority. This replaces the previous imported list.")
            }
        }
        .fileExporter(isPresented: $exporting, document: export, contentType: .json, defaultFilename: "PeaceCall-private-reports") { result in
            if case .failure(let error) = result { model.errorMessage = error.localizedDescription }
        }
        .confirmationDialog("Delete all saved local reports?", isPresented: $confirmErase, titleVisibility: .visible) {
            Button("Delete local reports", role: .destructive) { Task { await model.commit { $0.reports = [] } } }
        } message: { Text("Blocking rules remain. Previously exported files are separate copies.") }
    }

    private var protection: some View {
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 14) {
                        Image(systemName: model.enabled ? "shield.lefthalf.filled" : "shield")
                            .font(.system(size: 48)).foregroundStyle(.teal).accessibilityHidden(true)
                        Text("Your phone.\nYour peace.").font(.largeTitle.bold())
                        Text(model.status).font(.headline)
                        Text("Known numbers are checked by iOS, even when Peace Call is closed.")
                            .foregroundStyle(.secondary)
                    }.padding(.vertical, 12)
                    Button("Open Call Blocking Settings", action: model.openSettings)
                    Button { Task { await model.refresh() } } label: {
                        Label(model.busy ? "Updating…" : "Refresh protection", systemImage: "arrow.clockwise")
                    }.disabled(model.busy)
                }
                Section("Configured list") {
                    LabeledContent("Numbers to block", value: "\(model.plan?.blocked.count ?? 0)")
                    LabeledContent("Caller labels", value: "\(model.plan?.identified.count ?? 0)")
                    Text("These are list entries, not counts of calls blocked. iOS does not provide this app with a log of blocked cellular calls.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Section("Reputation source") {
                    if let feed = model.snapshot.feed {
                        LabeledContent("Source", value: feed.source)
                        LabeledContent("Updated", value: feed.updatedAt.formatted(date: .abbreviated, time: .omitted))
                        Button("Remove imported list", role: .destructive) { Task { await model.commit { $0.feed = nil } } }
                            .disabled(!canEdit)
                    } else {
                        Text("No reputation list installed")
                        Text("Add individual numbers or import a trusted list to begin blocking. New or spoofed numbers may still get through.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                    Button("Import reputation JSON") { importing = true }.disabled(!canEdit)
                }
                Section("How protection works") {
                    Text("Designed to work at the iPhone level without a carrier subscription. Enable Peace Call under Settings → Apps → Phone → Call Blocking & Identification. Test your carrier and SIM configuration before relying on coverage.")
                    Text("This version matches exact phone numbers. It does not analyze call audio, identify every scam, or block hidden caller IDs. An allow choice removes Peace Call’s rule for that number; it cannot override your carrier, iPhone settings, or another blocking app.")
                    Text("Your numbers and reports stay on this device unless you export them. No contacts, microphone access, or account required.")
                }.font(.footnote).foregroundStyle(.secondary)
            }.navigationTitle("Peace Call")
        }
    }

    private var numbers: some View {
        NavigationStack {
            List {
                Section {
                    Button { editor = .rule } label: { Label("Add a number", systemImage: "plus.circle.fill") }
                        .disabled(!canEdit)
                    Text("Use 10 digits for U.S./Canada, or + and the country code for other countries.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Section("Personal choices") {
                    if model.snapshot.personalRules.isEmpty {
                        ContentUnavailableView("A quieter phone starts here", systemImage: "phone", description: Text("Add a number to block it, label it, or exempt it from Peace Call’s imported list."))
                    }
                    ForEach(model.snapshot.personalRules) { rule in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(rule.number).font(.headline).textSelection(.enabled)
                            Text("\(rule.action.title) · \(rule.label)").font(.subheadline).foregroundStyle(.secondary)
                        }
                        .swipeActions {
                            Button("Remove", role: .destructive) {
                                Task { await model.commit { $0.personalRules.removeAll { $0.number == rule.number } } }
                            }.disabled(!canEdit)
                        }
                    }
                }
                Section {
                    Text("Removing a personal choice restores any matching imported rule. To exempt an imported number, add it with ‘Allow in Peace Call’.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }.navigationTitle("My numbers")
        }
    }

    private var reports: some View {
        NavigationStack {
            List {
                Section {
                    Button { editor = .report } label: { Label("Record an unwanted call", systemImage: "plus.bubble") }
                        .disabled(!canEdit)
                    Text("Local reports are private notes. They are not sent to a carrier, regulator, or shared reputation service. Exporting lets you choose where to share a copy.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Section("Saved on this device") {
                    if model.snapshot.reports.isEmpty {
                        ContentUnavailableView("No saved reports", systemImage: "text.bubble", description: Text("Record an unwanted number and optionally block future calls from it."))
                    }
                    ForEach(model.snapshot.reports.reversed()) { report in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(report.number).font(.headline).textSelection(.enabled)
                            Text(report.reason.rawValue).foregroundStyle(.secondary)
                            Text(report.createdAt.formatted()).font(.caption).foregroundStyle(.secondary)
                        }
                        .swipeActions {
                            Button("Delete", role: .destructive) { Task { await model.commit { $0.reports.removeAll { $0.id == report.id } } } }
                                .disabled(!canEdit)
                        }
                    }
                }
                if !model.snapshot.reports.isEmpty {
                    Section {
                        Button("Export private reports…") {
                            do { export = try ReportExport(reports: model.snapshot.reports); exporting = true }
                            catch { model.errorMessage = error.localizedDescription }
                        }.disabled(!canEdit)
                        Button("Delete all local reports", role: .destructive) { confirmErase = true }.disabled(!canEdit)
                    }
                }
            }.navigationTitle("Reports")
        }
    }

    private var canEdit: Bool { model.loaded && !model.busy }

    private func importFeed(_ result: Result<URL, Error>) {
        do {
            let url = try result.get()
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            let size = try url.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
            guard size <= 10_000_000 else { throw PeaceCallError.tooManyEntries }
            let data = try Data(contentsOf: url)
            guard data.count <= 10_000_000 else { throw PeaceCallError.tooManyEntries }
            pendingFeed = try PeaceCallJSON.decoder().decode(ReputationFeed.self, from: data).validated()
        } catch { model.errorMessage = error.localizedDescription }
    }
}

enum EditorMode: String, Identifiable {
    case rule, report
    var id: String { rawValue }
}

struct NumberEditor: View {
    let mode: EditorMode
    @EnvironmentObject private var model: PeaceCallModel
    @Environment(\.dismiss) private var dismiss
    @State private var number = ""
    @State private var label = "Unwanted caller"
    @State private var action: RuleAction = .block
    @State private var reason: ReportReason = .robocall
    @State private var block = false
    @State private var validationError: String?

    var body: some View {
        NavigationStack {
            Form {
                Section("Phone number") {
                    TextField("(212) 555-0100 or +44…", text: $number).keyboardType(.phonePad)
                        .textContentType(.telephoneNumber).accessibilityLabel("Phone number")
                }
                if mode == .rule {
                    Picker("Action", selection: $action) { ForEach(RuleAction.allCases) { Text($0.title).tag($0) } }
                    TextField("Caller label", text: $label)
                } else {
                    Picker("Reason", selection: $reason) { ForEach(ReportReason.allCases) { Text($0.rawValue).tag($0) } }
                    Toggle("Also block this number", isOn: $block)
                    Text("Saved only on this device. Blocking applies after iOS loads the updated list. Caller ID can be spoofed; a report is not proof that the number’s owner made the call.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                if let validationError { Text(validationError).foregroundStyle(.red) }
            }
            .navigationTitle(mode == .rule ? "Add a number" : "Record a call")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Save", action: save).disabled(number.isEmpty || model.busy || !model.loaded) }
            }
        }
    }

    private func save() {
        do {
            if mode == .rule {
                let rule = try NumberRule(number: number, action: action, label: label)
                dismiss()
                Task { await model.commit { $0.setRule(rule) } }
            } else {
                let report = try LocalReport(number: number, reason: reason)
                let rule = try NumberRule(number: number, action: .block, label: reason.rawValue)
                let shouldBlock = block
                dismiss()
                Task {
                    await model.commit {
                        $0.reports.append(report)
                        if shouldBlock { $0.setRule(rule) }
                    }
                }
            }
        } catch { validationError = error.localizedDescription }
    }
}
