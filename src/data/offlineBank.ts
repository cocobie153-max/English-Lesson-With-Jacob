import type {
  GenerateContentRequest,
  GeneratedDialogue,
  GeneratedLetter,
  GeneratedSentenceItem,
  GeneratedSpeakingItem,
  GeneratedStory,
} from "../utils/aiGenerate";
import { ESSENTIAL_WORDS } from "./essential1000";
import { DAILY_WORDS } from "./wordsData";

// Built-in offline fallback bank (~70% simple English / ~30% Mizo).
// Used seamlessly when all API models hit rate limits or the learner is offline.

const INTERVIEW_QUESTIONS_BANK: {
  category: string;
  tags: string[];
  question: string;
  answer: string;
  tipMz: string;
}[] = [
  {
    category: "Job",
    tags: ["job", "work", "office", "career", "intro"],
    question: "Tell me about yourself in short.",
    answer:
      "Good morning. My name is Jacob, and I am from Mizoram. I am hardworking, polite, and eager to learn new skills. I enjoy working in a team and completing my duties on time.",
    tipMz: "Name, khawi atanga lo kal nge, and 2 strengths sawi tawi rawh.",
  },
  {
    category: "Job",
    tags: ["job", "strength", "work", "skill"],
    question: "What are your biggest strengths?",
    answer:
      "My main strengths are discipline, honesty, and willingness to learn. Even when a task is new, I ask clear questions and keep improving until it is done well.",
    tipMz: "Strength 2 emaw 3 sawi la, short example dah tel rawh.",
  },
  {
    category: "Job",
    tags: ["job", "weakness", "improve", "work"],
    question: "What is one weakness you are working on?",
    answer:
      "Earlier, I felt nervous speaking English in front of strangers. Now I practice speaking for 15 minutes every day, and my confidence is growing steadily.",
    tipMz: "Weakness tak tak sawi la, engtin nge i siam that mek tih sawi tel rawh.",
  },
  {
    category: "Job",
    tags: ["job", "hire", "why", "company"],
    question: "Why should we hire you for this role?",
    answer:
      "You should hire me because I am reliable, quick to learn, and committed to giving my best work every day. I respect deadlines and work smoothly with colleagues.",
    tipMz: "Company tan eng nge i tangkaina tur chiang takin sawi rawh.",
  },
  {
    category: "Job",
    tags: ["job", "pressure", "stress", "team"],
    question: "How do you handle work pressure or difficult customers?",
    answer:
      "I stay calm, listen carefully, and solve the problem step by step. When pressure is high, I focus on the most urgent task first and ask for guidance if needed.",
    tipMz: "Thinrim lovin, 'stay calm and listen' tih concept hmang rawh.",
  },
  {
    category: "Job",
    tags: ["job", "goal", "future", "5 years"],
    question: "Where do you see yourself in five years?",
    answer:
      "In five years, I want to grow into a skilled and trusted member of this organization, take on more responsibility, and help guide new team members.",
    tipMz: "I thangchho duh tih leh company-ah i awm rei duh tih lantir rawh.",
  },
  {
    category: "College",
    tags: ["college", "admission", "study", "course", "student"],
    question: "Why did you choose this college and course?",
    answer:
      "I chose this college because it has good teachers and a disciplined study environment. This course matches my interests and will prepare me for a strong career.",
    tipMz: "College thatna leh i course thlan chhan sawi rawh.",
  },
  {
    category: "College",
    tags: ["college", "hobby", "free time", "student"],
    question: "What do you enjoy doing in your free time?",
    answer:
      "In my free time, I like reading useful books, listening to English lessons, playing football with friends, and helping my family at home.",
    tipMz: "Hobby tha leh active tak (reading, sports, learning) sawi rawh.",
  },
  {
    category: "College",
    tags: ["college", "subject", "study", "viva"],
    question: "What is your favorite subject and why?",
    answer:
      "My favorite subject is English because it helps me communicate with people everywhere, understand more books, and prepare for competitive exams and interviews.",
    tipMz: "Subject pakhat thlang la, a tangkaina chhan tawi te sawi rawh.",
  },
  {
    category: "College",
    tags: ["college", "scholarship", "goal", "study"],
    question: "How will you balance studies and extra activities?",
    answer:
      "I follow a simple daily timetable. I finish my main studies in the morning and evening, and join sports or clubs during free hours so my grades stay strong.",
    tipMz: "Daily timetable / time management hmang tih sawi rawh.",
  },
  {
    category: "Hostel",
    tags: ["hostel", "rules", "discipline", "living"],
    question: "Are you comfortable following strict hostel rules?",
    answer:
      "Yes, I respect rules because they keep everyone safe and focused on studies. I am ready to follow study hours, cleanliness rules, and attendance timings.",
    tipMz: "Rules i zah (respect) tih chiang takin sawi rawh.",
  },
  {
    category: "Hostel",
    tags: ["hostel", "roommate", "sharing", "living"],
    question: "How will you adjust if your roommate has different habits?",
    answer:
      "I will communicate politely and respect their space. By talking calmly and sharing responsibilities fairly, we can live peacefully together.",
    tipMz: "Dawhtheihna (patience) leh polite communication sawi rawh.",
  },
  {
    category: "Job",
    tags: ["army", "police", "recruitment", "fitness", "exam"],
    question: "Why do you want to join the uniformed service?",
    answer:
      "I want to serve the public with honesty, courage, and discipline. I stay physically fit every morning and I am ready to follow orders and work in any location.",
    tipMz: "Service, honesty, fitness, leh discipline uar takin sawi rawh.",
  },
  {
    category: "Job",
    tags: ["visa", "travel", "abroad", "study"],
    question: "What is the main purpose of your travel or study abroad?",
    answer:
      "The main purpose is to gain quality education and practical skills. After completing my course, I plan to return home and contribute to my family and community.",
    tipMz: "Short, clear, honest answer pe la; document nen inmil rawh.",
  },
  {
    category: "College",
    tags: ["viva", "exam", "mpsc", "ssc", "competitive"],
    question: "What current issue in society matters most to you?",
    answer:
      "Quality education and youth employment matter most to me. When young people learn practical skills and strong communication, they can build a better future for everyone.",
    tipMz: "Problem pakhat sawi la, solution positive tak sawi tel rawh.",
  },
];

const INTERVIEW_TIPS_BANK: { wrong: string; right: string; explainMz: string }[] = [
  {
    wrong: "Myself Jacob.",
    right: "My name is Jacob. / I am Jacob.",
    explainMz: "'Myself' hi sentence bulah hman loh tur; 'My name is...' hmang rawh.",
  },
  {
    wrong: "I am agree with you.",
    right: "I agree with you.",
    explainMz: "'Agree' hi verb a ni; 'am' dah belh a ngai lo.",
  },
  {
    wrong: "I am having two brothers.",
    right: "I have two brothers.",
    explainMz: "Chhungkua leh neih thil sawi nan 'I have' hmang rawh.",
  },
  {
    wrong: "Can you please repeat again?",
    right: "Could you please repeat that?",
    explainMz: "'Repeat' chhungah 'again' a tel sa tawh; 'that' dah zawk rawh.",
  },
  {
    wrong: "I will return back tomorrow.",
    right: "I will return tomorrow.",
    explainMz: "'Return' hi 'lo kir leh' tihna a ni; 'back' dah belh a ngai lo.",
  },
  {
    wrong: "Please tell me about your good name.",
    right: "May I know your name, please?",
    explainMz: "Natural English-ah 'good name' an ti ngai lo; 'your name' ti tawp rawh.",
  },
  {
    wrong: "I didn't went to college yesterday.",
    right: "I didn't go to college yesterday.",
    explainMz: "'Didn't' hnuah verb base form ('go') hman ziah tur.",
  },
  {
    wrong: "He is more better than me.",
    right: "He is better than me.",
    explainMz: "'Better' chu comparative sa a ni; 'more' dah belh suh.",
  },
  {
    wrong: "I passed out from college in 2024.",
    right: "I graduated from college in 2024.",
    explainMz: "'Pass out' chu 'nikhaw hre lova tlu' tihna a ni thei; 'graduated' hmang rawh.",
  },
  {
    wrong: "Let us discuss about this topic.",
    right: "Let us discuss this topic.",
    explainMz: "'Discuss' hnuah 'about' hman a ngai lo.",
  },
];

