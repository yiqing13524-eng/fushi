const mysql = require("mysql2/promise");
const { getDbConfig } = require("./config");

const dbConfig = {
  ...getDbConfig(),
  waitForConnections: true,
  connectionLimit: 10,
};

const pool = mysql.createPool(dbConfig);

async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

module.exports = {
  pool,
  query,
  dbConfig,
};
