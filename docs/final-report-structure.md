# Cấu trúc báo cáo cuối kỳ FitLife

Cấu trúc đã thống nhất cho phần bổ sung của báo cáo; chỉ điều chỉnh khi nhóm
hoặc người yêu cầu bổ sung, sửa đổi hoặc chỉ định khác.

## Chương 6. Đặc tả cấu trúc các bảng dữ liệu

Một bảng liên tục cho toàn bộ cấu trúc dữ liệu, không chia mục 6.1, 6.2… Tên quan hệ là dòng phân cách trong bảng. Các cột gồm thuộc tính, mô tả, kiểu dữ liệu và ràng buộc; ghi trực tiếp các điều kiện đơn giản như > 0 hoặc tập giá trị cho phép theo migration.

## Chương 7. Đặc tả ràng buộc toàn vẹn

7.1. Ràng buộc hội viên và gói sở hữu  
7.2. Ràng buộc hóa đơn và thanh toán  
7.3. Ràng buộc điểm tích lũy và hạng hội viên  
7.4. Ràng buộc tồn kho và check-in  
7.5. Ràng buộc lịch hẹn PT và đánh giá  
7.6. Ràng buộc nhân sự, lương và hoa hồng

Mỗi ràng buộc gồm mã, bối cảnh (các quan hệ), nội dung, phát biểu hình thức khi phù hợp, bảng tầm ảnh hưởng và cơ chế thực thi. Mỗi quan hệ có một dòng; chỉ rõ các thuộc tính liên quan đến thao tác cập nhật. Mô tả cài đặt chi tiết và kết quả kiểm chứng thuộc Chương 9 và 10.

## Chương 8. Kịch bản sử dụng và phân tích truy vấn

8.1. Tổng quan workload và bảng ánh xạ mã kịch bản  
8.2. S1 – Check-in hội viên  
8.3. S2 – Đặt lịch PT và ngăn trùng lịch  
8.4. S3 – Báo cáo occupancy và doanh thu  
8.5. S4 – Thanh toán, tích điểm và xét hạng  
8.6. S5 – Điều chuyển nhân sự và tính lương, hoa hồng  
8.7. S6 – Lịch sử check-in và lịch hẹn PT của hội viên  
8.8. S7 – Gói và sản phẩm bán chạy  
8.9. S8 – Báo cáo tồn kho chi nhánh  
8.10. S9 – Hiệu suất huấn luyện viên  
8.11. S10 – Gói sắp hết hạn và hội viên lâu ngày chưa quay lại  
8.12. Tổng hợp tần suất truy xuất và đánh giá workload

Mỗi kịch bản gồm tác nhân, mô tả, các truy vấn được đánh mã T, ma trận tham chiếu truy vấn/quan hệ và đánh giá. Thống nhất mã truy vấn khi ghép phần của các thành viên.

## Chương 9. Thiết kế và cài đặt cơ sở dữ liệu

9.1. Bộ cài đặt cơ sở dữ liệu<br>
9.2. Quy ước mã và tên nghiệp vụ<br>
9.3. Thiết kế và cài đặt chỉ mục<br>
9.4. Thiết kế và cài đặt phân vùng<br>
9.5. Dữ liệu tổng hợp, phi chuẩn hóa và view<br>
9.6. Cài đặt stored procedure và function; trigger phân công<br>
9.7. Thiết kế và cài đặt giao dịch<br>
9.8. Tổng hợp giải pháp cho năm vấn đề bắt buộc

Gộp thiết kế và cài đặt theo từng chủ đề, nối lựa chọn và lý do với đối tượng hiện có. Không có các mục hạn chế riêng của phần thiết kế. Tên tập lệnh SQL chỉ xuất hiện ở 9.1; không kể lại chuỗi migration cũ. Dùng bảng mã S/T và tên nghiệp vụ ở 9.2 thay cho nhiều chuỗi mã QT/RB trong phần diễn giải.

## Chương 10. Thực nghiệm và đánh giá

