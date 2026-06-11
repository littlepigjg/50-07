import React, { useState, useEffect, useRef, useMemo } from 'react';
import type { Level, Program, ProgramBlock } from '../../engine/types';
import type { ExecutionStep } from '../../engine/GameEngine';
import {
  createInitialExecutionState,
  generateExecutionPlan,
} from '../../engine/GameEngine';
import { BlockPalette } from '../blocks/BlockPalette';
import { ProgramArea } from '../blocks/ProgramArea';
import { GameGrid } from '../game/GameGrid';
import { CollaborationEngine } from '../../engine/collaborationEngine';
import { BLOCK_CONFIGS } from '../../engine/blocks';
import type { PlayerModule, ConflictInfo } from '../../engine/collaborationTypes';
import { ChatPanel } from './ChatPanel';
import { AnnotationPanel } from './AnnotationPanel';
import { ConflictResolver } from './ConflictResolver';
import { shareLevel, downloadLevel } from '../../engine/storage';

interface CollaborationScreenProps {
  level: Level;
  playerName: string;
  playerRole: 'player1' | 'player2';
  onBack: () => void;
}

const moduleNames: Record<PlayerModule, string> = {
  main: '主程序',
  function1: '函数 1',
  function2: '函数 2',
};

export const CollaborationScreen: React.FC<CollaborationScreenProps> = ({
  level,
  playerName,
  playerRole,
  onBack,
}) => {
  const engineRef = useRef<CollaborationEngine | null>(null);
  const [, forceUpdate] = useState({});
  const [executionSteps, setExecutionSteps] = useState<ExecutionStep[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [speed, setSpeed] = useState(500);
  const [conflict, setConflict] = useState<ConflictInfo | null>(null);
  const [activeTab, setActiveTab] = useState<'chat' | 'annotations'>('chat');
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const engine = new CollaborationEngine(level, playerRole, playerName);
    engineRef.current = engine;

    const unsubscribe = engine.subscribe(() => {
      forceUpdate({});
    });

    const unsubscribeConflicts = engine.subscribeToConflicts((c) => {
      setConflict(c);
    });

    engine.requestFullState();

    return () => {
      unsubscribe();
      unsubscribeConflicts();
      engine.destroy();
    };
  }, [level, playerRole, playerName]);

  const engine = engineRef.current;
  const state = engine?.getState();
  const player = engine?.getPlayer();
  const otherPlayers = engine?.getOtherPlayers() || [];

  const currentState =
    executionSteps[currentStepIndex]?.state || createInitialExecutionState(level);

  const program: Program = useMemo(() => {
    if (!state) return { main: [], functions: {} };
    return state.program;
  }, [state]);

  const myModule = player?.module || 'main';
  const myBlocks = engine?.getModuleBlocks(myModule) || [];

  const cellSize = useMemo(() => {
    const maxWidth = Math.min(window.innerWidth * 0.35, 400);
    const maxHeight = Math.min(window.innerHeight * 0.5, 400);
    const byWidth = Math.floor(maxWidth / level.width);
    const byHeight = Math.floor(maxHeight / level.height);
    return Math.max(32, Math.min(60, Math.min(byWidth, byHeight)));
  }, [level.width, level.height]);

  const handleMyBlocksChange = (blocks: ProgramBlock[]) => {
    if (!engine) return;
    engine.updateBlocks(myModule, blocks);
  };

  const runProgram = () => {
    if (program.main.length === 0) return;

    try {
      const steps = generateExecutionPlan(level, program);
      setExecutionSteps(steps);
      setCurrentStepIndex(0);
      setIsRunning(true);
      setShowResult(false);
    } catch (e) {
      alert('程序执行出错：' + (e as Error).message);
    }
  };

  useEffect(() => {
    if (!isRunning || executionSteps.length === 0) return;

    if (currentStepIndex >= executionSteps.length - 1) {
      setIsRunning(false);
      setShowResult(true);
      return;
    }

    animationRef.current = window.setTimeout(() => {
      setCurrentStepIndex((prev) => prev + 1);
    }, speed);

    return () => {
      if (animationRef.current) clearTimeout(animationRef.current);
    };
  }, [isRunning, currentStepIndex, executionSteps, speed]);

  const handleReset = () => {
    if (animationRef.current) clearTimeout(animationRef.current);
    setIsRunning(false);
    setExecutionSteps([]);
    setCurrentStepIndex(0);
    setShowResult(false);
  };

  const handleStepThrough = () => {
    if (executionSteps.length === 0) {
      try {
        const steps = generateExecutionPlan(level, program);
        setExecutionSteps(steps);
        setCurrentStepIndex(0);
      } catch (e) {
        alert('程序执行出错：' + (e as Error).message);
      }
      return;
    }

    if (currentStepIndex < executionSteps.length - 1) {
      setCurrentStepIndex((prev) => prev + 1);
      if (currentStepIndex === executionSteps.length - 2) {
        setShowResult(true);
      }
    }
  };

  const handleSendMessage = (content: string) => {
    engine?.sendChatMessage(content);
  };

  const handleAddAnnotation = (blockId: string, content: string) => {
    engine?.addAnnotation(blockId, content);
  };

  const handleResolveAnnotation = (annotationId: string) => {
    engine?.resolveAnnotation(annotationId);
  };

  const handleKeepLocal = () => {
    if (conflict && engine) {
      engine.resolveConflict(conflict.module, conflict.localBlocks);
      setConflict(null);
    }
  };

  const handleUseRemote = () => {
    if (conflict && engine) {
      engine.resolveConflict(conflict.module, conflict.remoteBlocks);
      setConflict(null);
    }
  };

  const handleShare = async () => {
    const success = await shareLevel(level);
    if (success) {
      alert('关卡JSON已复制到剪贴板！分享给朋友吧~');
    } else {
      downloadLevel(level);
    }
  };

  const finalState =
    executionSteps.length > 0 ? executionSteps[executionSteps.length - 1].state : null;

  if (!engine || !state || !player) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  const otherModules = (['main', 'function1', 'function2'] as PlayerModule[]).filter(
    (m) => m !== myModule
  );

  return (
    <div className="min-h-screen py-3 px-3 bg-gradient-to-br from-indigo-50 via-white to-emerald-50">
      <div className="max-w-[1600px] mx-auto">
        {/* 顶部栏 */}
        <div className="game-card p-3 mb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={onBack}
                className="btn-secondary !py-1.5 !px-3 flex items-center gap-1 text-sm"
              >
                ← 返回
              </button>
              <div>
                <h1 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <span>👥</span> {level.name} - 协作模式
                </h1>
                <p className="text-xs text-gray-500">{level.description}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium"
                style={{ backgroundColor: `${player.color}15`, color: player.color }}
              >
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                你：{player.name}（{moduleNames[player.module]}）
              </div>

              {otherPlayers.length > 0 ? (
                otherPlayers.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm"
                    style={{ backgroundColor: `${p.color}15`, color: p.color }}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        p.isOnline ? 'bg-green-500 animate-pulse' : 'bg-gray-400'
                      }`}
                    ></span>
                    {p.name}（{moduleNames[p.module]}）
                    {p.isOnline ? '' : ' - 离线'}
                  </div>
                ))
              ) : (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm bg-gray-100 text-gray-500">
                  <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse"></span>
                  等待搭档加入...
                </div>
              )}

              <div className="flex items-center gap-2 bg-yellow-50 px-3 py-1.5 rounded-lg">
                <span className="text-base">⭐</span>
                <span className="font-bold text-yellow-700 text-sm">
                  {level.stars.length - currentState.robot.stars.length} / {level.stars.length}
                </span>
              </div>

              <button
                onClick={() => setShowHint(!showHint)}
                className="btn-secondary !py-1.5 !px-3 text-sm"
              >
                💡 提示
              </button>

              <button onClick={handleShare} className="btn-secondary !py-1.5 !px-3 text-sm">
                📤 分享
              </button>
            </div>
          </div>

          {showHint && level.hint && (
            <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-yellow-800 text-sm animate-pop">
              💡 {level.hint}
            </div>
          )}
        </div>

        {/* 主内容区 */}
        <div className="grid grid-cols-12 gap-3">
          {/* 左侧：积木面板 */}
          <div className="col-span-2">
            <BlockPalette allowedBlocks={level.allowedBlocks} disabled={isRunning} />
          </div>

          {/* 中间：游戏地图 + 我的编辑区 */}
          <div className="col-span-6 space-y-3">
            {/* 游戏地图 */}
            <div className="game-card p-3">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-gray-800 flex items-center gap-2">
                  <span>🗺️</span> 游戏地图
                </h3>
                <div className="text-xs text-gray-500">
                  {isRunning && executionSteps.length > 0 && (
                    <span>
                      步骤 {currentStepIndex + 1} / {executionSteps.length}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-center">
                <GameGrid
                  level={level}
                  robotState={currentState.robot}
                  collectedStars={currentState.collectedStars}
                  cellSize={cellSize}
                  isAnimating={isRunning}
                />
              </div>

              <div className="mt-3 flex gap-2 justify-center flex-wrap">
                <button
                  onClick={runProgram}
                  disabled={isRunning || program.main.length === 0}
                  className="btn-success !py-2 !px-4 text-sm flex items-center gap-1"
                >
                  ▶️ 运行
                </button>
                <button
                  onClick={handleStepThrough}
                  disabled={isRunning || program.main.length === 0}
                  className="btn-primary !py-2 !px-4 text-sm flex items-center gap-1"
                >
                  ⏭️ 单步
                </button>
                <button onClick={handleReset} className="btn-danger !py-2 !px-4 text-sm flex items-center gap-1">
                  🔄 重置
                </button>
                <div className="flex items-center gap-1 bg-gray-100 rounded-lg px-1">
                  <span className="text-xs text-gray-500 px-1">速度</span>
                  {[200, 500, 1000].map((s) => (
                    <button
                      key={s}
                      onClick={() => setSpeed(s)}
                      className={`px-2 py-1 rounded text-xs font-medium transition-all
                        ${speed === s ? 'bg-primary-500 text-white' : 'hover:bg-gray-200 text-gray-600'}`}
                    >
                      {s === 200 ? '快' : s === 500 ? '中' : '慢'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 我的编辑区 */}
            <div
              className="game-card p-3 border-2"
              style={{ borderColor: player.color + '40' }}
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-base font-bold flex items-center gap-2" style={{ color: player.color }}>
                  <span>✏️</span> 我的模块：{moduleNames[player.module]}
                </h3>
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ backgroundColor: player.color + '20', color: player.color }}>
                  你负责编辑
                </span>
              </div>
              <ProgramArea
                blocks={myBlocks}
                onBlocksChange={handleMyBlocksChange}
                highlightedBlockId={currentState.highlightedBlockId}
                disabled={isRunning}
                title=""
                emptyText={`拖拽指令到这里编写${moduleNames[player.module]}...`}
                functionId={player.module !== 'main' ? player.module : undefined}
                allowFunctionDef={player.module === 'main'}
              />
            </div>
          </div>

          {/* 右侧：对方模块 + 聊天 */}
          <div className="col-span-4 space-y-3">
            {/* 对方的模块（只读） */}
            {otherModules.slice(0, 2).map((mod) => {
              const blocks = engine.getModuleBlocks(mod);
              const owner = state.players.find((p) => p.module === mod);

              return (
                <div
                  key={mod}
                  className="game-card p-3 border-2 border-gray-200 opacity-90"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-gray-700 flex items-center gap-2">
                      <span>👁️</span> {moduleNames[mod]}
                    </h3>
                    {owner ? (
                      <span
                        className="text-xs px-2 py-0.5 rounded-full flex items-center gap-1"
                        style={{ backgroundColor: owner.color + '20', color: owner.color }}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${owner.isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></span>
                        {owner.name}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400">暂无负责人</span>
                    )}
                  </div>
                  <div className="min-h-[100px] max-h-[150px] overflow-y-auto bg-gray-50 rounded-lg border border-dashed border-gray-200 p-2">
                    {blocks.length === 0 ? (
                      <div className="text-center text-gray-400 text-xs py-6">
                        暂无内容
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {blocks.map((block) => (
                          <MiniBlock key={block.id} block={block} depth={0} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* 聊天/注释面板 */}
            <div className="game-card p-0 overflow-hidden">
              <div className="flex border-b border-gray-200">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`flex-1 py-2 text-sm font-medium transition-colors ${
                    activeTab === 'chat'
                      ? 'text-primary-600 border-b-2 border-primary-500 bg-primary-50'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  💬 聊天
                </button>
                <button
                  onClick={() => setActiveTab('annotations')}
                  className={`flex-1 py-2 text-sm font-medium transition-colors ${
                    activeTab === 'annotations'
                      ? 'text-primary-600 border-b-2 border-primary-500 bg-primary-50'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  📝 注释
                </button>
              </div>
              <div className="h-64">
                {activeTab === 'chat' ? (
                  <ChatPanel
                    messages={state.chatMessages}
                    onSendMessage={handleSendMessage}
                    currentPlayer={player}
                    otherPlayers={otherPlayers}
                  />
                ) : (
                  <div className="p-3 h-full overflow-y-auto">
                    <AnnotationPanel
                      annotations={state.annotations}
                      onAddAnnotation={handleAddAnnotation}
                      onResolveAnnotation={handleResolveAnnotation}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 结果弹窗 */}
      {showResult && finalState && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-fadeIn p-4">
          <div className={`game-card p-8 max-w-md w-full text-center animate-pop`}>
            {finalState.status === 'success' ? (
              <>
                <div className="text-7xl mb-4 animate-bounce">🎉</div>
                <h2 className="text-3xl font-bold text-green-600 mb-2">太棒了！</h2>
                <p className="text-gray-600 mb-4">你们一起完成了关卡！</p>
                <div className="flex justify-center gap-1 mb-6">
                  {Array.from({ length: level.stars.length }).map((_, i) => (
                    <span
                      key={i}
                      className={`text-4xl ${i < level.stars.length - finalState.robot.stars.length ? 'text-yellow-400' : 'text-gray-300'} transition-all duration-500`}
                      style={{ animationDelay: `${i * 0.2}s` }}
                    >
                      {i < level.stars.length - finalState.robot.stars.length ? '⭐' : '☆'}
                    </span>
                  ))}
                </div>
                <div className="bg-gray-50 rounded-xl p-4 mb-6">
                  <div className="text-sm text-gray-500">执行步数</div>
                  <div className="text-2xl font-bold text-primary-600">{finalState.currentStep}</div>
                </div>
                <div className="flex gap-3 justify-center">
                  <button onClick={onBack} className="btn-secondary">
                    返回
                  </button>
                  <button
                    onClick={handleReset}
                    className="btn-primary"
                  >
                    再玩一次
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="text-7xl mb-4">😢</div>
                <h2 className="text-3xl font-bold text-red-500 mb-2">失败了</h2>
                <p className="text-gray-600 mb-4">{finalState.error || '再试一次吧！'}</p>
                <div className="bg-gray-50 rounded-xl p-4 mb-6">
                  <div className="text-sm text-gray-500">已收集星星</div>
                  <div className="text-2xl font-bold text-yellow-500">
                    {level.stars.length - finalState.robot.stars.length} / {level.stars.length}
                  </div>
                </div>
                <div className="flex gap-3 justify-center">
                  <button onClick={onBack} className="btn-secondary">
                    返回
                  </button>
                  <button onClick={handleReset} className="btn-primary">
                    重试
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 冲突解决弹窗 */}
      {conflict && (
        <ConflictResolver
          conflict={conflict}
          onResolve={() => {}}
          onKeepLocal={handleKeepLocal}
          onUseRemote={handleUseRemote}
          module={conflict.module}
        />
      )}
    </div>
  );
};

const MiniBlock: React.FC<{ block: ProgramBlock; depth: number }> = ({ block, depth }) => {
  const config = BLOCK_CONFIGS[block.type] || {
    label: block.type,
    color: 'bg-gray-400',
    icon: '📦',
  };

  return (
    <div style={{ marginLeft: depth * 12 }}>
      <div
        className={`${config.color} text-white rounded px-2 py-0.5 text-xs inline-flex items-center gap-1 my-0.5`}
      >
        <span>{config.icon}</span>
        <span>{config.label}</span>
        {block.repeatCount && <span className="text-xs">×{block.repeatCount}</span>}
      </div>
      {block.children && block.children.length > 0 && (
        <div>{block.children.map((child) => <MiniBlock key={child.id} block={child} depth={depth + 1} />)}</div>
      )}
    </div>
  );
};

export default CollaborationScreen;
