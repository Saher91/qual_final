import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus, vs } from 'react-syntax-highlighter/dist/esm/styles/prism';
import remarkGfm from 'remark-gfm';

interface MarkdownRendererProps {
  content: string;
  language?: string;
  className?: string;
  fontSize?: 'normal' | 'large' | 'xl';
  isQuestion?: boolean;
  isCodeBlock?: boolean;
  allowCopy?: boolean;
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ 
  content, 
  language = 'python',
  className = '',
  fontSize = 'normal',
  isQuestion = false,
  isCodeBlock = false,
  allowCopy = false
}) => {
  // Determine font size classes based on the fontSize prop
  const fontSizeClass = React.useMemo(() => {
    switch (fontSize) {
      case 'large': return 'text-lg';
      case 'xl': return 'text-xl';
      default: return 'text-base';
    }
  }, [fontSize]);

  // Process the content to fix common markdown issues
  const processedContent = React.useMemo(() => {
    if (!content) return '';
    
    let processed = content;
    
    // Ensure line breaks are preserved
    processed = processed.replace(/\n/g, '  \n');
    
    // Replace escaped asterisks with actual asterisks for emphasis
    processed = processed.replace(/\\\*/g, '*');
    
    // Process special formatting in problem descriptions
    if (isQuestion || true) { // Always apply these improvements
      // Convert **text** format to markdown bold (if not already formatted)
      processed = processed.replace(/\*\*(.*?)\*\*/g, '**$1**');
      
      // Process specially formatted sections
      processed = processed.replace(/\*\*(Input Format|Output Format|Constraints|Example|Input|Output)\*\*:/g, '### $1:');
      processed = processed.replace(/\*\*(Debug|Buggy Code|Input Format|Output Format|Example)\*\*:/g, '### $1:');
      processed = processed.replace(/\*\*(Debug|Buggy Code|Input Format|Output Format|Example)\*\*([^:])/g, '### $1:$2');
      
      // Format - Input: and - Output: lines better
      processed = processed.replace(/- (Input|Output):/g, '**$1**:');
      
      // Improve output formatting (often uses ->)
      processed = processed.replace(/->/g, '→');
    }
    
    // Add proper language tag to code blocks without one
    processed = processed.replace(/```(?![\w]*\n)(.*?)```/gs, (match, codeContent) => {
      return `\`\`\`${language}\n${codeContent}\n\`\`\``;
    });
    
    // Fix bullet points that might be missing spaces
    processed = processed.replace(/^\*(?!\s)/gm, '* ');
    processed = processed.replace(/^-(?!\s)/gm, '- ');
    
    // Fix indentation in code blocks
    processed = processed.replace(/```([\w]*)\n(.*?)```/gs, (match, lang, code) => {
      // Detect common indentation
      const lines = code.split('\n');
      const indentMatch = lines.filter(line => line.trim()).map(line => {
        const match = line.match(/^(\s*)/);
        return match ? match[0].length : 0;
      });
      
      const minIndent = indentMatch.length ? Math.min(...indentMatch) : 0;
      
      // Remove common indentation
      const dedented = lines.map(line => 
        line.length >= minIndent ? line.substring(minIndent) : line
      ).join('\n');
      
      return `\`\`\`${lang || language}\n${dedented}\n\`\`\``;
    });
    
    return processed;
  }, [content, language, isQuestion]);

  return (
    <div className={`markdown-renderer ${className} ${isQuestion ? 'question-block' : ''} ${isCodeBlock ? 'code-block' : ''}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({node, inline, className, children, ...props}) {
            const match = /language-(\w+)/.exec(className || '');
            const lang = match ? match[1] : language;
            
            return !inline && match ? (
              <SyntaxHighlighter
                style={document.documentElement.classList.contains('dark') ? vscDarkPlus : vs}
                language={lang}
                PreTag="div"
                className="rounded-md my-4 whitespace-pre-wrap break-words"
                customStyle={{
                  margin: '1em 0',
                  padding: '1.25em',
                  fontSize: fontSize === 'normal' ? '1rem' : fontSize === 'large' ? '1.125rem' : '1.25rem',
                  backgroundColor: document.documentElement.classList.contains('dark') 
                    ? '#1E1E1E' 
                    : '#F8F8F8',
                  lineHeight: 1.6,
                  boxShadow: '0 1px 2px rgba(0, 0, 0, 0.1)',
                  border: document.documentElement.classList.contains('dark') 
                    ? '1px solid #333'
                    : '1px solid #e5e7eb',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
                showLineNumbers={true}
                wrapLines={true}
                {...props}
              >
                {String(children).replace(/\n$/, '')}
              </SyntaxHighlighter>
            ) : (
              <code className={`${className} bg-gray-100 dark:bg-gray-800 rounded px-1.5 py-0.5 ${fontSizeClass}`} {...props}>
                {children}
              </code>
            );
          },
          h1({node, ...props}) {
            return <h1 className={`text-2xl font-bold my-4 ${isQuestion ? 'text-blue-700 dark:text-blue-300' : ''}`} {...props} />
          },
          h2({node, ...props}) {
            return <h2 className={`text-xl font-bold my-3 ${isQuestion ? 'text-blue-600 dark:text-blue-400' : ''}`} {...props} />
          },
          h3({node, ...props}) {
            return <h3 className={`text-lg font-bold my-3 ${isQuestion ? 'text-purple-600 dark:text-purple-400 border-b pb-1.5 border-purple-200 dark:border-purple-800' : ''}`} {...props} />
          },
          p({node, ...props}) {
            return <p className={`my-2 leading-relaxed whitespace-pre-line`} {...props} />
          },
          ul({node, ...props}) {
            return <ul className="list-disc list-inside pl-2 my-2 space-y-1" {...props} />
          },
          ol({node, ...props}) {
            return <ol className="list-decimal list-inside pl-2 my-2 space-y-1" {...props} />
          },
          li({node, ...props}) {
            return <li className="my-1" {...props} />
          },
          strong({node, ...props}) {
            return <strong className={`font-bold ${isQuestion ? 'text-purple-700 dark:text-purple-400' : ''}`} {...props} />
          },
          em({node, ...props}) {
            return <em className="italic text-gray-700 dark:text-gray-300" {...props} />
          },
          blockquote({node, ...props}) {
            return <blockquote className="border-l-4 border-gray-300 dark:border-gray-600 pl-4 py-2 my-4 text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 rounded-r-md" {...props} />
          },
          pre({node, ...props}) {
            return <pre className="my-4 overflow-auto" {...props} />
          },
          table({node, ...props}) {
            return <div className="overflow-x-auto my-4"><table className="min-w-full divide-y divide-gray-300 dark:divide-gray-700" {...props} /></div>
          },
          thead({node, ...props}) {
            return <thead className="bg-gray-100 dark:bg-gray-800" {...props} />
          },
          th({node, ...props}) {
            return <th className="px-3 py-2 text-left text-sm font-semibold text-gray-900 dark:text-gray-100" {...props} />
          },
          td({node, ...props}) {
            return <td className="px-3 py-2 text-sm text-gray-700 dark:text-gray-300 border-t border-gray-200 dark:border-gray-800" {...props} />
          }
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer; 