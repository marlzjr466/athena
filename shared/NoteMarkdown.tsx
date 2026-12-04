import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export function NoteMarkdown({body, openLink}: {body:string; openLink?:(url:string)=>void}) {
  return <ReactMarkdown skipHtml remarkPlugins={[remarkGfm]} components={{
    img: ({alt}) => <span>{alt || 'Image'}</span>,
    a: ({href, children}) => {
      if (!href || !/^https?:\/\//i.test(href)) return <span>{children}</span>
      return <a href={href} onClick={openLink ? event => {event.preventDefault(); openLink(href)} : undefined}>{children}</a>
    },
  }}>{body}</ReactMarkdown>
}