const STORIES_BANK: GeneratedStory[] = [
  {
    title: "The Honest Driver in Aizawl",
    level: "Easy",
    paragraphs: [
      "One rainy evening in Aizawl, a young driver named Lala finished his last trip near Bara Bazar. As he cleaned the back seat of his cab, he saw a small black wallet under the mat.",
      "Inside the wallet were a college ID card, two thousand rupees, and a bus ticket for the next morning. Lala knew the owner would be very worried, especially because of the ticket.",
      "Although he was tired and wanted to go home, Lala drove back to the college hostel shown on the ID card. When the student opened the gate, his eyes filled with relief and gratitude.",
      "The student tried to offer him five hundred rupees as a reward, but Lala smiled and shook his head. 'Your peace of mind is enough reward for me,' he said.",
    ],
    moral: "Honesty brings more peace and respect than easy money.",
    vocab: [
      { word: "wallet", mizo: "pawisa bawm" },
      { word: "worried", mizo: "mangang / rilru hah" },
      { word: "relief", mizo: "thlamuanthlak / thawvenna" },
      { word: "gratitude", mizo: "lawmthu hriatna" },
      { word: "reward", mizo: "lawmman" },
    ],
    questions: [
      {
        q: "Where did Lala find the black wallet?",
        options: ["At a bus stop", "Under the mat in his cab", "Inside a shop", "Outside the hostel"],
        answer: 1,
        explainMz: "Paragraph 1-ah a seat hnung lam mat hnuaiah a chhar.",
      },
      {
        q: "Why was the student especially worried?",
        options: ["It was raining hard", "His phone was broken", "His next-morning bus ticket was inside", "His friend was late"],
        answer: 2,
        explainMz: "A tuk zinga a kalna tur bus ticket wallet chhungah a awm vang a ni.",
      },
      {
        q: "What did Lala do with the reward money?",
        options: ["He took all of it", "He politely refused it", "He asked for more", "He gave it to the gatekeeper"],
        answer: 1,
        explainMz: "Lala chuan nui chungin lawmman pawisa chu a la duh lo.",
      },
    ],
  },
  {
    title: "The Fifteen-Minute Promise",
    level: "Medium",
    paragraphs: [
      "Mawi wanted to apply for an office job in Guwahati, but she felt shy whenever someone spoke English. She believed she needed three hours a day to improve, so she kept delaying her study.",
      "One morning, her older sister gave her a simple challenge: 'Do not wait for three hours. Just study fifteen minutes every morning before breakfast.'",
      "At first, Mawi learned only five new words and practiced three sentences aloud each day. Some mornings she made mistakes, but she wrote them down in a small notebook and reviewed them every Sunday.",
      "Six months later, she walked into the interview room with steady breathing and a calm smile. She did not speak like a textbook—she spoke clearly, honestly, and with real confidence.",
    ],
    moral: "Small daily habits beat big plans that never start.",
    vocab: [
      { word: "delaying", mizo: "tihkhawtlai / chawlhsan zel" },
      { word: "challenge", mizo: "cho-na / tihtur harsa" },
      { word: "aloud", mizo: "ring takin (aw chhuahin)" },
      { word: "steady", mizo: "nghet / thlamuang" },
      { word: "confidence", mizo: "mahni inrintawkna" },
    ],
    questions: [
      {
        q: "Why did Mawi keep delaying her English study?",
        options: ["She had no books", "She thought she needed three hours a day", "She disliked English", "Her sister told her to wait"],
        answer: 1,
        explainMz: "Ni tin darkar 3 a ngai emaw a tih vangin a tan thei lo.",
      },
      {
        q: "What daily habit did her sister suggest?",
        options: ["Watching movies at night", "Memorizing a dictionary", "Studying 15 minutes every morning", "Moving to a new city"],
        answer: 2,
        explainMz: "Chaw ei hmain ni tin minute 15 chauh zir turin a hrilh.",
      },
      {
        q: "How did Mawi review her mistakes?",
        options: ["She ignored them", "She reviewed them every Sunday", "She deleted her notes", "She only asked friends once"],
        answer: 1,
        explainMz: "Notebook-ah a ziak a, Pathianni apiangin a ennawn thin.",
      },
    ],
  },
  {
    title: "The Broken Streetlamp",
    level: "Medium",
    paragraphs: [
      "Every winter night, the steep footpath near the community hall grew completely dark because the streetlamp had stopped working. Neighbors complained loudly, yet weeks passed without anyone repairing it.",
      "One Saturday, a college student named Rema bought a simple solar bulb with his pocket money and asked two friends to bring a ladder. Within an hour, warm white light brightened the whole corner.",
      "Seeing the students work together, the local shopkeeper brought them hot tea, and an elderly uncle offered to tighten the loose wires safely.",
      "That evening, children walked home safely, laughing beneath the lamp. Everyone realized that waiting for someone else changes nothing, while one small action inspires a whole neighborhood.",
    ],
    moral: "A single practical action is stronger than a hundred complaints.",
    vocab: [
      { word: "steep", mizo: "chhuk / chho tak" },
      { word: "complained", mizo: "phunnawi / sawisel" },
      { word: "brightened", mizo: "ti-eng" },
      { word: "realized", mizo: "hre chhuak / hrethiam" },
      { word: "inspires", mizo: "titho / phurna pe" },
    ],
    questions: [
      {
        q: "Why was the footpath dark every winter night?",
        options: ["Trees blocked the road", "The streetlamp was broken", "There were no houses nearby", "It was always foggy"],
        answer: 1,
        explainMz: "Streetlamp a chhiat vangin kawng chu a thim thin.",
      },
      {
        q: "Who started fixing the light first?",
        options: ["The local shopkeeper", "An elderly uncle", "Rema and two friends", "A city worker"],
        answer: 2,
        explainMz: "Rema chuan a pocket money hmangin solar bulb a lei a, thiante nen an siam.",
      },
      {
        q: "What is the main lesson of the story?",
        options: ["Never go out at night", "Wait for others to solve problems", "Small actions inspire everyone", "Always buy expensive tools"],
        answer: 2,
        explainMz: "Phunnawi ringawt aiin hmalakna te tak te pawhin khawtlang a tihlim thei.",
      },
    ],
  },
];

