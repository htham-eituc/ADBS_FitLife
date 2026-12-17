# Luồng demo & test tay - FitLife Hub

## 1. Chi nhánh

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | Chọn vai **Quản lý chi nhánh** → **Danh mục** → **Chi nhánh**. | Hiện danh sách chi nhánh.  |
| 2 | Bấm **Thêm chi nhánh**. Nhập tên `Chi nhánh demo`, địa chỉ, điện thoại, giờ mở `06:00`, giờ đóng `22:00`, sức chứa `100`. Chọn Gym và trạng thái **Tạm đóng** → **Lưu**. | Tạo được chi nhánh mới.  |
| 3 | Tải lại trang, mở **Chi tiết / Sửa** chi nhánh vừa tạo; xem dòng **Quản lý hiện tại**. | Thông tin đã nhập vẫn còn; có một nhân viên quản lý mới dành riêng cho chi nhánh, được lưu trong DB; không dùng lại nhân viên có sẵn. Sửa/lưu lại không tạo thêm quản lý.  |
| 4 | Đổi sức chứa thành `120` → **Lưu** → tải lại. | Sức chứa hiển thị `120`.  |
| 5 | Thử lưu sức chứa `0`, rồi thử giờ đóng sớm hơn giờ mở. | Báo lỗi, không lưu dữ liệu sai.  |
| 6 | Thay đổi tên rồi bấm **Hủy**. | Tên cũ được giữ nguyên.  |
| 7 | Chuyển sang vai **Nhân viên bán hàng** → **Tồn kho** → chọn chi nhánh vừa tạo. | Các sản phẩm đều có tồn ban đầu bằng `0`.  |

## 2. Dịch vụ

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | Vai **Quản lý chi nhánh** → **Danh mục** → **Dịch vụ**. | Hiện danh sách dịch vụ.  |
| 2 | Chọn **Chỉnh sửa** dịch vụ Yoga → chọn thêm `Chi nhánh demo` → **Lưu**. | Yoga được gán cho chi nhánh demo.  |
| 3 | Chuyển vai **Hội viên** → **Dịch vụ & tiện ích** → chọn chi nhánh demo. | Có dịch vụ Yoga.  |
| 4 | Chỉnh sửa Yoga → chọn ảnh JPG/PNG/WebP hợp lệ → chờ ảnh xem trước → **Lưu** → tải lại. | Ảnh đã lưu vẫn hiển thị.  |
| 5 | Kiểm tra Yoga có `0 hội viên còn hiệu lực`, rồi bỏ chọn chi nhánh demo khỏi Yoga → **Lưu**. | Yoga không còn ở chi nhánh demo; các chi nhánh khác giữ nguyên.  |
| 6 | Chọn Gym hoặc PT có số **Hội viên còn hiệu lực > 0** → **Chỉnh sửa** → bỏ chọn một chi nhánh. Thử **Lưu** khi chưa tích xác nhận, sau đó tích xác nhận và lưu lại. | Khi bỏ chọn chi nhánh, form hiện cảnh báo và ô xác nhận. Chưa xác nhận thì không lưu; xác nhận rồi mới gỡ được. Gán lại chi nhánh sau khi test.  |

## 3. Tiện ích

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | **Danh mục** → **Tiện ích** → **Thêm tiện ích**. | Mở form thêm tiện ích.  |
| 2 | Nhập tên `Tủ đồ demo`, chọn chi nhánh demo, số lượng `10` → **Lưu**. | Tạo được tiện ích với số lượng `10` tại đúng chi nhánh.  |
| 3 | Chỉnh sửa số lượng thành `12` → **Lưu** → tải lại. | Số lượng là `12`.  |
| 4 | Thử nhập số lượng `0` hoặc số âm → **Lưu**. | Báo lỗi, số lượng cũ được giữ.  |
| 5 | Vai **Hội viên** → **Dịch vụ & tiện ích** → chọn chi nhánh demo. | Có `Tủ đồ demo`; trang hội viên không cần hiện số lượng.  |
| 6 | Quay lại quản lý → sửa tiện ích → bỏ chọn chi nhánh demo → **Lưu**. | Tiện ích không còn ở chi nhánh demo.  |

