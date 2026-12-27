/* Run as a database administrator in SSMS, in the intended app database.
   Change @ExpectedDatabase if your database has a different name.
   The server login [fitlife_dev] must already exist; no password is changed.
   Repeatable. Grants app data/procedure/sequence access in dbo, without
   db_owner, schema-change privileges or CREATE DATABASE permissions.
   This is separate from the three schema migrations. */
SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @ExpectedDatabase sysname=N'FitLifeHubDB';
IF DB_NAME()<>@ExpectedDatabase OR DB_ID()<=4
    THROW 51000, 'Select the intended app database and set @ExpectedDatabase to match.', 1;
IF @@TRANCOUNT<>0
    THROW 51000, 'Run without an existing transaction.', 1;
IF SUSER_ID(N'fitlife_dev') IS NULL
    THROW 51000, 'Create the SQL Server login fitlife_dev first, then rerun this script.', 1;
IF EXISTS (SELECT 1 FROM sys.database_principals
           WHERE name=N'fitlife_dev' AND type<>'S')
    THROW 51000, 'An incompatible database principal named fitlife_dev already exists.', 1;

BEGIN TRY
    BEGIN TRANSACTION;
    IF DATABASE_PRINCIPAL_ID(N'fitlife_dev') IS NULL
        CREATE USER [fitlife_dev] FOR LOGIN [fitlife_dev];
    ELSE
        -- Also repairs an orphaned user after a database restore.
        ALTER USER [fitlife_dev] WITH LOGIN=[fitlife_dev];

    GRANT CONNECT TO [fitlife_dev];
    -- Repositories perform direct CRUD as well as invoking stored procedures.
    -- Schema UPDATE also covers NEXT VALUE FOR on dbo sequences.
    GRANT SELECT, INSERT, UPDATE, DELETE, EXECUTE ON SCHEMA::dbo TO [fitlife_dev];
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

-- All permission columns should be 1. Existing DENY entries or role memberships
-- are not removed by this script; investigate those if a permission is still 0.
EXECUTE AS USER=N'fitlife_dev';
SELECT DB_NAME() AS database_name,USER_NAME() AS database_user,
    HAS_PERMS_BY_NAME(DB_NAME(),N'DATABASE',N'CONNECT') AS can_connect,
    HAS_PERMS_BY_NAME(N'dbo',N'SCHEMA',N'SELECT') AS can_read,
    HAS_PERMS_BY_NAME(N'dbo',N'SCHEMA',N'INSERT') AS can_insert,
    HAS_PERMS_BY_NAME(N'dbo',N'SCHEMA',N'UPDATE') AS can_update_and_use_sequences,
    HAS_PERMS_BY_NAME(N'dbo',N'SCHEMA',N'DELETE') AS can_delete,
    HAS_PERMS_BY_NAME(N'dbo',N'SCHEMA',N'EXECUTE') AS can_execute;
REVERT;
