import { sanitizeCmsHtml } from "@/lib/sanitize-cms-html";
import type { ReactNode } from "react";

type BlogArticleContentProps = {
  content: string;
};

function looksLikeHtml(content: string): boolean {
  return /<[a-z][\s\S]*>/i.test(content);
}

export function BlogArticleContent({
  content,
}: BlogArticleContentProps): ReactNode {
  if (!content.trim()) return null;

  if (looksLikeHtml(content)) {
    return (
      <div
        className="blog-prose text-foreground/80 [&_h2]:text-foreground [&_a]:text-accent space-y-4 leading-relaxed [&_a]:underline [&_h2]:mt-10 [&_h2]:text-2xl [&_h2]:font-medium [&_h3]:mt-8 [&_h3]:text-xl [&_h3]:font-medium [&_li]:mt-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-6"
        dangerouslySetInnerHTML={{ __html: sanitizeCmsHtml(content) }}
      />
    );
  }

  return (
    <div className="text-foreground/80 space-y-4 leading-relaxed">
      {content.split(/\n\n+/).map((paragraph, index) => (
        <p key={index}>{paragraph}</p>
      ))}
    </div>
  );
}
