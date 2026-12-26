/** The ordinary words of job titles, in small letters. A misspelled title is compared with these. */
export const TITLE_WORDS = new Set(
  `abuse account accountant accounting accounts acquisition actor adjunct adjuster admin administrative administrator admissions advanced adviser advisor after agent aide aircraft ambassador analyst analytics apprentice
architect architectural archivist area art artist assembler assembly assistant associate assurance attendant attorney audit auditor auto automation automotive babysitter back baker bank banker banking banquet bar barber
barista bartender basketball beautician beauty behavior behavioral behaviour behavioural benefits beverage bike biller billing biology bookkeeper brand broker builder building bus business busser buyer cabin cafe call
camp captain cardiac care caregiver carer caretaker carpenter carrier case cashier catering center centre certified chain chair charge chef chemist chemistry chess chief childcare circulation civil claims classroom
cleaner cleaning clerk client clinical cloud club co coach coaching coding commercial communications community compliance computer concierge conference construction consultant consulting content contract contractor
control controller cook coordinator copywriter corporate correctional cosmetologist counsellor counselor courier creative creator credit crew curator curriculum custodian customer cyber cybersecurity data database day
daycare delivery demand dental dentist department deputy design designer desk desktop detective developer development diesel digital dining director dishwasher dispatcher distribution doctor dog drafter drive driver
early ecommerce economics economist editor editorial education educator electrical electrician elementary email embedded emergency employed employee employment end energy engineer engineering enrollment enterprise
entrepreneur entry environmental equipment estate esthetician evening event events executive experience fabricator facilities facility factory farm fast field film finance financial firefighter fitness fleet flight floor
florist food foreman forklift founder founding freelance front frontend fulfillment full fundraiser fundraising gardener gas general generalist geography graduate grant graphic grocery groomer grounds groundskeeper group
growth guard guest guidance guide hair hairdresser handler handyman head health healthcare help high history holder home hospital hospitality host hostess hotel house housekeeper housekeeping human hygienist illustrator
industrial infantryman information infrastructure innovation inside inspector installer instruction instructional instructor insurance integration intelligence interaction interior intern internal international
interpreter inventory investment investor janitor jeweler job journalist journeyman junior key kindergarten kitchen lab labor laboratory laborer labourer landscape landscaper language law lawyer lead leader learning
leasing lecturer legal librarian library licensed lieutenant life lifeguard line literacy loan locksmith logistics loss machine machinist mail maintenance makeup management manager managing manufacturing market marketer
marketing mason massage master material materials math mathematics mechanic mechanical media medical member membership mental mentor merchandise merchandiser merchandising metal middle midwife military mobile model
morning mortgage motion museum music musician nail nanny network night nonprofit nurse nursery nursing nutritionist occupational of office officer online operations operative operator optician optometrist order organizer
orientation orthodontic outdoor outreach outside overnight owner package packer painter paralegal paramedic paraprofessional parking parts pastry pathologist patient payable payroll pediatric peer penetration people
performance personal petty pharmacist pharmacy phlebotomist photographer physical physician physics physiotherapist picker pilot pipefitter planner planning plant platform platoon plumber police policy pool port porter
postal postdoctoral practical practice practitioner prep preparer preschool president press prevention principal print private process procurement producer product production professor program programme programmer
project projects property psychologist public publicist purchasing quality radiographer radiologic real realtor receivable receiving reception receptionist records recreation recruiter recruiting recruitment regional
registered relations relationship reliability repair reporter reporting representative research researcher reservations resident residential resource resources respiratory restaurant retail revenue risk roofer room route
runner safety sales sanitation school science scientist scribe seasonal secondary secretary security self senior sergeant server service services shared sheet shelter sheriff shift shipping shop site social software
solutions sous special specialist speech sports squad stack staff statistician stock stocker store strategic strategist strategy structural student stylist substance substitute success summer superintendent supervisor
supplemental supply support surgeon surgical sustainability swim system systems tailor talent tax teacher teaching team tech technical technician technologist telemarketer teller test tester testing theater theatre
therapist therapy thru ticket tour toy trade traffic trainee trainer training transit translator transport transportation travel treasurer treasury truck tutor undergraduate underwriter unit user utility valet vehicle
veterinarian veterinary vice video videographer virtual visual volunteer waiter waitress walker warehouse waste water web wedding welder welding wellness wholesale window wireless women worker workforce workshop writer
writing yard years yoga youth zoo`.split(/\s+/)
)

