console.log('=== SCRIPT.JS ЗАГРУЖЕН ===');

// ========== 1. СОЗДАЁМ СОКЕТ ПЕРВЫМ ==========
const socket = io({
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5
});

// ========== 2. ПЕРЕМЕННЫЕ ==========
let currentRoomCode = null;
let myPlayerIndex = null;
let myColor = null;
let currentPlayer = null;
let boardSize = null;

// ========== 3. ФУНКЦИИ ЭКРАНОВ ==========
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
}

// ========== 4. ФУНКЦИИ ИГРЫ ==========
function renderEmptyBoard() {
    const container = document.getElementById('gameBoard');
    if (!container) return;
    container.innerHTML = '';

    const rows = boardSize;
    const cols = boardSize + 1;

    for (let row = 0; row < rows; row++) {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'board-row';
        for (let col = 0; col < cols; col++) {
            const cell = document.createElement('div');
            cell.className = 'board-cell';
            cell.dataset.col = col;
            cell.onclick = () => makeMove(col);
            rowDiv.appendChild(cell);
        }
        container.appendChild(rowDiv);
    }
    console.log('✅ Поле отрисовано');
}

function updateBoard(board) {
    const container = document.getElementById('gameBoard');
    if (!container) return;

    const cells = container.querySelectorAll('.board-cell');
    const rows = boardSize;
    const cols = boardSize + 1;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const cell = cells[row * cols + col];
            const value = board[row][col];
            cell.classList.remove('red', 'blue');
            if (value === 'red') cell.classList.add('red');
            if (value === 'blue') cell.classList.add('blue');
        }
    }
}

function updateTurnDisplay() {
    const turnElement = document.getElementById('turnIndicator');
    if (currentPlayer === null || myPlayerIndex === null) {
        turnElement.innerHTML = '<span class="turn-text">⏳ Ожидание...</span>';
        return;
    }

    const isMyTurn = (currentPlayer === myPlayerIndex);
    const currentPlayerColor = (currentPlayer === 0) ? 'red' : 'blue';

    if (isMyTurn) {
        turnElement.innerHTML = `<span class="turn-text turn-${myColor}">ВАШ ХОД</span>`;
    } else {
        turnElement.innerHTML = `<span class="turn-text" style="color: ${currentPlayerColor === 'red' ? '#db4437' : '#4285f4'};">ХОД ПРОТИВНИКА</span>`;
    }
}

function makeMove(col) {
    if (currentPlayer !== myPlayerIndex) {
        return;
    }

    socket.emit('make_move', {
        room_code: currentRoomCode,
        col: col,
        player_index: myPlayerIndex
    });
}

// ========== 5. СОБЫТИЯ СОКЕТА ==========
socket.on('connect', () => {
    console.log('✅✅✅ СОКЕТ ПОДКЛЮЧЕН! ID:', socket.id);
});

socket.on('connect_error', (error) => {
    console.error('❌ Ошибка подключения:', error);
});

socket.on('room_created', (data) => {
    currentRoomCode = data.room_code;
    myPlayerIndex = data.player_index;
    myColor = data.player_color;
    boardSize = data.board_size;

    document.getElementById('roomCode').textContent = currentRoomCode;
    document.getElementById('gameRoomCode').textContent = currentRoomCode;

    localStorage.setItem('lastRoomCode', currentRoomCode);
    localStorage.setItem('lastRole', 'host');
});

socket.on('join_error', (data) => {
    const input = document.getElementById('roomCodeInput');
    input.classList.add('shake');

    setTimeout(() => {
        input.classList.remove('shake');
    }, 600);

    showScreen('lobbyScreen');
    input.value = '';
});

socket.on('game_init', (data) => {
    showScreen('gameScreen');
    myPlayerIndex = data.player_index;
    myColor = data.player_color;
    currentPlayer = data.current_player;
    boardSize = data.board_size;

    if (myPlayerIndex === 1) {
        localStorage.setItem('lastRoomCode', currentRoomCode);
        localStorage.setItem('lastRole', 'player');
    }

    renderEmptyBoard();
    updateTurnDisplay();
});

socket.on('start_game', (data) => {
    currentPlayer = data?.current_player ?? 0;
    renderEmptyBoard();
    showScreen('gameScreen');
    setTimeout(() => updateTurnDisplay(), 100);
});

socket.on('game_restored', (data) => {
    myPlayerIndex = data.player_index;
    myColor = data.player_color;
    currentPlayer = data.current_player;
    boardSize = data.board_size;
    renderEmptyBoard();
    updateTurnDisplay();
});

