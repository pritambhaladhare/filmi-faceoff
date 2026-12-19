'use strict';
// Edit questions here, or from the Setup tab on the host panel.
// Films: [emojis, title, year]. Board: [question, answer, emojis?, source?], worth 100 to 500 in order.
const FILMS=[
['3️⃣🤪🤪🤪','3 Idiots',2009],['1️⃣🐯','Ek Tha Tiger',2012],['⭐⭐🌍👇','Taare Zameen Par',2007],['🥥🌴🚂💨','Chennai Express',2013],['🕉️☮️🕉️','Om Shanti Om',2007],
['🏑👧👧👧🏆','Chak De! India',2007],['👸🧳✈️🗼','Queen',2014],['❤️🤵👰🚂🌾','Dilwale Dulhania Le Jayenge',1995],['🤼‍♀️👨‍👧‍👧🥇','Dangal',2016],['👽📻👮🌍','PK',2014],
['🚗👬🤿🪂🐂','Zindagi Na Milegi Dobara',2011],['🔤👩‍🏫🗽','English Vinglish',2012],['🐒🙏👧🏔️','Bajrangi Bhaijaan',2015],['🛣️👦🎤','Gully Boy',2019],['😊😢👨‍👩‍👦‍👦🚁','Kabhi Khushi Kabhie Gham',2001],
['👻💃🏚️🔔','Bhool Bhulaiyaa',2007],['🎩👨⌚👀❓','Mr. India',1987],['🏀👫⛺💫','Kuch Kuch Hota Hai',1998],['🙈🎹🔪🐇','Andhadhun',2018],['👑💃🧱💔','Mughal-e-Azam',1960]];
const CATS=['Bollywood','Meme dialogues','Ramayana','New York & New Jersey','Mumbai'];
const BOARD=[
[['Which actor do fans call King Khan?','Shah Rukh Khan'],
 ['Who played Gabbar Singh in Sholay?','Amjad Khan'],
 ['Which 2001 Aamir Khan film was nominated for the Best Foreign Language Film Oscar?','Lagaan'],
 ['Who composed the music for both Dil Se and Rang De Basanti?','A. R. Rahman'],
 ['Released in 1913, what is regarded as India’s first full-length feature film?','Raja Harishchandra']],
[['An engineering professor is baffled by a student’s textbook definition of a machine.','Arey, kehna kya chahte ho?','👨‍🏫📖🤯','3 Idiots'],
 ['A landlord in thick glasses, fed up with his two tenants, pleads with the heavens.','Utha le re baba!','👓🙏☁️','Hera Pheri'],
 ['A furious mother-in-law investigates an empty pressure cooker on the stove.','Rasode mein kaun tha?','👵😡🍲','Saath Nibhaana Saathiya'],
 ['An old politician sizes up his son and delivers the ultimate career advice.','Beta, tumse na ho payega','👴😑👦','Gangs of Wasseypur 2'],
 ['A gangster who wants to be an actor fights very hard to keep his temper.','Control, Uday, control!','🎬😤✋','Welcome']],
[['Who leapt across the ocean to find Sita in Lanka?','Hanuman'],
 ['For how many years was Rama sent into exile?','14 years'],
 ['Which life-saving herb was needed to revive Lakshmana?','Sanjeevani'],
 ['Which great bird fought Ravana to stop him carrying Sita away?','Jatayu'],
 ['Who was Lakshmana’s wife, who stayed behind in Ayodhya?','Urmila']],
[['Where in Manhattan does the New Year’s Eve ball drop?','Times Square'],
 ['Which New Jersey city has an India Square on Newark Avenue?','Jersey City'],
 ['Which road through Edison and Iselin is famous for its Indian shops and food?','Oak Tree Road'],
 ['Which New Jersey township is home to the BAPS Swaminarayan Akshardham temple?','Robbinsville'],
 ['What is the nickname of the stretch of Lexington Avenue near 28th Street lined with Indian restaurants?','Curry Hill']],
[['Which waterfront arch was built to mark a 1911 royal visit, and is where the Elephanta ferries leave from?','Gateway of India'],
 ['Which curving seafront road is nicknamed the Queen’s Necklace?','Marine Drive'],
 ['Which grand railway station used to be called Victoria Terminus?','Chhatrapati Shivaji Maharaj Terminus (CSMT)'],
 ['Which shrine sits on an islet, with a causeway that high tide can cover?','Haji Ali Dargah'],
 ['Which ancient Buddhist caves are inside Sanjay Gandhi National Park?','Kanheri Caves']]];
module.exports={FILMS,CATS,BOARD};
