# 🥋 Taekwondo Tournament

Game đối kháng Taekwondo 3D trên trình duyệt, ưu tiên điện thoại cầm ngang. Three.js + Vite, JS thuần, chơi offline được (PWA).
Cốt lõi: **giữ nhịp → lùi nhịp cho đối thủ đá hụt → phản đòn**.

🎮 **[Chơi ngay](https://tien2114988.github.io/taekwondo-arena/)**

## Có gì

- **Đấu online**: nhập tên là chơi, tự ghép trận, tạo phòng mời bạn bằng mã hoặc link, bảng xếp hạng theo điểm.
- **Giải đấu** (với máy): chọn một trong 61 nước, đi từ giải quốc gia lên SEA Games, châu lục, ASIAD, Grand Prix, thế giới rồi Olympic. Điểm theo hệ số giải, bốc thăm, nhánh đấu loại trực tiếp; giải càng lớn máy càng mạnh. Lưu trên máy người chơi.
- **Đấu với máy** 3 mức, hơn nhau ở phản xạ; **Tập luyện** 8 bài: lùi nhịp – phản đòn và từng đòn.
- Chỉ 4 nút mà đủ đòn, bụng hoặc mặt: vòng cầu chân trước/sau, đạp/chẻ, tuýt/lái, xoay 360, đấm, tạt. Tự đỡ, tự áp sát, tự đẩy theo cần gạt.
- Đi lại tự do trên cả sân: tới, lùi, vòng quanh đối thủ; máy quay đi vòng theo như truyền hình.
- Hai người đá cùng lúc thì cùng được điểm; chỉ cú đạp chặn được cú đá của đối thủ.
- Màn vào sân (vẫy tay, đi vào, chào, đội mũ), bảng điểm kiểu truyền hình, thống kê giữa hiệp và cuối trận.
- Né bằng khoảng cách thật, né hoàn hảo, đá liên hoàn 3 cú, giả đòn, đỡ.
- Luật WT 06/2026: thắng 2 trong 3 hiệp, điểm tính riêng từng hiệp, chênh 15 điểm dừng hiệp, 5 gam-jeom thua hiệp, 5 giây không ra đòn là bị phạt, ngã thì trọng tài đếm, từ lần ngã thứ 3 có thể bị knock-out (thua luôn, y tế khiêng cáng ra). Phạm lỗi thì trọng tài hô "Kal-yeo", dừng giờ, ra hiệu phạt rồi mới đấu tiếp.
- Cảm ứng (nút hoặc vuốt), bàn phím, tay cầm. Chất lượng đồ hoạ tự hạ khi máy yếu.

## Điều khiển

| | Bàn phím | Cảm ứng |
|---|---|---|
| Di chuyển | `A` `D` hoặc `←` `→` | Cần trái |
| Đi vòng quanh đối thủ | `W` `S` hoặc `↑` `↓` | Giữ cần lên / xuống |
| Lùi 1 nhịp | chạm phím lùi | Gạt nhanh cần ra sau |
| Nhảy bước tới | chạm hai lần phím tới | Gạt nhanh cần tới trước |
| Nhắm mặt | giữ `W` hoặc `↑` + đòn | Kéo cần lên + nút |
| 1 Vòng cầu chân trước (áp sát: đấm) | `1` `J` | TRƯỚC / ĐẤM |
| 2 Vòng cầu chân sau (áp sát: tạt) | `2` `K` | SAU / TẠT |
| Xoay 360 | giữ phím tới + `2`, hoặc `7` | Giữ cần tới + SAU |
| 3 Đạp (nhắm mặt: chẻ) | `3` `L` | ĐẠP / CHẺ |
| 4 Tuýt (nhắm mặt: lái) | `4` `U` | TUÝT / LÁI |
| Áp sát, đẩy | giữ phím tới, hoặc `6` | Giữ cần tới (tự động) |
| Đỡ | buông phím đi, hoặc giữ `8` `Space` | Buông cần (tự động) |

`Esc` tạm dừng, `Enter` bỏ qua màn vào sân và giờ nghỉ giữa hiệp.

## Chạy

```bash
npm ci
npm run dev                 # http://127.0.0.1:5173/
npm run dev -- --host       # mở thêm cho điện thoại cùng Wi-Fi
npm test
npm run build && npm run preview
npx wrangler dev -c server/wrangler.toml    # máy chủ đấu online, cổng 5190
node --experimental-websocket server/try.mjs # thử máy chủ
npx wrangler deploy -c server/wrangler.toml  # đưa máy chủ lên; địa chỉ của nó nằm trong .env.production
```

## Cấu trúc

```
src/
  core/      engine (xoá phông), arena, màn vào sân, trọng tài, camera, cài đặt
  combat/    config (mọi thông số), combat (trọng tài), scoring (luật), fx
  fighters/  fighterCore (logic, không đồ hoạ), poses + rig (dáng, IK), face (khuôn mặt, tóc), fighter (hiển thị)
  career/    luật chế độ Giải đấu: lịch, điểm, điều kiện dự, bốc thăm, nhánh đấu
  ai/        aiController (các mức máy), training (8 bài tập)
  input/     keyboard (+ tay cầm), touch
  net/       lockstep (hai máy cùng chạy một trận), online (WebSocket + WebRTC)
  ui/        hud, menu, lobby (đấu online), career (giải đấu), shell (xoay ngang, PWA)
  audio/     sfx (tổng hợp Web Audio)
server/      máy chủ ghép trận, phòng, xếp hạng (Cloudflare Worker + Durable Object); rules.js tính điểm
scripts/     dựng lại nhân vật: blender/build.sh (người, võ phục, giáp, ảnh bề mặt bằng Blender), model.mjs (khớp, trọng số da), build-character.mjs (gắn xương, xuất GLB), bake-motion.mjs (mocap → motion.json), video/ (quay video demo)
```

Thông số đòn: [COMBAT.md](COMBAT.md) · Nghiên cứu luật: [RESEARCH.md](RESEARCH.md) · Nguồn tài nguyên: [ASSETS.md](ASSETS.md)
