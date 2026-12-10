import { z } from 'zod'

export const choiceInteractionSchema = z.object({
  id: z.string().min(1).max(200),
  conversationId: z.string().min(1).max(180),
  messageId: z.string().min(1).max(180),
  type: z.literal('choice'),
  question: z.string().min(1).max(1200),
  mode: z.enum(['single', 'multiple']),
  options: z.array(z.string().min(1).max(1000)).min(2).max(8),
  freeTextOptions: z.array(z.string().max(1000)).max(8),
  allowOther: z.boolean(),
  status: z.enum(['pending', 'answered']).default('pending'),
  answerMessageId: z.string().max(180).optional(),
  answer: z.string().max(12_000).optional(),
}).strict()

export type ChoiceInteraction = z.infer<typeof choiceInteractionSchema>

export interface ParsedChoiceInteraction {
  interaction: ChoiceInteraction
  /** The non-choice portion of the response, suitable for rendering beside the form. */
  bodyContent: string
  followingContent: string
  optionsTerminated: boolean
}

const choiceLine = /^\s{0,3}(?:[-*+]\s+|\d+[.)]\s+|[A-Z][.)]\s+)(.+?)\s*$/
const instructionLine = /\b(?:choose|select|pick)\s+(?:one|an option|a response|all|multiple|any|more than one)\b|\bselect all that apply\b/i
const interrogativeLine = /(?:^|[.!?]\s+)((?:which|what|where|when|who|whom|whose|how|is|are|am|was|were|do|does|did|may|shall|can|could|should|would|will|have|has|had)\b(?:(?![.!?]\s).)*?\?)/i
const informationalQuestion = /^(?:what (?:changed|happened|did (?:i|we|you) (?:find|change|do))|which [^?]+ (?:changed|passed|failed)|how (?:does|did) (?:it|this|that) work)\b/i
const choiceQuestionLine = /^(?:which|what|where|when|who|whom|whose|how)\b/i

function optionText(value: string): string {
  return value.trim()
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1$2')
    .replace(/(^|[^_])_([^_]+)_(?!_)/g, '$1$2')
    .trim()
}

/** Look for an explicit question immediately before a list outside Markdown fences. */
export function parseChoiceInteraction(
  content: string,
  identity: { conversationId: string; messageId: string },
): ParsedChoiceInteraction | null {
  const lines = content.split(/\r?\n/)
  const inFence: boolean[] = []
  const lists: Array<{ start: number; end: number; options: string[] }> = []
  let fence: string | undefined
  let list: (typeof lists)[number] | undefined
  for (const [index, line] of lines.entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1]
    inFence[index] = !!fence || !!marker
    if (marker && !fence) fence = marker
    else if (marker && fence && marker[0] === fence[0] && marker.length >= fence.length) fence = undefined
    const match = inFence[index] ? null : choiceLine.exec(line)
    if (match) {
      if (!list) { list = { start: index, end: index, options: [] }; lists.push(list) }
      list.end = index
      list.options.push(optionText(match[1]))
    } else if (line.trim()) list = undefined
  }
  for (const { start, end, options } of lists.reverse()) {
    const parsed = parseChoiceList(lines, inFence, start, end, options, identity)
    if (parsed) return parsed
  }
  return null
}

