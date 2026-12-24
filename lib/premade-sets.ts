import { VocabSet, VocabWord } from './types';
import { ISEE_UPPER_CSV_WORDS } from './isee-upper-csv-words';

function mergeUniqueWords(base: VocabWord[], extra: VocabWord[]): VocabWord[] {
  const byWord = new Map<string, VocabWord>();
  const result: VocabWord[] = [];

  for (const w of base) {
    const key = w.word.trim().toLowerCase();
    if (!byWord.has(key)) {
      const copy: VocabWord = { ...w, synonyms: [...w.synonyms] };
      byWord.set(key, copy);
      result.push(copy);
    }
  }

  for (const w of extra) {
    const key = w.word.trim().toLowerCase();
    const existing = byWord.get(key);
    if (existing) {
      const existingSyns = new Set(existing.synonyms.map((s) => s.toLowerCase()));
      for (const s of w.synonyms) {
        if (!existingSyns.has(s.toLowerCase()) && s.toLowerCase() !== key) {
          existing.synonyms.push(s);
          existingSyns.add(s.toLowerCase());
        }
      }
      if (!existing.definition && w.definition) {
        existing.definition = w.definition;
      }
    } else {
      const copy: VocabWord = { ...w, synonyms: [...w.synonyms] };
      byWord.set(key, copy);
      result.push(copy);
    }
  }

  return result;
}

