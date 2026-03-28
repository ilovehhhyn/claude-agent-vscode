import React, { useRef, useEffect, useCallback } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onCancel: () => void;
  isWorking: boolean;
  currentTool?: string;
  disabled?: boolean;
  currentFileName?: string;
  permissionMode: 'auto' | 'ask';
  onTogglePermissionMode: () => void;
}

export function InputBar({
  value,
  onChange,
  onSend,
  onCancel,
  isWorking,
  currentTool,
  currentFileName,
  permissionMode,
  onTogglePermissionMode,
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }, [value]);

  // Focus on mount
  useEffect(() => {
    if (!isWorking) textareaRef.current?.focus();
  }, [isWorking]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!isWorking && value.trim()) onSend();
      }
    },
    [isWorking, value, onSend]
  );

  const canSend = !isWorking && value.trim().length > 0;

  return (
    <div className="input-area">
      <div className="input-wrapper">
        <textarea
          ref={textareaRef}
          className="input-textarea"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={isWorking ? 'Claude is working…' : 'How can I help you?'}
          disabled={isWorking}
          rows={1}
          spellCheck={false}
        />

        <div className="input-toolbar">
          <div className="input-toolbar-left">
            <button className="tool-btn" title="Add attachment" disabled={isWorking}>＋</button>
            <button className="tool-btn" title="Slash commands" disabled={isWorking}>/</button>
            {isWorking && (
              <span className="working-inline">
                <span className="spinner-sm" />
                <span className="working-label">{currentTool ? `${currentTool}…` : 'Thinking…'}</span>
                <button className="cancel-btn" onClick={onCancel}>Stop</button>
              </span>
            )}
          </div>
          <div className="input-toolbar-right">
            {currentFileName && (
              <span className="file-badge" title={currentFileName}>
                <span className="file-badge-icon">&#128196;</span>
                {currentFileName}
              </span>
            )}
            <button
              className={`permission-toggle${permissionMode === 'auto' ? ' permission-toggle--auto' : ''}`}
              onClick={onTogglePermissionMode}
              title="Toggle permission mode"
            >
              {permissionMode === 'auto' ? 'Edit automatically' : 'Ask before edits'}
            </button>
            <button
              className="send-btn"
              onClick={onSend}
              disabled={!canSend}
              title="Send (Enter)"
            >
              ↑
            </button>
          </div>
        </div>
      </div>
      <div className="input-status-bar">⌘ Esc to focus or unfocus Claude</div>
    </div>
  );
}
