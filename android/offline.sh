#!/usr/bin/env bash
set -eu
# Emulated Android may restore its Wi-Fi preference while completing first boot.
adb shell svc data disable
adb shell cmd connectivity airplane-mode enable
adb shell svc wifi disable
for attempt in {1..12}; do
    airplane=$(adb shell settings get global airplane_mode_on)
    wifi=$(adb shell cmd wifi status)
    echo "Airplane mode $airplane / $wifi"
    if [[ "$airplane" == 1 ]] && grep -Eiq 'wi-?fi (is )?disabled' <<< "$wifi" &&
        ! adb shell ip route get 1.1.1.1 &&
        ! adb shell ip -6 route get 2606:4700:4700::1111; then
        echo 'Wi-Fi off, airplane mode on, no external IPv4 or IPv6 route'
        exit 0
    fi
    adb shell svc wifi disable
    sleep 2
done
exit 1
