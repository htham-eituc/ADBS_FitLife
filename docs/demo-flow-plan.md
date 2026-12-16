# Luồng demo & test tay - FitLife Hub

## 1. Chi nhánh

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | Chọn vai **Quản lý chi nhánh** → **Danh mục** → **Chi nhánh**. | Hiện danh sách chi nhánh. |Đạt|
| 2 | Bấm **Thêm chi nhánh**. Nhập tên `Chi nhánh demo`, địa chỉ, điện thoại, giờ mở `06:00`, giờ đóng `22:00`, sức chứa `100`. Chọn Gym và trạng thái **Tạm đóng** → **Lưu**. | Tạo được chi nhánh mới. | Đạt |
| 3 | Tải lại trang, mở **Chi tiết / Sửa** chi nhánh vừa tạo; xem dòng **Quản lý hiện tại**. | Thông tin đã nhập vẫn còn; có một nhân viên quản lý mới dành riêng cho chi nhánh, được lưu trong DB; không dùng lại nhân viên có sẵn. Sửa/lưu lại không tạo thêm quản lý. | Đạt |
| 4 | Đổi sức chứa thành `120` → **Lưu** → tải lại. | Sức chứa hiển thị `120`. |Đạt|
| 5 | Thử lưu sức chứa `0`, rồi thử giờ đóng sớm hơn giờ mở. | Báo lỗi, không lưu dữ liệu sai. |Đạt|
| 6 | Thay đổi tên rồi bấm **Hủy**. | Tên cũ được giữ nguyên. |Đạt|
| 7 | Chuyển sang vai **Nhân viên bán hàng** → **Tồn kho** → chọn chi nhánh vừa tạo. | Các sản phẩm đều có tồn ban đầu bằng `0`. |Đạt|

## 2. Dịch vụ

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | Vai **Quản lý chi nhánh** → **Danh mục** → **Dịch vụ**. | Hiện danh sách dịch vụ. |Đạt|
| 2 | Chọn **Chỉnh sửa** dịch vụ Yoga → chọn thêm `Chi nhánh demo` → **Lưu**. | Yoga được gán cho chi nhánh demo. |Đạt|
| 3 | Chuyển vai **Hội viên** → **Dịch vụ & tiện ích** → chọn chi nhánh demo. | Có dịch vụ Yoga. |Đạt|
| 4 | Chỉnh sửa Yoga → chọn ảnh JPG/PNG/WebP hợp lệ → chờ ảnh xem trước → **Lưu** → tải lại. | Ảnh đã lưu vẫn hiển thị. |Đạt|
| 5 | Kiểm tra Yoga có `0 hội viên còn hiệu lực`, rồi bỏ chọn chi nhánh demo khỏi Yoga → **Lưu**. | Yoga không còn ở chi nhánh demo; các chi nhánh khác giữ nguyên. | Đạt |
| 6 | Chọn Gym hoặc PT có số **Hội viên còn hiệu lực > 0** → **Chỉnh sửa** → bỏ chọn một chi nhánh. Thử **Lưu** khi chưa tích xác nhận, sau đó tích xác nhận và lưu lại. | Khi bỏ chọn chi nhánh, form hiện cảnh báo và ô xác nhận. Chưa xác nhận thì không lưu; xác nhận rồi mới gỡ được. Gán lại chi nhánh sau khi test. | Đạt |

## 3. Tiện ích

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | **Danh mục** → **Tiện ích** → **Thêm tiện ích**. | Mở form thêm tiện ích. |Đạt|
| 2 | Nhập tên `Tủ đồ demo`, chọn chi nhánh demo, số lượng `10` → **Lưu**. | Tạo được tiện ích với số lượng `10` tại đúng chi nhánh. |Đạt|
| 3 | Chỉnh sửa số lượng thành `12` → **Lưu** → tải lại. | Số lượng là `12`. |Đạt|
| 4 | Thử nhập số lượng `0` hoặc số âm → **Lưu**. | Báo lỗi, số lượng cũ được giữ. |Đạt (không báo lỗi nhưng không cho chọn 0)|
| 5 | Vai **Hội viên** → **Dịch vụ & tiện ích** → chọn chi nhánh demo. | Có `Tủ đồ demo`; trang hội viên không cần hiện số lượng. |Đạt|
| 6 | Quay lại quản lý → sửa tiện ích → bỏ chọn chi nhánh demo → **Lưu**. | Tiện ích không còn ở chi nhánh demo. |Đạt|