## 4. Sản phẩm

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | **Danh mục** → **Sản phẩm** → **Thêm sản phẩm**. | Mở form thêm sản phẩm.  |
| 2 | Nhập tên `Bình nước demo`, loại `Phụ kiện`, giá `100000`, trạng thái **Đang bán** → **Lưu**. | Tạo được sản phẩm và mã sản phẩm.  |
| 3 | Tải lại trang, tìm `Bình nước demo`. | Sản phẩm vẫn còn, thông tin đúng.  |
| 4 | Vai **Nhân viên bán hàng** → **Tồn kho** → chọn lần lượt hai chi nhánh. | Sản phẩm mới có tồn bằng `0` ở cả hai nơi.  |
| 5 | Quay lại quản lý → sửa giá thành `120000` → **Lưu**. | Giá mới hiển thị `120.000đ`, áp dụng chung giữa các chi nhánh.  |
| 6 | Thử lưu giá `0`, giá âm hoặc tên trống. | Báo lỗi, không lưu dữ liệu sai.  |
| 7 | Đổi trạng thái sản phẩm sang **Ngừng bán** → **Lưu**. | Sản phẩm vẫn còn trong danh mục khi chọn bộ lọc phù hợp; không được bán mới.  |
| 8 | Đổi lại **Đang bán** để tiếp tục thử nhập hàng. | Trạng thái được cập nhật.  |


## 5. Nhập hàng

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | Vai **Nhân viên bán hàng** → **Nhập hàng** → chọn một chi nhánh đã có nhân viên bán hàng → **Lập phiếu nhập**. | Mở form nhập hàng. Ghi nhớ chi nhánh đang chọn.  |
| 2 | Chọn nhân viên thuộc chi nhánh đó, sản phẩm `Bình nước demo`, số lượng `5`, đơn giá nhập `60000` → **Thêm vào phiếu**. | Có một dòng hàng, giá trị `300.000đ`.  |
| 3 | Bấm lưu phiếu một lần. | Tạo thành công một phiếu nhập.  |
| 4 | Mở chi tiết phiếu vừa tạo. | Đúng chi nhánh, nhân viên, sản phẩm, số lượng và giá nhập.  |
| 5 | Vào **Tồn kho** → chọn cùng chi nhánh → tìm sản phẩm. | Tồn từ `0` tăng thành `5`. Nếu đã có hàng trước đó thì tăng đúng `5`.  |
| 6 | Tải lại trang. | Tồn không tăng thêm lần nữa.  |
| 7 | Chọn chi nhánh khác và xem cùng sản phẩm. | Tồn ở chi nhánh khác không đổi.  |
| 8 | Lập phiếu mới nhưng không thêm dòng hàng rồi thử lưu. | Không cho lưu phiếu rỗng.  |
| 9 | Thử nhập số lượng `0`/âm hoặc đơn giá nhập `0`/âm. | Báo lỗi, không cộng tồn.  |


## 6. Điều chỉnh tồn kho

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | **Tồn kho** → chọn chi nhánh và `Bình nước demo` → ghi lại tồn hiện tại → **Điều chỉnh**. | Mở form điều chỉnh.  |
| 2 | Nhập số lượng thực tế `4` → **Lưu** → tải lại. | Tồn mới bằng `4`.  |
| 3 | Thử nhập số âm hoặc số lẻ như `1,5`. | Báo lỗi, không lưu.  |
| 4 | Mở cùng sản phẩm ở hai tab; cả hai cùng mở form **Điều chỉnh** khi tồn là `4`. | Cả hai form đang dựa trên cùng số tồn ban đầu.  |
| 5 | Tab thứ nhất lưu `3`; sau đó tab thứ hai thử lưu `2` từ form cũ. | Tab thứ hai báo dữ liệu đã thay đổi; tồn giữ `3`.  |
| 6 | Tải lại tab thứ hai. | Hiển thị tồn mới là `3`.  |

## 7. Bán hàng và kiểm tra tồn

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | Ghi lại tồn `Bình nước demo` ở chi nhánh sẽ bán; bảo đảm còn ít nhất `2` sản phẩm. | Có số tồn ban đầu để so sánh.  |
| 2 | Vai **Lễ tân** → **Bán hàng** → chọn đúng chi nhánh, một hội viên → thêm `2` Bình nước demo. | Tạo đơn chờ thanh toán; tồn chưa giảm.  |
| 3 | Thanh toán thành công đơn vừa tạo. | Tồn tại chi nhánh bán giảm đúng `2`.  |
| 4 | Tải lại trang hoặc mở lại hóa đơn. | Không trừ tồn thêm lần nữa.  |
| 5 | Thử mua số lượng lớn hơn tồn hiện tại. | Báo không đủ hàng, không để tồn âm.  |
| 6 | Chuyển sản phẩm sang **Ngừng bán**, sau đó thử thêm vào đơn mới. | Không cho bán sản phẩm đã ngừng bán.  |

