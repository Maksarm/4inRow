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
    const boardSizeSelect = document.getElementById('boardSize');
    const selectedSize = parseInt(boardSizeSelect.value);

    showScreen('createScreen');
    socket.emit('create_room', { board_size: selectedSize });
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

// ========== 12. ВЫБОР СКИНОВ ФИШЕК ==========
const redSkins = [
    { id: 'default', name: 'Классический', type: 'color', color: '#db4437' },
    { id: 'arbuz', name: 'Арбуз', type: 'image', path: '/static/images/arbuz.png' },
    { id: 'ball', name: 'Мяч', type: 'image', path: '/static/images/ball.png' },
    { id: 'sign', name: 'Знак', type: 'image', path: '/static/images/sign.png' },
    { id: 'smile', name: 'Смайл', type: 'image', path: '/static/images/smile.png' },
    { id: 'tomato', name: 'Помидор', type: 'image', path: '/static/images/tomato.png' }
];

const blueSkins = [
    { id: 'default', name: 'Классический', type: 'color', color: '#4285f4' },
    { id: 'button', name: 'Кнопка', type: 'image', path: '/static/images/button.png' },
    { id: 'planet', name: 'Планета', type: 'image', path: '/static/images/planet.png' },
    { id: 'vk', name: 'VK', type: 'image', path: '/static/images/vk.png' },
    { id: 'waterdrop', name: 'Капля', type: 'image', path: '/static/images/waterdrop.png' },
    { id: 'circle', name: 'Круг', type: 'image', path: '/static/images/circle.png' }
];

let currentBoard = null;
let myRedSkin = localStorage.getItem('myRedSkin') || 'default';
let myBlueSkin = localStorage.getItem('myBlueSkin') || 'default';

// Инициализация меню выбора скинов (только своего цвета)
function initSkinSelector() {
    const container = document.getElementById('skinOptions');
    if (!container) return;

    container.innerHTML = '';

    // Показываем только скины своего цвета
    if (myColor === 'red') {
        const title = document.createElement('div');
        title.style.cssText = 'color: #db4437; width: 100%; margin-bottom: 10px; font-size: 0.8rem; font-weight: bold;';
        title.textContent = 'ВЫБЕРИ ФИШКУ (КРАСНЫЕ):';
        container.appendChild(title);

        const skinsContainer = document.createElement('div');
        skinsContainer.style.cssText = 'display: flex; gap: 8px; flex-wrap: wrap; justify-content: center;';

        redSkins.forEach(skin => {
            const option = document.createElement('div');
            option.className = 'skin-option';
            if (myRedSkin === skin.id) option.classList.add('selected');
            option.title = skin.name;

            if (skin.type === 'color') {
                option.style.backgroundColor = skin.color;
            } else {
                option.style.backgroundImage = `url('${skin.path}')`;
                option.style.backgroundSize = 'cover';
                option.style.backgroundColor = '#1a1a2e';
            }

            option.onclick = () => {
                myRedSkin = skin.id;
                localStorage.setItem('myRedSkin', skin.id);

                // Перерисовываем поле у себя
                if (currentBoard) updateBoardWithSkins(currentBoard);

                // Отправляем скин на сервер для синхронизации
                socket.emit('update_skin', {
                    room_code: currentRoomCode,
                    color: 'red',
                    skin_id: skin.id
                });

                // Обновляем выделение
                skinsContainer.querySelectorAll('.skin-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
            };
            skinsContainer.appendChild(option);
        });
        container.appendChild(skinsContainer);

    } else if (myColor === 'blue') {
        const title = document.createElement('div');
        title.style.cssText = 'color: #4285f4; width: 100%; margin-bottom: 10px; font-size: 0.8rem; font-weight: bold;';
        title.textContent = 'ВЫБЕРИ ФИШКУ (СИНИЕ):';
        container.appendChild(title);

        const skinsContainer = document.createElement('div');
        skinsContainer.style.cssText = 'display: flex; gap: 8px; flex-wrap: wrap; justify-content: center;';

        blueSkins.forEach(skin => {
            const option = document.createElement('div');
            option.className = 'skin-option';
            if (myBlueSkin === skin.id) option.classList.add('selected');
            option.title = skin.name;

            if (skin.type === 'color') {
                option.style.backgroundColor = skin.color;
            } else {
                option.style.backgroundImage = `url('${skin.path}')`;
                option.style.backgroundSize = 'cover';
                option.style.backgroundColor = '#1a1a2e';
            }

            option.onclick = () => {
                myBlueSkin = skin.id;
                localStorage.setItem('myBlueSkin', skin.id);

                if (currentBoard) updateBoardWithSkins(currentBoard);

                socket.emit('update_skin', {
                    room_code: currentRoomCode,
                    color: 'blue',
                    skin_id: skin.id
                });

                skinsContainer.querySelectorAll('.skin-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
            };
            skinsContainer.appendChild(option);
        });
        container.appendChild(skinsContainer);
    }
}

// Отрисовка поля с текущими скинами (свои скины у каждого игрока)
function updateBoardWithSkins(board) {
    const container = document.getElementById('gameBoard');
    if (!container) return;

    const cells = container.querySelectorAll('.board-cell');
    const rows = boardSize;
    const cols = boardSize + 1;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const cell = cells[row * cols + col];
            const value = board[row][col];

            cell.innerHTML = '';
            cell.classList.remove('red', 'blue');
            cell.style.backgroundColor = '#1a1a2e';
            cell.style.backgroundImage = 'none';
            cell.style.backgroundSize = 'cover';

            if (value === 'red') {
                const skin = redSkins.find(s => s.id === myRedSkin);
                if (skin && skin.type === 'image') {
                    cell.style.backgroundImage = `url('${skin.path}')`;
                    cell.style.backgroundSize = 'cover';
                } else {
                    cell.style.backgroundColor = '#db4437';
                }
            } else if (value === 'blue') {
                const skin = blueSkins.find(s => s.id === myBlueSkin);
                if (skin && skin.type === 'image') {
                    cell.style.backgroundImage = `url('${skin.path}')`;
                    cell.style.backgroundSize = 'cover';
                } else {
                    cell.style.backgroundColor = '#4285f4';
                }
            }
        }
    }
}

