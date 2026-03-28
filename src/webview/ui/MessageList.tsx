import React, { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../../shared/types';
import { ToolCallBlock } from './ToolCallBlock';

interface Props {
  messages: ChatMessage[];
  onSuggestion?: (text: string) => void;
  thinking?: string;
  thinkingSeconds?: number;
  isWorking?: boolean;
}

export function MessageList({ messages, onSuggestion, thinking, thinkingSeconds, isWorking }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom on new content
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking, isWorking]);

  if (messages.length === 0) {
    return (
      <div className="messages">
        <div className="empty-state">
          <div className="empty-state-logo">✳</div>
          <h2>Claude Code</h2>
          <p>
            Use planning mode to talk through big changes before a commit.
            Press <kbd>Shift</kbd><kbd>Tab</kbd> to cycle between modes.
          </p>
          {onSuggestion && (
            <div className="suggestion-chips">
              <button className="chip" onClick={() => onSuggestion('Explain what this codebase does')}>
                Explain what this codebase does
              </button>
              <button className="chip" onClick={() => onSuggestion('Find and fix bugs in the current file')}>
                Find and fix bugs in the current file
              </button>
              <button className="chip" onClick={() => onSuggestion('Generate a commit message for staged changes')}>
                Generate a commit message for staged changes
              </button>
              <button className="chip" onClick={() => onSuggestion('Refactor the selected function')}>
                Refactor the selected function
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="messages">
      {messages.map((msg) => (
        <MessageItem key={msg.id} message={msg} />
      ))}
      {/* Live thinking indicator while working */}
      {isWorking && thinking && (
        <div className="message message--assistant">
          <div className="message-header">
            <div className="avatar">✳</div>
            <span className="message-author">Claude</span>
          </div>
          <div className="message-content">
            <ThinkingBlock content={thinking} seconds={thinkingSeconds ?? 0} live />
          </div>
        </div>
      )}
      <div ref={bottomRef} />
    </div>
  );
}

// ─── Thinking Block ───────────────────────────────────────────────────────────

function ThinkingBlock({ content, seconds, live }: { content: string; seconds: number; live?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="thinking-block">
      <button className="thinking-header" onClick={() => setExpanded((e) => !e)}>
        {live ? (
          <>
            <span className="spinner-sm" />
            <span>Thinking… ({seconds}s)</span>
          </>
        ) : (
          <>Thought for {seconds}s</>
        )}
        <span className="thinking-chevron">{expanded ? '∧' : '∨'}</span>
      </button>
      {expanded && <div className="thinking-content">{content}</div>}
    </div>
  );
}

// ─── Message Item ─────────────────────────────────────────────────────────────

function MessageItem({ message }: { message: ChatMessage }) {
  if (message.role === 'user') {
    return (
      <div className="message message--user">
        <div className="message-bubble">{message.content}</div>
      </div>
    );
  }

  if (message.role === 'assistant') {
    return (
      <div className="message message--assistant">
        <div className="message-header">
          <div className="avatar">✳</div>
          <span className="message-author">Claude</span>
        </div>
        <div className="message-content">
          {/* Thinking block (collapsed by default when done) */}
          {message.thinking && !message.isStreaming && (
            <ThinkingBlockFinished content={message.thinking} />
          )}

          {/* Tool calls interleaved */}
          {message.toolCalls?.map((tc) => (
            <ToolCallBlock key={tc.id} toolCall={tc} />
          ))}

          {/* Text content */}
          {(message.content || message.isStreaming) && (
            <div className="md-content">
              {renderMarkdown(message.content)}
              {message.isStreaming && <span className="cursor" />}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (message.role === 'error') {
    return (
      <div className="message message--error">
        <div className="message-header">
          <div className="avatar" style={{ background: '#dc2626' }}>!</div>
          <span className="message-author">Error</span>
        </div>
        <div className="message-content">{message.content}</div>
      </div>
    );
  }

  return null;
}

function ThinkingBlockFinished({ content }: { content: string }) {
  const [expanded, setExpanded] = useState(false);
  // Estimate seconds from content length as a rough heuristic (not precise)
  const seconds = Math.max(1, Math.round(content.length / 200));
  return (
    <div className="thinking-block">
      <button className="thinking-header" onClick={() => setExpanded((e) => !e)}>
        Thought for {seconds}s
        <span className="thinking-chevron">{expanded ? '∧' : '∨'}</span>
      </button>
      {expanded && <div className="thinking-content">{content}</div>}
    </div>
  );
}

// ─── Minimal Markdown Renderer ────────────────────────────────────────────────

function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null;

  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let keyCounter = 0;
  const key = () => `mk${keyCounter++}`;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.startsWith('```')) {
      const lang = line.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      elements.push(
        <pre key={key()} className="md-pre">
          <code className={`language-${lang}`}>{codeLines.join('\n')}</code>
        </pre>
      );
      i++;
      continue;
    }

    // Headings
    if (/^#{1,3}\s/.test(line)) {
      const level = line.match(/^(#{1,3})/)?.[1].length ?? 1;
      const text = line.replace(/^#{1,3}\s+/, '');
      const Tag = `h${level}` as 'h1' | 'h2' | 'h3';
      elements.push(<Tag key={key()}>{renderInline(text)}</Tag>);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      elements.push(<hr key={key()} style={{ border: 'none', borderTop: '1px solid var(--vscode-panel-border, rgba(128,128,128,0.3))', margin: '8px 0' }} />);
      i++;
      continue;
    }

    // Unordered list
    if (/^[-*+]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*+]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={key()}>
          {items.map((item, idx) => <li key={idx}>{renderInline(item)}</li>)}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={key()}>
          {items.map((item, idx) => <li key={idx}>{renderInline(item)}</li>)}
        </ol>
      );
      continue;
    }

    // Blockquote
    if (line.startsWith('> ')) {
      const lines2: string[] = [];
      while (i < lines.length && lines[i].startsWith('> ')) {
        lines2.push(lines[i].slice(2));
        i++;
      }
      elements.push(<blockquote key={key()}>{lines2.join(' ')}</blockquote>);
      continue;
    }

    // Empty line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].startsWith('```') &&
      !/^#{1,3}\s/.test(lines[i]) &&
      !/^[-*+]\s/.test(lines[i]) &&
      !/^\d+\.\s/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length) {
      elements.push(<p key={key()}>{renderInline(paraLines.join(' '))}</p>);
    }
  }

  return <>{elements}</>;
}

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('`') && part.endsWith('`')) {
          return <code key={i}>{part.slice(1, -1)}</code>;
        }
        if (part.startsWith('**') && part.endsWith('**')) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('*') && part.endsWith('*')) {
          return <em key={i}>{part.slice(1, -1)}</em>;
        }
        return part;
      })}
    </>
  );
}
