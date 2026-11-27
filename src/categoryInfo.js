// categoryInfo.js
// Teaching content for the category info card: a plain-language definition,
// a "why it matters" line, and a short realistic example for each context
// category. Written for newcomers who have just learned what a token is.
//
// en + zh for all prose. Code/JSON examples stay in English (that's what the
// model actually sees). zh uses current terms: 词元 (token), 智能体 (agent),
// 提示词 (prompt). React-free so tests can check completeness + terminology.

import { MSG_TOKENS } from './contextModel.js'

// One "Ask LLM" turn ≈ user + assistant + (half the time) a tool result.
export const AVG_TURN_TOKENS = Math.round((2.5 * (MSG_TOKENS.min + MSG_TOKENS.max)) / 2)

export function turnsRemaining(freeTokens) {
  return Math.max(0, Math.floor(freeTokens / AVG_TURN_TOKENS))
}

export const CATEGORY_INFO = {
  systemPrompt: {
    definition: {
      en: 'The standing instructions the app gives the model before you type anything: who it is, how to behave, what rules to follow. You never see it, but the model reads it first on every request.',
      zh: '在你输入任何内容之前，应用预先交给模型的固定指令：它是谁、该如何表现、要遵守哪些规则。你看不到它，但模型在每次请求时都会先读它。',
    },
    why: {
      en: 'It is sent again with every request, so you pay for these tokens on every single turn.',
      zh: '它会随每一次请求重新发送，所以每一轮对话你都要为这些词元付费。',
    },
    caption: {
      en: 'A shortened, generic coding-agent system prompt:',
      zh: '一个简化的通用编程智能体系统提示词：',
    },
    example: `You are a coding assistant running in the user's terminal.
- Be concise. Prefer editing existing files over creating new ones.
- Never commit or push unless the user asks.
- Before deleting anything, confirm with the user.
- When you reference code, include file_path:line_number.
- Use the provided tools to read and change files;
  do not guess file contents.
Today's date is 2026-11-27. Working directory: /home/dev/app`,
  },

  systemTools: {
    definition: {
      en: "The built-in tools the app lets the model use — read a file, edit a file, run a command, search. Each tool is described to the model as a JSON schema: its name, what it does, and what inputs it takes.",
      zh: '应用允许模型使用的内置工具——读取文件、编辑文件、运行命令、搜索等。每个工具都以 JSON Schema（结构定义）的形式描述给模型：名称、用途以及需要的输入参数。',
    },
    why: {
      en: 'The model can only call a tool it has been told about, so every tool description sits in the window on every request — even tools it never uses.',
      zh: '模型只能调用它被告知的工具，因此每个工具的描述在每次请求中都占用窗口——即使它们从未被调用。',
    },
    caption: {
      en: 'One built-in tool definition (the model sees one of these per tool):',
      zh: '一个内置工具定义（每个工具都有一份这样的描述）：',
    },
    example: `{
  "name": "Read",
  "description": "Read a file from the local filesystem.",
  "input_schema": {
    "type": "object",
    "properties": {
      "file_path": { "type": "string", "description": "Absolute path" },
      "offset":    { "type": "integer", "description": "Line to start at" },
      "limit":     { "type": "integer", "description": "Lines to read" }
    },
    "required": ["file_path"]
  }
}`,
  },

  mcpTools: {
    definition: {
      en: 'Extra tools added by MCP (Model Context Protocol) servers you connect — GitHub, a browser, a database. Each server can bring dozens of tools, each with its own JSON schema. In Claude Code they appear as mcp__<server>__<tool>.',
      zh: '通过你连接的 MCP（模型上下文协议）服务器额外添加的工具——如 GitHub、浏览器、数据库。每个服务器可能带来几十个工具，每个都有自己的 JSON Schema（结构定义）。在 Claude Code 中它们显示为 mcp__<服务器>__<工具>。',
    },
    why: {
      en: 'Connecting one server can quietly add thousands of tokens to every request (some setups load tool schemas only when needed). Only connect the servers you actually need.',
      zh: '连接一个服务器就可能悄悄地给每次请求增加数千个词元（有些配置只在需要时才加载工具结构定义）。只连接你真正需要的服务器。',
    },
    caption: {
      en: 'One tool from a GitHub MCP server (a server may have 30+ of these):',
      zh: 'GitHub MCP 服务器中的一个工具（一个服务器可能有 30 多个）：',
    },
    example: `{
  "name": "mcp__github__create_issue",
  "description": "Create a new issue in a GitHub repository.",
  "input_schema": {
    "type": "object",
    "properties": {
      "owner": { "type": "string" },
      "repo":  { "type": "string" },
      "title": { "type": "string" },
      "body":  { "type": "string" }
    },
    "required": ["owner", "repo", "title"]
  }
}`,
  },

  memory: {
    definition: {
      en: 'Notes you write for the model that load automatically at the start of every session, such as a CLAUDE.md file: project conventions, build commands, things to avoid.',
      zh: '你为模型写的笔记，每次会话开始时自动加载，例如 CLAUDE.md 文件：项目约定、构建命令、需要避免的事项。',
    },
    why: {
      en: 'Useful context the model would otherwise ask about — but every line costs tokens on every request, so keep it short and current.',
      zh: '有了这些信息，模型就不必反复问你——但每一行都会在每次请求中消耗词元，所以要保持简短、及时更新。',
    },
    caption: {
      en: 'A short CLAUDE.md:',
      zh: '一个简短的 CLAUDE.md：',
    },
    example: `# Project notes
- App code lives in /src; ignore /legacy.
- Build: npm run build   Test: npm test
- Use 2-space indentation and single quotes.
- Never edit files in /generated — they are rebuilt.
- UI strings must have both English and Chinese versions.`,
  },

  customAgents: {
    definition: {
      en: 'Specialized helper agents you define — a code reviewer, a researcher. The main model sees a short description of each so it knows when to hand work off.',
      zh: '你定义的专用辅助智能体——比如代码审查员、调研员。主模型会看到每个智能体的简短描述，以便知道何时把工作交给它。',
    },
    why: {
      en: 'Each description costs tokens on every request, whether or not that agent is ever called.',
      zh: '无论是否被调用，每个智能体的描述都会在每次请求中消耗词元。',
    },
    caption: {
      en: 'An agent definition (the frontmatter is what the main model sees):',
      zh: '一个智能体定义（主模型看到的是开头的元数据部分）：',
    },
    example: `---
name: code-reviewer
description: Reviews a diff for bugs and risky changes.
  Use after finishing a feature, before committing.
tools: Read, Grep, Bash
---
You are a careful senior reviewer. Report only real problems,
most severe first, each with file:line and a suggested fix.`,
  },

  skills: {
    definition: {
      en: 'Packaged instructions for a particular kind of task (debugging, writing a plan). Only each skill\'s name and one-line description sit in the window; the full instructions load only when the skill is used.',
      zh: '针对某类任务打包好的指令（如调试、编写计划）。窗口中只放每个技能的名称和一行描述；完整指令只在使用该技能时才加载。',
    },
    why: {
      en: 'This "load on demand" design keeps skills cheap: a few dozen tokens each until you actually need one.',
      zh: '这种“按需加载”的设计让技能很省：在真正需要之前，每个只占几十个词元。',
    },
    caption: {
      en: 'What stays in the window for one skill — just this:',
      zh: '一个技能常驻在窗口中的内容——只有这些：',
    },
    example: `- systematic-debugging: Use when encountering any bug,
  test failure, or unexpected behavior, before proposing fixes.`,
  },

  summary: {
    definition: {
      en: 'When the window fills up, auto-compact replaces the oldest turns with a short summary written by the model. The summary keeps the gist and frees space for new messages.',
      zh: '当窗口快满时，自动压缩会用模型写的简短摘要替换最早的几轮对话。摘要保留要点，并为新消息腾出空间。',
    },
    why: {
      en: 'Details that did not make it into the summary are gone for good. Losing detail like this is one cause of “context rot” — answer quality also drops as the window fills up.',
      zh: '没有写进摘要的细节就永久丢失了。这种信息丢失是“上下文腐烂”的成因之一——窗口逐渐填满时，回答质量也会下降。',
    },
    caption: {
      en: 'A compacted summary standing in for many earlier turns:',
      zh: '一段代替了前面多轮对话的压缩摘要：',
    },
    example: `Summary of earlier conversation:
The user is adding an RMB price switch to a React app.
We created src/currency.js (fetches the ECB USD→CNY rate,
caches it 24h, falls back to 6.66) and wired a $/¥ toggle
into the toolbar. Tests pass. Still to do: the info card
for each context category.`,
  },

  messages: {
    definition: {
      en: 'The conversation itself: what you type, what the model replies, and the results of tools it runs (file contents, command output). This is the only part that keeps growing as you work.',
      zh: '对话本身：你输入的内容、模型的回复，以及它运行工具得到的结果（文件内容、命令输出）。这是唯一会随着工作不断增长的部分。',
    },
    why: {
      en: 'The whole conversation is sent again with every request, so each new turn costs more than the last. Big tool results (a long file) fill the window fastest.',
      zh: '每次请求都会重新发送整段对话，所以每一轮都比上一轮更贵。大型工具结果（比如一个很长的文件）最快填满窗口。',
    },
    caption: {
      en: 'One turn — a user message, a reply with a tool call, and the tool result:',
      zh: '一轮对话——用户消息、带工具调用的回复以及工具结果：',
    },
    example: `user:      Why does the build fail?
assistant: Let me look at the error.
           [tool_use] Bash { "command": "npm run build" }
tool:      ✗ src/App.jsx:477 Unterminated string literal
assistant: Line 477 is missing a closing quote.
           I'll add it and rebuild.`,
  },

  freeSpace: {
    definition: {
      en: 'The part of the context window that is still empty — room for more conversation before anything has to be summarized or dropped.',
      zh: '上下文窗口中仍然空着的部分——在必须摘要或丢弃内容之前，还能容纳更多对话的空间。',
    },
    why: {
      en: 'More free space means the model can keep everything it has seen so far. When it runs out, auto-compact kicks in.',
      zh: '空闲空间越多，模型就越能保留目前看到的全部内容。空间用完时，自动压缩就会启动。',
    },
    caption: {
      en: 'Right now in this simulation:',
      zh: '当前模拟中：',
    },
    example: null,
  },

  autocompactBuffer: {
    definition: {
      en: 'Space held back on purpose and never filled with conversation, so that when the window gets full there is still room for the model to write a summary.',
      zh: '刻意预留、不会被对话填满的空间，这样当窗口快满时，模型仍有空间写出摘要。',
    },
    why: {
      en: 'Your usable window is smaller than the advertised size: this buffer is subtracted first.',
      zh: '你实际可用的窗口比标称大小更小：这部分缓冲区会先被扣除。',
    },
    caption: {
      en: 'Right now in this simulation:',
      zh: '当前模拟中：',
    },
    example: null,
  },
}
