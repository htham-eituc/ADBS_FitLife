/* DDL: only run on a disposable benchmark database. */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
DECLARE @expected_database SYSNAME=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @confirmation NVARCHAR(40)=N'REPLACE_WITH_CONFIRMATION';
IF @expected_database=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@expected_database
    THROW 51000, 'Set @expected_database and select that test database.', 1;
IF @confirmation<>N'CREATE TEST INDEX'
    THROW 51000, 'Set @confirmation to CREATE TEST INDEX.', 1;
IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.MEMBER_PLAN')
           AND name=N'IX_MEMBER_PLAN_member_start')
    THROW 51000, 'Index already exists; do not overwrite an existing index.', 1;

CREATE INDEX IX_MEMBER_PLAN_member_start
ON dbo.MEMBER_PLAN(member_id, start_date)
INCLUDE(plan_code, status, remaining_sessions);

SELECT DB_NAME() AS database_name, name AS created_index
FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.MEMBER_PLAN')
  AND name=N'IX_MEMBER_PLAN_member_start';
