# 音樂素材版權聲明 / Music Credits

本檔案涵蓋本軟件中打包的背景音樂（位於 `assets/music/` 或相關目錄）之來源與授權。

## 來源
所有背景音樂均由 **ACE-Step 1.5** 於本機（本地推理，無上傳、無雲端）生成：

- 生成模型：**ACE-Step 1.5**
- 模型授權：**MIT License**（Copyright (c) 2026 ACEStep）
- 生成方式：文字提示詞（text-to-music）→ 本地 GPU 推理
- 文字編碼器：Qwen3-Embedding-0.6B（僅生成時使用，不嵌入輸出音檔）

## 授權狀態
依據 ACE-Step 1.5 之 MIT 許可及模型條款，經本模型生成之音樂：

- ✅ 可用於商業用途（commercial use permitted）
- ✅ 可再分發、打包進軟件、修改、甚至販售（MIT 授予 use / copy / modify / merge / publish / distribute / sublicense / sell 之權利）
- ✅ 可隨本軟件一併開源發佈

## 免責聲明（Disclaimer）
- 本音樂為 **AI 生成內容**。依各司法管轄區（例如美國版權局 USCO 之人類作者原則、歐盟 AI Act）之現行見解，純 AI 生成、無實質人類創作貢獻之產出，**可能不具備可註冊之著作權（copyright）**。
- 因此：你擁有**使用與再分發之權利**，但未必能主張該音樂之完整著作權，亦可能無法阻止他人以相同工具生成相似音樂。
- 本軟件依 MIT 條款授予使用與再分發權利，**不對輸出內容之著作權可註冊性、或不侵害第三方權利作出任何擔保**（"AS IS"，詳見下方 MIT 原文）。
- 若於歐盟分發，建議依 EU AI Act Article 50 對 AI 生成內容作適當標示（例如於軟件內標註「背景音樂由 AI 生成」）。

---

## ACE-Step 1.5 — MIT License

```
MIT License

Copyright (c) 2026 ACEStep

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 使用建議（給開源專案）
1. 將本檔案連同音樂一併納入你的專案 repo（例如放在 `assets/music/MUSIC_CREDITS.md` 或根目錄 `NOTICE`）。
2. 若你的軟件程式碼以 MIT 開源，請在 `LICENSE` 之外**另行保留此聲明**，因音樂檔屬素材（asset），其授權歸屬與程式碼授權獨立。
3. 在你的 `README` 加一句：「背景音樂由 ACE-Step 1.5（MIT）生成」。
4. 軟件內播放頁面可選擇標註「AI 生成音樂」以符合透明度要求。