// ========== ЕДИНСТВЕННЫЙ ОБРАБОТЧИК move_made ==========
socket.on('move_made', (data) => {
    if (data.board) updateBoard(data.board);
    if (data.current_player !== undefined) currentPlayer = data.current_player;
    updateTurnDisplay();

    if (data.winner) {
        showWinner(data.winner);
    } else if (data.draw) {
        document.getElementById('winnerText').innerHTML = 'НИЧЬЯ!';
        document.getElementById('winnerText').style.color = 'white';
        document.getElementById('winnerOverlay').style.display = 'flex';
    }
});

socket.on('move_error', (data) => {
    alert(data.error);
});

// ========== 6. КНОПКИ ==========
document.getElementById('createRoomBtn').onclick = () => {
    showScreen('createScreen');
    socket.emit('create_room');
};

document.getElementById('createBackBtn').onclick = () => {
    showScreen('lobbyScreen');
};

document.getElementById('gameExitBtn').onclick = () => {
    localStorage.removeItem('lastRoomCode');
    localStorage.removeItem('lastRole');
    showScreen('lobbyScreen');
};

document.getElementById('copyCodeBtn').onclick = () => {
    if (currentRoomCode) {
        const link = window.location.origin + '/?room=' + currentRoomCode;
        navigator.clipboard.writeText(link);
    }
};
// Копирование ссылки с инверсией цветов
const copyBtn = document.getElementById('copyCodeBtn');

copyBtn.onclick = () => {
    if (currentRoomCode) {
        const link = window.location.origin + '/?room=' + currentRoomCode;
        navigator.clipboard.writeText(link);

        // Инверсия цветов
        const originalBg = copyBtn.style.backgroundColor;
        const originalColor = copyBtn.style.color;

        copyBtn.style.backgroundColor = '#ffffff';
        copyBtn.style.color = '#4285f4';
        copyBtn.textContent = '✅ СКОПИРОВАНО!';

        // Возвращаем обратно через 1.5 секунды
        setTimeout(() => {
            copyBtn.style.backgroundColor = originalBg;
            copyBtn.style.color = originalColor;
            copyBtn.textContent = '📋 КОПИРОВАТЬ ССЫЛКУ';
        }, 1500);
    }
};

// ========== 7. ВВОД КОДА ==========
const roomCodeInput = document.getElementById('roomCodeInput');
roomCodeInput.addEventListener('input', (e) => {
    let value = e.target.value.replace(/\D/g, '');
    if (value.length > 4) value = value.slice(0, 4);
    e.target.value = value;

    if (value.length === 4) {
        currentRoomCode = value;
        socket.emit('join_room', { room_code: value });
        document.getElementById('gameRoomCode').textContent = value;
    }
});

// ========== 8. ВОССТАНОВЛЕНИЕ ==========
if (localStorage.getItem('lastRoomCode')) {
    const savedRoomCode = localStorage.getItem('lastRoomCode');
    const savedRole = localStorage.getItem('lastRole');
    currentRoomCode = savedRoomCode;

    if (savedRole === 'host') {
        socket.emit('restore_host', { room_code: savedRoomCode });
    } else if (savedRole === 'player') {
        socket.emit('restore_player', { room_code: savedRoomCode });
    }
}

// ========== 9. ПАРАМЕТР ИЗ URL ==========
const urlParams = new URLSearchParams(window.location.search);
const roomFromUrl = urlParams.get('room');
if (roomFromUrl && roomFromUrl.length === 4) {
    document.getElementById('roomCodeInput').value = roomFromUrl;
    currentRoomCode = roomFromUrl;
    socket.emit('join_room', { room_code: roomFromUrl });
    showScreen('gameScreen');
    document.getElementById('gameRoomCode').textContent = roomFromUrl;
    document.getElementById('turnIndicator').innerHTML = '<span class="turn-text">⏳ Подключение...</span>';
    window.history.replaceState({}, document.title, window.location.pathname);
}

// ========== 10. ОКОШКО ПОБЕДИТЕЛЯ ==========
function showWinner(winner) {
    const winnerOverlay = document.getElementById('winnerOverlay');
    const winnerText = document.getElementById('winnerText');

    if (winner === 'red') {
        winnerText.innerHTML = 'ПОБЕДИЛ КРАСНЫЙ!';
        winnerText.style.color = '#db4437';
    } else if (winner === 'blue') {
        winnerText.innerHTML = 'ПОБЕДИЛ СИНИЙ!';
        winnerText.style.color = '#4285f4';
    }

    winnerOverlay.style.display = 'flex';
}

function hideWinner() {
    document.getElementById('winnerOverlay').style.display = 'none';
}

// ========== 11. РЕВАНШ ==========
document.getElementById('rematchBtn').onclick = () => {
    socket.emit('rematch', { room_code: currentRoomCode });
    hideWinner();
};

socket.on('rematch_accepted', (data) => {
    renderEmptyBoard();
    currentPlayer = 0;
    updateTurnDisplay();
    hideWinner();
});