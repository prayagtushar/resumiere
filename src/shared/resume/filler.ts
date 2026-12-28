/** Words that at least one employer in 25 uses in a job post, whatever the job (measured over 5,000 real ones). On their own they ask for nothing. */
export const FILLER = new Set(
  (
    'abilities ability able about above absence academic accept access accessible accommodation accommodations accordance according account accountability accountable ' +
    'accounting accounts accredited accuracy accurate accurately achieve achievement achieving acquisition across act action actions active actively activities activity acts ' +
    'actual adapt add addition additional additionally address addressing adhere adherence adhering adjust administration administrative adoption advance advanced advancement ' +
    'advice advisor affirmative after against age agencies agency agile agreements air align aligned alignment all allows along alongside also always amazing america american ' +
    'among amount analyses analysis analyst analytical analytics analyze analyzing ancestry and annual annually another answer any applicable applicant applicants application ' +
    'applications applies apply applying appointments approach approaches appropriate appropriately approval approved approximately architecture are area areas around aspects ' +
    'assess assessment assessments asset assets assigned assignment assignments assist assistance assistant assisting assists associate associated associates assurance attend ' +
    'attendance attention attitude audiences audit audits authorization authorized automated automation availability available award-winning awareness back background ' +
    'backgrounds balance bank banking base based basic basis because become been before behavior behavioral behaviors being believe below bend bending benefit benefits best ' +
    'better between beyond big billing board bonus bonuses both brand brands bring bringing broad budget budgets build building builds built business businesses but california ' +
    'call calls campaigns campus can candidate candidates capabilities capable capacity capital card care career careers caring carry case cases cash category cause center ' +
    'centers central certain certificate certification certifications certified chain challenge challenges challenging chance change changes changing channels characteristic ' +
    'characteristics check checks choose citizenship city civil claims class classification clean cleaning cleanliness clear clearly click client clients climb clinic clinical ' +
    'close closely closing cloud coach coaching code codes cold collaborate collaborates collaborating collaboration collaborative collaboratively colleagues collect ' +
    'collection college color com combination come comfortable commercial commission commitment committed common communicate communicates communicating communication ' +
    'communications communities community companies company compensation competencies competency competitive complaints complete completed completes completing completion ' +
    'complex compliance comply components comprehensive computer computers concepts concerns condition conditions conduct conducting conducts confidential confidentiality ' +
    'connect consider consideration considered consistent consistently constantly construction consulting consumer contact content continue continued continuing continuous ' +
    'continuously contract contractor contractors contracts contribute contributing contribution contributions control controls coordinate coordinates coordinating ' +
    'coordination coordinator core corporate correct corrective correspondence cost costs could counseling countries country course courses cover coverage create creates ' +
    'creating creation creative creativity credit creed criminal criteria critical crm cross cross-functional crucial cultural culture current currently customer customers ' +
    'cutting-edge cycle daily data database databases date day day-to-day days deadlines deal decision decision-making decisions dedicated deep define defined degree deliver ' +
    'deliverables delivering delivers delivery demand demands demonstrate demonstrated demonstrates demonstrating dental department departmental departments dependent ' +
    'depending deployment described description design designated designed designing designs desire desired desk detail detail-oriented detailed details determine determined ' +
    'develop developers developing development develops devices diagnostic difference different digital diploma direct directed direction directly director disabilities ' +
    'disability disabled discipline disciplines discount discounts discretion discriminate discrimination distribution diverse diversity division document documentation ' +
    'documents does doing domestic done down drawings drive driven drives driving drug due duration during duties duty dynamic each early earn education educational eeo ' +
    'effective effectively effectiveness efficiency efficient efficiently effort efforts either electrical electronic eligibility eligible email embrace emergency emerging ' +
    'emotional emphasis employee employees employer employment empower enable encourage encouraged encourages end energy engage engaged engagement engaging engineer ' +
    'engineering engineers english enhance enhancing enjoy ensure ensures ensuring enterprise enthusiastic entire entrepreneurial entry environment environmental environments ' +
    'equal equipment equitable equity equivalent especially essential establish established establishing etc ethical evaluate evaluating evaluation evaluations even event ' +
    'events every everyone everything evolving exceed excel excellence excellent exceptional excited exciting execute executing execution executive executives existing expand ' +
    'expanding expect expectations expected expense expenses experience experienced experiences expert expertise experts explore exposure expression extended extensive ' +
    'external facilitate facilities facility factors fair familiar familiarity families family fast fast-paced features federal feedback feel field file files fill final ' +
    'finance financial find findings firm first fit five flexibility flexible floor flow focus focused follow follow-up following follows food for force form formal forms ' +
    'fortune forward foster fostering foundation founded four framework free frequent frequently friday friendly from front full full-time fully fun function functional ' +
    'functionality functions further future gain gather gathering ged gender general generate generation generous genetic geographic get give given giving global goal goals ' +
    'good goods google governance government graduate great greater group groups grow growing growth guests guidance guide guidelines hand handle handling hands hands-on ' +
    'harassment hard hardware has have having health healthcare healthy hear heart heavy help helping helps here high high-quality higher highest highly hire hired hiring ' +
    'history holiday holidays home hospital hour hourly hours how however https human hybrid ideal ideas identification identified identifies identify identifying identity ' +
    'illness immediate immediately impact implement implementation implementing implements important improve improvement improvements improving in-depth inc incentive ' +
    'incentives include includes including inclusion inclusive income incoming increase independent independently indicators individual individuals industrial industries ' +
    'industry influence inform information informed infrastructure initial initiative initiatives innovation innovative input inquiries inside insights inspection inspections ' +
    'inspire installation instructions insurance integral integrate integrated integration integrity intelligence intended interact interaction interactions interest ' +
    'interested interface internal international internet interpersonal interpret interview interviews into inventory investment involved involves issue issues items its job ' +
    'job-related jobs join joining journey judgment junior just keep keeping key know knowledge known lab labor laboratory language large largest latest law laws lbs lead ' +
    'leader leaders leadership leading premier prestigious renowned reputable leads learn learning least leave legal legally less level levels leverage leveraging liaison license licensed licenses licensure life ' +
    'lifecycle lift lifting light like limited line lines list listed listening live lives living load loan local located location locations logistics long long-term look ' +
    'looking love low machine made main maintain maintained maintaining maintains maintenance major make makes making manage management manager managers manages managing ' +
    'manner manual manufacturing many marital market marketing markets match matching material materials math matter matters maximize maximum may meaningful means measures ' +
    'mechanical media medical medicine meet meeting meetings meets member members mental mentor mentoring met methodologies methods metrics microsoft military million mindset ' +
    'minimal minimum mission mobile model modeling models modern monday monitor monitoring monitors month monthly months more most motivated move moving much multi-task ' +
    'multiple must name national nature navigate necessary need needed needs negotiation network networking networks new next nights north not note notice now number nurse ' +
    'nurses nursing objectives objects obtain occasional occasionally off offer offered offering offerings offers office offices often on-site onboarding one ongoing online ' +
    'only onsite open opening operate operates operating operation operational operations opportunities opportunity optimal optimization optimize options oral order orders ' +
    'organization organizational organizations organize organized organizing orientation oriented origin other others our ourselves out outcomes outlook outreach outside ' +
    'outstanding over overall oversee overseeing oversight overtime overview own owners ownership package packages paid paperwork parental part part-time participate ' +
    'participates participating participation partner partners partnership partnerships parts pass passion passionate past path patient patients pay payroll ' +
    'peers people per perform performance performed performing performs period periods perks permanent person personal personnel perspectives pet phone physical physician ' +
    'physicians pipeline place placement plan planning plans plant platform platforms play player please plus point points policies policy portfolio position positions ' +
    'positive possess possible post posted posting potential pounds power powerpoint practical practice practices pre-employment preferably preferred pregnancy preparation ' +
    'prepare prepares preparing presence present presentation presentations pressure prevention previous pricing pride primarily primary principles prior priorities prioritize ' +
    'priority privacy private proactive proactively problem problem-solving problems procedure procedures process processes processing procurement produce product production ' +
    'productivity products professional professionalism professionally professionals proficiency proficient profit profitability program programming programs progress project ' +
    'projects promote promotes promoting promotion promptly proper properly property proposals protect protected protection protocols proud proven provide provided provider ' +
    'providers provides providing pto public pull purchase purpose push put python qualification qualifications qualified quality quarterly questions quickly race range ranges ' +
    'rapidly rate rates reach reaching read reading ready real reasonable receive received receiving recent recognition recognize recognized recommend recommendations record ' +
    'records recovery recruiter recruiting recruitment reduce referral reflects regard regarding regardless region regional registered registration regular regularly ' +
    'regulations regulatory reimbursement related relations relationship relationships relevant reliability reliable religion relocation remain remote remotely repair repairs ' +
    'report reporting reports represent representative request requested requests require required requirement requirements requires requiring research resolution resolve ' +
    'resolving resource resources respect respond response responsibilities responsibility responsible result results resume retail retention retirement revenue review ' +
    'reviewing reviews rewarding rewards right rights risk risks robust role roles room rooms root routine rules run running safe safely safety salary sales same san ' +
    'satisfaction savings scale schedule scheduled schedules scheduling school science scope screen screening seamless search sector secure security see seek seeking seeks ' +
    'select selected selection self self-motivated self-starter sell selling senior sense sensitive serve serves service services serving sessions set sets setting several sex ' +
    'sexual share shared sharing shift shifts shipping shop short short-term should sick significant similar simple simultaneously since sit site sites situations six skill ' +
    'skilled skills skillsability small smooth social software solid solution solutions solve solving some someone something sound source sources space spanish speak special ' +
    'specialist specialized specialty specific specifically specifications spending spirit sponsorship sql staff staffing stakeholders stand standard standards standing start ' +
    'starting state statement statements states status stay step stock storage store stores strategic strategies strategy strive strong strongly structure student students ' +
    'studies study style subject submit succeed success successful successfully such suite summary superior supervise supervision supervisor supervisory suppliers supplies ' +
    'supply support supported supporting supportive supports sure sustainable system systems take takes taking talent talented talk target targets task tasks tax teaching team ' +
    'teams teamwork tech technical technician technicians techniques technologies technology telephone term terms territory test testing tests than that the their them then ' +
    'therapy there these they things think thinking third third-party this thorough those three thrive through throughout time timelines timely times title today together tool ' +
    'tools top total toward towards track tracking trade train training transactions transfer transformation translate transparency transportation travel treatment trends ' +
    'troubleshoot troubleshooting true trust trusted tuition two type types typical typically under understand understanding understands unique unit united units university ' +
    'until update updated updates upon urgency use used user users uses using utilization utilize utilizing vacation valid valuable value valued values variety various vary ' +
    'vehicle vehicles vendor vendors verbal verification verify very veteran veterans via video view virtual vision visit visits visual vital volume volunteer wage walk ' +
    'walking want warehouse was water way ways weather web website week weekend weekends weekly weeks welcome well well-being wellbeing wellness what when where whether which ' +
    'while who why wide will willing willingness windows with within without word work worked workflow workflows workforce working workload workplace works world world-class ' +
    'worldwide would write writing written www year years york you your yourself'
  ).split(' ')
)

