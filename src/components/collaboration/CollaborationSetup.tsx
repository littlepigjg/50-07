import React, { useState } from 'react';
import type { PlayerRole } from '../../engine/collaborationTypes';

interface CollaborationSetupProps {
  onStart: (role: PlayerRole, playerName: string) => void;
  onCancel: () => void;
}

export const CollaborationSetup: React.FC<CollaborationSetupProps> = ({ onStart, onCancel }) => {
  const [playerName, setPlayerName] = useState('');
  const [selectedRole, setSelectedRole] = useState<PlayerRole | null>(null);

  const roles = [
    {
      role: 'player1' as PlayerRole,
      name: '玩家 1',
      color: '#3b82f6',
      module: '主程序',
      description: '负责编写主程序逻辑',
      icon: '🎮',
    },
    {
      role: 'player2' as PlayerRole,
      name: '玩家 2',
      color: '#10b981',
      module: '函数 1',
      description: '负责编写函数模块',
      icon: '🔧',
    },
  ];

  const canStart = playerName.trim().length > 0 && selectedRole !== null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
      <div className="game-card p-8 max-w-lg w-full animate-pop">
        <div className="text-center mb-6">
          <div className="text-6xl mb-3">👥</div>
          <h2 className="text-2xl font-bold text-gray-800">协作解谜模式</h2>
          <p className="text-gray-500 mt-1">和朋友一起破解编程难题</p>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            你的名字
          </label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            placeholder="输入你的名字..."
            className="w-full px-4 py-3 border border-gray-300 rounded-xl text-base focus:ring-2 focus:ring-primary-500 outline-none transition-all"
            maxLength={12}
          />
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-3">
            选择角色
          </label>
          <div className="grid grid-cols-2 gap-4">
            {roles.map((r) => (
              <button
                key={r.role}
                onClick={() => setSelectedRole(r.role)}
                className={`p-4 rounded-xl border-2 transition-all text-left ${
                  selectedRole === r.role
                    ? 'border-primary-500 bg-primary-50 scale-105'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <div className="text-3xl mb-2">{r.icon}</div>
                <div
                  className="font-bold text-base mb-1"
                  style={{ color: selectedRole === r.role ? r.color : '#374151' }}
                >
                  {r.name}
                </div>
                <div className="text-xs text-gray-500 mb-2">负责：{r.module}</div>
                <div className="text-xs text-gray-400">{r.description}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6">
          <div className="flex items-start gap-3">
            <span className="text-xl">💡</span>
            <div>
              <div className="text-sm font-medium text-yellow-800 mb-1">如何开始协作？</div>
              <div className="text-xs text-yellow-700">
                1. 和朋友打开同一个关卡的协作模式<br />
                2. 各自选择不同的角色<br />
                3. 开始协作编程，实时同步修改
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 btn-secondary"
          >
            取消
          </button>
          <button
            onClick={() => canStart && onStart(selectedRole!, playerName.trim())}
            disabled={!canStart}
            className={`flex-1 btn-primary ${!canStart ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            开始协作
          </button>
        </div>
      </div>
    </div>
  );
};

export default CollaborationSetup;