/** Ordinary words that are in titles now and then. Too many of them look like one another to correct a title by. */
export const RARER_TITLE_WORDS = new Set(
  `abstractor academy accelerator access accessibility acquisitions activity actuarial actuary acupuncturist acute adhesives administration admission adult advance advertising advisory advocacy advocate aerial aerospace
affairs agency agricultural aid air airframe airman airport alarm alliance alliances allied alterations ambulatory analysis analytical anchor and anesthesiologist anesthetist angel animal animation animator announcer
annual antenna anti appliance appliances application applications appointment appraisal appraiser arbitration arborist archive archives armed arts assessment assessor asset assets assignment associates association
assortment athlete athletic audio audiologist audiology autism availability aviation avionics backend background baggage bailiff bakery barback barrister baseball battery bellhop bellman bid bids bilingual biochemist
biologics biologist biomedical biotech birth blind block blogger blood board boat body boiler boilermaker bond bonds bookkeeping books bookseller boom booth borough botanist boutique box brake branch breakfast breast
breeding brewer brewery broadcast broadcaster budget buffet buildings bulk bureau bursar butcher cabinet cabinetmaker cable cabling cake calibration camera campaign campaigns campus candle cannabis canvasser captioner
captioning car cardiologist cardiology cardiovascular career cargo carpet cart cartographer cash casino casting casualty cataloger cataloging cataloguer category catheterization cell central ceramic ceramics
certification change channel chaplain charter chauffeur chemical chemicals child chiropractic chiropractor choir choreographer citizens city civic claim class cleanup clearance climbing clinic clinician closer coat
cobbler cocktail coder coffee collection collections collector college collision colorist commander commission commissioning committee commodities commodity communication companion compensation complaint compositor
compounding concession concrete conduct conductor configuration congressional conservation consumer contact continuous contracts contributor controls convenience conveyancer conveyancing copy copyeditor corporal corps
corrections cosmetics cost costume council councillor counsel counseling counselling counter county course court courtesy courtroom crane cream credentialing crewmember crisis critical crop crossing croupier cuisine
culture currency custodial custom customs cycle cycling dairy dance dancer darkroom days deacon dealer dean debt decision deck deckhand decorating decorator defence defense definition deli dementia demonstrator
deployment derivatives dermatology detailer detention device diagnostic dialysis diet dietary dietician dietitian dimensional dinner direct directors disabilities disability disaster discovery dish dishroom dispatch
dispatching distiller distributed district diversity division dock docket dockworker doctoral document documentation domestic door doorman dray drayage dressmaker driller drilling drone drugs drywall duty dynamics
ecologist economic educational efficiency electric electro electronic electronics electrophysiology elevator enablement endocrinologist endodontist engagement engines engraver enrichment entertainer environment
epidemiologist epidemiology equine equities equity escalator escrow estates estimating estimator ethics examiner excavator excellence execution exhibition exhibits expediter expeditor experienced expert export
extender extern external externship extrusion fabric facilitator faculty family farmer farmhand fashion federal fellow fiber fibre fiduciary file filing filmmaker financials fingerprint finish finisher fire firewall
fisheries fishing fitter fitting float flooring floral football footwear foreperson forester forestry foundation foundations foundry fragrances franchise franchisee fraud freight frontline frozen fruit fry fuel fueler
fullstack functional fund funding funeral furnace furniture future gallery game games gaming garage garde garden gastroenterology gate gateway generation genetic genetics geographic geologist geophysicist geriatric
glass glassblower glazier glazing global golf goods governance government governmental governor grade grader grants graphics greenhouse greeter grill grinder grinding groom grooming ground groundsman groundsperson
groundworker gunner gymnastics handywoman harbor harbour hardware harvest haulage hauler hazardous headmaster headmistress headteacher heart heat heavy hedge helpdesk helpline hematologist hematology hgv highway
hiring hockey homecare homemaker hospice hotline hourly houseman houseperson housing hub humanitarian hybrid hydrologist hygiene ice identity imaging immigration immunization immunologist implementation import
improvement in inbound incident inclusion income incubator independent infant infantry influencer injection injury inpatient insights installation institutional instructors instrument instrumentation intake
integrations integrator intensive interface internship interventionist investigator investments invigilator invoice invoicing ironworker irrigation jewellery jewelry journey judge juice kennel kernel keyholder kiln
kiosk know knowledge lacrosse land laser late lathe launch laundering laundry lawn layout leadership ledger legislative lender lending lens letting lettings level liability liaison licensing lift light lighting
limousine lineman linen lineworker linguist liquidity litigation live livestock loader loaders lobby local lock locum lorry low loyalty lube lunch lunchtime luxury machining machinists magazine magistrate mailroom
main mainframe maintainer manual marine marketplace martial masonry maternity mattress mayor measuring meat mediator medic medicine memory menu metallurgical meteorologist meter metering methodology metrologist
metrology microbiologist microbiology mid midwifery migration milliner milling millwright mine miner mining minister missile mission missionary mobility modeler modeling modelling mold molder molding money monitor
monitoring moulding mover movers moving multifamily multimedia municipal narrator national naval navigator negotiator neighborhood neighbourhood neonatal neurologist neurology neuropsychologist new news newsagent
newspaper nights non notary nuclear nurses nutrition obstetric oil onboarding oncology onsite operating operational ophthalmology opportunity ops optic optical optics optometry ordnance organic organisational
organiser organist organizational orthopaedic orthopedic orthopedics outbound outlet outpatient packaging page paint palliative panel pantry paraeducator parent park parks parliamentary parole part partner partnership
partnerships party pastor patent pathology patrol payables payment payments pediatrician performer perishable permanent person personnel pest petroleum pharmaceutical pharmacology philanthropy phlebotomy phone
photographic photography piercer pilates pipe pipelayer pipeline piping pizza placement plan plants plasma plasterer playground podcast podiatrist polisher political portfolio poultry powder power powerplant precision
preconstruction preparedness pressman preventive pricing priest primary printer printing privacy probate probation processing processor proctor produce products professional professionals programmes programs
projectionist promoter promotional promotions proofreader proofreading proposal proposals propulsion prosecution prospect prospecting protection protocol provider psychiatric psychiatrist psychiatry psychology
psychotherapist publishing pulmonary punch quant quantitative radar radiation radio radiologist radiology rail railroad railway ramp ranch rancher ranger rare reactor reader reading realty receivables reconciliation
recovery recycling referee reference referral refinery refrigeration refuse region registrar registry regular regulatory rehab rehabilitation relay release remote remotely removals renal renewal renewals rental
rentals rep repairer repairman repairwoman residence residency resort responder responders response restoration retention retirement retoucher review rewards ride rider rig rigger rigging roadside role roofing rooms
rotating running safe sail sailmaker sailor salesman salesperson saleswoman salon sanctions sander sandwich satellite saucier saute sauté scaffolder scanning scheduler scheduling scholar scientific scorekeeper
screener screening scrum seafood seaman seamstress section sector secure seed semiconductor sequencer serviceman servicing setter settlement setup sewing shelver shifts ship shipfitter shipwright shoemaker shopper
showroom shuttle siding sign signage signal signaling signalling signing simulator singer sitter skating ski skills sleep small smelter snowboard soccer sociology softball solar soldier solicitor solution sommelier
sonographer sorter sound sourcing sox spa spec specialty specimen spin spiritual splicer sprinkler stable stacker staffing stage stagehand stager stamping starter startup state statistical statistics stenographer
sterile sterility steward stewarding stocking stockkeeper storage storekeeper structured structuring studio subject subscription subscriptions substation supermarket supervisory supplier surface surgery surveillance
survey surveying surveyor sustainable swimming switchboard switcher switchgear syndicate syndication tactical tailoring talk tasting taxi tea teams technique technology telecom telecommunications telemarketing
telephone telesales television temp temporary tenancy tenant tender tendering tennis term territory textile therapeutic ticketing tier tile tiler time tire tires title toastmaster toddler tomography tool tooling
toolmaker total tower town toxicologist track trader tradesman tradesperson train tram transaction transcriber transcription transcriptionist transfer transformation transitional transmission transplant trauma
traveling travelling treatment tree triage trial trim troubleshooting trucker trucking trust tumor turbine turndown turner turning typesetter typing typist ultrasound umpire unarmed underwriting university unloader
unmanned upholsterer upholstery urologist usher vacation vaccinator vaccine validation valuation valuer van vascular vendor venture verification village vineyard violence vision visiting visualizer vocational voice
volleyball voltage volunteers wafer ward wardrobe warranty wash washer wastewater watch watchmaker waterproofing waxing wealth weekend weekends welfare wheel wildlife wills wind windows winemaker wiring woodworker
work wrestling yardman zone zoologist zumba`.split(/\s+/)
)

/** The words that stand over the sections. */
export const HEADING_WORDS = new Set(
  `about achievements activities additional affiliations awards background career certifications certificates community competencies coursework courses education employment experience expertise highlights history honors
honours information interests internships involvement key languages leadership licenses memberships objective personal portfolio professional profile projects publications qualifications recent references relevant research
selected service skills strengths summary technical tools training volunteer volunteering work`.split(/\s+/)
)
