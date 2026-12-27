import type { LevelQuestion, MistakeTip } from "../types";

export const MIZO_COMMON_MISTAKES: MistakeTip[] = [
  { id: "m1", wrong: "I am agree.", right: "I agree.", wrongMz: "Ka pawm e", explainMz: "'agree' hi verb a ni sa, 'am' dah belh loh tur." },
  { id: "m2", wrong: "I am not knowing.", right: "I don't know.", wrongMz: "Ka hre lo", explainMz: "'know' ah '-ing' hman ngai lo." },
  { id: "m3", wrong: "Return back", right: "Return", wrongMz: "Kir leh", explainMz: "'return' ah 'kir leh' tih a tel sa tawh." },
  { id: "m4", wrong: "Repeat again", right: "Repeat", wrongMz: "Sawi nawn leh", explainMz: "'repeat' ah 'again' a tel sa." },
  { id: "m5", wrong: "My all friends", right: "All my friends", wrongMz: "Ka thiante zawng zawng", explainMz: "'All' hi 'my' hmaah dah tur." },
  { id: "m6", wrong: "What is your good name?", right: "What is your name?", wrongMz: "I hming eng nge?", explainMz: "English pangngaiah 'good' telh a ngai lo." },
  { id: "m7", wrong: "I am having a pen.", right: "I have a pen.", wrongMz: "Pen ka nei", explainMz: "Thil neih sawi nan 'I have' hman tur." },
  { id: "m8", wrong: "I went to home.", right: "I went home.", wrongMz: "In-ah ka haw", explainMz: "'home' hmaah 'to' dah loh tur." },
  { id: "m9", wrong: "Tell me one thing.", right: "Can I ask you something?", wrongMz: "Thil pakhat min hrilh teh", explainMz: "'Can I ask you something?' hi a hawihhawm zawk." },
  { id: "m10", wrong: "He don't know.", right: "He doesn't know.", wrongMz: "Ani chuan a hre lo", explainMz: "He / She / It nen 'doesn't' hman tur." },
  { id: "m11", wrong: "I am going to sleep now, good night.", right: "I am going to bed now, good night.", wrongMz: "Ka mu dawn, muttui", explainMz: "Mutna khuma kal sawi nan 'go to bed' a natural zawk." },
  { id: "m12", wrong: "I am fine, thank you, and you?", right: "I'm good, thanks! How about you?", wrongMz: "Ka tha e, nang zawk?", explainMz: "Hemi pahnih hi a dik ve ve, mahse a pahnihna hi a natural zawk." },
  { id: "m13", wrong: "Please open the light.", right: "Please turn on the light.", wrongMz: "Light kha ti eng rawh", explainMz: "Electric thil tan 'turn on / turn off' hman tur, 'open / close' ni lovin." },
  { id: "m14", wrong: "Close the TV.", right: "Turn off the TV.", wrongMz: "TV kha ti hlum rawh", explainMz: "TV, fan, phone tan 'turn off'." },
  { id: "m15", wrong: "Yesterday I go to market.", right: "Yesterday I went to market.", wrongMz: "Niminah bazar-ah ka kal", explainMz: "Nimin a nih chuan past tense 'went'." },
  { id: "m16", wrong: "Do you know to drive?", right: "Do you know how to drive?", wrongMz: "Motor khalh i thiam em?", explainMz: "Thiamna zawh nan 'how to' dah tel tur." },
  { id: "m17", wrong: "I am very much happy.", right: "I am very happy.", wrongMz: "Ka hlim hle", explainMz: "'very happy' tih mai tur, 'much' dah belh loh tur." },
  { id: "m18", wrong: "Years back", right: "Years ago", wrongMz: "Kum kal ta khan", explainMz: "Hun kal ta sawi nan 'ago' hman thin tur." },
];

