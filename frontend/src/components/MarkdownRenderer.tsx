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
          h1: ({ node, ...props }) => <h1 className="text-lg font-bold text-white mb-3 mt-4 first:mt-0" {...props} />,
          h2: ({ node, ...props }) => <h2 className="text-base font-bold text-white mb-2 mt-4 first:mt-0" {...props} />,
          h3: ({ node, ...props }) => <h3 className="text-sm font-bold text-slate-100 mb-1.5 mt-3 first:mt-0" {...props} />,
          p: ({ node, ...props }) => <p className="text-slate-300 text-sm leading-relaxed mb-2.5 last:mb-0" {...props} />,
          ul: ({ node, ...props }) => <ul className="list-disc list-inside text-slate-300 text-sm mb-2.5 space-y-1 last:mb-0" {...props} />,
          ol: ({ node, ...props }) => <ol className="list-decimal list-inside text-slate-300 text-sm mb-2.5 space-y-1 last:mb-0" {...props} />,
          li: ({ node, ...props }) => <li className="text-slate-300 leading-relaxed" {...props} />,
          code: ({ node, inline, ...props }: any) =>
            inline ? (
              <code className="px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-300 text-xs font-mono border border-indigo-500/10" {...props} />
            ) : (
              <pre className="bg-slate-950/60 border border-slate-800/60 rounded-lg p-3 overflow-x-auto mb-2.5 last:mb-0">
                <code className="text-slate-300 text-xs font-mono leading-relaxed" {...props} />
              </pre>
            ),
          a: ({ node, ...props }) => <a className="text-indigo-400 hover:text-indigo-300 underline underline-offset-2 transition" target="_blank" rel="noreferrer" {...props} />,
          blockquote: ({ node, ...props }) => (
            <blockquote className="border-l-2 border-indigo-500/60 pl-3 italic text-slate-400 text-sm my-2.5" {...props} />
          ),
          table: ({ node, ...props }) => <table className="w-full text-xs border border-slate-800/60 rounded-lg overflow-hidden mb-2.5 last:mb-0" {...props} />,
          th: ({ node, ...props }) => <th className="border border-slate-800/60 px-2.5 py-1.5 bg-slate-900/60 text-slate-200 font-semibold text-left" {...props} />,
          td: ({ node, ...props }) => <td className="border border-slate-800/60 px-2.5 py-1.5 text-slate-300" {...props} />,
          hr: ({ node, ...props }) => <hr className="border-slate-800 my-3" {...props} />,
          strong: ({ node, ...props }) => <strong className="font-bold text-white" {...props} />,
          em: ({ node, ...props }) => <em className="text-slate-300 italic" {...props} />,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
};
