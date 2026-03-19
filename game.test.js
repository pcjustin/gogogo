const GoGame = require('./game.js');

describe('GoGame - 基礎棋盤操作', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('應該能放置棋子', () => {
        const result = game.placeStone(0, 0);
        expect(result).toBe(true);
        expect(game.board[0][0]).toBe('black');
    });

    test('不應該在同一位置放置棋子', () => {
        game.placeStone(0, 0);
        const result = game.placeStone(0, 0);
        expect(result).toBe(false);
    });

    test('放置棋子後應該切換玩家', () => {
        expect(game.currentPlayer).toBe('black');
        game.placeStone(0, 0);
        expect(game.currentPlayer).toBe('white');
    });

    test('著數應該被記錄', () => {
        game.placeStone(0, 0);
        expect(game.moveHistory.length).toBe(1);
        expect(game.moveHistory[0]).toEqual({ row: 0, col: 0, player: 'black' });
    });
});

describe('GoGame - 氣的計算', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('邊角單個棋子應該有氣', () => {
        game.board[0][0] = 'black';
        expect(game.hasLiberty(0, 0)).toBe(true);
    });

    test('被包圍的棋子應該沒有氣', () => {
        // 在 (1,1) 放一個黑子，被白子包圍
        game.board[1][1] = 'black';
        game.board[0][1] = 'white';
        game.board[2][1] = 'white';
        game.board[1][0] = 'white';
        game.board[1][2] = 'white';

        expect(game.hasLiberty(1, 1)).toBe(false);
    });

    test('相連的棋子群應該共享氣', () => {
        // 放置兩個相連的黑子，各有一個氣
        game.board[1][1] = 'black';
        game.board[1][2] = 'black';
        game.board[0][1] = 'white';
        game.board[2][1] = 'white';
        game.board[1][0] = 'white';
        game.board[2][2] = 'white';
        // (1,2) 上方有氣，(1,1) 左邊有空位

        expect(game.hasLiberty(1, 1)).toBe(true);
        expect(game.hasLiberty(1, 2)).toBe(true);
    });
});

describe('GoGame - 提子', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('應該正確吃掉無氣的棋子', () => {
        // 放置黑子在中心，被白子包圍
        game.board[2][2] = 'black';
        game.board[1][2] = 'white';
        game.board[3][2] = 'white';
        game.board[2][1] = 'white';

        // 白子放在 (2,3)，形成完整包圍
        game.currentPlayer = 'white';
        game.placeStone(2, 3);

        // 黑子應該被吃掉
        expect(game.board[2][2]).toBe(null);
    });

    test('應該同時吃掉相連的無氣棋子群', () => {
        // 放置兩個相連的白子，被黑子包圍
        game.board[2][2] = 'white';
        game.board[2][3] = 'white';
        game.board[1][2] = 'black';
        game.board[1][3] = 'black';
        game.board[3][2] = 'black';
        game.board[3][3] = 'black';
        game.board[2][1] = 'black';

        // 黑子放在 (2,4)，完成包圍
        game.currentPlayer = 'black';
        game.placeStone(2, 4);

        // 兩個白子都應該被吃掉
        expect(game.board[2][2]).toBe(null);
        expect(game.board[2][3]).toBe(null);
    });

    test('不應該吃掉有氣的棋子', () => {
        // 放置白子在 (3,2)，周圍有空位
        game.board[3][2] = 'white';
        game.board[2][2] = 'black';
        game.board[4][2] = 'black';
        // (3,1) 和 (3,3) 都是空的，白子有氣

        game.currentPlayer = 'black';
        const result = game.placeStone(3, 1);

        // 黑子放在 (3,1)，白子仍有氣在 (3,3)
        expect(result).toBe(true);
        expect(game.board[3][2]).toBe('white');
    });
});

describe('GoGame - 自殺規則', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('不應該允許自殺著', () => {
        // 放置黑子在四周
        game.board[0][1] = 'black';
        game.board[2][1] = 'black';
        game.board[1][0] = 'black';
        game.board[1][2] = 'black';

        game.currentPlayer = 'white';

        // 白子放在 (1,1) 會立即被吃掉
        const result = game.placeStone(1, 1);

        expect(result).toBe(false);
        expect(game.board[1][1]).toBe(null);
    });
});

