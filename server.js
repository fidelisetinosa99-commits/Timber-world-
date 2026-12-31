const http = require('http');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');

const server = http.createServer((req, res) => {
  fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('index.html not found');
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(data);
  });
});

const io = new Server(server, { cors: { origin: '*' } });
const players = {};
const trees = Array.from({ length: 40 }, (_, i) => ({
  id: i,
  x: Math.random() * 90 - 45,
  z: Math.random() * 90 - 45,
  hp: 3
}));

io.on('connection', socket => {
  players[socket.id] = {
    id: socket.id, name: 'Player', x: 0, z: 0, ry: 0, coins: 0
  };

  socket.emit('init', { id: socket.id, players, trees });
  socket.broadcast.emit('playerJoined', players[socket.id]);

  socket.on('setName', name => {
    players[socket.id].name = String(name).slice(0, 16) || 'Player';
    io.emit('playerUpdated', players[socket.id]);
  });

  socket.on('move', p => {
    const player = players[socket.id];
    if (!player) return;
    player.x = p.x;
    player.z = p.z;
    player.ry = p.ry;
    socket.broadcast.emit('playerMoved', player);
  });

  socket.on('chop', treeId => {
    const tree = trees[treeId];
    const player = players[socket.id];
    if (!tree || !player || tree.hp <= 0) return;
    if (Math.hypot(player.x - tree.x, player.z - tree.z) > 4) return;

    tree.hp--;
    if (tree.hp === 0) {
      player.coins += 10;
      setTimeout(() => {
        tree.hp = 3;
        io.emit('treeUpdated', tree);
      }, 10000);
    }
    io.emit('treeUpdated', tree);
    io.emit('playerUpdated', player);
  });

  socket.on('chat', text => {
    io.emit('chat', {
      name: players[socket.id].name,
      text: String(text).slice(0, 120)
    });
  });

  socket.on('disconnect', () => {
    delete players[socket.id];
    io.emit('playerLeft', socket.id);
  });
});

server.listen(process.env.PORT || 3000, () => {
  console.log('Timber World live');
});
