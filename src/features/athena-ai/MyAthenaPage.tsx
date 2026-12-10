import { AthenaChat } from './AthenaChat'
import { AthenaAcademy } from './AthenaAcademy'
import '../../styles/ai.css'
import '../../styles/myAthena.css'

type MyAthenaTab = 'chat' | 'academy'

export function MyAthenaPage({ tab }: { tab: MyAthenaTab }) {
  return <div className={`${tab === 'chat' ? 'conversation-page is-chat' : 'settings-page'} my-athena-page ${tab === 'academy' ? 'is-academy' : ''}`}>
    {tab === 'chat' ? <section id="my-athena-chat-panel" aria-label="Athena Chat"><AthenaChat /></section> : <section id="my-athena-academy-panel" aria-label="Athena Academy"><AthenaAcademy /></section>}
  </div>
}
