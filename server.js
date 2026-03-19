const express = require('express');
const { OpenAI } = require('openai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(__dirname));

// Initialize OpenAI
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// Get model from environment, default to gpt-4o-mini if not set
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

// Helper: Convert board to string representation
function boardToString(board) {
    let str = '   ';
    for (let i = 0; i < board.length; i++) {
        str += i + ' ';
    }
    str += '\n';

    for (let row = 0; row < board.length; row++) {
        str += row + '  ';
        for (let col = 0; col < board[row].length; col++) {
            const cell = board[row][col];
            if (cell === 'black') {
                str += 'B ';
            } else if (cell === 'white') {
                str += 'W ';
            } else {
                str += '. ';
            }
        }
        str += '\n';
    }

    return str;
}

// Helper: Check if a position has liberty (simplified - assumes valid board state)
function hasLiberty(board, row, col) {
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const visited = new Set();
    const color = board[row][col];

    function search(r, c) {
        const key = `${r},${c}`;
        if (visited.has(key)) return false;

        if (r < 0 || r >= board.length || c < 0 || c >= board[row].length) {
            return false;
        }

        visited.add(key);

        const cell = board[r][c];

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
    }

    return search(row, col);
}

// Helper: Find all valid empty positions
function getValidPositions(board) {
    const valid = [];
    for (let row = 0; row < board.length; row++) {
        for (let col = 0; col < board[row].length; col++) {
            if (board[row][col] === null) {
                valid.push({ row, col });
            }
        }
    }
    return valid;
}

// Helper: Check if move is valid (position empty and would have liberty)
function isValidMove(board, row, col, player) {
    // Check bounds
    if (row < 0 || row >= board.length || col < 0 || col >= board[row].length) {
        return false;
    }

    // Check if empty
    if (board[row][col] !== null) {
        return false;
    }

    // Simulate placement
    const testBoard = board.map(r => [...r]);
    testBoard[row][col] = player;

    // Check liberty (simplified - doesn't account for capture)
    return hasLiberty(testBoard, row, col);
}

// POST /api/ai-move
app.post('/api/ai-move', async (req, res) => {
    try {
        const { board, moveHistory } = req.body;

        if (!board || !Array.isArray(board)) {
            return res.status(400).json({ error: 'Invalid board' });
        }

        const boardStr = boardToString(board);
        const moveHistoryStr = moveHistory
            .map((m, i) => {
                if (m.pass) {
                    return `${i + 1}. ${m.player} passes`;
                }
                return `${i + 1}. ${m.player} at (${m.row}, ${m.col})`;
            })
            .join('\n');

        const systemPrompt = `You are a professional Go game AI playing as White. Analyze the board strategically.

Go Strategy Guidelines:
1. Control territory: Occupy empty regions, especially corners and edges
2. Build groups: Connect your stones, avoid isolated pieces
3. Attack opponent: Reduce Black's territory and capture weak stones
4. Balance offense and defense: Don't leave your groups vulnerable
5. Center control: Middle positions are often valuable
6. Avoid self-atari: Don't put your stones in positions where they'd be captured
7. Look for captures: Identify Black stones with few liberties

Rules:
- Return ONLY a valid JSON object
- If you want to place a stone, return: {"action": "place", "row": N, "col": N}
- If you want to pass, return: {"action": "pass"}
- Row and col are 0-indexed, range 0-8 for a 9x9 board
- An empty cell is shown as ".", Black stones as "B", White stones as "W"

Decision Priority:
1. Capture Black stones that are in danger (atari)
2. Defend your own stones under attack
3. Expand territory in favorable areas
4. Block opponent's expansion
5. Make tactical or strategic moves

CRITICAL: Return ONLY the JSON object, no other text.`;

        const userPrompt = `Board state:\n${boardStr}\n\nMove history:\n${moveHistoryStr || 'No moves yet'}\n\nSuggest White's next move.`;

        let response = await openai.chat.completions.create({
            model: OPENAI_MODEL,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            response_format: { type: 'json_object' }
        });

        let content = response.choices[0].message.content.trim();

        // Parse JSON response
        let move;
        try {
            move = JSON.parse(content);
        } catch (e) {
            console.error('Failed to parse AI response:', content);
            move = { action: 'pass' };
        }

        // Validate move
        if (move.action === 'place') {
            const { row, col } = move;

            if (typeof row !== 'number' || typeof col !== 'number') {
                move = { action: 'pass' };
            } else if (!isValidMove(board, row, col, 'white')) {
                // Retry once
                response = await openai.chat.completions.create({
                    model: OPENAI_MODEL,
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: `${userPrompt}\n\nPrevious suggestion (${row}, ${col}) is invalid. Try again with a different position.` }
                    ],
                    response_format: { type: 'json_object' }
                });

                content = response.choices[0].message.content.trim();
                try {
                    move = JSON.parse(content);
                } catch (e) {
                    move = { action: 'pass' };
                }

                if (move.action === 'place' && !isValidMove(board, move.row, move.col, 'white')) {
                    // Pick random valid position
                    const validPositions = getValidPositions(board);
                    if (validPositions.length > 0) {
                        const randomPos = validPositions[Math.floor(Math.random() * validPositions.length)];
                        move = { action: 'place', row: randomPos.row, col: randomPos.col };
                    } else {
                        move = { action: 'pass' };
                    }
                }
            }
        }

        res.json(move);
    } catch (error) {
        console.error('AI move error:', error);
        res.status(500).json({ error: 'AI request failed', details: error.message });
    }
});