10.1. Phương pháp thực nghiệm<br>
10.2. Tổng quan kết quả<br>
10.3. Thực nghiệm truy xuất dữ liệu<br>
10.4. Thực nghiệm phân vùng và dữ liệu tổng hợp<br>
10.5. Kiểm chứng tính đúng đắn và ràng buộc toàn vẹn<br>
10.6. Kiểm thử giao dịch đồng thời<br>
10.7. Đánh giá và hạn chế

Giữ thứ tự nhóm thực nghiệm và toàn bộ ảnh hiện có. Mỗi phép thử theo mẫu: câu hỏi → thay đổi → bảng kết quả trước/sau hoặc tham chiếu/thực tế → kết luận một hoặc hai câu → giới hạn. Nếu không có đối chứng trước thay đổi, ghi rõ thay vì suy ra số liệu. Phân biệt toàn lượt check-in với từng bước, thời gian đo lặp với lần chụp SSMS, hiệu năng với tính đúng đắn. Giữ các bảng số đo gốc, không xem thay đổi tài liệu là chạy lại thực nghiệm. Phạm vi bảo đảm các ràng buộc được đặt trong phần đánh giá để không làm gián đoạn phần thiết kế/cài đặt.

## Chương 11. Cài đặt ứng dụng minh họa

11.1. Công nghệ và kiến trúc ứng dụng<br>
11.2. Quản lý chi nhánh và danh mục<br>
11.3. Quản lý hội viên<br>
11.4. Bán hàng và thanh toán<br>
11.5. Quản lý tồn kho<br>
11.6. Check-in và check-out<br>
11.7. Quản lý lịch hẹn PT<br>
11.8. Quản lý nhân sự, lương và hoa hồng<br>
11.9. Báo cáo và thống kê

Mỗi mục trình bày ngắn chức năng đã cài đặt, sử dụng các hình giao diện hiện có và chỉ mô tả kết quả trong phạm vi ảnh hoặc bằng chứng đã cung cấp. Không yêu cầu bổ sung ảnh cho Chương 12.

## Chương 12. Đánh giá kết quả đồ án

12.1. Mức độ đáp ứng yêu cầu đề bài<br>
12.2. Kết quả từng thành viên<br>
12.3. Kết quả nhóm<br>
12.4. Công cụ quản lý và theo dõi tiến độ<br>
12.5. Hạn chế và hướng phát triển

## Phụ lục

- A. Từ điển dữ liệu đầy đủ.
- B. Đặc tả ràng buộc và bảng tầm ảnh hưởng đầy đủ.
- C. SQL và script cài đặt dài.
- D. Truy vấn, kịch bản kiểm thử và kết quả bổ sung.
- E. Hướng dẫn tạo dữ liệu và tái lập thực nghiệm.

## Quyết định rà soát hiện hành

- Thủ tục hoa hồng hiện hành là chuẩn đã chốt cho hoa hồng: tính theo tháng ngày dạy và chi nhánh công tác có phân công HLV hiệu lực tại ngày dạy; đơn giá tháng áp dụng chung. Năm ca kiểm thử hoa hồng đã đạt PASS theo kết quả người dùng cung cấp. Ví dụ lương cơ bản theo ngày cũng đạt PASS, nhưng không được coi là chức năng tổng lương đã triển khai trong ứng dụng.
- Logic DB làm chuẩn cho trạng thái hạn gói và điều kiện HLV liên chi nhánh. UI chăm sóc dùng trực tiếp trạng thái DB; API tìm slot xét phân công HLV hiệu lực và điều kiện chi nhánh tổ chức. Bộ kiểm thử nhân sự ghi nhận 10 PASS, gồm đặt lịch liên chi nhánh và các điều kiện phân công. Hai phiên UI đồng thời đã được người dùng xác nhận, với bộ ảnh trước/sau trong commit 2d13584; không yêu cầu bổ sung ảnh để hoàn thành các phần này.
- Các mục phân vùng trình bày thiết kế, cài đặt và thực nghiệm CHECKIN theo cấu hình tối ưu CHECKIN hiện hành và bằng chứng hiện có.
- Phụ lục A/B đang được cân nhắc lược bỏ phần trùng; chưa quyết định thay đổi mục lục chính hoặc xóa phụ lục.