function parseChoiceList(
  lines: string[], inFence: boolean[], firstOptionIndex: number, lastOptionIndex: number, options: string[],
  identity: { conversationId: string; messageId: string },
): ParsedChoiceInteraction | null {
  if (options.length < 2 || options.length > 8 || new Set(options).size !== options.length ||
    options.some(option => !option || option.length > 1000 || /^\[[ xX]\]/.test(option))) return null
  // An indented continuation or nested list is not a finished set of flat options.
  if (lines[lastOptionIndex + 1]?.trim()) return null
  const contextStart = Math.max(0, firstOptionIndex - 8)
  const prefix = lines.slice(contextStart, firstOptionIndex)
  const instructionOffset = prefix.findLastIndex((line, offset) => !inFence[contextStart + offset] && instructionLine.test(line.trim()))
  const instructionIndex = instructionOffset >= 0 ? contextStart + instructionOffset : -1
  const promptLines = prefix.map(optionText)
  const questionIndex = promptLines.findLastIndex((line, offset) => !inFence[contextStart + offset] && interrogativeLine.test(line))
  const questionLineIndex = questionIndex >= 0 ? contextStart + questionIndex : -1
  const questionMatch = promptLines[questionIndex]?.match(interrogativeLine)
  const questionText = questionMatch?.[1]
  const questionOffset = questionMatch && questionText ? questionMatch.index! + questionMatch[0].length - questionText.length : 0
  const explicitlyDirected = instructionIndex >= 0
  const yesNoOptions = options.length === 2 && /^(?:yes|yeah|yep)\b/i.test(options[0]) && /^(?:no|nope)\b/i.test(options[1])
  const hasClearQuestion = questionText !== undefined && (choiceQuestionLine.test(questionText) || /^(?:may|shall|should|can|could) (?:I|we)\b/i.test(questionText) || yesNoOptions || /\bor\b/i.test(questionText))
  if (!explicitlyDirected && (!hasClearQuestion || informationalQuestion.test(questionText))) return null
  // A later explanatory paragraph introduces its own list.
  const lastPromptLine = Math.max(instructionIndex, questionLineIndex)
  if (lines.slice(lastPromptLine + 1, firstOptionIndex).some(line => line.trim())) return null

  const question = questionText ?? (instructionIndex >= 0 ? lines[instructionIndex].trim().replace(/:$/, '') : 'Choose one')
  if (!question || question.length > 1200) return null

  const directive = prefix.slice(Math.max(0, instructionOffset)).join(' ')
  const mode = /\b(?:choose|select|pick|check)\s+(?:all|multiple|any|more than one)\b|\bmultiple (?:choices|options|answers)\b/i.test(directive)
    ? 'multiple' : 'single'
  const freeTextOptions = options.filter((option) => /^(?:other|something else)\b/i.test(option) && (/^(?:other|something else)\s*$/i.test(option) || /\b(?:say what|specify|explain|describe|tell me|point to|provide|type|write)\b/i.test(option)))
  const allowOther = !yesNoOptions && !options.some((option) => /^(?:other|something else)\b/i.test(option))
  const removeFrom = questionLineIndex >= 0 ? questionLineIndex : instructionIndex >= 0 ? instructionIndex : firstOptionIndex
  const beforeQuestion = questionText ? promptLines[questionIndex].slice(0, questionOffset).trim() : ''
  const afterQuestion = questionText ? promptLines[questionIndex].slice(questionOffset + questionText.length).trim() : ''
  const bodyContent = [lines.slice(0, removeFrom).join('\n').trimEnd(), [beforeQuestion, instructionLine.test(afterQuestion) ? '' : afterQuestion].filter(Boolean).join(' ')]
    .filter(Boolean).join('\n\n')
  const followingContent = lines.slice(lastOptionIndex + 1).join('\n').trim()
  const interaction = choiceInteractionSchema.parse({
    id: `${identity.messageId}:choice`, conversationId: identity.conversationId, messageId: identity.messageId,
    type: 'choice', question, mode, options, freeTextOptions, allowOther,
  })
  return { interaction, bodyContent, followingContent, optionsTerminated: followingContent.length > 0 || lines.length > lastOptionIndex + 2 }
}

export function sameChoice(left: ChoiceInteraction, right: ChoiceInteraction): boolean {
  return left.question === right.question && left.mode === right.mode && left.options.length === right.options.length &&
    left.options.every((option, index) => option === right.options[index])
}

/** A manually typed single-choice reply may include a copied Markdown bullet. */
export function matchingChoiceOption(choice: ChoiceInteraction, text?: string): string | undefined {
  if (choice.mode !== 'single' || !text) return undefined
  const answer = text.trim().replace(/^[-*+]\s+/, '')
  return choice.options.find(option => option === answer)
}
