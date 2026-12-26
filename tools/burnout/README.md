# 換電腦接著做（交接說明）

更新：2026-12-26。做到**第 148 輪**，已上線。**下一輪是第 149 輪，還沒開始改**，沒有做到一半的東西。

## 在新電腦開始
1. 需要 Git、Node 22 以上、Python 3（拼圖工具要 `pip install pillow`）、Chrome。
2. `git clone https://github.com/jeffou88/doujiang-tycoon.git`，已經有的話 `git pull`。
3. 跟 Claude 說：「讀 `tools/burnout/README.md` 和 `BURNOUT.md` 最後幾輪，burn out 50% 繼續優化豆漿大亨」。

## 規矩
- 「burn out N%」＝持續一輪輪優化，直到 5 小時額度**用掉** N% 才收尾，中途不停。
- 每一輪：改一件事 → 手機尺寸（375×812）實測 → 自評 90 分以上 → 存一版並在 `BURNOUT.md` 加一段紀錄。
- 推上 `main` 就會自動更新正式網站，推之前先問使用者。
- **遊戲寶石能在店裡折抵真的錢**：會讓任務或升級變快的改動，都要跑 `g_new.js` 量寶石。目前模擬玩 5 天約 75～93 顆（含一開始的 10 顆），要維持差不多。新玩法只給金幣；離線收入、外送收入不算進獲利任務（`awayToday()`、`dlvToday()`）。
- 舊存檔一定要能接著玩（`mg1.js` 做存檔、`mg2.js` 用新版打開）。
- `js/season.js` 的農曆日期只填到 2030 年。

## 測試
```
node tools/burnout/t/serve.js . 5181          # 開本機伺服器（另一個視窗，用完關掉）
cd tools/burnout/t
node run.js 前綴 5181 劇本.js [寬] [高]        # 截圖存在 out/
python sheet.py _x.jpg 600 5 "前綴-*"         # 把截圖拼成一張
```
- **一次只跑一個測試。** 2026-12-26 同時開兩個 Chrome 跑 3D，測完又留在背景一直畫，結果電腦當掉。`run.js` 現在測完會自己關掉 Chrome；設 `KEEP=1` 或 `OPEN=1` 才會留著，記得自己關。
- Chrome 不在預設位置時，用環境變數 `CHROME` 指定路徑；`DBG` 可以換除錯埠（預設 9400）。
- 內建瀏覽器被遮住時一秒只畫一格，3D 不要用它測速度。
- 劇本拿到 `{ev,shot,at,walk,perf,sl,send,log}`：`ev` 在遊戲裡執行程式、`shot` 截圖、`walk` 進 3D、`at` 站到某個位置。
- 劇本開頭通常要藏掉登入和提示視窗，並設 `S.jr.day=dayKey()`；可以抄 `dr.js`。
- 常用：`g_new.js` 新手 5 天寶石、`g_long.js` 20 天、`dl2.js` 外送、`dr.js` 熟客外送、`lk.js` 店面風格、`sm.js` 小螢幕與橫向、`leak.js` 記憶體、`bt.js` 建築建立時間、`n1.js` 新玩家流程、`n2.js` 中期各面板。
- `n1.js` 還要修：「先玩再說」按得太早，載入慢時會出錯。`mg1.js`、`mg2.js` 需要另外準備一份舊版程式來開。部分劇本把網址寫死成 5181。

## 存版
`bash tools/burnout/save.sh "burnout-149: 標題" < 紀錄.md`。新檔案會一起存進去。
`w2.py` 是改檔小工具（`sub` 取代文字、`script` 加新的 js 到 index.html），會保留原本的換行格式；`js/` 多半是 CRLF。

## 第 149 輪可以從這裡挑
- 使用者 2026-12-26 說：**重心放在遊戲內容**，寶石不用管。新玩法只給金幣，寶石就不受影響。
- 套餐研發：自己搭配餐點、找出隱藏的組合，客人會點套餐（原本排在第 149 輪，還沒開始）。
- 大單（`js/bulk.js`）、店裡的小事（`js/tales.js`）可以直接加內容：在 `BULK_WHO`、`TALES` 加一筆就好。
- 比例：電車長度（人高的 2.4 倍）還是偏短，但月台、停靠位置都跟它有關，改之前要先理清。
- 還沒用真的手機試過 3D 和外送，都是電腦模擬。

## 部署
- `vercel.json` 會在部署時跑 `tools/stamp.mjs`，壓縮 js、幫 `index.html` 裡的 js、css 加內容指紋並長期快取，輸出到 `dist/`。不要把 js 併成一包，會開不了機（第 145 輪）。新的 js 照舊加 `<script src="js/檔名.js"></script>` 就好，不要自己寫 `?v=`。
- 載入畫面的樣式在 `index.html` 的 `<style>`，不在 `style.css`。

## 第 137 輪以後的劇本
`n3.js` 照亮框走完教學（可加寬高測橫拿）、`n2.js`／`md.js` 中後期面板、`ck.js` 備料列、`ot.js` 另一家店提醒、`net.js`／`fnt.js` 慢速網路（要設環境變數 `URL`）、`sg.js`／`wt.js` 招牌與水面、`dcs.js`／`dcs3.js` 找是誰在畫、`sv1.js` → `sv2.js` 舊存檔相容。
`bk.js` 大單、`tl.js` 店裡的小事、`sz.js` 量 3D 尺寸、`sz2.js`／`sz3.js`／`tz.js` 比例對照、`dee.js` 小鹿、`mn.js` 壓縮版對照（先 `npm install`、`node tools/stamp.mjs`，再開 `dist`）。
