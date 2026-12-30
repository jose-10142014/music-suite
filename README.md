# MUSIC SUITE v1.2

平成初期のカーコンポのグラフィックに着想を得た、ブラウザで動くローカル音楽プレーヤーです。
作者が要件や操作感をAIに言葉で伝え、生成されたものを動かしながら改善するバイブコーディングで開発しました。

**ブラウザで起動:** [MUSIC SUITE](https://jose-10142014.github.io/music-suite/)（GitHub Pages）

## 使い方

1. GitHub Pages またはダウンロードしたZIPを展開し、`index.html` をブラウザで開きます。PCでは Chrome / Edge / Firefox、iPhoneでは Safari を推奨します。
2. 「ファイルを追加」から手元のMP3、WAV、M4Aなどを選択します。「フォルダ追加」は対応ブラウザで使えます。
3. 一覧から曲名を選ぶか、再生ボタンを押します。前・次・停止、シーク、シャッフル、リピートが利用できます。
4. `VIS FX` を押すと映像演出が切り替わります。`DISP` でスペクトラムとアナログ風VUメーターを切り替えられます。
5. `Auto DJ` でOFF／1拍／2連／3連を選択。`BPM` は実音からテンポを推定するAUTO、または120・150・160の固定値。`LIGHT FX` はOFF・Classic・Beat Wave・RGB Chase・Wave RGBを選べます。AUTOではテンポ計測に少し時間がかかり、曲によって推定誤差があります。
6. `EQ` で音質プリセット、`8D AUDIO` で左右の音の移動を選択できます。
7. iPhone等で画面ロック中の再生を優先したい場合、`BG PLAY` をONにします。スペクトラム・Auto DJ・EQ・8Dは停止します。実機やブラウザにより挙動は異なります。
8. `SKIN` でNEON / CHROME / ARCADE、GLASSで外観切替。スマホ縦画面では再生・操作・曲一覧が縦並びになります。

## 機能・技術

- HTML（画面構造）／CSS（外観・レスポンシブ）／JavaScript（再生、音声分析、UI）／JSON（アプリのマニフェスト）
- Web Audio API、Media Session API、Canvas
- 音量調整、EQ、8D AUDIO、実音連動スペアナ、アナログVU、VIS FX、Auto DJ
- ローカルファイルを再生する仕組み。曲はサーバーにアップロードされず、曲のファイルはこの配布物に含まれません。
- 通信・宅内サーバーの設定や個人用PRIVATE SUITEのコンテンツは公開版には含めていません。

音楽ファイルの再生や公開・配信・動画制作にあたっては、利用者自身が音源を適法に用意し、各音源の利用条件に従ってください。MUSIC SUITEは各メーカーとは無関係の個人開発ソフトウェアです。

**注意**: イルミネーションが苦手な方はLIGHT FXをOFFにしてください。OSのモーション低減設定でも停止します。対応ファイル形式はブラウザによって異なります。


## スクリーンショット

### PC（Auto DJ有効）

![PC画面](desktop-dj.jpg)

### スマートフォン縦画面

<img src="mobile-dj.jpg" alt="スマホ縦画面の再生画面" width="300"> <img src="mobile-dj-controls.jpg" alt="スマホ縦画面の操作" width="300">

## ライセンス

[MIT License](LICENSE)（音源は含まれません。第三者の音源にはそれぞれの利用条件が適用されます。）

