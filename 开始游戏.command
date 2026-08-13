#!/bin/bash
# 双击这个文件就能玩游戏（采蘑菇的小姑娘 · 第1关）
cd "$(dirname "$0")"
# 如果本地服务器没在跑，就先启动它
if ! curl -s -o /dev/null --max-time 2 http://127.0.0.1:8017/index.html; then
  /usr/bin/python3 -m http.server 8017 --bind 127.0.0.1 >/dev/null 2>&1 &
  sleep 1
fi
open "http://127.0.0.1:8017/index.html"
