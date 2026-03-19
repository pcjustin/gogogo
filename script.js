class GoGame {
    constructor(boardSize = 8) {
        this.boardSize = boardSize;
        this.cellSize = 50; // SVG 中每個格子的大小
        this.board = Array(boardSize + 1).fill(null).map(() => Array(boardSize + 1).fill(null));
        this.currentPlayer = 'black';
        this.moveHistory = [];
        this.lastMovePos = null;
        this.consecutivePasses = 0;
        this.gameOver = false;
        this.aiMode = false;
        this.aiThinking = false;
        this.initBoard();
    }

    initBoard() {
        // 添加漸變定義到 SVG
        const svg = document.getElementById('boardSvg');
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');

        // 黑色棋子漸變
        const blackGrad = document.createElementNS('http://www.w3.org/2000/svg', 'radialGradient');
        blackGrad.setAttribute('id', 'blackGradient');
        blackGrad.setAttribute('cx', '30%');
        blackGrad.setAttribute('cy', '30%');
        const blackStop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        blackStop1.setAttribute('offset', '0%');
        blackStop1.setAttribute('stop-color', '#444');
        const blackStop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        blackStop2.setAttribute('offset', '100%');
        blackStop2.setAttribute('stop-color', '#000');
        blackGrad.appendChild(blackStop1);
        blackGrad.appendChild(blackStop2);

        // 白色棋子漸變
        const whiteGrad = document.createElementNS('http://www.w3.org/2000/svg', 'radialGradient');
        whiteGrad.setAttribute('id', 'whiteGradient');
        whiteGrad.setAttribute('cx', '30%');
        whiteGrad.setAttribute('cy', '30%');
        const whiteStop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        whiteStop1.setAttribute('offset', '0%');
        whiteStop1.setAttribute('stop-color', '#fff');
        const whiteStop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        whiteStop2.setAttribute('offset', '100%');
        whiteStop2.setAttribute('stop-color', '#ddd');
        whiteGrad.appendChild(whiteStop1);
        whiteGrad.appendChild(whiteStop2);

        defs.appendChild(blackGrad);
        defs.appendChild(whiteGrad);
        svg.insertBefore(defs, svg.firstChild);

        // 添加點擊事件監聽器到 SVG
        svg.addEventListener('click', (e) => this.handleBoardClick(e));

        this.updateDisplay();
    }

    handleBoardClick(e) {
        // 如果 AI 在思考，禁止玩家下棋
        if (this.aiThinking) {
            return;
        }

        const svg = document.getElementById('boardSvg');
        const rect = svg.getBoundingClientRect();
        // 根據 viewBox "-25 -25 450 450" 計算實際座標
        const x = (e.clientX - rect.left) / rect.width * 450 - 25;
        const y = (e.clientY - rect.top) / rect.height * 450 - 25;

        // 找到最近的交叉點
        let closestCol = Math.round(x / this.cellSize);
        let closestRow = Math.round(y / this.cellSize);

        // 確保在棋盤範圍內（0-8）
        if (closestRow >= 0 && closestRow <= this.boardSize &&
            closestCol >= 0 && closestCol <= this.boardSize) {
            this.placeStone(closestRow, closestCol);
        }
    }

    placeStone(row, col) {
        if (this.gameOver) {
            alert('遊戲已結束！');
            return;
        }

        // 檢查位置是否已被佔用
        if (this.board[row][col] !== null) {
            alert('該位置已有棋子！');
            return;
        }

        // 放置棋子
        this.board[row][col] = this.currentPlayer;

        // 檢查並移除被吃掉的對手棋子
        this.captureStones();

        // 檢查自殺規則：新放置的棋子是否被吃掉（且沒有吃掉對手棋子）
        if (this.board[row][col] !== null && !this.hasLiberty(row, col)) {
            // 棋子被吃掉了，撤銷著法
            this.board[row][col] = null;
            alert('該位置無法落子（自殺規則）');
            return;
        }

        this.moveHistory.push({ row, col, player: this.currentPlayer });
        this.lastMovePos = { row, col };
        this.consecutivePasses = 0; // 重置連續通過計數

        // 更新顯示
        this.updateDisplay();

        // 切換玩家
        this.currentPlayer = this.currentPlayer === 'black' ? 'white' : 'black';
        this.updatePlayerDisplay();

        // 如果開啟 AI 模式且現在輪到白方，呼叫 AI 下棋
        if (this.aiMode && this.currentPlayer === 'white' && !this.gameOver) {
            this.triggerAIMove();
        }
    }

    pass() {
        if (this.gameOver) {
            alert('遊戲已結束！');
            return;
        }

        const currentPlayer = this.currentPlayer;
        this.consecutivePasses++;
        this.moveHistory.push({ row: -1, col: -1, player: this.currentPlayer, pass: true });

        // 顯示通過通知
        this.showPassNotification(currentPlayer, this.consecutivePasses);

        if (this.consecutivePasses >= 2) {
            this.endGame();
            return;
        }

        // 切換玩家
        this.currentPlayer = this.currentPlayer === 'black' ? 'white' : 'black';
        this.updatePlayerDisplay();

        // 如果開啟 AI 模式且現在輪到白方，呼叫 AI 下棋
        if (this.aiMode && this.currentPlayer === 'white' && !this.gameOver) {
            this.triggerAIMove();
        }
    }

    endGame() {
        this.gameOver = true;
        const { blackScore, whiteScore, blackTerritory, whiteTerritory } = this.calculateScore();

        let message = `遊戲結束！\n\n黑方：${blackScore} 分（棋子：${blackTerritory.stones}，領地：${blackTerritory.territory}）\n白方：${whiteScore} 分（棋子：${whiteTerritory.stones}，領地：${whiteTerritory.territory}）\n\n`;

        if (blackScore > whiteScore) {
            message += `黑方勝利！相差 ${blackScore - whiteScore} 分`;
        } else if (whiteScore > blackScore) {
            message += `白方勝利！相差 ${whiteScore - blackScore} 分`;
        } else {
            message += '平手！';
        }

        alert(message);
        document.getElementById('passBtn').disabled = true;
        document.getElementById('undoBtn').disabled = true;
    }

    calculateScore() {
        const blackStones = this.board.flat().filter(s => s === 'black').length;
        const whiteStones = this.board.flat().filter(s => s === 'white').length;

        const { blackTerritory, whiteTerritory } = this.calculateTerritory();

        const blackScore = blackStones + blackTerritory;
        const whiteScore = whiteStones + whiteTerritory + 6.5; // 白方貼目 6.5 子

        return {
            blackScore,
            whiteScore,
            blackTerritory: { stones: blackStones, territory: blackTerritory },
            whiteTerritory: { stones: whiteStones, territory: whiteTerritory }
        };
    }

    calculateTerritory() {
        const visited = new Set();
        let blackTerritory = 0;
        let whiteTerritory = 0;

        for (let row = 0; row <= this.boardSize; row++) {
            for (let col = 0; col <= this.boardSize; col++) {
                const key = `${row},${col}`;

                // 只檢查未訪問過的空位
                if (this.board[row][col] === null && !visited.has(key)) {
                    const { territory, owner } = this.findTerritory(row, col, visited);

                    if (owner === 'black') {
                        blackTerritory += territory;
                    } else if (owner === 'white') {
                        whiteTerritory += territory;
                    }
                    // 如果 owner 是 'neutral'，則不計入任何方的領地
                }
            }
        }

        return { blackTerritory, whiteTerritory };
    }

    findTerritory(startRow, startCol, visited) {
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const group = [];
        const neighbors = new Set(); // 記錄周圍的棋子顏色

        const dfs = (row, col) => {
            const key = `${row},${col}`;

            if (visited.has(key)) return;
            if (row < 0 || row > this.boardSize || col < 0 || col > this.boardSize) return;

            const cell = this.board[row][col];

            if (cell === null) {
                // 空位，添加到 group 中
                visited.add(key);
                group.push({ row, col });

                // 檢查四個方向
                for (const [dr, dc] of directions) {
                    dfs(row + dr, col + dc);
                }
            } else {
                // 遇到棋子，記錄其顏色
                neighbors.add(cell);
            }
        };

        dfs(startRow, startCol);

        // 判斷領地所有者
        let owner = 'neutral';
        if (neighbors.size === 1) {
            // 只被一種顏色的棋子包圍
            owner = neighbors.has('black') ? 'black' : 'white';
        }

        return {
            territory: group.length,
            owner: owner
        };
    }

    captureStones() {
        const opponent = this.currentPlayer === 'black' ? 'white' : 'black';
        const toRemove = new Set();

        // 先標記所有沒有氣的棋子，不立即移除
        for (let row = 0; row <= this.boardSize; row++) {
            for (let col = 0; col <= this.boardSize; col++) {
                const key = `${row},${col}`;
                if (this.board[row][col] === opponent && !toRemove.has(key)) {
                    if (!this.hasLiberty(row, col)) {
                        // 找出整個棋子群並標記移除
                        this.markGroupForRemoval(row, col, opponent, toRemove);
                    }
                }
            }
        }

        // 一次性移除所有標記的棋子
        for (const key of toRemove) {
            const [row, col] = key.split(',').map(Number);
            this.board[row][col] = null;
        }
    }

    markGroupForRemoval(row, col, color, toRemove) {
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const key = `${row},${col}`;

        if (toRemove.has(key)) return;
        if (row < 0 || row > this.boardSize || col < 0 || col > this.boardSize) return;
        if (this.board[row][col] !== color) return;

        toRemove.add(key);

        // 遞歸標記相同顏色的相鄰棋子
        for (const [dr, dc] of directions) {
            this.markGroupForRemoval(row + dr, col + dc, color, toRemove);
        }
    }

    hasLiberty(row, col) {
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const visited = new Set();
        const color = this.board[row][col];

        const search = (r, c) => {
            const key = `${r},${c}`;
            if (visited.has(key)) return false;

            // 邊界檢查
            if (r < 0 || r > this.boardSize || c < 0 || c > this.boardSize) {
                return false;
            }

            visited.add(key);

            const cell = this.board[r][c];

            // 找到空位（氣）
            if (cell === null) {
                return true;
            }

            // 不同顏色的棋子，停止搜尋
            if (cell !== color) {
                return false;
            }

            // 檢查相同顏色棋子的四個方向
            for (const [dr, dc] of directions) {
                if (search(r + dr, c + dc)) {
                    return true;
                }
            }

            return false;
        };

        return search(row, col);
    }

    updateDisplay() {
        const stonesGroup = document.getElementById('stones');
        stonesGroup.innerHTML = '';

        for (let row = 0; row <= this.boardSize; row++) {
            for (let col = 0; col <= this.boardSize; col++) {
                if (this.board[row][col] !== null) {
                    const x = col * this.cellSize;
                    const y = row * this.cellSize;

                    // 建立棋子圓形
                    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                    circle.setAttribute('cx', x);
                    circle.setAttribute('cy', y);
                    circle.setAttribute('r', '18');
                    circle.setAttribute('class', `stone-circle ${this.board[row][col]}`);

                    // 建立著數文本
                    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                    text.setAttribute('x', x);
                    text.setAttribute('y', y);
                    // 根據棋子顏色設置數字顏色的 class
                    if (this.board[row][col] === 'black') {
                        text.setAttribute('class', 'stone-text black-stone-text');
                    } else {
                        text.setAttribute('class', 'stone-text white-stone-text');
                    }

                    // 找到最後一次在此位置下棋的著數（處理被吃掉的棋子問題）
                    let moveNumber = 0;
                    for (let i = this.moveHistory.length - 1; i >= 0; i--) {
                        if (this.moveHistory[i].row === row && this.moveHistory[i].col === col) {
                            moveNumber = i + 1;
                            break;
                        }
                    }
                    if (moveNumber > 0) {
                        text.textContent = moveNumber;
                    }

                    stonesGroup.appendChild(circle);
                    stonesGroup.appendChild(text);
                }
            }
        }

        // 更新統計
        const blackCount = this.board.flat().filter(stone => stone === 'black').length;
        const whiteCount = this.board.flat().filter(stone => stone === 'white').length;
        document.getElementById('blackCount').textContent = blackCount;
        document.getElementById('whiteCount').textContent = whiteCount;
    }

    updatePlayerDisplay() {
        const playerElement = document.getElementById('currentPlayer');
        playerElement.className = this.currentPlayer;
        playerElement.textContent = this.currentPlayer === 'black' ? '黑方' : '白方';
    }

    reset() {
        this.board = Array(this.boardSize + 1).fill(null).map(() => Array(this.boardSize + 1).fill(null));
        this.currentPlayer = 'black';
        this.moveHistory = [];
        this.lastMovePos = null;
        this.consecutivePasses = 0;
        this.gameOver = false;
        this.updateDisplay();
        this.updatePlayerDisplay();
        document.getElementById('passBtn').disabled = false;
        document.getElementById('undoBtn').disabled = false;
        this.clearHintMarker();
    }

    undo() {
        if (this.moveHistory.length === 0) {
            alert('沒有棋步可以悔棋！');
            return;
        }

        const lastMove = this.moveHistory.pop();
        this.board[lastMove.row][lastMove.col] = null;

        if (this.moveHistory.length > 0) {
            const prevMove = this.moveHistory[this.moveHistory.length - 1];
            this.lastMovePos = { row: prevMove.row, col: prevMove.col };
        } else {
            this.lastMovePos = null;
        }

        this.currentPlayer = lastMove.player;

        this.updateDisplay();
        this.updatePlayerDisplay();
    }

    async triggerAIMove() {
        this.setAIThinking(true);
        console.log('🤖 AI 開始思考...');

        try {
            const response = await fetch('/api/ai-move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    board: this.board,
                    moveHistory: this.moveHistory
                })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                console.error('❌ AI 請求失敗:', errorData);
                alert(`❌ AI 請求失敗 (${response.status}): ${errorData.error || '未知錯誤'}\n\n請確保：\n1. 服務器已啟動 (npm start)\n2. .env 中的 OPENAI_API_KEY 正確\n3. OPENAI_MODEL 設定為有效模型`);
                this.setAIThinking(false);
                return;
            }

            const data = await response.json();

            if (data.action === 'place') {
                // AI 放置棋子
                if (typeof data.row !== 'number' || typeof data.col !== 'number') {
                    console.error('❌ AI 回應格式錯誤:', data);
                    alert('AI 回應格式錯誤');
                    this.setAIThinking(false);
                    return;
                }

                this.board[data.row][data.col] = 'white';
                this.captureStones();

                if (this.board[data.row][data.col] !== null && !this.hasLiberty(data.row, data.col)) {
                    this.board[data.row][data.col] = null;
                    console.warn('⚠️ AI 著法無氣，無效 → 自動通過');

                    // 著法無效時，AI 自動通過，而不是停止
                    this.consecutivePasses++;
                    this.moveHistory.push({ row: -1, col: -1, player: 'white', pass: true });

                    // 顯示 AI 通過的通知
                    this.showPassNotification('white', this.consecutivePasses);

                    if (this.consecutivePasses >= 2) {
                        console.log('🏁 遊戲結束（雙方通過）');
                        this.endGame();
                    } else {
                        this.currentPlayer = 'black';
                        this.updatePlayerDisplay();
                    }

                    this.setAIThinking(false);
                    return;
                }

                this.moveHistory.push({ row: data.row, col: data.col, player: 'white' });
                this.lastMovePos = { row: data.row, col: data.col };
                this.consecutivePasses = 0;

                console.log(`✅ AI 下棋: (${data.row}, ${data.col})`);
                this.updateDisplay();

                // 切換回黑方
                this.currentPlayer = 'black';
                this.updatePlayerDisplay();
            } else if (data.action === 'pass') {
                // AI 通過
                this.consecutivePasses++;
                this.moveHistory.push({ row: -1, col: -1, player: 'white', pass: true });

                console.log(`⏭️ AI 通過 (連續通過: ${this.consecutivePasses})`);

                // 在網頁上顯示 AI 通過的提示
                this.showPassNotification('white', this.consecutivePasses);

                if (this.consecutivePasses >= 2) {
                    console.log('🏁 遊戲結束（雙方通過）');
                    this.endGame();
                } else {
                    this.currentPlayer = 'black';
                    this.updatePlayerDisplay();
                }
            } else {
                console.error('❌ AI 回應未知:', data.action);
                alert(`AI 回應未知: ${data.action}`);
                this.setAIThinking(false);
                return;
            }
        } catch (error) {
            console.error('❌ AI 連接失敗:', error);
            alert(`❌ AI 連接失敗: ${error.message}\n\n檢查清單：\n1. 終端執行 npm start\n2. 訪問 http://localhost:3000\n3. 檢查 .env 中的 OPENAI_API_KEY\n4. 檢查瀏覽器控制台 (F12) 看詳細錯誤`);
        }

        this.setAIThinking(false);
    }

    setAIThinking(thinking) {
        this.aiThinking = thinking;
        const statusDiv = document.getElementById('aiStatus');
        if (thinking) {
            statusDiv.style.display = 'block';
            document.getElementById('boardSvg').style.pointerEvents = 'none';
        } else {
            statusDiv.style.display = 'none';
            document.getElementById('boardSvg').style.pointerEvents = 'auto';
        }
    }

    showHint(row, col, reason) {
        // 顯示半透明綠色圓圈
        this.clearHintMarker();
        const svg = document.getElementById('boardSvg');
        const x = col * this.cellSize;
        const y = row * this.cellSize;

        const hint = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        hint.setAttribute('cx', x);
        hint.setAttribute('cy', y);
        hint.setAttribute('r', '20');
        hint.setAttribute('id', 'hintMarker');
        hint.setAttribute('fill', 'rgba(0, 255, 0, 0.3)');
        hint.setAttribute('stroke', 'green');
        hint.setAttribute('stroke-width', '2');

        svg.appendChild(hint);

        // 顯示文字提示
        const hintDisplay = document.getElementById('hintDisplay');
        document.getElementById('hintCoord').textContent = `(${row}, ${col})`;
        document.getElementById('hintReason').textContent = reason || '無理由';
        hintDisplay.style.display = 'block';
    }

    clearHintMarker() {
        const marker = document.getElementById('hintMarker');
        if (marker) {
            marker.remove();
        }
        const hintDisplay = document.getElementById('hintDisplay');
        if (hintDisplay) {
            hintDisplay.style.display = 'none';
        }
    }

    showPassNotification(player, consecutivePasses) {
        const hintDisplay = document.getElementById('hintDisplay');
        const playerName = player === 'white' ? '白方 (電腦)' : '黑方 (玩家)';

        document.getElementById('hintCoord').textContent = '通過';
        document.getElementById('hintReason').textContent = `${playerName} 選擇通過 (連續通過: ${consecutivePasses}/${2})`;
        hintDisplay.style.display = 'block';

        // 3 秒後自動隱藏
        setTimeout(() => {
            hintDisplay.style.display = 'none';
        }, 3000);
    }
}

