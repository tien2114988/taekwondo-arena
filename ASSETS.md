# ASSETS — nguồn và giấy phép

| File trong game | Làm từ | Công cụ |
|---|---|---|
| `src/assets/fighter.glb` (võ sĩ + trọng tài) | Đầu, mặt, bàn tay, bàn chân: lưới MakeHuman (`raw/makehuman`, `scripts/human.mjs`). Võ phục, giáp, mũ: hình khối tự viết (`scripts/model.mjs`, `scripts/sdf.mjs`). Xương + 4 clip: `raw/mixamo/*.fbx` | `node scripts/build-character.mjs` |
| `src/fighters/motion.json` (thế thủ, đòn, trúng đòn) | 5 bản ghi karate B0367 (`raw/karate/*.c3d`) cho vòng cầu, đạp, lái, xoay 360, đấm; 4 clip `raw/mixamo/*.fbx` cho thế thủ, chẻ, trúng đòn | `node scripts/bake-motion.mjs` |
| Nhà thi đấu, khán giả | Dựng bằng code trong `src/core/arena.js`, không có file | – |
| `public/icon.svg` | Tự vẽ | – |
| Âm thanh | Tổng hợp bằng Web Audio trong `src/audio/sfx.js`, không có file | – |

## Mesh Hunyuan3D cũ — không còn dùng

Từ 22/12/2026 game không còn chứa mesh hay ảnh từ Hunyuan3D, nên hạn chế vùng của giấy phép đó không còn áp dụng cho bản build.
File gốc vẫn nằm trong `raw/character/`, không được đóng gói vào game.

## MakeHuman

Nguồn https://github.com/makehumancommunity/makehuman, tải 22/12/2026: `base.obj`, bộ xương, trọng số và 6 file dáng người.
Lưới và file dáng theo CC0 (xem `raw/makehuman/LICENSE.ASSETS.md`). Không dùng mã nguồn MakeHuman (AGPL). Khuôn mặt là dáng trộn chung, không phải người thật nào.

## Mocap karate B0367

"Multimodal dataset of one Kyokushin karate athlete (B0367)", Springer Nature / figshare, giấy phép CC0, tải 23/12/2026:
https://springernature.figshare.com/articles/dataset/Multimodal_dataset_of_one_Kyokushin_karate_athlete_B0367_/12925757
(bài báo: https://doi.org/10.1038/s41597-021-00801-5). Chỉ dùng 5 file `.c3d` (điểm đánh dấu trên người, 200 khung/giây), không dùng video hay hình ảnh của người đó.
Người ghi là võ sĩ karate, nên cú đạp được uốn từ cú đá thẳng, cú lái uốn từ cú móc xoay; tuýt, đẩy và phần xoay lấy đà của 360 dựng tay theo video; tay hạ theo kiểu taekwondo.
`raw/karate/` (31 MB) không để trong repo; muốn dựng lại thì tải `B0367.zip` và chép 5 file tên như trong `scripts/bake-motion.mjs`.

## Mixamo

Nguồn https://www.mixamo.com (Adobe), tải bằng tài khoản của chủ repo. Trong game dùng xương của `character.fbx`,
4 clip `knocked_down`, `getting_up`, `victory`, `defeated`, và 4 clip `fighting_idle`, `axe_kick`, `body_hit`, `head_hit` đã rút vào `motion.json`.
Theo điều khoản Mixamo như bản ASSETS.md trước đã ghi: miễn phí cho cá nhân và thương mại. Chưa đối chiếu lại việc để file FBX gốc trong repo công khai.

`raw/mixamo/` và `raw/character/` không có trong repo công khai (Mixamo không cho phát tán file gốc). Muốn dựng lại nhân vật thì tự tải clip từ mixamo.com vào đó; chạy và build game không cần.
