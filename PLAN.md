# PLAN — Game đối kháng Taekwondo 3D (Three.js + Vite)

Mục tiêu: game TKD 3D chạy trên trình duyệt, luật WT rút gọn, deploy GitHub Pages.

## Milestones

| M | Nội dung | Trạng thái |
|---|----------|-----------|
| M1 | Scaffold Vite + Three.js, sàn đấu bát giác, camera 2.5D, ánh sáng, khán đài, bảng điểm | ✅ xong |
| M2 | Tải animation Mixamo (FBX), load nhân vật + AnimationMixer + crossFade, võ phục/giáp/đai, hitbox theo xương, timing từng đòn | ✅ xong |
| M3 | Di chuyển, điều khiển (P1/P2/gamepad), đòn đánh, state machine võ sĩ | ✅ xong |
| M4 | Hitbox/hurtbox, tính điểm, luật WT, hiệp đấu, gam-jeom | ✅ xong |
| M5 | AI đối kháng, chế độ 2 người | ⬜ |
| M6 | UI tiếng Việt, âm thanh Web Audio, hiệu ứng (hit-stop, slow-mo, hạt) | ⬜ |
| M7 | Unit test Vitest, tối ưu 60fps, git, GitHub Pages deploy | ⬜ |

## Quy ước kỹ thuật
- JS ES modules thuần, không framework.
- Three.js `^0.187`, Vite `^8`, Vitest `^4`.
- Cấu trúc: `src/core`, `src/fighters`, `src/combat`, `src/ai`, `src/ui`, `src/audio`.
- Asset: `public/assets/animations/*.fbx`, âm thanh tổng hợp bằng Web Audio API.
- Fallback: nếu không tải được Mixamo → mô hình nhân vật dựng procedural trong code
  (nhân vật có xương + animation tự viết) để game luôn chạy được.

## Tiến độ
- [x] M1.1 Scaffold Vite + cấu trúc thư mục
- [x] M1.2 Sân khấu: sàn bát giác WT, viền, đèn, khán đài, bảng điểm
- [x] M1.3 Camera side 2.5D tự zoom
- [x] M1.4 Build + mở trên Chrome, không lỗi console

## M2 — Mixamo ✅
- [x] Đăng nhập Adobe qua giao diện web (chrome-devtools MCP, profile riêng)
- [x] Nhân vật Y Bot: character.fbx (With Skin) + 16 animation (Without Skin) → `public/assets/animations/`
- [x] `ASSETS.md`: bảng file, nguồn, animation thay thế (Axe Kick→Mma High Kick, Front Kick→Meia Lua De Frente, Head/Body Hit→Standing React Small / Receive Punch To The Body)
- [x] `assetStore.js`: nạp FBX, `normalizeTrackNames` (bone không dấu ":"), `stripRootMotion` (Mixamo không còn ô "In Place")
- [x] `fighter.js`: state machine idle/move/step/block/attack/hit/down/getup/win/lose + crossFade
- [x] `appearance.js`: võ phục trắng, giáp hogu xanh/đỏ + viền, đai đen bám xương
- [x] `moves.js`: bảng 6 đòn, hitbox theo xương bàn chân/nắm tay, `zone` khai báo, `animWindow` cắt clip
- [x] Hiệu chỉnh bằng số liệu (đo trong game): bone đúng (front kick = chân trái), active window, yBias, `animWindow` + timeScale → thời gian đòn đúng `duration` (jab 467ms, roundhouse 619ms…), phản ứng 0.5s, ngã→dậy 2.7s
- [x] Test: block/move/step/punch bằng sự kiện phím, hitbox trúng ở gap 0.5/0.8/1.05m, console sạch, `npm run build` OK

## M3 — Điều khiển & state machine ✅
- [x] Input bàn phím (P1 `A/D/W/S/J/K/L/I/U`, P2 mũi tên + Numpad) + Gamepad API (`padAxis`)
- [x] Tách controller (`src/core/controllers.js`): P1/P2/gamepad → intent `{worldAxis, block, step, stepDir, attack}` → Fighter
- [x] K+W / W+K = đá vòng cầu đầu (`retarget()` đổi đích đòn đang đánh trong 30% đầu, không giật pose)
- [x] Chặn input trong hit-stun (canAct) + ra đòn hủy bước chân sớm (`stepTime > 0.05`)
- [x] AI placeholder `src/ai/aiController.js` + cờ `setHongAI()` (M5 bật khi chơi với máy)
- [x] Test: keybind P1/P2/gamepad (mock), step/block, hit-stun, console sạch, build OK

## M4 — Luật WT & hiệp đấu ✅
- [x] `src/ui/hud.js`: thanh điểm CHUNG/HONG, đồng hồ + tên hiệp, thanh gam-jeom, banner announce (hiệp/điểm/gam-jeom/kết quả), dòng gợi ý phím
- [x] `src/combat/fx.js`: hit-stop, slow-mo + rung camera khi trúng đầu/ngã, hạt tia sáng additive, số điểm bay lên (`floatScore`), `timeScale` dùng cho game loop
- [x] `src/combat/combat.js`: phase `ready → fight → rest → … | golden | over`; resolve hit theo `move.zone` (đấm thân 1, đá thân 2, đá đầu 3, xoay thân 4, xoay đầu 5); chỉ tính điểm trong khung frame hoạt động; đỡ chặn điểm + reset combo
- [x] Luật sân: ra khỏi sàn → gam-jeom cho đối thủ + đẩy vào trong (cooldown 1.5s); thụ động > 10s → gam-jeom; 3 hiệp × 60s, nghỉ 10s
- [x] Thắng sớm chênh 20 điểm / 10 gam-jeom; hết 3 hiệp hòa → hiệp vàng (điểm đầu tiên quyết định); `endMatch` + ăn mừng (victory/defeated)
- [x] Thống kê mỗi bên (đòn, đá, đá xoay, trúng đầu) sẵn cho màn hình kết quả M6
- [x] Test trong browser: HUD đúng số, phase flow, điểm +1/+2/+4/+5, hit-stop/sparks/floatScore thấy được, OOB → GAM-JEOM + đẩy về, hết hiệp → nghỉ → hiệp sau, hiệp vàng → điểm đầu → "THẮNG: CHUNG", input khóa sau trận, console sạch, `npm run build` OK