// Получение обновления скина от другого игрока (обновляем скин ДРУГОГО цвета)
socket.on('skin_updated', (data) => {
    console.log('🎨 Скин обновлён другим игроком:', data);

    // Если другой игрок выбрал скин для красных - обновляем красный скин у себя
    if (data.color === 'red' && myColor === 'blue') {
        myRedSkin = data.skin_id;
        localStorage.setItem('myRedSkin', data.skin_id);
        if (currentBoard) updateBoardWithSkins(currentBoard);
    }
    // Если другой игрок выбрал скин для синих - обновляем синий скин у себя
    else if (data.color === 'blue' && myColor === 'red') {
        myBlueSkin = data.skin_id;
        localStorage.setItem('myBlueSkin', data.skin_id);
        if (currentBoard) updateBoardWithSkins(currentBoard);
    }
});

// Сохраняем поле при ходе
socket.on('move_made', (data) => {
    if (data.board) {
        currentBoard = data.board;
        updateBoardWithSkins(currentBoard);
    }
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

socket.on('game_init', (data) => {
    myPlayerIndex = data.player_index;
    myColor = data.player_color;
    currentPlayer = data.current_player;
    boardSize = data.board_size;  // 👈 получаем размер

    if (myPlayerIndex === 1) {
        localStorage.setItem('lastRoomCode', currentRoomCode);
        localStorage.setItem('lastRole', 'player');
    }

    renderEmptyBoard();
    updateTurnDisplay();
    initSkinSelector();
});

socket.on('start_game', (data) => {
    currentPlayer = data?.current_player ?? 0;
    boardSize = data?.board_size ?? 6;  // 👈 получаем размер
    renderEmptyBoard();
    showScreen('gameScreen');
    setTimeout(() => {
        updateTurnDisplay();
        initSkinSelector();  // ✅ уже есть
    }, 100);
});

// В реванше очищаем поле
socket.on('rematch_accepted', (data) => {
    renderEmptyBoard();
    currentPlayer = 0;
    updateTurnDisplay();
    hideWinner();
    currentBoard = null;
});

// ========== НАСТРОЙКИ КОМНАТЫ ==========
const boardSizeSelect = document.getElementById('boardSize');
if (boardSizeSelect) {
    boardSizeSelect.addEventListener('change', (e) => {
        const newSize = parseInt(e.target.value);
        if (currentRoomCode) {
            console.log('📏 Меняем размер поля на:', newSize);
            socket.emit('update_room_size', {
                room_code: currentRoomCode,
                board_size: newSize
            });
        }
    });
}

// Получение обновления размера от сервера
socket.on('room_size_updated', (data) => {
    console.log('📥 Получено обновление размера поля:', data.board_size);
    boardSize = data.board_size;

    // Перерисовываем поле с новым размером
    if (currentBoard) {
        renderEmptyBoard();
    }

    // Обновляем отображение
    updateTurnDisplay();
});

// ========== ЛОКАЛЬНАЯ ИГРА ==========
let localGameId = null;
let localBoard = null;
let localCurrentPlayer = null;
let localBoardSize = 6;
let localRedSkin = localStorage.getItem('localRedSkin') || 'default';
let localBlueSkin = localStorage.getItem('localBlueSkin') || 'default';

// Кнопка локальной игры
document.getElementById('localGameBtn').onclick = () => {
    const sizeSelect = document.getElementById('localBoardSize');
    localBoardSize = parseInt(sizeSelect.value);
    socket.emit('create_local_room', { board_size: localBoardSize });
};

// Создание комнаты и сразу старт
socket.on('local_room_created', (data) => {
    localGameId = data.room_code;
    localBoardSize = data.board_size;
    localCurrentPlayer = 0;

    // Сразу показываем экран
    showScreen('localGameScreen');
    renderLocalBoard();
    updateLocalTurnDisplay();
    initLocalSkinSelector();

    // Очищаем поле на сервере
    socket.emit('init_local_game', { game_id: localGameId, board_size: localBoardSize });
});

// Инициализация поля на сервере
socket.on('local_game_initialized', (data) => {
    console.log('Локальная игра инициализирована');
});

// Отрисовка поля
function renderLocalBoard() {
    const container = document.getElementById('localGameBoard');
    if (!container) return;
    container.innerHTML = '';

    const rows = localBoardSize;
    const cols = localBoardSize + 1;

    for (let row = 0; row < rows; row++) {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'board-row';
        for (let col = 0; col < cols; col++) {
            const cell = document.createElement('div');
            cell.className = 'board-cell';
            cell.dataset.col = col;
            cell.onclick = () => localMakeMove(col);
            rowDiv.appendChild(cell);
        }
        container.appendChild(rowDiv);
    }
}

// Обновление поля
function updateLocalBoardDisplay(board) {
    const container = document.getElementById('localGameBoard');
    if (!container) return;

    const cells = container.querySelectorAll('.board-cell');
    const rows = localBoardSize;
    const cols = localBoardSize + 1;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const cell = cells[row * cols + col];
            const value = board[row][col];

            cell.innerHTML = '';
            cell.classList.remove('red', 'blue');
            cell.style.backgroundColor = '#1a1a2e';
            cell.style.backgroundImage = 'none';
            cell.style.backgroundSize = 'cover';

            if (value === 'red') {
                const skin = redSkins.find(s => s.id === localRedSkin);
                if (skin && skin.type === 'image') {
                    cell.style.backgroundImage = `url('${skin.path}')`;
                    cell.style.backgroundSize = 'cover';
                } else {
                    cell.style.backgroundColor = '#db4437';
                }
            } else if (value === 'blue') {
                const skin = blueSkins.find(s => s.id === localBlueSkin);
                if (skin && skin.type === 'image') {
                    cell.style.backgroundImage = `url('${skin.path}')`;
                    cell.style.backgroundSize = 'cover';
                } else {
                    cell.style.backgroundColor = '#4285f4';
                }
            }
        }
    }
}

