const { google } = require('googleapis');
const path = require('path');
require('dotenv').config();

const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
const KEY_FILE = process.env.GOOGLE_CREDENTIALS_PATH || path.join(__dirname, '../../google-credentials.json');
const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

// ✅ Single auth client function
async function getSheetsClient() {
  const auth = new google.auth.GoogleAuth({
    keyFile: KEY_FILE,
    scopes: SCOPES,
  });
  const authClient = await auth.getClient();
  return google.sheets({ version: 'v4', auth: authClient });
}

// Read a specific range
async function readRange(range) {
  const sheets = await getSheetsClient();
  const resp = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range,
  });
  return resp.data.values || [];
}

// Append a row to a sheet
async function appendRow(sheetName, rowValues) {
  const sheets = await getSheetsClient();
  const range = `${sheetName}!A:A`;
  const resp = await sheets.spreadsheets.values.append({
    spreadsheetId: SPREADSHEET_ID,
    range,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    resource: { values: [rowValues] },
  });
  return resp.data;
}

// Update a specific range
async function updateRange(range, values) {
  const sheets = await getSheetsClient();
  const resp = await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range,
    valueInputOption: 'RAW',
    resource: { values },
  });
  return resp.data;
}

// Update student password
async function updateStudentPassword(email, newPassword) {
  const rows = await readRange('RegisteredStudents!A2:F');
  let rowIndex = -1;
  rows.forEach((row, idx) => {
    if (row[2] === email) rowIndex = idx + 2; // +2 for header and 1-based index
  });
  if (rowIndex === -1) throw new Error('Student not found');

  await updateRange(`RegisteredStudents!D${rowIndex}`, [[newPassword]]);
}

// ✅ Update a specific row by row number
async function updateRow(sheetName, rowNumber, values) {
  const sheets = await getSheetsClient();
  const range = `${sheetName}!A${rowNumber}:Z${rowNumber}`;
  
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range,
    valueInputOption: 'RAW',
    resource: { values: [values] }
  });
}

// ✅ Get all rows from a sheet (excluding header)
async function getRows(sheetName) {
  try {
    const sheets = await getSheetsClient();
    
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `${sheetName}!A2:Z`, // Get all columns from row 2 onwards (skip header)
    });
    
    return response.data.values || [];
  } catch (err) {
    console.error(`❌ Error reading from ${sheetName}:`, err.message);
    return []; // Return empty array on error
  }
}

module.exports = {
  readRange,
  appendRow,
  updateRange,
  updateStudentPassword,
  updateRow,
  getRows
};