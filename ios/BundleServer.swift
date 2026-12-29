import Foundation
import Network

/// A random, loopback-only origin keeps Web Crypto, module workers and WASM available.
/// Only enumerated application resources are served. The encrypted vault is elsewhere.
final class BundleServer {
    private let queue = DispatchQueue(label: "offday.assets")
    private let prefix = "/" + UUID().uuidString + "/"
    private var listener: NWListener?
    private var clients: [UUID:NWConnection] = [:]
    private let assets: [String:URL]
    private(set) var entry: URL?

    init() throws {
        let base = Bundle.main.resourceURL!.appendingPathComponent("Web")
        let inventory = try String(contentsOf: base.appendingPathComponent("inventory"), encoding: .utf8)
        var files = [String:URL]()
        for name in inventory.split(separator:"\n").map(String.init) {
            files[name] = base.appendingPathComponent(name)
        }
        assets = files
    }

    func audit() -> String {
        let missing = assets.values.filter { url in
            guard let stream = InputStream(url:url) else { return true }
            stream.open()
            defer { stream.close() }
            var byte: UInt8 = 0
            return stream.read(&byte,maxLength:1) != 1
        }
        return "\(assets.count),\(missing.count)"
    }

    func start(onReady: @escaping (URL?) -> Void) throws {
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = .hostPort(host: .ipv4(IPv4Address("127.0.0.1")!), port: .any)
        let l = try NWListener(using:params)
        listener = l
        l.stateUpdateHandler = { [weak self] state in
            guard let self = self else { return }
            switch state {
            case .ready:
                guard let port = self.listener?.port?.rawValue else { return }
                let target = URL(string:"http://127.0.0.1:\(port)\(self.prefix)index.html")
                self.entry = target
                DispatchQueue.main.async { onReady(target) }
            case .failed:
                DispatchQueue.main.async { onReady(nil) }
            default: break
            }
        }
        l.newConnectionHandler = { [weak self] connection in
            guard let self = self, self.clients.count < 64 else { connection.cancel();return }
            let id=UUID()
            self.clients[id]=connection
            connection.start(queue:self.queue)
            self.queue.asyncAfter(deadline:.now()+20) { [weak self] in
                self?.clients.removeValue(forKey:id)?.cancel()
            }
            self.receive(connection,id,Data())
        }
        l.start(queue:queue)
    }

    private func receive(_ c:NWConnection,_ id:UUID,_ prior:Data) {
        c.receive(minimumIncompleteLength:1,maximumLength:16384) { [weak self] chunk,_,end,error in
            guard let self=self else {c.cancel();return}
            var data=prior
            if let chunk=chunk {data.append(chunk)}
            guard error==nil, data.count<=32768 else {self.finish(id);return}
            guard let header=String(data:data,encoding:.utf8),header.contains("\r\n\r\n") else {
                if end {self.finish(id)} else { self.receive(c,id,data) }
                return
            }
            let lines=header.components(separatedBy:"\r\n")
            let first=lines[0].split(separator:" ")
            guard let port=self.entry?.port,
                  lines.contains(where:{$0.lowercased()=="host: 127.0.0.1:\(port)"}),
                  first.count==3,first[0]=="GET",first[1].hasPrefix(self.prefix),
                  let path=String(first[1].dropFirst(self.prefix.count)).components(separatedBy:"?")[0].removingPercentEncoding,
                  let file=self.assets[path],let content=try? Data(contentsOf:file,options:.mappedIfSafe) else {
                self.send(c,id,"404 Not Found","text/plain",Data());return
            }
            let types=["js":"text/javascript","mjs":"text/javascript","html":"text/html; charset=utf-8",
                       "css":"text/css","wasm":"application/wasm","woff2":"font/woff2","png":"image/png",
                       "svg":"image/svg+xml","json":"application/json","webmanifest":"application/manifest+json"]
            self.send(c,id,"200 OK",types[file.pathExtension] ?? "application/octet-stream",content)
        }
    }
    private func send(_ c:NWConnection,_ id:UUID,_ status:String,_ type:String,_ content:Data){
        let header="HTTP/1.1 \(status)\r\nContent-Type: \(type)\r\nContent-Length: \(content.count)\r\nCache-Control: no-store\r\nConnection: close\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\n\r\n"
        var bytes=Data(header.utf8)
        bytes.append(content)
        c.send(content:bytes,completion:.contentProcessed { [weak self] _ in self?.finish(id) })
    }
    private func finish(_ id:UUID) {clients.removeValue(forKey:id)?.cancel()}
    deinit { listener?.cancel() }
}
