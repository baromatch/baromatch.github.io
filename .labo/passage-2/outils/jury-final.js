export const meta = {
  name: 'jury-final',
  description: 'Three cold jurors compare three versions of baromatch.fr with the best sites in the world, then one written verdict',
  phases: [{ title: 'Votes' }, { title: 'Verdict' }],
}
// args: { tour, dossier, pages: [{ cle, nom }], extras: [{ quoi, fichier }], references, sortie, avant }
const PAGES = args.pages.map((p) => p.cle)
const MARKS = { type: 'object', additionalProperties: false, required: ['site', 'page', 'stop_and_admire', 'clear_in_3s', 'trust', 'craft', 'note'], properties: {
  site: { type: 'string', enum: ['A', 'B', 'C'] }, page: { type: 'string', enum: PAGES },
  stop_and_admire: { type: 'number' }, clear_in_3s: { type: 'number' }, trust: { type: 'number' }, craft: { type: 'number' }, note: { type: 'string' } } }
const VOTE = { type: 'object', additionalProperties: false, required: ['marks', 'site_marks', 'winner', 'why', 'missing_for_9', 'fixes', 'defects', 'send_to_a_friend', 'one_sentence', 'not_judged'], properties: {
  marks: { type: 'array', items: MARKS },
  site_marks: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['site', 'stop_and_admire', 'clear_in_3s'], properties: { site: { type: 'string', enum: ['A', 'B', 'C'] }, stop_and_admire: { type: 'number' }, clear_in_3s: { type: 'number' } } } },
  winner: { type: 'string', enum: ['A', 'B', 'C'] }, why: { type: 'string' },
  missing_for_9: { type: 'array', items: { type: 'string' } },
  fixes: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['page', 'image', 'seen', 'why', 'change', 'gain'], properties: { page: { type: 'string' }, image: { type: 'string' }, seen: { type: 'string' }, why: { type: 'string' }, change: { type: 'string' }, gain: { type: 'number' } } } },
  defects: { type: 'array', items: { type: 'string' } }, send_to_a_friend: { type: 'array', items: { type: 'string' } }, one_sentence: { type: 'string' }, not_judged: { type: 'string' } } }
const LENSES = [
  { key: 'fan', who: 'a football fan of 26, on a phone, in the street at 19:40, one thumb, friends waiting; you love your club, you have seen every football app and most look the same; you send a link to your group only when it makes you proud' },
  { key: 'patron', who: 'the owner of a bar in Paris, 52, busy, suspicious of apps and of salesmen; you read on a phone between two deliveries, then on the office computer; you write to someone only when the page shows it knows your trade and hides nothing' },
  { key: 'da', who: 'an art director who has judged design awards for fifteen years; you know the best sites and the best posters in the world by heart; you hate decoration, templates, and anything a machine would make by default' },
]
const pictures = args.pages.map((p) => `- ${p.nom} (« ${p.cle} »): ${['A', 'B', 'C'].map((s) => `${s}-${p.cle}-tel.jpg`).join(', ')} (phone, screens side by side in reading order; « -suite » files continue), and the same names with -ordi (laptop)`).join('\n')
const base = `The site is baromatch.fr (French): an app to find a bar in Paris that shows your match and keep a place there. No bar is published yet and the app is in test, so an honest page says so. Three versions of the same site, A, B and C, same day, same real matches. You do not know who made them, nor which is the oldest: judge what you see.
All pictures are in ${args.dossier}/ :
${pictures}
${(args.extras || []).map((x) => `- ${x.quoi}: ${x.fichier}`).join('\n')}
Open EVERY picture with Read. Do not open the code, do not run a browser, do not use the network.
The scale is the world's best, not football sites: read ${args.references} (the reference board: what makes people stop on each of 25 sites) once, before you mark. 10 = you would show it at a conference; 9 = you stop, admire and send it; 8 = very good, professional; 7 = good; 6 = ordinary; 5 = weak. Use halves. Do not be kind: a 9 is rare. Mark each page of each site on four questions: stop_and_admire (do you stop scrolling and look twice?), clear_in_3s (do you know at once what this page gives you and what to press?), trust (true, honest, nothing hidden, nothing invented), craft (light, type, alignment, finish, no defect).
House rules, already decided, not to be judged: amber only for the visitor's own action; no club crest, no league or broadcaster logo (clubs are discs in their colours); nothing may push to drink; the honest lines about « pas encore de bar » stay.`
phase('Votes')
const votes = await parallel(LENSES.map((l) => () => agent(`You are a cold juror: ${l.who}. Vote alone, from what you see only.
${base}
${args.tour > 1 ? `This is round ${args.tour}. ${args.avant || ''} Judge afresh; do not look for what changed.` : ''}
Then, for the site you put FIRST: what is missing for a real 9 (site as a whole, most important first, at most six); the ten fixes with the most gain, each with the page, the picture, what you see and where on the screen, why it hurts, the exact change (size, place, colour, words), gain from 1 to 5; every plain defect (cut text, collision, two objects fighting, low contrast, repeated words, a contradiction between two pages, a number that does not match); the three pictures you would send to a friend; and the site in one sentence, as you would tell it to someone. Notes in English, one or two sentences each, precise. Say what still pictures could not tell you.`, { label: `juré : ${l.key}`, phase: 'Votes', schema: VOTE, agentType: 'jure' }).then((v) => ({ lens: l.key, vote: v }))))
const ok = votes.filter(Boolean).filter((v) => v.vote)
log(`${ok.length} votes sur 3`)
phase('Verdict')
const mean = (f) => { const l = ok.map(f).filter((x) => typeof x === 'number'); return l.length ? Number((l.reduce((a, b) => a + b, 0) / l.length).toFixed(2)) : null }
const table = {}
for (const s of ['A', 'B', 'C']) {
  table[s] = { site: { stop_and_admire: mean((v) => v.vote.site_marks.find((m) => m.site === s)?.stop_and_admire), clear_in_3s: mean((v) => v.vote.site_marks.find((m) => m.site === s)?.clear_in_3s) }, pages: {} }
  for (const p of PAGES) table[s].pages[p] = Object.fromEntries(['stop_and_admire', 'clear_in_3s', 'trust', 'craft'].map((k) => [k, mean((v) => v.vote.marks.find((m) => m.site === s && m.page === p)?.[k])]))
}
const verdict = await agent(`You are the jury's foreman for baromatch.fr, round ${args.tour}. ${base}
The three votes: ${JSON.stringify(ok)}
The means, computed: ${JSON.stringify(table)}
Open the pictures of the winning site yourself, all of them, and check each disputed or serious point before you keep it. Write the verdict in English, in ${args.sortie} (one Markdown file, under 1,400 words): the winner and by how much; the table of means (stop and admire, clear in 3 seconds) per page for the three sites, and for each site as a whole; what blocks a 9 on the winning site, most important first, each with its page, its picture and its exact fix; the plain defects confirmed; the fixes you refuse and why; the one bolder idea that is correct for this site, if a 9 is not reached. No flattery, no history. Then answer with the ten fixes to make, in order.`, { label: 'président du jury', phase: 'Verdict', agentType: 'jury' })
return { table, votes: ok, verdict }
