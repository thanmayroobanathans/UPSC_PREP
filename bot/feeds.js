// Public RSS feeds. Each story is stored and sent as a headline, a link and a syllabus tag, never as article text or a newspaper PDF.
// The Indian Express is not here because its site refuses requests from GitHub's servers (HTTP 403 on 25 Dec 2026).
// [source, address, starting weight]
module.exports.FEEDS = [
  ['The Hindu, Editorial', 'https://www.thehindu.com/opinion/editorial/feeder/default.rss', 3],
  ['The Hindu, Lead', 'https://www.thehindu.com/opinion/lead/feeder/default.rss', 2.5],
  ['The Hindu', 'https://www.thehindu.com/news/national/feeder/default.rss', 0],
  ['The Hindu, Economy', 'https://www.thehindu.com/business/Economy/feeder/default.rss', 1],
  ['The Hindu, World', 'https://www.thehindu.com/news/international/feeder/default.rss', 0],
  ['The Hindu, Science', 'https://www.thehindu.com/sci-tech/feeder/default.rss', .5],
  ['The Economic Times, Economy', 'https://economictimes.indiatimes.com/news/economy/rssfeeds/1373380680.cms', 1],
  ['The Wall Street Journal, World', 'https://feeds.content.dowjones.io/public/rss/RSSWorldNews', 0],
  ['BusinessLine, Economy', 'https://www.thehindubusinessline.com/economy/feeder/default.rss', .5],
  ['Mint, Economy', 'https://www.livemint.com/rss/economy', 0],
  ['LiveLaw', 'https://www.livelaw.in/google_feeds.xml', -1.5],
  ['BBC, World', 'https://feeds.bbci.co.uk/news/world/rss.xml', 0],
  ['The Diplomat', 'https://thediplomat.com/feed/', 0],
  ['UN News', 'https://news.un.org/feed/subscribe/en/news/all/rss.xml', 0],
  ['Mongabay India', 'https://india.mongabay.com/feed/', .5],
  ['Carbon Brief', 'https://www.carbonbrief.org/feed/', .5],
  ['NASA', 'https://www.nasa.gov/feed/', -1],
  ['PIB', 'https://www.pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3&reg=3', .5],
  ['RBI', 'https://rbi.org.in/pressreleases_rss.xml', 0],
];