export const PREMADE_SETS: VocabSet[] = [
  {
    id: 'isee-upper',
    title: 'ISEE Upper Level',
    subtitle: 'Grades 9 – 12 Vocabulary & Synonyms (Full Expanded Set)',
    category: 'isee-upper',
    categoryLabel: 'ISEE Upper',
    description: 'Expanded Upper Level list combining curated ISEE words with the complete 765-word spreadsheet and academic synonyms.',
    badgeColor: 'emerald',
    words: mergeUniqueWords([
      {
        id: 'u-1',
        word: 'acquit',
        synonyms: ["exonerate","absolve","vindicate","clear"],
        definition: 'declare innocent; perform well',
        partOfSpeech: 'verb',
        example: 'The jury acquitted him of all charges. He acquitted himself well in the interview.',
        antonyms: ["convict","sentence","condemn"]
      },
      {
        id: 'u-2',
        word: 'acute',
        synonyms: ["severe","sharp","keen","intense"],
        definition: 'sharp; severe; intense',
        partOfSpeech: 'adj',
        example: 'He felt an acute pain in his arm.',
        antonyms: ["mild","chronic","dull"]
      },
      {
        id: 'u-3',
        word: 'affirm',
        synonyms: ["assert","validate","certify","maintain"],
        definition: 'to confirm; assert; declare',
        partOfSpeech: 'verb',
        example: 'She affirmed her commitment to the project.',
        antonyms: ["deny","refute","negate"]
      },
      {
        id: 'u-4',
        word: 'aplomb',
        synonyms: ["poise","composure","sangfroid","self-assurance"],
        definition: 'confidence composure poise She handled the difficult situation with great',
        partOfSpeech: 'noun',
        example: 'aplomb.',
        antonyms: ["awkwardness","embarrassment"]
      },
      {
        id: 'u-5',
        word: 'chary',
        synonyms: ["wary","cautious","circumspect","hesitant"],
        definition: 'cautiously or suspiciously reluctant to do something',
        partOfSpeech: 'adj',
        example: 'She was chary of revealing her political opinions in such a volatile environment.',
        antonyms: ["reckless","rash","heedless"]
      },
      {
        id: 'u-6',
        word: 'divert',
        synonyms: ["reroute","deflect","distract","redirect"],
        definition: 'to redirect; distract; entertain',
        partOfSpeech: 'verb',
        example: 'The police diverted traffic away from the accident scene.',
        antonyms: ["maintain","channel"]
      },
      {
        id: 'u-7',
        word: 'dormant',
        synonyms: ["inactive","latent","hibernating","quiescent"],
        definition: 'not active or growing but having the ability to become active',
        partOfSpeech: 'adj',
        example: 'The volcano has been dormant for centuriesm but it could erupt again.',
        antonyms: ["active","awake","thriving"]
      },
      {
        id: 'u-8',
        word: 'dubious',
        synonyms: ["doubtful","questionable","suspicious","hesitant"],
        definition: 'questionable uncertain suspicious',
        partOfSpeech: 'adj',
        example: 'He made some dubious claims about his past.',
        antonyms: ["trustworthy","certain"]
      },
      {
        id: 'u-9',
        word: 'eloquent',
        synonyms: ["articulate","expressive","fluent","persuasive"],
        definition: 'having or showing the ability to use language clearly and effectively',
        partOfSpeech: 'adj',
        example: 'The politician gave an eloquent speech that moved the audience.',
        antonyms: ["inarticulate","hesitant"]
      },
      {
        id: 'u-10',
        word: 'elusive',
        synonyms: ["evasive","slippery","subtle","indefinable"],
        definition: 'hard to grasp or capture',
        partOfSpeech: 'adj',
        example: 'The elusive thief was able to evade the police once again.',
        antonyms: ["accessible","tangible"]
      },
      {
        id: 'u-11',
        word: 'empirical',
        synonyms: ["observational","experimental","factual","verifiable"],
        definition: 'based on observation or experience rather than theory or pure logic',
        partOfSpeech: 'adj',
        example: 'The scientist relies on empirical data to form his conclusions.',
        antonyms: ["theoretical","hypothetical"]
      },
      {
        id: 'u-12',
        word: 'engulf',
        synonyms: ["submerge","inundate","swallow","envelop"],
        definition: 'swallow surround overwhelm',
        partOfSpeech: 'verb',
        example: 'The waves engulfed the small boat.',
        antonyms: ["uncover","eject"]
      },
      {
        id: 'u-13',
        word: 'envious',
        synonyms: ["jealous","covetous","grudging","resentful"],
        definition: 'feeling or showing envy',
        partOfSpeech: 'adj',
        example: 'She felt envious of her friendds success.',
        antonyms: ["content","magnanimous"]
      },
      {
        id: 'u-14',
        word: 'equanimity',
        synonyms: ["calmness","serenity","tranquility","equipoise"],
        definition: 'calmness; composure; serenity She faced the crisis with remarkable',
        partOfSpeech: 'noun',
        example: 'equanimity.',
        antonyms: ["agitation","hysteria"]
      },
      {
        id: 'u-15',
        word: 'equivocal',
        synonyms: ["ambiguous","evasive","vague","enigmatic"],
        definition: 'open to more than one interpretation; ambiguousy',
        partOfSpeech: 'adj',
        example: 'The politicianes response was equivocalm leaving the audience unsure of his true position.',
        antonyms: ["unequivocal","clear","direct"]
      },
      {
        id: 'u-16',
        word: 'eviscerate',
        synonyms: ["disembowel","gut","devitalize","hollow"],
        definition: 'to disembowel; gut; destroy',
        partOfSpeech: 'verb',
        example: 'The critices review completely eviscerated the new movie.',
        antonyms: ["strengthen","fortify"]
      },
      {
        id: 'u-17',
        word: 'exemplary',
        synonyms: ["commendable","ideal","flawless","meritorious"],
        definition: 'outstandingly good; serving as a desirable model or exampley',
        partOfSpeech: 'adj',
        example: 'Her exemplary performance in the project earned her a promotion.',
        antonyms: ["unworthy","reprehensible"]
      },
      {
        id: 'u-18',
        word: 'exhaustive',
        synonyms: ["thorough","comprehensive","encyclopedic","in-depth"],
        definition: 'complete and thorough',
        partOfSpeech: 'adj',
        example: 'The report was exhaustive and covered every aspect of the issue.',
        antonyms: ["incomplete","superficial"]
      },
      {
        id: 'u-19',
        word: 'exhilarating',
        synonyms: ["thrilling","invigorating","electrifying","rousing"],
        definition: 'incredibly exciting or thrilling',
        partOfSpeech: 'adj',
        example: 'The roller coaster ride was exhilaratingm leaving everyone breathless with excitement.',
        antonyms: ["boring","tedious","tiring"]
      },
      {
        id: 'u-20',
        word: 'exorbitant',
        synonyms: ["excessive","extravagant","inflated","unreasonable"],
        definition: 'excessive extreme unreasonable',
        partOfSpeech: 'adj',
        example: 'The prices in that restaurant were exorbitant.',
        antonyms: ["reasonable","moderate"]
      },
      {
        id: 'u-21',
        word: 'explicate',
        synonyms: ["interpret","clarify","expound","analyze"],
        definition: 'explain clarify interpret',
        partOfSpeech: 'verb',
        example: 'The professor helped to explicate the complex theory.',
        antonyms: ["obscure","confuse"]
      },
      {
        id: 'u-22',
        word: 'facile',
        synonyms: ["effortless","superficial","glib","oversimplified"],
        definition: 'easy; superficial; simplistic',
        partOfSpeech: 'adj',
        example: 'The solution seemed too facile to be effective.',
        antonyms: ["profound","painstaking"]
      },
      {
        id: 'u-23',
        word: 'facsimile',
        synonyms: ["replica","duplicate","carbon copy","reproduction"],
        definition: 'exact copy; reproduction; duplicate',
        partOfSpeech: 'noun',
        example: 'He sent a facsimile of the original document.',
        antonyms: ["original","prototype"]
      },
      {
        id: 'u-24',
        word: 'famine',
        synonyms: ["starvation","food shortage","destitution","scarcity"],
        definition: 'a severe shortage of food resulting in widespread hunger',
        partOfSpeech: 'noun',
        example: 'The prolonged drought led to a severe famine in the region.',
        antonyms: ["bounty","abundance","plenty"]
      },
      {
        id: 'u-25',
        word: 'flammable',
        synonyms: ["combustible","incendiary","ignitable","volatile"],
        definition: 'easily set on fire',
        partOfSpeech: 'adj',
        example: 'The warning label clearly states that the liquid inside the container is extremely flammable.',
        antonyms: ["incombustible","fireproof"]
      },
      {
        id: 'u-26',
        word: 'folly',
        synonyms: ["foolishness","absurdity","lunacy","rashness"],
        definition: 'lack of good sense or judgment; foolishnessy uilding a castle in the middle of the desert',
        partOfSpeech: 'noun',
        example: 'was an act of pure folly.',
        antonyms: ["wisdom","prudence","sagacity"]
      },
      {
        id: 'u-27',
        word: 'forswear',
        synonyms: ["renounce","abjure","relinquish","disavow"],
        definition: 'renounce abandon give up',
        partOfSpeech: 'verb',
        example: 'He decided to forswear his old habits.',
        antonyms: ["embrace","affirm","adopt"]
      },
      {
        id: 'u-28',
        word: 'glutton',
        synonyms: ["gourmand","epicure","overeater","devourer"],
        definition: 'a person who eats and drinks excessively or voraciously',
        partOfSpeech: 'noun',
        example: 'Hees a glutton for seafoodm unable to resist every new dish.',
        antonyms: ["ascetic","moderate"]
      },
      {
        id: 'u-29',
        word: 'hapless',
        synonyms: ["unfortunate","ill-fated","luckless","cursed"],
        definition: 'unluckyx unfortunate',
        partOfSpeech: 'adj',
        example: 'The hapless traveler encountered one setback after another during his journey.',
        antonyms: ["fortunate","blessed","lucky"]
      },
      {
        id: 'u-30',
        word: 'hardy',
        synonyms: ["resilient","robust","sturdy","tough"],
        definition: 'strong tough resilient',
        partOfSpeech: 'adj',
        example: 'The mountain climbers were a hardy group.',
        antonyms: ["fragile","feeble","tender"]
      },
      {
        id: 'u-31',
        word: 'hypocrisy',
        synonyms: ["duplicity","insincerity","deceitfulness","pretense"],
        definition: 'the practice of claiming to have moral standards or beliefs to which onepps own behavior does not conform',
        partOfSpeech: 'noun',
        example: 'His actions reveal the hypocrisy of his public statements advocating for environmental preservation.',
        antonyms: ["sincerity","genuineness"]
      },
      {
        id: 'u-32',
        word: 'immeasurable',
        synonyms: ["incalculable","infinite","boundless","immense"],
        definition: 'impossible to measure or calculate',
        partOfSpeech: 'adj',
        example: 'The value of true friendship is immeasurable.',
        antonyms: ["finite","measurable","limited"]
      },
      {
        id: 'u-33',
        word: 'implicit',
        synonyms: ["implied","tacit","unspoken","inherent"],
        definition: 'implied; understood; unspoken',
        partOfSpeech: 'adj',
        example: 'Her silence gave implicit consent.',
        antonyms: ["explicit","overt","stated"]
      },
      {
        id: 'u-34',
        word: 'impute',
        synonyms: ["attribute","ascribe","assign","charge"],
        definition: 'to attribute or ascribe HsomethingH to someone or somethingy',
        partOfSpeech: 'verb',
        example: '=any people impute his success to his familyes wealth.',
        antonyms: ["absolve","exonerate"]
      },
      {
        id: 'u-35',
        word: 'inapt',
        synonyms: ["inappropriate","unsuited","unfit","clumsy"],
        definition: 'inappropriate; unsuitable; inept',
        partOfSpeech: 'adj',
        example: 'His sarcastic comment was quite inapt for the serious occasion.',
        antonyms: ["apt","suitable","fitting"]
      },
      {
        id: 'u-36',
        word: 'incise',
        synonyms: ["engrave","cut","carve","slit"],
        definition: 'to cut; carve; engrave',
        partOfSpeech: 'verb',
        example: 'The surgeon had to incise the skin to remove the tumor.',
        antonyms: ["mend","smooth"]
      },
      {
        id: 'u-37',
        word: 'incisive',
        synonyms: ["penetrating","acute","sharp","trenchant"],
        definition: 'sharp; penetrating; keen',
        partOfSpeech: 'adj',
        example: 'Her incisive analysis revealed the true problem.',
        antonyms: ["dull","blunt","vague"]
      },
      {
        id: 'u-38',
        word: 'inconspicuous',
        synonyms: ["unobtrusive","subtle","discreet","unnoticeable"],
        definition: 'unnoticeable hidden subtle',
        partOfSpeech: 'adj',
        example: 'He tried to remain inconspicuous in the crowd.',
        antonyms: ["conspicuous","prominent"]
      },
      {
        id: 'u-39',
        word: 'incorrigible',
        synonyms: ["unreformable","inveterate","habitual","hardened"],
        definition: 'hopeless incurable unchangeable',
        partOfSpeech: 'adj',
        example: 'He was an incorrigible liar.',
        antonyms: ["repentant","manageable"]
      },
      {
        id: 'u-40',
        word: 'indulgent',
        synonyms: ["lenient","permissive","forgiving","tolerant"],
        definition: 'lenient; permissive; spoiling',
        partOfSpeech: 'adj',
        example: 'The indulgent parents spoiled their child.',
        antonyms: ["strict","austere","severe"]
      },
      {
        id: 'u-41',
        word: 'inscrutable',
        synonyms: ["enigmatic","mysterious","unfathomable","cryptic"],
        definition: 'impossible to understand or interpret',
        partOfSpeech: 'adj',
        example: 'The ancient manuscript was written in an inscrutable language that scholars have yet to decipher.',
        antonyms: ["transparent","evident"]
      },
      {
        id: 'u-42',
        word: 'insuperable',
        synonyms: ["insurmountable","invincible","unconquerable","hopeless"],
        definition: 'impossible to overcome',
        partOfSpeech: 'adj',
        example: 'The challenges faced by the expedition seemed insuperablem yet they persevered.',
        antonyms: ["surmountable","conquerable"]
      },
      {
        id: 'u-43',
        word: 'intrinsic',
        synonyms: ["innate","inherent","essential","inborn"],
        definition: 'inherent; essential; builtfin',
        partOfSpeech: 'adj',
        example: 'The intrinsic value of the artwork was immeasurable.',
        antonyms: ["extrinsic","acquired"]
      },
      {
        id: 'u-44',
        word: 'intuition',
        synonyms: ["instinct","sixth sense","hunch","insight"],
        definition: 'the ability to understand something immediatelyx without the need for conscious reasoningy',
        partOfSpeech: 'noun',
        example: 'Her intuition told her something was not right with the deal.',
        antonyms: ["reasoning","logic"]
      },
      {
        id: 'u-45',
        word: 'ken',
        synonyms: ["range of vision","comprehension","knowledge","scope"],
        definition: 'onepps range of knowledge or understanding',
        partOfSpeech: 'noun',
        example: 'The concept was beyond his ken and left him confused.',
        antonyms: ["ignorance","blindness"]
      },
      {
        id: 'u-46',
        word: 'laconic',
        synonyms: ["concise","terse","succinct","brief"],
        definition: 'using very few words',
        partOfSpeech: 'adj',
        example: 'His speech was laconicm leaving a lot unsaid.',
        antonyms: ["loquacious","garrulous","verbose"]
      },
      {
        id: 'u-47',
        word: 'latent',
        synonyms: ["dormant","hidden","covert","potential"],
        definition: 'existing but not yet developed or manifest; hidden or concealed',
        partOfSpeech: 'adj',
        example: 'The virus can remain latent in the body for years without causing symptoms.',
        antonyms: ["manifest","obvious","active"]
      },
      {
        id: 'u-48',
        word: 'laudable',
        synonyms: ["praiseworthy","commendable","admirable","meritorious"],
        definition: ';raiseworthy and commendable; admirable',
        partOfSpeech: 'adj',
        example: 'Her efforts to help the poor were truly laudable.',
        antonyms: ["contemptible","shameful"]
      },
      {
        id: 'u-49',
        word: 'mandate',
        synonyms: ["directive","decree","instruction","order"],
        definition: 'an official order or commission to do somethingy',
        partOfSpeech: 'noun',
        example: 'The government issued a mandate requiring the use of masks in public places.',
        antonyms: ["prohibition","request"]
      },
      {
        id: 'u-50',
        word: 'mobile',
        synonyms: ["movable","portable","adaptable","flexible"],
        definition: 'able to move or be moved freely or easily',
        partOfSpeech: 'adj',
        example: 'The mobile phone has revolutionized the way we communicate.',
        antonyms: ["stationary","fixed","rigid"]
      },
      {
        id: 'u-51',
        word: 'omnipotent',
        synonyms: ["all-powerful","supreme","almighty","invincible"],
        definition: 'allfpowerful supreme unlimited',
        partOfSpeech: 'adj',
        example: '=any religions believe in an omnipotent 1od.',
        antonyms: ["impotent","weak","feeble"]
      },
      {
        id: 'u-52',
        word: 'omniscient',
        synonyms: ["all-knowing","all-wise","pansophic","insightful"],
        definition: 'knowing everything',
        partOfSpeech: 'adj',
        example: 'The novel is narrated by an omniscient author who knows all the thoughts and feelings of the characters.',
        antonyms: ["ignorant","unaware"]
      },
      {
        id: 'u-53',
        word: 'opulent',
        synonyms: ["wealthy","luxurious","sumptuous","grand"],
        definition: 'qealthy and luxurious; lavish',
        partOfSpeech: 'adj',
        example: 'They lived in an opulent mansion.',
        antonyms: ["impoverished","destitute"]
      },
      {
        id: 'u-54',
        word: 'pantomime',
        synonyms: ["mimicry","gesture","silent show","mime"],
        definition: '( Jy silent performance; mime; theatrical show 3tes an evening of musicm drama and',
        partOfSpeech: 'adj',
        example: 'pantomime.',
        antonyms: ["speech","vocalization"]
      },
      {
        id: 'u-55',
        word: 'pedantic',
        synonyms: ["nitpicking","academic","punctilious","over-scrupulous"],
        definition: 'scholarly academic nitpicking',
        partOfSpeech: 'adj',
        example: 'His pedantic insistence on grammar annoyed everyone.',
        antonyms: ["unfussy","informal"]
      },
      {
        id: 'u-56',
        word: 'perilous',
        synonyms: ["hazardous","precarious","dangerous","risky"],
        definition: 'full of danger or risk',
        partOfSpeech: 'adj',
        example: 'The hikers knew they faced a perilous journey through the mountains.',
        antonyms: ["safe","secure","harmless"]
      },
      {
        id: 'u-57',
        word: 'perplex',
        synonyms: ["baffle","mystify","confound","bewilder"],
        definition: 'confuse; puzzle; bewilder',
        partOfSpeech: 'verb',
        example: 'The complex instructions perplexed him.',
        antonyms: ["clarify","illuminate"]
      },
      {
        id: 'u-58',
        word: 'persevere',
        synonyms: ["persist","continue","endure","carry on"],
        definition: 'to continue doing something or trying to do something even though it is difficult #espite numerous setbacksm she continued',
        partOfSpeech: 'verb',
        example: 'to persevere with her research.',
        antonyms: ["give up","relinquish","yield"]
      },
      {
        id: 'u-59',
        word: 'placate',
        synonyms: ["pacify","appease","mollify","conciliate"],
        definition: 'to appease; calm; pacify',
        partOfSpeech: 'verb',
        example: 'He tried to placate the angry crowd with promises.',
        antonyms: ["antagonize","provoke","anger"]
      },
      {
        id: 'u-60',
        word: 'plebian',
        synonyms: ["commoner","proletarian","ordinary citizen","working-class"],
        definition: 'common ordinary workingf class',
        partOfSpeech: 'adj',
        example: 'He preferred the company of plebian people.',
        antonyms: ["noble","aristocrat"]
      },
      {
        id: 'u-61',
        word: 'polarize',
        synonyms: ["divide","separate","cleave","split"],
        definition: 'divide split separate',
        partOfSpeech: 'verb',
        example: 'The controversial issue polarized public opinion.',
        antonyms: ["unite","harmonize"]
      },
      {
        id: 'u-62',
        word: 'preclude',
        synonyms: ["prevent","prohibit","forestall","bar"],
        definition: 'to prevent something from happening',
        partOfSpeech: 'verb',
        example: 'Her injury precluded her from participating in the competition.',
        antonyms: ["permit","facilitate"]
      },
      {
        id: 'u-63',
        word: 'prerequisite',
        synonyms: ["precondition","requirement","must","qualification"],
        definition: 'requirement; condition; necessity',
        partOfSpeech: 'noun',
        example: 'good education is a prerequisite for success.',
        antonyms: ["option","frill"]
      },
      {
        id: 'u-64',
        word: 'prestige',
        synonyms: ["stature","status","distinction","repute"],
        definition: 'high status or respect based on qualities or achievements',
        partOfSpeech: 'noun',
        example: 'The university is known for its academic prestige.',
        antonyms: ["disgrace","obscurity"]
      },
      {
        id: 'u-65',
        word: 'prestigious',
        synonyms: ["esteemed","eminent","reputable","illustrious"],
        definition: 'having high status; esteemed; renowned',
        partOfSpeech: 'adj',
        example: 'She works for a highly prestigious law firm.',
        antonyms: ["obscure","disreputable"]
      },
      {
        id: 'u-66',
        word: 'prohibit',
        synonyms: ["forbid","outlaw","ban","disallow"],
        definition: 'forbid ban prevent',
        partOfSpeech: 'verb',
        example: 'The rules prohibit smoking indoors.',
        antonyms: ["permit","authorize","allow"]
      },
      {
        id: 'u-67',
        word: 'quail',
        synonyms: ["cower","flinch","shrink","recoil"],
        definition: 'to cower; flinch; shrink',
        partOfSpeech: 'adj',
        example: 'She quailed at the thought of speaking in public.',
        antonyms: ["stand firm","face","confront"]
      },
      {
        id: 'u-68',
        word: 'quash',
        synonyms: ["suppress","annul","extinguish","crush"],
        definition: 'to suppress; annul; crush',
        partOfSpeech: 'verb',
        example: 'The court decided to quash the conviction.',
        antonyms: ["foster","validate","sanction"]
      },
      {
        id: 'u-69',
        word: 'quell',
        synonyms: ["pacify","subdue","quench","vanquish"],
        definition: 'to suppress; subdue; calm',
        partOfSpeech: 'verb',
        example: 'The police were called to quell the riot.',
        antonyms: ["incite","instigate","provoke"]
      },
      {
        id: 'u-70',
        word: 'rampant',
        synonyms: ["uncontrolled","widespread","unbridled","prevalent"],
        definition: 'flourishing or spreading unchecked',
        partOfSpeech: 'adj',
        example: 'orruption was rampant in the government.',
        antonyms: ["restrained","checked"]
      },
      {
        id: 'u-71',
        word: 'rebuttal',
        synonyms: ["refutation","counter-argument","reply","defense"],
        definition: 'refutation; counterargument; denial',
        partOfSpeech: 'noun',
        example: 'His rebuttal of the charges was convincing.',
        antonyms: ["concession","admission"]
      },
      {
        id: 'u-72',
        word: 'reconciliation',
        synonyms: ["settlement","harmonization","pacification","accord"],
        definition: 'peacefmaking; harmony; settlement',
        partOfSpeech: 'noun',
        example: 'The reconciliation between the two former enemies was celebrated.',
        antonyms: ["estrangement","feud"]
      },
      {
        id: 'u-73',
        word: 'refute',
        synonyms: ["disprove","rebut","debunk","invalidate"],
        definition: 'disprove; contradict; rebut',
        partOfSpeech: 'verb',
        example: 'She was able to refute all the accusations.',
        antonyms: ["prove","confirm","substantiate"]
      },
      {
        id: 'u-74',
        word: 'rejuvenate',
        synonyms: ["revitalize","refresh","renew","invigorate"],
        definition: 'to make someone or something look or feel youngerx fresherx or more livelyy',
        partOfSpeech: 'verb',
        example: 'The vacation to the beach helped to rejuvenate her spirits.',
        antonyms: ["age","exhaust","drain"]
      },
      {
        id: 'u-75',
        word: 'reprehensible',
        synonyms: ["blameworthy","deplorable","disgraceful","culpable"],
        definition: 'blameworthy; condemnable; shameful',
        partOfSpeech: 'adj',
        example: '=r. ramer said the violence by antiS government protestors was reprehensible.',
        antonyms: ["laudable","commendable"]
      },
      {
        id: 'u-76',
        word: 'reproof',
        synonyms: ["rebuke","reprimand","admonition","censure"],
        definition: 'rebuke; criticism; scolding',
        partOfSpeech: 'noun',
        example: 'His fatheres reproof made him realize his mistake.',
        antonyms: ["compliment","commendation"]
      },
      {
        id: 'u-77',
        word: 'sanction',
        synonyms: ["authorize","endorse","penalize","permit"],
        definition: 'penalty; approval; authorize',
        partOfSpeech: 'noun',
        example: 'The k( imposed sanctions on the country.',
        antonyms: ["prohibit","veto","ban"]
      },
      {
        id: 'u-78',
        word: 'sanguine',
        synonyms: ["optimistic","hopeful","buoyant","confident"],
        definition: 'optimistic; hopeful; confident',
        partOfSpeech: 'adj',
        example: 'He was sanguine about the outcome.',
        antonyms: ["pessimistic","cynical","gloomy"]
      },
      {
        id: 'u-79',
        word: 'saturate',
        synonyms: ["soak","drench","steep","imbue"],
        definition: 'to soak; fill completely; drench',
        partOfSpeech: 'verb',
        example: 'The rain saturated the groundm turning it into mud.',
        antonyms: ["dry","dehydrate","drain"]
      },
      {
        id: 'u-80',
        word: 'scant',
        synonyms: ["bare","meager","insufficient","sparse"],
        definition: 'insufficient; meager; limited',
        partOfSpeech: 'adj',
        example: 'There was a scant amount of evidence to support his claim.',
        antonyms: ["plentiful","ample","copious"]
      },
      {
        id: 'u-81',
        word: 'self-effacing',
        synonyms: ["modest","humble","unassuming","retiring"],
        definition: 'modest humble unassuming #espite his achievementsm he remained',
        partOfSpeech: 'adj',
        example: 'remarkably selfSeffacing.',
        antonyms: ["boastful","egotistical"]
      },
      {
        id: 'u-82',
        word: 'sequester',
        synonyms: ["isolate","segregate","confine","quarantine"],
        definition: 'isolate separate confine',
        partOfSpeech: 'verb',
        example: 'The jury was sequestered during the trial.',
        antonyms: ["integrate","release"]
      },
      {
        id: 'u-83',
        word: 'simper',
        synonyms: ["smirk","giggle","affect smile","leer"],
        definition: 'to smile in a silly or affected way She tried to play it coolm but couldnet help but',
        partOfSpeech: 'verb',
        example: 'simper at the compliment.',
        antonyms: ["scowl","frown"]
      },
      {
        id: 'u-84',
        word: 'skeptic',
        synonyms: ["doubter","cynic","unbeliever","agnostic"],
        definition: '"oubter and cynic; questioner',
        partOfSpeech: 'noun',
        example: 'He was a skeptic about the new claims.',
        antonyms: ["believer","devotee"]
      },
      {
        id: 'u-85',
        word: 'spectrum',
        synonyms: ["range","gamut","continuum","compass"],
        definition: 'range; variety; continuum',
        partOfSpeech: 'noun',
        example: 'The political spectrum covers a wide range of views.',
        antonyms: ["extremity","monochrome"]
      },
      {
        id: 'u-86',
        word: 'sterling',
        synonyms: ["exemplary","first-rate","superb","flawless"],
        definition: 'excellent; outstanding; pure',
        partOfSpeech: 'adj',
        example: 'He has a sterling reputation in the community.',
        antonyms: ["shoddy","inferior","counterfeit"]
      },
      {
        id: 'u-87',
        word: 'subdue',
        synonyms: ["overcome","conquer","tame","vanquish"],
        definition: 'to bring under controlx to conquer',
        partOfSpeech: 'verb',
        example: 'The king sought to subdue the rebellious province.',
        antonyms: ["liberate","provoke","agitate"]
      },
      {
        id: 'u-88',
        word: 'succinct',
        synonyms: ["concise","pithy","terse","compact"],
        definition: 'rief and concise; pithy',
        partOfSpeech: 'adj',
        example: 'The speaker gave a succinct overview of the plan.',
        antonyms: ["verbose","wordy","prolix"]
      },
      {
        id: 'u-89',
        word: 'surly',
        synonyms: ["gruff","brusque","churlish","bad-tempered"],
        definition: 'rude; badftempered; gruff',
        partOfSpeech: 'adj',
        example: 'The waiter was rather surly.',
        antonyms: ["genial","polite","cordial"]
      },
      {
        id: 'u-90',
        word: 'thrive',
        synonyms: ["flourish","prosper","bloom","succeed"],
        definition: 'flourish; prosper; succeed',
        partOfSpeech: 'verb',
        example: 'The business continued to thrive despite the economic downturn.',
        antonyms: ["wither","fail","decline"]
      },
      {
        id: 'u-91',
        word: 'transitory',
        synonyms: ["ephemeral","fleeting","short-lived","momentary"],
        definition: 'temporary; fleeting; brief',
        partOfSpeech: 'adj',
        example: 'Aife is by nature transitory.',
        antonyms: ["permanent","perpetual"]
      },
      {
        id: 'u-92',
        word: 'truism',
        synonyms: ["platitude","maxim","axiom","cliche"],
        definition: 'obvious truth; platitude; clich',
        partOfSpeech: 'noun',
        example: 'fTime heals all woundsf is a common truism.',
        antonyms: ["paradox","fallacy"]
      },
      {
        id: 'u-93',
        word: 'unfathomable',
        synonyms: ["incomprehensible","mystifying","abyssal","deep"],
        definition: 'difficult or impossible to understand',
        partOfSpeech: 'adj',
        example: 'The vastness of the universe is truly unfathomable.',
        antonyms: ["clear","comprehensible"]
      },
      {
        id: 'u-94',
        word: 'uniform',
        synonyms: ["consistent","identical","constant","unvarying"],
        definition: 'onsistent and standard; identical',
        partOfSpeech: 'adj',
        example: 'The students wore uniform school clothes.',
        antonyms: ["variable","diverse","irregular"]
      },
      {
        id: 'u-95',
        word: 'unscrupulous',
        synonyms: ["unprincipled","dishonest","deceitful","corrupt"],
        definition: 'dishonest; unprincipled; corrupt',
        partOfSpeech: 'adj',
        example: 'He was an unscrupulous businessman who would do anything for profit.',
        antonyms: ["ethical","honorable","moral"]
      },
      {
        id: 'u-96',
        word: 'vacillate',
        synonyms: ["waver","fluctuate","oscillate","dither"],
        definition: 'waver; hesitate; fluctuate',
        partOfSpeech: 'verb',
        example: 'He continued to vacillate between the two options.',
        antonyms: ["decide","resolve","commit"]
      },
      {
        id: 'u-97',
        word: 'vapid',
        synonyms: ["insipid","lifeless","dull","bland"],
        definition: 'dull; boring; lifeless',
        partOfSpeech: 'adj',
        example: 'The conversation was vapid and uninspiring.',
        antonyms: ["piquant","lively","stimulating"]
      },
      {
        id: 'u-98',
        word: 'visionary',
        synonyms: ["idealist","forward-thinking","imaginative","prophet"],
        definition: 'prophet innovator dreamer',
        partOfSpeech: 'noun',
        example: 'fteve =obs was a true visionary in the tech industry.',
        antonyms: ["reactionary","pragmatist"]
      },
      {
        id: 'u-99',
        word: 'vivify',
        synonyms: ["enliven","animate","invigorate","quicken"],
        definition: 'enliven animate energize',
        partOfSpeech: 'verb',
        example: 'The bright colors helped to vivify the painting.',
        antonyms: ["deaden","dampen","kill"]
      },
      {
        id: 'u-100',
        word: 'voluble',
        synonyms: ["talkative","fluent","glib","loquacious"],
        definition: 'fluent and talkative; eloquent',
        partOfSpeech: 'adj',
        example: 'She was a very voluble speakerm never at a loss for words.',
        antonyms: ["taciturn","silent","inarticulate"]
      }
    ], ISEE_UPPER_CSV_WORDS)
  }
];

