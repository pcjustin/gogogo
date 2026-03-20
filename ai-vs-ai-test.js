const GoGame = require('./game.js');

// 配置
const API_URL = 'http://localhost:3000/api/ai-move';
const GAMES_TO_PLAY = 10;

// 統計數據
let stats = {
    totalGames: 0,
    blackWins: 0,
    whiteWins: 0,
    draws: 0,
    errors: 0,
    totalMoves: 0,
    startTime: null,
    endTime: null
};

// 帶超時的 fetch
async function fetchWithTimeout(url, options, timeout = 10000) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        return response;
    } catch (error) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
            throw new Error(`Request timeout after ${timeout}ms`);
        }
        throw error;
    }
}

// 調用 AI API 獲取下一步著法
async function getAIMove(board, moveHistory, player, invalidMove = null) {
    try {
        const body = { board, moveHistory };
        if (invalidMove) body.invalidMove = invalidMove;

        const response = await fetchWithTimeout(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }, 15000);  // 15 秒超時

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(`API error ${response.status}: ${errorData.error || 'Unknown'}`);
        }

        const data = await response.json();

        // 驗證響應
        if (data.action === 'place') {
            if (typeof data.row !== 'number' || typeof data.col !== 'number') {
                throw new Error('Invalid move coordinates');
            }
            return data;
        } else if (data.action === 'pass') {
            return data;
        } else {
            throw new Error(`Unknown action: ${data.action}`);
        }
    } catch (error) {
        throw new Error(`AI move failed: ${error.message}`);
    }
}

// 運行一局遊戲
async function playOneGame(gameNumber) {
    const game = new GoGame(8);
    let moveCount = 0;
    let consecutiveApiPasses = 0;
    const moveSequence = [];  // 記錄所有著法

    try {
        while (!game.gameOver) {
            const currentPlayerBefore = game.currentPlayer;
            const consecutivePassesBefore = game.consecutivePasses;

            let aiMove = await getAIMove(game.board, game.moveHistory, game.currentPlayer);

            if (aiMove.action === 'place') {
                // 下棋
                let success = game.placeStone(aiMove.row, aiMove.col);

                if (!success) {
                    // 重試一次，告知 AI 無效位置
                    const invalidPos = { row: aiMove.row, col: aiMove.col };
                    aiMove = await getAIMove(game.board, game.moveHistory, currentPlayerBefore, invalidPos);

                    if (aiMove.action === 'place') {
                        success = game.placeStone(aiMove.row, aiMove.col);
                        if (!success) {
                            // 重試仍失敗 → 通過
                            game.pass();
                            moveCount++;
                            continue;
                        }
                    } else if (aiMove.action === 'pass') {
                        game.pass();
                        moveCount++;
                        continue;
                    }
                }

                // 驗證著法後玩家是否正確切換
                const expectedNextPlayer = currentPlayerBefore === 'black' ? 'white' : 'black';
                if (game.currentPlayer !== expectedNextPlayer) {
                    console.error(`  ❌ Game ${gameNumber}: Player not switched correctly after move`);
                    console.error(`     Before: ${currentPlayerBefore}, After: ${game.currentPlayer}, Expected: ${expectedNextPlayer}`);
                    stats.errors++;
                    return;
                }

                moveSequence.push({
                    moveNum: moveCount + 1,
                    action: 'place',
                    player: currentPlayerBefore,
                    row: aiMove.row,
                    col: aiMove.col,
                    nextPlayer: game.currentPlayer,
                    consecutivePassesAfter: game.consecutivePasses
                });

                consecutiveApiPasses = 0;
                moveCount++;
            } else if (aiMove.action === 'pass') {
                // 通過前的狀態
                const playerPassing = game.currentPlayer;

                // 通過
                game.pass();

                // 驗證 consecutivePasses 是否增加
                if (game.consecutivePasses !== consecutivePassesBefore + 1) {
                    console.error(`  ❌ Game ${gameNumber}: consecutivePasses not incremented correctly`);
                    console.error(`     Before: ${consecutivePassesBefore}, After: ${game.consecutivePasses}, Expected: ${consecutivePassesBefore + 1}`);
                    stats.errors++;
                    return;
                }

                // 驗證 pass 後玩家是否切換（除非遊戲結束）
                if (!game.gameOver) {
                    const expectedNextPlayer = playerPassing === 'black' ? 'white' : 'black';
                    if (game.currentPlayer !== expectedNextPlayer) {
                        console.error(`  ❌ Game ${gameNumber}: Player not switched correctly after pass`);
                        console.error(`     Passed: ${playerPassing}, After: ${game.currentPlayer}, Expected: ${expectedNextPlayer}`);
                        stats.errors++;
                        return;
                    }
                }

                moveSequence.push({
                    moveNum: moveCount + 1,
                    action: 'pass',
                    player: playerPassing,
                    consecutivePassesBefore,
                    consecutivePassesAfter: game.consecutivePasses,
                    nextPlayer: game.gameOver ? 'none' : game.currentPlayer
                });

                consecutiveApiPasses++;
                moveCount++;
            }

            // 防止無限循環（最多 500 步）
            if (moveCount > 500) {
                console.error(`  ❌ Game ${gameNumber}: Max moves exceeded (500)`);
                stats.errors++;
                return;
            }
        }

        // 遊戲結束，計算分數
        const score = game.calculateScore();
        const blackScore = score.blackScore;
        const whiteScore = score.whiteScore;

        // 決定勝負
        let result = '';
        if (blackScore > whiteScore) {
            stats.blackWins++;
            result = `黑勝 (黑:${blackScore.toFixed(1)} vs 白:${whiteScore.toFixed(1)})`;
        } else if (whiteScore > blackScore) {
            stats.whiteWins++;
            result = `白勝 (白:${whiteScore.toFixed(1)} vs 黑:${blackScore.toFixed(1)})`;
        } else {
            stats.draws++;
            result = `平手 (${blackScore.toFixed(1)})`;
        }

        console.log(`  ✅ Game ${gameNumber}: ${result} [${moveCount} moves]`);
        stats.totalMoves += moveCount;
        stats.totalGames++;
    } catch (error) {
        console.error(`  ❌ Game ${gameNumber}: ${error.message}`);
        if (moveSequence.length > 0) {
            console.error(`     Error occurred at move ${moveSequence.length}`);
            const lastMove = moveSequence[moveSequence.length - 1];
            console.error(`     Last move: ${lastMove.action === 'pass' ? 'PASS' : `(${lastMove.row}, ${lastMove.col})`} by ${lastMove.player}`);
            console.error(`     Next player should be: ${lastMove.nextPlayer}`);
        }
        stats.errors++;
    }
}

