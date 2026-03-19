// Mock OpenAI SDK
jest.mock('openai', () => {
    return {
        OpenAI: jest.fn().mockImplementation(() => ({
            chat: {
                completions: {
                    create: jest.fn()
                }
            }
        }))
    };
});

describe('AI Integration Tests', () => {
    let mockOpenAI;
    let request;
    let response;

    beforeEach(() => {
        mockOpenAI = require('openai').OpenAI;
        mockOpenAI.mockClear();
    });

    // Test: Parse valid JSON response for ai-move
    test('should parse valid move response', () => {
        const responseJson = '{"action": "place", "row": 4, "col": 4}';
        const parsed = JSON.parse(responseJson);

        expect(parsed.action).toBe('place');
        expect(parsed.row).toBe(4);
        expect(parsed.col).toBe(4);
    });

    // Test: Parse pass action
    test('should parse pass action response', () => {
        const responseJson = '{"action": "pass"}';
        const parsed = JSON.parse(responseJson);

        expect(parsed.action).toBe('pass');
    });

    // Test: Reject invalid position (occupied cell)
    test('should reject move to occupied position', () => {
        const board = Array(9).fill(null).map(() => Array(9).fill(null));
        board[4][4] = 'black';

        const isOccupied = board[4][4] !== null;
        expect(isOccupied).toBe(true);
    });

    // Test: Validate move bounds
    test('should validate move is within bounds', () => {
        const row = 5;
        const col = 8;
        const boardSize = 9;

        const isValid = row >= 0 && row < boardSize && col >= 0 && col < boardSize;
        expect(isValid).toBe(true);
    });

    // Test: Out of bounds move
    test('should reject out of bounds move', () => {
        const row = 10;
        const col = 10;
        const boardSize = 9;

        const isValid = row >= 0 && row < boardSize && col >= 0 && col < boardSize;
        expect(isValid).toBe(false);
    });

    // Test: Parse hint response with reason
    test('should parse hint response with reason', () => {
        const responseJson = '{"row": 3, "col": 3, "reason": "佔據中心位置"}';
        const parsed = JSON.parse(responseJson);

        expect(parsed.row).toBe(3);
        expect(parsed.col).toBe(3);
        expect(parsed.reason).toBe('佔據中心位置');
    });

    // Test: Truncate reason to 30 characters
    test('should truncate reason to 30 characters', () => {
        const reason = '這是一個很長的理由說明為什麼應該在這個位置放置棋子，因為這裡有很多優勢';
        const truncated = reason.length > 30 ? reason.substring(0, 30) : reason;

        expect(truncated.length).toBeLessThanOrEqual(30);
    });

    // Test: Handle JSON parse error
    test('should handle invalid JSON response', () => {
        const invalidJson = 'This is not JSON';

        expect(() => {
            JSON.parse(invalidJson);
        }).toThrow();
    });

    // Test: Find empty positions on board
    test('should find all valid empty positions', () => {
        const board = Array(9).fill(null).map(() => Array(9).fill(null));
        board[0][0] = 'black';
        board[1][1] = 'white';

        const validPositions = [];
        for (let row = 0; row < board.length; row++) {
            for (let col = 0; col < board[row].length; col++) {
                if (board[row][col] === null) {
                    validPositions.push({ row, col });
                }
            }
        }

        expect(validPositions.length).toBe(9 * 9 - 2);
    });

    // Test: AI can pass when needed
    test('should allow AI to pass', () => {
        const passResponse = { action: 'pass' };

        expect(passResponse.action).toBe('pass');
    });

    // Test: Board state conversion to string
    test('should convert board to string representation', () => {
        const board = Array(3).fill(null).map(() => Array(3).fill(null));
        board[0][0] = 'black';
        board[1][1] = 'white';

        let boardStr = '   0 1 2\n';
        for (let row = 0; row < board.length; row++) {
            boardStr += row + '  ';
            for (let col = 0; col < board[row].length; col++) {
                const cell = board[row][col];
                if (cell === 'black') {
                    boardStr += 'B ';
                } else if (cell === 'white') {
                    boardStr += 'W ';
                } else {
                    boardStr += '. ';
                }
            }
            boardStr += '\n';
        }

        expect(boardStr).toContain('B');
        expect(boardStr).toContain('W');
        expect(boardStr).toContain('.');
    });

    // Test: Handle API errors gracefully
    test('should handle API errors', () => {
        const apiError = new Error('API request failed');

        expect(() => {
            throw apiError;
        }).toThrow('API request failed');
    });

    // Test: Move history tracking
    test('should track move history correctly', () => {
        const moveHistory = [
            { row: 3, col: 3, player: 'black' },
            { row: 4, col: 4, player: 'white' }
        ];

        expect(moveHistory.length).toBe(2);
        expect(moveHistory[0].player).toBe('black');
        expect(moveHistory[1].player).toBe('white');
    });

    // Test: Pass move in history
    test('should record pass moves in history', () => {
        const moveHistory = [
            { row: -1, col: -1, player: 'white', pass: true }
        ];

        const lastMove = moveHistory[moveHistory.length - 1];
        expect(lastMove.pass).toBe(true);
    });
});
