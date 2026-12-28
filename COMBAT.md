# COMBAT — frame data và thông số cảm giác chơi

Nguồn duy nhất là [`src/combat/config.js`](src/combat/config.js): sửa ở đó, bảng này chỉ để đọc.
Thời gian tính bằng giây, khoảng cách bằng mét. Mô phỏng chạy bước cố định 1/120 giây.

## Nút và đòn

| Nút | Bụng | Mặt (kéo cần lên) |
|---|---|---|
| 1 TRƯỚC | Vòng cầu chân trước | Vòng cầu chân trước |
| 2 SAU | Vòng cầu chân sau | Vòng cầu chân sau |
| 3 ĐẠP / CHẺ | Đạp chân trước, tầm gần | Chẻ chân trước, tầm gần |
| 4 TUÝT / LÁI | Tuýt: xoay người đạp gót, tầm gần | Lái: xoay người móc gót, tầm gần |
| giữ cần TỚI + 3 | Đạp chân sau, tầm xa | Chẻ chân sau, tầm xa |
| giữ cần TỚI + 4 | Tuýt tầm xa | Lái tầm xa |
| giữ cần TỚI + 2 | Xoay 360 | Xoay 360 (gạt chéo lên) |
| 1 khi áp sát (gần hơn 1,05 m) | Đấm bụng | Tạt mặt |
| 2 khi áp sát | Tạt bụng | Tạt mặt |
| 1, 2 nối nhịp | vòng cầu đổi chân, tối đa 3 cú | vòng cầu mặt đổi chân |

Đẩy xong bấm đòn khác ngay thì đòn đó nối luôn.

Tự động cho người chơi (`assist()` trong `fighterCore.js`, máy không dùng):

- Buông cần: tự đỡ cú đang tới. Đỡ xong một cú thì 0,8 giây sau mới đỡ được tiếp (`guardGap`, áp dụng cho cả máy).
- Giữ cần tới: đi tới rồi dừng ở cự ly đá vừa tầm (`holdGap` 1,25 m), không tự dính vào người.
- Vừa kéo tới để đẩy mà đối thủ ra đòn: rút tay về, khỏi bị phạt.

Nhịp bước (`Flick` trong `touch.js`, xử lý ở `flush()`), cảm ứng và bàn phím như nhau. Gốc cần đi theo ngón nên đổi hướng là ăn ngay; đang nhảy bước mà giữ ngược lại thì bước đó bị cắt. Kéo qua kéo lại thì mỗi lần kéo là một bước nhảy theo ngón:

- Ra sau: ấn hoặc kéo là lùi ngay 1 nhịp, giữ thì đi lùi tiếp; đang đá dở hay choáng mà vẫn giữ thì xong là lùi. Kéo 2 lần là 2 nhịp, né được 2 cú liền. Nhịp thứ 3, hoặc giữ lùi quá lâu, là phạm lỗi.
- Tới: giữ là đi; kéo trượt nhanh hoặc ấn 2 lần liền thì nhảy bước, nếu bước đó đã tới gần thì vào sát hẳn, đòn tầm xa đang tới sẽ dư chân (đòn chân trước đá kịp thì chặn được). Đang sát mà kéo tới nữa: đẩy ra.
- Chỉ đẩy được khi đúng luật (`canPush()`): đối thủ không đang tung đòn, cú đẩy trước đã qua 2 giây. Sát vạch vẫn đẩy được nhưng phải đá theo.

Bấm dồn: từ lúc ra một cú mà bấm đòn hoặc kéo cần tới từ 2 lần trở lên thì mất nhịp: không nối được liên hoàn, thu chân chậm thêm 0,1 giây (`presses`, `mash`), và cú đó bị coi như lặp bài (xem Lặp bài). Muốn liên hoàn thì bấm đúng một lần cho mỗi cú.

Bàn phím có thêm phím tắt: 5 đấm, 6 áp sát/đẩy, 7 xoay 360, 8 giữ để đỡ (bấm ngay sau khi nhấc chân = giả đòn).

