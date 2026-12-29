import Foundation
import WebKit

/// Encrypted web-format bytes, prefixed by a 36-byte revision UUID.
final class Vault: NSObject, WKScriptMessageHandlerWithReply {
    var origin: URL?
    private let queue=DispatchQueue(label:"offday.vault")
    private var buffer=Data()
    private var expected=0
    private var cursor=0
    private let limit=49*1024*1024
    private enum Issue: Error {case invalid, conflict}

    func userContentController(_ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let origin=origin,
              message.frameInfo.request.url==origin,
              let body=message.body as? [String:String], let op=body["op"], let value=body["value"]
        else {replyHandler(nil,"Нет доступа");return}
        queue.async {
            do {
                let result=try self.operation(op,value)
                DispatchQueue.main.async {replyHandler(result,nil)}
            }catch {
                DispatchQueue.main.async {replyHandler(nil,"Ошибка хранилища. Проверьте место и откройте приложение заново.")}
            }
        }
    }

    private func operation(_ op:String,_ value:String) throws -> String {
        if op=="appearance" {
            UserDefaults.standard.set(value.hasPrefix("1"),forKey:"dark")
            UserDefaults.standard.set(value.hasSuffix("1"),forKey:"large")
            return ""
        }
        let fm=FileManager.default
        var folder=try fm.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:true).appendingPathComponent("OffDay",isDirectory:true)
        try fm.createDirectory(at:folder,withIntermediateDirectories:true)
        var flags=URLResourceValues()
        flags.isExcludedFromBackup=true
        try folder.setResourceValues(flags)
        let url=folder.appendingPathComponent("vault.bin")
        switch op {
        case "read":
            if !fm.fileExists(atPath:url.path){return ""}
            buffer=try Data(contentsOf:url,options:.mappedIfSafe)
            guard buffer.count>36, buffer.count<=limit+36, let revision=String(data:buffer.prefix(36),encoding:.utf8),
                  UUID(uuidString:revision) != nil else {throw Issue.invalid}
            cursor=36
            return revision+":"+String(buffer.count-36)
        case "next":
            let end=min(buffer.count,cursor+192*1024)
            guard end>cursor else {throw Issue.invalid}
            defer {cursor=end}
            return buffer[cursor..<end].base64EncodedString()
        case "start":
            guard let n=Int(value),n>0,n<=limit else {throw Issue.invalid}
            buffer=Data();expected=n
        case "append":
            guard value.count<300000,let part=Data(base64Encoded:value),buffer.count+part.count<=expected else {throw Issue.invalid}
            buffer.append(part)
        case "commit","erase":
            if fm.fileExists(atPath:url.path){
                let file=try FileHandle(forReadingFrom:url)
                defer {try? file.close()}
                guard try file.read(upToCount:36)==Data(value.utf8) else {throw Issue.conflict}
            } else if !value.isEmpty {throw Issue.conflict}
            if op=="erase" {try fm.removeItem(at:url);return ""}
            guard buffer.count==expected, expected>0, buffer.starts(with:Data("OFFDAY01".utf8)) else {throw Issue.invalid}
            let revision=UUID().uuidString
            var output=Data(revision.utf8)
            output.append(buffer)
            try output.write(to:url,options:[.atomic,.completeFileProtection])
            return revision
        case "close":
            buffer=Data();expected=0;cursor=0
        default:throw Issue.invalid
        }
        return ""
    }
}
