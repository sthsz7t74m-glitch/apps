# 漢字データの出典（v1.3.0）
- 10級〜2級： [kyoh86/kanken](https://github.com/kyoh86/kanken) (MIT) の2020年度配当対応データ。原典：[日本漢字能力検定協会・各級の概要](https://www.kanken.or.jp/kanken/grades/overview/)。小学1〜6年は10〜5級と同じ配当（文部科学省・平成29年告示学年別漢字配当表）。
- 準1級・1級：[mimneko/kanji-data](https://github.com/mimneko/kanji-data)（CC0 1.0）の漢検漢字辞典漢字.csv。辞典に基づく参考範囲。テキスト化可能な単一漢字のみ、重複除外。1/準1級の旧字は準1級側から含める。公式の出題保証ではない。
- 画数：[davidluzgouveia/kanji-data](https://github.com/davidluzgouveia/kanji-data) のKANJIDIC由来の strokes フィールドのみを抽出。原典 © Electronic Dictionary Research and Development Group (EDRDG)、[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)、[利用条件](https://www.edrdg.org/edrdg/licence.html)。抽出画数データは同ライセンス。
- 部首・音訓・補助画数：[Unicode Unihan 17.0](https://www.unicode.org/reports/tr38/)、[Unicode License](https://www.unicode.org/license.txt)。補助画数は日本語字形と一致しない場合があるため Unihan と明記。
- 字形：[GlyphWiki](https://glyphwiki.org/)。
- 取得日：2026-12-08。端末のUnicode対応で実際の抽選対象数は変わり得る。