Luật chọn đòn ở `moveFor()`. Nút sáng viền xanh khi đối thủ đang đứng vừa tầm của đòn sẽ ra (`label()` trong `touch.js`).

## Bảng đòn

| Đòn | Tên Hàn | Điểm | Khởi động | Va chạm | Hồi đòn | Hồi khi hụt | Vừa tầm lúc bấm (m) | Riêng |
|---|---|---|---|---|---|---|---|---|
| Đấm bụng | Momtong jireugi | 1 | 0,15 | 0,06 | 0,18 | 0,38 | 0,74–1,43 | – |
| Đẩy | Milgi | – | 0,12 | 0,07 | 0,20 | 0,40 | tới 1,09 | – |
| Vòng cầu chân trước | Ap-bal dollyo chagi | 2 | 0,195 | 0,07 | 0,215 | 0,415 | 1,00–1,55 | chặn áp sát |
| Vòng cầu mặt chân trước | Ap-bal eolgul dollyo chagi | 3 | 0,23 | 0,07 | 0,25 | 0,45 | 0,90–1,50 | chặn áp sát |
| Vòng cầu chân sau | Dollyo chagi | 2 | 0,25 | 0,08 | 0,27 | 0,57 | 1,30–2,05 | đuổi theo |
| Vòng cầu mặt chân sau | Eolgul dollyo chagi | 3 | 0,29 | 0,08 | 0,32 | 0,62 | 1,30–1,95 | đuổi theo |
| Tạt bụng khi áp sát | Geunjeop dollyo chagi | 2 | 0,195 | 0,07 | 0,235 | 0,435 | 0,78–1,12 | – |
| Tạt mặt khi áp sát | Geunjeop eolgul chagi | 3 | 0,25 | 0,08 | 0,27 | 0,47 | 0,75–0,98 | – |
| Chẻ chân trước | Ap-bal naeryo chagi | 3 | 0,28 | 0,09 | 0,29 | 0,49 | 0,85–1,45 | – |
| Chẻ chân sau | Naeryo chagi | 3 | 0,32 | 0,09 | 0,33 | 0,63 | 1,35–2,00 | đuổi theo |
| Đạp bụng chân trước | Ap-bal mireo chagi | 2 | 0,26 | 0,08 | 0,27 | 0,47 | 0,80–1,45 | chặn áp sát |
| Đạp bụng chân sau | Mireo chagi | 2 | 0,28 | 0,08 | 0,31 | 0,61 | 1,40–2,10 | đuổi theo |
| Tuýt (xoay vào bụng) | Dwi chagi | 4 | 0,33 | 0,08 | 0,33 | 0,53 | 1,05–1,65 | – |
| Tuýt (xoay vào bụng, giữ TỚI) | Dwi chagi | 4 | 0,33 | 0,08 | 0,33 | 0,63 | 1,45–2,15 | đuổi theo |
| Lái (xoay vào mặt) | Dwi huryeo chagi | 6 | 0,375 | 0,08 | 0,365 | 0,565 | 0,95–1,60 | – |
| Lái (xoay vào mặt, giữ TỚI) | Dwi huryeo chagi | 6 | 0,375 | 0,08 | 0,365 | 0,665 | 1,40–2,10 | đuổi theo |
| Xoay 360 bụng | Dolgae chagi | 4 | 0,425 | 0,08 | 0,365 | 0,665 | 1,60–2,40 | đuổi theo |
| Xoay 360 mặt | Eolgul dolgae chagi | 6 | 0,48 | 0,08 | 0,40 | 0,70 | 1,60–2,35 | đuổi theo |

Né hoàn hảo thì đối thủ hồi lâu thêm 0,15 giây.

## Khoảng cách

Mỗi cú đá có `near`–`far`: đứng cách nhau từng đó **lúc bấm** thì trúng người đứng yên. Gần hơn là dư chân, xa hơn là không tới.
Vòng khắc chế (bài thử "khoảng cách" trong `tests/combat.test.js`):