// Индикатор хода
function updateLocalTurnDisplay() {
    const turnElement = document.getElementById('localTurnIndicator');
    if (localCurrentPlayer === 0) {
        turnElement.innerHTML = '<span class="turn-text turn-red">🔴 ХОД КРАСНОГО 🔴</span>';
    } else {
        turnElement.innerHTML = '<span class="turn-text turn-blue">🔵 ХОД СИНЕГО 🔵</span>';
    }
}

// Ход
function localMakeMove(col) {
    socket.emit('local_make_move', {
        game_id: localGameId,
        col: col
    });
}

// Показать окошко победы в локальной игре
function showLocalWinner(winner) {
    const overlay = document.getElementById('localWinnerOverlay');
    const winnerText = document.getElementById('localWinnerText');

    if (winner === 'red') {
        winnerText.innerHTML = '🏆 ПОБЕДИЛ КРАСНЫЙ! 🏆';
        winnerText.style.color = '#db4437';
    } else if (winner === 'blue') {
        winnerText.innerHTML = '🏆 ПОБЕДИЛ СИНИЙ! 🏆';
        winnerText.style.color = '#4285f4';
    }

    overlay.style.display = 'flex';
}

function hideLocalWinner() {
    document.getElementById('localWinnerOverlay').style.display = 'none';
}

