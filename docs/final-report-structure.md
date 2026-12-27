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

Mỗi ràng buộc gồm mã, bối cảnh (các quan hệ), nội dung, phát biểu hình thức khi phù hợp, bảng tầm ảnh hưởng và cơ chế thực thi. Mỗi quan hệ có một dòng; chỉ rõ các thuộc tính liên quan đến thao tác cập nhật. Mô tả cài đặt chi tiết và kết quả kiểm chứng thuộc Chương 10 và 11.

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

## Chương 9. Thiết kế cơ sở dữ liệu mức vật lý

9.1. Thiết kế chỉ mục  
9.2. Thiết kế phân vùng dữ liệu  
9.3. Thiết kế dữ liệu tổng hợp và phi chuẩn hóa  
9.4. Thiết kế transaction và kiểm soát đồng thời  
9.5. Tổng hợp giải pháp cho năm vấn đề bắt buộc

Mỗi giải pháp nêu đối tượng, truy vấn phục vụ, lý do lựa chọn, chi phí đánh đổi và trạng thái **đã cài đặt / đề xuất / không áp dụng**. Bảng tổng hợp 9.5 liên kết vấn đề với kịch bản, giải pháp, mã cài đặt và thực nghiệm.

## Chương 10. Cài đặt cơ sở dữ liệu

10.1. Cài đặt lược đồ  
10.2. Cài đặt chỉ mục  
10.3. Cài đặt phân vùng  
10.4. Cài đặt view và dữ liệu tổng hợp  
10.5. Cài đặt stored procedure và function  
10.6. Cài đặt trigger  
10.7. Cài đặt giao dịch và kiểm soát đồng thời

Mỗi đối tượng gồm tên, mục đích và kịch bản hoặc ràng buộc liên quan. Trình bày câu SQL trực tiếp khi phù hợp, không đưa đường dẫn cục bộ hoặc mã migration vào báo cáo.

## Chương 11. Thực nghiệm và đánh giá

11.1. Thực nghiệm chỉ mục  
11.2. Thực nghiệm phân vùng và dữ liệu tổng hợp  
11.3. Kiểm chứng ràng buộc toàn vẹn  
11.4. Kiểm thử giao dịch đồng thời  
11.5. Đánh giá năm vấn đề bắt buộc  
11.6. Tổng hợp kết quả, hạn chế và đánh đổi

Mỗi thực nghiệm gồm mã truy vấn, điều kiện, quy mô dữ liệu, kết quả đúng đắn, hình chụp và so sánh trước/sau về execution plan, logical reads, CPU và elapsed time. Phân biệt thời gian toàn bộ check-in với thời gian từng bước. Nêu rõ các kiểm thử chưa thực hiện; bảo đảm một số bảng dùng kiểm chứng chỉ mục có ít nhất 70.000 dòng.

## Chương 12. Cài đặt ứng dụng minh họa

12.1. Công nghệ và kiến trúc ứng dụng  
12.2. Quản lý chi nhánh và danh mục  
12.3. Quản lý hội viên  
12.4. Bán hàng và thanh toán  
12.5. Quản lý tồn kho  
12.6. Check-in và check-out  
12.7. Quản lý lịch hẹn PT  
12.8. Quản lý nhân sự, lương và hoa hồng  
12.9. Báo cáo và thống kê

Mỗi mục trình bày ngắn chức năng đã cài đặt, sử dụng các hình giao diện hiện có và chỉ mô tả kết quả trong phạm vi ảnh hoặc bằng chứng đã cung cấp. Không yêu cầu bổ sung ảnh cho Chương 12.

## Chương 13. Đánh giá kết quả đồ án

13.1. Mức độ đáp ứng yêu cầu đề bài  
13.2. Kết quả từng thành viên  
13.3. Kết quả nhóm  
13.4. Công cụ quản lý và theo dõi tiến độ  
13.5. Hạn chế và hướng phát triển

## Phụ lục

- A. Từ điển dữ liệu đầy đủ.
- B. Đặc tả ràng buộc và bảng tầm ảnh hưởng đầy đủ.
- C. SQL và script cài đặt dài.
- D. Truy vấn, kịch bản kiểm thử và kết quả bổ sung.
- E. Hướng dẫn tạo dữ liệu và tái lập thực nghiệm.

## Quyết định rà soát hiện hành

- 002_finalize_schema.sql (trước đây là migration 016) là chuẩn đã chốt cho hoa hồng: tính theo tháng ngày dạy và chi nhánh công tác có phân công HLV hiệu lực tại ngày dạy; đơn giá tháng áp dụng chung. Năm ca kiểm thử hoa hồng đã đạt PASS theo kết quả người dùng cung cấp. Ví dụ lương cơ bản theo ngày cũng đạt PASS, nhưng không được coi là chức năng tổng lương đã triển khai trong ứng dụng.
- Logic DB làm chuẩn cho trạng thái hạn gói và điều kiện HLV liên chi nhánh. UI chăm sóc dùng trực tiếp trạng thái DB; API tìm slot xét phân công HLV hiệu lực và điều kiện chi nhánh tổ chức. Bộ kiểm thử nhân sự ghi nhận 10 PASS, gồm đặt lịch liên chi nhánh và các điều kiện phân công. Hai phiên UI đồng thời đã được người dùng xác nhận, với bộ ảnh trước/sau trong commit 2d13584; không yêu cầu bổ sung ảnh để hoàn thành các phần này.
- Các mục phân vùng trình bày thiết kế, cài đặt và thực nghiệm CHECKIN theo 003_optimized_schema.sql phần 3 (trước đây là migration 017) và bằng chứng hiện có.
- Phụ lục A/B đang được cân nhắc lược bỏ phần trùng; chưa quyết định thay đổi mục lục chính hoặc xóa phụ lục.
