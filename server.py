import tornado.web
import tornado.websocket
import tornado.ioloop
import random
import struct


class GameServer(tornado.websocket.WebSocketHandler):
	waiting = None
	gameids = {}
	clients = {}
	last_message = {}
	gameit = 1
	
	def open(self):
		print("open")

	def on_close(self):
		print("close")
		if GameServer.waiting == self:
			GameServer.waiting = None
		gameid = GameServer.gameids.get(self)
		if gameid != None:
			GameServer.gameids.pop(self)
			if GameServer.clients.get(gameid) != None:
				GameServer.clients.pop(gameid)


	async def on_message(self, message):
		if len(message) == 0:
			if GameServer.waiting is None or GameServer.waiting == self:
				print("wait for game")
				GameServer.waiting = self
			else:
				print("start game")
				if random.randint(0, 1) == 0:
					GameServer.clients[GameServer.gameit] = self
					GameServer.gameids[self] = GameServer.gameit
					self.write_message(struct.pack('!I', GameServer.gameit), binary = True)
					GameServer.clients[GameServer.gameit + 2147483648] = GameServer.waiting
					GameServer.gameids[GameServer.waiting] = GameServer.gameit + 2147483648
					GameServer.waiting.write_message(struct.pack('!I', GameServer.gameit+2147483648), binary = True)
				else:
					GameServer.clients[GameServer.gameit] = GameServer.waiting
					GameServer.gameids[GameServer.waiting] = GameServer.gameit
					GameServer.waiting.write_message(struct.pack('!I', GameServer.gameit), binary = True)
					GameServer.clients[GameServer.gameit + 2147483648] = self
					GameServer.gameids[self] = GameServer.gameit + 2147483648
					self.write_message(struct.pack('!I', GameServer.gameit+2147483648), binary = True)
				GameServer.waiting = None
				GameServer.gameit += 1
				if GameServer.gameit >= 2147483648:
					GameServer.gameit = 0;
		else:
			if len(message) == 1:
				gameid = GameServer.gameids.get(self);
				if gameid is None:
					return
				print(gameid)
				opid = gameid-2147483648 if gameid > 2147483648 else gameid+2147483648
				opponent = GameServer.clients.get(opid)
				GameServer.last_message[opid] = message
				if opponent != None:
					opponent.write_message(message, binary = True)
			if len(message) == 2 or len(message) == 4:
				gameid = struct.unpack('!H' if len(message) == 2 else '!I', message)[0]
				if GameServer.clients.get(gameid) is None:
					GameServer.clients[gameid] = self
					if GameServer.last_message.get(gameid) != None:
						self.write_message(GameServer.last_message[gameid])
					GameServer.gameids[self] = gameid

	def check_origin(self, origin):
		print("ORIGIN: ", origin)
		return True


if __name__ == "__main__":
	app = tornado.web.Application([
		("/ws", GameServer),
	])
	app.listen(8000)
	tornado.ioloop.IOLoop.instance().start()