- **Đòn xa** (`chase`, hoặc `long` khi giữ cần TỚI) đuổi theo người lùi (`CFG.chase`): bấm lúc đang vừa tầm thì lùi 1 nhịp vẫn dính, phải lùi liền 2 nhịp; bấm lúc đã ở cuối tầm thì 1 nhịp là thoát. Đuổi bao lâu thì chân tới muộn bấy lâu (`glide`). Hụt hoặc dư chân thì hở lâu thêm `whiffFar`.
- **Áp vào** phá đòn xa: đòn xa không tự co lại nên dư chân.
- **Đòn chân trước** (`stop`) chặn được người áp vào: đã duỗi được `meet` phần thời gian mà họ đang lao tới thì chạm luôn. Bấm sau khi họ đã vào sát thì muộn.
- **Lùi 1 nhịp** đúng lúc né được đòn gần. Kéo lùi 2 cái liền thì nhịp sau nối sớm (`stepAgain`).
- Liên hoàn: cú sau dùng tầm `link`; cú trước đá hụt thì mất đà, cú sau chậm thêm (`linkMiss`).

Đo bằng máy đấu máy (16 hiệp 45 giây mỗi cặp): máy Đỉnh cao thắng mọi kiểu bấm loạn, 14–16 hiệp trên 16; người chỉ biết lùi 1 nhịp thua hết.

**Khi nào có điểm** (`off()` trong `combat.js`, thông số `CFG.full`): chỉ xét khoảng cách, riêng lúc bị đón đòn thì có thể trượt (xem dưới).

- Mặt: chạm bất kỳ chỗ nào của bàn chân vào đầu là có điểm, trừ khi đứng dính sát (tâm bàn chân cách trục người dưới 0,15 m).
- Thân: cả bàn chân phải nằm trên giáp, tức tâm bàn chân cách trục người 0,21–0,30 m và lệch ngang không quá 0,12 m. Xa quá thì "SƯỢT", gần quá thì "DƯ CHÂN", cả hai đều 0 điểm. Dư chân (`jam()`): người bị đá không khựng, người đá hở như đá hụt; riêng khi hai người cùng đá và cùng lướt thì chạm là có điểm, trừ khi họ đá hụt rồi trôi sát vào. Trúng lưng: xem mục Đón đòn.
- Đứng dính sát (0,75 m) thì chân chưa duỗi: chỉ đấm, tạt mặt và đạp chân trước (tự bật lùi lấy chỗ) còn ăn điểm, muốn đá khác thì phải đẩy ra trước.

"Hồi khi hụt" chính là cửa sổ phản đòn: đòn trả phải **chạm** trong lúc đó mới tính là PHẢN ĐÒN.
Ví dụ đối thủ đá vòng cầu chân sau hụt (0,57), bạn đá chân trước lại mất 0,195 → còn 0,375 giây để bấm; né hoàn hảo thì còn 0,525.
Không có chiếu chậm hay đứng hình khi trúng đòn: trận đấu luôn chạy đúng tốc độ thật.
Hình cũng vậy (`afterHit` trong `poses.js`): chân chạm rồi thu về liền mạch; đá hụt bị hở lâu thì chân vẫn thu về đúng nhịp thường, phần hở còn lại đứng thủ, không kéo dãn hình.

## Lùi nhịp và phản đòn

