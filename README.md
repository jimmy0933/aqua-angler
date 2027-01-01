# 釣手水族箱

給小朋友玩的水族箱遊戲。一開始只有一條金魚，其他 119 種魚和烏龜要到海邊釣回來。

- **水族箱**：點水裡餵魚，餵飽會長大、賺金幣；兩條吃飽的成魚可能生寶寶
- **寶寶魚缸**：選兩條一樣的成魚住進去，餵到愛心集滿就會下蛋，約 20 秒孵出 1～3 隻寶寶（史詩、傳說 1 隻）
- **釣魚**：手指往下滑放線（滑越長放越深），魚上鉤後在綠色區往上滑；第一次沒拉中還有一次機會
- **遊戲**：餵餵小魚、翻牌配對
- **圖鑑**：120 種（98 種魚、22 種龜），點一下會唸出介紹

## 釣魚機率

| 等級 | 權重 |
|---|---|
| 普通 / 少見 / 稀有 / 史詩 / 傳說 | 58 / 26 / 11 / 4 / 1 |

每一級再乘上「倍率^等級」。倍率 = 魚餌（普通 1、好餌 1.5、極品 2.2）×（1 + 深度 × 0.35）。
同一級裡，沒釣過的機率是 5 倍。每釣到一條得一顆幸運星，集滿 8 顆，下一條必定是史詩以上；
連續三次集滿都沒遇到傳說，第三次必定是傳說。時段和天氣也會影響出現的種類。

## 程式

Kotlin 原生 App，畫面用 OpenGL ES 3（需要 Android 5.1 以上），不用網路權限，也沒有用到第三方函式庫。

`app/src/main/java/com/jimmy0933/aquaangler/`

| 檔案 | 內容 |
|---|---|
| `Data.kt` | 物種、存檔、釣魚機率 |
| `Engine.kt` | 遊戲規則與所有會動的東西，不依賴 Android，可以直接測試 |
| `Frame.kt` / `Renderer.kt` | 每一幀的資料 / OpenGL 繪圖 |
| `Overlay.kt` | 名牌、愛心、釣線、餵魚遊戲、觸控 |
| `MainActivity.kt` / `Widgets.kt` | 按鈕、視窗 |
| `Audio.kt` | 即時合成的音樂音效、中文語音 |
| `OldSave.kt` | 把 1.0.31 以前（網頁版）的進度搬過來 |

光影、水波、雲和擺尾在 `app/src/main/assets/shaders/`。

## 圖

魚和場景是 `art/` 的程式畫出來的高解析貼圖，成品放在 `app/src/main/assets/`。改了畫法要重做（需要 Playwright）：

```
node art/bake.mjs fish [id…]   # 魚和烏龜：貼圖、法線圖、大圖
node art/bake.mjs scene        # 魚缸、海底、水草、裝飾
```

新增魚種：在 `art/species.js` 加資料，再跑一次 `fish`。用到新的字時，跑 `tools/build_font.py` 重做字型，不然會用系統字型。

## 建置

`./gradlew testDebugUnitTest assembleDebug`。推到 `master` 會自動測試、打包簽章 APK 並發佈 Release。
字型為 [Huninn 粉圓](https://github.com/justfont/Huninn)（SIL OFL 1.1，見 `licenses/`）。
