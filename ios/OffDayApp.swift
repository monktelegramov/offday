import SwiftUI
import WebKit
import UIKit

@main
struct OffDayApp: App {
    @Environment(\.scenePhase) private var phase
    var body: some Scene {
        WindowGroup {
            ZStack {
                Browser()
                if phase != .active {
                    Color(.systemBackground).ignoresSafeArea()
                    Image(systemName:"lock.shield").font(.system(size:50)).foregroundStyle(.blue)
                }
            }
        }
    }
}

private struct Browser: UIViewControllerRepresentable {
    func makeUIViewController(context:Context) -> Host { Host() }
    func updateUIViewController(_ controller:Host,context:Context) {}
}

final class Host: UIViewController, WKNavigationDelegate, WKUIDelegate, UIDocumentPickerDelegate {
    private let vault=Vault()
    private var server:BundleServer?
    private var page:WKWebView?
    private var bytes=Data()
    private var wanted=0
    private var exportURL:URL?
    private let temp=FileManager.default.temporaryDirectory.appendingPathComponent("OffDayExport",isDirectory:true)
    private let notice=UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        notice.text="БезСети · Загрузка…"
        notice.textAlignment = .center
        notice.numberOfLines=0
        notice.frame=view.bounds
        notice.autoresizingMask=[.flexibleWidth,.flexibleHeight]
        view.addSubview(notice)
        cleanup()
        do {
            let server=try BundleServer()
            self.server=server
            try server.start { [weak self] url in
                guard let self=self,let url=url else {self?.fail();return}
                self.load(url)
            }
        } catch { fail() }
    }

    private func fail() {
        page?.removeFromSuperview()
        notice.text="Не удалось открыть встроенные файлы.\nПерезапустите приложение."
    }
    private func load(_ url:URL) {
        guard let port=url.port else {fail();return}
        // Block remote HTTP(S) and socket resources before a request leaves WebKit.
        let rules:[[String:Any]]=[
            ["trigger":["url-filter":"^https?://"], "action":["type":"block"]],
            ["trigger":["url-filter":"^wss?://"], "action":["type":"block"]],
            ["trigger":["url-filter":"^http://127[.]0[.]0[.]1:\(port)/"], "action":["type":"ignore-previous-rules"]]
        ]
        guard let raw=try? JSONSerialization.data(withJSONObject:rules),let json=String(data:raw,encoding:.utf8) else {fail();return}
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier:"offday-private",
             encodedContentRuleList:json) { [weak self] rules,error in
            guard let self=self,let rules=rules else {self?.fail();return}
            let config=WKWebViewConfiguration()
            config.websiteDataStore = .nonPersistent()
            config.userContentController.add(rules)
            let dark=UserDefaults.standard.bool(forKey:"dark") ? "1":"0"
            let large=UserDefaults.standard.bool(forKey:"large") ? "1":"0"
            let restore="localStorage.setItem('offday-dark','\(dark)');localStorage.setItem('offday-large','\(large)')"
            config.userContentController.addUserScript(WKUserScript(source:restore,injectionTime:.atDocumentStart,forMainFrameOnly:true))
            self.vault.origin=url
            config.userContentController.addScriptMessageHandler(self.vault,contentWorld:.page,name:"vault")
            let w=WKWebView(frame:.zero,configuration:config)
            self.page=w
            w.navigationDelegate=self
            w.uiDelegate=self
            w.scrollView.contentInsetAdjustmentBehavior = .never
            w.allowsLinkPreview=false
            self.view.addSubview(w)
            w.translatesAutoresizingMaskIntoConstraints=false
            let safe=self.view.safeAreaLayoutGuide
            NSLayoutConstraint.activate([w.topAnchor.constraint(equalTo:safe.topAnchor),w.bottomAnchor.constraint(equalTo:safe.bottomAnchor),
                w.leadingAnchor.constraint(equalTo:safe.leadingAnchor),w.trailingAnchor.constraint(equalTo:safe.trailingAnchor)])
            w.load(URLRequest(url:url))
        }
    }
    func webView(_ webView:WKWebView, decidePolicyFor navigationAction:WKNavigationAction, decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
        guard let entry=server?.entry,navigationAction.request.url==entry,navigationAction.targetFrame?.isMainFrame==true
        else {decisionHandler(.cancel);return}
        decisionHandler(.allow)
    }
    func webView(_ webView:WKWebView, didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){fail()}
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView){
        if let entry=server?.entry {webView.load(URLRequest(url:entry))}
    }

    func webView(_ webView:WKWebView, runJavaScriptAlertPanelWithMessage message:String,
                 initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping ()->Void){
        let alert=UIAlertController(title:"БезСети",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"ОК",style:.default){_ in completionHandler()})
        present(alert,animated:true)
    }
    func webView(_ webView:WKWebView, runJavaScriptConfirmPanelWithMessage message:String,
                 initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping (Bool)->Void){
        let alert=UIAlertController(title:"БезСети",message:message,preferredStyle:.alert)
        alert.addAction(UIAlertAction(title:"Отмена",style:.cancel){_ in completionHandler(false)})
        alert.addAction(UIAlertAction(title:"Продолжить",style:.default){_ in completionHandler(true)})
        present(alert,animated:true)
    }
    func webView(_ webView:WKWebView,runJavaScriptTextInputPanelWithPrompt prompt:String,defaultText:String?,
                 initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping (String?)->Void){
        guard let server=server,let url=server.entry,frame.isMainFrame,frame.request.url==url,webView.url==url else {completionHandler(nil);return}
        let value=defaultText ?? ""
        switch prompt {
        case "offday:audit":completionHandler(server.audit());return
        case "offday:print":
            let printController=UIPrintInteractionController.shared
            printController.printFormatter=webView.viewPrintFormatter()
            printController.present(animated:true,completionHandler:nil)
        case "offday:begin":
            guard let n=Int(value),n>0,n<=49*1024*1024 else {completionHandler(nil);return}
            bytes=Data();wanted=n
        case "offday:part":
            guard value.count<=65536,let part=Data(base64Encoded:value),bytes.count+part.count<=wanted else {completionHandler(nil);return}
            bytes.append(part)
        case "offday:save":
            defer {bytes=Data();wanted=0}
            let name=(value as NSString).lastPathComponent
            guard wanted>0,bytes.count==wanted,!name.isEmpty,name != ".",name != ".." else {completionHandler(nil);return}
            do {
                try FileManager.default.createDirectory(at:temp,withIntermediateDirectories:true)
                let file=temp.appendingPathComponent(name)
                try bytes.write(to:file,options:[.atomic,.completeFileProtection])
                exportURL=file
                let picker=UIDocumentPickerViewController(forExporting:[file],asCopy:true)
                picker.delegate=self
                present(picker,animated:true)
            } catch {cleanup();completionHandler(nil);return}
        default:completionHandler(nil);return
        }
        completionHandler("ok")
    }
    private func cleanup(){try? FileManager.default.removeItem(at:temp);exportURL=nil}
    func documentPickerWasCancelled(_ controller:UIDocumentPickerViewController){cleanup()}
    func documentPicker(_ controller:UIDocumentPickerViewController,didPickDocumentsAt urls:[URL]){cleanup()}
    #if targetEnvironment(simulator)
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!){
        if let stage=ProcessInfo.processInfo.environment["OFFDAY_TEST"] {
            Task { await SimulatorProbe.run(webView,stage:stage) }
        }
    }
    #endif
}
