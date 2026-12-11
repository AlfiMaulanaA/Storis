"use client";

import React from "react";

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let current: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      current.push(cell);
      cell = "";
    } else if (ch === "\n") {
      current.push(cell);
      if (current.some((c) => c.length > 0)) rows.push(current);
      current = [];
      cell = "";
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length > 0 || current.length > 0) {
    current.push(cell);
    rows.push(current);
  }
  return rows.slice(0, 300);
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length >= 2) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-[#F0F4F9] dark:bg-[#1E293B] text-[#0B57D0] dark:text-[#93C5FD] font-mono text-[0.85em]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length >= 4) {
      return (
        <strong key={i} className="font-semibold text-[#1F1F1F] dark:text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length >= 2) {
      return (
        <em key={i} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    const linkMatch = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
    if (linkMatch) {
      return (
        <a
          key={i}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#0B57D0] dark:text-[#60A5FA] underline"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function MarkdownPreview({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let inCode = false;
  let codeLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      if (inCode) {
        blocks.push(
          <pre
            key={`code-${i}`}
            className="my-3 p-3.5 rounded-xl bg-[#0F172A] text-[#E2E8F0] text-xs font-mono overflow-x-auto"
          >
            <code>{codeLines.join("\n")}</code>
          </pre>
        );
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={i} className="mt-4 mb-1.5 text-sm font-semibold text-[#1F1F1F] dark:text-[#F1F5F9]">
          {renderInlineMarkdown(line.slice(4))}
        </h3>
      );
    } else if (line.startsWith("## ")) {
      blocks.push(
        <h2 key={i} className="mt-5 mb-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F1F5F9] border-b border-[#E5E9F0] dark:border-[#1E293B] pb-1">
          {renderInlineMarkdown(line.slice(3))}
        </h2>
      );
    } else if (line.startsWith("# ")) {
      blocks.push(
        <h1 key={i} className="mt-2 mb-3 text-xl font-bold text-[#1F1F1F] dark:text-[#F1F5F9]">
          {renderInlineMarkdown(line.slice(2))}
        </h1>
      );
    } else if (/^[-*_]{3,}$/.test(line.trim())) {
      blocks.push(<hr key={i} className="my-4 border-[#E5E9F0] dark:border-[#334155]" />);
    } else if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={i}
          className="my-2 pl-3 border-l-2 border-[#0B57D0] dark:border-[#60A5FA] text-sm text-[#444746] dark:text-[#CBD5E1]"
        >
          {renderInlineMarkdown(line.slice(2))}
        </blockquote>
      );
    } else if (/^\s*[-*]\s+/.test(line)) {
      const content = line.replace(/^\s*[-*]\s+/, "");
      blocks.push(
        <div key={i} className="flex items-start gap-2 my-1 text-sm text-[#1F1F1F] dark:text-[#E2E8F0] pl-2">
          <span className="text-[#0B57D0] dark:text-[#60A5FA] mt-0.5">•</span>
          <span>{renderInlineMarkdown(content)}</span>
        </div>
      );
    } else if (!line.trim()) {
      blocks.push(<div key={i} className="h-2" />);
    } else {
      blocks.push(
        <p key={i} className="my-1 text-sm leading-relaxed text-[#1F1F1F] dark:text-[#E2E8F0]">
          {renderInlineMarkdown(line)}
        </p>
      );
    }
  }

  return (
    <div className="w-full max-h-[70vh] overflow-auto p-6 bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-xl">
      {blocks}
    </div>
  );
}

export function RichTextPreview({
  fileName,
  text,
}: {
  fileName: string;
  text: string;
}) {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".md") || lower.endsWith(".markdown")) {
    return <MarkdownPreview text={text} />;
  }

  if (lower.endsWith(".csv")) {
    const rows = parseCsvRows(text);
    const header = rows[0] || [];
    const body = rows.slice(1);
    return (
      <div className="w-full max-h-[70vh] overflow-auto bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-[#F0F4F9] dark:bg-[#1E293B] text-[#1F1F1F] dark:text-[#F1F5F9] border-b border-[#E5E9F0] dark:border-[#334155]">
            <tr>
              {header.map((col, idx) => (
                <th key={idx} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E9F0] dark:divide-[#1E293B]">
            {body.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-[#F7F9FC] dark:hover:bg-[#1E293B]/60">
                {header.map((_, cIdx) => (
                  <td key={cIdx} className="py-2 px-3 text-[#444746] dark:text-[#CBD5E1] whitespace-nowrap">
                    {row[cIdx] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const lines = text.split(/\r?\n/);
  return (
    <div className="w-full max-h-[70vh] overflow-auto p-4 bg-white dark:bg-[#111827] border border-[#E5E9F0] dark:border-[#1E293B] rounded-xl font-mono text-xs">
      {lines.map((line, idx) => (
        <div key={idx} className="flex gap-4 leading-5 hover:bg-[#F7F9FC] dark:hover:bg-[#1E293B]/40 px-1 rounded">
          <span className="w-8 shrink-0 text-right select-none text-[#747775] dark:text-[#64748B] tabular-nums">
            {idx + 1}
          </span>
          <span className="whitespace-pre-wrap break-all text-[#1F1F1F] dark:text-[#E2E8F0]">
            {line || " "}
          </span>
        </div>
      ))}
    </div>
  );
}
