"""Black-box checks against the installed package in an offline Android emulator."""
from pathlib import Path
import subprocess as sp
import re
import time
import xml.etree.ElementTree as ET

package='io.github.monktelegramov.offday'
out=Path('/tmp/evidence')
def adb(*args):
    return sp.check_output(['adb', *map(str,args)],timeout=35)
def shell(*args):
    return adb('shell',*args).decode().strip()
def shot(name):
    (out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p'))
def tree():
    for _ in range(5):
        time.sleep(0.6)
        result=shell('uiautomator','dump','/sdcard/app.xml')
        if 'dumped to' not in result: continue
        data=adb('exec-out','cat','/sdcard/app.xml')
        (out/'last.xml').write_bytes(data)
        return list(ET.fromstring(data).iter('node'))
    raise RuntimeError('No Android accessibility tree')
def label(node):
    return (node.get('text','') or node.get('content-desc','')).strip()
def center(n):
    l,t,r,b=map(int,re.findall(r'-?\d+',n.get('bounds')))
    return ((l+r)//2,(t+b)//2)
def find(name,attempts=3):
    for _ in range(attempts):
        nodes=tree()
        ns=[n for n in nodes if label(n)==name]
        if not ns: ns=[n for n in nodes if name.lower() in label(n).lower()]
        if ns:return ns[0]
    raise AssertionError('Not found '+name+': '+str([label(n)[:55] for n in nodes if label(n)])[:800])
def tap(node):
    shell('input','tap',*center(node))
def click(name):
    tap(find(name))
def close():
    shell('input','keyevent','4')
def down():
    shell('input','swipe','550','1560','550','420','360')
    time.sleep(.8)
def fill_passwords(count):
    fields=[n for n in tree() if n.get('class')=='android.widget.EditText']
    assert len(fields)==count, 'Missing password field'
    for i in range(count):
        fields=[n for n in tree() if n.get('class')=='android.widget.EditText']
        tap(fields[i])
        time.sleep(.7)
        shell('input','text','offlineTestPhrase5')
        time.sleep(.4)
        if 'mInputShown=true' in shell('dumpsys','input_method') or 'mIsInputViewShown=true' in shell('dumpsys','input_method'):
            close()
        time.sleep(.6)
def check():
    assert shell('settings','get','global','airplane_mode_on')=='1'
    assert shell('settings','get','global','wifi_on') in ('0','3')
    assert sp.run(['adb','shell','ip','route','get','1.1.1.1']).returncode != 0
    print('Airplane mode enabled, Wi-Fi and mobile data disabled',flush=True)

try:
    check()
    click('Проверить')
    find('Ресурсы приложения доступны')
    find('ресурсов внутри APK')
    shot('resources')
    close()
    time.sleep(1)
    click('Открыть билет')
    find('Демо-билет.png')
    shot('demo')
    close()
    print('Bundled resources and demo ticket OK',flush=True)
    adb('push','dist/vendor/demo.png','/sdcard/Download/OfflineTicket.png')
    shell('am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file:///sdcard/Download/OfflineTicket.png')
    time.sleep(1)
    click('Добавить')
    fill_passwords(2)
    click('Создать хранилище')
    time.sleep(2)
    find('Импортировать файл',3)
    click('Импортировать файл')
    time.sleep(1)
    if not any('OfflineTicket' in label(n) for n in tree()):
        click('Show roots')
        click('Downloads')
    click('OfflineTicket')
    find('QR и штрихкод',3)
    shot('import')
    down()
    for _ in range(2):
        if any('Проверил содержимое' in label(n) for n in tree()): break
        down()
    click('Проверил содержимое')
    click('Сохранить')
    find('OfflineTicket',3)
    shot('saved')
    print('Imported PNG through Android system picker',flush=True)
    shell('am','force-stop',package)
    check()
    shell('am','start','-W','-n',package+'/.MainActivity')
    time.sleep(5)
    click('Открыть хранилище')
    fill_passwords(1)
    click('Разблокировать')
    find('OfflineTicket',3)
    click('OfflineTicket')
    find('OfflineTicket.png')
    shot('reopened')
    check()
    print('Force-stop, relaunch, unlock and original PNG offline OK',flush=True)
finally:
    shot('last')