export const AVATAR_CATALOG = [
  // --- COMMON (Tier 1: 0 - 220 Gems) ---
  {
    id: 'default-student',
    name: 'Young Scholar',
    emoji: '🎓',
    price: 0,
    description: 'Starting avatar for all dedicated vocabulary learners.',
    rarity: 'common' as const,
  },
  {
    id: 'cyber-owl',
    name: 'Wisdom Owl',
    emoji: '🦉',
    price: 150,
    description: 'Ancient night-vision wisdom for discerning subtle synonyms.',
    rarity: 'common' as const,
  },
  {
    id: 'eager-pup',
    name: 'Curious Hound',
    emoji: '🐶',
    price: 100,
    description: 'Enthusiastic and relentless in sniffing out elusive vocabulary roots.',
    rarity: 'common' as const,
  },
  {
    id: 'smart-otter',
    name: 'Clever Otter',
    emoji: '🦦',
    price: 120,
    description: 'Playful problem solver who easily cracks tricky antonym puzzles.',
    rarity: 'common' as const,
  },
  {
    id: 'bookish-koala',
    name: 'Pondering Koala',
    emoji: '🐨',
    price: 140,
    description: 'Calm, meditative scholar who reads through hefty glossaries.',
    rarity: 'common' as const,
  },
  {
    id: 'gentle-panda',
    name: 'Scholarly Panda',
    emoji: '🐼',
    price: 160,
    description: 'Balanced intellect and steady patience for long study sessions.',
    rarity: 'common' as const,
  },
  {
    id: 'wise-tortoise',
    name: 'Ancient Tortoise',
    emoji: '🐢',
    price: 180,
    description: 'Slow and steady pace that conquers the most rigorous test prep.',
    rarity: 'common' as const,
  },
  {
    id: 'erudite-feline',
    name: 'Erudite Feline',
    emoji: '🐱',
    price: 200,
    description: 'Nimble mind with razor-sharp perception for multiple-choice traps.',
    rarity: 'common' as const,
  },
  {
    id: 'busy-bee',
    name: 'Lexicon Bee',
    emoji: '🐝',
    price: 220,
    description: 'Buzzing with tireless energy to cross-pollinate meanings and definitions.',
    rarity: 'common' as const,
  },

  // --- RARE (Tier 2: 250 - 540 Gems) ---
  {
    id: 'speed-falcon',
    name: 'Aero Falcon',
    emoji: '🦅',
    price: 250,
    description: 'Lightning-fast reflexes for timed blitz challenges.',
    rarity: 'rare' as const,
  },
  {
    id: 'arctic-wolf',
    name: 'Timber Wolf',
    emoji: '🐺',
    price: 300,
    description: 'Fierce loyalty to daily study streaks in any winter storm.',
    rarity: 'rare' as const,
  },
  {
    id: 'prismatic-chameleon',
    name: 'Prismatic Chameleon',
    emoji: '🦎',
    price: 340,
    description: 'Seamlessly adapts to any context clue and part of speech.',
    rarity: 'rare' as const,
  },
  {
    id: 'deep-sea-octopus',
    name: 'Cephalopod Savant',
    emoji: '🐙',
    price: 380,
    description: 'Eight tentacles multitasking through 4-syllable SAT prefixes.',
    rarity: 'rare' as const,
  },
  {
    id: 'neon-fox',
    name: 'Cunning Fox',
    emoji: '🦊',
    price: 400,
    description: 'Sharp wits and crafty memory for decoding obscure meanings.',
    rarity: 'rare' as const,
  },
  {
    id: 'swift-cheetah',
    name: 'Velocity Cheetah',
    emoji: '🐆',
    price: 420,
    description: 'Blazing velocity for dominating the 60-second synonym blitz.',
    rarity: 'rare' as const,
  },
  {
    id: 'regal-monarch',
    name: 'Regal Lion',
    emoji: '🦁',
    price: 460,
    description: 'Commanding presence and roaring confidence in every word battle.',
    rarity: 'rare' as const,
  },
  {
    id: 'nocturnal-raven',
    name: 'Nocturnal Raven',
    emoji: '🐦‍⬛',
    price: 500,
    description: 'Mysterious avian observer of classical poetry and dramatic texts.',
    rarity: 'rare' as const,
  },
  {
    id: 'noble-stallion',
    name: 'Valiant Stallion',
    emoji: '🐴',
    price: 540,
    description: 'Galloping with tireless endurance through 150-word master decks.',
    rarity: 'rare' as const,
  },

  // --- EPIC (Tier 3: 650 - 1100 Gems) ---
  {
    id: 'word-wizard',
    name: 'Lexicon Mage',
    emoji: '🧙‍♂️',
    price: 650,
    description: 'Conjurer of linguistic mastery and archaic incantations.',
    rarity: 'epic' as const,
  },
  {
    id: 'arcane-sorceress',
    name: 'Spellbound Sorceress',
    emoji: '🧙‍♀️',
    price: 680,
    description: 'Weaver of esoteric syllables and hypnotic definition charms.',
    rarity: 'epic' as const,
  },
  {
    id: 'cybernetic-android',
    name: 'Cybernetic Android',
    emoji: '🤖',
    price: 720,
    description: 'Algorithmic neural engine with infinite vocabulary storage capacity.',
    rarity: 'epic' as const,
  },
  {
    id: 'shadow-shinobi',
    name: 'Silent Shinobi',
    emoji: '🥷',
    price: 780,
    description: 'Strikes with silent accuracy on the hardest vocabulary tests.',
    rarity: 'epic' as const,
  },
  {
    id: 'celestial-unicorn',
    name: 'Starlight Unicorn',
    emoji: '🦄',
    price: 840,
    description: 'Radiant creature illuminating the darkest, most archaic etymologies.',
    rarity: 'epic' as const,
  },
  {
    id: 'cosmic-brain',
    name: 'Cosmic Synapse',
    emoji: '🧠',
    price: 900,
    description: 'Expanded consciousness for flawless vocabulary retention.',
    rarity: 'epic' as const,
  },
  {
    id: 'galactic-voyager',
    name: 'Star Explorer',
    emoji: '👨‍🚀',
    price: 960,
    description: 'Charted uncharted galaxies of literature, science, and rhetoric.',
    rarity: 'epic' as const,
  },
  {
    id: 'thunder-djinn',
    name: 'Storm Elemental',
    emoji: '⚡',
    price: 1050,
    description: 'Unleashes electric rapid-fire recall in head-to-head live showdowns.',
    rarity: 'epic' as const,
  },
  {
    id: 'alchemical-scholar',
    name: 'Master Alchemist',
    emoji: '⚗️',
    price: 1100,
    description: 'Transmutes basic root words into gold-standard standardized test scores.',
    rarity: 'epic' as const,
  },

  // --- LEGENDARY (Tier 4: 1200 - 2800 Gems) ---
  {
    id: 'golden-phoenix',
    name: 'Solar Phoenix',
    emoji: '🔥',
    price: 1200,
    description: 'Rise triumphant with blazing test scores and unstoppable streaks.',
    rarity: 'legendary' as const,
  },
  {
    id: 'valkyrie-warrior',
    name: 'Aegis Valkyrie',
    emoji: '⚔️',
    price: 1500,
    description: 'Legendary defender of lexical truth and grammatical honor.',
    rarity: 'legendary' as const,
  },
  {
    id: 'imperial-dragon',
    name: 'Grand Wyrm',
    emoji: '🐉',
    price: 1750,
    description: 'Ancient beast hoarding centuries of lost idioms and mythological sagas.',
    rarity: 'legendary' as const,
  },
  {
    id: 'deep-space-nebula',
    name: 'Cosmic Entity',
    emoji: '🪐',
    price: 1900,
    description: 'Gravitational singularity of boundless erudition and cosmic knowledge.',
    rarity: 'legendary' as const,
  },
  {
    id: 'diamond-sphinx',
    name: 'Mythic Sphinx',
    emoji: '🦁',
    price: 2000,
    description: 'Master of riddles, words, and eternal lexical knowledge.',
    rarity: 'legendary' as const,
  },
  {
    id: 'chrono-warden',
    name: 'Chrono Archon',
    emoji: '⏳',
    price: 2200,
    description: 'Commands the sands of time, never faltering under timed pressure.',
    rarity: 'legendary' as const,
  },
  {
    id: 'omniscient-oracle',
    name: 'All-Seeing Oracle',
    emoji: '👁️‍🗨️',
    price: 2400,
    description: 'Glimpses every answer before the countdown even finishes.',
    rarity: 'legendary' as const,
  },
  {
    id: 'crown-imperium',
    name: 'Diamond Sovereign',
    emoji: '👑',
    price: 2600,
    description: 'Royalty of rhetoric, ruler of all vocabulary arenas and championships.',
    rarity: 'legendary' as const,
  },
  {
    id: 'master-bard',
    name: 'Immortal Troubadour',
    emoji: '🎭',
    price: 2800,
    description: 'Legendary voice whose verses evoke supreme eloquence and timeless wisdom.',
    rarity: 'legendary' as const,
  }
];

