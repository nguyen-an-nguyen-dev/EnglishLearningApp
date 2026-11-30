/**
 * English answer normalisation shared by lesson grading and read-aloud
 * practice. A learner may type or say "I am" where the sample has "I'm"
 * (and the other way round), so both sides are expanded to full words before
 * they are compared. Case, punctuation, apostrophes and repeated spaces are
 * ignored as well, which is what "whatever way I type it should be correct"
 * means for a sentence drill.
 */

const TOKEN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu

/** Contractions written with an apostrophe. */
const APOSTROPHE_CONTRACTIONS: Record<string, string> = {
  "i'm": 'i am',
  "i've": 'i have',
  "i'll": 'i will',
  "i'd": 'i would',
  "you're": 'you are',
  "you've": 'you have',
  "you'll": 'you will',
  "you'd": 'you would',
  "he's": 'he is',
  "he'll": 'he will',
  "he'd": 'he would',
  "she's": 'she is',
  "she'll": 'she will',
  "she'd": 'she would',
  "it's": 'it is',
  "it'll": 'it will',
  "we're": 'we are',
  "we've": 'we have',
  "we'll": 'we will',
  "we'd": 'we would',
  "they're": 'they are',
  "they've": 'they have',
  "they'll": 'they will',
  "they'd": 'they would',
  "that's": 'that is',
  "there's": 'there is',
  "here's": 'here is',
  "what's": 'what is',
  "who's": 'who is',
  "where's": 'where is',
  "when's": 'when is',
  "why's": 'why is',
  "how's": 'how is',
  "let's": 'let us',
  "don't": 'do not',
  "doesn't": 'does not',
  "didn't": 'did not',
  "isn't": 'is not',
  "aren't": 'are not',
  "wasn't": 'was not',
  "weren't": 'were not',
  "can't": 'can not',
  "couldn't": 'could not',
  "wouldn't": 'would not',
  "shouldn't": 'should not',
  "won't": 'will not',
  "mustn't": 'must not',
  "needn't": 'need not',
  "haven't": 'have not',
  "hasn't": 'has not',
  "hadn't": 'had not',
}

/**
 * The same contractions typed without the apostrophe. Only forms that are not
 * ordinary words are listed, so "were", "well", "ill" and "its" keep their
 * real meaning.
 */
const BARE_CONTRACTIONS: Record<string, string> = {
  im: 'i am',
  ive: 'i have',
  youre: 'you are',
  youve: 'you have',
  youll: 'you will',
  youd: 'you would',
  hes: 'he is',
  shes: 'she is',
  theyre: 'they are',
  theyve: 'they have',
  theyll: 'they will',
  theyd: 'they would',
  weve: 'we have',
  dont: 'do not',
  doesnt: 'does not',
  didnt: 'did not',
  isnt: 'is not',
  arent: 'are not',
  wasnt: 'was not',
  werent: 'were not',
  cant: 'can not',
  cannot: 'can not',
  couldnt: 'could not',
  wouldnt: 'would not',
  shouldnt: 'should not',
  wont: 'will not',
  mustnt: 'must not',
  havent: 'have not',
  hasnt: 'has not',
  hadnt: 'had not',
  thats: 'that is',
  whats: 'what is',
  whos: 'who is',
  wheres: 'where is',
  hows: 'how is',
  theres: 'there is',
  heres: 'here is',
  lets: 'let us',
  gonna: 'going to',
  wanna: 'want to',
  gotta: 'got to',
  kinda: 'kind of',
  sorta: 'sort of',
  lemme: 'let me',
  gimme: 'give me',
  dunno: 'do not know',
}

function matchCase(source: string, replacement: string): string {
  const letters = source.replace(/[^\p{L}]/gu, '')
  if (letters && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) {
    return replacement.toUpperCase()
  }
  const first = source.charAt(0)
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1)
  }
  return replacement
}

/** Turns both "I'm" and "Im" into "I am" so either spelling compares equal. */
export function expandEnglishContractions(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[’‘\u0060´]/g, "'")
    .replace(TOKEN, (token) => {
      const lower = token.toLowerCase()
      const replacement = token.includes("'")
        ? APOSTROPHE_CONTRACTIONS[lower]
        : BARE_CONTRACTIONS[lower]
      return replacement ? matchCase(token, replacement) : token
    })
}

/**
 * Collapses an English answer to a comparable form: contractions expanded,
 * lower-cased, apostrophes dropped, punctuation to spaces, whitespace folded.
 */
export function normalizeEnglishText(text: string): string {
  return expandEnglishContractions(text)
    .toLowerCase()
    .replace(/'/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}