export const INTERVIEW_DOS_DONTS = {
  dos: [
    { en: "Smile gently and greet clearly.", mz: "Nui chungin chibai chiang takin buk rawh." },
    { en: "Sit straight and make polite eye contact.", mz: "Ngil takin thu la, hmai zawnah hawihhawm takin en rawh." },
    { en: "Speak slowly and clearly.", mz: "Hmanhmawh lovin, muangchang leh fiah takin tawng rawh." },
    { en: "Wear clean, neat, simple clothes.", mz: "Thawmhnaw fai, fel, leh simple tak ha rawh." },
    { en: "Arrive 10–15 minutes early.", mz: "Minute 10–15 vel hmaah thleng rawh." },
    { en: "Say 'Thank you' at the start and end.", mz: "A tir leh a tawpah 'Thank you' ti ngei ngei rawh." },
  ],
  donts: [
    { en: "Do not look at your phone.", mz: "Interview laiin phone en suh (silent-ah dah rawh)." },
    { en: "Do not interrupt the interviewer.", mz: "Zawhna an zawh laiin lo pawt chat suh." },
    { en: "Do not speak too fast when nervous.", mz: "I zam pawhin chak lutukin tawng suh." },
    { en: "Do not give only 'Yes' or 'No'.", mz: "'Yes' emaw 'No' chauh ni lovin sentence pakhat tala chhang rawh." },
    { en: "Do not lie about your experience.", mz: "I thiam loh leh tawn loh thil dawt sawi suh." },
    { en: "Do not complain about old teachers or bosses.", mz: "Zirtirtu hlui emaw hna hlui sawisel suh." },
  ],
};

export const THINK_IN_ENGLISH_STEPS = [
  {
    title: "1. I hmuh thilte English-in sawi hmasa rawh",
    descMz: "Zing i thawhah i room chhunga thilte en la, rilruin 'bed, phone, door, window, cup' tiin sawi rawh. Mizo-a letlin buai suh.",
  },
  {
    title: "2. Sentence tawi te tein inbia rawh",
    descMz: "Darthlalang hmaah emaw rilruin 'I am eating rice. I am going to college. I am tired.' tiin sawi nitin rawh.",
  },
  {
    title: "3. Thu mal khat chauh ni lovin pattern zir rawh",
    descMz: "'want' chauh zir lovin 'I want to eat / sleep / go / learn' tiin sentence pum puiin by-heart rawh.",
  },
  {
    title: "4. Tihsual hlau suh — tawng chhuak hmasa rawh",
    descMz: "Grammar dik famkim nghah chuan i tawng ngai lovang. Thu tawi dik tawk sawi chhuak la, muangchangin a dik chho zel ang.",
  },
  {
    title: "5. Nitin minute 15 chauh, mahse thulh suh",
    descMz: "Vawi khata darkar 3 zir aiin nitin minute 15 zir zawk hian thluak a ti chak zawk daih.",
  },
];

export const LEVEL_TEST_QUESTIONS: LevelQuestion[] = [
  { id: 1, question: "She ___ my sister.", options: ["am", "is", "are", "be"], answer: 1, explainMz: "She nen 'is' hman tur (Lesson 1)." },
  { id: 2, question: "___ you like coffee?", options: ["Do", "Does", "Is", "Are"], answer: 0, explainMz: "You nen zawhnaah 'Do' hman tur (Lesson 9)." },
  { id: 3, question: "He ___ live in Lunglei.", options: ["don't", "doesn't", "isn't", "not"], answer: 1, explainMz: "He nen 'doesn't' hman tur (Lesson 10)." },
  { id: 4, question: "Yesterday I ___ to the market.", options: ["go", "goes", "went", "gone"], answer: 2, explainMz: "Nimin (past) = went (Lesson 17)." },
  { id: 5, question: "Did you ___ lunch?", options: ["eat", "ate", "eaten", "eating"], answer: 0, explainMz: "'Did' hnungah base verb 'eat' (Lesson 18)." },
  { id: 6, question: "The class starts ___ 9 AM.", options: ["in", "on", "at", "to"], answer: 2, explainMz: "Dar zat hmaah 'at' (Lesson 13)." },
  { id: 7, question: "I want ___ speak English clearly.", options: ["to", "for", "at", "in"], answer: 0, explainMz: "Want + to + verb (Lesson 16)." },
  { id: 8, question: "Which sentence is correct?", options: ["I am agree with you.", "I agree with you.", "I agreeing with you.", "I am agrees."], answer: 1, explainMz: "'I agree with you.' hi a dik ber (Lesson 30)." },
];
