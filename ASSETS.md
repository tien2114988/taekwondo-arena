# ASSETS.md — Nguồn asset

## Nhân vật & animation
- **Nguồn:** https://www.mixamo.com (Adobe) — tải qua giao diện web, tài khoản Adobe của người dùng.
- **Nhân vật:** `character.fbx` — "Y Bot", FBX Binary, Pose = T-pose, **With Skin** (1.98 MB).
- **Animation:** 16 file FBX Binary, **30 fps**, **Without Skin**, Keyframe Reduction = `none`.

> **Lưu ý kỹ thuật:** phiên Mixamo hiện tại **không còn ô "In Place"** trong bảng cài đặt
> (đã kiểm tra toàn bộ panel animation và hộp thoại Download Settings). Vì vậy toàn bộ
> root motion trục X/Z bị cắt trong lúc nạp clip (`stripRootMotion`) để võ sĩ đứng yên
> trong lúc ra đòn; khoảng cách di chuyển do logic game điều khiển.

## Bảng file

| File | Tên trên Mixamo | Ghi chú |
|------|-----------------|---------|
| `character.fbx` | Y Bot | With Skin, T-pose |
| `fighting_idle.fbx` | Fighting Idle | "Male Fight Idle Boxing Stance" |
| `roundhouse_kick.fbx` | Roundhouse Kick | đá vòng cầu thân |
| `front_kick.fbx` | Meia Lua De Frente | "Capoeira Front Kick" — **thay thế** cho "Front Kick (Mma Kick)" |
| `mma_kick.fbx` | Mma Kick (Mma Medium Kick) | đòn đá thay thế / ưu tiên |
| `spinning_back_kick.fbx` | Mma Kick (Mma Spinning Back Kick) | đá xoay sau |
| `axe_kick.fbx` | Mma Kick (Mma High Kick) | **thay thế** — Mixamo không có "Axe Kick" |
| `jab.fbx` | Punching | "Hook With The Lead Hand" |
| `body_block.fbx` | Body Block | "Blocking Body With Arms" |
| `head_hit.fbx` | Standing React Small From Headshot | **thay thế** cho "Head Hit Reaction" |
| `body_hit.fbx` | Hit Reaction ("Receive Punch To The Body") | **thay thế** cho "Body Hit Reaction" |
| `knocked_down.fbx` | Knocked Down | |
| `getting_up.fbx` | Getting Up ("...Being Knocked Down On The Ground") | |
| `step_forward.fbx` | Short Step Forward | "Short Boxing Step Forward" |
| `step_backward.fbx` | Step Backward | "Short Boxing Step Backward" |
| `victory.fbx` | Victory | "Victory From A Boxing Win" |
| `defeated.fbx` | Defeated | "Showing Frustration After A Loss" |

## Animation không tìm thấy / thay thế
- **Axe Kick** → không có trên Mixamo → dùng `Mma High Kick`.
- **Front Kick (Mma Kick)** → không có tên chính xác → dùng `Meia Lua De Frente`
  (mô tả "Capoeira Front Kick"), kèm `Mma Medium Kick` làm phương án phụ.
- **Head Hit Reaction / Body Hit Reaction** → dùng `Standing React Small From Headshot`
  và `Hit Reaction – Receive Punch To The Body`.

## Âm thanh
Không dùng file âm thanh bên ngoài. Toàn bộ tiếng động được **tổng hợp bằng Web Audio API**
trong `src/audio/sfx.js`: tiếng đấm trúng thân, trúng đầu, gió hụt khi đá trượt, còi trọng
giáo, hô "kiap".

## Giấy phép
Mixamo miễn phí cho cá nhân và thương mại theo điều khoản Adobe/Mixamo.
Không dùng asset trả phí nào khác.
