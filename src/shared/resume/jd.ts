import { doing } from './doing'
import { JOB_WORD, readPost } from './readPost'
import { CITIES } from './cities'
import { FILLER, HOLLOW, NOT_ALONE } from './filler'
import { impliedBy } from './implied'
import { CREDENTIALS, EVERYDAY, PROGRAMS, STANDS_FOR } from './skillNames'
import type { ResumeData, ResumeDoc } from './types'

/** A post may say "constructor", which every object answers to. */
const own = <T>(table: Record<string, T>, key: string): T | undefined => (Object.hasOwn(table, key) ? table[key] : undefined)

export type KeywordKind = 'language' | 'framework' | 'cloud' | 'data' | 'tool' | 'practice' | 'ai' | 'program' | 'field' | 'credential' | 'term'

interface Skill {
  name: string
  kind: KeywordKind
  aliases?: string[]
}

const S = (kind: KeywordKind, list: (string | [string, ...string[]])[]): Skill[] =>
  list.map((x) => (Array.isArray(x) ? { name: x[0], kind, aliases: x.slice(1) } : { name: x, kind }))

const named = (kind: KeywordKind, lines: string): Skill[] =>
  lines.split('\n').filter((l) => l.trim()).map((l) => {
    const [name, ways] = l.trim().split(': ')
    return { name, kind, aliases: ways?.split(', ') ?? [] }
  })

export const SKILLS: Skill[] = [
  ...S('language', [
    ['JavaScript', 'JS', 'ECMAScript', 'ES6'], ['TypeScript', 'TS'], 'Python', 'Java', ['Go', 'Golang'], 'Rust', ['C++', 'CPP'], ['C#', 'CSharp'], 'C',
    'Kotlin', 'Swift', 'Objective-C', 'Ruby', 'PHP', 'Scala', 'Elixir', 'Erlang', 'Haskell', 'Clojure', 'Dart', 'Lua', 'Perl', 'R',
    'MATLAB', 'Julia', 'Bash', 'PowerShell', 'SQL', ['HTML', 'HTML5'], ['CSS', 'CSS3'], ['Sass', 'SCSS'], 'Solidity', 'Zig', 'OCaml', 'F#',
    ['Visual Basic', 'VB.NET', 'VB', 'VB6'], ['VBScript', 'VB Script', 'VB scripting'], 'COBOL', 'Groovy', 'ABAP', ['PL/SQL', 'PL SQL'], ['T-SQL', 'Transact-SQL'], 'XML', 'JSON'
  ]),
  ...S('framework', [
    ['React', 'React.js', 'ReactJS'], ['React Native'], ['Next.js', 'NextJS'], ['Vue', 'Vue.js', 'VueJS'], ['Nuxt', 'Nuxt.js'], 'Angular', 'Svelte', 'SvelteKit',
    'Remix', 'Astro', ['Solid', 'SolidJS', 'Solid.js'], ['Node.js', 'Node', 'NodeJS'], 'Deno', 'Bun', ['Express', 'Express.js'], 'NestJS', 'Fastify', 'Django', 'Flask', 'FastAPI',
    ['Ruby on Rails', 'Rails'], ['Spring', 'Spring Boot'], ['.NET', 'dotnet', 'Dot Net', 'ASP.NET'], 'Laravel', 'Phoenix', 'Gin', 'Actix', 'Axum', 'Tokio',
    'SwiftUI', 'UIKit', ['Jetpack Compose', 'Compose UI'], 'Flutter', 'Electron', 'Tauri', ['Tailwind', 'Tailwind CSS', 'TailwindCSS'], 'Redux', 'GraphQL',
    ['gRPC'], ['REST', 'RESTful', 'REST APIs', 'REST API', 'RESTful APIs', 'RESTful API', 'Web API', 'Web APIs'], 'WebSockets', 'WebAssembly', ['Three.js'], 'D3', 'jQuery', 'Storybook', 'Webpack', 'Vite',
    'Jest', 'Vitest', 'Cypress', 'Playwright', 'Selenium', 'pytest', 'JUnit', ['Unity'], ['Unreal Engine', 'Unreal'],
    'Hibernate', 'Entity Framework', 'Blazor',
    ['Java EE', 'J2EE', 'JEE', 'Jakarta EE'], ['Servlets', 'Servlet'], 'JSP', 'EJB', 'JPA', 'Struts', 'JSF', ['MVC', 'ASP.NET MVC'], ['ADO.NET'], 'LINQ', 'WCF', 'WPF', ['CodeIgniter', 'Code Igniter'], ['CakePHP', 'Cake PHP'], 'Yii', 'Joomla', 'Bootstrap', ['AJAX'],
    ['Android', 'Android SDK', 'Android development'], ['iOS', 'iOS development', 'iOS SDK'], 'Core Data', 'TestNG', ['Appium'], ['Embedded C'], 'RTOS', 'VLSI', ['Apex'], ['Visualforce'], ['Lightning Web Components', 'LWC', 'Salesforce Lightning']
  ]),
  ...S('cloud', [
    ['AWS', 'Amazon Web Services'], ['GCP', 'Google Cloud', 'Google Cloud Platform'], ['Azure', 'Microsoft Azure'], 'Lambda', ['EC2'], ['S3'], ['ECS'], ['EKS'],
    'CloudFormation', 'Terraform', 'Pulumi', 'Ansible', ['Kubernetes', 'k8s'], 'Docker', 'Helm', 'Istio', 'Serverless', 'Cloudflare', 'Vercel', 'Netlify',
    'Heroku', 'Firebase', 'Supabase', 'Nginx', 'Linux', ['CI/CD', 'CI', 'continuous integration', 'continuous delivery'], ['GitHub Actions'], ['Azure DevOps'], 'Jenkins',
    'CircleCI', 'GitLab', 'ArgoCD', 'Prometheus', 'Grafana', 'Datadog', ['OpenTelemetry', 'OTel'], 'Sentry', 'New Relic', 'Splunk', ['ELK', 'Elastic Stack'],
    ['VMware', 'vSphere', 'ESXi'], 'Hyper-V', 'Citrix', 'OpenShift', 'Puppet', ['Unix', 'HP-UX'], ['Windows Server'], ['Active Directory'], ['cloud computing', 'cloud infrastructure', 'cloud architecture', 'cloud services'],
    ['infrastructure as code', 'IaC'], ['Tomcat', 'Apache Tomcat'], ['WebLogic', 'Oracle WebLogic'], ['WebSphere', 'IBM WebSphere'], ['JBoss', 'WildFly'], ['mainframe', 'mainframes'], 'JCL', 'CICS'
  ]),
  ...S('data', [
    ['PostgreSQL', 'Postgres'], ['SQL Server', 'MSSQL', 'MS SQL'], 'MySQL', 'SQLite', ['MongoDB', 'Mongo'], 'Redis', 'Cassandra', 'DynamoDB', 'Elasticsearch', 'OpenSearch', 'Kafka',
    'RabbitMQ', ['SQS'], 'Snowflake', 'BigQuery', 'Redshift', 'Databricks', ['Spark', 'Apache Spark', 'PySpark'], 'Hadoop', 'Airflow', 'dbt', 'Flink',
    'pandas', 'NumPy', 'Polars', 'Tableau', ['Power BI', 'PowerBI'], 'Looker', ['ETL', 'ELT'], ['data pipelines', 'data pipeline'], ['data warehouse', 'data warehousing'],
    'ClickHouse', 'Neo4j', 'Prisma', ['ORM'], ['NoSQL', 'No-SQL', 'non-relational databases', 'non-relational database'], 'Excel',
    'DB2', ['Sybase', 'Sybase ASE', 'SAP ASE'], ['TIBCO'], 'Pega', 'DataStage', ['SAP BusinessObjects', 'Business Objects', 'BusinessObjects'],
    'Teradata', 'Informatica', 'SSIS', 'SSRS', 'Crystal Reports', 'Cognos', 'Hive', 'MariaDB'
  ]),
  ...S('ai', [
    ['machine learning', 'ML'], ['deep learning'], ['PyTorch'], ['TensorFlow'], 'Keras', ['scikit-learn', 'sklearn'], ['LLM', 'LLMs', 'large language models'],
    ['RAG', 'retrieval-augmented generation'], ['embeddings'], ['vector database', 'vector databases', 'vector DB'], ['prompt engineering'], ['fine-tuning', 'fine tuning'],
    ['NLP', 'natural language processing'], ['computer vision'], 'LangChain', 'LlamaIndex', ['Hugging Face', 'HuggingFace'], ['OpenAI'], ['Anthropic'],
    ['MLOps'], ['AI agents', 'LLM agents', 'autonomous agents', 'agentic'], ['generative AI', 'GenAI'], 'XGBoost', ['evals', 'LLM evaluation', 'model evaluation'], 'Jupyter', 'CUDA',
    ['AI tools', 'ChatGPT', 'GitHub Copilot', 'Microsoft Copilot']
  ]),
  ...S('tool', [
    'Git', 'GitHub', 'Jira', 'Confluence', 'Figma', 'Sketch', 'Notion', 'Postman', 'Xcode', ['Android Studio'], ['VS Code'], 'Bazel', 'Gradle', 'Maven',
    ['npm'], 'Yarn', 'pnpm', 'fastlane', ['TestFlight'], ['App Store'], ['Google Play'], 'Stripe', 'Twilio', ['Salesforce', 'SFDC', 'Salesforce.com'], 'HubSpot', 'Segment', 'Amplitude',
    'Mixpanel', ['Google Analytics', 'GA4'], 'Webflow', ['WordPress', 'Word Press'], 'Shopify',
    'Zustand', ['ServiceNow', 'Service Now'], 'Bitbucket', 'Visual Studio', 'Power Automate', 'Power Apps', 'Swagger', 'SonarQube', 'MuleSoft', 'Okta', 'Intune', 'SCCM', 'Wireshark', ['Cisco', 'Cisco Meraki'], 'JMeter', ['LoadRunner', 'Load Runner']
  ]),
  ...S('practice', [
    ['microservices', 'microservice'], ['distributed systems'], ['system design'], ['API design'], ['event-driven', 'event driven'], ['TDD', 'test-driven development'],
    ['unit testing', 'unit tests'], ['integration testing', 'integration tests'], ['code review', 'code reviews'], ['Agile', 'agile', 'AGILE'], ['Scrum'], ['Kanban'],
    ['DevOps'], ['SRE', 'site reliability'], ['observability'], ['monitoring'], ['incident response', 'on-call'], ['security'], ['OAuth', 'OAuth2'], ['SSO'],
    ['accessibility', 'a11y', 'WCAG'], ['performance optimization', 'performance tuning'], ['caching'], ['scalability', 'scalable'], ['high availability'],
    ['A/B testing', 'A/B tests', 'A/B test', 'experimentation'], ['data modeling'], ['design systems', 'design system'], ['responsive design', 'responsive interfaces', 'responsive layouts'], ['SEO', 'search engine optimization', 'search engine optimisation', 'on-page SEO', 'off-page SEO', 'link building'], ['mobile development', 'mobile app development', 'mobile application development', 'mobile applications development', 'mobile applications'], ['web services', 'web service', 'SOAP web services', 'RESTful web services'], ['SOAP'], ['SOA', 'service-oriented architecture', 'service oriented architecture'],
    ['object-oriented programming', 'OOP', 'OOPS', 'OOPs', 'object-oriented design', 'object-oriented', 'OO programming', 'OO design', 'OO concepts', 'OO principles', 'OO languages', 'OO development', 'OO analysis', 'OOAD'], ['functional programming'], ['data structures'], ['algorithms'], ['concurrency'], ['multithreading'],
    ['mentoring', 'mentorship'], ['technical leadership'], ['stakeholder management'], ['cross-functional'], ['product management'], ['user research', 'user interviews'], ['usability testing', 'usability tests'],
    ['UX', 'user experience'], ['UI design', 'user interface design', 'UI/UX design', 'UI/UX'], ['prototyping'], ['documentation'], ['communication'], ['state management'], ['end-to-end testing', 'end-to-end tests', 'E2E tests', 'E2E testing'],
    ['software development', 'software engineering', 'application development'], ['web development'], ['full-stack development', 'full-stack'], ['front-end development', 'frontend', 'front-end', 'front-end developer', 'front-end engineer', 'UI development', 'UI developer'],
    ['back-end development', 'backend', 'back-end', 'back-end developer', 'back-end engineer'], ['SDLC', 'software development life cycle', 'software development lifecycle'], ['computer science'], ['design patterns'], ['scripting'], ['shell scripting', 'shell scripts', 'shell script'], ['version control', 'source control'],
    ['debugging'], ['configuration management'], ['software architecture', 'solution architecture', 'system architecture'], ['production support', 'application support'], ['performance testing', 'load testing'], ['big data'], ['stored procedures', 'stored procedure'], ['software testing', 'test plans', 'test cases', 'manual testing', 'regression testing', 'functional testing', 'QA testing', 'UAT', 'user acceptance testing'], ['test automation', 'automated testing', 'automated tests', 'automation testing', 'QA automation'],
    ['system administration', 'systems administration', 'system administrator', 'systems administrator', 'group policy', 'server administration'], ['TCP/IP'], ['LAN/WAN', 'LAN', 'WAN'], ['routing and switching'], ['network administration', 'network infrastructure', 'network engineering', 'network administrator', 'computer networking', 'computer networks', 'network configuration', 'networking'],
    ['network security'], ['firewalls', 'firewall'], ['VPN', 'VPNs'], ['DNS'], ['DHCP'], ['virtualization'], ['operating systems'], ['Windows', 'Microsoft Windows'], ['macOS', 'Mac OS'], ['hardware troubleshooting', 'computer hardware', 'PC repair', 'hardware support'],
    ['cybersecurity', 'cyber security'], ['information security', 'InfoSec'], ['penetration testing', 'pen testing'], ['vulnerability management', 'vulnerability assessment', 'vulnerability assessments'], ['SIEM'], ['identity and access management', 'IAM', 'identity management'], ['encryption'],
    ['disaster recovery'], ['business continuity'], ['backups', 'backup and recovery'], ['database administration', 'database management', 'database administrator'], ['relational databases', 'relational database', 'RDBMS'], ['database design', 'schema design'],
    ['data science'], ['data engineering'], ['data governance'], ['data quality'], ['data migration'], ['data integration'], ['data mining'], ['IoT', 'Internet of Things'], ['blockchain'], ['ITSM', 'IT service management'], ['incident management'], ['problem management']
  ]),
  ...named('credential', CREDENTIALS),
  // Outside engineering. Kept apart, so the score doesn't count them as technologies.
  ...named('program', PROGRAMS),
  ...named('field', EVERYDAY)
]

export interface Keyword {
  name: string
  kind: KeywordKind
  required: boolean
  mentions: number
  alternatives?: string[]
  /** Acronyms such as ICU or QTS match case-sensitively, so “SEND” is not “send”. */
  exact?: boolean
  /** The post's own word, where it says it differently: "cashier" for point of sale. */
  as?: string
}

export interface KeywordMatch extends Keyword {
  found: boolean
  hits: number
  /** Another skill that shows this one: Git shows version control. */
  coveredBy?: string
  /** What the resume says that shows it without naming it. */
  said?: string
}

