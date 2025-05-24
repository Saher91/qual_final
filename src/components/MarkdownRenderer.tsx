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
}

const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ 
  content, 
  language = 'python',
  className = '',
  fontSize = 'normal',
  isQuestion = false,
  isCodeBlock = false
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
    
    // Replace escaped asterisks with actual asterisks for emphasis
    processed = processed.replace(/\\\*/g, '*');
    
    // Process special formatting in problem descriptions
    if (isQuestion) {
      // Convert **text** format to markdown bold
      processed = processed.replace(/\*\*(.*?)\*\*/g, '**$1**');
      
      // Process specially formatted sections like Input Format, Output Format
      processed = processed.replace(/\*\*(Input Format|Output Format|Constraints|Example)\*\*:/g, '### $1:');
      
      // Process sections like **Debug: Wrong Eval**
      processed = processed.replace(/\*\*(Debug|Buggy Code|Input Format|Output Format|Example)\*\*:/g, '### $1:');
      processed = processed.replace(/\*\*(Debug|Buggy Code|Input Format|Output Format|Example)\*\*([^:])/g, '### $1:$2');
    }
    
    // Add proper language tag to code blocks without one
    processed = processed.replace(/```(?![\w]*\n)(.*?)```/gs, (match, codeContent) => {
      return `\`\`\`${language}\n${codeContent}\n\`\`\``;
    });
    
    // Fix bullet points that might be missing spaces
    processed = processed.replace(/^\*(?!\s)/gm, '* ');
    processed = processed.replace(/^-(?!\s)/gm, '- ');
    
    // Format properly code examples in problems that use - Input and - Output
    processed = processed.replace(/- (Input|Output):/g, '**$1**:');
    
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
                className="rounded-md"
                customStyle={{
                  margin: '1em 0',
                  padding: '1em',
                  fontSize: fontSize === 'normal' ? '1rem' : fontSize === 'large' ? '1.125rem' : '1.25rem',
                  backgroundColor: document.documentElement.classList.contains('dark') 
                    ? '#1E1E1E' 
                    : '#F8F8F8'
                }}
                {...props}
              >
                {String(children).replace(/\n$/, '')}
              </SyntaxHighlighter>
            ) : (
              <code className={`${className} bg-gray-100 dark:bg-gray-800 rounded px-1 py-0.5 ${fontSizeClass}`} {...props}>
                {children}
              </code>
            );
          },
          table({node, ...props}) {
            return (
              <div className="overflow-x-auto">
                <table className={`min-w-full border-collapse border border-gray-300 dark:border-gray-700 ${fontSizeClass}`} {...props} />
              </div>
            )
          },
          thead({node, ...props}) {
            return <thead className="bg-gray-100 dark:bg-gray-800" {...props} />
          },
          tr({node, ...props}) {
            return <tr className="border-b border-gray-300 dark:border-gray-700" {...props} />
          },
          th({node, ...props}) {
            return <th className={`px-4 py-2 text-left font-medium ${fontSizeClass}`} {...props} />
          },
          td({node, ...props}) {
            return <td className={`px-4 py-2 ${fontSizeClass}`} {...props} />
          },
          p({node, ...props}) {
            return <p className={`mb-4 ${fontSizeClass}`} {...props} />
          },
          h1({node, ...props}) {
            return <h1 className={`text-2xl font-bold mb-4 ${isQuestion ? 'text-blue-700 dark:text-blue-300' : ''}`} {...props} />
          },
          h2({node, ...props}) {
            return <h2 className={`text-xl font-bold mb-3 ${isQuestion ? 'text-blue-600 dark:text-blue-400' : ''}`} {...props} />
          },
          h3({node, ...props}) {
            return <h3 className={`text-lg font-bold mb-2 ${isQuestion ? 'text-purple-600 dark:text-purple-400 border-b pb-1 border-purple-200 dark:border-purple-800' : ''}`} {...props} />
          },
          ul({node, ...props}) {
            return <ul className={`list-disc pl-6 mb-4 ${fontSizeClass}`} {...props} />
          },
          ol({node, ...props}) {
            return <ol className={`list-decimal pl-6 mb-4 ${fontSizeClass}`} {...props} />
          },
          li({node, ...props}) {
            return <li className={`mb-2 ${fontSizeClass}`} {...props} />
          },
          blockquote({node, ...props}) {
            return <blockquote className={`pl-4 border-l-4 border-gray-300 dark:border-gray-700 italic ${fontSizeClass}`} {...props} />
          },
          strong({node, ...props}) {
            return <strong className={`font-bold ${isQuestion ? 'text-purple-700 dark:text-purple-400' : ''}`} {...props} />
          }
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
};

export default MarkdownRenderer; 