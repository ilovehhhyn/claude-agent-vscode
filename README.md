# Claude Agent for VS Code

A full-featured AI coding agent extension for Visual Studio Code, powered by the [Claude Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview).

Brings the same capabilities as the Claude Code CLI directly into your editor — read files, run commands, edit code, search the web, and more — all from a chat panel in your sidebar.

---

## Features

| Feature | Description |
|---|---|
| **Chat panel** | Persistent sidebar chat with Claude, full session history |
| **Streaming responses** | See Claude's output in real time as it's generated |
| **Tool call visibility** | See every tool Claude uses — files read, commands run, edits made |
| **Multi-turn sessions** | Full conversation context with session resumption |
| **Fix selection** | Right-click selected code → Claude fixes it in place |
| **Explain code** | Instant explanation of selected code |
| **Commit messages** | Auto-generate conventional commit messages from staged changes |
| **VS Code theme aware** | Adapts to light, dark, and high-contrast themes |

---

## Getting Started

### 1. Install

Install from the VS Code marketplace or build from source:

```bash
git clone https://github.com/your-org/claude-agent-vscode
cd claude-agent-vscode
npm install
npm run vscode:prepublish
```

### 2. Set your API key

Add your [Anthropic API key](https://console.anthropic.com/) via one of:

- **VS Code settings**: `Claude Agent: Api Key`
- **Environment variable**: `ANTHROPIC_API_KEY`
- **Workspace `.env` file**: `ANTHROPIC_API_KEY=sk-ant-...`

### 3. Open the chat panel

Click the **Claude Agent** icon in the Activity Bar, or press `Cmd+Shift+A` (Mac) / `Ctrl+Shift+A`.

---

## Commands

| Command | Shortcut | Description |
|---|---|---|
| Open Chat | `Cmd+Shift+A` | Open the chat panel |
| Fix Selection | `Cmd+Shift+F` | Fix selected code |
| Explain Code | `Cmd+Shift+E` | Explain selected code |
| Generate Commit | — | Generate a commit message |
| New Session | — | Start a fresh conversation |

All commands are also available in the **Command Palette** under `Claude Agent:`.

---

## Built-in Tools

The agent has access to these tools out of the box:

| Tool | What it does |
|---|---|
| `Read` | Read any file in the workspace |
| `Write` | Create new files |
| `Edit` | Make precise edits to existing files |
| `Bash` | Run shell commands and scripts |
| `Glob` | Find files by pattern |
| `Grep` | Search file contents with regex |
| `WebSearch` | Search the web for current information |
| `WebFetch` | Fetch and analyze web pages |
| `AskUserQuestion` | Ask clarifying questions |

---

## Configuration

Open VS Code Settings (`Cmd+,`) and search for `Claude Agent`:

| Setting | Default | Description |
|---|---|---|
| `claudeAgent.apiKey` | `""` | Anthropic API key (leave empty to use env var) |
| `claudeAgent.model` | `claude-opus-4-6` | Claude model to use |
| `claudeAgent.maxTurns` | `50` | Max agent turns per request |
| `claudeAgent.autoApproveEdits` | `false` | Auto-approve file edits |

---

## Development

```bash
# Install dependencies
npm install

# Compile extension (watch mode)
npm run watch

# Build webview (watch mode)
npm run dev-webview

# Open in VS Code
code .
# Press F5 to launch Extension Development Host
```

The extension has two build outputs:
- **Extension host** (`out/`): compiled by `tsc` from `src/`
- **Webview UI** (`webview-ui/dist/`): bundled by Vite from `src/webview/ui/`

---

## Architecture

```
Extension Host (Node.js)          Webview (Browser)
─────────────────────────         ─────────────────
extension.ts                      src/webview/webview.ts
  └─ ChatPanel.ts  ◄──postMessage──►  App.tsx
      └─ agentLoop.ts                   ├─ MessageList.tsx
          └─ query() [Agent SDK]         ├─ ToolCallBlock.tsx
                                         └─ InputBar.tsx
```

---

## License

MIT