/** What opens a phrase without saying what kind: "streamline operations", "stellar writing", "governmental regulations". */
export const HOLLOW = new Set(
  (
    'accommodate actionable adequate affect age-specific aggressive ai-driven allow alternate alternative andrisk approve arithmetic arrange assure atleast attain automate average beautiful began best-in-class best-practice ' +
    'breakthrough broader broken capture careful chosen clever coherent cohesive commence comparable compare compete complement compliant configure confirm contemporary continent continual convey cool core cost-effective ' +
    'cross-site cursory custom customer-driven debug deepen deeper defend department-wide deploy detect developmenta devise diagnose diligent discern discuss disinfect dispense easy educate elegant elevate eliminate emphasize ' +
    'employ end-to-end enforce enough entail everyday examine exemplary expedite explain extraordinary face-to-face faulty first-class first-in-class first-visit follow-on full-price full-scale full-service governmental grown ' +
    'high-end high-performance high-tech high-volume holistic honest illogical impeccable in-house incorporate incredible infor inherent inhouse initiate inject insightful instant intense intensive inter inter-department ' +
    'inter-office interdependent interdisciplinary intricate introduce intuitive involve irregular isolate iterative large-scale later low-latency low-stress mandatory mathematical maximal minimize moderate-level ' +
    'modify multi-site multidisciplinary nation near-term new-age non-normal non-repetitive non-standard normal notable novel observe off-shore off-site offshore on-time onthe optimum original particular peak people-centric periodic ' +
    'pertinent popular productive profitable progressive prompt propose proprietary pursue purpose-driven qualify quick raquo rapid real-time realistic realtime rebuild refer refine reinforce remediate remove results-driven ' +
    'reusable revise revolutionary robust seamless semi-routine sharp sharpen simplify single site-specific skillful smaller soft stable start-to-end state-of-the-art state-specific stellar sterilize streamline strengthen strict ' +
    'suggest suitable summarize superior sustain team thenext though thoughtful thru tight time-sensitive tomorrow toolsand top-tier traditional transformational transformative turn-key typesof undertake unfamiliar universal unusual ' +
    'usable validate vibrant whenever wise withdata word world-wide'
  ).split(' ')
)