// В обработчике local_move_made
socket.on('local_move_made', (data) => {
    updateLocalBoardDisplay(data.board);
    localCurrentPlayer = data.current_player;
    updateLocalTurnDisplay();

    if (data.winner) {
        showLocalWinner(data.winner);
    } else if (data.draw) {
        document.getElementById('localWinnerText').innerHTML = '🤝 НИЧЬЯ! 🤝';
        document.getElementById('localWinnerText').style.color = 'white';
        document.getElementById('localWinnerOverlay').style.display = 'flex';
    }
});

// Новая игра
document.getElementById('localRematchBtn').onclick = () => {
    hideLocalWinner();
    socket.emit('local_reset_game', { game_id: localGameId });
};

// Сброс игры
socket.on('local_game_reset', (data) => {
    renderLocalBoard();
    localCurrentPlayer = 0;
    updateLocalTurnDisplay();
});

socket.on('local_game_reset', (data) => {
    localBoardSize = data.board_size;
    localCurrentPlayer = 0;
    renderLocalBoard();
    updateLocalTurnDisplay();
});

// Назад
document.getElementById('localBackBtn').onclick = () => {
    localGameId = null;
    showScreen('lobbyScreen');
};

// Выбор скинов
function initLocalSkinSelector() {
    const redContainer = document.getElementById('localRedSkins');
    if (redContainer) {
        redContainer.innerHTML = '';
        redSkins.forEach(skin => {
            const option = document.createElement('div');
            option.className = 'skin-option';
            if (localRedSkin === skin.id) option.classList.add('selected');
            option.title = skin.name;
            if (skin.type === 'color') {
                option.style.backgroundColor = skin.color;
            } else {
                option.style.backgroundImage = `url('${skin.path}')`;
                option.style.backgroundSize = 'cover';
            }
            option.onclick = () => {
                localRedSkin = skin.id;
                localStorage.setItem('localRedSkin', skin.id);
                if (localBoard) updateLocalBoardDisplay(localBoard);
                redContainer.querySelectorAll('.skin-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
            };
            redContainer.appendChild(option);
        });
    }

    const blueContainer = document.getElementById('localBlueSkins');
    if (blueContainer) {
        blueContainer.innerHTML = '';
        blueSkins.forEach(skin => {
            const option = document.createElement('div');
            option.className = 'skin-option';
            if (localBlueSkin === skin.id) option.classList.add('selected');
            option.title = skin.name;
            if (skin.type === 'color') {
                option.style.backgroundColor = skin.color;
            } else {
                option.style.backgroundImage = `url('${skin.path}')`;
                option.style.backgroundSize = 'cover';
            }
            option.onclick = () => {
                localBlueSkin = skin.id;
                localStorage.setItem('localBlueSkin', skin.id);
                if (localBoard) updateLocalBoardDisplay(localBoard);
                blueContainer.querySelectorAll('.skin-option').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
            };
            blueContainer.appendChild(option);
        });
    }
}


// Кнопка назад в локальной игре
document.getElementById('localBackBtn').onclick = () => {
    console.log('◀️ Назад из локальной игры');

    // Очищаем данные
    localGameId = null;
    playersCount = 0;
    localGameActive = true;

    // Скрываем окошко победителя если открыто
    hideLocalWinner();

    // Переключаемся на лобби
    showScreen('lobbyScreen');
};