/* DDL: removes the index by name. Only run on the disposable test database
   where you created it using 03; never remove an index owned by someone else. */
SET NOCOUNT ON;
DECLARE @expected_database SYSNAME=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @confirmation NVARCHAR(40)=N'REPLACE_WITH_CONFIRMATION';
IF @expected_database=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@expected_database
    THROW 51000, 'Set @expected_database and select that test database.', 1;
IF @confirmation<>N'DROP TEST INDEX'
    THROW 51000, 'Set @confirmation to DROP TEST INDEX.', 1;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.MEMBER_PLAN')
               AND name=N'IX_MEMBER_PLAN_member_start')
    THROW 51000, 'Index does not exist.', 1;
DROP INDEX IX_MEMBER_PLAN_member_start ON dbo.MEMBER_PLAN;
SELECT DB_NAME() AS database_name, 'Test index removed' AS result;