## 4. Sản phẩm

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | **Danh mục** → **Sản phẩm** → **Thêm sản phẩm**. | Mở form thêm sản phẩm. |Đạt|
| 2 | Nhập tên `Bình nước demo`, loại `Phụ kiện`, giá `100000`, trạng thái **Đang bán** → **Lưu**. | Tạo được sản phẩm và mã sản phẩm. |Đạt|
| 3 | Tải lại trang, tìm `Bình nước demo`. | Sản phẩm vẫn còn, thông tin đúng. |Đạt|
| 4 | Vai **Nhân viên bán hàng** → **Tồn kho** → chọn lần lượt hai chi nhánh. | Sản phẩm mới có tồn bằng `0` ở cả hai nơi. | Đạt|
| 5 | Quay lại quản lý → sửa giá thành `120000` → **Lưu**. | Giá mới hiển thị `120.000đ`, áp dụng chung giữa các chi nhánh. | Đạt|
| 6 | Thử lưu giá `0`, giá âm hoặc tên trống. | Báo lỗi, không lưu dữ liệu sai. | Đạt|
| 7 | Đổi trạng thái sản phẩm sang **Ngừng bán** → **Lưu**. | Sản phẩm vẫn còn trong danh mục khi chọn bộ lọc phù hợp; không được bán mới. | Đạt|
| 8 | Đổi lại **Đang bán** để tiếp tục thử nhập hàng. | Trạng thái được cập nhật. | Đạt |


## 5. Nhập hàng

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | Vai **Nhân viên bán hàng** → **Nhập hàng** → chọn một chi nhánh đã có nhân viên bán hàng → **Lập phiếu nhập**. | Mở form nhập hàng. Ghi nhớ chi nhánh đang chọn. |Đạt |
| 2 | Chọn nhân viên thuộc chi nhánh đó, sản phẩm `Bình nước demo`, số lượng `5`, đơn giá nhập `60000` → **Thêm vào phiếu**. | Có một dòng hàng, giá trị `300.000đ`. |Đạt |
| 3 | Bấm lưu phiếu một lần. | Tạo thành công một phiếu nhập. |Đạt|
| 4 | Mở chi tiết phiếu vừa tạo. | Đúng chi nhánh, nhân viên, sản phẩm, số lượng và giá nhập. |Đạt|
| 5 | Vào **Tồn kho** → chọn cùng chi nhánh → tìm sản phẩm. | Tồn từ `0` tăng thành `5`. Nếu đã có hàng trước đó thì tăng đúng `5`. | Đạt |
| 6 | Tải lại trang. | Tồn không tăng thêm lần nữa. | Đạt|
| 7 | Chọn chi nhánh khác và xem cùng sản phẩm. | Tồn ở chi nhánh khác không đổi. | Đạt  |
| 8 | Lập phiếu mới nhưng không thêm dòng hàng rồi thử lưu. | Không cho lưu phiếu rỗng. | Đạt|
| 9 | Thử nhập số lượng `0`/âm hoặc đơn giá nhập `0`/âm. | Báo lỗi, không cộng tồn. | Đạt |