describe('GoGame - 領地計算', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('應該計算黑方領地', () => {
        // 黑子包圍一個空位
        game.board[1][1] = 'black';
        game.board[1][2] = 'black';
        game.board[2][1] = 'black';
        game.board[0][1] = 'black';

        const { blackTerritory } = game.calculateTerritory();
        expect(blackTerritory).toBeGreaterThan(0);
    });

    test('應該識別中立領地', () => {
        // 空位被黑白棋子都包圍
        game.board[1][1] = 'black';
        game.board[1][2] = 'white';
        game.board[2][1] = 'black';
        game.board[0][1] = 'white';

        const { territory, owner } = game.findTerritory(0, 0, new Set());
        expect(owner).toBe('neutral');
    });
});

describe('GoGame - 計分', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('應該計算基礎分數', () => {
        // 放置 2 個黑子，1 個白子
        game.board[0][0] = 'black';
        game.board[0][1] = 'black';
        game.board[0][2] = 'white';

        game.gameOver = true;
        const score = game.calculateScore();

        // 黑方：2 分，白方：1 + 6.5 = 7.5 分
        expect(score.blackScore).toBe(2);
        expect(score.whiteScore).toBe(7.5);
    });

    test('應該包含貼目計算', () => {
        game.board[0][0] = 'black';
        game.gameOver = true;
        const score = game.calculateScore();

        // 白方應該加 6.5 分貼目
        expect(score.whiteTerritory.stones).toBe(0);
        expect(score.whiteScore).toBe(6.5);
    });
});

describe('GoGame - 遊戲通過和結束', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('通過應該被記錄', () => {
        game.pass();
        expect(game.moveHistory[0]).toEqual({ row: -1, col: -1, player: 'black', pass: true });
    });

    test('連續兩次通過應該結束遊戲', () => {
        expect(game.gameOver).toBe(false);

        game.pass(); // 黑方通過
        expect(game.gameOver).toBe(false);

        game.pass(); // 白方通過
        expect(game.gameOver).toBe(true);
    });

    test('下棋後連續通過計數應該重置', () => {
        game.pass();
        expect(game.consecutivePasses).toBe(1);

        game.placeStone(0, 0);
        expect(game.consecutivePasses).toBe(0);
    });

    test('遊戲結束後不應該允許下棋', () => {
        game.gameOver = true;
        const result = game.placeStone(0, 0);
        expect(result).toBe(false);
    });
});

describe('GoGame - 悔棋', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('應該能悔棋', () => {
        game.placeStone(0, 0);
        expect(game.board[0][0]).toBe('black');

        game.undo();
        expect(game.board[0][0]).toBe(null);
        expect(game.currentPlayer).toBe('black');
    });

    test('悔棋後應該恢復玩家', () => {
        game.placeStone(0, 0);
        expect(game.currentPlayer).toBe('white');

        game.undo();
        expect(game.currentPlayer).toBe('black');
    });

    test('沒有著數時不應該能悔棋', () => {
        const result = game.undo();
        expect(result).toBe(false);
    });
});

describe('GoGame - 遊戲重置', () => {
    let game;

    beforeEach(() => {
        game = new GoGame(8);
    });

    test('重置應該清空棋盤', () => {
        game.placeStone(0, 0);
        game.reset();

        for (let row = 0; row <= 8; row++) {
            for (let col = 0; col <= 8; col++) {
                expect(game.board[row][col]).toBe(null);
            }
        }
    });

    test('重置應該恢復初始狀態', () => {
        game.placeStone(0, 0);
        game.pass();
        game.gameOver = true;

        game.reset();

        expect(game.currentPlayer).toBe('black');
        expect(game.moveHistory.length).toBe(0);
        expect(game.consecutivePasses).toBe(0);
        expect(game.gameOver).toBe(false);
    });
});