const DIALOGUES_BANK: GeneratedDialogue[] = [
  {
    title: "Warm-up Before a Job Interview",
    setting: "Office reception desk",
    lines: [
      { speaker: "Receptionist", text: "Good morning! How may I help you today?" },
      { speaker: "Jacob", text: "Good morning. I am here for the office assistant interview at 10 AM.", noteMz: "Polite, clear introduction." },
      { speaker: "Receptionist", text: "Welcome, Jacob. May I see your resume and ID proof, please?" },
      { speaker: "Jacob", text: "Certainly. Here is my file. Thank you for your help.", noteMz: "'Certainly' sounds polite and confident." },
      { speaker: "Receptionist", text: "Thank you. Please take a seat. The manager will call you in ten minutes." },
      { speaker: "Jacob", text: "Thank you very much. I will wait right here." },
    ],
    keyPhrases: [
      { phrase: "I am here for...", mizo: "...tan ka lo kal a ni" },
      { phrase: "May I see...?", mizo: "...ka hmu/en thei ang em?" },
      { phrase: "Please take a seat.", mizo: "Khawngaihin thu rawh." },
      { phrase: "Certainly.", mizo: "Tehreng mai / a tha e" },
    ],
    practicePrompt: "Read Jacob's lines aloud twice with a calm smile and steady voice.",
  },
  {
    title: "Meeting a New Hostel Roommate",
    setting: "College hostel room",
    lines: [
      { speaker: "Tetea", text: "Hi! You must be my new roommate. I am Tetea." },
      { speaker: "Jacob", text: "Hi Tetea! Nice to meet you. I am Jacob from Champhai.", noteMz: "Always say 'Nice to meet you' on first meeting." },
      { speaker: "Tetea", text: "Welcome to the hostel. Do you prefer the upper or lower bed?" },
      { speaker: "Jacob", text: "I am fine with either one. Which bed do you use?" },
      { speaker: "Tetea", text: "I usually take the lower bed near the window." },
      { speaker: "Jacob", text: "Great! Then I will take the upper bed. What time is dinner here?" },
      { speaker: "Tetea", text: "Dinner starts at 7:30 PM. Let us go together tonight." },
    ],
    keyPhrases: [
      { phrase: "Nice to meet you.", mizo: "Ka hmu che a ka lawm e." },
      { phrase: "I am fine with either.", mizo: "A khawi zawk pawh a pawi lo." },
      { phrase: "What time is...?", mizo: "...eng tikah / dar engzatah nge?" },
      { phrase: "Let us go together.", mizo: "Kal dun ang u." },
    ],
    practicePrompt: "Change the town name and bed choice, then practice aloud.",
  },
  {
    title: "Asking Directions in a New City",
    setting: "Near a bus station",
    lines: [
      { speaker: "Jacob", text: "Excuse me, could you tell me the way to the city library?" },
      { speaker: "Stranger", text: "Sure! Walk straight for two blocks, then turn left at the pharmacy." },
      { speaker: "Jacob", text: "Two blocks straight and left at the pharmacy. Is it far from here?", noteMz: "Repeat directions to confirm." },
      { speaker: "Stranger", text: "Not at all. It takes about ten minutes on foot." },
      { speaker: "Jacob", text: "Thank you so much. I really appreciate your help." },
    ],
    keyPhrases: [
      { phrase: "Excuse me, could you tell me...?", mizo: "Min lo hrethiam la, min hrilh thei em?" },
      { phrase: "Walk straight", mizo: "Tlang takin kal rawh" },
      { phrase: "on foot", mizo: "ke-in" },
      { phrase: "I appreciate your help.", mizo: "I puihnaah ka lawm tak zet e." },
    ],
    practicePrompt: "Practice asking directions to a hospital, bank, or college gate.",
  },
];

const ESSAYS_BANK = [
  {
    title: "Importance of English Communication",
    titleMz: "English inbiakna pawimawhna",
    introduction:
      "In today's connected world, English has become one of the most useful languages for students and workers. It helps people from different states and countries understand one another clearly.",
    body:
      "For students, strong English skills open doors to higher education, online courses, and competitive exams. In job interviews, speaking simple and correct English builds immediate trust and confidence. You do not need difficult words to communicate well. Clear sentences, polite tone, and steady practice are enough to make a strong impression.",
    conclusion:
      "Therefore, learning English for just fifteen minutes every day is a smart investment. With patience and regular speaking practice, anyone can become a confident communicator.",
    mizoExplain: "Essay tha chu Introduction (thuhma), Body (chhanna ber), Conclusion (tawpna) te fel takin a then thin.",
    keyVocab: [
      { en: "connected", mz: "inzawm khawm" },
      { en: "immediate", mz: "nghal / rang tak" },
      { en: "impression", mz: "mi rilrua hmuhdan / nghawng" },
      { en: "investment", mz: "nakin hmasawnna tur atana hun/sum sen" },
    ],
  },
  {
    title: "Discipline and Time Management",
    titleMz: "Thununna leh hun hman thiamna",
    introduction:
      "Time is the most valuable resource we have because once a minute passes, it never returns. Discipline and time management help us use each day wisely.",
    body:
      "A student who follows a simple daily timetable finishes homework without panic and still has time to rest and exercise. Without planning, hours are easily lost to mobile phones and distraction. Small habits like waking up early, writing a daily to-do list, and avoiding delay create steady progress in both studies and work.",
    conclusion:
      "In short, success rarely comes from luck alone. People who respect their time and stay disciplined reach their goals with less stress and greater pride.",
    mizoExplain: "Simple sentences hmang la, 'valuable resource', 'distraction', 'steady progress' te hi exam-ah hman tangkai a ni.",
    keyVocab: [
      { en: "valuable", mz: "hlu / pawimawh" },
      { en: "distraction", mz: "rilru la pengtu" },
      { en: "progress", mz: "hmasawnna" },
      { en: "rarely", mz: "tlem te / khat takin" },
    ],
  },
  {
    title: "Protecting Forests and Clean Water",
    titleMz: "Ramngaw leh tui thianghlim humhalh",
    introduction:
      "Clean air, green hills, and fresh water are the greatest gifts of nature. Protecting our forests is essential for the health of our towns and future generations.",
    body:
      "Forests prevent landslides during heavy monsoon rains and keep natural springs alive during dry months. When trees are cut carelessly or plastic waste is thrown into rivers, both wildlife and human families suffer. Everyone can help by planting saplings, saving water at home, and disposing of waste properly.",
    conclusion:
      "Caring for nature is not only the government's duty—it is every citizen's responsibility. Small green habits today will protect our home tomorrow.",
    mizoExplain: "Paragraph khat zelah thupui te pakhat chauh chiang takin ziak rawh.",
    keyVocab: [
      { en: "essential", mz: "pawimawh em em" },
      { en: "landslides", mz: "leimin" },
      { en: "carelessly", mz: "fimkhur lo takin" },
      { en: "responsibility", mz: "mawhphurhna" },
    ],
  },
];

