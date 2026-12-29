/** The verbs that resumes are written with, and how each is told of the past. */

/** How it was done, for verbs that don't just take -ed. */
export const PAST: Record<string, string> = Object.fromEntries(
  (
    'lead led|run ran|oversee oversaw|write wrote|rewrite rewrote|teach taught|build built|rebuild rebuilt|sell sold|upsell upsold|grow grew|make made|keep kept|give gave|take took|bring brought|choose chose|' +
    'speak spoke|send sent|drive drove|set set|cut cut|hold held|meet met|find found|buy bought|win won|draw drew|feed fed|spend spent|understand understood|undertake undertook|begin began|get got|go went|' +
    'put put|read read|pay paid|catch caught|deal dealt|leave left|show showed|see saw|sit sat|stand stood|troubleshoot troubleshot|sweep swept|do did|input input|' +
    'hear heard|tell told|know knew|think thought|seek sought|fight fought|beat beat|hit hit|hang hung|dig dug|lay laid|shoot shot|throw threw|strike struck|sing sang|swim swam|ride rode|fly flew|lend lent|bend bent|breed bred|spin spun|' +
    'uphold upheld|become became|break broke|lose lost|split split|spread spread|broadcast broadcast|forecast forecast|bind bound|weave wove|tear tore|wear wore|eat ate|steal stole|freeze froze|let let|shut shut|cast cast|' +
    // The last letter is said twice.
    'plan planned|ship shipped|stop stopped|refer referred|submit submitted|transfer transferred|control controlled|commit committed|equip equipped|map mapped|scan scanned|log logged|wrap wrapped|drop dropped|shop shopped|prep prepped|permit permitted|admit admitted|tag tagged|program programmed|trim trimmed|mop mopped|chop chopped|bag bagged|grab grabbed|strip stripped|stir stirred|format formatted|swap swapped|clip clipped|unwrap unwrapped|plug plugged|occur occurred'
  )
    .split('|')
    .map((p) => p.split(' '))
)

const VERBS = new Set(
  (
    'accelerated achieved added analyzed architected automated balanced boosted built championed coached collaborated completed configured consolidated ' +
    'contributed converted coordinated created cut debugged decreased defined delivered deployed designed developed diagnosed directed doubled drove ' +
    'eliminated enabled engineered established evaluated expanded extended facilitated fixed founded generated grew guided halved handled identified ' +
    'implemented improved increased initiated instrumented integrated introduced invented launched led maintained managed mentored migrated modernized ' +
    'monitored negotiated optimized orchestrated organized overhauled owned partnered piloted planned presented prioritized produced profiled programmed ' +
    'prototyped published raised rebuilt recruited redesigned reduced refactored released removed rendered replaced researched resolved restructured ' +
    'revamped rewrote ran saved scaled secured set shipped simplified slashed solved spearheaded standardized started streamlined strengthened ' +
    'supported taught tested trained transformed tripled troubleshot tuned unified upgraded validated wrote ' +
    'won authored earned ranked received selected cofounded promoted provided served chaired prepared held ' +
    'optimised analysed organised prioritised standardised modernised ' +
    // Present tense is normal for a current role.
    'lead manage own run build design develop mentor coordinate maintain oversee chair teach'
  ).split(' ')
)