// 主程序
async function main() {
    console.log(`\n🤖 AI vs AI 自動化測試開始\n`);
    console.log(`📊 設定：${GAMES_TO_PLAY} 局遊戲`);
    console.log(`🔗 API: ${API_URL}\n`);

    stats.startTime = Date.now();

    // 檢查服務器（帶重試）
    console.log('🔍 檢查服務器連接...');
    let serverOk = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const response = await fetchWithTimeout(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    board: Array(9).fill(null).map(() => Array(9).fill(null)),
                    moveHistory: []
                })
            }, 5000);  // 5 秒超時

            if (response.ok) {
                console.log('✅ 服務器連接成功\n');
                serverOk = true;
                break;
            }
        } catch (error) {
            if (attempt < 3) {
                console.log(`⏳ 連接失敗，重試 (${attempt}/3)...`);
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
    }

    if (!serverOk) {
        console.error('\n❌ 無法連接到服務器！');
        console.error('   請確保已執行: npm start');
        console.error('   並且服務器在 http://localhost:3000 上運行');
        process.exit(1);
    }

    // 運行遊戲
    for (let i = 1; i <= GAMES_TO_PLAY; i++) {
        await playOneGame(i);
        // 稍微延遲以避免伺服器過載
        if (i < GAMES_TO_PLAY) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
    }

    stats.endTime = Date.now();

    // 顯示統計結果
    console.log(`\n📊 === 測試結果 ===\n`);
    console.log(`總遊戲數: ${stats.totalGames}`);
    console.log(`黑方勝: ${stats.blackWins} (${((stats.blackWins / stats.totalGames) * 100).toFixed(1)}%)`);
    console.log(`白方勝: ${stats.whiteWins} (${((stats.whiteWins / stats.totalGames) * 100).toFixed(1)}%)`);
    console.log(`平手: ${stats.draws}`);
    console.log(`錯誤: ${stats.errors}`);

    if (stats.totalGames > 0) {
        console.log(`\n📈 平均每局著法: ${(stats.totalMoves / stats.totalGames).toFixed(1)}`);
    }

    const elapsed = (stats.endTime - stats.startTime) / 1000;
    console.log(`⏱️ 總耗時: ${elapsed.toFixed(2)} 秒\n`);

    // 結論
    if (stats.errors === 0) {
        console.log(`✅ 所有測試通過！AI 對戰運行正常\n`);
    } else {
        console.log(`⚠️ 發現 ${stats.errors} 個錯誤，請檢查日誌\n`);
    }
}

main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
