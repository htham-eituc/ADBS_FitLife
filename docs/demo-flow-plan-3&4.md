# Luồng demo & test tay - Phần 3 + 4

## 1. Thêm, điều chuyển và cho nhân viên nghỉ việc

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Chọn vai **Ban giám đốc** → **Nhân sự**. | Hiện danh sách nhân viên. |
| 2 | Bấm **Thêm nhân viên**. Nhập họ tên `Nhân viên demo`, điện thoại chưa dùng, lương cơ bản `8000000`, chức vụ **Lễ tân**, chi nhánh 1, ngày bắt đầu lùi về 1 tuần trước → **Tạo hồ sơ**. | Tạo được nhân viên mới ở chi nhánh 1. |
| 3 | Tìm nhân viên vừa tạo → nút **⋯** → **Sửa hồ sơ** → lương cơ bản `9000000`, ngày hiệu lực hôm nay → **Lưu thay đổi**. | Lương mới hiển thị `9.000.000`. |
| 4 | Nút **⋯** → **Điều chuyển** → chọn chi nhánh 2, ngày bắt đầu là ngày mai → **Áp dụng điều chuyển**. | Báo `Ngày điều chuyển không hợp lệ.`, không lưu. |
| 5 | Đổi ngày bắt đầu về hôm nay → **Áp dụng điều chuyển**. | Nhân viên chuyển sang chi nhánh 2. |
| 6 | Tải lại trang, bấm **Xem** nhân viên đó. | **Lịch sử phân công** có đủ 2 chi nhánh; **Lịch sử lương** có đủ 2 mức. |
| 7 | **Thêm nhân viên** chức vụ **Quản lý chi nhánh** vào chi nhánh 1 → **Tạo hồ sơ**. | Báo `Chi nhánh đã có quản lý.`, không lưu. |
| 8 | Nhân viên vừa tạo → **⋯** → **Nghỉ việc** → **Ngày nghỉ** là ngày mai → **Ghi nhận nghỉ việc**. | Báo `Ngày nghỉ không hợp lệ.`, không lưu. |
| 9 | Đổi **Ngày nghỉ** về hôm nay → **Ghi nhận nghỉ việc**, rồi bấm **Xem**. | Cột **Chức vụ** hiện `Đã nghỉ`; **Lịch sử phân công** có ngày kết thúc là hôm nay. |
| 10 | HLV 1 → **⋯** → **Xóa hồ sơ** → đồng ý. | Báo `Nhân viên đã có giao dịch hoặc lịch hẹn; hãy ghi nhận nghỉ việc.`, không xóa. |

## 2. Hai người đặt trùng giờ một HLV

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Mở 2 cửa sổ. Cửa sổ 1: vai **Hội viên** → **Lịch tập** → **Đặt lịch PT**. Cửa sổ 2: vai **Lễ tân** → **Lịch PT** → **Đặt lịch hộ hội viên**, chọn một hội viên khác. | Cả hai mở được form đặt lịch. |
| 2 | Hai bên chọn cùng HLV, cùng ngày, cùng giờ bắt đầu. | Giờ đó đều hiện là còn trống. |
| 3 | Bấm **Xác nhận đặt lịch** ở cả hai cửa sổ. | Chỉ một bên đặt được; bên còn lại báo `HLV đã có lịch ở giờ này.` |
| 4 | Cho hội viên vừa đặt được đặt thêm một buổi cùng giờ với HLV khác. | Báo `Hội viên đã có lịch ở giờ này.` |
| 5 | Hủy buổi đã đặt ở **Lịch sử** → tab **Buổi PT** → **Hủy**. Bên kia đặt lại. | Bên kia đặt được giờ đó. |

## 3. Dạy xong và đánh giá HLV

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Vai **Huấn luyện viên** → **Lịch dạy** → ở bảng **Buổi PT**, chọn một buổi đã qua giờ → **Hoàn thành**. | Buổi chuyển sang `Đã hoàn thành`; gói PT của hội viên bị trừ 1 buổi. |
| 2 | Tải lại trang. | Nút **Hoàn thành** của buổi đó không còn; số buổi không bị trừ thêm. |
| 3 | Vai **Hội viên** (đúng hội viên của buổi đó) → **Lịch sử** → tab **Buổi PT**. | Có buổi vừa hoàn thành, kèm nút **Đánh giá**. |
| 4 | Bấm **Đánh giá** → chọn `5 sao`, nhập nhận xét → **Gửi đánh giá**. | Cột cuối hiện `5/5`; nút **Đánh giá** biến mất, không đánh giá lần hai được. |
| 5 | Vai **Huấn luyện viên** → **Đánh giá**. | Có đánh giá vừa gửi; điểm trung bình và số đánh giá được cập nhật. |

