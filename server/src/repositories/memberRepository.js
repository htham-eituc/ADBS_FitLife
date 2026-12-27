const { sql, poolPromise } = require('../config/database');

// Thêm, sửa, xóa hội viên đều gọi stored procedure trong 002_finalize_schema.sql;
// các procedure trả về đúng một dòng của dbo.vw_MemberSummary.
function memberInputs(request, member) {
  return request
    .input('full_name', sql.NVarChar(150), member.full_name)
    .input('phone', sql.VarChar(20), member.phone)
    .input('email', sql.VarChar(254), member.email)
    .input('national_id', sql.VarChar(30), member.national_id)
    .input('gender', sql.NVarChar(10), member.gender)
    .input('dob', sql.Date, member.dob);
}

async function getMembers() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT *
    FROM dbo.vw_MemberSummary
    ORDER BY member_id DESC;
  `);

  return result.recordset;
}

async function getInactiveMembers(days) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('days', sql.Int, days)
    .execute('dbo.usp_GetInactiveMembers');
  return result.recordset;
}

async function getMember(memberId) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('member_id', sql.Int, memberId)
    .query(`
      SELECT *
      FROM dbo.vw_MemberSummary
      WHERE member_id = @member_id;
    `);

  return result.recordset[0] ?? null;
}

async function createMember(member) {
  const pool = await poolPromise;
  const result = await memberInputs(pool.request(), member).execute('dbo.usp_CreateMember');
  return result.recordset[0];
}

async function updateMember(memberId, member) {
  const pool = await poolPromise;
  const result = await memberInputs(pool.request().input('member_id', sql.Int, memberId), member)
    .execute('dbo.usp_UpdateMember');
  return result.recordset[0];
}

async function deleteMember(memberId) {
  const pool = await poolPromise;
  await pool.request()
    .input('member_id', sql.Int, memberId)
    .execute('dbo.usp_DeleteMember');
}

// Cập nhật trạng thái gói hết hạn / đã dùng hết rồi mới trả danh sách gói của hội viên.
async function getMemberPlans(memberId) {
  const pool = await poolPromise;
  await pool.request()
    .input('member_id', sql.Int, memberId)
    .execute('dbo.usp_RefreshMemberPlanStatus');

  const result = await pool.request()
    .input('member_id', sql.Int, memberId)
    .query(`
      SELECT
        member_plan_id, plan_code, plan_name, service_name, plan_type,
        CONVERT(CHAR(10), start_date, 23) AS start_date,
        CONVERT(CHAR(10), end_date, 23) AS end_date,
        duration_months, remaining_sessions, status,
        (SELECT COUNT(*) FROM dbo.PT_APPOINTMENT a WHERE a.member_plan_id = v.member_plan_id AND a.status = N'Đã đặt') AS booked_sessions
      FROM dbo.vw_MemberPlanStatus v
      WHERE member_id = @member_id
      ORDER BY CASE WHEN status = N'Còn hiệu lực' THEN 0 ELSE 1 END, start_date DESC, member_plan_id DESC;
    `);

  return result.recordset;
}

module.exports = {
  getMembers,
  getInactiveMembers,
  getMember,
  createMember,
  updateMember,
  deleteMember,
  getMemberPlans,
};