const LETTERS_BANK: GeneratedLetter[] = [
  {
    title: "Sick Leave Application",
    subject: "Application for Two Days' Sick Leave",
    tone: "Formal",
    body:
      "To,\nThe Principal,\n[Your College / School Name]\n\nDate: [Today's Date]\n\nSubject: Application for Two Days' Sick Leave\n\nRespected Sir/Madam,\n\nI respectfully wish to inform you that I am suffering from a fever and am unable to attend classes for two days, from [Start Date] to [End Date].\n\nI kindly request you to grant me leave for these two days. I will catch up with all missed notes and assignments once I return.\n\nThank you for your kind understanding.\n\nYours sincerely,\n[Your Name]\nRoll No: [Your Roll Number]",
    keyPhrases: [
      { en: "I respectfully wish to inform you", mz: "Zah tak chungin ka hriattir a che" },
      { en: "unable to attend", mz: "kal/tel thei lo" },
      { en: "grant me leave", mz: "chawlh min pe rawh" },
      { en: "Yours sincerely", mz: "I rintlak (letter tawpna)" },
    ],
    tipMz: "Bracket [ ] chhunga thu te kha i info tak takin thlak rawh.",
  },
  {
    title: "Job Application Letter",
    subject: "Application for the Post of Office Assistant",
    tone: "Formal",
    body:
      "To,\nThe Hiring Manager,\n[Company Name]\n\nDate: [Today's Date]\n\nSubject: Application for the Post of Office Assistant\n\nDear Sir/Madam,\n\nI am writing to apply for the post of Office Assistant as advertised. I am a disciplined graduate with strong basic computer skills, polite communication, and a willingness to learn.\n\nI am confident that my reliability and teamwork will contribute positively to your office. My resume is attached for your kind review.\n\nI would be grateful for an opportunity to attend an interview at your convenience.\n\nYours faithfully,\n[Your Name]\nPhone: [Your Number]",
    keyPhrases: [
      { en: "I am writing to apply for", mz: "...dil turin ka rawn ziak e" },
      { en: "attached for your kind review", mz: "i lo en atan ka rawn thil tel e" },
      { en: "at your convenience", mz: "i remchan hunah" },
    ],
    tipMz: "Post hming leh company hming chiang takin thlak rawh.",
  },
  {
    title: "Letter to a Friend About Learning English",
    subject: "Sharing My Daily English Study Habit",
    tone: "Informal",
    body:
      "Dear [Friend's Name],\n\nI hope you and your family are doing well. I am writing to share something exciting with you.\n\nFor the past month, I have been practicing English for fifteen minutes every morning. I learn five new words, read short stories, and speak a few sentences aloud. At first I felt shy, but now I can introduce myself clearly without fear!\n\nWhy don't we practice together on weekends? It will be fun and helpful for both of us. Reply soon and tell me how you are doing.\n\nWarm regards,\n[Your Name]",
    keyPhrases: [
      { en: "I hope you are doing well", mz: "I dam that ka beisei" },
      { en: "for the past month", mz: "thla kalta chhung khan" },
      { en: "Reply soon", mz: "Lo chhang vat rawh" },
    ],
    tipMz: "Thian hnenah chuan 'Dear [Name]' leh 'Warm regards' hmang rawh.",
  },
];

const SPEAKING_BANK: GeneratedSpeakingItem[] = [
  {
    title: "My Daily Morning Routine",
    prompt: "Describe what you usually do from waking up until lunch.",
    mz: "I zing thawh atanga chaw chhun ei thlengin i tih thin sawi rawh.",
    sampleScript:
      "I usually wake up at 6 AM. First, I wash my face and drink a glass of warm water. Then I study English for fifteen minutes and review five new words. After breakfast, I get ready for college or work and leave home on time.",
    tipMz: "First, Then, After that, Finally tiin sentence thlun zawm rawh.",
  },
  {
    title: "A Person Who Inspires Me",
    prompt: "Talk about one family member, teacher, or friend you admire.",
    mz: "I ngaihsan mi pakhat chanchin sawi rawh.",
    sampleScript:
      "The person I admire most is my mother. She works hard every day yet stays patient and kind. Whenever I feel stressed, she listens calmly and reminds me not to give up. I want to be as honest and caring as she is.",
    tipMz: "Adjective tha tak 3 (hardworking, patient, caring) hmang tel rawh.",
  },
  {
    title: "Why I Want to Speak English Confidently",
    prompt: "Explain how better English will help your studies or career.",
    mz: "Engvangin nge English thiam i duh tih sawi rawh.",
    sampleScript:
      "I want to speak English confidently because it helps me in interviews, college classes, and meeting new people. Learning English also lets me read useful books and understand online lessons easily. Every day I practice speaking a little louder and clearer.",
    tipMz: "Sentence tawi, chiang tak hmangin muangchangin sawi chhuak rawh.",
  },
  {
    title: "My Hometown or Village",
    prompt: "Describe what makes your hometown special to visitors.",
    mz: "I khua/veng mawi leh danglam bikna sawi rawh.",
    sampleScript:
      "My hometown is peaceful and surrounded by green hills. The people are friendly and always ready to help neighbors. Visitors love the fresh morning air, clean views, and warm local food.",
    tipMz: "Mawi tihna leh atmosphere sawi nan peaceful, green, friendly hmang rawh.",
  },
  {
    title: "Handling a Mistake Calmly",
    prompt: "Share how you fix a mistake when something goes wrong.",
    mz: "Thil i tihsual palh hian engtin nge i siam that thin?",
    sampleScript:
      "Whenever I make a mistake, I admit it honestly instead of hiding it. Next, I ask what I can do to fix the problem. After solving it, I note down the lesson so I do not repeat the same error again.",
    tipMz: "Interview-ah pawh a tangkai hle — honest + solution mindset lantir rawh.",
  },
];

const SENTENCES_BANK: GeneratedSentenceItem[] = [
  { en: "I want to improve my English every day.", mz: "Ni tin ka English thiamna tihhmasawn ka duh.", tipMz: "'want to' hnuah verb base form ('improve') dah rawh." },
  { en: "Could you please speak a little more slowly?", mz: "Khawngaihin muangchang deuhin i sawi thei em?", tipMz: "Mi thu sawi i hriat chian lohin polite taka zawhna." },
  { en: "I am looking forward to hearing from you.", mz: "I hnen atanga thu hriat ka nghakhlel hle.", tipMz: "Email/interview tawpna tha tak a ni." },
  { en: "I have to finish this task before evening.", mz: "Tlai hmain he hna hi ka zawh a ngai.", tipMz: "'have to' = tih ngei ngei ngai." },
  { en: "Let me double-check the details for you.", mz: "I tan a details ka lo check nawn leh ang e.", tipMz: "Office leh customer service-ah tangkai tak a ni." },
  { en: "Thank you for giving me this opportunity.", mz: "He hun tha hi min pek avangin ka lawm e.", tipMz: "Interview zawh veleh sawi tur." },
  { en: "I usually wake up early on weekdays.", mz: "Ni pangngaiah chuan ka tho hma thin.", tipMz: "Routine sawi nan present simple ('wake up') hmang rawh." },
  { en: "I need some time to think about it.", mz: "A chanchin ngaihtuah nan hun tlem ka mamawh.", tipMz: "Thu chhan hma lawka hun lakna tha tak." },
];

const LISTENING_BANK: { text: string; mizo: string; tipMz: string }[] = [
  { text: "Please wait here for a few minutes.", mizo: "Khawngaihin minute reilote hetah lo nghak rawh.", tipMz: "'wait here' ah 't' ri chiang takin ngaithla rawh." },
  { text: "She studies English every morning before breakfast.", mizo: "Chaw ei hmain zing tin English a zir thin.", tipMz: "'studies' tawpa '-z' ri ngaithla uluk rawh." },
  { text: "Could you repeat the phone number slowly?", mizo: "Phone number kha muangchangin i sawi nawn thei em?", tipMz: "'Could you' hi aw nem takin an lam thin." },
  { text: "The bus arrives at the station at seven thirty.", mizo: "Bus chu dar 7:30-ah station-ah a lo thleng thin.", tipMz: "'arrives' leh 'station' stress ngaithla rawh." },
  { text: "Remember to bring your original certificates tomorrow.", mizo: "Naktukah i original certificate lo ken theihnghilh suh.", tipMz: "'original' syllable 4: o-RI-gi-nal." },
];

