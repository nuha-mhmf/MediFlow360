let ioInstance = null;

/**
 * Initialize Socket.IO instance and room subscription handlers.
 */
const initSocket = (io) => {
  ioInstance = io;

  io.on('connection', (socket) => {
    socket.on('join:user', (userId) => {
      if (userId) socket.join(`user:${userId}`);
    });

    socket.on('join:department', (departmentId) => {
      if (departmentId) socket.join(`dept:${departmentId}`);
    });

    socket.on('leave:department', (departmentId) => {
      if (departmentId) socket.leave(`dept:${departmentId}`);
    });

    socket.on('join:admin', () => {
      socket.join('admin:dashboard');
    });

    socket.on('leave:admin', () => {
      socket.leave('admin:dashboard');
    });
  });
};

const getIO = () => ioInstance;

const emitToDepartment = (departmentId, event, payload) => {
  if (ioInstance && departmentId) {
    ioInstance.to(`dept:${departmentId}`).emit(event, payload);
  }
};

const emitToUser = (userId, event, payload) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${userId}`).emit(event, payload);
  }
};

const emitToAdmin = (event, payload) => {
  if (ioInstance) {
    ioInstance.to('admin:dashboard').emit(event, payload);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToDepartment,
  emitToUser,
  emitToAdmin,
};
