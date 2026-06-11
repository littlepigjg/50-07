import React, { useState } from 'react';
import type { CodeAnnotation } from '../../engine/collaborationTypes';

interface AnnotationPanelProps {
  annotations: CodeAnnotation[];
  onAddAnnotation?: (blockId: string, content: string) => void;
  onResolveAnnotation?: (annotationId: string) => void;
  blockId?: string;
  compact?: boolean;
}

export const AnnotationPanel: React.FC<AnnotationPanelProps> = ({
  annotations,
  onAddAnnotation,
  onResolveAnnotation,
  blockId,
  compact = false,
}) => {
  const [newComment, setNewComment] = useState('');
  const [isExpanded, setIsExpanded] = useState(!compact);

  const unresolvedCount = annotations.filter((a) => !a.resolved).length;

  const handleAdd = () => {
    if (!newComment.trim() || !blockId || !onAddAnnotation) return;
    onAddAnnotation(blockId, newComment.trim());
    setNewComment('');
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (compact) {
    return (
      <div className="relative">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="relative p-1 text-yellow-500 hover:text-yellow-600 transition-colors"
          title="查看注释"
        >
          <span className="text-lg">💬</span>
          {unresolvedCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
              {unresolvedCount}
            </span>
          )}
        </button>
        {isExpanded && (
          <div className="absolute right-0 top-full mt-1 w-64 bg-white rounded-lg shadow-xl border border-gray-200 z-50 p-3">
            <div className="text-xs font-bold text-gray-700 mb-2">注释 ({unresolvedCount})</div>
            {annotations.length === 0 ? (
              <div className="text-xs text-gray-400 py-2 text-center">暂无注释</div>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {annotations.map((ann) => (
                  <div
                    key={ann.id}
                    className={`p-2 rounded-lg text-xs ${
                      ann.resolved ? 'bg-gray-100 text-gray-500 line-through' : 'bg-yellow-50'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-medium text-gray-700">{ann.authorName}</span>
                      <span className="text-gray-400">{formatTime(ann.timestamp)}</span>
                    </div>
                    <p className="text-gray-600">{ann.content}</p>
                    {!ann.resolved && onResolveAnnotation && (
                      <button
                        onClick={() => onResolveAnnotation(ann.id)}
                        className="mt-1 text-xs text-green-600 hover:text-green-700"
                      >
                        ✓ 标记已解决
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {onAddAnnotation && blockId && (
              <div className="mt-3 pt-2 border-t border-gray-100">
                <textarea
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="添加注释..."
                  className="w-full p-2 text-xs border border-gray-200 rounded-lg resize-none focus:ring-1 focus:ring-primary-500 outline-none"
                  rows={2}
                />
                <button
                  onClick={handleAdd}
                  disabled={!newComment.trim()}
                  className="mt-2 w-full py-1 bg-primary-500 text-white text-xs rounded hover:bg-primary-600 disabled:opacity-50 transition-colors"
                >
                  添加
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h3 className="font-bold text-gray-800 mb-3 flex items-center gap-2">
        <span>📝</span> 代码注释
      </h3>
      {annotations.length === 0 ? (
        <div className="text-gray-400 text-sm text-center py-6">
          <div className="text-3xl mb-2">💭</div>
          <p>点击积木上的 💬 按钮添加注释</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-60 overflow-y-auto">
          {annotations.map((ann) => (
            <div
              key={ann.id}
              className={`p-3 rounded-lg ${
                ann.resolved ? 'bg-gray-100 text-gray-500' : 'bg-yellow-50 border-l-4 border-yellow-400'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: ann.authorId.startsWith('player1') ? '#3b82f6' : '#10b981' }}
                  ></span>
                  <span className="font-medium text-sm text-gray-700">{ann.authorName}</span>
                </div>
                <span className="text-xs text-gray-400">{formatTime(ann.timestamp)}</span>
              </div>
              <p className="text-sm text-gray-600">{ann.content}</p>
              {!ann.resolved && onResolveAnnotation && (
                <button
                  onClick={() => onResolveAnnotation(ann.id)}
                  className="mt-2 text-xs text-green-600 hover:text-green-700 font-medium"
                >
                  ✓ 标记为已解决
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AnnotationPanel;
