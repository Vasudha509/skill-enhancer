const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (process.env.FRONTEND_URL || 'http://localhost:5173')
        .split(',')
        .map((u) => u.trim()),
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('Unauthorized'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      return next();
    } catch {
      return next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const studentId = socket.user?.studentId;
    if (studentId) {
      socket.join(`student:${studentId}`);
    }

    socket.on('join_live_quiz_room', ({ quizCode }) => {
      if (quizCode) socket.join(`live-quiz:${quizCode}`);
    });

    socket.on('leave_live_quiz_room', ({ quizCode }) => {
      if (quizCode) socket.leave(`live-quiz:${quizCode}`);
    });
  });

  return io;
}

function getIO() {
  return io;
}

module.exports = {
  initSocket,
  getIO,
};