| Tên trong `CFG` | Giá trị | Ý nghĩa |
|---|---|---|
| `backStep` | 0,7 m / 0,28 giây | "Lùi 1 nhịp", luôn cố định để đoán được |
| `stepCancel` | 0,45 | Sau 45% bước lùi thì ra đòn được |
| `perfectWindow` | 0,15 | Bắt đầu lùi trong khoảng này trước khi đòn chạm = NÉ HOÀN HẢO |
| `whiffExtra` | 0,2 | Đá hụt thì hồi đòn lâu thêm |
| `perfectExtra` | 0,15 | Né hoàn hảo thì cửa sổ dài thêm nữa |
| `commit` | 0,5 | Sau 50% khởi động, đòn hết đuổi theo mục tiêu → lùi sớm quá sẽ bị đuổi kịp |
| `overshoot` | 0,1 m | Đòn đi sâu quá mục tiêu; nhiều quá thì hai người dính nhau, chân đá bị co |
| `stepAgain` | 0,5 | Kéo lùi 2 cái nhanh: xong 50% nhịp đầu là nối nhịp sau |
| `carry` | 0,3 m | Đá hụt thì mất đà lao thêm tới trước, đối thủ mới trả đòn được |
| `buffer` | 0,2 | Nhớ nút bấm sớm |
| `comboMax` | 3 | Số cú đá liên hoàn tối đa |

Không có bất tử khi né: trúng hay hụt chỉ do khoảng cách thật. Va chạm là quả cầu đặt tại điểm bàn chân/nắm tay
vươn tới theo `ext` và `y`; IK kéo chân tay của nhân vật tới đúng điểm đó nên hình và va chạm khớp nhau.

Trong bài tập, đối thủ ra đòn chậm hơn (×1,75) và hồi đòn lâu thêm 0,2 giây (`src/ai/training.js`).

## Đón đòn (`CFG.counter`)

Để người thủ có cửa trước người lao vào đánh liên tục. Có hiệu lực khi đối thủ đang tung đòn mà mình đã nghỉ ra đòn ít nhất 0,33 giây (`ready`), nên bấm loạn thì không bao giờ được hưởng.

Khởi động khi đón (`speed`): đạp ×0,58, đạp chân sau ×0,62 (gặp vòng cầu đơn thì không được hưởng), tuýt ×0,95, lái ×1,1, đòn khác như thường. Vừa lao tới thì không tính là đón, trừ cú đấm vào người đang nối liên hoàn hoặc lặp bài.

Khả năng cú đang tới trượt khỏi người đón (`slip`, 0 điểm, hở như đá hụt); không trượt thì cả hai cùng có điểm:

| Đón bằng | Vòng cầu | Tuýt, lái | 360, cú nối của kẹp leo |
|---|---|---|---|
| Vòng cầu | – | 70% | – |
| Đạp | thua, xem dưới | 70% | 70% |
| Chẻ | 50% | xem dưới | 70% |
| Tuýt, lái | 70% | – | 70% |
| Đấm | 40% | – | 70% |

- **Đạp gặp vòng cầu đơn** (bụng hay mặt), khi vòng cầu đã đi quá 35% khởi động (`outkick`): gặp **chân trước** thì cú đạp trượt 95%, bị trúng trước thì còn bị chặn đứng. Gặp **chân sau** thì trượt 50%, nên cả hai đều có cửa ăn điểm; cú đạp đã trượt thì 40% (`RULES.low`) bị phạt đá thấp. Đạp chỉ còn ăn khi họ mới nhấc chân, hoặc đá hụt rồi. Cú nối của kẹp leo không tính: đạp vẫn trị được.
- **Chẻ gặp tuýt** (`clash`), ai ra trước cũng vậy: đá cùng chân (cùng trái hoặc cùng phải) thì 85% chẻ ăn, ngược chân thì 85% tuýt ăn. **Chẻ gặp lái**: 50–50. Mỗi lần chỉ một bên có điểm.
- Chân nào (`footOf`): vào hiệp CHUNG chân trái trước, HONG chân phải trước; đá chân sau xong thì chân đó xuống trước (`swap`). Hình và luật dùng chung một giá trị.
- **Lưng** (`back` của từng đòn, đo từ góc hông trong `poses.js`): tuýt quay lưng từ 28% khởi động tới hết va chạm, lái 25–70%, 360 20–52%. Trúng lưng thì vòng cầu, chẻ vẫn có điểm; đạp chỉ 10% có điểm nhưng vẫn chặn đứng, hất ra, dễ làm ngã; tuýt không có điểm nên hai cú tuýt cùng lúc là 0–0.
- Đang tuýt, lái mà ăn vòng cầu vào lưng trước thì cú xoay lệch, 70% trượt (`jolt`).
- Trúng đòn đúng lúc vừa đá hụt thì choáng thêm 0,1 giây (`stun`).
- Đá bị đỡ thì hồi đòn lâu thêm 0,15 giây (`blockExtra`), người đỡ trả đòn được.
- Bắt bài (`read`): đối thủ vừa nếm đòn nào (trúng hay đỡ) trong 2,5 giây mà ra lại đúng đòn đó thì khi bị đỡ hở thêm 0,15 giây nữa, tức 0,3, và tay người đỡ về ngay sau 0,3 giây (`gap`, thường là 0,8) nên cú lặp sau nữa cũng đỡ được. Cú nối liên hoàn không tính là lặp.
- Đấm trúng chỉ làm khựng 0,2 giây, đá thì 0,28 (thân) và 0,395 (mặt).