// POST /api/hint
app.post('/api/hint', async (req, res) => {
    try {
        const { board, currentPlayer, moveHistory } = req.body;

        if (!board || !Array.isArray(board) || !currentPlayer) {
            return res.status(400).json({ error: 'Invalid input' });
        }

        const boardStr = boardToString(board);
        const moveHistoryStr = moveHistory
            .map((m, i) => {
                if (m.pass) {
                    return `${i + 1}. ${m.player} passes`;
                }
                return `${i + 1}. ${m.player} at (${m.row}, ${m.col})`;
            })
            .join('\n');

        const systemPrompt = `You are a professional Go game advisor. Analyze board strategically and suggest the best move.

Go Strategic Principles:
- Control territory: corners → edges → center
- Build connected groups, avoid isolated stones
- Capture opponent's weak stones when possible
- Defend your own threatened groups first
- Look for forcing moves that create threats

Return a JSON object with:
- "row": row index (0-8)
- "col": column index (0-8)
- "reason": Brief reason in Traditional Chinese, max 30 characters (explain the strategy)

Examples of good reasons:
- "佔角" (occupy corner)
- "連接己方棋子" (connect own stones)
- "減少對方空地" (reduce opponent territory)
- "吃掉黑棋" (capture black stone)
- "防守威脅" (defend under threat)

CRITICAL: Return ONLY the JSON object, no other text.`;

        const userPrompt = `Board state:\n${boardStr}\n\nMove history:\n${moveHistoryStr || 'No moves yet'}\n\nCurrent player: ${currentPlayer}\n\nSuggest the best move and provide a brief reason in Traditional Chinese (max 30 chars).`;

        const response = await openai.chat.completions.create({
            model: OPENAI_MODEL,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            response_format: { type: 'json_object' }
        });

        let content = response.choices[0].message.content.trim();
        let hint;

        try {
            hint = JSON.parse(content);
        } catch (e) {
            console.error('Failed to parse hint response:', content);
            hint = { row: 0, col: 0, reason: '無法生成建議' };
        }

        // Validate hint
        if (typeof hint.row !== 'number' || typeof hint.col !== 'number') {
            hint = { row: 0, col: 0, reason: '無效建議' };
        }

        // Trim reason to 30 characters
        if (hint.reason && hint.reason.length > 30) {
            hint.reason = hint.reason.substring(0, 30);
        }

        res.json(hint);
    } catch (error) {
        console.error('Hint request error:', error);
        res.status(500).json({ error: 'Hint request failed', details: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Go game server running on http://localhost:${PORT}`);
});