// [paper, syllabus line, words that point to it]. A leading * marks a strong word, worth double.
module.exports.TAGS = [
  ['gs2', 'Judiciary', '*supreme court|*high court|*constitution bench|judgment|verdict|judiciary|collegium|chief justice of india|\\bpil\\b|public interest litigation'],
  ['gs2', 'Constitution and rights', '*constitution|constitutional|*fundamental right|*article \\d+|preamble|amendment bill|*basic structure|right to privacy|free speech|personal liberty|sedition'],
  ['gs2', 'Parliament and legislatures', '*parliament|lok sabha|rajya sabha|speaker|standing committee|joint committee|private member|question hour|money bill|legislative assembly|ordinance|\\bbill\\b'],
  ['gs2', 'Federalism', '*federal|*governor|centre-state|gst council|*finance commission|inter-state|river water dispute|cauvery|president\'s rule|*delimitation|devolution|special status'],
  ['gs2', 'Elections and representation', '*election commission|electoral roll|electoral bond|one nation one election|anti-defection|model code|\\bevm|\\bsir\\b'],
  ['gs2', 'Local government', '*panchayat|gram sabha|municipal corporation|urban local bod'],
  ['gs2', 'Governance and transparency', '*right to information|\\brti\\b|e-governance|digital public infrastructure|aadhaar|\\bcag\\b|lokpal|civil service|vigilance commission|data protection'],
  ['gs2', 'Health', '*public health|health ministry|*vaccin|tuberculosis|malaria|dengue|ayushman|nutrition|anaemia|drug regulator|cdsco|antimicrobial|maternal|mental health|world health organi|healthcare|health workforce|hospital|medical education|ebola'],
  ['gs2', 'Education', '*education policy|\\bncert\\b|\\bugc\\b|higher education|school education|literacy|learning outcome|university reform|\\bnta\\b'],
  ['gs2', 'Welfare and vulnerable sections', '*scheduled caste|*scheduled tribe|tribal|indigenous|tribes|social media|reservation|transgender|persons with disabilit|welfare scheme|manual scaveng|rural employment|mgnrega|minority|child labour|caste census'],
  ['gs2', 'India and its neighbourhood', '*china|pakistan|bangladesh|sri lanka|nepal|bhutan|maldives|myanmar|afghanistan|line of actual control|indus waters'],
  ['gs2', 'International relations', '*bilateral|*foreign minister|jaishankar|foreign secretary|\\bquad\\b|\\bbrics\\b|\\bg20\\b|\\bg7\\b|\\bsco\\b|asean|summit|treaty|united nations|security council|\\bnato\\b|sanction|ceasefire|ukraine|west asia|\\biran\\b|israel|gaza|diaspora|indo-pacific|strategic partnership'],
  ['gs3', 'Growth, inflation and banking', '*\\brbi\\b|*reserve bank|*inflation|repo rate|monetary policy|\\bgdp\\b|\\bgva\\b|rupee|bank credit|banking system|banks\\b|npa|liquidity|core sector|economic growth|\\bcpi\\b|\\bwpi\\b|current account|forex reserve'],
  ['gs3', 'Budget and taxation', '*fiscal|*union budget|\\bgst\\b|income tax|tax revenue|disinvestment|public debt|economic survey|capital expenditure|cess\\b'],
  ['gs3', 'Trade and industry', '*free trade agreement|*trade deal|*trade war|trade agreement|industrial|\\bfta\\b|*tariff|exports|imports|\\bwto\\b|manufactur|production-linked|semiconductor|\\bmsme|startup|foreign direct investment|\\bfdi\\b|labour code|critical mineral|rare earth'],
  ['gs3', 'Agriculture and food', '*farmer|*minimum support price|\\bmsp\\b|agricultur|crop|fertili|irrigation|food security|foodgrain|procurement|pulses|kharif|rabi\\b|dairy|fisher'],
  ['gs3', 'Infrastructure and energy', '*renewable|solar|surya ghar|wind power|*nuclear power|\\bcoal\\b|electricity|power sector|green hydrogen|railway|highway|\\bport\\b|airport|logistics|battery storage|electric vehicle'],
  ['gs3', 'Science and technology', '*\\bisro\\b|satellite|*artificial intelligence|\\bai\\b|quantum|biotech|genom|gene |crispr|space mission|gaganyaan|chandrayaan|\\bnasa\\b|language model|telescope|physic|superconduct|deepfake'],
  ['gs3', 'Environment and climate', '*climate|*biodivers|carbon|emission|\\bcop\\s?\\d\\d|pollution|air quality|\\baqi\\b|wetland|ramsar|forest|wildlife|tiger|elephant|species|environmental impact|plastic|groundwater|glacier|aravalli|green tribunal|\\bngt\\b'],
  ['gs3', 'Disaster management', '*disaster|cyclone|flood|earthquake|landslide|heatwave|cloudburst|\\bndma\\b|early warning'],
  ['gs3', 'Internal security', '*terror|*naxal|maoist|insurgen|cyber|money laundering|border security|\\bbsf\\b|\\bnia\\b|\\bafspa\\b|drug traffick|narco|\\buapa\\b|manipur'],
  ['gs3', 'Defence', '*\\bdrdo\\b|missile|indian navy|indian army|air force|defence ministry|defence procurement|fighter jet|submarine|military exercise|indigenis'],
  ['gs1', 'Heritage and culture', '*unesco|heritage|archaeolog|excavat|monument|classical language|manuscript|temple architecture|inscription|\\basi\\b|folk art'],
  ['gs1', 'Modern and world history', '*freedom struggle|freedom fighter|birth anniversary|colonial|partition of india|world war|ambedkar|mahatma gandhi'],
  ['gs1', 'Society', '*gender|women\'s|patriarch|fertility rate|ageing|population|*census|migration|migrant|urbanis|caste|communal|secular|dowry|marriage'],
  ['gs1', 'Geography', '*monsoon|el ni[nñ]o|la ni[nñ]a|volcan|tectonic|ocean current|himalaya|\\bimd\\b|western disturbance|river basin|arctic|antarctic'],
  ['gs4', 'Ethics and probity', '*ethic|corruption|conflict of interest|integrity|whistleblow|accountability|moral'],
].map(([paper, topic, words]) => ({ paper, topic, words: words.split('|').map(w => ({ k: w[0] === '*' ? 2 : 1, re: new RegExp((/^\*?\\b/.test(w) ? '' : '\\b') + w.replace(/^\*/, ''), 'i') })) }));

// Local crime, sport, film, party quarrels and listings: rarely worth an aspirant's time.
module.exports.NOISE = /\b(cricket|ipl|football|olympi|bollywood|actor|actress|film|movie|box office|trailer|celebrity|horoscope|lottery|gold price|share price|stock pick|stocks? to (?:buy|watch)|sensex|nifty|multibagger|small-?caps?|dividend|live updates?|news updates|wrapped|look back|year in review|best phones?|review:|in pictures|photos|watch:|murder|rape|stabb|beheaded|kidnap|suicide|assault|shot dead|killed|kills|road accident|dies in|found dead|held for|arrested|slams|hits out|war of words|jibe|mocks|takes a dig|recruitment|admit card|result declared|crossword|quiz|recipe|weather today|traffic|cartoon|letters to the editor|money market operations|auction results?|auction of|treasury bills?|jihad|corrections and clarifications)\b/i;

// Headlines built around a party or a politician are often about the quarrel, not the policy. They lose points, whichever party it is.
module.exports.PARTY = /\b(bjp|rss|congress|cong\.|aap|dmk|aiadmk|tmc|trinamool|cpi|shiv sena|ncp|tdp|jd\(u\)|rjd|samajwadi|bsp|modi|rahul|amit shah|kharge|kejriwal|mamata|stalin|himanta|yogi|owaisi|trump)\b/i;
