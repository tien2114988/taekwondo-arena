# ASSETS — nguồn và giấy phép

| File trong game | Làm từ | Công cụ |
|---|---|---|
| `src/assets/fighter.glb`, `src/assets/*.webp` (võ sĩ + trọng tài) | Người, da, mắt, mày: MakeHuman qua tiện ích MPFB. Tóc: thẻ sợi tự vẽ bằng code (`scripts/blender/hair.py`). Võ phục: mô phỏng vải trong Blender. Giáp, mũ, đai, găng, tất: tự dựng bằng code. Xương + 4 clip: `raw/mixamo/*.fbx` | `scripts/blender/build.sh` |
| `src/assets/head_*.glb`, `*_skin.webp`, `*_hair.webp` (10 gương mặt thêm, trình duyệt chỉ tải khi có mặt trong trận), `src/assets/faces/` (ảnh trang chọn) | Như trên; ảnh chọn chụp từ chính nhân vật bằng `tools/portrait.tscn` bên bản Godot | `scripts/blender/build.sh` |
| `src/assets/arena/` (quốc kỳ treo, hình võ sĩ trên màn hình lớn) | Cờ: ghép từ `assets/flags/flat/` của bản Godot. Võ sĩ: vẽ từ nhân vật của game | – |
| `src/fighters/motion.json` (thế thủ, đòn, trúng đòn) | 5 bản ghi karate B0367 (`raw/karate/*.c3d`) cho các đòn đá, đấm; 4 clip `raw/mixamo/*.fbx` cho thế thủ, trúng đòn, tuýt | `node scripts/bake-motion.mjs` |
| Nhà thi đấu, khán giả | Dựng bằng code trong `src/core/arena.js`, không có file | – |
| `public/icon.svg`, `icon-180.png` | Đồ lại bóng nhân vật của chính game đang đá cao | – |
| Âm thanh | Tổng hợp bằng Web Audio trong `src/audio/sfx.js`, không có file | – |

## Mesh Hunyuan3D cũ — không còn dùng

Từ 22/12/2026 game không còn chứa mesh hay ảnh từ Hunyuan3D, nên hạn chế vùng của giấy phép đó không còn áp dụng cho bản build.
File gốc vẫn nằm trong `raw/character/`, không được đóng gói vào game.

## Blender, MPFB, MakeHuman

Tải 23–24/12/2026 (MPFB 2.0.18), chỉ dùng trên máy để dựng, không nằm trong repo hay bản build:
- Blender 5.2.6 LTS (GPL, kết quả làm ra thuộc về người dùng): https://www.blender.org
- Tiện ích MPFB 2: https://extensions.blender.org/add-ons/mpfb/
- Gói `makehuman_system_assets` (CC0): lưới người, dáng, da, mắt, lông mày. Đã trộn và nướng lại thành ảnh trong `src/assets/`.

13 khuôn mặt (12 võ sĩ, 1 trọng tài) là dáng trộn từ các thông số trong `scripts/blender/people.py`, không phải người thật nào. Giáp và mũ không có logo hãng hay liên đoàn.
Video trên YouTube chỉ xem để tham khảo dáng, trang phục; không lấy hình hay lưới từ đó.
`raw/makehuman/` là bộ lưới của bản trước, build hiện tại không dùng nữa.

## Mocap karate B0367

"Multimodal dataset of one Kyokushin karate athlete (B0367)", Springer Nature / figshare, giấy phép CC0, tải 23/12/2026:
https://springernature.figshare.com/articles/dataset/Multimodal_dataset_of_one_Kyokushin_karate_athlete_B0367_/12925757
(bài báo: https://doi.org/10.1038/s41597-021-00801-5). Chỉ dùng 4 file `.c3d` (điểm đánh dấu trên người, 200 khung/giây), không dùng video hay hình ảnh của người đó.
Người ghi là võ sĩ karate, nên cú tuýt được uốn từ cú móc xoay; đạp, chẻ, đẩy và phần xoay lấy đà của 360 dựng tay theo video; tay hạ theo kiểu taekwondo.
`raw/karate/` (31 MB) không để trong repo; muốn dựng lại thì tải `B0367.zip` và chép 5 file tên như trong `scripts/bake-motion.mjs`.

## Mixamo

Nguồn https://www.mixamo.com (Adobe), tải bằng tài khoản của chủ repo. Trong game dùng xương của `character.fbx`,
4 clip `knocked_down`, `getting_up`, `victory`, `defeated`, và 4 clip `fighting_idle`, `body_hit`, `head_hit`, `spinning_back_kick` đã rút vào `motion.json`.
Theo điều khoản Mixamo như bản ASSETS.md trước đã ghi: miễn phí cho cá nhân và thương mại. Chưa đối chiếu lại việc để file FBX gốc trong repo công khai.

`raw/mixamo/` và `raw/character/` không có trong repo công khai (Mixamo không cho phát tán file gốc). Muốn dựng lại nhân vật thì tự tải clip từ mixamo.com vào đó; chạy và build game không cần.