**Kẹp leo** (cú nối, `linked`): tốn sức và khó ăn đủ. Cú thứ 2 tốn 2,5 lần, cú thứ 3 tốn 4 lần một cú thường, trúng cũng không được hoàn sức (`gas.link`). Chân tới người rồi vẫn phải đủ chắc mới có điểm (`climb`), không thì "SƯỢT": 0 điểm, chỉ đẩy nhẹ:

| Bài này đã ăn điểm | 0 cú | 1 cú | 2 cú |
|---|---|---|---|
| Cú nối vào giáp | 70% | 45% | 12% |
| Cú nối lên mặt | 30% | 10% | 2% |

Đá 3 cú vào giáp người đứng yên: 30% ăn 1 cú, 63% ăn 2, 7% ăn cả 3. Leo mặt cả 3 cú: 20% ăn được từ 2 cú trở lên. Bài tập "Đá kẹp leo" và đá bao không tính phần may rủi này. Máy cũng theo đúng luật đó, và chỉ kẹp khi còn khoẻ.

**Lặp bài** (`stale`): ra cùng một nút tới lần thứ 3 mà mỗi lần cách nhau dưới 2,2 giây, hoặc bấm dồn trong một cú. Đòn không chậm đi, nhưng họ đón đúng đòn khắc chế thì cú đó trượt chắc, hai bên cùng đá thì trượt 70%. Đổi đòn, nghỉ một nhịp, hoặc đón trúng nhịp thì hết. Cú nối liên hoàn không tính là lặp. Cú trượt vì lặp thì hiện "BẮT BÀI!".

Vòng khắc chế theo khoảng cách: xem mục Khoảng cách. Theo đòn:

| Gặp | Thì |
|---|---|
| Nhích tới rồi đấm | Đạp hoặc chẻ tại chỗ: đấm vào chân đang đạp, đang chẻ thì 0 điểm, trúng chân là cú đấm bị chặn đứng, đạp còn hất ra xa (`push.dap`). Hoặc đứng yên đỡ rồi đá trả |
| Nhích tới rồi đá trước, đạp, chẻ, tuýt | Đỡ rồi trả, hoặc lùi 1 nhịp rồi đá |
| Đứng thủ chờ đỡ | Đá liên hoàn |
| Đạp | Đá trước: nhanh hơn hẳn và chặn được cú đạp. Đá sau thì năm ăn năm thua, nhưng cú đạp dễ bị phạt đá thấp. Hoặc đỡ rồi trả, lùi rồi trả. Đạp tốn sức hơn, chậm hơn, tại chỗ ngắn hơn đá trước |
| Tuýt, lái | Đá trước, đá sau hoặc đạp vào lưng; tuýt thì chẻ cùng chân |
| Đá trước, đá sau | Tuýt, lái, chẻ, hoặc đỡ rồi trả. Đá trước nhanh quá nên phải đoán trước mới kịp |
| 360, kẹp leo, đá liên hoàn | Áp sát rồi đấm, đạp, chẻ, tuýt, lái. Đang kéo tới thì cú nối của họ dư chân 70% (`stepIn`), cú đấm trúng thì cắt luôn liên hoàn. Kẹp leo trúng cú đầu rồi thì lùi hoặc áp vào ngay lúc hết choáng là cú sau hụt |
| Đá xong bị họ lùi rồi đá trả | Vòng cầu hụt thì kéo lùi ngay (`canPull`, sau `pull` 0,04 giây thu chân): họ trả chậm từ 0,1 giây thì 1 nhịp là thoát, trả tức thì thì phải 2 nhịp |