## 6. Điều chỉnh tồn kho

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | **Tồn kho** → chọn chi nhánh và `Bình nước demo` → ghi lại tồn hiện tại → **Điều chỉnh**. | Mở form điều chỉnh. |Đạt|
| 2 | Nhập số lượng thực tế `4` → **Lưu** → tải lại. | Tồn mới bằng `4`. |Đạt|
| 3 | Thử nhập số âm hoặc số lẻ như `1,5`. | Báo lỗi, không lưu. |Đạt|
| 4 | Mở cùng sản phẩm ở hai tab; cả hai cùng mở form **Điều chỉnh** khi tồn là `4`. | Cả hai form đang dựa trên cùng số tồn ban đầu. | Đạt|
| 5 | Tab thứ nhất lưu `3`; sau đó tab thứ hai thử lưu `2` từ form cũ. | Tab thứ hai báo dữ liệu đã thay đổi; tồn giữ `3`. |Đạt |
| 6 | Tải lại tab thứ hai. | Hiển thị tồn mới là `3`. |Đạt |

## 7. Bán hàng và kiểm tra tồn

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | Ghi lại tồn `Bình nước demo` ở chi nhánh sẽ bán; bảo đảm còn ít nhất `2` sản phẩm. | Có số tồn ban đầu để so sánh. |Đạt |
| 2 | Vai **Lễ tân** → **Bán hàng** → chọn đúng chi nhánh, một hội viên → thêm `2` Bình nước demo. | Tạo đơn chờ thanh toán; tồn chưa giảm. |Đạt|
| 3 | Thanh toán thành công đơn vừa tạo. | Tồn tại chi nhánh bán giảm đúng `2`. |Đạt|
| 4 | Tải lại trang hoặc mở lại hóa đơn. | Không trừ tồn thêm lần nữa. |Đạt|
| 5 | Thử mua số lượng lớn hơn tồn hiện tại. | Báo không đủ hàng, không để tồn âm. | Đạt |
| 6 | Chuyển sản phẩm sang **Ngừng bán**, sau đó thử thêm vào đơn mới. | Không cho bán sản phẩm đã ngừng bán. |Đạt|

## 8. Thông tin hội viên

| Bước | Thao tác trên Web | Kết quả mong đợi | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | Vai **Lễ tân** → **Hội viên** → tìm SĐT dự định đăng ký. | Xác nhận chưa có hồ sơ trước khi tạo. |Đạt|
| 2 | Bấm **Đăng ký hội viên** → nhập thông tin giả, SĐT/email/CCCD chưa dùng, ngày sinh đủ `16` tuổi → **Lưu**. | Tạo được hồ sơ hội viên. |Đạt |
| 3 | Mở hồ sơ, ghi lại mã hội viên và mã thẻ/QR → tải lại và tìm lại hồ sơ. | Hồ sơ vẫn còn, có mã thẻ/QR; điểm và chi tiêu năm bằng `0`, hạng Silver. | Đạt|
| 4 | Thử đăng ký người khác trùng SĐT vừa dùng; làm riêng từng lần với email và CCCD. | Mỗi trường hợp đều báo trùng, không tạo hồ sơ mới. |Đạt |
| 5 | Thử bỏ trống trường bắt buộc, nhập email sai hoặc ngày sinh dưới `16` tuổi. | Báo lỗi, không lưu. | Đạt |
| 6 | Sửa một thông tin được phép → **Lưu** → tải lại. | Thông tin mới được giữ, không đổi mã hội viên. | Đạt |


## 9. Quét vào / ra

