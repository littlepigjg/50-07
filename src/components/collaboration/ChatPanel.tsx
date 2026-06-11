import React, { useState, useRef, useEffect } from 'react';
import type { ChatMessage, Player } from '../../engine/collaborationTypes';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  currentPlayer: Player;
  otherPlayers: Player[];
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  onSendMessage,
  currentPlayer,
  otherPlayers,
}) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  const getPlayerColor = (senderName: string) => {
    if (senderName === currentPlayer.name) {
      return currentPlayer.color;
    }
    const other = otherPlayers.find((p) => p.name === senderName);
    return other?.color || '#6b7280';
  };

  return (
    <div className="flex flex-col h-full bg-gray-50 rounded-xl border border-gray-200">
      <div className="px-4 py-3 border-b border-gray-200 bg-white rounded-t-xl">
        <h3 className="font-bold text-gray-800 flex items-center gap-2">
          <span>💬</span> 协作聊天
        </h3>
        <div className="flex gap-2 mt-2">
          <div
            className="flex items-center gap-1 text-xs px-2 py-1 rounded-full"
            style={{ backgroundColor: `${currentPlayer.color}20`, color: currentPlayer.color }}
          >
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            {currentPlayer.name} (你)
          </div>
          {otherPlayers.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded-full"
              style={{ backgroundColor: `${p.color}20`, color: p.color }}
            >
              <span
                className={`w-2 h-2 rounded-full ${p.isOnline ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}
              ></span>
              {p.name}
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 text-sm py-8">
            <div className="text-3xl mb-2">👋</div>
            <p>开始和搭档聊天吧！</p>
          </div>
        )}
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.senderId === currentPlayer.id ? 'justify-end' : 'justify-start'}`}
          >
            {msg.type === 'system' ? (
              <div className="text-xs text-gray-400 text-center w-full py-1">
                {msg.content}
              </div>
            ) : (
              <div className={`max-w-[80%] ${msg.senderId === currentPlayer.id ? 'order-1' : ''}`}>
                <div className="text-xs text-gray-500 mb-1 flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: getPlayerColor(msg.senderName) }}
                  ></span>
                  <span>{msg.senderName}</span>
                  <span className="text-gray-400">{formatTime(msg.timestamp)}</span>
                </div>
                <div
                  className={`px-3 py-2 rounded-2xl text-sm ${
                    msg.senderId === currentPlayer.id
                      ? 'bg-primary-500 text-white rounded-br-sm'
                      : 'bg-white text-gray-800 border border-gray-200 rounded-bl-sm'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 border-t border-gray-200 bg-white rounded-b-xl">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="输入消息..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 outline-none"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            发送
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatPanel;
