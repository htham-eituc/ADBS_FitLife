/* Short service/amenity copy for the member catalog. Apply after 001-006.
   Upgrade NULL/blank, original seed text or the exact earlier generated copy.
   Preserve custom descriptions, names, images, assignments and plans.
   Adds missing description columns on older schemas. Safe to rerun. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
-- Compile the updates in a separate batch after upgrading older schemas.
BEGIN TRY
    BEGIN TRANSACTION;
    IF COL_LENGTH('dbo.SERVICE', 'description') IS NULL
        ALTER TABLE dbo.SERVICE ADD description NVARCHAR(300) NULL;
    IF COL_LENGTH('dbo.AMENITY', 'description') IS NULL
        ALTER TABLE dbo.AMENITY ADD description NVARCHAR(300) NULL;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
BEGIN TRY
    BEGIN TRANSACTION;
    UPDATE s SET description=d.description
    FROM dbo.SERVICE s
    JOIN (VALUES
        (N'Gym', N'Dịch vụ tập luyện thể hình', N'Không gian tập luyện thể hình dành cho các bài tập sức mạnh và sức bền. Hội viên có thể lựa chọn chi nhánh có dịch vụ Gym để duy trì lịch tập phù hợp với nhu cầu cá nhân.', N'Tập luyện sức mạnh và sức bền.'),
        (N'Yoga', N'Lớp tập yoga', N'Dịch vụ tập yoga kết hợp các tư thế vận động, nhịp thở và sự linh hoạt. Khám phá chi nhánh có Yoga để lựa chọn hình thức tập luyện phù hợp với bản thân.', N'Luyện tư thế, nhịp thở và sự linh hoạt.'),
        (N'GroupX', N'Lớp tập nhóm', N'Dịch vụ tập luyện theo nhóm trong không khí năng động, kết hợp nhiều hình thức vận động. Phù hợp với hội viên yêu thích trải nghiệm tập luyện và giao lưu cùng những người có chung sở thích.', N'Tập luyện theo nhóm trong không khí năng động.'),
        (N'PT', N'Dịch vụ huấn luyện cá nhân', N'Huấn luyện cá nhân 1-1 cùng huấn luyện viên. Hội viên có gói PT còn hiệu lực và còn buổi có thể đặt lịch tại chi nhánh cung cấp PT, chọn huấn luyện viên và khung giờ phù hợp.', N'Huấn luyện cá nhân 1-1 cùng huấn luyện viên.'),
        (N'Spa', N'Dịch vụ chăm sóc và thư giãn', N'Dịch vụ chăm sóc và thư giãn tại chi nhánh có cung cấp Spa. Vé Spa lẻ sử dụng một lượt; hội viên xác nhận đã sử dụng vé trên ứng dụng để ghi nhận lượt dùng.', N'Chăm sóc và thư giãn sau buổi tập.')
    ) d(name,original_description,previous_description,description) ON d.name=s.name
    WHERE (s.description IS NULL OR LEN(LTRIM(RTRIM(s.description)))=0
       OR s.description=d.original_description OR s.description=d.previous_description)
      AND ISNULL(s.description,N'')<>d.description;

    UPDATE a SET description=d.description
    FROM dbo.AMENITY a
    JOIN (VALUES
        (1, N'Tủ đồ cá nhân', N'Cất giữ tư trang trong thời gian tập luyện.', N'Cất giữ tư trang khi tập.'),
        (2, N'Phòng thay đồ', N'Không gian thay trang phục trước và sau buổi tập.', N'Thay trang phục trước và sau buổi tập.'),
        (3, N'Phòng tắm', N'Khu vực tắm rửa sau khi tập luyện.', N'Tắm rửa sau khi tập.'),
        (4, N'Bãi giữ xe', N'Khu vực đỗ xe dành cho hội viên.', N'Khu vực đỗ xe cho hội viên.'),
        (5, N'Wi-Fi', N'Kết nối Internet tại chi nhánh.', N'Kết nối Internet tại chi nhánh.'),
        (6, N'Khăn tập', N'Khăn sử dụng trong buổi tập.', N'Khăn dùng trong buổi tập.'),
        (7, N'Nước uống', N'Nước uống phục vụ trong thời gian tập luyện.', N'Nước uống tại chi nhánh.'),
        (8, N'Phòng xông hơi', N'Không gian xông hơi và thư giãn.', N'Xông hơi và thư giãn.'),
        (9, N'Khu nghỉ ngơi', N'Khu vực nghỉ giữa các buổi tập.', N'Nghỉ ngơi giữa các bài tập.'),
        (10, N'Cân đo cơ thể', N'Thiết bị theo dõi cân nặng.', N'Theo dõi cân nặng.')
    ) d(amenity_id,name,previous_description,description)
      ON d.amenity_id=a.amenity_id
     AND (a.name=d.name OR a.name=CONCAT(N'Tiện ích ',d.amenity_id))
    WHERE (a.description IS NULL OR LEN(LTRIM(RTRIM(a.description)))=0
       OR a.description=CONCAT(N'Mô tả mẫu cho tiện ích ',d.amenity_id)
       OR a.description=d.previous_description)
      AND ISNULL(a.description,N'')<>d.description;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