| Bước | Thao tác trên Web | Kết quả mong đợi theo main | Đạt / Lỗi / Chưa test |
|---|---|---|---|
| 1 | Mở **Cửa kiểm soát** (`/gate`), chọn chi nhánh và cửa đang hoạt động; nhập trực tiếp mã thẻ/QR. | Kiosk gửi mã thẻ cùng mã cửa lên API; không có gợi ý tìm hội viên theo tên. | Chưa test lại trên main |
| 2 | Dùng thẻ hội viên có gói hợp lệ cho dịch vụ tại chi nhánh; chọn **Quét vào** khi chi nhánh đang mở, trong giờ và còn sức chứa. | Tạo một lượt CHECKIN và tăng số người đang có mặt. | Chưa test lại trên main |
| 3 | Quét vào lại cùng hội viên khi lượt trước chưa đóng; thử lại ở chi nhánh khác. | Bị từ chối vì hội viên đang có lượt chưa check-out; không tạo lượt thứ hai. | Chưa test lại trên main |
| 4 | Chọn đúng chi nhánh đã vào và quét ra. | Đóng lượt đang mở, lưu giờ/cửa ra và giảm số người đang có mặt. | Chưa test lại trên main |
| 5 | Thử mã thẻ không tồn tại, cửa tạm ngưng, chi nhánh tạm đóng/ngoài giờ, không có gói phù hợp hoặc chi nhánh đã đầy. | Từ chối và trả lý do; không ghi lượt vào. | Chưa test lại trên main |
| 6 | Ở **Lễ tân → Ra vào**, dùng **Check in/out thủ công**, chọn hội viên và thao tác vào hoặc ra. | Ghi nhận lượt qua cùng API/database check-in; lễ tân có thể đóng lượt còn mở. | Chưa test lại trên main |
| 7 | Xem danh sách lượt ở kiosk và trang **Ra vào**; tải lại trang. | Kiosk hiển thị các lượt gần đây; trang lễ tân lọc theo ngày và trạng thái lượt, dữ liệu đọc từ DB. | Chưa test lại trên main |
| 8 | Tại **Lễ tân → Ra vào → Quản lý cửa**, thêm cửa, đổi mô tả/trạng thái rồi thử xóa cửa đã có lượt. | Cửa mới được cấp số tiếp theo; cửa có lịch sử bị DB chặn xóa. | Chưa test lại trên main |
| 9 | Hội viên mở **Lịch sử → Ra vào**. | Bản main hiện dùng dữ liệu demo tĩnh ở giao diện, không dùng để xác minh lịch sử DB. Luồng dùng vé Spa không có trong gate API của main. | Chưa test lại trên main |

## 10. Đóng chi nhánh và giữ lịch sử - phối hợp PT / nhân sự

| Bước | Thao tác trên Web | Kết quả mong đợi theo đặc tả | Hiện tại có test được không? |
|---|---|---|---|
| 1 | Chọn CN test có nhân viên đang công tác (và lịch PT Đã đặt nếu đã có dữ liệu) → đổi sang **Tạm đóng** → **Lưu**. Test xong mở lại trạng thái cũ. | Phải yêu cầu xử lý lịch PT và điều chuyển nhân viên trước khi đóng. | Test được phần nhân sự để ghi lỗi: hiện code vẫn cho lưu. DB hiện chưa có lịch PT Đã đặt nên chưa test được phần lịch. Không đánh Đạt theo đặc tả. |
| 2 | Chọn CN test đang có PT → bỏ chọn dịch vụ PT. Nếu có lịch Đã đặt, kiểm tra cả lịch đó trước/sau. | Cảnh báo và yêu cầu xử lý lịch PT trước khi gỡ. | Test được cảnh báo hội viên (PT hiện có 10 hội viên còn gói hiệu lực). DB chưa có lịch PT Đã đặt và code chưa xử lý/chặn theo lịch; chưa test trọn yêu cầu này. |
| 3 | Xử lý lịch PT và điều chuyển nhân viên trên Web, sau đó đóng CN. | Sau khi xử lý xong mới đóng; lịch sử vẫn còn. | Chưa test trọn luồng được: phần điều chuyển và xử lý lịch PT chưa nối backend. |
| 4 | Ở danh mục Chi nhánh, thử **Xóa** một CN test đang Tạm đóng nhưng đã có nhân sự hoặc lịch sử giao dịch. | Bị chặn xóa, giữ nguyên CN và dữ liệu liên quan. | Test được trên Web. Với sản phẩm có lịch sử: API đã chặn xóa nhưng danh sách sản phẩm hiện chưa có nút Xóa để test tay. |