export const TITLE_CATALOG = [
  // Foundations & Early Learner
  { id: 't-1', title: 'Vocab Novice', price: 0, description: 'Default title for beginning learners.' },
  { id: 't-2', title: 'Word Apprentice', price: 60, description: 'Taking first steps on the journey of lexical enrichment.' },
  { id: 't-3', title: 'Synonym Scout', price: 100, description: 'Can spot twin meanings and near-synonyms in seconds.' },
  { id: 't-4', title: 'Definition Detective', price: 150, description: 'Solves complex contextual clues with deductive reasoning.' },
  { id: 't-5', title: 'Root Whisperer', price: 200, description: 'Dissects Latin and Greek affixes with effortless precision.' },

  // Standardized Test Prep & Academic Honors
  { id: 't-6', title: 'ISEE Ace', price: 250, description: 'Has dominated Lower & Middle level standardized entrance exams.' },
  { id: 't-7', title: 'SSAT Strategist', price: 300, description: 'Deciphers challenging analogical and verbal reasoning questions.' },
  { id: 't-8', title: 'Context Clue Connoisseur', price: 400, description: 'Never fooled by subtle connotation differences in reading passages.' },
  { id: 't-9', title: 'Streak Sentinel', price: 450, description: 'Guardian of daily habits and unstoppable weekly study streaks.' },
  { id: 't-10', title: 'SAT Wordsmith', price: 500, description: 'Unfazed by 4-syllable digital SAT reading & writing traps.' },
  { id: 't-11', title: 'ACT Verbal Vanguard', price: 550, description: 'Dominates rapid-fire ACT English and Reading test sections.' },
  { id: 't-12', title: 'GRE Vocabulary Sovereign', price: 750, description: 'Tackles post-graduate verbal reasoning with scholarly swagger.' },
  { id: 't-13', title: 'Lexicographer Laureate', price: 950, description: 'Distinguished authority on linguistic nuances and rare definitions.' },
  { id: 't-14', title: 'Dean of Linguistics', price: 1100, description: 'Academic luminary inspiring peers across the Study Master community.' },

  // Speed, Arcades & Live Arena Competitors
  { id: 't-15', title: 'Blitz Sprinter', price: 350, description: 'Relentless speed demon in timed 60-second synonym challenges.' },
  { id: 't-16', title: 'Tile Match Maestro', price: 600, description: 'Clears memory tile grids in record-shattering split seconds.' },
  { id: 't-17', title: 'Arcade Champion', price: 650, description: 'Master of balloon-popping agility and reflex vocabulary.' },
  { id: 't-18', title: 'Verbal Titan', price: 800, description: 'Master of all word games, multiplayer showdowns, and timed sets.' },
  { id: 't-19', title: 'Live Arena Gladiator', price: 850, description: 'Unbeatable synchronized live arena competitor with lightning speed.' },
  { id: 't-20', title: 'Grand Arena Victor', price: 1200, description: 'Stands undefeated on the live arena podium against all contenders.' },

  // Prestige, Mythic & Supreme Titles
  { id: 't-21', title: 'Rhetoric Virtuoso', price: 1300, description: 'Commands language with persuasive eloquence and poetic flair.' },
  { id: 't-22', title: 'Word Wizard Supreme', price: 1400, description: 'Conjures accurate synonyms out of thin air under extreme pressure.' },
  { id: 't-23', title: 'Lexicon Grandmaster', price: 1500, description: 'Supreme authority on definitions, antonyms, and etymologies.' },
  { id: 't-24', title: 'Polymath Prodigy', price: 1750, description: 'Cross-disciplinary genius traversing science, literature, and history.' },
  { id: 't-25', title: 'Cosmic Philosopher', price: 2000, description: 'Contemplates the deepest metaphysical concepts with crystal clarity.' },
  { id: 't-26', title: 'Omni-Linguistic Deity', price: 2400, description: 'Transcends all languages and tests with effortless omniscience.' },
  { id: 't-27', title: 'Eternal Sphinx of Knowledge', price: 2700, description: 'Ancient guardian of the world’s most enigmatic words and riddles.' },
  { id: 't-28', title: 'The Living Dictionary', price: 3000, description: 'Every definition, nuance, and synonym is etched into your mind.' },
];
