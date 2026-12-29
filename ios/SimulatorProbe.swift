#if targetEnvironment(simulator)
import Foundation
import WebKit

@MainActor
enum SimulatorProbe {
    static func run(_ page:WKWebView,stage:String) async {
        let js = #"""
        const get=s=>document.querySelector(s)
        const sleep=ms=>new Promise(r=>setTimeout(r,ms))
        async function until(check,label){
          for(let i=0;i<160;i++){if(check())return;await sleep(200)}
          throw Error(label+' | '+document.body.innerText.slice(-450))
        }
        async function tap(s){
          await until(()=>get(s)&&!get(s).disabled,s)
          get(s).click()
        }
        async function auth(){
          await until(()=>get('dialog input[type=password]'),'passphrase')
          document.querySelectorAll('input[type=password]').forEach(x=>x.value='Offline test 17')
          await tap('dialog form button.primary')
        }
        try{
          if(!isSecureContext||!crypto.subtle)throw Error('No Web Crypto')
          let blocked=false
          let csp=false
          document.addEventListener('securitypolicyviolation',e=>{if(e.effectiveDirective==='connect-src') csp=true})
          try{await fetch('https://monktelegramov.github.io/offday/',{mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer'})}catch{blocked=true}
          await until(()=>csp,'external connection was not rejected by the policy')
          if(!blocked)throw Error('External request allowed')
          if(stage==='import'){
            await tap('.hero button')
            await until(()=>document.body.innerText.includes('Ресурсы приложения доступны'),'resources')
            const summary=get('.audit small').textContent
            await tap('dialog .modalhead button')
            await tap('.ticket')
            await until(()=>get('.preview img')?.naturalWidth>100,'demo ticket')
            await tap('dialog .modalhead button')
            await tap('.add')
            await auth()
            await until(()=>get('input[type=file]'),'editor')
            const file=new File([await (await fetch('./vendor/demo.png')).blob()],'OfflineTicket.png',{type:'image/png'})
            const dt=new DataTransfer()
            dt.items.add(file)
            const input=get('input[type=file]')
            input.files=dt.files
            input.dispatchEvent(new Event('change',{bubbles:true}))
            await until(()=>get('.preview img')?.naturalWidth>100,'import')
            await tap('dialog input[type=checkbox]:required')
            await tap('dialog form button.primary')
            await until(()=>!get('dialog')&&get('.eventOpen')?.textContent.includes('OfflineTicket'),'save')
            return 'PASS import '+summary
          }
          await tap('.locked button.primary')
          await auth()
          await tap('.eventOpen')
          await until(()=>get('.preview img')?.naturalWidth>100&&document.body.innerText.includes('OfflineTicket.png'),'original')
          return 'PASS unlock '+get('.preview img').naturalWidth+' pixels'
        }catch(e){return 'FAIL '+e+' | '+document.body.innerText.slice(-500)}
        """#
        var result="FAIL no result"
        do {
            let value=try await page.callAsyncJavaScript(js,arguments:["stage":stage],in:nil,contentWorld:.page)
            result=value as? String ?? result
        }catch{result="FAIL "+error.localizedDescription}
        let output=FileManager.default.urls(for:.documentDirectory,in:.userDomainMask)[0].appendingPathComponent("result-"+stage)
        try? result.write(to:output,atomically:true,encoding:.utf8)
    }
}
#endif
