import React, { useState, useCallback, useReducer, useEffect, useRef } from 'react';
import { MessageList } from './MessageList';
import { InputBar } from './InputBar';
import type { ChatMessage, ExtToWebviewMessage, ToolCallInfo } from '../../shared/types';

// ─── VS Code API ─────────────────────────────────────────────────────────────

declare function acquireVsCodeApi(): {
  postMessage(message: unknown): void;
  getState(): unknown;
  setState(state: unknown): void;
};

const vscode = (() => {
  try { return acquireVsCodeApi(); } catch {
    return { postMessage: (m: unknown) => console.log('[vscode mock]', m), getState: () => ({}), setState: () => {} };
  }
})();

// ─── State ───────────────────────────────────────────────────────────────────

interface AppState {
  messages: ChatMessage[];
  isWorking: boolean;
  currentTool?: string;
  sessionId?: string;
  inputText: string;
  thinking: string;
  thinkingSeconds: number;
  currentFileName?: string;
  currentFilePath?: string;
  permissionMode: 'auto' | 'ask';
}

type Action =
  | { type: 'ADD_MESSAGE'; message: ChatMessage }
  | { type: 'UPDATE_MESSAGE'; id: string; content?: string; isStreaming?: boolean }
  | { type: 'ADD_TOOL_CALL'; messageId: string; toolCall: ToolCallInfo }
  | { type: 'UPDATE_TOOL_CALL'; messageId: string; toolCallId: string; output: string; status: 'done' | 'error' }
  | { type: 'SET_WORKING'; working: boolean; currentTool?: string }
  | { type: 'SET_SESSION'; sessionId: string }
  | { type: 'CLEAR_MESSAGES' }
  | { type: 'SET_INPUT'; text: string }
  | { type: 'THINKING_DELTA'; text: string }
  | { type: 'RESET_THINKING' }
  | { type: 'SET_CURRENT_FILE'; fileName: string; filePath: string }
  | { type: 'TOGGLE_PERMISSION_MODE' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'ADD_MESSAGE':
      return { ...state, messages: [...state.messages, action.message] };

    case 'UPDATE_MESSAGE':
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.id
            ? { ...m, content: action.content ?? m.content, isStreaming: action.isStreaming ?? m.isStreaming }
            : m
        ),
      };

    case 'ADD_TOOL_CALL':
      return {
        ...state,
        messages: state.messages.map((m) =>
          m.id === action.messageId
            ? { ...m, toolCalls: [...(m.toolCalls ?? []), action.toolCall] }
            : m
        ),
      };

    case 'UPDATE_TOOL_CALL':
      return {
        ...state,
        messages: state.messages.map((m) => {
          if (m.id !== action.messageId) return m;
          return {
            ...m,
            toolCalls: (m.toolCalls ?? []).map((tc) =>
              tc.id === action.toolCallId
                ? { ...tc, output: action.output, status: action.status }
                : tc
            ),
          };
        }),
      };

    case 'SET_WORKING':
      return { ...state, isWorking: action.working, currentTool: action.currentTool };

    case 'SET_SESSION':
      return { ...state, sessionId: action.sessionId };

    case 'CLEAR_MESSAGES':
      return { ...state, messages: [], sessionId: undefined, isWorking: false, thinking: '', thinkingSeconds: 0 };

    case 'SET_INPUT':
      return { ...state, inputText: action.text };

    case 'THINKING_DELTA':
      return { ...state, thinking: state.thinking + action.text };

    case 'RESET_THINKING':
      return { ...state, thinking: '', thinkingSeconds: 0 };

    case 'SET_CURRENT_FILE':
      return { ...state, currentFileName: action.fileName, currentFilePath: action.filePath };

    case 'TOGGLE_PERMISSION_MODE':
      return { ...state, permissionMode: state.permissionMode === 'auto' ? 'ask' : 'auto' };

    default:
      return state;
  }
}

// ─── App ─────────────────────────────────────────────────────────────────────