## 4. Hoa hồng khi HLV đổi chi nhánh giữa tháng

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Chuẩn bị: HLV 1 có 2 buổi ở chi nhánh 1 vào các ngày trước, đã bấm **Hoàn thành** ở **Lịch dạy**. | Hai buổi `Đã hoàn thành` ở chi nhánh 1. |
| 2 | Vai **Ban giám đốc** → **Nhân sự** → HLV 1 → **⋯** → **Điều chuyển** sang chi nhánh 2, ngày hôm nay → **Áp dụng điều chuyển**. | HLV chuyển sang chi nhánh 2. Nếu HLV còn lịch từ hôm nay trở đi thì báo `HLV còn lịch hẹn từ ngày điều chuyển; hãy xử lý lịch trước.` |
| 3 | HLV 1 hoàn thành thêm 1 buổi ở chi nhánh 2, cùng tháng. | Buổi đó `Đã hoàn thành` ở chi nhánh 2. |
| 4 | Vai **Quản lý chi nhánh** (Quản lý 1) → **Bảng lương** → chọn tháng, năm → **Mức mỗi buổi (₫)** `150000` → **Lưu mức**. | HLV 1 ở chi nhánh 1: `2` buổi, hoa hồng `300.000`. |
| 5 | Nút hồ sơ ở góc trên → **Đổi tài khoản nhân viên** → **Quản lý 2**. | Mức đã là `150.000` (dùng chung cả hệ thống); HLV 1 ở chi nhánh 2: `1` buổi, hoa hồng `150.000`. |
| 6 | Vai **Huấn luyện viên** (HLV 1) → **Lương & hoa hồng** → cùng tháng. | **Buổi hoàn thành** `3`, **Hoa hồng dự tính** `450.000 ₫`; bảng **Theo chi nhánh** có đủ 2 dòng. |

## 5. Bán hàng và thanh toán

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Vai **Lễ tân** → **Bán hàng** → chọn chi nhánh. Ô **Mặt hàng** chọn 1 gói Gym → **Thêm vào hóa đơn** → **Lưu hóa đơn** khi chưa nhập hội viên. | Báo `Nhập đúng ID hoặc tên đầy đủ của hội viên, hoặc chọn hồ sơ trong kết quả tìm kiếm.`, không lưu. |
| 2 | Ô **Hội viên** nhập mã, ví dụ `HV0002`. Ở ô **Mặt hàng**, ghi lại số `Còn` của một sản phẩm. | Hiện `Đã chọn: HV0002 - Hội viên 2 - 0900000002`; có số tồn ban đầu để so sánh. |
| 3 | Thêm `2` sản phẩm đó bằng **Thêm vào hóa đơn** → **Lưu hóa đơn**. | Mở form thanh toán, hóa đơn `Chờ thanh toán`; tồn chưa giảm, gói chưa có trong hồ sơ. |
| 4 | **Hình thức thanh toán** chọn **Chuyển khoản** → bấm **Xác nhận đã thanh toán** hai lần liền. | Báo `Đã ghi nhận thanh toán và trừ tồn tại chi nhánh. Có thể giao hàng cho hội viên.` rồi `Hóa đơn này đã được thanh toán trước đó.`; hóa đơn `Đã thanh toán`, chỉ có một lần `Thành công`; tồn giảm đúng `2`. |
| 5 | Tải lại trang, bấm **Xem** hóa đơn đó. Sau đó vào **Hội viên** → **Xem hồ sơ** của hội viên vừa mua. | Không tính tiền hay trừ kho thêm lần nữa. **Gói của hội viên** có gói Gym vừa mua; nếu hội viên còn gói Gym cũ thì gói mới hiện `Chưa bắt đầu` và bắt đầu khi gói cũ hết hạn. |
| 6 | Vai **Hội viên** → nút hồ sơ ở góc trên → **Đổi tài khoản hội viên** → chọn đúng hội viên vừa mua → **Hóa đơn**. | Có hóa đơn vừa lập, trạng thái `Đã thanh toán`; bảng **Lịch sử giao dịch thanh toán** có 1 dòng `Thành công`, phương thức `Chuyển khoản`. |