const GRAMMAR_QUIZ_BANK: { q: string; options: string[]; answer: number; explainMz: string }[] = [
  {
    q: "Choose the correct sentence:",
    options: ["I am agree with you.", "I agree with you.", "I agreeing with you.", "I am agrees with you."],
    answer: 1,
    explainMz: "'Agree' hi verb a ni; 'am' dah belh a ngai lo.",
  },
  {
    q: "She ___ to college every morning.",
    options: ["go", "going", "goes", "gone"],
    answer: 2,
    explainMz: "He / She / It hnuah present simple verb-ah '-s/-es' ('goes') dah tur.",
  },
  {
    q: "I didn't ___ the message yesterday.",
    options: ["saw", "seen", "seeing", "see"],
    answer: 3,
    explainMz: "'Didn't' hnuah verb base form ('see') hman ziah tur.",
  },
  {
    q: "He has been studying here ___ 2023.",
    options: ["for", "since", "from", "at"],
    answer: 1,
    explainMz: "Year/point in time (2023) hmaah 'since' hmang rawh; duration tan 'for'.",
  },
  {
    q: "This bag is ___ than that one.",
    options: ["more heavy", "heaviest", "heavier", "heavy"],
    answer: 2,
    explainMz: "Thil pahnih khaikhin nan '-er' form ('heavier') hmang rawh.",
  },
  {
    q: "They ___ playing football right now.",
    options: ["is", "are", "was", "am"],
    answer: 1,
    explainMz: "'They' plural a nih vangin 'are' hmang rawh.",
  },
];

const SVO_BANK: {
  pattern: string;
  mz: string;
  tokens: { text: string; role: "S" | "V" | "O" | "Adj" | "Place" | "Time" }[];
}[] = [
  {
    pattern: "S + V + O",
    mz: "Jacob chuan lehkhabu a chhiar.",
    tokens: [
      { text: "Jacob", role: "S" },
      { text: "reads", role: "V" },
      { text: "books", role: "O" },
    ],
  },
  {
    pattern: "S + V + O + Place + Time",
    mz: "Ani chuan zing tin school-ah English a zir.",
    tokens: [
      { text: "She", role: "S" },
      { text: "studies", role: "V" },
      { text: "English", role: "O" },
      { text: "at school", role: "Place" },
      { text: "every morning", role: "Time" },
    ],
  },
  {
    pattern: "S + V + Adjective",
    mz: "He pindan hi a eng tha hle.",
    tokens: [
      { text: "This room", role: "S" },
      { text: "is", role: "V" },
      { text: "bright", role: "Adj" },
    ],
  },
  {
    pattern: "S + V + O",
    mz: "Keini chuan thingpui kan siam.",
    tokens: [
      { text: "We", role: "S" },
      { text: "make", role: "V" },
      { text: "tea", role: "O" },
    ],
  },
];

const SPELLING_BANK: { wrong: string; right: string; tipMz: string }[] = [
  { wrong: "recieve", right: "receive", tipMz: "'i before e except after c' -> c hnuah ei." },
  { wrong: "seperate", right: "separate", tipMz: "A laiah 'a' ('a rat') awm angin hre reng rawh." },
  { wrong: "definately", right: "definitely", tipMz: "'finite' atanga chhuak a ni — 'i' hmang rawh." },
  { wrong: "untill", right: "until", tipMz: "'until' tawpah 'l' pakhat chauh a awm." },
  { wrong: "enviroment", right: "environment", tipMz: "A laiah 'n' a awm: envi-RON-ment." },
  { wrong: "tommorow", right: "tomorrow", tipMz: "m pakhat, r pahnih: to-m-o-rr-o-w." },
];

const WRITING_TOPICS_BANK = [
  {
    title: "My Best Friend",
    hintMz: "I thian tha ber chanchin tawi ziak rawh.",
    words: ["honest", "helpful", "trust", "together"],
    sampleEn: "My best friend is honest, helpful, and always supports me during hard times.",
    guideMz: "Name, how you met, and 2 good qualities ziak rawh.",
  },
  {
    title: "A Rainy Day at Home",
    hintMz: "Ruah sur nia i hun hman dan ziak rawh.",
    words: ["rain", "warm", "tea", "peaceful"],
    sampleEn: "On a rainy afternoon, I stayed indoors with warm tea and practiced reading English.",
    guideMz: "Past tense (stayed, drank, watched) hmang dik rawh.",
  },
  {
    title: "My Career Goal",
    hintMz: "Nakinah eng hna nge thawh i tum tih ziak rawh.",
    words: ["dream", "skill", "hardworking", "future"],
    sampleEn: "My dream is to build a stable career where I can learn new skills and support my family.",
    guideMz: "Start with 'My goal is to...' and give one reason.",
  },
  {
    title: "Importance of Good Sleep",
    hintMz: "Tui taka mut that pawimawhna ziak rawh.",
    words: ["energy", "focus", "healthy", "night"],
    sampleEn: "Good sleep gives us fresh energy and helps our mind focus better in class.",
    guideMz: "Write 3–5 clear sentences about sleep and energy.",
  },
];

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function pickFresh<T>(
  pool: T[],
  quantity: number,
  previousItems: string[] | undefined,
  getKey: (item: T) => string,
  topic?: string,
  getSearchText?: (item: T) => string
): T[] {
  const prevSet = new Set((previousItems || []).map((x) => normalize(x)));
  const topicWords = normalize(topic || "")
    .split(" ")
    .filter((w) => w.length >= 3);

  const unseen = pool.filter((item) => !prevSet.has(normalize(getKey(item))));
  const source = unseen.length > 0 ? unseen : [...pool];

  // Prioritize items matching topic keywords, then rotate slightly for variety
  const scored = source.map((item, idx) => {
    const hay = normalize(getSearchText ? getSearchText(item) : getKey(item));
    const matches = topicWords.reduce((acc, w) => (hay.includes(w) ? acc + 1 : acc), 0);
    return { item, score: matches, tie: (idx + prevSet.size) % source.length };
  });
  scored.sort((a, b) => b.score - a.score || a.tie - b.tie);

  const result: T[] = [];
  for (let i = 0; i < Math.min(quantity, scored.length); i++) {
    result.push(scored[i].item);
  }
  return result;
}

