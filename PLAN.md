# PLAN — Game đối kháng Taekwondo 3D (Three.js + Vite)

Mục tiêu: game TKD 3D chạy trên trình duyệt, luật WT rút gọn, deploy GitHub Pages.

## Milestones

| M | Nội dung | Trạng thái |
|---|----------|-----------|
| M1 | Scaffold Vite + Three.js, sàn đấu bát giác, camera 2.5D, ánh sáng, khán đài, bảng điểm | ✅ xong |
| M2 | Tải animation Mixamo (FBX), load nhân vật + AnimationMixer + crossFade, võ phục/giáp/đai, hitbox theo xương, timing từng đòn | ✅ xong |
| M3 | Di chuyển, điều khiển (P1/P2/gamepad), đòn đánh, state machine võ sĩ | ✅ xong |
| M4 | Hitbox/hurtbox, tính điểm, luật WT, hiệp đấu, gam-jeom | ✅ xong |
| M5 | AI đối kháng, chế độ 2 người | ✅ xong |
| M6 | UI tiếng Việt, âm thanh Web Audio, hiệu ứng (hit-stop, slow-mo, hạt) | ✅ xong |
| M7 | Unit test Vitest, tối ưu 60fps, git, GitHub Pages deploy | ✅ xong |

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

## M5 — AI đối kháng ✅
- [x] `src/ai/aiController.js` state machine đầy đủ: `close` (truy cận) → `space` (giữ khoảng cách, dao động để không bị phạt thụ động) → `attack` (ra đòn edge 1 frame) → `defend` (đỡ có độ trễ phản xạ) / `retreat` (lùi sau trúng đòn)
- [x] 3 mức khó `AI_PRESETS` (Dễ/Trung bình/Khó): thời gian phản xạ 0.42/0.26/0.12s, cooldown, tỉ lệ đỡ 18/45/72%, tỉ lệ "đánh hụt" 35/18/6%, chuộng đòn đầu, tần suất bước nhảy
- [x] Chọn đòn theo khoảng cách (jab ≤1.5m, front/roundhouse 1.3–2.2m, head kick/axe 1.5–2.35m, spin 1.75–2.45m) + chống ra đòn ngoài tầm
- [x] Phản đòn: bỏ đỡ ngay khi đối thủ hết đòn (hồi phục) và chặn đỡ quá 1.4s; tự lùi vào giữa sân khi gần biên (không tự ra khỏi sàn)
- [x] `separate(0.85m)` trong `Combat.update` — 2 võ sĩ không chồng lên nhau (nhất là lúc AI truy cận)
- [x] `main.js`: hong mặc định là AI (chế độ 1 người), `setHongAI()` / `setAIDifficulty()`, `combat.reset()` + `__game.match` sang getter (dùng cho menu "Chơi lại" ở M6)
- [x] Test: AI tự truy cận/đá/ghi điểm, hard đỡ 24 + phản công 15 đòn trong 12s, dễ chậm hơn rõ rệt, tự vào sân khi sát biên, full flow 3 hiệp → hiệp vàng → thắng, console sạch, build OK
- Chế độ 2 người: P2 mũi tên + Numpad1-5 (hoạt động từ M3) — menu chọn chế độ làm ở M6

## M6 — UI tiếng Việt & âm thanh ✅
- [x] `src/ui/menu.js`: menu chính (Chơi vs Máy / 2 Người / Hướng dẫn & Luật / Cài đặt), màn chọn độ khó (Dễ/Trung bình/Khó), panel hướng dẫn (bảng phím P1/P2/gamepad + bảng điểm WT + luật hiệp/gam-jeom/hiệp vàng), cài đặt âm lượng (slider lưu `localStorage`)
- [x] Màn hình kết quả: tên thắng/thua + lý do, 4 thẻ tổng điểm & gam-jeom, bảng thống kê 2 bên (trúng đòn, đá, đấm, đá xoay, trúng đầu, combo dài nhất, gam-jeom nhận), nút CHƠI LẠI / VỀ MENU
- [x] `src/audio/sfx.js` (Web Audio thuần, không file): bịch (đấm), chát (đá), trúng đầu có rền, đỡ, gió hụt, hô "kiap" (formant sawtooth), còi trọng tài 2 tiếng, click menu, chime — `sfx.ensure()` tạo AudioContext đúng lúc có gesture, `setVolume()` lưu localStorage
- [x] Nối âm thanh vào combat: trúng/kẹp theo zone + kind, đỡ → tiếng đỡ, đòn hụt → gió hụt, tung đòn → hô kiap (xác suất), đầu hiệp/vòng + trận thắng → còi
- [x] `main.js`: game đứng yên ở menu (`paused`), `startMatch(mode)` chọn AI difficulty hoặc 2 người, hiện kết quả sau 2.6s ăn mừng, HUD ẩn khi ở menu
- [x] Test bấm thật toàn bộ luồng: menu → chọn độ khó → trận chạy → ép kết thúc → kết quả → chơi lại → về menu → hướng dẫn → cài đặt (âm lượng 55% + `localStorage`) → 2 người; AudioContext `running`, console sạch, `npm run build` OK

## M7 — Test, tối ưu & deploy ✅
- [x] Unit test Vitest (`tests/`, 62 test, `npm test`): `scoring.test.js` (bảng điểm 1/2/3/4/5, combo, thắng sớm 20 điểm / 10 gam-jeom, dòng hiệp 1→2→3→hiệp vàng→hòa, tổng hợp, thụ động 10s), `geometry.test.js` (bát giác trong/ngoài, cắt góc, distanceToBorder, spheresOverlap, separate), `hitbox.test.js` (hurtbox đầu/thân, xoay 90°, ưu tiên đầu, contactPoint, 6 đòn + isActiveFrame), `ai.test.js` (presets, intent, khoảng cách, không đánh ngoài tầm, tự vào sân, xác suất đỡ)
- [x] **Sửa 2 bug tìm ra khi viết test**: (1) `awardGamJeom` ghi nhầm counter — nay người vi phạm nhận phạt + đối thủ được **+1 điểm** (đúng WT, khớp câu "gam-jeom cộng cho đối thủ"), `checkEarlyWin` 10 gam-jeom giờ đúng chiều; (2) `separate()` trả `NaN` khi 2 võ sĩ trùng tọa độ
- [x] Tối ưu: 72 draw call, ~284k tam giác, khán đài instanced, hình cầu va chạm → **72–118 fps** trên laptop (mục tiêu 60fps), console sạch
- [x] GitHub: repo `https://github.com/tien2114988/taekwondo-arena` (`gh repo create`, đã đăng nhập `tien2114988`)
- [x] GitHub Pages: `.github/workflows/deploy.yml` (npm ci → test → build → deploy-pages), `vite.config.js` `base: '/taekwondo-arena/'` (chỉ khi build, dev vẫn '/'), Pages source = Actions
- [x] Deploy thành công (run 48s, xanh) → **https://tien2114988.github.io/taekwondo-arena/** — mở trên Chrome: menu hiện, vào trận được, P1 ghi 4 điểm, audio `running`, console không lỗi, ~72 fps
