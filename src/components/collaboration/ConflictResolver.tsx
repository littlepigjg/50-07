import React from 'react';
import type { ProgramBlock, BlockType } from '../../engine/types';
import type { ConflictInfo, PlayerModule } from '../../engine/collaborationTypes';
import { BLOCK_CONFIGS } from '../../engine/blocks';

interface ConflictResolverProps {
  conflict: ConflictInfo;
  onResolve?: (blocks: ProgramBlock[]) => void;
  onKeepLocal: () => void;
  onUseRemote: () => void;
  module: PlayerModule;
}

const BlockPreview: React.FC<{ blocks: ProgramBlock[]; title: string; color: string }> = ({
  blocks,
  title,
  color,
}) => {
  const renderBlock = (block: ProgramBlock, depth: number = 0) => {
    const config = BLOCK_CONFIGS[block.type as BlockType];
    return (
      <div key={block.id} style={{ marginLeft: depth * 16 }}>
        <div
          className={`${config.color} text-white rounded px-2 py-1 text-xs inline-flex items-center gap-1 my-0.5`}
        >
          <span>{config.icon}</span>
          <span>{config.label}</span>
          {block.repeatCount && <span className="text-xs">×{block.repeatCount}</span>}
        </div>
        {block.children && block.children.length > 0 && (
          <div>{block.children.map((child) => renderBlock(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 p-3 bg-gray-50 rounded-lg border-2" style={{ borderColor: color }}>
      <div className="text-sm font-bold mb-2" style={{ color }}>
        {title}
      </div>
      {blocks.length === 0 ? (
        <div className="text-gray-400 text-xs py-4 text-center">（空）</div>
      ) : (
        <div className="max-h-40 overflow-y-auto">{blocks.map((b) => renderBlock(b))}</div>
      )}
    </div>
  );
};

export const ConflictResolver: React.FC<ConflictResolverProps> = ({
  conflict,
  onKeepLocal,
  onUseRemote,
  module,
}) => {
  const moduleNames: Record<PlayerModule, string> = {
    main: '主程序',
    function1: '函数 1',
    function2: '函数 2',
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 animate-fadeIn">
      <div className="game-card p-6 max-w-2xl w-full animate-pop">
        <div className="text-center mb-6">
          <div className="text-5xl mb-3">⚠️</div>
          <h2 className="text-2xl font-bold text-gray-800 mb-2">编辑冲突</h2>
          <p className="text-gray-600">
            你们同时修改了 <span className="font-bold text-primary-600">{moduleNames[module]}</span>，
            请选择要保留的版本
          </p>
        </div>

        <div className="flex gap-4 mb-6">
          <BlockPreview blocks={conflict.localBlocks} title="你的版本" color="#3b82f6" />
          <div className="flex items-center text-2xl text-gray-400">VS</div>
          <BlockPreview blocks={conflict.remoteBlocks} title="对方版本" color="#10b981" />
        </div>

        <div className="flex gap-3 justify-center">
          <button
            onClick={onKeepLocal}
            className="px-6 py-3 bg-blue-500 text-white rounded-lg font-medium hover:bg-blue-600 transition-colors"
          >
            保留我的版本
          </button>
          <button
            onClick={onUseRemote}
            className="px-6 py-3 bg-green-500 text-white rounded-lg font-medium hover:bg-green-600 transition-colors"
          >
            使用对方版本
          </button>
        </div>

        <p className="text-center text-xs text-gray-400 mt-4">
          💡 提示：协作时建议分工明确，各自负责不同的函数模块
        </p>
      </div>
    </div>
  );
};

export default ConflictResolver;
