# COMBAT — frame data và thông số cảm giác chơi

Nguồn duy nhất là [`src/combat/config.js`](src/combat/config.js): sửa ở đó, bảng này chỉ để đọc.
Thời gian tính bằng giây, khoảng cách bằng mét. Mô phỏng chạy bước cố định 1/120 giây.

## Bốn nút, mười đòn

| Nút | Bình thường | Kéo cần lên (MẶT) |
|---|---|---|
| ĐÁ | gần hơn 1,75 m: tạt chân trước; xa hơn: tạt chân sau | sát người (dưới 1,15 m): chẻ; gần: tạt mặt chân trước; xa: tạt mặt chân sau |
| ĐÁ liên tiếp | tạt đổi chân, tối đa 3 cú | tạt mặt đổi chân |
| CẮT | đá cắt chân trước (đạp chặn) | đá móc |
| XOAY | đá xoay sau | đá móc xoay |
| ĐỠ | giữ để đỡ; giữ ĐỠ + ĐÁ = đấm giáp; bấm ngay sau khi nhấc chân = giả đòn | |

Cự ly đổi chân nằm ở `PICK`, luật chọn đòn ở `moveFor()`.

## Bảng đòn

| Đòn | Tên Hàn | Điểm | Khởi động | Va chạm | Hồi đòn | Hồi khi hụt | Hồi khi bị né hoàn hảo | Tầm trúng | Tầm kể cả lướt |
|---|---|---|---|---|---|---|---|---|---|
| Đấm thẳng | Jireugi | 1 | 0,20 | 0,06 | 0,24 | 0,42 | 0,57 | 1,04 | 1,49 |
| Đá tạt chân trước | Ap-bal dollyo chagi | 2 | 0,26 | 0,07 | 0,30 | 0,48 | 0,63 | 1,36 | 2,16 |
| Đá tạt mặt chân trước | Ap-bal eolgul dollyo | 3 | 0,31 | 0,07 | 0,34 | 0,52 | 0,67 | 1,19 | 2,09 |
| Đá tạt chân sau | Dollyo chagi | 2 | 0,34 | 0,08 | 0,38 | 0,56 | 0,71 | 1,42 | 2,37 |
| Đá tạt mặt chân sau | Eolgul dollyo chagi | 3 | 0,39 | 0,08 | 0,44 | 0,62 | 0,77 | 1,21 | 2,21 |
| Đá chẻ | Naeryo chagi | 3 | 0,42 | 0,10 | 0,46 | 0,64 | 0,79 | 1,11 | 2,11 |
| Đá cắt (đạp chặn) | Yeop chagi | 2 | 0,28 | 0,08 | 0,34 | 0,52 | 0,67 | 1,44 | 2,14 |
| Đá móc | Huryeo chagi | 3 | 0,38 | 0,08 | 0,42 | 0,60 | 0,75 | 1,19 | 1,99 |
| Đá xoay sau | Dwit chagi | 4 | 0,48 | 0,08 | 0,50 | 0,68 | 0,83 | 1,42 | 2,27 |
| Đá móc xoay | Dwi huryeo chagi | 6 | 0,54 | 0,09 | 0,56 | 0,74 | 0,89 | 1,21 | 2,21 |

"Hồi khi hụt" chính là cửa sổ phản đòn: đòn trả phải **chạm** trong lúc đó mới tính là PHẢN ĐÒN.
Ví dụ đối thủ tạt chân sau hụt (0,56), bạn tạt chân trước lại mất 0,26 → còn 0,30 giây để bấm; né hoàn hảo thì còn 0,45.

## Lùi nhịp và phản đòn

| Tên trong `CFG` | Giá trị | Ý nghĩa |
|---|---|---|
| `backStep` | 1,0 m / 0,26 giây | "Lùi 1 nhịp", luôn cố định để đoán được |
| `stepCancel` | 0,55 | Sau 55% bước lùi thì ra đòn được |
| `perfectWindow` | 0,16 | Bắt đầu lùi trong khoảng này trước khi đòn chạm = NÉ HOÀN HẢO |
| `whiffExtra` | 0,18 | Đá hụt thì hồi đòn lâu thêm |
| `perfectExtra` | 0,15 | Né hoàn hảo thì cửa sổ dài thêm nữa |
| `commit` | 0,55 | Sau 55% khởi động, đòn hết đuổi theo mục tiêu → lùi sớm quá sẽ bị đuổi kịp |
| `overshoot` | 0,1 m | Đòn đi sâu quá mục tiêu; nhiều quá thì hai người dính nhau, chân đá bị co |
| `hopBack` | 0,3 m | Đứng sát quá thì vừa đá vừa nhảy lùi để có chỗ duỗi chân |
| `carry` | 0,3 m | Đá hụt thì mất đà lao thêm tới trước, đối thủ mới trả đòn được |
| `buffer` | 0,2 | Nhớ nút bấm sớm |
| `comboMax` | 3 | Số cú đá liên hoàn tối đa |

Không có bất tử khi né: trúng hay hụt chỉ do khoảng cách thật. Va chạm là quả cầu đặt tại điểm bàn chân/nắm tay
vươn tới theo `ext` và `y`; IK kéo chân tay của nhân vật tới đúng điểm đó nên hình và va chạm khớp nhau.

Trong bài tập, đối thủ ra đòn chậm hơn (×1,3) và hồi đòn lâu thêm 0,2 giây (`src/ai/training.js`).

## Cân bằng AI

Trung bình 16 trận máy đấu máy, chỉ để so các mức với nhau. Điểm mỗi hiệp; hiệp ngắn là do dừng vì chênh 15 điểm:

| Cặp | Điểm mỗi hiệp | Độ dài hiệp |
|---|---|---|
| Khó – Trung bình | 17,8 – 4,6 | 39 giây |
| Trung bình – Dễ | 18,3 – 5,9 | 47 giây |
| Dễ – Dễ | 18,8 – 20,6 | 82 giây |
| Trung bình – Trung bình | 19,8 – 18,3 | 78 giây |
| Khó – Khó | 22,8 – 21,5 | 74 giây |

## Luật trong game

Theo thể thức thắng 2 trong 3 hiệp của luật WT 06/2026; thông số ở `RULES` trong `config.js`, cài đặt ở `src/combat/scoring.js`.

| Tình huống | Xử lý |
|---|---|
| Điểm | Đấm giáp 1, đá giáp 2, đá mặt 3, xoay giáp 4, xoay mặt 6. Về 0 khi sang hiệp mới |
| Chênh 15 điểm | Dừng hiệp, người dẫn thắng hiệp |
| Gam-jeom | Đối thủ +1; trong 10 giây cuối +2. Đủ 5 lần trong hiệp thì thua hiệp |
| Bị phạt khi | Ra khỏi vạch; cả hai không đánh 3 giây thì "Gong-gyeok", thêm 3 giây thì phạt; một bên 10 giây không tấn công |
| Hoà điểm hiệp | Xét lần lượt: điểm đá xoay, đá mặt, đá giáp, đấm, gam-jeom, số lần trúng, rồi trọng tài chọn |
| Áp sát 1,2 giây không ai ra đòn | "Kal-yeo", tách hai người, không phạt |
| Ngã vì trúng đòn | "Kal-yeo", dừng giờ, đếm tới 8, "Kye-sok" |

Khác luật thật: hiệp 90 giây (luật mặc định 2 phút), nghỉ 10 giây, bỏ khiếu nại video và các lỗi ôm, đẩy, đá dưới thắt lưng (game không có động tác đó).
