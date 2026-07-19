import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';

interface MarkdownRendererProps {
  children: string;
  className?: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ children, className = '' }) => {
  return (
    <div className={`prose prose-invert prose-sm max-w-none ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={{
          h1: ({ node, ...props }) => <h1 className="text-lg font-bold text-white mb-2" {...props} />,
          h2: ({ node, ...props }) => <h2 className="text-base font-bold text-white mb-2" {...props} />,
          h3: ({ node, ...props }) => <h3 className="text-sm font-bold text-slate-100 mb-1" {...props} />,
          p: ({ node, ...props }) => <p className="text-slate-200 text-sm leading-relaxed mb-2" {...props} />,
          ul: ({ node, ...props }) => <ul className="list-disc list-inside text-slate-200 text-sm mb-2 space-y-1" {...props} />,
          ol: ({ node, ...props }) => <ol className="list-decimal list-inside text-slate-200 text-sm mb-2 space-y-1" {...props} />,
          li: ({ node, ...props }) => <li className="text-slate-200" {...props} />,
          code: ({ node, inline, ...props }: any) =>
            inline ? (
              <code className="px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 text-xs font-mono" {...props} />
            ) : (
              <pre className="bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto mb-2">
                <code className="text-slate-300 text-xs font-mono" {...props} />
              </pre>
            ),
          a: ({ node, ...props }) => <a className="text-indigo-400 hover:text-indigo-300 underline" target="_blank" rel="noreferrer" {...props} />,
          blockquote: ({ node, ...props }) => <blockquote className="border-l-2 border-indigo-500 pl-3 italic text-slate-400 text-sm" {...props} />,
          table: ({ node, ...props }) => <table className="w-full text-xs border border-slate-800 rounded mb-2" {...props} />,
          th: ({ node, ...props }) => <th className="border border-slate-800 px-2 py-1 bg-slate-900 text-slate-200 font-semibold" {...props} />,
          td: ({ node, ...props }) => <td className="border border-slate-800 px-2 py-1 text-slate-300" {...props} />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
};