## Hai người cùng đá

- Đang tung đòn mà trúng một cú đá thì đòn vẫn đi tiếp, hai bên cùng ghi điểm nếu cùng chạm.
- Ngoại lệ: trúng cú đạp thì đòn bị chặn (vòng cầu đơn thì cú đạp thường trượt trước, xem Đón đòn), trừ khi cú đá của mình còn dưới 0,08 giây là chạm (`both`) (đang tuýt, lái thì 60% ngã, đang xoay 360 thì 5%, xem `RULES.trip`); trúng lái hoặc xoay 360 vào mặt, hoặc cú nào làm ngã, thì cũng dừng.

## Thể lực (`CFG.gas`, `CFG.tired`)

Chỉ để chặn người bấm loạn xạ, không để cản lối đánh nhanh. Mỗi cú đá tốn 0,045 (đá mặt 0,055, đạp 0,065, đòn xoay 0,09, đấm 0,025), mỗi bước nhảy 0,012; trúng đối thủ thì được trả lại 60%, bị đỡ hay đá gió thì không. Đứng yên hồi 0,26 mỗi giây, đang đi 0,2. Sang hiệp mới thì đầy lại.
Dưới 0,35 bắt đầu chậm; cạn sạch thì khởi động ×1,4, hồi đòn ×1,5, đi chậm 30%. Bước lùi không chậm đi để người chơi vẫn đoán được cú né.
Đá trượt liên tục không nghỉ: chừng 13 cú đầu bình thường rồi mới chậm dần. Đánh bình thường thì không bao giờ chậm (máy đấu máy: 0% thời gian bị chậm); kẹp leo 3 cú hai lần liền thì hụt hơi.

Chế độ Giải đấu có thêm thể lực từ ba tuần chuẩn bị (`src/career/camp.js`): nó không đụng thanh sức mà đổi thời gian choáng khi trúng đòn, từ ×0,8 (thể lực 100) tới ×1,12 (thể lực 20). Máy Khó đấu máy Khó: ×0,85 thắng 60%, ×1 thắng 48%, ×1,1 thắng 42%. Đấu máy thường và đấu online luôn là ×1.

## Bị đếm, knock-out (`RULES.down`)

| Loại đòn | Ngã ngay cú đầu | Chịu được | Mỗi cú sau đó thêm | Knock-out từ lần đếm thứ 3 |
|---|---|---|---|---|
| Đấm bụng | 0% | 7 cú | 1% | 8% |
| Đạp | 0,2% | – | 0% | 10% |
| Đá giáp (2 điểm) | 0,2% | 6 cú | 0,4% | 10% |
| Xoay vào giáp (4) | 1,5% | 3 cú | 1,5% | 18% |
| Đá mặt (3) | 1,5% | 3 cú | 1,2% | 20% |
| Lái, 360 vào mặt (6) | 8% | 2 cú | 5% | 35% |

Tất cả nhân với độ mệt theo giờ thi đấu (`fatigue`: 0,75 đầu trận → 1,3 cuối hiệp 3). Số cú đếm riêng từng loại; nghỉ giữa hiệp hoặc vừa được đếm xong thì còn một nửa. Một cú không bao giờ quá 25% (`downMax`).
Đo bằng máy đấu máy (250 trận mỗi mức): 0,5–0,8 lần đếm mỗi trận, knock-out dưới 1%.

