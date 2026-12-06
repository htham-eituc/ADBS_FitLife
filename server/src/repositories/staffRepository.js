const { sql, poolPromise } = require('../config/database');

const STAFF_SELECT = `
  SELECT
    s.staff_id, s.full_name, s.phone,
    w.position, w.branch_id, b.name AS branch_name,
    CONVERT(CHAR(10), w.start_date, 23) AS start_date,
    sal.base_salary
  FROM dbo.STAFF s
  JOIN dbo.WORK_ASSIGNMENT w ON w.staff_id = s.staff_id AND w.end_date IS NULL
  JOIN dbo.BRANCH b ON b.branch_id = w.branch_id
  OUTER APPLY (
    SELECT TOP 1 h.base_salary
    FROM dbo.SALARY_HISTORY h
    WHERE h.staff_id = s.staff_id
    ORDER BY h.effective_date DESC
  ) sal
`;

async function getStaff(branchId) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branch_id', sql.Int, branchId)
    .query(`
      ${STAFF_SELECT}
      WHERE @branch_id IS NULL OR w.branch_id = @branch_id
      ORDER BY s.staff_id
    `);

  return result.recordset;
}

async function createStaff(staff) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('staff_id', sql.Int, staff.staff_id)
    .input('full_name', sql.NVarChar(150), staff.full_name.trim())
    .input('phone', sql.VarChar(20), staff.phone.trim())
    .input('position', sql.NVarChar(30), staff.position)
    .input('branch_id', sql.Int, staff.branch_id)
    .input('start_date', sql.Date, staff.start_date)
    .input('base_salary', sql.Decimal(19, 2), staff.base_salary)
    .query(`
      BEGIN TRY
        BEGIN TRANSACTION;

        -- Each branch can have only one active branch manager.
        IF @position = N'Quản lý chi nhánh' AND EXISTS (
          SELECT 1
          FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
          WHERE branch_id = @branch_id
            AND position = N'Quản lý chi nhánh'
            AND end_date IS NULL
        )
          THROW 50001, N'Chi nhánh đã có quản lý', 1;

        INSERT INTO dbo.STAFF (staff_id, full_name, phone)
        VALUES (@staff_id, @full_name, @phone);

        INSERT INTO dbo.WORK_ASSIGNMENT (staff_id, start_date, branch_id, position)
        VALUES (@staff_id, @start_date, @branch_id, @position);

        INSERT INTO dbo.SALARY_HISTORY (staff_id, effective_date, base_salary)
        VALUES (@staff_id, @start_date, @base_salary);

        IF @position = N'HLV'
          INSERT INTO dbo.TRAINER (staff_id) VALUES (@staff_id);

        COMMIT TRANSACTION;
      END TRY
      BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        THROW;
      END CATCH;

      ${STAFF_SELECT}
      WHERE s.staff_id = @staff_id;
    `);

  return result.recordset[0];
}

module.exports = { getStaff, createStaff };