## 6. Lên hạng hội viên

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Vai **Hội viên** (hội viên 1) → **Điểm và hạng**. | Hạng `Silver`, chi tiêu trong năm `1.000.000đ`. |
| 2 | Vai **Lễ tân** → **Bán hàng** → bán cho hội viên 1 `30` gói Gym 1 (`9.000.000đ`) → thanh toán bằng **Chuyển khoản**. | Thanh toán thành công. |
| 3 | Quay lại **Điểm và hạng** của hội viên 1, tải lại. | Hạng `Gold`, chi tiêu trong năm `10.000.000đ`, điểm từ `10` lên `100` (1 điểm = 100.000đ). |
| 4 | Lập hóa đơn mới `300.000đ` cho hội viên 1. | Được giảm 5%, còn `285.000đ`. |
| 5 | Vai **Ban giám đốc** → **Hạng hội viên**. | Thấy mức chi tiêu và % giảm của từng hạng, khớp với bước 3 và 4. |

## 7. Báo cáo doanh thu

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Vai **Quản lý chi nhánh** → **Báo cáo** → ô **Báo cáo** chọn **Doanh thu**, ghi lại **Doanh thu đã thanh toán**. | Có số doanh thu ban đầu để so sánh. |
| 2 | Vai **Lễ tân** → **Bán hàng** → bán 1 gói Gym (`300.000đ`) ở chi nhánh đó → thanh toán bằng **Chuyển khoản**. Quay lại **Báo cáo**, tải lại. | **Doanh thu đã thanh toán** tăng đúng `300.000đ`. |
| 3 | Ô **Khoảng thời gian** lần lượt chọn **Theo ngày**, **Theo tháng**, **Theo quý**, **Theo năm**. | Biểu đồ chia theo ngày, tháng, quý, năm; cộng các cột lại đều bằng **Doanh thu đã thanh toán**. |
| 4 | Ô **Báo cáo** chọn **Gói dịch vụ bán chạy**, rồi **Sản phẩm bán chạy**, rồi **Gói có doanh thu cao (6 tháng)**. | Hai danh sách đầu xếp theo số lượng bán, danh sách cuối xếp theo doanh thu; gói vừa bán có trong **Gói dịch vụ bán chạy** và **Gói có doanh thu cao (6 tháng)**. |
| 5 | Vai **Ban giám đốc** → **Báo cáo** → **Doanh thu**. | Bảng **Doanh thu theo chi nhánh** đủ 10 chi nhánh; cộng lại bằng **Doanh thu đã thanh toán**. |
| 6 | Ô **Báo cáo** chọn **Phân bố hạng**. | Thấy 3 hạng `Silver`, `Gold`, `Platinum` với mức chi tiêu, % giảm và số hội viên mỗi hạng. |

## 8. Báo cáo lấp đầy, tồn kho và hiệu suất HLV

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Vai **Quản lý chi nhánh** (chi nhánh 1) → **Báo cáo** → **Lượt vào và sức chứa**, ô **Từ ngày** chọn `10/01/2026`. | Hiện 24 giờ; giờ `08:00` có lượt vào; cột **Tỷ lệ sức chứa** là % người đang ở trong lúc đầu giờ. |
| 2 | Xóa ô **Từ ngày** (xem hôm nay). Vai **Cửa kiểm soát** → nhập `CARD001` → **Quét vào**. Quay lại báo cáo, tải lại. | Báo `Mở cửa`; giờ hiện tại có **Lượt vào** tăng 1; các giờ sau có **Người có mặt đầu giờ** là 1. |
| 3 | Chọn **Tồn kho**. | Tồn kho khớp số `Còn` ở trang **Bán hàng**. |
| 4 | Chọn **Hiệu suất huấn luyện viên**, ô **Từ ngày** và **Đến ngày** chọn đầu và cuối tháng. | Số buổi của từng HLV khớp trang **Bảng lương** cùng tháng. |

## 9. Hai quầy bán cùng lúc khi kho không đủ

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Vai **Lễ tân** → **Bán hàng**, chi nhánh 1. Ở ô **Mặt hàng**, xem **Sản phẩm 2**. | `Còn 20`. |
| 2 | Lập 2 hóa đơn cho 2 hội viên khác nhau, mỗi hóa đơn `15` **Sản phẩm 2** → **Lưu hóa đơn**. | Hai hóa đơn đều `Chờ thanh toán`; tồn chưa giảm. |
| 3 | Mở 2 cửa sổ, mỗi cửa sổ mở form thanh toán của một hóa đơn, chọn **Chuyển khoản**. Bấm **Xác nhận đã thanh toán** ở hai bên gần như cùng lúc. | Một bên `Đã thanh toán`; bên kia báo `Sản phẩm 2: không đủ tồn tại chi nhánh đã chọn.` và vẫn `Chờ thanh toán`. |
| 4 | Tải lại trang, xem **Sản phẩm 2**. | `Còn 5`, không bị âm. |
