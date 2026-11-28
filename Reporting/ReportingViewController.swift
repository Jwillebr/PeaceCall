import UIKit
import IdentityLookup
import IdentityLookupUI

/// Optional target: enable only after deploying and verifying your own report receiver.
final class ReportingViewController: ILClassificationUIExtensionViewController {
    private let reason = UISegmentedControl(items: ["Robocall", "Scam", "Marketing", "Other"])
    private let alsoBlock = UISwitch()
    private let consent = UISwitch()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        reason.selectedSegmentIndex = 0
        let title = UILabel()
        title.text = "Report an unwanted call"
        title.font = .preferredFont(forTextStyle: .title2)
        title.adjustsFontForContentSizeCategory = true
        let detail = UILabel()
        detail.numberOfLines = 0
        detail.font = .preferredFont(forTextStyle: .body)
        detail.adjustsFontForContentSizeCategory = true
        let endpoint = Self.endpoint
        detail.text = "When you tap Done, iOS sends the selected communication details and your reason to \(endpoint?.host ?? "an unconfigured destination"). Caller ID may be spoofed. A report is not proof of wrongdoing."
        let stack = UIStackView(arrangedSubviews: [title, detail, reason,
            row("Also block this sender in iPhone settings", toggle: alsoBlock),
            row("I agree to send this report", toggle: consent)])
        stack.axis = .vertical
        stack.spacing = 24
        stack.translatesAutoresizingMaskIntoConstraints = false
        let scroll = UIScrollView()
        scroll.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(scroll)
        scroll.addSubview(stack)
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            scroll.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            scroll.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor),
            stack.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 24),
            stack.leadingAnchor.constraint(equalTo: scroll.contentLayoutGuide.leadingAnchor, constant: 20),
            stack.trailingAnchor.constraint(equalTo: scroll.contentLayoutGuide.trailingAnchor, constant: -20),
            stack.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -24),
            stack.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor, constant: -40)
        ])
        consent.addTarget(self, action: #selector(consentChanged), for: .valueChanged)
        consent.isEnabled = endpoint != nil
    }

    override func prepare(for request: ILClassificationRequest) {
        loadViewIfNeeded()
        consent.isOn = false
        alsoBlock.isOn = false
        reason.selectedSegmentIndex = 0
        extensionContext.isReadyForClassificationResponse = false
    }

    override func classificationResponse(for request: ILClassificationRequest) -> ILClassificationResponse {
        guard consent.isOn, Self.endpoint != nil else { return ILClassificationResponse(action: .none) }
        let response = ILClassificationResponse(action: alsoBlock.isOn ? .reportJunkAndBlockSender : .reportJunk)
        response.userInfo = ["schemaVersion": 1,
                             "reason": reason.titleForSegment(at: reason.selectedSegmentIndex) ?? "Other",
                             "consentVersion": "1"]
        return response
    }

    @objc private func consentChanged() {
        extensionContext.isReadyForClassificationResponse = consent.isOn && Self.endpoint != nil
    }

    private static var endpoint: URL? {
        guard let ext = Bundle.main.infoDictionary?["NSExtension"] as? [String: Any],
              let attributes = ext["NSExtensionAttributes"] as? [String: Any],
              let raw = attributes["ILClassificationExtensionNetworkReportDestination"] as? String,
              let url = URL(string: raw), url.scheme == "https", url.host != nil else { return nil }
        return url
    }

    private func row(_ text: String, toggle: UISwitch) -> UIView {
        let label = UILabel()
        label.text = text
        label.numberOfLines = 0
        label.font = .preferredFont(forTextStyle: .body)
        label.adjustsFontForContentSizeCategory = true
        toggle.accessibilityLabel = text
        toggle.setContentHuggingPriority(.required, for: .horizontal)
        let row = UIStackView(arrangedSubviews: [label, toggle])
        row.spacing = 12
        row.alignment = .center
        return row
    }
}