export function getOfflineContentFallback<T>(req: GenerateContentRequest): T | null {
  const { contentType, topic, level, quantity, previousItems } = req;

  switch (contentType) {
    case "interview_questions": {
      const items = pickFresh(
        INTERVIEW_QUESTIONS_BANK,
        quantity,
        previousItems,
        (i) => i.question,
        topic,
        (i) => `${i.category} ${i.tags.join(" ")} ${i.question} ${i.answer}`
      ).map(({ category, question, answer, tipMz }) => ({
        category,
        question,
        answer,
        tipMz,
      }));
      return { items } as unknown as T;
    }

    case "interview_tips": {
      const items = pickFresh(
        INTERVIEW_TIPS_BANK,
        quantity,
        previousItems,
        (i) => i.wrong,
        topic,
        (i) => `${i.wrong} ${i.right} ${i.explainMz}`
      );
      return { items } as unknown as T;
    }

    case "story": {
      const items = pickFresh(
        STORIES_BANK,
        Math.min(3, quantity),
        previousItems,
        (s) => s.title,
        topic,
        (s) => `${s.title} ${s.level} ${s.paragraphs.join(" ")}`
      );
      return { items } as unknown as T;
    }

    case "dialogue": {
      const items = pickFresh(
        DIALOGUES_BANK,
        Math.min(3, quantity),
        previousItems,
        (d) => d.title,
        topic,
        (d) => `${d.title} ${d.setting}`
      );
      return { items } as unknown as T;
    }

    case "essay": {
      const items = pickFresh(
        ESSAYS_BANK,
        Math.min(3, quantity),
        previousItems,
        (e) => e.title,
        topic,
        (e) => `${e.title} ${e.body}`
      );
      return { items } as unknown as T;
    }

    case "letter": {
      const items = pickFresh(
        LETTERS_BANK,
        Math.min(3, quantity),
        previousItems,
        (l) => l.title,
        topic,
        (l) => `${l.title} ${l.subject} ${l.tone}`
      );
      return { items } as unknown as T;
    }

    case "speaking_practice": {
      const items = pickFresh(
        SPEAKING_BANK,
        quantity,
        previousItems,
        (i) => i.title,
        topic,
        (i) => `${i.title} ${i.prompt} ${i.sampleScript}`
      );
      return { items } as unknown as T;
    }

    case "sentences": {
      const items = pickFresh(
        SENTENCES_BANK,
        quantity,
        previousItems,
        (i) => i.en,
        topic
      );
      return { items } as unknown as T;
    }

    case "listening_practice": {
      const items = pickFresh(
        LISTENING_BANK,
        quantity,
        previousItems,
        (i) => i.text,
        topic
      );
      return { items } as unknown as T;
    }

    case "writing_topics": {
      const items = pickFresh(
        WRITING_TOPICS_BANK,
        quantity,
        previousItems,
        (i) => i.title,
        topic
      );
      return { items } as unknown as T;
    }

    case "spelling_exercises": {
      const items = pickFresh(
        SPELLING_BANK,
        quantity,
        previousItems,
        (i) => i.right,
        topic
      );
      return { items } as unknown as T;
    }

    case "grammar_quiz": {
      const items = pickFresh(
        GRAMMAR_QUIZ_BANK,
        quantity,
        previousItems,
        (i) => i.q,
        topic
      );
      return { items } as unknown as T;
    }

    case "svo_sentences": {
      const items = pickFresh(
        SVO_BANK,
        quantity,
        previousItems,
        (i) => i.tokens.map((t) => t.text).join(" "),
        topic
      );
      return { items } as unknown as T;
    }

    case "pos_exercises": {
      const posName = topic || "Verb";
      const examples = [
        { word: "study", en: "I study English every morning.", mz: `'study' hi thil tih (${posName} example).` },
        { word: "bright", en: "She gave a bright smile.", mz: "Meaning hriat chian nan sentence chhungah en rawh." },
        { word: "honesty", en: "Honesty earns lasting respect.", mz: "Sentence-ah a hna thawh dan en rawh." },
        { word: "quickly", en: "He finished the form quickly.", mz: "Word pattern hriat reng nan chhiar nawn rawh." },
      ].slice(0, Math.max(2, Math.min(4, quantity)));
      const quiz = GRAMMAR_QUIZ_BANK.slice(0, 3);
      return { examples, quiz } as unknown as T;
    }

    case "vocabulary": {
      const pool = ESSENTIAL_WORDS.slice(0, 80).map((w) => ({
        word: w.word,
        pronunciation: w.pronunciation,
        partOfSpeech: "Essential",
        mizo: w.mizo,
        exampleEn: w.exampleEn,
        exampleMz: w.exampleMz,
      }));
      const items = pickFresh(pool, quantity, previousItems, (w) => w.word, topic);
      return { items } as unknown as T;
    }

    case "grammar_lesson": {
      const lessonTitle = topic ? `Practice: ${topic}` : "Subject-Verb Agreement Basics";
      return {
        title: lessonTitle,
        titleMz: `${lessonTitle} — offline practice lesson`,
        level,
        ruleSummary:
          "Always match the verb with the subject: use singular verbs (is / goes / has) with he, she, and it; use base verbs (are / go / have) with I, we, you, and they.",
        explanationMz:
          "He / She / It hnuah singular verb (is, has, goes) hmang rawh. We / You / They hnuah are, have, go hmang rawh.",
        keyWords: [
          { en: "subject", mz: "thil ti tu" },
          { en: "verb", mz: "thil tih" },
          { en: "singular", mz: "pakhat" },
          { en: "plural", mz: "pakhat aia tam" },
          { en: "agree", mz: "inmil" },
        ],
        examples: [
          { en: "She studies English every morning.", mz: "Zing tin English a zir thin." },
          { en: "They study together after dinner.", mz: "Zanriah eikhamah an zir ho thin." },
          { en: "He has a job interview tomorrow.", mz: "Naktukah job interview a nei." },
          { en: "We have enough time to practice.", mz: "Inzir nan hun kan nei tawk." },
          { en: "This room is clean and quiet.", mz: "He pindan hi a fai a, a reh bawk." },
        ],
        commonMistakes: [
          { wrong: "She go to college daily.", right: "She goes to college daily.", reasonMz: "'She' hnuah '-es' dah tel tur." },
          { wrong: "I am agree with you.", right: "I agree with you.", reasonMz: "'agree' hi verb a ni; 'am' dah suh." },
          { wrong: "He don't like tea.", right: "He doesn't like tea.", reasonMz: "'He' hnuah 'doesn't' hman tur." },
        ],
        quiz: GRAMMAR_QUIZ_BANK.slice(0, Math.min(5, Math.max(3, quantity))),
      } as unknown as T;
    }

    case "test": {
      const qs = pickFresh(GRAMMAR_QUIZ_BANK, Math.min(6, quantity), previousItems, (q) => q.q, topic);
      return {
        title: topic ? `${topic} Practice Test` : "Quick English Practice Test",
        subtitle: "Built-in offline test — ready anytime",
        durationMinutes: Math.max(5, qs.length),
        questions: qs.map((item) => ({
          section: "Grammar",
          q: item.q,
          options: item.options,
          answer: item.answer,
          category: "grammar" as const,
          explainMz: item.explainMz,
        })),
      } as unknown as T;
    }

    default:
      return null;
  }
}

export function getOfflineCustomInterviewFallback(payload: {
  interviewType: string;
  jobRole: string;
  organization: string;
  topic: string;
  difficulty: string;
  durationMinutes: number;
  personality: string;
  previousQuestions?: string[];
}) {
  const persona =
    payload.personality === "friendly"
      ? "friendly"
      : payload.personality === "formal"
      ? "formal"
      : payload.interviewType.toLowerCase().includes("hostel")
      ? "friendly"
      : "formal";
  const count = payload.durationMinutes <= 5 ? 5 : payload.durationMinutes <= 10 ? 7 : 8;
  const search = `${payload.interviewType} ${payload.jobRole} ${payload.topic}`;
  const picked = pickFresh(
    INTERVIEW_QUESTIONS_BANK,
    count,
    payload.previousQuestions,
    (i) => i.question,
    search,
    (i) => `${i.category} ${i.tags.join(" ")} ${i.question}`
  );
  const roleLabel = payload.jobRole || payload.interviewType || "Candidate";
  const orgSuffix = payload.organization ? ` at ${payload.organization}` : "";

  return {
    title: `${payload.interviewType}: ${roleLabel}${orgSuffix}`,
    personality: persona,
    interviewerRole:
      persona === "friendly" ? "Friendly Practice Mentor" : `${payload.interviewType} Panel Officer`,
    greeting: "Good morning Jacob, please take your seat.",
    summaryNote: `Ready-to-use ${payload.difficulty.toLowerCase()} practice interview saved for offline study. Speak slowly and clearly.`,
    questions: picked.map((p) => ({
      q: p.question,
      focus: p.category,
      sampleAnswer: p.answer,
      tipMz: p.tipMz,
    })),
  };
}