export function App() {
  const [state, dispatch] = useReducer(reducer, {
    messages: [],
    isWorking: false,
    inputText: '',
    thinking: '',
    thinkingSeconds: 0,
    permissionMode: 'auto',
  });

  // Timer for thinking seconds
  const thinkingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const thinkingStartRef = useRef<number>(0);
  const [thinkingSeconds, setThinkingSeconds] = useState(0);

  // Listen for messages from extension
  useEffect(() => {
    const handler = (event: MessageEvent) => {
      const msg = event.data as ExtToWebviewMessage;
      switch (msg.type) {
        case 'addMessage':
          dispatch({ type: 'ADD_MESSAGE', message: msg.message });
          break;
        case 'updateMessage':
          dispatch({ type: 'UPDATE_MESSAGE', id: msg.id, content: msg.content, isStreaming: msg.isStreaming });
          break;
        case 'addToolCall':
          dispatch({ type: 'ADD_TOOL_CALL', messageId: msg.messageId, toolCall: msg.toolCall });
          break;
        case 'updateToolCall':
          dispatch({ type: 'UPDATE_TOOL_CALL', messageId: msg.messageId, toolCallId: msg.toolCallId, output: msg.output, status: msg.status });
          break;
        case 'setWorking':
          dispatch({ type: 'SET_WORKING', working: msg.working, currentTool: msg.currentTool });
          if (msg.working) {
            thinkingStartRef.current = Date.now();
            setThinkingSeconds(0);
            if (thinkingTimerRef.current) clearInterval(thinkingTimerRef.current);
            thinkingTimerRef.current = setInterval(() => {
              setThinkingSeconds(Math.floor((Date.now() - thinkingStartRef.current) / 1000));
            }, 1000);
          } else {
            if (thinkingTimerRef.current) {
              clearInterval(thinkingTimerRef.current);
              thinkingTimerRef.current = null;
            }
          }
          break;
        case 'sessionInit':
          dispatch({ type: 'SET_SESSION', sessionId: msg.sessionId });
          break;
        case 'clearMessages':
          dispatch({ type: 'CLEAR_MESSAGES' });
          setThinkingSeconds(0);
          break;
        case 'thinkingDelta':
          dispatch({ type: 'THINKING_DELTA', text: msg.text });
          break;
        case 'currentFileContext':
          dispatch({ type: 'SET_CURRENT_FILE', fileName: msg.fileName, filePath: msg.filePath });
          break;
      }
    };

    window.addEventListener('message', handler);
    // Tell extension we're ready to receive messages
    vscode.postMessage({ type: 'ready' });
    return () => {
      window.removeEventListener('message', handler);
      if (thinkingTimerRef.current) clearInterval(thinkingTimerRef.current);
    };
  }, []);

  const handleSend = useCallback(() => {
    const text = state.inputText.trim();
    if (!text || state.isWorking) return;
    dispatch({ type: 'SET_INPUT', text: '' });
    dispatch({ type: 'RESET_THINKING' });
    setThinkingSeconds(0);
    vscode.postMessage({ type: 'sendMessage', text });
  }, [state.inputText, state.isWorking]);

  const handleCancel = useCallback(() => {
    vscode.postMessage({ type: 'cancelAgent' });
  }, []);

  const handleNewSession = useCallback(() => {
    vscode.postMessage({ type: 'newSession' });
    dispatch({ type: 'RESET_THINKING' });
    setThinkingSeconds(0);
  }, []);

  const handleSuggestion = useCallback((text: string) => {
    dispatch({ type: 'SET_INPUT', text });
  }, []);

  const handleTogglePermissionMode = useCallback(() => {
    dispatch({ type: 'TOGGLE_PERMISSION_MODE' });
  }, []);

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <div className="header-title">
          <span className="header-asterisk">❊</span>
          <span className="header-conversation-title">Claude Code</span>
        </div>
        <div className="header-actions">
          <button className="icon-btn" title="History">🕐</button>
          <button className="icon-btn" title="New session" onClick={handleNewSession}>＋</button>
        </div>
      </div>

      {/* Messages */}
      <MessageList
        messages={state.messages}
        onSuggestion={handleSuggestion}
        thinking={state.thinking}
        thinkingSeconds={thinkingSeconds}
        isWorking={state.isWorking}
      />

      {/* Input */}
      <InputBar
        value={state.inputText}
        onChange={(text) => dispatch({ type: 'SET_INPUT', text })}
        onSend={handleSend}
        onCancel={handleCancel}
        isWorking={state.isWorking}
        currentTool={state.currentTool}
        currentFileName={state.currentFileName}
        permissionMode={state.permissionMode}
        onTogglePermissionMode={handleTogglePermissionMode}
      />
    </div>
  );
}
