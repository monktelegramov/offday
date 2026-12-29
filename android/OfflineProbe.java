package io.github.monktelegramov.offday.test;

import android.app.*;
import android.content.*;
import android.os.*;
import android.view.*;
import android.webkit.WebView;
import java.util.concurrent.*;

/** CI-only Android instrumentation. Neither the probe nor its fixtures ship in the app. */
public final class OfflineProbe extends Instrumentation {
    private String stage;
    private WebView page;
    @Override public void onCreate(Bundle args) { super.onCreate(args); stage=args.getString("stage"); start(); }
    private WebView find(View v){
        if (v instanceof WebView) return (WebView)v;
        if (v instanceof ViewGroup) {
            ViewGroup g=(ViewGroup)v;
            for(int i=0;i<g.getChildCount();i++){
                WebView w=find(g.getChildAt(i));
                if(w!=null)return w;
            }
        }
        return null;
    }
    private String js(String code) throws Exception {
        ArrayBlockingQueue<String> value=new ArrayBlockingQueue<>(1);
        runOnMainSync(()->page.evaluateJavascript(code,v->value.offer(String.valueOf(v))));
        String result=value.poll(15,TimeUnit.SECONDS);
        if(result==null)throw new Exception("WebView timeout");
        return result;
    }
    private void expect(String condition) throws Exception {
        for(int i=0;i<45;i++){
            if("true".equals(js("!!("+condition+")")))return;
            Thread.sleep(500);
        }
        throw new Exception(condition+" | "+js("document.body.innerText.slice(-500)"));
    }
    private void click(String selector) throws Exception {
        String elem="document.querySelector('"+selector+"')";
        expect(elem+" && !"+elem+".disabled");
        js(elem+".click()");
    }
    private void enter() throws Exception {
        expect("document.querySelector('dialog input[type=password]')");
        js("for(const el of document.querySelectorAll('input[type=password]')) el.value='synthetic test 42';");
        click("dialog form button.primary");
    }
    private void capture(String name) throws Exception {
        Thread.sleep(2500);
        try(ParcelFileDescriptor.AutoCloseInputStream pipe=new ParcelFileDescriptor.AutoCloseInputStream(
            getUiAutomation().executeShellCommand("screencap -p /sdcard/"+name+".png"))){
            while(pipe.read()!=-1) { }
        }
    }
    @Override public void onStart() {
        Bundle b=new Bundle();
        try{
            Intent intent=new Intent().setClassName("io.github.monktelegramov.offday","io.github.monktelegramov.offday.MainActivity");
            Activity a=startActivitySync(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            runOnMainSync(()->page=find(a.getWindow().getDecorView()));
            if("import".equals(stage)){
                expect("document.querySelector('.demo')");
                capture("start");
                click(".hero button");
                expect("document.body.innerText.includes('Ресурсы приложения доступны')");
                capture("resources");
                click("dialog .modalhead button");
                click(".ticket");
                expect("document.querySelector('.preview img')?.naturalWidth>100");
                capture("demo");
                click("dialog .modalhead button");
                click(".add");
                enter();
                expect("document.querySelector('input[type=file]')");
                js("fetch('./vendor/demo.png').then(r=>r.blob()).then(blob=>{const dt=new DataTransfer(); dt.items.add(new File([blob],'OfflineTicket.png',{type:'image/png'})); const el=document.querySelector('input[type=file]');el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}))})");
                expect("document.querySelector('.preview img')?.naturalWidth>100");
                capture("import");
                click("dialog input[type=checkbox]:required");
                click("dialog form button.primary");
                expect("!document.querySelector('dialog') && document.body.innerText.includes('OfflineTicket')");
                capture("saved");
            }else{
                click(".locked button.primary");
                enter();
                click(".eventOpen");
                expect("document.querySelector('.preview img')?.naturalWidth>100 && document.body.innerText.includes('OfflineTicket.png')");
                capture("reopened");
            }
            b.putString("stream","OFFLINE_PASS_"+stage+"\n");
            finish(Activity.RESULT_OK,b);
        }catch(Throwable t){
            try{capture("error");}catch(Throwable ignored){}
            b.putString("stream","OFFLINE_FAILURE "+stage+": "+t.toString()+"\n");
            finish(Activity.RESULT_CANCELED,b);
        }
    }
}