export function getOfflineDictionaryFallback(query: string) {
  const q = query.trim().toLowerCase();
  const daily = DAILY_WORDS.find(
    (w) => w.word.toLowerCase() === q || w.word.toLowerCase().includes(q) || w.mizo.toLowerCase().includes(q)
  );
  if (daily) {
    return {
      word: daily.word,
      pronunciation: daily.pronunciation,
      partOfSpeech: "word",
      mizo: daily.mizo,
      exampleEn: daily.exampleEn,
      exampleMz: daily.exampleMz,
    };
  }
  const ess = ESSENTIAL_WORDS.find(
    (w) => w.word.toLowerCase() === q || w.word.toLowerCase().includes(q) || w.mizo.toLowerCase().includes(q)
  );
  if (ess) {
    return {
      word: ess.word,
      pronunciation: ess.pronunciation,
      partOfSpeech: "essential",
      mizo: ess.mizo,
      exampleEn: ess.exampleEn,
      exampleMz: ess.exampleMz,
    };
  }
  return null;
}

const COMMON_MIZO_ENGLISH_RULES: { regex: RegExp; wrong: string; right: string; explainMz: string }[] = [
  { regex: /\bi am agree\b/i, wrong: "I am agree", right: "I agree", explainMz: "'agree' hi verb a ni; 'am' dah suh." },
  { regex: /\breturn back\b/i, wrong: "return back", right: "return", explainMz: "'return' chhungah 'back' a tel sa tawh." },
  { regex: /\bdiscuss about\b/i, wrong: "discuss about", right: "discuss", explainMz: "'discuss' hnuah 'about' hman a ngai lo." },
  { regex: /\bmore better\b/i, wrong: "more better", right: "better", explainMz: "'better' chu comparative sa a ni." },
  { regex: /\bdidn'?t went\b/i, wrong: "didn't went", right: "didn't go", explainMz: "'didn't' hnuah base verb 'go' hmang rawh." },
  { regex: /\brepeat again\b/i, wrong: "repeat again", right: "repeat", explainMz: "'repeat' chu 'sawi nawn' tihna sa a ni." },
  { regex: /\bmyself\s+[a-z]+/i, wrong: "Myself [name]", right: "My name is [name]", explainMz: "Sentence bulah 'Myself' hman loh tur." },
];

export function getOfflineWritingCheck(text: string) {
  let corrected = text.trim();
  const mistakes: { wrong: string; right: string; category: string; mizoExplanation: string }[] = [];

  for (const rule of COMMON_MIZO_ENGLISH_RULES) {
    if (rule.regex.test(corrected)) {
      corrected = corrected.replace(rule.regex, rule.right);
      mistakes.push({
        wrong: rule.wrong,
        right: rule.right,
        category: "grammar",
        mizoExplanation: rule.explainMz,
      });
    }
  }
  if (corrected && corrected[0] !== corrected[0].toUpperCase()) {
    corrected = corrected[0].toUpperCase() + corrected.slice(1);
    mistakes.push({
      wrong: "lowercase start",
      right: "Capital letter start",
      category: "punctuation",
      mizoExplanation: "Sentence bulah capital letter hmang ziah rawh.",
    });
  }
  if (corrected && !/[.!?]$/.test(corrected)) {
    corrected = corrected + ".";
    mistakes.push({
      wrong: "missing period",
      right: "End with '.'",
      category: "punctuation",
      mizoExplanation: "Sentence tawpah full stop (.) dah rawh.",
    });
  }

  const isGood = mistakes.length === 0;
  const score = Math.max(5, 10 - mistakes.length * 1.5);
  return {
    isGood,
    score: Math.round(score),
    corrected,
    mizoTranslation: "Offline grammar check complete. Read the corrected sentence aloud once.",
    overallMizoFeedback: isGood
      ? "Well done! Your sentence looks clean and clear. (A tha hle e!)"
      : "Good try! Fix the small notes above and read the sentence aloud.",
    mistakes: mistakes.map((m) => ({
      wrong: m.wrong,
      right: m.right,
      category: m.category,
      mizoExplanation: m.mizoExplanation,
    })),
    tipsMz: [
      "Keep sentences short: Subject + Verb + Object.",
      "Read your corrected sentence aloud twice.",
    ],
  };
}

export function getOfflineSpeakingAssessment(topic: string, transcript: string) {
  const words = transcript.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const checked = getOfflineWritingCheck(transcript);
  const fluencyScore = wordCount >= 55 ? 9 : wordCount >= 35 ? 8 : wordCount >= 20 ? 7 : 5;
  const overallScore = Math.max(5, Math.min(9, Math.round((checked.score + fluencyScore) / 2)));

  return {
    overallScore,
    grammarScore: checked.score,
    fluencyScore,
    vocabularyScore: Math.min(9, Math.max(5, Math.round(wordCount / 8))),
    overallMizoFeedback: `Good effort speaking ${wordCount} words on "${topic}". Keep practicing daily to speak more smoothly! (I ti tha hle e.)`,
    correctedVersion: checked.corrected,
    correctedMizo: "Offline quick check — read this improved version aloud calmly.",
    mistakes: checked.mistakes.map((m) => ({
      wrong: m.wrong,
      right: m.right,
      mizoExplanation: m.mizoExplanation,
    })),
    betterWords: [
      { basic: "very good", better: "excellent", mizo: "tha em em" },
      { basic: "very big", better: "huge", mizo: "lian tak" },
      { basic: "very happy", better: "delighted", mizo: "hlim hle" },
    ],
  };
}

export function getOfflineLiveReport(turns: { speaker?: string; text?: string }[]) {
  const userTurns = turns.filter((t) => t.speaker === "user" && t.text?.trim());
  const sampleText = userTurns.map((t) => t.text || "").join(" ");
  const checked = getOfflineWritingCheck(sampleText || "Thank you for this practice.");
  return {
    overallMizoSummary: `Great practice session with ${userTurns.length} speaking turns! Keep practicing 15 minutes daily for steady confidence. (I ti tha hle e.)`,
    scores: {
      grammar: checked.score,
      pronunciation: Math.min(9, Math.max(6, 5 + Math.floor(userTurns.length / 2))),
      confidence: Math.min(9, Math.max(6, 5 + Math.floor(userTurns.length / 2))),
    },
    mistakes: checked.mistakes.map((m) => ({
      wrong: m.wrong,
      right: m.right,
      mizoExplanation: m.mizoExplanation,
    })),
    correctSentences: [
      { en: "Thank you for your time today.", mz: "Vawiina i hun min pek avangin ka lawm e." },
      { en: "I am eager to learn and improve.", mz: "Zir belh leh hmasawn ka chak hle." },
    ],
    newWords: [
      { word: "confident", mizo: "mahni inringtawk" },
      { word: "polite", mizo: "nelawm / zahawm" },
      { word: "opportunity", mizo: "hun tha" },
    ],
  };
}

export function getOfflineLiveTurn(params: {
  mode: "conversation" | "interview" | "custom_interview";
  scenario?: string;
  interviewType?: string;
  action: "start" | "reply" | "silence_hint" | "manual_hint" | "repeat_slow";
  history: { speaker: "ai" | "user"; text: string }[];
  customQuestions?: string[];
  greeting?: string;
}): {
  reply: string;
  mizo: string;
  expression: "greeting" | "smile" | "neutral" | "confused" | "thinking" | "listening";
  done?: boolean;
} {
  const userTurnCount = params.history.filter((t) => t.speaker === "user").length;
  const lastAi = [...params.history].reverse().find((t) => t.speaker === "ai")?.text || "";

  if (params.action === "repeat_slow") {
    return {
      reply: lastAi || "Could you please introduce yourself?",
      mizo: "Muangchangin ka sawi nawn e. Ngaihthlak chiang rawh.",
      expression: "thinking",
    };
  }

  if (params.action === "manual_hint" || params.action === "silence_hint") {
    return {
      reply: "Take your time, Jacob. You can start with: 'My name is...' or 'I believe that...'",
      mizo: "I hmanhmawh suh. Simple English sentence tawi tein chhang rawh.",
      expression: "smile",
    };
  }

  if (params.mode === "custom_interview" && params.customQuestions && params.customQuestions.length > 0) {
    if (params.action === "start") {
      return {
        reply: `${params.greeting || "Good morning Jacob, please take your seat."} ${params.customQuestions[0]}`,
        mizo: "Chibai! Aw nem leh chiang takin chhang tan rawh.",
        expression: "greeting",
      };
    }
    const nextIdx = Math.min(userTurnCount, params.customQuestions.length);
    if (nextIdx >= params.customQuestions.length) {
      return {
        reply:
          "Thank you, Jacob. That completes our interview questions. You spoke clearly and politely. You can tap End now to see your feedback report.",
        mizo: "Interview a zo ta. Report en turin 'End' button hmet rawh.",
        expression: "smile",
        done: true,
      };
    }
    return {
      reply: `Thank you for sharing that. Let us move to the next question. ${params.customQuestions[nextIdx]}`,
      mizo: "A tha e. Zawhna dawt leh ngun takin chhang rawh.",
      expression: "smile",
    };
  }

  if (params.mode === "conversation") {
    const convByScenario: Record<string, { q: string; mz: string }[]> = {
      shop: [
        { q: "Hello Jacob! Welcome to my shop. How can I help you today?", mz: "Ka dawrah ka lo lawm che. Eng nge i duh?" },
        { q: "Sure, we have good options right here. What size or color do you prefer?", mz: "A awm e. Eng size nge rawng nge i duh?" },
        { q: "Great choice! It costs four hundred rupees. Would you like to buy it?", mz: "Thlan fuh hle mai. Lei i duh em?" },
        { q: "Thank you for visiting! Do you need anything else today?", mz: "I lo kal avangin ka lawm e. Thil dang i la duh em?" },
      ],
      college: [
        { q: "Hi Jacob! Are you enjoying your classes today?", mz: "Vawiin class i nuam ti em?" },
        { q: "Which subject do you find most interesting this semester?", mz: "Subject khawi hi nge ngaihnawm i tih ber?" },
        { q: "That sounds great! Would you like to study together in the library later?", mz: "A tha hle mai. Library-ah kan zir dun dawn em ni?" },
      ],
      friends: [
        { q: "Hey Jacob! Good to see you today. How are you doing?", mz: "Chibai Jacob! I dam tha em?" },
        { q: "Nice! What are your plans for this weekend?", mz: "A tha hle mai! Weekend-ah eng nge tih i tum?" },
        { q: "Sounds fun! Let us meet for tea sometime soon.", mz: "A nuam dawn e! Thingpui in ho ila." },
      ],
      travelling: [
        { q: "Hello Jacob! Where are you travelling to today?", mz: "Vawiinah khawiah nge i zin dawn?" },
        { q: "The next bus leaves in twenty minutes. Do you have your ticket ready?", mz: "Bus dawt leh minute 20-ah a chhuak ang. Ticket i nei tawh em?" },
        { q: "Wonderful! Have a safe and comfortable journey.", mz: "A tha e! Tluang takin kal rawh." },
      ],
      help: [
        { q: "Hi Jacob! You look like you need some help. What can I do for you?", mz: "Puihna i mamawh em? Engtin nge ka puih ang che?" },
        { q: "Of course! Go straight for five minutes and turn right at the main gate.", mz: "Tehreng mai! Tlang takin minute 5 kal la, gate-ah ding lamah peng rawh." },
        { q: "You are welcome! Is there anything else you want to ask?", mz: "A pawi lo! Zawhna dang i la nei em?" },
      ],
    };
    const list = convByScenario[params.scenario || "shop"] || convByScenario.shop;
    const step = list[Math.min(userTurnCount, list.length - 1)];
    return {
      reply: step.q,
      mizo: step.mz,
      expression: params.action === "start" ? "greeting" : "smile",
    };
  }

  // Standard Hostel / College / Job interview offline progression
  const type = params.interviewType || "Job";
  const bank: { q: string; mz: string }[] =
    type === "Hostel"
      ? [
          { q: "Good morning Jacob, please take your seat. Could you please introduce yourself?", mz: "I hming, khawi atanga lo kal nge, leh zir mek sawi rawh." },
          { q: "Why do you want to stay in this hostel?", mz: "He hostel-ah hian engvangin nge awm i duh?" },
          { q: "Are you comfortable following strict study hours and hostel rules?", mz: "Hostel rules leh study hours zawm i inpeih em?" },
          { q: "How will you get along with roommates from different places?", mz: "Roommate dangte nen engtin nge tha taka in awm dun ang?" },
        ]
      : type === "College"
      ? [
          { q: "Good morning Jacob, please take your seat. Tell me a little about yourself.", mz: "I chanchin tawi chiang takin sawi rawh." },
          { q: "Why did you choose this college and course?", mz: "He college leh course hi engvangin nge i thlan?" },
          { q: "What is your favorite subject, and why do you enjoy it?", mz: "Subject i ngainat ber leh a chhan sawi rawh." },
          { q: "What are your future goals after completing your degree?", mz: "Degree i zawh hnuah eng nge tih i tum?" },
        ]
      : [
          { q: "Good morning Jacob, please take your seat. Please tell me about yourself.", mz: "I hming, education, leh 2 strengths sawi tawi rawh." },
          { q: "What are your biggest strengths for this role?", mz: "I thiamna leh thatna lian berte sawi rawh." },
          { q: "Why should we hire you over other candidates?", mz: "Engvangin nge kan thlan ang che?" },
          { q: "How do you stay calm when facing work pressure or a tight deadline?", mz: "Hna tam leh pressure sang hunah engtin nge i chet thin?" },
        ];

  if (params.action === "start") {
    return { reply: bank[0].q, mizo: bank[0].mz, expression: "greeting" };
  }
  const idx = Math.min(userTurnCount, bank.length);
  if (idx >= bank.length) {
    return {
      reply:
        "Thank you very much, Jacob. That concludes our interview. You did a great job answering calmly. Tap End to view your report.",
      mizo: "Interview a zo ta. Report en turin 'End' hmet rawh.",
      expression: "smile",
      done: true,
    };
  }
  return {
    reply: `Thank you. ${bank[idx].q}`,
    mizo: bank[idx].mz,
    expression: "smile",
  };
}