/** Words of a job title that name a time, a place in the company or the ad itself, never something to be good at. */
export const NOT_ALONE = new Set(
  (
    'acute admin affairs amazon anywhere appearance apps armed artist association automotive-related back-up belonging billion body boom booking branch break builder caller callers capability casual channel cliente clientes club command ' +
    'complain complaint component composite computing constructive context contingent copy counsel counter compete crew dash dealer designate device diem discovery dispatches district domain door echo ecosystem enablement engine entrance entry-level ' +
    'example exempt fall fellow female figure finished freshers fresher fulfill full-service fundamental fusion game grade graph green harvest hierarchy initio install instruction intern internship internships introduction kids labs launch lens lifestyle ' +
    'male middle migrations module modules money movement nationwide numbers opening openings orchestrator overnight owner packet panel parent park party peer pick pool portal position-project powder prep press prestige profile ' +
    'ramp rank rapid rating real-time recreation regulated release rest returns ride rotating route sale scholar seasonal sections selecting seller semantic semi sent sequence servicing setup severe ship sign signing singl soft speaking ' +
    'sport stack start-up startup stat stress studio summer supplier switcher tele temporary transactional transition traveling trial unified upgrade urgent vacancy venture voice volunteer volunteers walk-in wear winter workweek'
  ).split(' ')
)