## 8. Thông tin hội viên

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | Vai **Lễ tân** → **Hội viên** → tìm SĐT dự định đăng ký. | Xác nhận chưa có hồ sơ trước khi tạo.  |
| 2 | Bấm **Đăng ký hội viên** → nhập thông tin giả, SĐT/email/CCCD chưa dùng, ngày sinh đủ `16` tuổi → **Lưu**. | Tạo được hồ sơ hội viên.  |
| 3 | Mở hồ sơ, ghi lại mã hội viên và mã thẻ/QR → tải lại và tìm lại hồ sơ. | Hồ sơ vẫn còn, có mã thẻ/QR; điểm và chi tiêu năm bằng `0`, hạng Silver.  |
| 4 | Thử đăng ký người khác trùng SĐT vừa dùng; làm riêng từng lần với email và CCCD. | Mỗi trường hợp đều báo trùng, không tạo hồ sơ mới.  |
| 5 | Thử bỏ trống trường bắt buộc, nhập email sai hoặc ngày sinh dưới `16` tuổi. | Báo lỗi, không lưu.  |
| 6 | Sửa một thông tin được phép → **Lưu** → tải lại. | Thông tin mới được giữ, không đổi mã hội viên.  |
| 7 | Tạo thêm một hồ sơ test riêng chỉ để thử chức năng xóa; chưa mua gói, chưa có hóa đơn hoặc lượt vào rồi xóa hồ sơ này. | Hồ sơ test bị xóa và không còn trong danh sách.  |


## 9. Quét vào / ra

| Bước | Thao tác trên Web | Kết quả mong đợi  |
|---|---|--- |
| 1 | Ở **Cửa kiểm soát** (`/gate`), chọn chi nhánh/cửa đang hoạt động và quét thẻ hội viên có gói hợp lệ. | Kiosk gửi mã thẻ và mã cửa; tạo một lượt vào và tăng số người đang có mặt.  |
| 2 | Thử quét vào lần nữa khi hội viên chưa quét ra; thử lại ở chi nhánh khác. | Từ chối lượt trùng, không tạo thêm CHECKIN.  |
| 3 | Thử thẻ không hợp lệ, cửa/chi nhánh đóng, ngoài giờ, thiếu gói phù hợp hoặc chi nhánh đầy. | Từ chối và nêu lý do; không ghi lượt vào.  |
| 4 | Quét ra đúng chi nhánh; tải lại kiosk và trang **Lễ tân → Ra vào** để xem lịch sử. | Đóng lượt, cập nhật giờ/cửa ra và số người hiện diện; lịch sử vẫn hiển thị sau khi tải lại.  |
| 5 | Tại **Lễ tân → Ra vào**, ghi lượt vào/ra thủ công bằng hội viên đã chọn. | Ghi đúng lượt vào và lượt ra; từ chối thao tác sai trạng thái.  |
| 6 | Nhập mã hội viên trên giao diện thủ công và chọn gợi ý phù hợp. | Hiện gợi ý theo mã; sau khi chọn hiển thị đúng hội viên.  |
| 7 | Trong **Quản lý cửa**, thêm cửa, đổi trạng thái, rồi xóa cửa mới chưa có lượt; thử xóa cửa đã có lịch sử. | Cửa mới có số tiếp theo; cửa chưa dùng xóa được, cửa có lịch sử bị chặn xóa.  |

## 10. Mua gói rồi thử quét vào

| Bước | Thao tác trên Web | Kết quả mong đợi |
|---|---|---|
| 1 | Vai **Quản lý chi nhánh** → **Danh mục** → **Gói dịch vụ** → tạo gói test (ví dụ Gym 1 tháng), rồi lưu. | Gói xuất hiện trong danh mục với đúng dịch vụ, thời hạn và giá. |
| 2 | Chỉnh sửa gói test, lưu rồi tải lại danh sách. | Thay đổi được lưu; gói vẫn đang bán. |
| 3 | Vai **Lễ tân** → **Bán hàng** → chọn hội viên test đã tạo ở bước 8.2 → thêm gói vừa tạo → thanh toán. | Thanh toán thành công; gói xuất hiện trong hồ sơ của hội viên đó. |
| 4 | Tải lại hồ sơ hội viên test và xem chi tiết gói vừa mua. | Hiện đúng ngày bắt đầu, ngày hết hạn, trạng thái và số buổi còn lại (nếu là gói PT). |
| 5 | Mở **Cửa kiểm soát**, chọn chi nhánh có dịch vụ trong gói rồi quét thẻ hội viên test. | Hội viên có gói còn hiệu lực được check-in. |
| 6 | Dùng từng hội viên test đã chuẩn bị gói chưa tới ngày bắt đầu, đã hết hạn, PT hết buổi hoặc không áp dụng cho chi nhánh; thử quét vào. | Các trường hợp này bị từ chối và không tạo lượt check-in. |
