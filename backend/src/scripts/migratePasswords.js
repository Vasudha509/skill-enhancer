const bcrypt = require('bcrypt');
const { readRange } = require('../services/googleSheets');
const { google } = require('googleapis');
require('dotenv').config();

const SALT_ROUNDS = 10;

async function migratePasswords() {
  try {
    // Read all students
    const rows = await readRange('RegisteredStudents!A2:E');
    
    const auth = new google.auth.GoogleAuth({
      keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
      scopes: ['https://www.googleapis.com/auth/spreadsheets']
    });
    
    const sheets = google.sheets({ version: 'v4', auth });
    
    for (let i = 0; i < rows.length; i++) {
      const [studentId, name, email, password, registrationDate] = rows[i];
      
      // Check if password is already hashed (bcrypt hashes start with $2b$)
      if (password.startsWith('$2b$')) {
        console.log(`✅ ${email} - Already hashed, skipping`);
        continue;
      }
      
      // Hash the plain text password
      const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
      
      // Update in Google Sheets
      const sheetRowNumber = i + 2;
      await sheets.spreadsheets.values.update({
        spreadsheetId: process.env.SPREADSHEET_ID,
        range: `RegisteredStudents!D${sheetRowNumber}`,
        valueInputOption: 'RAW',
        resource: {
          values: [[hashedPassword]]
        }
      });
      
      console.log(`✅ ${email} - Password hashed and updated`);
    }
    
    console.log('🎉 All passwords migrated successfully!');
  } catch (err) {
    console.error('❌ Migration error:', err);
  }
}

migratePasswords();