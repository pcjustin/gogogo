class GoGame {
    constructor(boardSize = 8) {
        this.boardSize = boardSize;
        this.cellSize = 50;
        this.board = Array(boardSize + 1).fill(null).map(() => Array(boardSize + 1).fill(null));
        this.currentPlayer = 'black';
        this.moveHistory = [];
        this.lastMovePos = null;
        this.consecutivePasses = 0;
        this.gameOver = false;
    }

    placeStone(row, col) {
        if (this.gameOver) {
            return false;
        }

        if (this.board[row][col] !== null) {
            return false;
        }

        this.board[row][col] = this.currentPlayer;
        this.captureStones();

        if (this.board[row][col] !== null && !this.hasLiberty(row, col)) {
            this.board[row][col] = null;
            return false;
        }

        this.moveHistory.push({ row, col, player: this.currentPlayer });
        this.lastMovePos = { row, col };
        this.consecutivePasses = 0;

        this.currentPlayer = this.currentPlayer === 'black' ? 'white' : 'black';
        return true;
    }

    captureStones() {
        const opponent = this.currentPlayer === 'black' ? 'white' : 'black';
        const toRemove = new Set();

        for (let row = 0; row <= this.boardSize; row++) {
            for (let col = 0; col <= this.boardSize; col++) {
                const key = `${row},${col}`;
                if (this.board[row][col] === opponent && !toRemove.has(key)) {
                    if (!this.hasLiberty(row, col)) {
                        this.markGroupForRemoval(row, col, opponent, toRemove);
                    }
                }
            }
        }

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

            if (r < 0 || r > this.boardSize || c < 0 || c > this.boardSize) {
                return false;
            }

            visited.add(key);

            const cell = this.board[r][c];

            if (cell === null) {
                return true;
            }

            if (cell !== color) {
                return false;
            }

            for (const [dr, dc] of directions) {
                if (search(r + dr, c + dc)) {
                    return true;
                }
            }

            return false;
        };

        return search(row, col);
    }

    pass() {
        if (this.gameOver) {
            return false;
        }

        this.consecutivePasses++;
        this.moveHistory.push({ row: -1, col: -1, player: this.currentPlayer, pass: true });

        if (this.consecutivePasses >= 2) {
            this.endGame();
            return true;
        }

        this.currentPlayer = this.currentPlayer === 'black' ? 'white' : 'black';
        return true;
    }

    endGame() {
        this.gameOver = true;
    }

    calculateScore() {
        const blackStones = this.board.flat().filter(s => s === 'black').length;
        const whiteStones = this.board.flat().filter(s => s === 'white').length;

        const { blackTerritory, whiteTerritory } = this.calculateTerritory();

        const blackScore = blackStones + blackTerritory;
        const whiteScore = whiteStones + whiteTerritory + 6.5;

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

                if (this.board[row][col] === null && !visited.has(key)) {
                    const { territory, owner } = this.findTerritory(row, col, visited);

                    if (owner === 'black') {
                        blackTerritory += territory;
                    } else if (owner === 'white') {
                        whiteTerritory += territory;
                    }
                }
            }
        }

        return { blackTerritory, whiteTerritory };
    }

    findTerritory(startRow, startCol, visited) {
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        const group = [];
        const neighbors = new Set();

        const dfs = (row, col) => {
            const key = `${row},${col}`;

            if (visited.has(key)) return;
            if (row < 0 || row > this.boardSize || col < 0 || col > this.boardSize) return;

            const cell = this.board[row][col];

            if (cell === null) {
                visited.add(key);
                group.push({ row, col });

                for (const [dr, dc] of directions) {
                    dfs(row + dr, col + dc);
                }
            } else {
                neighbors.add(cell);
            }
        };

        dfs(startRow, startCol);

        let owner = 'neutral';
        if (neighbors.size === 1) {
            owner = neighbors.has('black') ? 'black' : 'white';
        }

        return {
            territory: group.length,
            owner: owner
        };
    }

    reset() {
        this.board = Array(this.boardSize + 1).fill(null).map(() => Array(this.boardSize + 1).fill(null));
        this.currentPlayer = 'black';
        this.moveHistory = [];
        this.lastMovePos = null;
        this.consecutivePasses = 0;
        this.gameOver = false;
    }

    undo() {
        if (this.moveHistory.length === 0) {
            return false;
        }

        const lastMove = this.moveHistory.pop();
        if (lastMove.row !== -1) {
            this.board[lastMove.row][lastMove.col] = null;
        }

        if (this.moveHistory.length > 0) {
            const prevMove = this.moveHistory[this.moveHistory.length - 1];
            if (prevMove.row !== -1) {
                this.lastMovePos = { row: prevMove.row, col: prevMove.col };
            }
        } else {
            this.lastMovePos = null;
        }

        this.currentPlayer = lastMove.player;
        this.gameOver = false;

        return true;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GoGame;
}
