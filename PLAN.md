# PLAN — Game đối kháng Taekwondo 3D (Three.js + Vite)

Mục tiêu: game TKD 3D chạy trên trình duyệt, luật WT rút gọn, deploy GitHub Pages.

## Milestones

| M | Nội dung | Trạng thái |
|---|----------|-----------|
| M1 | Scaffold Vite + Three.js, sàn đấu bát giác, camera 2.5D, ánh sáng, khán đài, bảng điểm | ✅ xong |
| M2 | Tải animation Mixamo (FBX), load nhân vật + AnimationMixer + crossFade, võ phục/giáp/đai, hitbox theo xương, timing từng đòn | ✅ xong |
| M3 | Di chuyển, điều khiển (P1/P2/gamepad), đòn đánh, state machine võ sĩ | ⏳ đang làm |
| M4 | Hitbox/hurtbox, tính điểm, luật WT, hiệp đấu, gam-jeom | ⬜ |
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

## M3 — Điều khiển & state machine
- [x] Input bàn phím (P1 `A/D/W/S/J/K/L/I/U`, P2 mũi tên + Numpad) + Gamepad API (`padAxis`)
- [x] State machine + `setIntent` → tách input → intent → Fighter (main.js đang là bản test P1)
- [ ] Tách controller riêng (`src/core`): P1/P2/gamepad → intent
- [ ] K+W = đá vòng cầu đầu (modifier), chặn input trong hit-stun
- [ ] AI placeholder `src/ai/`
- [ ] Test keybind 2 người chơi, tách đối tượng controller