export interface JobMatch {
  keywords: KeywordMatch[]
  score: number
  years: string[]
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Who does the hiring, and how an application goes: not a skill the job asks for. */
const RECRUITERS = '(?!,\\s+(?:inc|llc|ltd)\\b|\\s+(?:and\\s+staffing\\s+)?(?:service\\b|rate\\b|range|leader|needs|counsel|contract|procedures|website|page|portal|job\\s+type|may\\s+be|offers|north\\s+america|process|notice|notification|drive|rally|advertisement|team|partner|department|fraud|scam|firm|compan|agenc|solutions|services|incentive|bonus|fees|privacy|contact|pvt|private|consultancy|and\\s+management\\s+consult|office|assistant|relocation|at\\b|related\\s+questions|has\\s+been\\b|engages\\b|(?:&|and)\\s+(?:solutions|consulting)\\b|for\\s+(?:this|an?|team)\\b)|(?:,|\\s+and/or)\\s+(?:relocation|retention))'
/** A training somebody goes through, or is given, is not one they run. */
const GIVEN = '\\b(?:our|your|paid|access to|complet\\w*|attend\\w*|participat\\w*|graduat\\w*|receiv\\w*|undergo\\w*|enroll\\w*|accredited|approved|offers?|during|applicants?|occupying|we (?:also )?(?:provide|have|host)|benefit from|kick off|join|on-demand|award-winning|after)\\b[^.;:]{0,60}'
/** Unless they made it: "designed our training program". */
const MADE =
  '(?<!\\bwith\\s)\\b(?:(?:design|develop|deliver|implement|launch|start|expand|head|build|rebuild|run|lead|oversee)(?:s|ed|n?ing)?|(?:creat|improv|manag|coordinat|updat|writ)(?:e|es|ed|ing)|built|rebuilt|led|ran|wrote|oversaw|grew)(?:\\s(?!(?:with|in|through|by|your|for|during|on)\\b)[\\w-]+){0,4}\\s'
const NOT_GIVEN = `(?:(?<=${MADE})|(?<!${GIVEN}))`
const FOUND_ON = '(?<!\\b(?:alternate online|one of the|published by|provided by|your\\s(?:profile|resume|cv)\\s(?:on|in|from|at)(?:\\s(?:the|a|our))?|found on|seen on)\\s)'
/** People who are looked after rather than led. */
const CARED_FOR = '(?!\\s+(?:(?:the|all|and\\s+\\w+)\\s+)?(?:students?(?!\\s+(?:workers?|assistants?|employees?|staff|ambassadors|interns?))|children|kids|pupils|youth|swimmers|campers|inmates|patients|clients|recess|lunch\\w*|play\\w*)\\b)'
/** "We are an ISO 9001:2008 certified company" is about them. */
const CERTIFIED: [string, string] = ['(?<!\\b(?:(?:is|are|an?)\\s(?=.{0,80}\\b(?:certified|company|firm|organi[sz]ation)\\b)|certified\\s(?:to|for|in|as per)\\s(?:the\\s)?))', '(?!\\s?(?:[:-]\\s?\\d{4})?\\s*(?:(?:&|and|,)\\s*[\\w :.-]{0,30}?)?(?:QMS\\s+)?-?\\s*(?:certified|accredited)\\b)']
/** Context that turns a name into an ordinary phrase: "Go-to-market", "Series C", "C-suite", "Phoenix, AZ", "maternity leave". */
const NOT: Record<string, [before: string, after: string]> = {
  Go: ['', '(?![\\s-]+(?:to[\\s-]+market|the|above|beyond|live|getter|ahead|further|out|home|back)\\b)'],
  C: ['(?<!(?:Series|Grade|Class|Vitamin|Hepatitis|Type|Section|Part|Level)\\s|\\d/|[A-Z*]-)', '(?!-|\\s+or\\s+(?:above|higher|better))'],
  R: ['', '(?!-)'],
  // Travel agents book groups on a GIT, HP sold a UX of its own, and a switch has nodes too.
  Git: ['(?<!\\bFIT\\s?(?:&|and|/|,)\\s?)', '(?!\\s+(?:division|tours?|packages?|travel))'],
  UX: ['(?<!\\bHP[-\\s/]?)', ''],
  Node: ['', '(?!\\s+Manager)'],
  Vue: ['(?<!\\bPearson\\s?)', '(?!\\s+(?:cinema|test|cent))'],
  'ISO 9001': CERTIFIED,
  'ISO 13485': CERTIFIED,
  AS9100: CERTIFIED,
  React: ['(?<!\\b(?:to|and|or|they|you|we|others|people|who)\\s)', '(?!\\s+(?:to|quickly|appropriately|positively|well|calmly|in|under|effectively|promptly|swiftly|immediately|properly|rapidly|with)\\b)'],
  TS: ['', '(?!\\s*/\\s*SCI|\\s+(?:SCI|clearance|with)\\b)'],
  // "Electrical Engineer IV", "ladder II-IV", "level IV trauma": a number, unless what goes into the vein is named.
  IV: ['(?<!\\b(?:[Ll]evel|[Tt]ype|[Pp]hase|[Pp]art|[Cc]lass|[Tt]itle|[Tt]ier|[Gg]rade|[Ss]tage|[Ss]chedule|I{1,3}\\s?(?:[-–/,&]|to|and|or))\\s?)(?:(?<!\\b[A-Z][A-Za-z.]*\\s)|(?=IV\\s+(?:[Tt]herap|[Ff]luid|[Mm]ed|[Pp]ush|[Dd]rip|[Ii]n[sfj]|[Pp]ump|[Ll]ine|[Aa]ccess|[Ss]tart|[Aa]ntibiotic|[Cc]ert|[Cc]ath|[Pp]lace|[Aa]dm|[Ll]ab\\b|[Tt]eam|[Ss]olution|[Dd]rug|[Ss]kill|[Rr]oom|[Cc]ompound|[Hh]ydrat|[Ss]ets?\\b|[Bb]ag)))', '(?!\\s+sedation|(?<=^\\W*IV)[.):])'],
  firmware: ['', '(?!\\s+(?:upgrades?|updates?|patch\\w*|versions?))'],
  animation: ['(?<!\\bCore\\s)', ''],
  donors: ['(?<!\\b(?:organ|blood|living|tissue|kidney|plasma|cell|egg|sperm|milk)\\s)', ''],
  // A doctor writes them, a pharmacy fills them.
  prescriptions: ['(?<!\\b(?:writ\\w+|issu\\w+|sign\\w*)\\s)', ''],
  // Said of the place, or of a contract somebody else made.
  'income tax': ['(?<!\\bno\\s(?:(?:state|local|personal)\\s)?)', ''],
  'collective bargaining': ['', '(?![\\s-]+(?:agreements?|units?|contracts?|representat\\w+)\\b)'],
  // What an agency does for you, and what a power supply has.
  negotiate: ['(?<!\\b(?:we|for you|your interview)\\b[^.;]{0,60})', ''],
  budgets: ['(?<!\\b(?:power|link|error|timing|weight|thermal|latency|noise|mass)\\s)', ''],
  // Data are cleaned as well, and disks.
  cleaning: ['(?<!\\bdata\\s)', '(?!\\s+up\\s+(?:[\\w-]+\\s+){0,3}(?:data|code|files|records|initiatives|backlog|issues)\\b)'],
  custodial: ['', '(?!\\s+(?:money|platforms?|accounts?|banks?|parents?|assets?|relationships?)\\b)'],
  sanitizing: ['', '(?![^.;]{0,50}\\b(?:hardware|media|hard drives?|disks?)\\b)'],
  construction: ['(?<!\\b(?:portfolio|index|claim|scale|test|model|curve|graph|query|sentence)\\s)', ''],
  packaging: ['(?<!\\b(?:Debian|software|Python|Linux|rpm|compensation|financial|loan|credit)\\s)', '(?!\\s+(?:and\\s+implementation|software)\\b)'],
  payment: ['', '(?!\\s+terms)'],
  'resource management': ['(?<!\\bhuman\\s)', ''],
  commissioning: ['', '(?!\\s+articles?)'],
  // A company's own, a clinic at work, a party, an answer you will not get.
  'balance sheet': ['(?<!\\b(?:strong|solid|healthy|robust|our)\\s)', ''],
  'primary care': ['(?<!\\bon-?site\\s)', ''],
  reception: ['(?<!\\b(?:friendly|warm|networking|welcome|wedding|cocktail|evening)\\s)', ''],
  correspondence: ['(?<!\\bany other\\s)', ''],
  'patient care': ['(?<!\\b(?:improv|enhanc|advanc|transform|elevat|revolutioni[sz]|impact|better)\\w*\\s(?:the\\s(?:quality|delivery)\\sof\\s)?)', ''],
  'user experience': ['(?<!\\bgeneral\\s)', ''],
  'care plans': ['(?<!\\b(?:dependent|child|managed|health)\\s)', ''],
  'care plan': ['(?<!\\b(?:dependent|child|managed|health)\\s)', ''],
  charting: ['', '(?!\\s+(?:new|your|the|our|a|their)\\s+(?:own\\s+)?(?:paths?|course|way|future|career))'],
  inventory: ['', '(?!\\s+of\\s+(?:all\\s+)?(?:the\\s+)?(?:duties|responsibilit|skills|tasks|qualification))'],
  'front-end': ['', '(?!\\s+(?:loaders?|cashiers?|ASIC|RTL|escalations?)\\b)'],
  'back-end': ['', '(?!\\s+(?:executives?|office|operations?|(?:data )?entr(?:y|ies)|process|team leader|work)\\b)'],
  curriculum: ['(?<!\\b(?:related|arts|accredited)\\s)', '(?!\\s+vitae)'],
  // Of courts, visas, organs, networks and helping hands.
  complaints: ['(?<!\\b(?:draft\\w*|serv(?:e|es|ing))\\s(?:[\\w-]+\\s)?)', '(?!,?\\s+(?:answers|motions)\\b)'],
  admissions: ['(?<!\\brequests? for\\s)', ''],
  procurement: ['(?<!\\b(?:organ|tissue|blood|eye)\\s)', ''],
  'loss prevention': ['(?<!\\bdata\\s)', ''],
  lending: ['', '(?!\\s+(?:a\\s+)?(?:helping\\s+)?(?:hand|support|ear)\\b)'],
  reconcile: ['', '(?!\\s+(?:conflict|difference|competing|diverg|opposing))'],
  // Tested by a laboratory of that name.
  ETL: ['', '(?!\\s+(?:certif|list|mark))'],
  'J.D.': ['', '(?!\\s+Power)'],
  SAP: ['(?<!\\bSCI\\s?(?:and|/|,|with|\\+)\\s?)', '(?!\\s+eligib|\\s*/\\s*SAR\\b)'],
  agile: ['(?<!\\b(?:stay\\w*|remain\\w*|be|being)\\s)', ''],
  // What somebody knows, not the articles they write.
  'knowledge base': ['(?<!\\b(?:possess\\w*|strong|solid|broad|deep|excellent|current|own|your|their|general|clinical|technical|working)\\s(?:the\\s)?)', '(?!\\s+(?:(?:on|in|of)\\s+(?!known|articles?|common|support|solutions)|and\\s+skill))'],
  // An open vein is patent too.
  patent: ['', '(?!\\s+(?:saline|airway|IV|lines?|lock|leather|ductus)\\b)'],
  'foster care': ['(?<!\\bAdult\\s)', ''],
  permits: ['(?<!\\bwork\\s)', ''],
  brochures: ["(?<!\\bInvestigator'?s?'?\\s)", ''],
  // Hotels write it into every job, down to the laundry.
  profitability: ['(?<!\\bservice and financial\\s)', ''],
  // Among recruiters it is people who are sourced.
  sourcing: ['(?<!\\b(?:staffing|recruit\\w*|interview\\w*|hiring|candidates?|talent|screening|selection),?\\s(?:and\\s)?)', '(?!,?\\s+(?:and\\s+)?(?:interview|screen|recruit|hir(?:e|ing)|candidate|talent|onboard|select|profiles?|resumes?|applicants?|images?|photos?|stories|content))'],
  // A grade of the same certificate: "IAT Level II or IAM Level II".
  IAM: ['(?<!\\bIAT[^.;:]{0,25})', '(?!\\s+(?:Level|I{1,3})\\b)'],
  Excel: ['(?<!\\b(?:commit\\w*|desire|drive|passion|ability|striv\\w+|opportunit\\w+|urge|zeal|will|hunger|aim\\w*|determin\\w*|motivat\\w*)\\s(?:and\\s\\w+\\s)?to\\s)', '(?!\\s+(?:in|at|as|under|when)\\b)'],
  Word: ['(?<!\\bSocial\\s)', '(?!\\s+(?:of|for|press)\\b)'],
  Express: ['(?<!American\\s)', '(?!\\s+(?:interest|your|their|ideas|written|permission|lane|delivery|shipping|checkout)\\b)'],
  Solid: ['', '(?!\\s+(?!and\\b|or\\b)[A-Za-z])'],
  Segment: ['', '(?!\\s+(?:customers|audiences?|users|lists?|data|the)\\b)'],
  Sketch: ['', '(?!\\s+(?:ideas|concepts|designs|plans|layouts|out)\\b)'],
  Swift: ['', '(?!\\s+(?:response|action|resolution|service|and\\s+accurate)\\b)'],
  Phoenix: ['', '(?!,?\\s+(?:AZ|Arizona)\\b)'],
  Spring: ['', '(?!\\s+(?:(?:19|20)\\d\\d|semester|term|internship|break|quarter|season|into)\\b)'],
  AWS: ['', '(?!\\s+D\\d)'],
  'No-SQL': ['', '(?!\\s+(?:is|required|needed|skills?|knowledge|experience)\\b)'],
  // "…, PhD, RN" signs a quote, and an RN program is a school.
  RN: ['(?<!\\bPhD,?\\s)', '(?!\\s+(?:programs?|students?|schools?)\\b)'],
  // Where someone worked is not what they are.
  CPA: ['', '(?![\\s-]+(?:firms?|offices?|accredited)\\b)'],
  CA: ['', '(?!\\s+(?:firms?|offices?|articleship|articled|intern|trainee|aspirant|dropout)\\b)'],
  LEED: ['', '(?!\\s+certified\\s+(?:facilit|building|office|space|project))'],
  Snowflake: ['', '(?!\\s+schemas?\\b)'],
  Confluence: ['', '(?!\\s+of\\b)'],
  // Prudential plc is a company.
  plc: ['(?<![A-Z&][\\w&]*,?\\s)', ''],
  // A degree, or the system of one office.
  MIS: ['(?<!\\b(?:science|CIS|CS|IS|IT|engineering|technology|systems|business|finance|accounting|degree in|OR)[\\s,/(]{1,3})', '(?!,?\\s+(?:or|degree|department|supply)\\b)'],
  // Where the recruiter found you, and where the ad stands.
  'job boards': [FOUND_ON, ''],
  'job portals': [FOUND_ON, ''],
  'job portal': [FOUND_ON, ''],
  Naukri: [FOUND_ON, ''],
  'Naukri.com': [FOUND_ON, ''],
  // Kinds of work as Naukri lists them, on the page of every such job.
  'company secretary': ['(?<!\\bTax\\s?,\\s?)', ''],
  // "On the payroll of Acme Services", "currently on whose payroll", "payroll company": who pays the contractor.
  payroll: ['(?:(?<!\\b(?:(?:3rd|third) party|on|under)\\s(?:[\\w.&\'-]+\\s){0,6})|(?=payroll\\s+(?:process|system|software|admin|tax|run|function|report|account|and|issue|matter|quer)))', '(?!\\s+compan(?:y|ies)\\b)'],
  // "Download PPT" is a button on the page.
  PPT: ['(?<!\\bDownload\\s)', ''],
  'RESTful API': ['', '(?!\\s+design\\b)'],
  // The people, not the work.
  QA: ['(?<!\\b(?:notify|by|inform|alert|between|from|dev(?:elopment)?(?:\\s?(?:,|and|&|/))?)\\s)', '(?!\\s+(?:teams?|personnel|department|staff|servers?|environments?|of)\\b)'],
  QC: ['(?<!\\b(?:notify|by|inform|servicing)\\s)', '(?!\\s+(?:teams?|personnel|department|staff|vendors?|associates?|group|lab(?:oratory)?)\\b)'],
  VLSI: ['(?<!\\bEDA\\s?,\\s?)', ''],
  // What runs a Cisco router.
  iOS: ['(?<!\\bCisco(?:\\s\\w+)?\\s|\\bX[ER]-)', '(?![\\s-]?X[ER]\\b|\\s?[,/]\\s?(?:NX|ASA|Jun))'],
  'joining formalities': ['(?<!\\byour\\s)', ''],
  'import/export': ['(?<!\\b(?:data|snapshot|bulk|file|database|CSV|Excel),?\\s)', ''],
  'industrial relations': ['(?<!\\bdepartment of )', ''],
  // A nurse's notes, a birth, a freight load and a stock broker.
  SOAP: ['', '(?!\\s+(?:notes?|chart\\w*|format|documentation|method)\\b)'],
  induction: ['(?<!\\blabou?r )', '(?!\\s+of\\s+(?:pregnancy|labou?r|an?esthesia)\\b)'],
  tendering: ['', '(?!\\s+(?:trucks?|loads?|freight|shipments?|carriers?)\\b)'],
  dealers: ['(?<!\\bbroker[- ])', ''],
  vitals: ['(?<!Web\\s)', ''],
  'safety rules': ['(?<!food\\s)', ''],
  'safety procedures': ['(?<!food\\s)', ''],
  'safety standards': ['(?<!food\\s)', ''],
  'safety regulations': ['(?<!food\\s)', ''],
  hiring: ["(?<!\\b(?:were|now|upon|during|are|is|currently|actively|immediately|be|urgently|urgent|mega|immediate|the|our|this|when|at|by|unique|committed to|mode of)\\s|'re\\s)", '(?!\\s+(?:(?!of\\b|and\\b|the\\b)[^\\s,;:]+\\s+){0,4}(?:professionals?|developers?|engineers?|executives?|freshers?|consultants?|candidates?)\\b)(?!\\s+(?:with\\b|in\\s+(?:top|mnc)|departments?|environment|location|rate\\b|leader|needs|ordinance|fast\\b|candidates with|agency\\b|awards?\\b|and\\s+promotion|manager|process|team|range|event|bonus|requirement|an?\\b|now\\b|immediately|salary|pay|preference|decision|practice|polic|authority|contingent|incentive|guideline|flexibilit|compan|job|experienced|path)|(?<!\\b(?:led|leads?|manag(?:e|es|ed|ing)|handl(?:e|es|ed|ing)|owns?|owned|ran|runs?|overs(?:aw|ees?|eeing))\\s(?:\\w+\\s){0,2}hiring|\\b(?:of|in|all|bulk|campus)\\shiring)\\s+for\\b)'],
  recruiting: ['(?<!\\b(?:is|are|now|currently|actively|our|during|world of|committed to|speciali[sz]\\w+ in(?: [\\w&-]+){0,6})\\s)', RECRUITERS],
  recruitment: ['(?<!\\bHR/|\\b(?:our|this|during|world of|speciali[sz]\\w+ in(?: [\\w&-]+){0,6})\\s)', RECRUITERS],
  recruit: ['(?<!\\b(?:we|seeks? to|seeking to|looking to|hoping to|policy(?: is)? to)\\s)', '(?!\\s+(?:(?:new|more)\\s+)?(?:guests|customers|clients)\\b)'],
  // "Preferred at hire, but we will train."
  'hire * train': ['(?<!\\b(?:at|upon|on|after|of|new)\\s)', ''],
  'talent acquisition': ['(?<!\\b(?:contact|by|through an?|through the|our)\\s)', RECRUITERS],
  investigate: ['', '(?!\\s+(?:and\\s+\\w+\\s+)?(?:\\w+\\s+)?(?:bugs?|issues?|problems?|errors?|defects?|outages?|alerts?|incidents?|performance|new|emerging|how|ways)\\b)'],
  maternity: ['', '(?!\\s+(?:leave|pay|benefit|cover))'],
  prescription: ['(?<!\\boptical\\s)', '(?!\\s+(?:drug|cover|plan|benefit|insurance|glasses|eyewear|discount|medicines|laborator|terminology|lens))'],
  concrete: ['', '(?!\\s+(?:examples?|plans?|results?|ideas?|steps?|goals?|evidence|actions?)\\b)'],
  'mental health': ['(?<!\\b(?:your|office of|department of|virtual)\\s)', '(?!\\s+(?:days?|benefits?|resources|support|coverage|and wellness))'],
  loans: ['(?<!\\bstudent\\s)', '(?!\\s+(?:forgiveness|repayment|assistance))'],
  // Papers go into a cabinet, returns to the tax office and suits to a court.
  makeup: ['', '(?!\\s+of\\b)'],
  // "Ready for the Workday."
  Workday: ['(?:(?<!\\b(?:the|every|each|a|your|next|full|long|busy|typical)\\s)|(?=Workday\\s+(?:system|platform|HCM|HRIS|software|module|financ|report|tool|config)))', ''],
  // A database of equipment, and ad mediation.
  'maintain equipment': ['', '(?!\\s+(?:database|records?|logs?|lists?|inventor|files|documentation|in\\s+stock))'],
  networking: ['(?<!\\b(?:social|professional|business|sales|peer|personal) )', '(?!\\s+(?:events?|skills|opportunit\\w+|groups?|functions?|meetings?|with|and (?:relationship|building|prospecting|sales|referral)))'],
  mediation: ['', '(?!\\s+(?:platforms?|sdk|layers?|networks?|tools?|servers?)\\b)'],
  // What a page has to work on.
  'operating systems': ['(?<!\\b(?:browsers?|devices?|platforms?|resolutions?)\\b[^.;:]{0,40})', ''],
  // "BE / B.Tech / MCA / CA / ICWA": any of these degrees will do.
  ICWA: ['(?<!\\b(?:B\\.?E|B\\.?Tech|M\\.?Tech|MCA|BCA)\\b[^.;:]{0,40})', ''],
  filing: ['(?<!\\b(?:GST|TDS|ITR|tax|returns?|patent|court|legal|claims?|ROC|regulatory|SEC|BLA|NDA|IND|510k|AES|PCT|foreign|e)[\\s-])', '(?!\\s+(?:an?\\s+(?:complaint|charge|claim|grievance|lawsuit)|date|period|deadline|status|suspicious|SARs?|fees?|forms?|cabinets?|via\\s+PACER|in\\s+(?:state|federal)|applications\\s+and)\\b|\\s+(?:of\\s+)?(?:[\\w&/]+\\s+){0,3}(?:returns?|tax(?:es)?|claims?|patents?|lawsuits?|motions?|suits?|appeals?|GST|TDS|ITR)\\b)'],
  budget: ['(?<!\\bopen\\s)', '(?!\\s*[:–-]+\\s*(?:open|best|as per|no bar)|\\s*[:–-]*\\s*(?:up\\s?to\\s*)?(?:(?:rs|inr)\\b\\.?\\s*|₹\\s*)?\\d)'],
  retail: ['', '(?!\\s+(?:discount|partner|price|perk))'],
  catering: ['', '(?!\\s+to\\b)'],
  assembling: ['', '(?!\\s+(?:contract|document|information|data|report|material|packet|file|team|proposal|binder|the team))'],
  'full-stack': ['', '(?!\\s+(?:technology services|capabilit|services|talent|solutions))'],
  security: ['(?<!\\b(?:national|global|homeland|social|job|food|financial|economic)\\s)', '(?!\\s+(?:threats|deposit|guards?|officers?|clearance)\\b)'],
  // Being supervised is not leading a team, and the company's own discretion is no secret to keep.
  supervision: ['(?<!\\b(?:under|without|minimal|minimum|little|limited|less|no|low|reduced|moderate|close)\\b[^.;:,]{0,45}|\\b(?:needs?|need for|receiv\\w+|attend\\w*|degree of|level of)(?:\\s\\w+)?\\s|\\b(?:to|from|by|your|with|with (?:general|direct|some|proper|adequate|appropriate|the))\\s)', '(?!\\s+(?:meetings?|as\\s+needed|hours|required)\\b)'],
  supervisory: [
    '(?<!\\b(?:no|non|without|not have(?: any)?|not include)\\b[^.;:,]{0,20}|\\bpeer and\\s)',
    '(?!\\s+(?:physician|personnel|staff|chain|review|feedback|assistance|relationships?)\\b|\\s+(?:responsibilit\\w+|dut\\w+|authority|role)\\s*(?:\\([^)]*\\)\\s*)?(?:[:–-]\\s*)?(?:none|n/?a|not?|this\\s+(?:position|job|role)\\s+(?:has|does|is)\\s+not?)\\b|(?<=^\\W*supervisory)(?:\\s+(?:responsibilit\\w+|dut\\w+))?(?:\\s*\\([^)]*\\))?\\W*$)'
  ],
  supervise: ['', CARED_FOR],
  supervises: ['', CARED_FOR],
  supervising: ['(?<!\\b(?:by|to|with|from|for)\\s(?:the|an?|your|their|our)\\s)', `(?!\\s+(?:physician|attorney|engineer|pharmacist|provider|therapist|dentist|clinician|agent|architect|veterinarian|analyst|(?:occupational|physical|speech)\\s+therapist|OT|PT|SLP|RN|registered\\s+nurse)\\b)${CARED_FOR}`],
  supervised: ["(?<!\\b(?:be|is|are|was|were|being|been|closely|directly|under|of|employees|activities|functions|operations|accredited|completed?)\\s)", '(?!\\s+(?:by|learning|practice|clinical|experience|employment|visits?|play|hands|field\\w*|hours|machine|practicum|internship|training)\\b)'],
  discretion: ["(?<!\\b(?:sole|own|independent|absolute|full|the|at|their|its|our|your|company|managements?|managers?)\\s|[a-z]'s?\\s|\\bjudge?ment\\s(?:and|or)\\s)", '(?!\\s+(?:of|to|as\\s+to|is\\s+advised|judge?ment|and\\s+(?:\\w+\\s+)?judge?ment)\\b)'],
  confidential: ['', '(?!\\s+(?:hiring|conversation|consideration|inquir|discussion|chat|services\\s+you|financial\\s+disclosure|search|career|(?:client|company|employer)\\W*$)|(?<=^\\W*confidential)\\W*$)'],
  // Growing the team, not growing with it.
  'training program': [NOT_GIVEN, '(?!\\s*:|\\s+(?:that\\s+provides|led\\s+by|required|preferred|position)\\b|(?<=^\\W*(?:(?:on-?going|advanced|leadership|management|structured?|job|formal|individual|extensive|comprehensive|company|internal)\\s){0,3}training\\sprogram)\\W*$)'],
  'training programs': [NOT_GIVEN, '(?!\\s*:|(?<=^\\W*(?:(?:on-?going|advanced|leadership|management|structured?|job|formal|extensive|comprehensive|company|internal)\\s){0,3}training\\sprograms)\\W*$)'],
  'learning and development': ['(?<!\\b(?:your|our|their|own|ongoing|continuous|culture of|focus on|access to|benefits and|support)\\s)', '(?!\\s+(?:opportunit|support|funds?|budget|stipend|allowance|resources|to\\s+(?:support|grow|help))|\\s*:|\\s+by\\s+(?:supporting|providing))'],
  'staff development': ['(?<!\\b(?:participat\\w*|attend\\w*|engag\\w*)\\b[^.;:]{0,50})', ''],
  'employee development': ['(?<!\\b(?:participat\\w*|attend\\w*|engag\\w*)\\b[^.;:]{0,50})', ''],
  mentorship: [`(?:(?<=${MADE})|(?<!\\b(?:great|our|your|structured|direct|heavy|hands-on|personali[sz]ed|access to|openness to|opportunit\\w+ (?:for|to)|benefit from|backed by)\\s(?:\\w+\\s)?|\\b(?:receiv\\w*|participate in|offer you|give you|career growth)\\b[^.;:]{0,60}))`, "(?!\\s+(?:opportunit|and\\s+(?:CE|professional|exposure)\\b|to\\s+support\\s+you|from\\s+an?\\b|at\\s+one)|\\s*:|(?<=^\\W*(?:\\w+\\s)?mentorship)\\s+programs?\\W*$)"],
  mentoring: ['(?<!\\b(?:receiv\\w*|our)\\s(?:the\\s|a\\s|formal\\s)?)', ''],
  scheduling: ['(?<!\\b(?:flexible|flexibility (?:in|of|with)|self|required by)[\\s-])', '(?!\\s+(?:flexibility|preferences|options)\\b|(?<=^\\W*scheduling)\\s+requirements\\b)'],
  'work schedules': ['(?<!\\b(?:to|flexible|custom|alternat\\w+|different|various|their|your|disrupted|varied|varying|rotating|depending on|irregular|compressed|hybrid|other|shifts and)\\s)', '(?!\\s+as\\s+assigned)'],
  'lead * team': ['(?<!\\b(?:an?|the|our|new|experienced|qualified|team|shift|project|sales|support|tech|technical|store|department|office|clinical|practice|section|crew|line|group)\\s)', ''],
  'manage accounts': ['', '(?!\\s+(?:payable|receivable))'],
  'managing accounts': ['', '(?!\\s+(?:payable|receivable))'],
  'performance improvement': ['', '(?!\\s+(?:plans?|notices?|action)\\b|/fire)'],
  'event management': ['(?<!\\binformation\\s(?:(?:and|&)\\s)?)', ''],
  'resource planning': ['(?<!\\benterprise\\s)', ''],
  picking: ['', '(?!\\s+(?:up|out)\\b)'],
  'receive deliveries': ['', '(?!\\s+right\\s+away)'],
  warehousing: ['(?<!\\bdata\\s)', ''],
  shrink: ['', '(?![\\s-]*(?:wrap|film|sleeve|tub|fit))'],
  tickets: ['(?<!\\b(?:no|speeding|traffic|parking|event|movie|season|theat(?:er|re)|picking|pick|load|loading|sales?|sale of|sells?|selling|sold|order|delivery|receiving|comp|tray|proper|identification|sporting|concert|show|airline|air|train|lottery|raffle|discount(?:ed)?|kitchen|food|repair)\\s)', ''],
  ticketing: ['(?<!\\bre-|\\b(?:baggage|markdowns),?\\s|\\bpremier\\s)', '(?!,?\\s+(?:sensor|check|and\\s+(?:boarding|sponsorship)))'],
  CI: ['', '(?!\\)?\\s*-?\\s*(?:[Pp]oly|[Ff]ull)|\\)?\\s+(?:parameters|activities|and\\s+Process|team\\s+(?:tools|functions)))'],
  collections: ['(?<!\\b(?:current|latest|rare|records,|spring|summer|fall|winter|data|specimens?|samples?|site|art|library|museum|trash|waste|refuse|garbage|post|blood|fashion|product|seasonal|new|special|toll|intelligence|support to)\\s)', ''],
  counseling: ['(?<!\\b(?:free|written|corrective|disciplinary|benefits)\\s)', '(?!\\s+(?:business|clients\\s+on\\s+(?:matters|legal)|and\\s+advising\\s+managers|sessions?\\s+(?:through|via)|recommendations))'],
  counselor: ['(?<!\\b(?:financial(?: aid)?|camp|admissions?|enrol\\w+|college)\\s)', ''],
  Teams: ['(?<=\\b(?:Zoom|Slack|Outlook|Office|SharePoint|PowerPoint|Excel|Word),? (?:and |or |& )?)', '']
}
/** The names of these sites also stand at the foot of a post. */
const ON_SOCIAL = /campaign|content|market|\bads?\b|advertis|manag|posts?\b|platforms?|channels?|audience|brand|engagement|organic|paid|analytics|experience|proficien|knowledge/i
const LANGUAGES = /languages?\b|spanish|french|german|chinese|mandarin|japanese|korean|arabic|russian|hindi|portuguese|bilingual|linguist|transcri|interpret(?:er|ing services|ation)|locali[sz]|documents?\b|translation (?:services|agency|vendors?)|\bfluen|texts?\b/i
/** Letters and words that stand for several things: they count only in a text that also says this. "name|way" is for that name alone. */
const ONLY: Record<string, RegExp> = {
  'packaging design|packaging': /design|brand|typograph|print|artwork/i,
  'packing|packaging': /^(?!.*(?:design|brand|typograph|print|artwork))/is,
  // "Translating requirements into code" needs one language only.
  translating: LANGUAGES,
  translation: LANGUAGES,
  'business requirements': /gather|analy[sz]|document|translat|defin|elicit|understand|captur|writ|stories|functional|technical|solution|specification|stakeholder|collect|convert|\bmap|interpret|develop|design/i,
  marking: /student|pupil|exam|assign|homework|teach|class|paper|assess/i,
  refrigeration: /hvac|heating|cooling|electric|plumb|mechanic|technician|compress|chiller|repair|maint|install/i,
  dealers: /\b(?:sales?|sell\w*|relation\w*|networks?|channel|manag\w+|develop\w*|support\w*|recruit\w*|appoint\w*|territor\w+|accounts?)\b/i,
  distributors: /\b(?:sales?|sell\w*|relation\w*|networks?|channel|manag\w+|develop\w*|support\w*|recruit\w*|appoint\w*|territor\w+|accounts?)\b/i,
  permits: /construct|build|city|county|\bcode|civil|environment|engineer|zoning|land/i,
  'front office': /hotel|guest|resort/i,
  fabrication: /metal|weld|steel|shop|machin|assembl|parts|manufactur|sheet|sign/i,
  surveillance: /camera|cctv|security|video|loss prevention|theft/i,
  experimentation: /product|user|growth|conversion|marketing|hypothes|\bA\/B/i,
  'asset management': /invest|fund|wealth|portfolio|client/i,
  immunization: /administ|give|patient|clinic|pharmac|nurs/i,
  immunizations: /administ|give|patient|clinic|pharmac|nurs/i,
  vaccines: /administ|give|patient|clinic|pharmac|nurs/i,
  vaccinations: /administ|give|patient|clinic|pharmac|nurs/i,
  'leaves of absence': /manag|administ|process|FMLA|coordinat/i,
  shipping: /warehouse|receiving|freight|carrier|package|parcel|order|truck|logistic|label|pack|fedex|\bUPS\b|inventory|dock/i,
  outreach: /communit|school|church|public|engagement|health|volunteer|famil|parent|patient/i,
  CMS: /website|web |content|wordpress|drupal|publish/i,
  CST: /surg|scrub|operating room|sterile/i,
  PE: /engineer/i,
  AP: /account|invoice|payable|vendor/i,
  AR: /account|receivable|collection|invoice/i,
  GL: /account|ledger|journal|reconcil/i,
  CIA: /audit/i,
  CEN: /nurs|\bRN\b|emergency/i,
  'L&D': /learn|train|\bHR\b|human resources|talent/i,
  ABA: /behavio|autis|therap/i,
  DEA: /licen[sc]e|registration|certificat|prescri/i,
  MIG: /weld/i,
  TIG: /weld/i,
  'production environment': /^(?!.*(?:server|software|linux|\bunix|deploy|application|systems?\b|network|cloud|\bcode\b|database|web ?logic|devops|\bjava\b|troubleshoot))/is,
  irrigation: /^(?!.*(?:nurs|patient|wound|suture|syringe|admixture|catheter|medication))/is,
  dispensing: /medic|drug|pharmac|prescri|patient|controlled|\bdoses?\b/i,
  compounding: /pharmac|sterile|medication|prescri|\bUSP|drug|\bIVs?\b|dispens/i,
  prescription: /pharmac|refill|\bfill|medication|\bdrug|dispens|controlled|verif|transcri|\brx\b|requests?|orders?\b/i,
  discretion: /confiden|sensitiv|priva|\btact|integrity|discre(?:et|tely)|professionalism|\b(?:utmost|highest?|with)\s(?:[\w-]+\s){0,3}discretion/i,
  'site design': /civil|land|grading|drainage|zoning|construct|parcel|stormwater/i,
  tickets: /help ?desk|service ?desk|support|\bIT\b|jira|servicenow|zendesk|trouble|incident|priorit|escalat|resol|triag|queue|software|network|end[- ]users?|\bSLAs?\b|\bchat\b|services? (?:problems?|requests?|tickets)|(?:open|pending|closed?|closing|repeat) tickets|tickets (?:are|(?:a|per|each) (?:day|week|month))\b|\bsolv/i,
  ticketing: /help ?desk|service ?desk|support|\bIT\b|jira|servicenow|zendesk|troubleshoot|incident|escalat|system|\btool|software|database|queue/i,
  Facebook: ON_SOCIAL,
  Instagram: ON_SOCIAL,
  TikTok: ON_SOCIAL,
  Hive: /hadoop|spark|sql|data/i,
  Cisco: /network|router|switch|firewall|voip|certif|systems/i,
  Windows: /server|linux|mac|office|operating|install|\b1[01]\b|computer|PC\b|software|IT\b|desktop|troubleshoot/i
}
const SICK = /patient|nurs|hospital|clinic|physician|surgeon|therap|operating room|veterinar|injur/i
const KITCHENS = /restaurant|kitchen|\bchef|\bcooks?\b|hotel|culinary|\bmenus?\b|dining|\bservers?\b|\bbar\b|\bfood/i
/** The same, but anywhere in the post will do: a recruiter may be called Ruby, and a clearance may be TS. */
const ONLY_BY: Record<string, RegExp> = {
  TS: /typescript|javascript|\breact\b|angular|\bvue\b|node\.?js|front-?end|web dev/i,
  Ruby: /\brails\b|programming|software|python|\bjava\b|\bphp\b|\bcod(?:e|ing)\b|developer/i,
  // Nurses, drivers and heating engineers are on call too.
  'on-call': /devops|\bSRE\b|site reliability|kubernetes|\bAWS\b|\bazure\b|\bGCP\b|\blinux\b|software (?:engineer|develop)|\bSQL\b|systems? administrat|network engineer|pagerduty|production (?:support|systems?|environment|issue|incident)/i,
  // Payroll and protection professionals sign with it, and leadership teams, clinics, exams and lawyers use the others.
  CPP: /c\+\+|programming|embedded|firmware|\bpython\b|\bjava\b/i,
  ELT: /\bETL\b|data (?:pipeline|warehous|lake|engineer|integration)|snowflake|\bdbt\b|databricks|bigquery|redshift/i,
  PHP: /^(?!.*(?:partial hospital|\bIOP\b|\bnurs|therapist|patient))|mysql|laravel|wordpress|javascript|\bhtml|developer|programming/is,
  JEE: /\bjava\b|\bj2ee\b|spring|hibernate|\bjsp\b|\bejb\b|\bjdbc\b|\bjms\b|tomcat|enterprise tech/i,
  LLM: /^(?!.*(?:\bjuris\b|attorney|law school|law degree))|language models?|generative|\bGPT|\bRAG\b|machine learning|\bNLP\b/is,
  AWS: /^(?!.*\bweld)|cloud|\bEC2\b|lambda|terraform|devops|\bazure\b/is,
  SEM: /^(?!.*(?:\bXRD\b|microscop|\bTEM\b|spectroscop|metallograph))|\bSEO\b|\bPPC\b|ad ?words|google ads/is,
  CNC: /^(?!.*\b(?:JDE|JD Edwards)\b)/is,
  BPO: /\bcalls?\b|calling|voice|tele-?|customer (?:service|support|care)|\bchat\b|\bKPO\b|back ?office|process associate|\bshifts?\b/i,
  // What runs the routers of Cisco is spelled the same way.
  iOS: /^(?!.*\b(?:cisco|juniper|junos|nx-?os|arista|meraki|ccn[ap]|eigrp|ospf|bgp)\b)|\bandroid\b|\bswift\b|objective-?c|\biphone|\bipad|xcode|mobile (?:app|dev|device)/is,
  // Going to market far more often than the manager of tags.
  'Google Tag Manager|GTM': /google (?:analytics|ads|tag|search|data studio)|\bGA4?\b|tag manag|\btags\b|\bpixels?\b|ad ?words|\bSEO\b/i,
  'go-to-market|GTM': /^(?!.*(?:google (?:analytics|ads|tag|search|data studio)|\bGA4?\b|tag manag|\btags\b|\bpixels?\b|ad ?words|\bSEO\b|\bLTM\b|\bF5\b|(?:global )?trade (?:management|compliance)|customs))/is,
  Blender: /\b3-?d\b|animat|render|\bmaya\b|\bunity\b|unreal|\bvfx\b/i,
  'dbt|dbt': /\bsql\b|snowflake|bigquery|redshift|databricks|airflow|\be[tl]{2}\b|data (?:warehous|pipeline|model|engineer)|analytics engineer/i,
  'landing pages': /marketing|campaign|conversion|web design|\bseo\b/i,
  EMR: /patient|clinic|nurs|physician|hospital/i,
  CBT: /therap|counsel|psycholog/i,
  DBT: /therap|counsel|psycholog/i,
  EMT: /ambulance|paramedic|patient|rescue|emergency medical/i,
  'Tally|Tally': /account|\bGST\b|\bTDS\b|\bERP\b|voucher|ledger|book-?keep|\bMS\b|b\.? ?com\b/i,
  'chartered accountant|CA': /chartered acc|\bICAI\b|\bGST\b|\bTDS\b|\bICWA\b|company secretar|statutory|\bCA[ /-]*(?:inter|final|ipcc|firm|fresher|qualified|articleship)/i,
  'company secretary|CS': /company secretar|\bICSI\b|\bROC\b|\bCA\s*[\/,]\s*CS\b/i,
  TDS: /\btax|\bGST\b|tally|account|\bPF\b/i,
  'statutory compliance|PF': /\bESIC?\b|statutory|provident/i,
  'statutory compliance|ESI': /\bPF\b|statutory|insurance corporation/i,
  'MIS reporting|MIS': /report|excel|prepar|dashboard/i,
  Struts: /\bjava\b|\bj2ee\b|spring|hibernate/i,
  Apex: /salesforce|\bsfdc\b|visualforce|oracle/i,
  JSF: /\bjava\b|\bj2ee\b/i,
  // Counter-intelligence and continuous improvement shorten to it as well.
  CI: /jenkins|pipeline|\bCD\b|devops|gitlab|github|continuous integration|developer|programming|automat\w+ (?:test|build|deploy)|software (?:develop|engineer)|\bdeploy/i,
  // "Front end" is also where a store has its registers, and people are agile too.
  'front-end': /developer|\bsoftware|javascript|\bcss\b|\bhtml|\breact\b|angular|programming|full[ -]?stack|\bUI\b|web (?:app|dev|design)/i,
  'back-end': /developer|\bsoftware|javascript|\bjava\b|python|programming|full[ -]?stack|\bAPIs?\b|database/i,
  agile: /scrum|sprint|kanban|software (?:develop|engineer)|\bdevelopers?\b|devops|product owner|user stories|agile (?:method|develop|practice|framework|process|principles|ceremon|coach|project|manifesto|transformation|certif)/i,
  'mobile applications': /developer|software engineer|react native|\bswift\b|kotlin|flutter|xcode|objective-?c|android (?:studio|sdk)/i,
  'production support|production support': /\bsoftware|\bjava\b|\bsql\b|deploy|\bunix\b|\blinux\b|mainframe|\bITIL\b|workday|peoplesoft|\bSAP\b/i,
  'procurement|sourcing':
    /^(?!.*(?:screening|head ?hunt|job (?:portals?|boards?)|sourcing (?:of )?(?:candidates|profiles|resumes|talent)|talent acquisition|end to end recruitment|\brecruit(?:er|ment) (?:process|life ?cycle|executive|consultant)|\bit recruit)).*(?:vendor|supplier|purchas|procure|material|merchandis|import|commodit|garment|fabric|buyer)/is,
  tele: /nurs|\bRN\b/i,
  // Most who write it mean meeting people.
  networking: /\bTCP\b|\bLAN\b|\bVPNs?\b|\bDNS\b|\brouters?\b|\bswitch(?:es|ing)\b|firewall|\bCisco\b|\blinux\b|active directory|windows server|kubernetes|\bAWS\b|help ?desk|desktop support|network (?:engineer|admin)|\bCCNA\b|virtuali[sz]ation/i,
  // Testers name a tool that way.
  'X-ray': /^(?!.*(?:\bjira\b|zephyr|test ?rail|selenium|test cases))/is,
  'Core Data': /\biOS\b|\bswift\b|objective-?c|xcode|iphone/i,
  MSN: /nurs|\bRN\b|\bBSN\b/i,
  PMP: /^(?!.*prescription (?:drug )?monitoring)/is,
  CSM: /scrum|agile/i,
  RDMS: /sonogra|ultrasound|\bARDMS\b/i,
  ACCA: /account|financ|audit/i,
  MVR: /driv|vehicle|motor/i,
  'MIS reporting|management information system': /\bMIS\b/,
  vouchers: /ledger|tally|journal|\bGST\b|payable|book-?keep|accountant/i,
  'training needs': /\bHR\b|human resources|learning (?:and|&) development|\bL&D\b|instructional|\btrainer|training (?:manager|coordinator|specialist)|talent/i,
  'inbound and outbound': /\bcalls\b|call cent|\bBPO\b|voice process|telecall|tele-?sales/i,
  'inbound/outbound': /\bcalls\b|call cent|\bBPO\b|voice process|telecall|tele-?sales/i,
  MVC: /\.net|\bc#|\bphp\b|\bjava\b|spring|laravel|angular|ruby|framework/i,
  'statutory compliance|EPFO': /./,
  estimation: /\bBOQ\b|quantit(?:y|ies)|tender|construct|civil|cost estimat|rate analysis|drawings/i,
  induction: /\bHR\b|human resource|joining formalit|new join|onboard/i,
  SOAP: /\bAPIs?\b|web serv|\bREST|\bXML\b|\bWSDL\b|\bsoftware|\bjava\b/i,
  SOA: /architect|\bAPIs?\b|web serv|microserv|\bjava\b|\bESB\b|\bsoftware/i,
  GST: /\btax|\bTDS\b|tally|\baccount(?:s|ing|ant|ancy)?\b|invoic|returns?\b|filing/i,
  ANM: /^(?!.*assistant nurse manager)/is,
  'Business Objects': /\bSAP\b|crystal|tableau|\bwebi\b|\bBI\b|\bETL\b|warehous|reporting/i,
  BDS: /^(?!.*\bSCTE\b)/is,
  dealers: /\bsales\b|distribut|channel/i,
  telemetry: SICK,
  surgery: SICK,
  surgical: SICK,
  surgeries: SICK,
  rehabilitation: SICK,
  circulating: /operating room|surg|\bOR\b|perioperative|scrub/,
  'production environment': /^(?!.*(?:software|linux|devops|\bsql\b|kubernetes|developer|servers?\b))|manufactur|assembl|factory|\bplants?\b|machin|\bGMP\b|packag|production (?:line|associate|worker|operator|floor)/is,
  'commercial insurance': /^(?!.*(?:medicare|medicaid|pay[oe]rs?\b))/is,
  'back of house': KITCHENS,
  'front of house': KITCHENS,
  infants: /child ?care|nanny|day ?care|preschool|nursery|babysit|early childhood|toddler/i,
  switchboard: /^(?!.*(?:switchgear|transformers?\b|busbar))/is,
  // Good Clinical Practice, or Google's cloud.
  'GCP|GCP': /^(?!.*(?:clinical (?:trial|research|stud)|\bICH\b|\bIRB\b))|cloud|\bAWS\b|\bazure\b|kubernetes|bigquery/is,
  'Good Clinical Practice|GCP': /clinical (?:trial|research|stud)|\bICH\b|\bIRB\b/i,
  distributors: /\bsales\b|dealers?|channel|\bFMCG\b/i
}
/** A city or a person's name unless one of its companions is there too. */
const WITH: Record<string, string[]> = { Phoenix: ['Elixir'], Julia: ['Python', 'R', 'MATLAB'] }

/** Ordinary words too, so they count only when written exactly like this. */
const EXACT = new Set(
  (
    'Agile agile AGILE BEd ADN PLC plc Swift Spark Excel Node Solid Bun Express Spring Phoenix Gin Remix Astro Unity Unreal Segment Rust Dart Julia Flask Rails Flutter Electron Lambda Helm Airflow ' +
    'Sketch Notion Maven Yarn Sentry Storybook Playwright Illustrator Intercom Workday Epic Word Outlook Teams Zoom Slack Concur Sage Polish REST RAG SAP ELK POS ' +
    'Relativity Clio Jobber Seesaw Blackboard Gusto Trimble Braze Wix JMP Resy Basecamp Schoology Pyxis Kinaxis Coupa Tekla Enscape ' +
    'Tally Bootstrap Tomcat Struts Apex Naukri JSP EJB JPA JSF MVC WCF WPF LINQ SOAP SOA AJAX LWC GST TDS PF ESI MIS BOQ CASA CS CA ANM GNM BDS NISM IRDA TET BPO ' +
    'Hive Puppet Swagger Windows Unix Blender Miro Asana Oracle Toast Stata Creo Taleo SAS SEM CMS PALS CEN CIA CST MIG TIG ABA DEA LAN WAN LMS ASE ' +
    'security monitoring communication documentation caching prototyping'
  ).split(' ')
)
/** One word that many write as two: "trouble shooting", "on-boarding", "a road map". */
const HALVES = new RegExp(
  'trouble|shoot on|boarding up|sell up|sold road|map proof|read copy|writ fund|rais book|keep blue|print pay|roll blood|borne take|offs multi|thread micro|service sub|contract bio|informatics story|tell tele|market tele|sales waste|water knowledge|base stock|take data|base web|site back|ups case|load'
    .split(' ')
    .map((x) => x.split('|'))
    .map(([a, b]) => `(?<=\\b${a})(?=${b})`)
    .join('|'),
  'gi'
)
/** Apart, these are everyday words: "assist in design", "open shifts". */
const TOGETHER_ONLY = new Set('InDesign SuccessFactors OpenShift OpenSearch OpenTable OneNote OnShift FaceTime iOS'.split(' '))
/** A bar where a word may come apart: "Java|Script", "My|SQL", "trouble|shooting". */
const halved = (w: string): string => (TOGETHER_ONLY.has(w) ? w : w.replace(/(?<=[a-z])(?=[A-Z][A-Za-z])/g, '|').replace(HALVES, '|'))
/** The words of a term: a space, a hyphen or nothing between them, * for up to five of any kind, # for a number. */
const spelled = (term: string): string =>
  term
    .split(' ')
    .map((w, i, all) =>
      w === '*'
        ? '(?:[^\\s.;:]+\\s+){0,5}'
        : w === '#'
          ? '\\d[\\d,]*'
          : escapeRe(halved(w))
              .replace(/\\\||-/g, '[\\s-]{0,2}')
              .replace(/(?<=\w)\//g, ' ?/ ?')
              .replace(/'s$/, "(?:'s|s'| s)") + (i === all.length - 1 ? '' : all[i + 1] === '*' ? '[\\s,-]+' : '[\\s-]*')
    )
    .join('')

function pattern(term: string, flags = 'gi'): RegExp {
  const [before, after] = own(NOT, term) ?? ['', '']
  return new RegExp(`(?<![\\w+#.&])${before}${spelled(term)}(?![\\w+#&]|\\.\\w)${after}`, flags)
}

/** One way of writing a skill's name. */
interface Way {
  name: string
  re: RegExp
  /** For a name that needs its capitals: the same in any others, for a resume. */
  loose?: RegExp
  size: number
  /** Signs before its first letter: the dot of ".NET". */
  signs: number
  only?: RegExp
  by?: RegExp
  /** For a short name: where a text spells it out, and the words that would be right. */
  short?: { letters: string; re: RegExp; words: Set<string> }
}

const LITTLE = /^(?:of|and|for|the|in|to|on|an?|with|or|by|at)$/i
/** The words of a name by their first five letters: "certified" and "certification" are the same here. */
const stems = (name: string): string[] => (name.replace(/(?<=[a-z])(?=[A-Z])/g, ' ').match(/[A-Za-z]+/g) ?? []).filter((w) => !LITTLE.test(w)).map((w) => w.slice(0, 5).toLowerCase())
const MEANING = new Map(STANDS_FOR.split('\n').filter((l) => l.trim()).map((l) => l.trim().split(': ') as [string, string]))

/** A name in capitals, "CBT" or "SaaS", that other things shorten to as well. */
function shortName(way: string, skill: Skill): Way['short'] {
  const letters = way.replace(/[^A-Za-z]/g, '').toUpperCase()
  if (letters.length > 6 || !/^[A-Z][A-Za-z&/.]+$/.test(way) || (way.match(/[A-Z]/g) ?? []).length < 2) return undefined
  const words = new Set([skill.name, ...(skill.aliases ?? [])].filter((x) => x !== way).concat(MEANING.get(way) ?? []).flatMap(stems))
  words.delete(way.slice(0, 5).toLowerCase())
  return words.size ? { letters, re: new RegExp(`\\(\\s*["“']?${escapeRe(way)}s?["”']?\\s*\\)|\\b${escapeRe(way)}\\s*\\(([^()]{5,80})\\)`, 'g'), words } : undefined
}

/** A text that spells the short name out in other words means something else: "Customer Success Manager (CSM)". */
function meansOther({ letters, re, words }: NonNullable<Way['short']>, text: string): boolean {
  const spells = (ws: string[]): boolean => [ws, ws.filter((w) => !LITTLE.test(w))].some((x) => x.map((w) => w[0]).join('').toUpperCase() === letters)
  let other = false
  for (const m of text.matchAll(re)) {
    const near = (m[1] ?? text.slice(Math.max(0, m.index - 120), m.index).split(/[.;:,()\n]/).pop()!).match(/[A-Za-z]+/g) ?? []
    let said: string[] | undefined = m[1] && spells(near) ? near : undefined
    for (let n = 2; !m[1] && !said && n <= Math.min(near.length, letters.length + 4); n++) if (!LITTLE.test(near[near.length - n]) && spells(near.slice(-n))) said = near.slice(-n)
    if (!said) continue
    const own = stems(said.join(' '))
    if (own.filter((w) => words.has(w)).length * 2 > own.length) return false
    other = true
  }
  return other
}

/** The ways to write these names by the letters they begin with, so that a word is only held against the few it could open. */
function byStart(skills: Skill[]): Map<string, Way[]> {
  const out = new Map<string, Way[]>()
  for (const skill of skills)
    for (const w of [skill.name, ...(skill.aliases ?? [])]) {
      const { name } = skill
      const [, signs, start] = /^([^a-z0-9]*)([a-z0-9]{1,3})/i.exec(halved(w))!
      const key = start.toLowerCase()
      if (!out.has(key)) out.set(key, [])
      out.get(key)!.push({ name, re: pattern(w, w.length <= 2 || EXACT.has(w) ? 'y' : 'iy'), loose: EXACT.has(w) ? pattern(w, 'iy') : undefined, size: w.length, signs: signs.length, only: own(ONLY, `${name}|${w}`) ?? own(ONLY, w), by: own(ONLY_BY, `${name}|${w}`) ?? own(ONLY_BY, w), short: shortName(w, skill) })
    }
  return out
}
const TECH = byStart(SKILLS.filter((s) => s.kind !== 'field'))
const FIELDS = byStart(SKILLS.filter((s) => s.kind === 'field'))

function count(text: string, res: RegExp[]): number {
  let n = 0
  for (const re of res) n += text.match(re)?.length ?? 0
  return n
}

interface Spot {
  name: string
  at: number
  end: number
}

/** Asked once a text, however often the word is in it. */
function once<T>(ask: (what: T, text: string) => boolean): (what: T, text: string) => boolean {
  let of = ''
  const said = new Map<T, boolean>()
  return (what, text) => {
    if (text !== of) said.clear()
    of = text
    const known = said.get(what)
    if (known !== undefined) return known
    const is = ask(what, text)
    said.set(what, is)
    return is
  }
}
const says = (re: RegExp, text: string): boolean => re.test(text)
const inPost = once(says)
const isOther = once(meansOther)

/** "Welding, Fabrication, Permits": a word with a place of its own in a list of skills needs no other words around it.
 *  Short names and the names of sites still do. Only on a resume: a post lists "packaging, labeling" as work of any kind. */
const IN_A_LIST = /^(?!facebook|instagram|tiktok|windows|cisco|blender|struts|marking|infants|circulating|dealers|distributors|tickets|networking|agile|induction|packaging|sourcing)[a-z][a-z &-]{4,}$/i
function listed(text: string, at: number, end: number): boolean {
  if (!IN_A_LIST.test(text.slice(at, end))) return false
  const [before, after] = [text.slice(Math.max(0, at - 3), at).trimEnd(), text.slice(end, end + 3).trimStart()]
  const [opens, closes] = [!before ? at < 4 : /[,;•|·:]$/.test(before), !after || /^(?:[,;•|·]|\.\s*$)/.test(after)]
  return opens && closes && (/[,;•|·]$/.test(before) || /^[,;•|·]/.test(after))
}

/** What stands right before and after it in its line. */
function around(text: string, at: number, end: number): [string, string] {
  const before = text.slice(Math.max(0, at - 60), at)
  return [before.slice(before.lastIndexOf('\n') + 1), text.slice(end, end + 60).split('\n', 1)[0]]
}
/** All there is between two commas: "word, EXCEL, tally", "MS excel", "ORACLE 12c". */
function isItem(text: string, at: number, end: number): boolean {
  const [before, after] = around(text, at, end)
  return /(?:^|[,;•|·:(/&])\s*(?:(?:ms|microsoft)[ -]+)?$/i.test(before) && /^(?:\s+\d[\w.]*)?\s*(?:$|[,;•|·)/&]|\.\s*$)/.test(after)
}
/** "Excel" and "Tally" are names with that capital only, or "to excel" would be one. On a resume they are typed in every way, and are
 *  still meant where nothing else can be: as a whole item, after "MS", or in capitals among small letters. */
function isTyped(text: string, at: number, end: number): boolean {
  const [before, after] = around(text, at, end)
  return isItem(text, at, end) || /\b(?:ms|microsoft)[ -]+$/i.test(before) || (/^(?:EXCEL|WORD|OUTLOOK|TALLY|EPIC|ORACLE|UNIX)$/.test(text.slice(at, end)) && /[a-z]{3}/.test(before + after))
}

/** Every place where one of the names is written, the longest names first. */
function places(text: string, names: Map<string, Way[]>, whole: string, resume: boolean): Spot[] {
  const out: (Spot & { size: number })[] = []
  const inLine = once(says)
  for (const m of text.matchAll(/(?<![A-Za-z0-9])[A-Za-z0-9]{1,3}/g))
    for (let n = 1; n <= m[0].length; n++)
      for (const { name, re, loose, size, signs, only, by, short } of names.get(m[0].slice(0, n).toLowerCase()) ?? []) {
        re.lastIndex = m.index - signs
        const exact = re.exec(text)
        if (loose) loose.lastIndex = m.index - signs
        const hit = exact ?? (resume && loose?.exec(text))
        if (!hit) continue
        const [at, end] = [hit.index, hit.index + hit[0].length]
        if (!exact && !isTyped(text, at, end)) continue
        if ((((!only || inLine(only, text)) && (!by || inPost(by, whole))) || (resume && (listed(text, at, end) || (loose && IN_A_LIST.test(hit[0]) && isItem(text, at, end))))) && (!short || !isOther(short, whole))) out.push({ name, at, end, size })
      }
  return out.sort((a, b) => b.size - a.size)
}

/** None inside another: "React Native" is not also "React". */
const apart = (spots: Spot[]): Spot[] => spots.reduce<Spot[]>((kept, s) => (kept.some((k) => s.at < k.end && k.at < s.end) ? kept : [...kept, s]), [])

/** "Budgets" and "registered nurse" are plainly budgeting and RN. "Cashier" doesn't say point of sale. */
function saysSo(name: string, way: string): boolean {
  const words = (way.replace(/'s\b/g, '').match(/[A-Za-z]+/g) ?? []).filter((w) => !LITTLE.test(w))
  const near = stems(name)
  return stems(way).some((w) => near.some((n) => n.startsWith(w.slice(0, 4)) || w.startsWith(n.slice(0, 4)))) || words.map((w) => w[0].toUpperCase()).join('') === name.replace(/s$/, '').replace(/[^A-Za-z]/g, '').toUpperCase()
}

/** Every skill named in a text, and where; `rest` is the text without them. */
function skillSpots(text: string, whole = text, resume = false): { spots: Spot[]; rest: string } {
  const plain = text.replace(/[’‘]/g, "'")
  const spots = apart(places(plain, TECH, whole, resume))
  const rest = plain.split('')
  for (const s of spots) rest.fill('\0', s.at, s.end)
  // Everyday phrases may overlap: "hire and onboard" is recruiting and onboarding.
  const fields = new Map<string, Spot[]>()
  for (const s of places(rest.join(''), FIELDS, whole, resume)) fields.set(s.name, [...(fields.get(s.name) ?? []), s])
  for (const same of fields.values()) spots.push(...apart(same))
  for (const s of spots) rest.fill('\0', s.at, s.end)
  return { spots: spots.filter((s) => !WITH[s.name] || spots.some((o) => WITH[s.name].includes(o.name))), rest: rest.join('') }
}

function tally(spots: Spot[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const { name } of spots) out.set(name, (out.get(name) ?? 0) + 1)
  return out
}
const countSkills = (text: string, whole = text): Map<string, number> => tally(skillSpots(text, whole, true).spots)

/** Skills that are also the names of teams. "Partner with logistics and product marketing" asks for neither. */
const TEAMS = new Set(
  (
    'store management|business development|supply chain|procurement|product development|logistics|product marketing|housekeeping|payroll|manufacturing|billing|quality assurance|quality control|' +
    'project management|program management|product management|account management|sales management|recruiting|customer success|regulatory affairs|pharmacy|case management|social work|' +
    'physical therapy|occupational therapy|respiratory therapy|speech therapy|systems engineering|mechanical engineering|electrical engineering|underwriting|shipping and receiving|' +
    'public relations|utilization review|customer service|data science|business intelligence|warehouse|law enforcement|merchandising|construction|rehabilitation|nutrition|radiology|' +
    'technical support|admissions|front desk|digital marketing|store operations|industrial engineering|process engineering|graphic design|data engineering|loss prevention'
  ).split('|')
)
/** Up to a name in a list of people to work with; not "experience working with", nor what is done with them: "with vendors to negotiate". */
const TOGETHER =
  /(?<!\bexperience (?:of |in )?)\b(?:(?:work(?:s|ing)?|partner(?:s|ing)?|collaborat(?:e|es|ing)|liais(?:e|es|ing)|coordinat(?:e|es|ing)|interfac(?:e|es|ing)|interact(?:s|ing)?|communicat(?:e|es|ing)|cooperat(?:e|es|ing))(?:,? (?:and|or|[a-z]+ly|cross[- ]functionally|hand in hand|side by side|together))*|(?:in )?(?:partnership|collaboration|coordination|conjunction)) with (?:(?!\b(?:to|on|in|for|using|via|through|by|while|as|who|that|which|ensuring|experience)\b)[^.;:()])*$/i
/** "With back-end developers", "with the UX team": what follows a name when it is people. */
const MATES =
  /^[\s,/&-]*(?:(?:and|or|&) [\w/-]+ )?(?:developers?|engineers?|designers?|teams?|architects?|analysts?|testers?|administrators?|specialists?|colleagues|members|peers|leads|managers?|scientists?|departments?|professionals|stakeholders|groups?|staff|counterparts|personnel)\b/i
/** Said of people all the same, yet something to be able to do: "work with cross-functional teams", "help train team members". */
const WITH_PEOPLE = /^(?:cross|train|manag|lead|mentor|coach|supervis)/i
const isTeam = (text: string, s: Spot): boolean => {
  if (!TOGETHER.test(text.slice(0, s.at))) return false
  const after = text.slice(s.end)
  return (TEAMS.has(s.name) && !/^ (?:software|systems?|tools?|programs?|process(?:es)?|principles|procedures|practices|methods|concepts|techniques|standards)\b/i.test(after)) || (MATES.test(after) && !WITH_PEOPLE.test(text.slice(s.at, s.end)))
}
/** "Oak Forest Health & Rehab Center", "an award-winning Wound Care Center": the name of a place. */
const isPlace = (text: string, s: Spot): boolean => /^[A-Z]/.test(text.slice(s.at)) && /^(?: (?:&|and) [A-Z]\w+)?(?: [A-Z]\w+)? (?:Cent(?:er|re)|Institute|Hospital|Clinic)s?\b/.test(text.slice(s.end))
/** "As delegated by the Store Manager", "assist the property manager": somebody at work there, unless it is the job itself or what one has been. */
const isSomeone = (text: string, s: Spot, title: string): boolean => {
  const said = text.slice(s.at, s.end)
  return (
    /(?:manager|administrator|developer|engineer)s?$/i.test(said) &&
    !title.toLowerCase().includes(said.toLowerCase()) &&
    !/\b(?:as an?|(?:serves?|acts?) as|role of|experience\w*|years?|yrs|background|prior|previous(?:ly)?|former(?:ly)?|worked|career|certif\w+|licen[sc]\w*|register\w*|preferred|desired|exam)\b/i.test(text)
  )
}

/** "Under the supervision of a registered nurse", "as delegated by the RN", "reports changes to the LPN", "supervises CNAs": the license is someone else's. */
const ANSWERS_TO =
  /\b(?:(?:supervision|direction|guidance|oversight|leadership|delegation|orders?|instructions?|request) (?:of|from|by)|(?:supervised|directed|delegated|designated|assigned|initiated|instructed|ordered|overseen|led|developed|established|prescribed) by|(?:reports?|reporting|reported)\b[^.;:]{0,140}? to|(?:collaboration|conjunction|coordination|consultation|partnership|tandem) with|(?:collaborat\w+|work\w*|communicat\w+|consults?) (?:closely |directly )?with the|(?:alerts?|notif(?:y|ies)|informs?|assists?|supports?|helps?)(?: the| an?| our)?(?= $))(?:(?!,\s(?:the|this|our|an?|you|we)\b)[^.;:])*$/i
const PEOPLE_WITH = new Set('RN|LPN|CNA|nurse practitioner|physician assistant|BCBA|RBT|LCSW|LMFT|LPC|CPA|chartered accountant|company secretary|cost accountant|PE license|EIT|CPhT|registered architect|RRT|EMT|journeyman license|medical assistant certification'.split('|'))
const COLLEAGUES = /\b(?:supervis\w+|oversee\w*|manag\w+|lead(?:s|ing)?|train\w*|mentor\w*|delegat\w+|collaborat\w+|works?|working|alongside|support\w*|team|consists?|including|\d+)\b[^.;:]{0,60}$/i
const isTheirs = (text: string, s: Spot): boolean => {
  if (!PEOPLE_WITH.has(s.name)) return false
  const before = text.slice(0, s.at)
  return !/^\W{0,3}(?:(?!or\b|and\b)[\w-]+\W{1,3}){0,2}(?:licen[sc]es?\b|licensure|certificat|requir|registration|credential|degree)/i.test(text.slice(s.end)) && (ANSWERS_TO.test(before) || ((/[a-z]s$/.test(text.slice(s.at, s.end)) || /^ (?:case |unit |charge )?(?:managers?|supervisors?|staff)\b/i.test(text.slice(s.end))) && COLLEAGUES.test(before)))
}
/** What is said around a license that the reader has to hold. */
const HELD_BY_YOU = /licen[sc]|certif|\brequired\b|requires an?\b|requirement|credential|\bactive\b|\bcurrent\b|\bvalid\b|unrestricted|unencumbered|eligib|prefer|\bmust\b|\bcompact\b/i

/** "C" and "Spring" are only what they sound like next to something else a developer uses. */
/** The title alone says that a job is about computers. */
const IT_TITLE =
  /\b(?:software|web|front[\s-]?end|back[\s-]?end|full[\s-]?stack|mobile|app(?:lication)?s?|android|ios|java\w*|python|php|\.?net|sql|database|cloud|data|machine learning|ML|systems?|network|cyber\s?security|security|IT|QA|test automation|embedded|firmware|salesforce|sap|oracle|etl|bi|big data|game|ui|ux) (?:developer|engineer|programmer|architect|administrator|analyst|tester)s?\b|\b(?:programmer|sysadmin|devops|sre|sdet)\b/i
const isWord = (s: { name: string; kind: KeywordKind }): boolean => !/field|program|practice|credential|term/.test(s.kind) && s.name !== 'Excel' && (EXACT.has(s.name) || s.name.length < 3)
/** Databases are run by developers; a spreadsheet and a dashboard are used by anyone. */
const STORES = /SQL|MongoDB|Redis|Cassandra|DynamoDB|search$|Kafka|RabbitMQ|SQS|Snowflake|BigQuery|Redshift|Databricks|ClickHouse|Neo4j|MariaDB/
const isTechnical = (s: { name: string; kind: KeywordKind }): boolean => (/language|framework|cloud|ai/.test(s.kind) || (s.kind === 'data' && STORES.test(s.name))) && !isWord(s)

/** Languages, tools and platforms a text names: what a technical resume is measured by. */
export function techNamed(text: string): { name: string; kind: KeywordKind }[] {
  const named = countSkills(text)
  return SKILLS.filter((s) => named.has(s.name) && !/field|program|practice|credential/.test(s.kind))
}

const TOWNS = new Set([...CITIES].map((c) => c.toLowerCase()))
const SMALL = new Set(['npm', 'pnpm', 'dbt', 'pandas', 'pytest', 'scikit-learn', 'fastlane'])
/** A skill as a list shows it: "Labor cost", but "npm". */
export const skillLabel = (name: string): string => (/[A-Z]/.test(name) || SMALL.has(name) ? name : name[0].toUpperCase() + name.slice(1))

/** Skills the jobs, projects and summary mention but no list of skills does, the ones named most first. */
export function skillsLeftOut(data: ResumeData): string[] {
  const parts = data.sections.filter((s) => !s.hidden)
  const written = parts.flatMap((s) => (s.kind === 'text' ? [s.body] : s.kind === 'entries' && !/educat|degree|school/i.test(s.title) ? s.items.filter((e) => !e.hidden).flatMap((e) => e.bullets) : []))
  const listed = countSkills(parts.flatMap((s) => (s.kind === 'skills' ? s.items.flatMap((r) => [r.label, r.value]) : s.kind === 'list' ? s.items.map((l) => l.text) : [])).join('\n'))
  const named = countSkills(written.join('\n'))
  const technical = SKILLS.some((s) => (named.has(s.name) || listed.has(s.name)) && isTechnical(s))
  return SKILLS.filter((s) => named.has(s.name) && !listed.has(s.name) && !/practice|credential/.test(s.kind) && (technical || !isWord(s)))
    .sort((a, b) => named.get(b.name)! - named.get(a.name)!)
    .map((s) => skillLabel(s.name))
}

/** Skills a line offers as a choice: "Go or Java", "AWS, GCP, or Azure", "React/Vue". Skills it
 *  only lists ("AWS, Docker and CI/CD") are each asked for. */
function choices(text: string, spots: Spot[]): string[][] {
  const out: string[][] = []
  let run: string[] = []
  let choice = false
  const close = (): void => {
    if (choice && run.length > 1) out.push(run)
    run = []
    choice = false
  }
  const sorted = [...spots].sort((a, b) => a.at - b.at)
  sorted.forEach((s, i) => {
    const between = i ? text.slice(sorted[i - 1].end, s.at) : ''
    const or = /^\s*\/\s*$/.test(between) || (between.length < 40 && /\bor\b/i.test(between) && !/\band\b|[.;]/i.test(between))
    // A comma goes on with the list, unless the choice was already made: "Go or Java, Docker".
    if (i && !or && (choice || !/^\s*,\s*$/.test(between))) close()
    if (or) choice = true
    run.push(s.name)
  })
  close()
  return out
}

type Part = 'req' | 'nice' | 'skip'

const NICE = /nice[\s-]to[\s-]have|preferred|bonus|\ba plus\b|plus if|ideally|desirable|desired|good to have|great if|extra credit|advantage|an asset|\bbut (?:(?:is|are) )?not (?:required|essential|necessary|needed|mandatory|a requirement)\b|(?:(?<!\bwho )\bis|(?<!\b(?:you|who) )\bare|\b(?:would|could|can|may|might|will) be|\b(?:also|very|experience|knowledge|skills?|licen[cs]e|certificate)) (?:helpful|beneficial|useful|optional|appreciated)\b(?! to\b)|\b(?:is|be|experience|knowledge|skills?) welcome\b/i

const list = (...alternatives: string[]): RegExp => new RegExp(`^(?:${alternatives.join('|')})$`)
const PAY = 'benefits|perks|compensation|remuneration|rewards|salary|pay'
/** Headings over perks, pay, the company and the small print, none of which say what skills are wanted. */
const SKIP_HEAD = list(
  `(?:(?:our|your|the|employee|company|total|other|additional|some|of|key|full-time|and|&|\\/|${PAY}) )*(?:${PAY})(?:,? (?:and|&|\\/|package|range|rate|scale|details|information|summary|include|includes|overview|offered|highlights|culture|equity|more|${PAY}))*`,
  "what(?:'s| is) in it for you|what (?:we|you|we'll|you'll)\\b.*\\b(?:offer|receive|provide|give you|get)|what (?:will it|it) be like\\b.*|what it's like\\b.*|(?:we|this (?:role|position|job)) offers?\\b.*",
  "why\\b.*",
  "(?:more )?about (?:us|our\\b.*|the (?:company|organi[sz]ation|school|hospital|firm|business|client|employer|practice|agency|trust|team))|about [\\w&.' -]+ (?:inc|llc|ltd|group|company)",
  'who we are|our (?:story|mission|values|vision|culture|company|purpose|clients?|school|hospital|commitment|people|promise|history)\\b.*',
  '(?:company|organi[sz]ation|business|employer|corporate|agency|firm|school|hospital|client) (?:overview|description|profile|background|information|info|summary|culture|values)|the company|life at .*|meet .*',
  '(?:equal|eeo|eoe)\\b.*|diversity\\b.*|(?:our )?commitment to\\b.*|accommodations?|disclaimers?|legal notice|privacy\\b.*|e-verify\\b.*|notice\\b(?! period).*|right to work|background checks?',
  '(?:how to |to )?apply(?: now| today| online)?|(?:the |our )?(?:hiring|interview|interviewing|application|selection|recruitment)(?: and \\w+)? (?:process|instructions|deadline|details)|next steps|contact(?: us| information| details)?|(?:additional|other|further|more|important) (?:information|info|details|notes?)|similar jobs|set alert\\b.*|people also\\b.*',
  'conditions of employment|(?:job|requisition|req) (?:id|number)|(?:the|our) team|pay transparency\\b.*|reasonable accommodations?\\b.*|shift and schedule|(?:work )?schedules?|(?:working )?hours|shifts?|job type|employment type|work setting|(?:job |work )?locations?|start date|closing date|deadline|physical\\b.*|work(?:ing)? (?:environment|conditions)|travel(?: requirements)?'
)
const NICE_HEAD = /^(?!desired (?:candidate )?profile)(?:(?:some |our |it's |these are )?(?:nice[ -]to[ -]haves?|good to have|great to have|preferred|desirable|desired|bonus|extra credit|extra points|even better|a plus|big plus|plus|pluses|optional|not required|ways to stand out)\b|.*\b(?:nice to have|a plus|bonus points|stand out|sets? you apart)$|how to stand out\b)/
/** Without a colon it has to be nothing but a heading: "BSN preferred" is a requirement of its own. */
const BARE_NICE = list(
  "(?:some |our |it's |these are )?(?:nice[ -]to[ -]haves?|good to have|great to have|extra credit|even better(?: if\\b.*)?|a? ?plus(?: if\\b.*)?|pluses|bonus(?: points| skills)?(?: (?:if|for)\\b.*)?|(?:preferred|desirable|desired|bonus|optional)(?: (?:but not required|qualifications?|skills?|experience|requirements?|criteria|education|knowledge|attributes|and|&|\\/))*)|what (?:will|would) (?:make you stand out|set you apart)|what sets you apart|(?:ways|how) to stand out\\b.*|desired characteristics"
)
const WORK = 'role|job|position|opportunity|responsibilit(?:y|ies)|duties|functions|tasks|accountabilities|requirements?|qualifications|skills|key ?skills|experience|education|competencies|criteria|eligibility|knowledge|abilities|credentials|certifications?|licen[sc]es?|licensure|summary|description|overview|purpose|specification|objectives?|expectations|candidate|profile|must[- ]haves?|scope'
const WANT_HEAD = list(
  `(?:(?:the|your|our|this|a|an|full|key|main|primary|core|essential|minimum|basic|required|general|specific|principal|major|daily|technical|professional|ideal|successful|desired candidate|desired|person|about|and|&|\\/|of|for|${WORK}) )*(?:${WORK})(?: (?:and|&|\\/|or|the|required|needed|include|includes|${WORK}))*`,
  "(?:what|who|how)\\b.*|about you|is this you|required|additional \\w+|job details|(?:general|basic|primary) function|your (?:impact|mission|background|profile)|(?:you|you'll|you're|we need|we're looking|we are looking|we require|we expect|in this role|as (?:a|an|our)|a (?:typical )?day in|a typical day|day[- ]to[- ]day|your day|responsible for)\\b.*|ideally.*"
)
const BULLET = /^\s*[-–•*·▪◦●○✓✔➢➤]\s*/

/** Which part of the post a line opens, or null when it is no heading. */
function heading(line: string): Part | null {
  if (line.length > 70 || BULLET.test(line) || /[.;,]$/.test(line)) return null
  const colon = line.endsWith(':')
  const t = line.replace(/[’‘]/g, "'").replace(/[,/()]+/g, ' ').replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '').replace(/\s+/g, ' ').toLowerCase()
  if (!t || t.split(/\s+/).length > 9) return null
  if (SKIP_HEAD.test(t)) return 'skip'
  if (colon ? NICE_HEAD.test(t) : BARE_NICE.test(t)) return 'nice'
  return colon || /^#/.test(line) || WANT_HEAD.test(t) ? 'req' : null
}

/** A heading in the middle of a line: posts copied from some sites arrive as one long paragraph. */
const INLINE_HEAD = /([.;!?])[ \t]+(?=(?:nice[\s-]to[\s-]haves?|good to have|preferred(?: qualifications| skills)?|bonus(?: points)?|(?:minimum |basic |required )?qualifications|requirements|must[\s-]haves?|(?:key )?responsibilities|duties|benefits|perks|compensation|schedule|pay|salary|location|about us)\s*:)/gi
/** "Pay: $24 an hour", "Location: Reno": facts about the job, on a line of their own. */
const FACT = /^(?:company|employer|organi[sz]ation|location|salary|pay|ctc|stipend|rate|wage|hours|schedule|shift|timings?|working (?:days|hours)|week ?off|notice period|joining|openings?|(?:no\.?|number) of (?:openings|positions|posts|vacancies)|vacancies|applicants|duration|age(?: limit)?|gender|venue|date|time|role category|functional area|(?:ug|pg|doctorate)|job (?:type|id|code|location|number|requisition\b.*)|req(?:uisition)?\b.*|reference|ref|contract(?: type)?|employment type|time type|category|department|division|posted\b.*|(?:start|closing|end|application|interview) dates?|closes|interviews?|deadline|remote|travel|reports to|benefits|perks|compensation|bonus|flsa\b.*|website|contact|email|phone|deadline|industry|seniority level)\b[^:]{0,20}:\s*\S/i
/** The small print, and what the job gives rather than asks for. */
const SMALL_PRINT =
  /\brehabilitation of offenders\b|equal (?:employment )?opportunit|^\W*whether you(?:r|['’]re|['’]ve)?\b(?!.*\b(?:you['’]ll|you will|your job)\b)|\bE\.?E\.?O\b|affirmative action|without regard to|regardless of (?:race|age|sex|gender)|\b(?:race|religion|veteran|marital|disability|vaccination) (?:status|,)|protected (?:class|characteristic|veteran)|reasonable (?:accommodation|adjustment)|e-verify|in furtherance of an investigation|^\W*(?:(?:please|kindly|also|and|you can) )*follow (?:[\w'’]+ ){1,4}(?:on|at)\b.{0,80}\b(?:social media|facebook|instagram|linked ?in|twitter)|\bbest (?:places?|compan(?:y|ies)|workplaces?|employers?) (?:to work|for|in)\b|\bcurrent [\w’' ]{0,30}employees?\b.{0,30}\bapply\b|no third[- ]party|\bno (?:phone )?calls\b|fair chance|criminal histor|(?:employment|an|for|request) accommodation|\bunsolicited\b(?! (?:bids?|proposals?|questions?))|\bphishing scam|(?:job|recruit\w+|employment|hiring)[^.]{0,30}\bscams?\b|unable to accept resumes|authori[sz]ed to work|(?:right|eligible|eligibility) to work|sponsor\w* (?:a )?visas?|visa sponsor|(?:background|security) (?:check|screen|investigation)|(?:terms|aspects|conditions|phases)(?: (?:and|or|&) (?:terms|conditions|privileges))? of (?:the )?employment|employment (?:decision|practice|polic)|hiring, (?:placement|promotion|upgrading)|(?:during|phase of) (?:the|an?y?) (?:phase of (?:the )?)?(?:application|recruit|interview|hiring)|(?:reach out|contact|connect|get in touch|speak)\b.{0,60}\b(?:talent acquisition|recruit)|recruit, hire, train, (?:and )?promot|(?:our|the) (?:recruit\w+|candidate|applicant) privacy|drug[- ](?:screen|test|free)|celebrate divers|inclusive (?:environment|workplace|culture)|studies show|encourage(?:d)? (?:you )?to apply|every (?:single )?(?:requirement|qualification)|(?:resumes?|cvs?|profiles?) (?:[\w-]+ ){0,6}(?:in|as) (?:an? )?(?:(?:ms|microsoft)[ -])?word\b|registered trademark|routinely uses? standard office equipment|used under licen[sc]e|not affiliated with|(?:candidates?|applicants?) (?:will|must) (?:be subject|undergo|need to pass|complete an?\b.*check)|\bDBS\b|401\s?\(?k|403\s?\(?b|pension|paid (?:time off|vacation|leave|holidays|parental|training|lunch)|(?:medical|health|dental|vision)(?:,| and| &)(?: (?:pharmacy|prescription(?: drugs?)?|rx|behavioral health|mental health),?(?: and| &)?)? (?:medical|health|dental|vision)|employee assistance (?:program|plan)|\bwith 24\/7 access to\b|\bfree (?:\w+ )?(?:counseling|mental health|telemedicine|training)|free of charge|we offer (?:\w+ ){0,2}benefits|\bperks (?:include|like|such as)|(?:consumer|associate|employee|travel|corporate|team member|store|product|merchandise) discounts?\b|discounts? (?:program|on|to|from|at)\b|wellness (?:program|plan) (?:that|\()|\b(?:follow|like|find|visit|join|check|connect with|engage with) us\b.{0,80}\b(?:facebook|instagram|linked ?in|twitter|tik ?tok|youtube|social)|all (?:resumes|applications|inquiries)\b.{0,60}confiden|(?:health|dental|medical|life) (?:insurance|coverage|benefits)|\bPTO\b|tuition|stock options|sign[- ]on bonus|(?:quarterly|annual|discretionary|referral|performance) bonus|employee discount|(?:competitive|base|starting) (?:salary|pay|compensation)|salary range|(?:per|an) (?:hour|annum)|\/(?:hr|yr|hour|year)\b|a (?:year|hour) -|[$£€][\d,.]+k? ?(?:-|–|to) ?[$£€]|send (?:us )?(?:your|a) (?:resume|cv|cover)|(?:click|press|tap) (?:the )?.{0,12}apply|how to apply|no (?:agencies|recruiters|phone calls)|principals only|applicants?\b.*\bago|ago\b.*\bapplicants?|reviewing applicants|promoted by|clicked apply|out of 5 stars|^(?:share|save|apply(?: now)?|easy apply|show more.*|show less|report (?:this )?job|.* logo)$/i
/** The company talking about itself. Its trade is not a skill it asks for. */
const ABOUT_THEM = /\bwe\b|^our\b/i
/** "Trinity Health is a 304-bed hospital…", "Blue Signal is a leading search firm", "for over 75 years": the same without a "we". */
const ABOUT_ITSELF = (() => {
  const kind = '(?:hospital|medical cent(?:er|re)|health ?care|health system|facility|provider|company|firm|non-?profit|organi[sz]ation|agency|manufacturer|producer|distributor|retailer|supplier|contractor|developer|builder|operator|subsidiary|division|affiliate|leader|institution|university|college|brand|chain|start-?up|consultancy|employer|corporation|enterprise|network|bank)(?:s|es)?\\b'
  return new RegExp(
    [
      `^(?!.{0,60}\\b(?:this|it|there|here|position|role|job)\\b.{0,30}\\b(?:is|are)\\b)[^.]{2,90}\\b(?:is|are) (?:proud to be )?(?:an?|the|one of|among)\\b(?! (?:primary|first|main|key|single|face|link|liaison|member|plus|must)\\b)[^.]{0,100}\\b${kind}`,
      `\\b(?:a|the|one of|as an?|'s) (?:[\\w-]+ ){0,3}(?:leading|premier|largest|foremost|fastest[- ]growing|top|trusted|award[- ]winning|renowned)\\b[^.]{0,80}\\b${kind}`,
      '\\b\\d[\\d,]*[- ]bed\\b[^.]{0,60}\\b(?:hospital|facility|medical cent(?:er|re)|health ?care|health system|cent(?:er|re))\\b',
      '\\b(?:mission|vision) is to\\b',
      '^\\W*(?:(?:our|key|other|additional|these|the|its|clinical) ){0,2}(?:services|service lines|specialties|specialities|offerings)(?: offered(?: at [^.]{2,50})?)? include\\b',
      '(?:^\\W*|\\b(?:has|have|had)\\b[^.]{0,90}\\b)for (?:over|more than|nearly|almost|the (?:past|last)) (?:\\d+|a century|a decade)',
      '\\bfor (?:over|more than|nearly|almost) \\d+ years\\W*$',
      '^\\W*(?:[\\w-]+ ){1,8}(?:firm|company|organi[sz]ation|practice|agency) with (?:offices|locations|headquarters|over|more than|\\d)',
      '\\bsince (?:1[89]|20)\\d\\d\\b',
      '\\b(?:headquartered|founded|established) in\\b',
      '\\b501\\s?\\(c\\)'
    ].join('|'),
    'i'
  )
})()
/** The trades of its clients: "in banking, insurance, retail and healthcare". */
const TRADES = /\b(?:banking|bfsi|financial services|insurance|retail|cpg|fmcg|manufacturing|health-?\s?care|telecom\w*|life sciences|pharma\w*|hospitality|logistics|transportation|automotive|energy|utilities|oil (?:&|and) gas|media|entertainment|education|real estate|government|public sector|travel|high[ -]tech|aerospace|e-?commerce|consumer goods|capital markets)\b/gi
/** From here on the sentence is about who they want: "…, a leading supplier, is looking for a driver". */
const SEEKS = /\b(?:(?:is|are|'re) (?:currently |now |actively |also )?(?:seeking|looking for|looking to (?:hire|add|fill)|hiring|recruiting|searching for|in need of)|seeks(?! to (?!hire|add|fill))|needs an?)\b/i
const ABOUT_YOU = /\byou(?:r|'ll|'re|'ve)?\b|(?<!\b(?:customers?|users?|guest|client|shopping|retail|brand|patient|learning|digital|member|passenger|candidate|employee|web|online|mobile) )experience|\bmust\b|requir|proficien|knowledge|\bskill|able to|familiar|degree|certifi|licen[sc]e/i

/** Names that are always written in capitals. Shouted, REST is also a word. */
const CAPITALS = new Set(SKILLS.flatMap((s) => [s.name, ...(s.aliases ?? [])]).filter((n) => /^[A-Z][A-Z0-9]+$/.test(n) && !/^(?:REST|RAG|PALS)$/.test(n)))

/** "Thanks & Regards, …": from here on it is the recruiter's name, title and number. */
const SIGNED = /\b(?:thanks|thank you|warm(?:est)?|best|kind)\W{0,3}(?:(?:and|n|with|warm|best|kind)\W{1,3})*regards\b.*$|^\W*(?:with )?regards\b.*$/i

/** From here on a line is no sentence, but a page that lost its line breaks on the way. */
const ENDLESS = 400
/** Where its lines ended: "…paid vacation and holidays Opportunity for growth". Not inside "with Microsoft Office tools" or "in Windows and Linux". */
const GLUED = /(?=\s)(?<=(?<![\w'-])(?!(?:and|or|in|with|of|the|an?|to|for|using|as|by|on|at|from|into|our|your|their|like|via|both|than|including|is|are)\b)[a-z][\w'-]{0,30}[)\]]?)\s+(?=[A-Z][a-z]+,?\s+[a-z])/
/** Bullets that went on in one line: "· Plan the week· Meet the team". */
const IN_A_ROW = /(?<=\S)[ \t]*(?=[•·▪◦●○✓✔➢➤][ \t])/

/** Its lines again, when there are enough of them; a long sentence stays one. */
const unglued = (text: string): string[] => {
  const lines = text.length < ENDLESS ? [] : text.split(GLUED)
  return lines.length > text.length / 250 ? lines : [text]
}

interface Line {
  text: string
  nice: boolean
  /** Only a tool named here counts: the sentence is about the company. */
  them: boolean
}

function tagLines(jd: string, company: string): Line[] {
  let part: Part = 'req'
  // "Rosemount Lodge is…" is still about Rosemount Lodge Care Home.
  const own = company && new RegExp(`^${escapeRe(company.split(' ').slice(0, 2).join(' '))}(?![\\w-])`, 'i')
  return jd
    .replace(INLINE_HEAD, '$1\n')
    .replace(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/g, ' ') // a UK postcode is no acronym
    .replace(/\b(ASP|VB|ADO|Node|React|Vue|Next|Express) ?\. ?(?=(?:NET|js)\b)/gi, '$1.') // "ASP. NET" ends no sentence
    .replace(/(?<=\s)\. (?=NET\b)/g, '.')
    .replace(/\bC #(?![\w#])/g, 'C#')
    .replace(/(?<=[a-z,] )follow (?:[\w'’]+ ){1,4}(?:on|at) (?:(?:the|these|our|all) )?(?:social media(?: (?:channels|sites|pages|platforms|networks))?|facebook|instagram|linked ?in|twitter)\b/gi, ' ')
    // The foot of a page of Naukri, and its links to other jobs.
    .replace(/\bCreate Job Alert\b.{0,120}?\bFast ?Forward\b/gi, ' ')
    .replace(/(?:(?:[A-Z][\w/]*|&) ){1,5}Jobs in [A-Z][a-z]+(?: (?:(?:[A-Z][\w/]*|&) ){1,6}Jobs in [A-Z][a-z]+)+/g, ' ')
    .split(/\r?\n/)
    .flatMap((l) => (l.length > 200 ? l.split(IN_A_ROW) : l))
    .flatMap((raw): Line[] => {
      const whole = raw.trim()
      const line = whole.replace(SIGNED, '')
      part = heading(line) ?? part
      if (line !== whole) {
        // A page copied as one line goes on after it.
        if (whole.length > ENDLESS && !line) return []
        if (!line) part = 'skip'
      }
      // A whole post in one line opens with its shift or its number, and is more than that.
      if (part === 'skip' || (FACT.test(line) && (line.length < ENDLESS || /^(?:benefits|perks|compensation|company (?:profile|overview|description|information))/i.test(line))) || /^role ?: ?[^.;,]{1,60}$/i.test(line)) return []
      const bullet = BULLET.test(line)
      // "MUST HAVE EXCEL AND BLS": said quietly, Excel is Excel again; credentials keep their capitals.
      const quiet = /[a-z]/.test(line) ? line : line.replace(/[A-Z][A-Z']+/g, (w) => (w in SPELLED || CAPITALS.has(w) ? w : w[0] + w.slice(1).toLowerCase()))
      // "BLS required, PALS preferred", "5+ years in marketing, ideally B2B": the hint goes with its own clause.
      return quiet
        .replace(BULLET, '')
        .replace(/\brequired\?\s+(?=(?:no|yes)\b)/gi, 'required: ')
        // The space after a sentence gets lost on the way out of some web pages.
        .replace(/(?<=[a-z)][.;!?])(?=[A-Z][a-z])/g, ' ')
        .split(/(?<=[a-z0-9)][.;!?])\s+|,\s+(?=(?:ideally|preferably)\b)|(?<=\brequired),\s+/i)
        .flatMap(unglued)
        .filter((text) => text && !SMALL_PRINT.test(text))
        .flatMap((text) => {
          const at = bullet ? 0 : (SEEKS.exec(text.slice(0, 300))?.index ?? 0)
          const [who, wanted] = at ? [text.slice(0, at), text.slice(at)] : [text, '']
          // A page copied as one endless line is not all about the company.
          const itself = who.length < ENDLESS && ABOUT_ITSELF.test(who) && !/\b(?:reps?|techs?)\b/i.test(who) && !JOB_WORD.test(who.split(/\b(?:is|are)\b/)[0])
          const them = !bullet && !ABOUT_YOU.test(who) && (ABOUT_THEM.test(who) || (!!own && own.test(who)) || itself || (who.length < ENDLESS && new Set(who.toLowerCase().match(TRADES)).size > 3))
          return them && wanted ? [{ text: who, them }, { text: wanted, them: false }] : [{ text, them }]
        })
        .map((l) => ({ ...l, nice: part === 'nice' || NICE.test(l.text) }))
    })
}

const STOP = new Set(
  ('a about above across after again against all also an and any are as at be because been before being below between both but by can could did do does doing ' +
    'down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not of off on once ' +
    'only or other our ours out over own same she should so some such than that the their theirs them then there these they this those through to too under until up ' +
    'very was we were what when where which while who whom why will with would you your yours work working team teams role company help build building across ' +
    'experience years year strong ability skills knowledge understanding including etc using use new well great good like join looking candidate candidates ' +
    'responsibilities requirements qualifications preferred required plus must nice bonus ideal ideally opportunity benefits salary equal employer apply ' +
    'within environment based job position people support world business products product customers customer users user time high best part make ' +
    'data department hospital shift shifts manager managers engineer engineers analyst week weeks hour hours month months day days ago applicants location company across ' +
    'health insurance dental vision medical equity remote hybrid onsite office paid leave parental pto 401k holidays perks ' +
    // Filler of ordinary posts: who, when, how well, and what every job has.
    'patients students pupils children clients guests members families visitors residents staff employees associates colleagues leaders leadership departments community individuals ' +
    'patient student pupil child client guest member family visitor resident employee colleague care caring ' +
    'first second third daily weekly monthly quarterly annual annually minimum maximum least full-time part-time weekend weekends evening evenings night nights morning current ' +
    'excellent proven solid effective effectively successful successfully professional positive friendly passionate motivated organized reliable quickly quality ' +
    'keep take taking make making ensure provide providing prepare handle maintain manage check track assist answer respond meet update write create develop deliver review complete perform teach learn train ' +
    'reports report reporting meetings meeting email emails phone calls questions issues problems needs goals results standards policies procedures process processes projects project ' +
    'related relevant field degree diploma equivalent education school bachelor master high general basic advanced level multiple various different several ' +
    'store location locations nursing teaching accounting marketing engineering finance practice practices service services system systems software tools tool technology website websites content base coverage status place area areas ' +
    'development management communication growth performance success career learning training program programs programme activities materials information details documents schedule ' +
    'social graphic digital regional national global local public private clinical ' +
    'written verbal oral attention detail pressure deadlines deadline fast-paced self-starter player ability willing willingness comfortable able available physical lift stand pounds lbs').split(' ')
)

// Capitals that are places, time, pay, degrees, employers or shouting rather than a requirement.
const NOT_ACRONYM = new Set(
  ('US USA UK EU UAE NYC NYS SF LA DC EST PST CST CET EDT CDT PDT MST GMT UTC AM PM OK ASAP FAQ FAQS EEO EOE EEOC AA HR CEO CTO CFO COO CIO CMO VP SVP AVP EVP FTE PTO TBD TBC TBA NA OR AND THE FOR WE YOU CV JD ID ' +
    'LLC INC LTD LLP PLLC HQ USD GBP EUR CAD DOE OTE OT ADA ADAAA COVID CPD ECT ECTS CEU CEUS CME BA BS MA MS MD DO PA BSC MSC AAS AA HS GED GPA STEM TV PC PCS GM SDR BDR TL IT PT FT PRN WFH ET CT MT ' +
    'NYSE NASDAQ NFL NBA NHL MLB NCAA PGA YMCA DEI LGBTQ LGBTQIA BIPOC ESG EAP FSA HSA ESPP ESOP LTD STD ADD PPO HMO IRA RRSP NDA AKA VIP DIY FUN WOW FYI PS TLC SME SMB LOB BU URL PDF ATM UPS FBI CIA IRS SSN ' +
    'HCA USC UC WVU AAA ' +
    // The fields of an Indian application and its small print, the schools a post would like, and degrees that nobody can add.
    'CTC CCTC ECTC EXP DOB F2F PAN MNC LOC PVT ITES KPO LPO RPO UG PUC SSLC UGC AICTE AIU IEIL IIT IIIT NIT BITS IIM ISB ISM NSIT MCA BCA BBA PGDM PGDCA BTECH MTECH H1B C2C IST ' +
    'KIOSK MOD ICTAP CTAP MU4R NHO OGE OCGA NONE GRADES OJT DD214 RMB EMEA APAC HWY WK OS IDE DB SW HW').split(' ')
)
/** Letters that mean something else, or nothing, beside these words: "in our DNA", "FLSA status: exempt", "a TB test", "MVP savings card". */
const IN_PASSING: Record<string, RegExp> = {
  DNA: /\b(?:our|your|their|its|the|company|whose|brand)(?:['’]s)? (?:\w+ )?DNA\b/i,
  FLSA: /\bFLSA\W{0,3}(?:status|exempt|non|class|designation|code)/i,
  CCPA: /\bCCPA\b.{0,40}\b(?:notice|policy|rights)|applicants/i,
  TB: /\bTB (?:test|skin|screen|clear|shot|result|blood)|tuberculosis (?:test|screen)/i,
  HIV: /\bHIV (?:test|status)/i,
  DUI: /driv|tickets/i,
  ANSI: /accredit|food handler/i,
  MVP: /\bMVP (?:savings|card|customer)|(?:you're|be) (?:the|an?|our) MVP/i,
  GS: /\bGS ?-? ?\d|general schedule/i,
  XP: /windows|vista/i,
  PG: /^(?!.*geolog)/i,
  AHA: /\b(?:BLS|ACLS|PALS|CPR|BCLS|life support|first aid)\b/i
}
/** "FLOAT POOL OR", "TO BE", "TX FL NY": lines shouted, or a list of states. */
const SHOUTED = /(?:^|[ -])(?:OR|OF|TO|BE|IS|IT|NO|AND|THE|FOR|WITH|ON|AT|IN|BY|AS|III?)(?:$|[ -])/
/** Abbreviations several employers use, so that a post may name them in passing. Any others are often its own. */
const COMMON = new Set(
  (
    'API ISO FDA MBA OEM DOT ICU NICU PICU CVICU EHS CMA AHA CFR ROI CLIA SEC HCM JCAHO CPT SLA EPA SOAP ICH BGP OSPF EIGRP BOM PLM USDA ABET ATS FMLA MIS ANSI ASTM CAM RMA ITAR MRP MVC RDBMS HSE MEP DSP SOA ' +
    'RDS SOW NIST ASCP RCA HTTP NEC SDS GRC GLP GPS EMA SOC J2EE SAML NEPA LDAP DNA VLAN SSL TLS AML KYC PSD2 PCI DSS FAA BLA IEC PCB SDK MHE VFD FAR DFARS PMO EPC PCU FERC NERC NFPA SKU STIG IRB MSDS MES SIP ' +
    'ERISA MSHA MDM CPU ESD SQF CIP HIV RCM ASME CARF NPS PBX SNF IPC CPQ CCPA GDPR EMS FISMA CIS DB2 FLSA SCM GDP SPI HANA S4HANA MSA CSS3 HTML5 USP TMS OEE PKI MLS CCM LTL OTR ASN CMDB DCS EDR APQP PPAP BMS ' +
    'JDBC CQA BSA RTL CPM FHA RFQ VPC MPLS PDM EBS TPM SSH MSL CPE BRD HIPPA JVM RDCS OIG NCQA IPSEC GEOINT SIGINT UAS NOC DNP SWOT GUI RESPA RCRA CUCM OMS BPM LOTO EDM HPC ADT NPI AS400 CICS EJB JSP JMS YAML ' +
    'IEEE MCSE MCSA VCP RHEL LIS CRISC HL7 IATA SASB OSI CASP VOIP CDN RIS FEMA FTP EDI RMF OIDC MFA IDE RPA SNMP CFE CPCU CRNA SDET NSF HEPA CEH RHIA RHIT CCS CPC OCN CMSRN PCCN FSMA TCP COGS ROAS FOIA OFAC ' +
    'NICET NIHSS CRT CRRT DMAIC NIOSH AICPA ACH ISTQB RBAC DICOM SDN LTE I2C UART ASIC SMT EMR MDS OASIS HEDIS ACA GCSE GCSES NVQ BTEC HNC HND PGCE QTS SEN SEND EYFS CIPD AAT CIMA CIM PRINCE2 NEBOSH IOSH CSCS ' +
    'SMSTS SSSTS SIA HGV LGV NMC HCPC GMC CQC TUPE VAT HMRC PAYE RICS RIBA APM NHS IELTS ESL ELL EAL WHMIS QA QC UI'
  ).split(' ')
)
/** What a line says that asks for the letters in it, and what it says right before them. */
const CREDENTIAL = /certif|licen[sc]|regist|accredit|credential|qualif|degree|required|preferred/i
const ASKED = /(?:experience (?:with|in|using)|knowledge of|proficien\w* (?:in|with)|familiar\w* with|understanding of|certifi\w* in|trained in|training in|skilled in)\s(?:[\w&,/() -]{0,40}\s)?$/i
/** A line that asks for something, so that capitals in it name a licence, a standard or a system. */
const ASKS = /standard|regulat|complian|\bcodes?\b|protocol|systems?\b|software|\btools?\b|platform|method|framework|polic|principle|environment|unit\b|using|\buse\b|training|such as|e\.g\.|including/i

// A job title's seniority is not a skill: "senior backend" is a fragment of "Senior Backend Engineer".
const SENIORITY = new Set('senior junior lead staff principal mid entry level head chief associate intern sr jr'.split(' '))
// Traits every posting asks for; writing "excellent communication" into a resume adds nothing.
const SOFT = new Set(['communication'])
/** Mean something in a technical post, and everything or nothing in any other. */
const TECH_SENSE = new Set(['monitoring', 'security', 'documentation', 'accessibility', 'caching', 'scalability', 'prototyping', 'incident response', 'virtualization', 'scripting', 'backups'])
/** Work that makes a post a technical one, though it names no language or platform. */
const IT_WORK = new Set(
  'network administration|TCP/IP|LAN/WAN|routing and switching|information security|network security|firewalls|VPN|DNS|DHCP|cybersecurity|SIEM|system administration|virtualization|penetration testing|vulnerability management|identity and access management|encryption|database administration|relational databases|software testing|test automation|software development|web development|front-end development|back-end development|DevOps|SRE|microservices|hardware troubleshooting|operating systems|ITSM|SDLC'.split('|')
)
/** Asked for only where languages are the subject: "French fries" is a dish. */
const SPOKEN = new Set('Spanish French German Portuguese Mandarin Cantonese Arabic Hindi Italian Japanese Korean Russian Vietnamese Tagalog Polish'.split(' '))
export const isSpoken = (name: string): boolean => SPOKEN.has(name)
/** "Spanish is a plus", "Spanish or Portuguese", "Spanish" on a line of its own. */
const JUST_LANGUAGE = /^\W*(?:[A-Z][a-z]+(?:\s*[\/,&]\s*|\s+(?:and|or)\s+))*[A-Z][a-z]+(?:\W*$|\s*\(|,?\s+(?:is|are|an?|as|preferred|required|helpful|desired|desirable|speaking|speakers?|skills|ability)\b)/
const ON_LANGUAGE = /language|fluen|bilingual|speak|spoken|proficien|native|conversational|written|English/i

/** Credentials a resume often spells out: "RN" is met by "Registered Nurse". */
const SPELLED: Record<string, string> = {
  RN: 'registered nurse', LPN: 'licensed practical nurse', NP: 'nurse practitioner', BSN: 'bachelor of science in nursing', ADN: 'associate degree in nursing',
  MSN: 'master of science in nursing', DNP: 'doctor of nursing practice', BLS: 'basic life support', ACLS: 'advanced cardiovascular life support',
  PALS: 'pediatric advanced life support', CEN: 'certified emergency nurse', CNA: 'certified nursing assistant', ICU: 'intensive care unit',
  CPA: 'certified public accountant', CFA: 'chartered financial analyst', PMP: 'project management professional', MBA: 'master of business administration',
  CSCP: 'certified supply chain professional', SHRM: 'society for human resource management', PE: 'professional engineer', EIT: 'engineer in training',
  EMT: 'emergency medical technician', LCSW: 'licensed clinical social worker', PHR: 'professional in human resources', QTS: 'qualified teacher status',
  SEND: 'special educational needs', EAL: 'english as an additional language', ESL: 'english as a second language', OSHA: 'occupational safety and health'
}

/** A term and its singular or plural: "payments" finds "payment". */
function termPattern(term: string): RegExp {
  const words = term.split(/\s+/).map((w) => {
    const base = /[^s]s$/i.test(w) && w.length > 3 ? w.slice(0, -1) : w
    return `${escapeRe(base)}(?:s|es)?`
  })
  return new RegExp(`(?<![\\w+#.&])${words.join('[\\s-]+')}(?![\\w+#&]|\\.\\w)`, 'gi')
}

const STATE = new Set('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MI MN MO MT NE NV NH NJ NM NY NC ND OH OK OR RI SC SD TN TX UT VT VA WA WV WI WY DC'.split(' '))

const KNOWN = new Set(SKILLS.flatMap((s) => [s.name, ...(s.aliases ?? [])]).map((n) => n.toLowerCase()))

/** What the names of skills end in, taken from the skill lists of a million posts. "Radiation therapy" is one, "perfect fit" is not. */
const HEADS = new Set(
  ('therapy care systems analysis development design planning engineering maintenance standards procedures testing software compliance operations coordination monitoring control assessment administration ' +
    'regulations technology techniques documentation preparation safety research nursing evaluation handling law laws processing security science surgery counseling controls architecture optimization inspection inspections ' +
    'construction marketing modeling models cleaning scheduling treatment drawings methods audits auditing prevention collection manufacturing interpretation codes installation imaging integration consulting instruction ' +
    'calculations analytics automation verification disorders production dentistry troubleshooting investigations repair repairs negotiation selling psychology validation banking assembly advocacy forecasting governance ' +
    'detection drafting diagnosis mechanics reconciliation diagrams rehabilitation staffing litigation coding finance surveys procurement sampling intervention interventions merchandising sourcing scripting education ' +
    'reporting accounting medicine programming writing lending underwriting chemistry biology machinery instruments generation discovery').split(' ')
)

/** "Harris Health System (HHS)": what an employer calls itself is not asked of anyone. */
function ownLetters(text: string, company: string): Set<string> {
  const names = [...text.matchAll(/((?:[A-Z][\w&.'-]+ (?:(?:of|the|and|for|&) )*){1,7})\(([A-Z]{2,6})\)/g)]
  const initials = company.replace(/[^A-Z]/g, '')
  return new Set([initials, ...names.filter((m) => /universit|college|hospital|cent(?:er|re)|county|department|agency|institute|school|health|compan|corporation|\binc\b|group|services|society|foundation|association|network|bank|city|state|district|authority|administration|church/i.test(m[1])).map((m) => m[2])])
}

/** What the lists above don't know: acronyms where something is asked for, the job's own subject, and phrases the post comes back to. */
function otherTerms(lines: (Line & { rest: string })[], company: string, title: string, jd: string): Keyword[] {
  const employer = new Set(company.toLowerCase().split(/[^a-z0-9'-]+/).filter(Boolean))
  const theirs = ownLetters(jd, company)
  const inTitle = (w: string): boolean => title.toLowerCase().includes(w.toLowerCase())
  type Seen = Map<string, { n: number; nice: boolean; name: boolean }>
  const seen = (into: Seen, k: string, nice: boolean, name = false): void => {
    const c = into.get(k)
    if (c) {
      c.n++
      c.nice &&= nice
      c.name &&= name
    } else into.set(k, { n: 1, nice, name })
  }
  const acronyms: Seen = new Map()
  const papers = new Set<string>()
  const words: Seen = new Map()
  for (const { rest, text, nice, them } of lines) {
    // Acronyms (ICU, ACLS, QTS, CPA) name licences, units and qualifications; one mention is enough.
    // Side by side they name one thing: "PCI DSS", not "PCI" and "DSS".
    if (!them && (nice || ABOUT_YOU.test(text) || ASKS.test(text) || text.split(/\s+/).length < 9))
      for (const m of rest.matchAll(/(?<![\w.-])[A-Z][A-Z0-9]{1,5}s?(?:[ -][A-Z][A-Z0-9]{1,5}s?)*(?![\w-]|\.\w)/g)) {
        const a = m[0].replace(/s\b/g, '')
        if (/^[IVX]+$/.test(a) || SHOUTED.test(a) || IN_PASSING[a]?.test(text) || a.split(' ').every((x) => STATE.has(x)) || theirs.has(a) || a.split(/[ -]/).some((x) => FILLER.has(x.toLowerCase()))) continue
        if (!a.split(/[ -]/).some((x) => COMMON.has(x)) && !CREDENTIAL.test(text) && !ASKED.test(rest.slice(0, m.index))) continue
        if (!/[A-Z].*[A-Z]/.test(a) || employer.has(a.toLowerCase()) || STOP.has(a.toLowerCase()) || KNOWN.has(a.toLowerCase()) || a.split(/[ -]/).every((x) => NOT_ACRONYM.has(x))) continue
        seen(acronyms, a, nice)
        // "CNL certification", "certified in CNL". An SSL certificate is something else.
        if (!/^(?:SSL|TLS)/.test(a) && (/^\s*(?:certif|licen[sc]|credential)/i.test(rest.slice(m.index + m[0].length)) || /\b(?:certified|licensed) (?:(?:as|in) )?(?:an? )?$/i.test(rest.slice(0, m.index)))) papers.add(a)
      }
    const plain = (w: string | undefined, min: number): boolean => {
      const l = w?.toLowerCase() ?? ''
      return l.length >= min && /^[a-z]/.test(l) && !/^[A-Z0-9-]+$/.test(w!) && !STOP.has(l) && !SENIORITY.has(l) && !employer.has(l) && !/ly$|'(?:re|ll|ve|t|d|m)$/.test(l) && !JOB_WORD.test(l)
    }
    rest.split(/[^A-Za-z0-9'\s-]+/).forEach((phrase, p) => {
      const ws = phrase.trim().split(/\s+/).map((w) => w.replace(/'s$/, ''))
      ws.forEach((w, i) => {
        if (!plain(w, 4) || (them && !inTitle(w))) return
        // The first word of a line is nearly always a verb: "Prepare…", "Assists…".
        if (p || i) seen(words, w.toLowerCase(), nice, /^[A-Z]/.test(w))
        if (plain(ws[i + 1], 3)) seen(words, `${w} ${ws[i + 1]}`.toLowerCase(), nice, /^[A-Z]/.test(w) && /^[A-Z]/.test(ws[i + 1]))
      })
    })
  }
  const out: Keyword[] = [...acronyms].map(([name, v]) => ({ name, kind: papers.has(name) ? 'credential' : 'term', required: !v.nice, mentions: v.n, exact: true }))
  for (const [k, v] of words) {
    // A lone word has to be what the job title is about. Always in capitals, it's a place or a person.
    const [first, second] = k.split(' ')
    // "Exceeding targets", "maintains equipment": a verb asks for nothing by itself.
    if (v.name || FILLER.has(first) || (second ? !HEADS.has(second) || HOLLOW.has(first) || /(?:ing|ed|ly|[^s]s|['-])$/.test(first) : v.n < 2 || !inTitle(k) || NOT_ALONE.has(first) || TOWNS.has(first))) continue
    if (!k.includes(' ') && [...words].some(([p, pv]) => p.includes(' ') && p.split(' ').includes(k) && pv.n >= 2 && pv.n >= v.n)) continue
    out.push({ name: k, kind: 'term', required: !v.nice, mentions: v.n })
  }
  return out.sort((a, b) => Number(!!b.exact) - Number(!!a.exact) || b.mentions - a.mentions).slice(0, 12)
}

const NO_NEED = /(?<!required\W{1,3})\b(?:no|non|without|(?:don['’]t|doesn['’]t|do not|does not|not|never) (?:need|require)|no need for)[\s-]+(?:(?:an?|any|prior|previous|formal|specific|direct|special|additional|active|current|valid|college|state|(?:experience|knowledge|background|training) (?:with|in|of|using))\s+)*$/i
const NOT_NEEDED =
  /^(?:[\s-]+(?:certificat(?:e|ion)s?|licen[sc]es?|licensure|experience|degree|skills?|knowledge|background|training))*(?:\s*[:(–-]\s*|\s+(?:(?:is|are)\s+)?)(?:not|(?<=\s)(?:is|are)n['’]t)\s+(?:required|needed|necessary|mandatory|essential|a must|a requirement|a prerequisite)\b(?!.{0,25}\b(?:but|though|plus|prefer|helpful))|^\W*required\W{1,3}no\b/i
/** "No CDL required", "non-CDL", "no cold calling or door knocking", "Excel is not needed": named, but nobody asks for it. */
function unasked(text: string, spots: Spot[]): Set<Spot> {
  const out = new Set<Spot>()
  let last: Spot | undefined
  for (const s of [...spots].sort((a, b) => a.at - b.at)) {
    if (NO_NEED.test(text.slice(Math.max(0, s.at - 80), s.at)) || NOT_NEEDED.test(text.slice(s.end, s.end + 90)) || (last && out.has(last) && /^\s*,?\s*n?or\s+(?:an?\s+|any\s+)?$/i.test(text.slice(last.end, s.at)))) out.add(s)
    last = s
  }
  return out
}

export function extractKeywords(jd: string): Keyword[] {
  const { company, role } = readPost(jd)
  const top = (role && jd.split(/\r?\n/).find((l) => l.toLowerCase().includes(role.toLowerCase()))) || ''
  // A post without line breaks names the job in the middle of its text.
  const title = top.length > 130 ? role : top
  const lines = tagLines(jd, company).map((l) => ({ ...l, ...skillSpots(l.text, jd) }))
  const kinds = new Map(SKILLS.map((s) => [s.name, s.kind]))
  // "GitLab is hiring" names the employer. "Experience with GitLab" asks for it, there too.
  const employer = company.toLowerCase().replace(/,?\s+(?:inc|llc|ltd|corp|corporation|co|company|technolog(?:y|ies)|software|systems|labs|group|holdings|international|north america|usa?)\b.*$/, '')
  const theirs = (text: string, { at, end }: Spot): boolean => {
    const [here, said] = [text.slice(at).toLowerCase(), text.slice(at, end).toLowerCase()]
    // "RAYUS Radiology" runs a practice; the marketing job there asks for no radiology.
    const inName = employer.includes(' ') && employer.includes(said) ? text.toLowerCase().lastIndexOf(employer, at) : -1
    if (inName >= 0 && inName + employer.length >= end) return true
    return !!employer && (said === employer || (employer.startsWith(`${said} `) && here.startsWith(employer.split(' ').slice(0, 2).join(' ')))) && !ASKED.test(text.slice(0, at))
  }
  const found = new Map<string, Keyword>()
  const ways = new Map<string, Map<string, number>>()
  // Once a post says that you work under a nurse, "the RN" is that nurse all through it.
  const others = new Set(lines.flatMap((l) => l.spots.filter((s) => isTheirs(l.text, s)).map((s) => s.name)))
  if (others.size) for (const s of skillSpots(title, jd).spots) others.delete(s.name)
  for (const l of lines) {
    const no = unasked(l.text, l.spots)
    for (const spot of l.spots) {
      const { name } = spot
      const kind = kinds.get(name)!
      if (no.has(spot) || isTeam(l.text, spot) || isSomeone(l.text, spot, title) || theirs(l.text, spot) || isTheirs(l.text, spot) || (others.has(name) && !HELD_BY_YOU.test(l.text.slice(Math.max(0, spot.at - 50), spot.at) + l.text.slice(spot.end, spot.end + 50)))) continue
      // "Kitchen Manager" over a post doesn't ask for kitchen management. "Java Developer" does ask for Java.
      if (SOFT.has(name) || ((l.them || title.includes(l.text) || isPlace(l.text, spot)) && kind === 'field') || (SPOKEN.has(name) && !ON_LANGUAGE.test(l.text.replace(name, '')) && !(l.text.trim().startsWith(name) && JUST_LANGUAGE.test(l.text)))) continue
      const way = l.text.slice(spot.at, spot.end).replace(/\s+/g, ' ')
      if (!ways.has(name)) ways.set(name, new Map())
      ways.get(name)!.set(way, (ways.get(name)!.get(way) ?? 0) + 1)
      const k = found.get(name)
      if (k) {
        k.mentions++
        k.required ||= !l.nice
      } else found.set(name, { name, kind, required: !l.nice, mentions: 1 })
    }
  }
  const technical = [...found.values()].filter(isTechnical).length + Number(/\b[CR] (?:programming|language)\b/.test(jd))
  if (!IT_TITLE.test(title) && technical + [...found.keys()].filter((n) => IT_WORK.has(n)).length < 2) for (const n of TECH_SENSE) found.delete(n)
  // A recruiter is told whom to find, not what to write programs in.
  if (/recruit|talent acquisition|\bstaffing (?:associate|coordinator|consultant|manager|specialist|supervisor)/i.test(title) && !/\b(?:architect|developer|engineer|programmer|tester)s?\b/i.test(title)) for (const k of [...found.values()]) if (isTechnical(k) && k.name !== 'Excel') found.delete(k.name)
  // A word such as "Go" or "Segment" needs other tools around it; one that programs needs other technology.
  const tools = [...found.values()].some((k) => k.kind === 'tool' && !isWord(k))
  for (const k of [...found.values()]) if (isWord(k) && !technical && !(tools && k.kind === 'tool')) found.delete(k.name)
  for (const l of lines)
    for (const names of choices(l.text, l.spots))
      for (const n of names) {
        const k = found.get(n)
        if (k) k.alternatives = [...new Set([...(k.alternatives ?? []), ...names.filter((x) => x !== n)])]
      }
  for (const k of found.values()) {
    const said = [...ways.get(k.name)!]
    if (!said.some(([w]) => saysSo(k.name, w))) k.as = said.reduce((a, b) => (b[1] > a[1] ? b : a))[0]
  }
  const names = [...found.keys()].map((n) => n.toLowerCase())
  const raw = otherTerms(lines, company, title, jd).filter((t) => !names.some((n) => n.includes(t.name.toLowerCase())))
  // "Supply Chain Analyst" gives "supply chain" and "chain analyst"; the second is a fragment.
  const all = [...names, ...raw.map((t) => t.name.toLowerCase())]
  const terms = raw.filter((t) => {
    const [first, second] = t.name.toLowerCase().split(' ')
    return !second || !all.some((n) => n !== t.name.toLowerCase() && n.endsWith(` ${first}`))
  })
  return [...found.values(), ...terms].sort((a, b) => Number(b.required) - Number(a.required) || Number(a.kind === 'term' && !a.exact) - Number(b.kind === 'term' && !b.exact) || b.mentions - a.mentions)
}

const N = '(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?:\\s?\\(\\d{1,2}\\+?\\))?'
/** "Zero to two years" is a range. "Zero years" is nothing to ask for. */
const YEARS = new RegExp(`\\b(?:${N}\\+?|zero(?:\\s?\\(0\\))?(?=\\s*(?:-|–|to)\\s*${N}))(?:\\s*(?:-|–|to)\\s*${N}\\+?)?\\s*(?:years?|yrs?)\\b`, 'gi')
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
/** "three (3) to five yrs" as "3–5 years". */
const yearsSaid = (t: string): string =>
  t
    .toLowerCase()
    .replace(/\s*\(\d+\+?\)/g, '')
    .replace(/[a-z]+/g, (w) => (NUMBERS.includes(w) ? String(NUMBERS.indexOf(w)) : w))
    .replace(/\s*(?:-|–|\bto\b)\s*(?=\d)/, '–')
    .replace(/\s*(?:years?|yrs?)$/, '')
    .replace(/^(.*)$/, (n) => `${n} ${n === '1' ? 'year' : 'years'}`)
/** "18 years or older" is an age, and so is "18+ years" where nobody speaks of experience. */
const isAge = (years: string, before: string, after: string): boolean => /\bage[sd]?:?\s*$/i.test(before) || /^[’']?[\s-]*(?:old|of age|in age|(?:or|and|&) (?:older|over|above|up)|ago)\b/i.test(after) || (/^(?:16|18|21)\b/.test(years) && !/^.{0,60}experience/i.test(after))
/** How long the post wants someone to have done this; not how long the company has. */
function yearsAsked(jd: string): string[] {
  const lines = tagLines(jd, readPost(jd).company)
    // "3+ years in retail, furniture preferred" is still three years; a year that is only nice to have waits for one that isn't.
    .sort((a, b) => Number(a.nice) - Number(b.nice))
    .filter((l) => !l.them)
    .flatMap(({ text, nice }) => [...text.matchAll(YEARS)].filter((m) => (m.index < 3 || m[0].includes('+') || /experience|background|minimum|at least|work(?:ing|ed) (?:as|in|with)/i.test(text)) && !/(?:for|over|past|last|than|within|first|every)\s*$/i.test(text.slice(0, m.index).replace(/\bthe\s*$/, '')) && !isAge(m[0], text.slice(0, m.index), text.slice(m.index + m[0].length))).map((m) => ({ nice, years: yearsSaid(m[0]) })))
  return [...new Set(lines.filter((l) => !l.nice || lines[0].nice).map((l) => l.years))].slice(0, 3)
}

export function resumeText(doc: ResumeDoc): string {
  const b = doc.data.basics
  const parts = [b.name, b.headline, b.location, ...b.links.map((l) => `${l.label} ${l.url}`)]
  for (const s of doc.data.sections) {
    parts.push(s.title)
    if (s.kind === 'text') parts.push(s.body)
    if (s.kind === 'entries') for (const e of s.items) parts.push(e.title, e.subtitle, e.location, e.urlLabel, ...e.bullets)
    if (s.kind === 'skills') for (const r of s.items) parts.push(r.label, r.value)
    if (s.kind === 'list') for (const l of s.items) parts.push(l.text)
  }
  return parts.join('\n').replace(/\*\*|\*|\[([^\]]*)\]\([^)]*\)/g, '$1')
}

export function texText(tex: string): string {
  const body = tex.includes('\\begin{document}') ? tex.slice(tex.indexOf('\\begin{document}')) : tex
  return body
    .replace(/(?<!\\)%.*$/gm, '')
    .replace(/\\(?:href|url)\{[^}]*\}/g, ' ')
    .replace(/\\[a-zA-Z@]+\*?(\[[^\]]*\])?/g, ' ')
    .replace(/[{}$&~^_]/g, ' ')
    .replace(/\\([#%&_$])/g, '$1')
}

/** How often a text shows a keyword. */
function hitsIn(text: string, whole = text): (k: Keyword) => number {
  const skills = countSkills(text, whole)
  return (k) => {
    if (k.kind === 'term' && !k.exact) return count(text, [termPattern(k.name)])
    if (!k.exact) return skills.get(k.name) ?? 0
    const long = k.name.split(/[ -]/).flatMap((a) => own(SPELLED, a) ?? [])
    return count(text, [new RegExp(`(?<![\\w+#.&])${k.name.split(/[ -]/).map(escapeRe).join('[\\s-]')}s?(?![\\w+#&]|\\.\\w)`, 'g'), ...long.map((t) => pattern(t))])
  }
}

const weight = (k: Keyword): number => (k.kind === 'term' ? 0.5 : 1) * (k.required ? 2 : 1)

/** What a post asks for that each line shows, and how much that counts for, in all and one by one. */
export function shownBy(jd: string, lines: string[]): { names: string[]; each: number[]; worth: number }[] {
  const keywords = extractKeywords(jd)
  const whole = lines.join('\n')
  return lines.map((l) => {
    const hits = hitsIn(l, whole)
    const shown = keywords.filter((k) => hits(k) || (k.kind !== 'term' && doing(k.name, l)))
    const each = shown.map(weight)
    return { names: shown.map((k) => k.name), each, worth: each.reduce((sum, w) => sum + w, 0) }
  })
}

export function matchJob(jd: string, resume: string): JobMatch {
  const inResume = countSkills(resume)
  const times = hitsIn(resume)
  const keywords = extractKeywords(jd).map((k): KeywordMatch => {
    const hits = times(k)
    return { ...k, found: hits > 0, hits }
  })
  for (const k of keywords)
    if (!k.found) {
      const alt = keywords.find((o) => o.found && k.alternatives?.includes(o.name))?.name
      // What they did says more than another name does.
      if (!alt && k.kind !== 'term') k.said = doing(k.name, resume) ?? undefined
      if (!k.said) k.coveredBy = alt ?? impliedBy(k.name, inResume)
    }
  const total = keywords.reduce((s, k) => s + weight(k), 0)
  const got = keywords.reduce((s, k) => s + (k.found || k.coveredBy || k.said ? weight(k) : 0), 0)
  return { keywords, score: total ? Math.round((got / total) * 100) : 0, years: yearsAsked(jd) }
}
