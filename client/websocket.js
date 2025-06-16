async function init() {
	if (typeof waitTime === "undefined") waitTime = 0;
	showWaitingMessage();
	setTimeout(() => { connect();}, waitTime);
}

function connect() {
	websocket = new WebSocket("ws://localhost:8000/ws");
	websocket.onopen = function(e) { onOpen(e) };
	websocket.onclose = function(e) { onClose(e) };
	websocket.onmessage = function(e) { onMessage(e) };
	websocket.onerror = function(e) { onError(e) };
}

function sendMove(row, col) {
	const data = row != -1 ? row + (col * 16) : 255;
	localStorage.setItem('lastMove', data);
	var buffer = new ArrayBuffer(1);
	new DataView(buffer).setUint8(0, data);
	websocket.send(buffer);
}

function onOpen(e) {
	console.log(e.type);
	waitTime = 0;

	const messageDiv = document.getElementById('waitingMessage');
    if (messageDiv) document.body.removeChild(messageDiv);

	websocket.binaryType = "arraybuffer";
	const gameId = localStorage.getItem('gameId');
	if (gameId !== null) {
		if (gameId <= 65535) {
			var buffer = new ArrayBuffer(2);
			new DataView(buffer).setUint16(0, gameId);
		} else {
			var buffer = new ArrayBuffer(4);
			new DataView(buffer).setUint32(0, gameId);
		}
		websocket.send(buffer);

		const lastMove = localStorage.getItem('lastMove');
		if (lastMove == 254) {
			websocket.send(new ArrayBuffer(0));
			return;
		}
		var buffer = new ArrayBuffer(1);
		new DataView(buffer).setUint8(0, lastMove);
		websocket.send(buffer);
	}
}

function onMessage(e) {
	console.log(e.type + ': '  + e.data);
	const dv = new DataView(e.data, 0);
	if (dv.byteLength == 2 || dv.byteLength == 4) {
		const gameId = dv.byteLength == 2 ? dv.getUint16(0) : dv.getUint32(0);
		if (gameId == ((gameId << 1) >> 1)) localStorage.setItem('color', 0);
		else localStorage.setItem('color', 1);
		localStorage.setItem(`piece_3_3`, 0);
		localStorage.setItem(`piece_3_4`, 1);
		localStorage.setItem(`piece_4_3`, 1);
		localStorage.setItem(`piece_4_4`, 0);
		localStorage.setItem('turn', 1);
		localStorage.setItem('gameId', gameId);
		drawBoard();
	}
	if (dv.byteLength == 1) {
		const turn = localStorage.getItem('turn');
		if (isOpponentsTurn(turn)) {
			const data = dv.getUint8(0);
			if (data == 255) {
				localStorage.setItem('turn', turn == 1 ? 0 : 1);
				return;
			}
			const row = data & 15;
			const col = data >> 4;
			if (isLegalMove(row, col, turn)) {
				makeMove(row, col, turn);
				drawBoard();
				if (!isAnyLegalMove(1) && !isAnyLegalMove(0)) endGame();
			}
		}
	}
}

function onClose(e) {
	console.log(e.type + ': ' + e.data);
	waitTime += 5000;
	init();
}

function onError(e) {
	onClose(e);
}

function showWaitingMessage() {
    if (document.getElementById('waitingMessage')) return;
	
	const messageDiv = document.createElement('div');
    messageDiv.id = 'waitingMessage';
    messageDiv.innerText = 'Waiting for connection to server...';
    messageDiv.style.position = 'fixed';
    messageDiv.style.top = '10px';
    messageDiv.style.right = '10px';
    messageDiv.style.zIndex = '1000';
    document.body.appendChild(messageDiv);
}

window.addEventListener("load", init, false);
