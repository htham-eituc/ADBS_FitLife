/* Optional S6 experiment AFTER saving before evidence; disposable benchmark only.
   Not a deployment migration. 'create' builds a candidate, 'drop' removes it.
   Do not drop a shared/deployed index. Existing unique slot indexes stay intact. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @Action varchar(6)='create';
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact disposable benchmark database name.', 1;
IF @Action NOT IN ('create','drop') OR @Action IS NULL
    THROW 51000, 'Action must be create or drop.', 1;
IF @Action='create'
BEGIN
    IF EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.PT_APPOINTMENT')
        AND name=N'IX_TV2_TEST_PT_member_history')
        THROW 51000, 'Test index already exists; inspect it before continuing.', 1;
    CREATE INDEX IX_TV2_TEST_PT_member_history
    ON dbo.PT_APPOINTMENT(member_plan_id, appt_date DESC, start_time DESC, appointment_id DESC)
    INCLUDE(trainer_id, branch_id, status, completed_at);
END
ELSE
BEGIN
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.PT_APPOINTMENT')
        AND name=N'IX_TV2_TEST_PT_member_history')
        THROW 51000, 'Test index does not exist.', 1;
    DROP INDEX IX_TV2_TEST_PT_member_history ON dbo.PT_APPOINTMENT;
END;
SELECT i.name, SUM(ps.used_page_count)*8 AS used_kb
FROM sys.indexes i JOIN sys.dm_db_partition_stats ps
  ON ps.object_id=i.object_id AND ps.index_id=i.index_id
WHERE i.object_id=OBJECT_ID(N'dbo.PT_APPOINTMENT')
GROUP BY i.name ORDER BY i.name;