// Any past-tense opener counts (Precepted, Assessed, Audited), except adjectives
// that only look like one. Present-tense forms of the verbs above count for a current role.
const NOT_ACTION = new Set('experienced skilled talented motivated dedicated detailed seasoned certified qualified licensed interested passionate'.split(' '))
const PRESENT = new Set([...VERBS].flatMap((v) => (v.endsWith('ied') ? [v.slice(0, -3) + 'y'] : v.endsWith('ed') ? [v.slice(0, -1), v.slice(0, -2), v.slice(0, -3)] : [])))
for (const v of 'care treat assess educate advise counsel supervise schedule audit instruct deliver drive grow write win cut set hold sell serve handle'.split(' ')) PRESENT.add(v)
/** "Led", "Managed", and for a job that goes on "Lead": nothing but a verb where a bullet begins. */
export const isVerb = (w: string): boolean => VERBS.has(w) || PRESENT.has(w) || (w.length > 4 && w.endsWith('ed') && !NOT_ACTION.has(w))
// Everyday verbs, many as often nouns ("Network Administrator"), so they count only where a bullet is already known to be one.
const ALSO = new Set(
  (
    'oversaw sold met dealt sought brought spoke broke spent found gave took made kept drew understood fed caught bought hired oversee ' +
    'perform represent execute conduct compile administer update utilize use attend reach track report review draft interview foster revise ' +
    'demonstrate communicate moderate collect ensure gather engage structure construct triage obtain study search regulate curate conceptualize ' +
    'network poll act input make give take keep meet find seek bring speak buy hire process answer greet assemble inspect install repair calculate ' +
    'verify monitor operate order pitch market promote research resolve respond record register restock sort stock clean cook prepare plan ' +
    'assist help participate aid work compete contribute support shoot film edit photograph perform choreograph direct host ' +
    'hear heard read sent paid drove built rose rang swept laid chose fought beat began hit hung dug flew did got sat sang told struck tore bent threw rode lent bred strung spun stood went swam upsold undertook fundraise saw put knew became shot ' +
    'adapt adjust advertise advocate align allocate anticipate appoint approve arrange assign attract authorize bake balance bathe bill book brainstorm ' +
    'brief calibrate calm carry cater chart check choose collate comfort compare compose connect consult contact convey craft decorate delegate detail ' +
    'determine devise differentiate discharge discuss dispatch dispense display distribute draw dress earn elevate embed empower encourage enforce enhance ' +
    'enrich enter entertain escalate escort estimate examine exceed expedite explain explore fabricate file fill finalize fit flag follow forecast formulate ' +
    'fulfill fulfil gain generate grade highlight illustrate incorporate influence inform inject innovate insert inspire interact interpret investigate ' +
    'invoice issue join judge label lay learn liaise lift listen load log mail map mark measure mediate mitigate mix mobilize model modify motivate move ' +
    'manipulate navigate notify nurture observe offer open outline outsource pack package paint pay persuade pick place play post pour predict prevent price print ' +
    'proctor proofread propose protect publicize pull purchase pursue qualify raise rate recommend reconcile refer refine reinforce relay remind ' +
    'replenish reply request rescue retain retrieve return rotate route safeguard scan screen seal send serve sew shadow shape share show sign ' +
    'sketch solicit source specify sponsor stage steer strategize submit suggest summarize supply survey sweep tackle tailor target tend ' +
    'transcribe transfer translate transport travel tutor type undertake unload uphold upsell vaccinate visit volunteer walk wash watch weigh welcome weld wire wrap ' +
    'bag boil breed brush call change chase chop close copy count dance dice dig drill dust email feed fold fry garnish grill guard hang harvest iron lend lock mop mow ' +
    'peel plant plate polish prune refill ride sand seat shelve sing sit slice stack steam stir throw trim turn unlock vacuum wait water wipe ' +
    'animate archive arrest brew butcher canvass clear console debug demolish deploy detain digitise digitize disassemble disinfect dismantle dispose embroider empty enrol enroll erect excavate exchange ' +
    'grease haul herd invigilate irrigate knead knit launder lecture litigate lobby lubricate marinate massage notarise notarize officiate onboard patrol photocopy preach provision query ' +
    'reassure refuel render renew reset restore roast settle shave shred solder soothe sow spray sterilise sterilize stitch tally testify tow usher'
  ).split(' ')
)
/** Any of them, in small letters. */
export const isAction = (w: string): boolean =>
  isVerb(w) || ALSO.has(w) || (/^co-/.test(w) && isAction(w.slice(3))) || (/[^s]s$/.test(w) && [w.slice(0, -1), w.slice(0, -2), w.replace(/ies$/, 'y')].some((x) => x !== w && (PRESENT.has(x) || ALSO.has(x) || VERBS.has(x))))