## Máy đấu

Máy chỉ thấy đòn của bạn sau một khoảng trễ (`react`), không đọc nút bấm. Đòn nào khởi động nhanh hơn khoảng đó thì máy không kịp né. Thông số ở `AI_PRESETS` trong `src/ai/aiController.js`.

| | Dễ | Vừa | Khó | Đỉnh cao | Vô địch |
|---|---|---|---|---|---|
| Trễ phản xạ (giây) | 0,28 | 0,2 | 0,16 | 0,12 | 0,1 |
| Chọn đúng cách tránh đòn xa, đòn gần (`read`) | 25% | 65% | 88% | 97% | 100% |
| Khởi động đòn | ×1,25 | ×1,05 | ×1 | ×1 | ×1 |
| Né / đỡ khi thấy đòn | 30% / 50% | 45% / 42% | 52% / 38% | 66% / 32% | 64% / 36% |
| Trả đòn khi bạn đá hụt | 30% | 60% | 70% | 95% | 100% |
| Đỡ xong đá trả, bị đỡ thì nối cú khác, không xoay vào người thủ sẵn (`punish`) | 0% | 15% | 50% | 90% | 100% |
| Chờ bạn đứng yên mới đá (`aim`) | 0% | 30% | 50% | 95% | 100% |
| Nghỉ giữa hai lần ra đòn (giây) | 1,6–2,85 | 0,95–1,9 | 0,7–1,6 | 0,52–1,15 | 0,32–0,8 |

Thấy bạn ra đòn, máy có lúc đón bằng đúng đòn khắc chế (`chooseAnswer`, 50% × `read` × `counter`; họ đang lặp bài thì 100% × `read`); vòng cầu hụt thì có lúc lùi lại ngay (50% × `read`).

Thấy đối thủ lặp một đòn thì máy đổi cách đánh theo đòn đó (`stopIt`): đấm thì đạp, chẻ chặn lại; đòn khác thì đón bằng đòn khắc chế (100% × `read`, lúc thường thì 50% × `read` × `counter`), không thì đứng đỡ rồi trả bằng cú nhanh nhất vừa tầm.

"Vô địch" chỉ gặp ở các giải lớn nhất và ở máy đấu thay trong online trên 2000 điểm, không chọn được trong Đấu máy.

Trong Giải đấu, mức máy = sức của đối thủ + `up` của giải (`levelOf` trong `src/career/career.js`): Vô địch châu lục +100, Đại hội châu lục +150, Masters và vòng loại Thế giới +200, Masters Final +300, Siêu Cúp +350, Đại hội Thế giới +400. Điểm mức máy: 800 Dễ, 1150 Vừa, 1600 Khó, 2000 Đỉnh cao, 2400 Vô địch.

## Di chuyển

Vị trí là hai chiều `(x, z)`; hai người luôn quay mặt vào nhau cho tới khi đòn đã khoá hướng (`commit`). CHUNG luôn ở bên trái màn hình
vì máy quay đứng vuông góc với đường nối hai người. Đi tới `walk` 2 m/giây, đi lùi 1,3, đi vòng `walkSide` 2,3 (lách đúng lúc họ vừa ra đòn thì cú đá sau, cú đạp hụt hẳn, cú đá trước vẫn sượt); `accel` 24 m/s² để lấy đà và hãm từ từ; lùi không bị chặn ở mép sân.
Đổi động tác giữa chừng (đang đi mà đá, nhảy bước hay rút chân) thì giữ đà đang có, tối đa bằng tốc độ đi (`brake()`, `coast()`): chân vẫn chạm đúng lúc, đúng tầm. Đòn đổi đích giữa chừng thì chỉ đi nhanh chậm dần trên phần đường còn lại.

## Luật trong game

Theo thể thức thắng 2 trong 3 hiệp của luật WT 06/2026; thông số ở `RULES` trong `config.js`, cài đặt ở `src/combat/scoring.js`.

