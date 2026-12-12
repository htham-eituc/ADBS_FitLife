/* Service images already exist in migration 002.
   Fill only missing images using the original UI assets; preserve edited URLs.
   Safe to rerun. No new table, index, seed rewrite or plan changes. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF COL_LENGTH('dbo.SERVICE','image_url') IS NULL
    THROW 50001, 'Apply migration 002 before service image defaults.', 1;
GO
BEGIN TRY
    BEGIN TRANSACTION;
    UPDATE s SET image_url=d.image_url
    FROM dbo.SERVICE s
    JOIN (VALUES
        (N'Gym',N'/images/packages/gym.jpg'),
        (N'Yoga',N'/images/packages/yoga1.jpg'),
        (N'GroupX',N'/images/packages/groupx.jpg'),
        (N'PT',N'/images/packages/pt.jpg'),
        (N'Spa',N'/images/packages/spaticket.jpg')
    ) d(name,image_url) ON d.name=s.name
    WHERE s.image_url IS NULL OR LEN(LTRIM(RTRIM(s.image_url)))=0;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO
