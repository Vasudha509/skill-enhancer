const mongoose = require('mongoose');

// Cached connection — reused on every request (avoids reconnecting each time)
let isConnected = false;

function getSafeMongoUri(uri) {
  // Avoid leaking DB credentials in logs while still showing which host we target.
  return uri.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:<redacted>@');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function logAtlasTroubleshooting() {
  console.error('🔎 Atlas troubleshooting checklist:');
  console.error('1) Add your current public IP in Atlas Network Access (or temporarily allow 0.0.0.0/0 for development).');
  console.error('2) Confirm DB user/password are correct and URL-encoded if they contain special characters.');
  console.error('3) Ensure the URI has a DB name (recommended): mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/<dbName>');
  console.error('4) Verify Atlas cluster is not paused and the DB user has readWrite permissions.');
}

async function connectDB() {
  if (isConnected) return;

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables');
  }

  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await mongoose.connect(uri, {
        // These options are safe defaults for production
        serverSelectionTimeoutMS: 5000, // Give up connecting after 5s
        socketTimeoutMS: 45000,         // Close sockets after 45s of inactivity
      });

      isConnected = true;
      console.log('✅ MongoDB connected successfully');
      console.log(`📡 Mongo target: ${getSafeMongoUri(uri)}`);

      mongoose.connection.on('error', (err) => {
        console.error('❌ MongoDB connection error:', err.message);
        isConnected = false;
      });

      mongoose.connection.on('disconnected', () => {
        console.warn('⚠️ MongoDB disconnected. Attempting to reconnect...');
        isConnected = false;
      });

      mongoose.connection.on('reconnected', () => {
        console.log('✅ MongoDB reconnected');
        isConnected = true;
      });

      return;
    } catch (err) {
      console.error(`❌ Failed to connect to MongoDB (attempt ${attempt}/${maxAttempts}):`, err.message);

      if (err?.name === 'MongooseServerSelectionError') {
        logAtlasTroubleshooting();
      }

      if (attempt < maxAttempts) {
        const retryDelayMs = attempt * 2000;
        console.warn(`⏳ Retrying MongoDB connection in ${retryDelayMs / 1000}s...`);
        await sleep(retryDelayMs);
        continue;
      }

      process.exit(1); // Exit so the process manager can restart the server
    }
  }
}

module.exports = connectDB;
