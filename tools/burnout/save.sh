# 在專案根目錄執行：bash tools/burnout/save.sh "burnout-NNN: 標題" < 這一輪的紀錄.md
# 會把紀錄接到 BURNOUT.md、檢查語法、存一版（不會推上 GitHub）
python tools/burnout/note.py && for f in js/*.js; do node --check $f || exit 1; done; git add -A . && git -c user.name=Claude -c user.email=noreply@anthropic.com commit -qm "$1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" && git log -1 --oneline
