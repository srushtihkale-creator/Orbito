'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/format';

const INTERNAL_TOOL_NAMES =
  '(?:createTask|getAllTasks|getTaskById|updateTask|deleteTask|completeTask|getPendingTasks)';

const UUID_PATTERN =
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

/**
 * Strips fenced code blocks, raw JSON tool payloads, internal tool call names,
 * and leaked UUIDs from assistant display text while keeping natural prose intact.
 */
export function sanitizeAssistantDisplayText(raw: string): string {
  if (!raw) return '';

  let text = raw.replace(/\r\n/g, '\n');

  // Remove complete fenced code blocks (```...```) and any trailing unclosed fence while streaming.
  text = text.replace(/```[\s\S]*?```/g, '');
  text = text.replace(/```[\s\S]*$/g, '');

  // Drop lines that look like raw JSON envelopes or standalone JSON objects/arrays.
  const filteredLines: string[] = [];
  let jsonBraceDepth = 0;
  for (const line of text.split('\n')) {
    const trimmed = line.trim();

    if (jsonBraceDepth > 0) {
      for (const ch of trimmed) {
        if (ch === '{' || ch === '[') jsonBraceDepth += 1;
        else if (ch === '}' || ch === ']') jsonBraceDepth = Math.max(0, jsonBraceDepth - 1);
      }
      continue;
    }

    if (
      /^\{\s*"(ok|error|data|tool|toolName|arguments|confirmationId|actionType)"\s*:/.test(trimmed) ||
      /^\{\s*$/.test(trimmed) ||
      /^\[\s*\{/.test(trimmed)
    ) {
      for (const ch of trimmed) {
        if (ch === '{' || ch === '[') jsonBraceDepth += 1;
        else if (ch === '}' || ch === ']') jsonBraceDepth = Math.max(0, jsonBraceDepth - 1);
      }
      continue;
    }

    // Remove inline tool-call expressions like `createTask(...)` or bare `getAllTasks`.
    let cleaned = line
      .replace(new RegExp('`?' + INTERNAL_TOOL_NAMES + '\\s*\\([^)]*\\)`?', 'gi'), '')
      .replace(new RegExp('`?' + INTERNAL_TOOL_NAMES + '`?', 'g'), '')
      .replace(new RegExp('\\(\\s*(?:id|ID|task id|Task ID)\\s*:\\s*`?' + UUID_PATTERN.source + '`?\\s*\\)', 'gi'), '')
      .replace(new RegExp('`?' + UUID_PATTERN.source + '`?', 'gi'), '');

    // Remove inline backtick wrapping so replies render as plain prose, not code styling.
    cleaned = cleaned.replace(/`([^`\n]+)`/g, '$1');

    // Replace unsafe non-http(s) markdown links like [label](javascript:...) with plain label.
    cleaned = cleaned.replace(/\[([^\]]+)\]\((?!https?:\/\/)[^)]*\)/gi, '$1');

    // Clean up orphaned empty parentheses, double spaces, or space before punctuation.
    cleaned = cleaned
      .replace(/\(\s*\)/g, '')
      .replace(/ {2,}/g, ' ')
      .replace(/ +([.,:;!?])/g, '$1')
      .trimEnd();

    // Skip lines that became only punctuation after stripping tool/JSON artifacts.
    if (trimmed.length > 0 && /^[\s.,:;\-–—]*$/.test(cleaned)) {
      continue;
    }

    filteredLines.push(cleaned);
  }

  return filteredLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // Matches **bold**, __bold__, *italic*, _italic_, or [label](https://...)
  const pattern =
    /(\*\*([^*]+)\*\*|__([^_]+)__|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(?<!\*)\*([^*\n]+)\*(?!\*)|(?<!\w)_([^_\n]+)_(?!\w))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${tokenIdx++}`;
    if (match[2] !== undefined || match[3] !== undefined) {
      nodes.push(
        <strong key={key} className="font-semibold text-foreground">
          {match[2] ?? match[3]}
        </strong>,
      );
    } else if (match[4] !== undefined && match[5] !== undefined) {
      nodes.push(
        <a
          key={key}
          href={match[5]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent underline hover:opacity-85"
        >
          {match[4]}
        </a>,
      );
    } else if (match[6] !== undefined || match[7] !== undefined) {
      nodes.push(
        <em key={key} className="italic">
          {match[6] ?? match[7]}
        </em>,
      );
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'ul'; items: Array<{ text: string; indent: number }> }
  | { type: 'ol'; items: string[] }
  | { type: 'paragraph'; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.split('\n');
  const blocks: Block[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    blocks.push({ type: 'paragraph', text: paragraphLines.join('\n') });
    paragraphLines = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: headingMatch[1]?.length ?? 3,
        text: headingMatch[2] ?? '',
      });
      continue;
    }

    const ulMatch = /^(\s*)[*-]\s+(.+)$/.exec(rawLine);
    if (ulMatch) {
      flushParagraph();
      const indent = (ulMatch[1]?.length ?? 0) >= 2 ? 1 : 0;
      const item = { text: ulMatch[2] ?? '', indent };
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'ul') {
        last.items.push(item);
      } else {
        blocks.push({ type: 'ul', items: [item] });
      }
      continue;
    }

    const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (olMatch) {
      flushParagraph();
      const itemText = olMatch[1] ?? '';
      const last = blocks[blocks.length - 1];
      if (last && last.type === 'ol') {
        last.items.push(itemText);
      } else {
        blocks.push({ type: 'ol', items: [itemText] });
      }
      continue;
    }

    paragraphLines.push(trimmed);
  }

  flushParagraph();
  return blocks;
}

/**
 * Safely renders assistant Markdown responses using React elements only
 * (zero `dangerouslySetInnerHTML`, zero code blocks, zero raw JSON, zero tool names).
 */
export function AssistantMessageContent({
  text,
  hasConfirmation = false,
  className,
}: {
  text: string;
  hasConfirmation?: boolean;
  className?: string;
}) {
  const sanitized = sanitizeAssistantDisplayText(text);
  if (!sanitized) {
    if (hasConfirmation) return null;
    return <p className={cn('text-sm leading-6 text-foreground', className)}>Done.</p>;
  }

  const blocks = parseBlocks(sanitized);

  return (
    <div className={cn('space-y-2 text-sm leading-6 text-foreground', className)}>
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <p
              key={`h-${idx}`}
              className={cn(
                'font-semibold text-foreground',
                block.level === 1 ? 'text-base' : 'text-sm',
              )}
            >
              {renderInlineMarkdown(block.text, `h-${idx}`)}
            </p>
          );
        }

        if (block.type === 'ul') {
          return (
            <ul key={`ul-${idx}`} className="list-disc space-y-1 pl-5">
              {block.items.map((item, itemIdx) => (
                <li
                  key={`uli-${idx}-${itemIdx}`}
                  className={cn(item.indent > 0 && 'ml-4 list-[circle]')}
                >
                  {renderInlineMarkdown(item.text, `uli-${idx}-${itemIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'ol') {
          return (
            <ol key={`ol-${idx}`} className="list-decimal space-y-1 pl-5">
              {block.items.map((item, itemIdx) => (
                <li key={`oli-${idx}-${itemIdx}`}>
                  {renderInlineMarkdown(item, `oli-${idx}-${itemIdx}`)}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`p-${idx}`} className="whitespace-pre-wrap">
            {renderInlineMarkdown(block.text, `p-${idx}`)}
          </p>
        );
      })}
    </div>
  );
}
