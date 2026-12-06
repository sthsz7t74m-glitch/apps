# CRANE LAB v1.0.0
橋渡し練習用の静的Webアプリ。Three.js 0.170.0 / Rapier 3D compat 0.17.3 (CDN、通信が必要)。実機の校正データは未取得。
## 操作
横、奥行きの順に長押しして離す。PCは右・上矢印。自由狙いは斜めまたは真上画面で位置を選び確定。設定変更で初期化。仮想料金のみ。
## 出典
- https://segaplaza.jp/special/ufo/tips-of-getting-prize-figure/ 重めの箱の縦ハメ
- https://segaplaza.jp/special/ufo/tips-of-getting-prize-figure-2/ 軽めの箱の横ハメ
- https://segaplaza.jp/special/ufo/ 攻略一覧
- https://threejs.org/manual/pages/installation.html CDN構成
- https://rapier.rs/docs/user_guides/javascript/joints/ 関節モーター
- https://rapier.rs/javascript3d/classes/RevoluteImpulseJoint.html モーター上限
- https://rapier.rs/javascript3d/classes/RigidBody.html 質量特性
## モデル
重力9.81 m/s²、固定120Hz、剛体箱、円柱バー、左右独立の回転関節とトルク上限。質量、摩擦、寸法、速度はすべて練習用の仮定でありメーカー仕様値ではない。摩擦はRapierの接触モデルで近似。昇降は位置制御で、下降停止位置は設定値。獲得は箱中心がバー下の開口領域に入った場合の近似判定。吸着や成功抽選なし。
## 未検証・未実装
ブラウザ実行・実機比較・iPhone FPS測定は未実施。リプレイ、2画面、ピンチ、接触力表示、他景品/3本爪、直接編集、複数台保存、チャレンジ、予測ヒートマップは未実装。ハメ途中の配置は近似プリセット。取り消しは景品剛体の位置・姿勢・速度と集計を復元し、アームを待機位置へ戻す方式で完全な物理ワールド復元ではない。