| Tình huống | Xử lý |
|---|---|
| Điểm | Đấm bụng 1, đá bụng 2, đá mặt 3, đòn xoay vào bụng (tuýt, 360) 4, vào mặt (lái, 360) 6. Về 0 khi sang hiệp mới |
| Chênh 15 điểm | Dừng hiệp, người dẫn thắng hiệp. Từ bán kết trở lên (cả trận tranh huy chương đồng) thì bỏ luật này, đấu hết giờ. Phòng riêng và giải của nhóm bạn: chủ phòng chọn 15 điểm hoặc không dùng (giải thì áp cho mọi vòng) |
| Gam-jeom | Đối thủ +1; ra vạch, ngã, né tránh trong 10 giây cuối thì +2. Đủ 5 lần trong hiệp thì thua hiệp |
| Trình tự phạt | "Kal-yeo" → dừng giờ (`kalyeoTime` 0,7 giây) → trọng tài chỉ người phạm lỗi, bảng điểm mới đổi (`signalTime` 2,1 giây) → đi bộ về chỗ → "Kye-sok" |
| Ra vạch | Chân chạm ra ngoài hình bát giác (cạnh cách tâm 4 m), kể cả khi bị đá văng ra |
| Ngã | Ngã vì bị đạp lúc đang tuýt, lái, xoay: gam-jeom, trừ khi cú xoay vừa ăn điểm. Mệt mà đá xoay hụt thì có thể mất đà tự ngã (tối đa `slip` = 50% lúc cạn sức): gam-jeom. Ngã vì trúng đòn: đếm, không phạt |
| Trọng tài phạt | Chỉ người phạm lỗi, làm lại động tác lỗi (chỉ vạch, đẩy tay, nhấc gối, chỉ sàn, xua tay), rồi giơ nắm tay (`signalTime`). Lần thứ 4 báo "thêm 1 lỗi là thua hiệp". Luật mới không có hình minh hoạ nên động tác theo thói quen trên sàn |
| Vào lại sau khi ra vạch | Hai người đi bộ (`markSpeed`) về chỗ cách nhau như cũ, gần nơi vừa dừng, trong vạch khoảng 1 m (`resumeIn`, theo hướng dẫn trọng tài Paris 2024) |
| Lùi né | Lùi quá `evadeLimit` 1,88 m (nhịp thứ 3) mà không ra đòn. Né trúng cú đá cũng vẫn tính; ra đòn thì xoá hết, đứng lại thì quên dần 0,3 m mỗi giây |
| Đá thấp | Đạp vào người đang đá vòng cầu chân sau: cú đạp trượt thì 40% (`low`) chân đạp trúng dưới thắt lưng, gam-jeom |
| Nhấc chân doạ | 4 lần liền (`feintLimit`) không đá thật |
| Luật 5 giây | Một người 5 giây (`passiveLimit`) không ra đòn: gam-jeom. Cả hai đứng im 3 giây thì "Gong-gyeok", đủ 5 giây thì phạt người lùi hoặc cả hai. Đẩy không tính là ra đòn |
| Đẩy | Gam-jeom nếu đẩy đối thủ ra vạch mà không đá theo (có đá theo thì người ra vạch bị phạt), đẩy lúc đối thủ đang đá, hoặc đẩy tiếp trong 2 giây |
| Hoà điểm hiệp | Xét lần lượt: điểm đá xoay, đá mặt, đá giáp, đấm, gam-jeom, số lần trúng, rồi trọng tài chọn |
| Áp sát 3 giây (`clinchTime`) không ai ra đòn | "Kal-yeo", tách hai người, không phạt |
| Ngã vì trúng đòn | "Kal-yeo", dừng giờ, đếm tới 8, "Kye-sok" |

Khác luật thật: hiệp 90 giây (luật mặc định 2 phút), nghỉ 10 giây, bỏ khiếu nại video và lỗi ôm (game không có động tác đó).