// 初始化遊戲
let game = new GoGame(8);

// 綁定按鈕事件
document.getElementById('aiModeBtn').addEventListener('click', () => {
    game.aiMode = !game.aiMode;
    const btn = document.getElementById('aiModeBtn');
    btn.style.backgroundColor = game.aiMode ? '#4CAF50' : '';
    btn.textContent = game.aiMode ? '電腦對戰 (開啟)' : '電腦對戰';

    // 如果開啟 AI 模式且輪到白方，立即觸發 AI 下棋
    if (game.aiMode && game.currentPlayer === 'white' && !game.gameOver) {
        game.triggerAIMove();
    }
});

document.getElementById('hintBtn').addEventListener('click', async () => {
    if (game.aiThinking) return;

    try {
        const response = await fetch('/api/hint', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                board: game.board,
                currentPlayer: game.currentPlayer,
                moveHistory: game.moveHistory
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            console.error('Hint error:', errorData);
            alert(`提示請求失敗 (${response.status}): ${errorData.error || '未知錯誤'}`);
            return;
        }

        const data = await response.json();

        if (typeof data.row !== 'number' || typeof data.col !== 'number') {
            console.error('Invalid hint response:', data);
            alert('提示回應格式錯誤');
            return;
        }

        game.showHint(data.row, data.col, data.reason);
    } catch (error) {
        console.error('Hint request failed:', error);
        alert(`提示連接失敗: ${error.message}`);
    }
});

document.getElementById('passBtn').addEventListener('click', () => {
    game.pass();
});

document.getElementById('undoBtn').addEventListener('click', () => {
    game.undo();
});

document.getElementById('resetBtn').addEventListener('click', () => {
    if (confirm('確定要重新開始嗎？')) {
        game.reset();
    }
});

game.updatePlayerDisplay();
