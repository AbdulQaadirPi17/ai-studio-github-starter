/**
 * Safe Markdown renderer that produces React elements directly
 * (no dangerouslySetInnerHTML), supporting headings, paragraphs,
 * lists, inline code, links, bold/italic text, and copyable code blocks.
 */
import type { ReactNode } from 'react';
import { CopyButton } from './CopyButton';

type Block =
  | { type: 'code'; language: string; content: string }
  | { type: 'heading'; level: number; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'paragraph'; text: string };

function isSafeUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const tokenPattern =
    /(`[^`]+`|\*\*[^*]+\*\*|__[^_]+__|\[[^\]]+\]\([^)]+\)|\*[^*\s][^*]*\*)/g;
  const parts = text.split(tokenPattern);

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!part) return null;

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="font-mono text-[0.875em] bg-slate-100 text-slate-900 rounded px-1.5 py-0.5"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (
      (part.startsWith('**') && part.endsWith('**') && part.length > 4) ||
      (part.startsWith('__') && part.endsWith('__') && part.length > 4)
    ) {
      return (
        <strong key={key} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeUrl(href)) {
        return (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-700 underline underline-offset-2 hover:text-blue-800"
          >
            {label}
          </a>
        );
      }
      return <span key={key}>{label}</span>;
    }

    return <span key={key}>{part}</span>;
  });
}

function parseBlocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    const fenceMatch = /^```(\w*)\s*$/.exec(line);
    if (fenceMatch) {
      const language = fenceMatch[1] || 'text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence if present
      blocks.push({ type: 'code', language, content: codeLines.join('\n') });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, '').trim());
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, '').trim());
        i++;
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    // Paragraph
    const paragraphLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paragraphLines.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'paragraph', text: paragraphLines.join('\n') });
  }

  return blocks;
}

interface MessageContentProps {
  text: string;
}

export function MessageContent({ text }: MessageContentProps) {
  const blocks = parseBlocks(text);

  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-800 break-words">
      {blocks.map((block, index) => {
        if (block.type === 'code') {
          return (
            <div
              key={`code-${index}`}
              className="rounded-xl border border-slate-200 bg-slate-950 text-slate-100 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-2 border-b border-slate-800">
                <span className="font-mono text-xs text-slate-400">{block.language}</span>
                <CopyButton
                  text={block.content}
                  label="Copy code"
                  copiedLabel="Copied"
                  className="text-slate-300 hover:text-white hover:bg-slate-800"
                />
              </div>
              <pre className="p-4 overflow-x-auto font-mono text-[13px] leading-6">
                <code>{block.content}</code>
              </pre>
            </div>
          );
        }

        if (block.type === 'heading') {
          if (block.level === 1) {
            return (
              <h3 key={`h-${index}`} className="text-lg font-semibold text-slate-900 pt-1">
                {renderInline(block.text, `h-${index}`)}
              </h3>
            );
          }
          if (block.level === 2) {
            return (
              <h4 key={`h-${index}`} className="text-base font-semibold text-slate-900 pt-1">
                {renderInline(block.text, `h-${index}`)}
              </h4>
            );
          }
          return (
            <h5 key={`h-${index}`} className="text-sm font-semibold text-slate-900 pt-1">
              {renderInline(block.text, `h-${index}`)}
            </h5>
          );
        }

        if (block.type === 'list') {
          const Tag = block.ordered ? 'ol' : 'ul';
          const listClass = block.ordered ? 'list-decimal' : 'list-disc';
          return (
            <Tag key={`l-${index}`} className={`${listClass} pl-5 space-y-1.5`}>
              {block.items.map((item, itemIdx) => (
                <li key={`li-${index}-${itemIdx}`}>
                  {renderInline(item, `li-${index}-${itemIdx}`)}
                </li>
              ))}
            </Tag>
          );
        }

        return (
          <p key={`p-${index}`} className="whitespace-pre-wrap">
            {renderInline(block.text, `p-${index}`)}
          </p>
        );
      })}
    </div>
  );
}
