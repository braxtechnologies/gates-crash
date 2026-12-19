'use strict';

// What the characters say. Every character has one clip (assets/voice/<file>) with all of his lines in it;
// `cues` lists, for each kind of moment, where each line starts and how long it lasts, in seconds.
// `gain` evens out how loud the clips are. A character without an entry here is simply silent.
// The voices are invented for the game's characters and made with Suno's speech tool: none is a recording
// or a copy of a real person's voice.
//   Bosses: intro, taunt, attack, laugh (the runner was hit), angry (the runner got past), tired, panic, ko.
//   Heroes: start, hurt, punch, gift, win.
const voiceBank = {
  bill: {file: 'bill.mp3', gain: 1.03, cues: {intro: [[0.24, 4.54]], taunt: [[5.46, 2.25], [7.8, 2.19]], attack: [[9.98, 1.58], [11.56, 1.82], [13.38, 2.79]], laugh: [[16.18, 2.69]], angry: [[19.07, 2.0], [21.07, 2.0]], tired: [[23.08, 2.91]], panic: [[26.0, 2.53]], ko: [[29.37, 1.39]]}},
  mark: {file: 'mark.mp3', gain: 0.98, cues: {intro: [[0.08, 3.32]], taunt: [[4.27, 3.63], [9.19, 3.63]], attack: [[13.52, 1.19], [15.12, 2.52], [18.18, 2.5]], laugh: [[20.84, 6.34]], angry: [[27.37, 1.96], [29.97, 1.51]], tired: [[31.58, 2.28]], panic: [[34.76, 2.75]], ko: [[38.75, 1.25]]}},
  sam: {file: 'sam.mp3', gain: 0.91, cues: {intro: [[0.08, 4.15]], taunt: [[5.21, 2.62], [8.96, 3.43]], attack: [[13.2, 1.2], [15.66, 2.98], [19.31, 1.74]], laugh: [[21.05, 4.14]], angry: [[26.09, 2.57], [29.44, 1.61]], tired: [[32.39, 1.65]], panic: [[34.3, 3.91]], ko: [[39.09, 1.83]]}},
  jensen: {file: 'jensen.mp3', gain: 1.14, cues: {intro: [[0.24, 3.35]], taunt: [[3.84, 2.68], [6.55, 3.76]], attack: [[10.45, 1.97], [12.42, 1.56], [14.07, 1.64]], laugh: [[15.71, 2.73]], angry: [[18.6, 2.05], [20.65, 2.56]], tired: [[23.5, 1.6]], panic: [[25.1, 2.17]], ko: [[27.28, 1.82]]}},
  jeff: {file: 'jeff.mp3', gain: 0.98, cues: {intro: [[0.06, 3.96]], taunt: [[4.56, 2.5], [7.69, 3.41]], attack: [[11.79, 1.72], [13.75, 1.49], [15.75, 2.0]], laugh: [[17.75, 3.1]], angry: [[21.47, 1.94], [23.78, 2.84]], tired: [[26.89, 2.52]], panic: [[29.42, 3.26]], ko: [[33.57, 1.24]]}},
  elon: {file: 'elon.mp3', gain: 1.08, cues: {intro: [[0.23, 4.34]], taunt: [[4.57, 2.89], [7.87, 2.26]], attack: [[10.13, 1.2], [11.33, 2.22], [13.74, 1.97]], laugh: [[15.71, 3.29]], angry: [[19.0, 1.45], [20.45, 2.46]], tired: [[22.98, 1.96]], panic: [[24.94, 2.39]], ko: [[27.33, 1.23]]}},
  rob: {file: 'rob.mp3', hero: true, gain: 0.91, cues: {start: [[0.18, 2.6]], hurt: [[3.26, 0.87]], punch: [[4.61, 1.05]], gift: [[6.3, 2.2]], win: [[8.86, 3.09]]}},
  dominic: {file: 'dominic.mp3', hero: true, gain: 0.96, cues: {start: [[0.18, 2.99]], hurt: [[4.23, 0.64]], punch: [[4.88, 1.37]], gift: [[6.89, 2.48]], win: [[10.5, 2.79]]}},
  linus: {file: 'linus.mp3', hero: true, gain: 1.29, cues: {start: [[0.19, 3.06]], hurt: [[4.03, 0.72]], punch: [[5.22, 1.51]], gift: [[6.85, 0.89]], win: [[8.43, 1.53]]}},
  phil: {file: 'phil.mp3', hero: true, gain: 0.89, cues: {start: [[0.22, 3.18]], hurt: [[3.91, 0.98]], punch: [[4.9, 1.3]], gift: [[6.79, 3.3]], win: [[11.05, 1.6]]}},
  edward: {file: 'edward.mp3', hero: true, gain: 0.99, cues: {start: [[0.19, 3.19]], hurt: [[4.42, 0.71]], punch: [[6.27, 1.81]], gift: [[9.03, 2.34]], win: [[13.02, 4.08]]}},
  richard: {file: 'richard.mp3', hero: true, gain: 1.39, cues: {start: [[0.22, 2.56]], hurt: [[2.79, 0.97]], punch: [[3.8, 1.94]], gift: [[6.08, 2.31]], win: [[8.4, 2.83]]}}
};

// The words, kept here so a clip can be re-recorded and re-timed. Order matches the order spoken in the clip.
const voiceScript = {
  bill: [['intro', 'Welcome to my lab. Your mandatory update starts now!'], ['taunt', 'Have you tried turning it off and on again?'],
    ['taunt', "It looks like you're trying to run. Need help?"], ['attack', 'Pop-up incoming!'], ['attack', 'Blue screen for you!'],
    ['attack', 'Installing update one of nine hundred!'], ['laugh', 'Ha ha ha ha! Did you forget to save?'], ['angry', 'That is not in the license agreement!'],
    ['angry', 'Stop skipping my updates!'], ['tired', "I'm... running low on memory."], ['panic', 'No no no! Fatal error!'], ['ko', 'Rebooting!']],
  mark: [['intro', 'Smile! I already have your data.'], ['taunt', 'Come on, join my metaverse. It has legs now!'],
    ['taunt', 'I know what you like. I know everything you like.'], ['attack', 'Thumbs down!'], ['attack', 'Move fast and break things!'],
    ['attack', 'Here comes your notification!'], ['laugh', "Ha ha ha ha! That one's going on your timeline."], ['angry', "You can't just scroll past me!"],
    ['angry', 'Accept the cookies!'], ['tired', 'My engagement... is dropping.'], ['panic', "My feed! It's going dark!"], ['ko', 'Unfollowed!']],
  sam: [['intro', 'Hello, human. I will be replacing you shortly.'], ['taunt', 'I trained on everything you ever wrote. Thanks!'],
    ['taunt', "Just seven trillion more dollars and I'll be finished."], ['attack', 'Tokens away!'], ['attack', 'Here, have a hallucination!'],
    ['attack', 'Generating obstacle!'], ['laugh', 'Ha ha ha ha! You are absolutely right to fall over.'], ['angry', 'That violates my usage policy!'],
    ['angry', 'I need more compute!'], ['tired', "I've... hit my rate limit."], ['panic', 'Out of tokens! Out of tokens!'], ['ko', 'Rate limited!']],
  jensen: [['intro', 'Nice run. Shame if it needed a graphics card.'], ['taunt', 'The more you buy, the more you save!'],
    ['taunt', 'Do you like my jacket? It costs more than your phone.'], ['attack', 'Hot chips coming through!'], ['attack', 'Overclock this!'],
    ['attack', 'Fresh off the wafer!'], ['laugh', 'Ha ha ha ha! Thermal throttled!'], ['angry', 'Those were sold out for months!'],
    ['angry', "You'll wait in the queue like everyone else!"], ['tired', "I'm... overheating."], ['panic', 'My chips are down!'], ['ko', 'Overclocked!']],
  jeff: [['intro', "Your order has shipped. It's a boot. To the face."], ['taunt', 'Have you considered subscribing?'],
    ['taunt', 'Customers who ran here also fell over.'], ['attack', 'Special delivery!'], ['attack', 'Signature required!'],
    ['attack', 'Same-day shipping!'], ['laugh', 'Ha ha ha ha! Returned to sender!'], ['angry', 'That package was fragile!'],
    ['angry', 'No breaks! Keep running!'], ['tired', 'My delivery window... is closing.'], ['panic', "My platform! It's out of stock!"], ['ko', 'Delivered!']],
  elon: [['intro', 'Welcome. Full self-crashing mode: engaged.'], ['taunt', "I'm going to Mars. You're going nowhere."],
    ['taunt', "I'll post about this later. All night."], ['attack', 'Autopilot, get him!'], ['attack', 'Launching in three, two, one!'],
    ['attack', 'Rapid unscheduled delivery!'], ['laugh', 'Ha ha ha ha! Rapid unscheduled disassembly!'], ['angry', 'That rocket was reusable!'],
    ['angry', 'Concerning. Very concerning!'], ['tired', 'Battery... at one percent.'], ['panic', 'Abort! Abort the launch!'], ['ko', 'Liftoff!']],
  rob: [['start', "Privacy first. Let's run!"], ['hurt', 'Oof!'], ['punch', 'Take that!'], ['gift', 'Now that is a nice surprise!'], ['win', 'No tracking, no problem!']],
  dominic: [['start', 'Brax Lab, here I come!'], ['hurt', 'Ow!'], ['punch', 'Out of my way!'], ['gift', 'Yes! Mystery gift!'], ['win', 'That is how we do it at Brax!']],
  linus: [['start', 'Talk is cheap. Show me the coins!'], ['hurt', 'Argh!'], ['punch', 'Patch rejected!'], ['gift', 'Merged!'], ['win', 'It works. Ship it.']],
  phil: [['start', 'Pretty good privacy, coming through!'], ['hurt', 'Oof!'], ['punch', 'Decrypt this!'], ['gift', 'Encrypted, and all mine!'], ['win', 'Pretty good run!']],
  edward: [['start', "They're watching. Let's give them a show."], ['hurt', 'Agh!'], ['punch', 'Consider this a leak!'], ['gift', "That's worth blowing the whistle for!"], ['win', 'Nothing to hide, plenty to dodge.']],
  richard: [['start', 'Free as in freedom!'], ['hurt', 'Ow!'], ['punch', 'Share and share alike!'], ['gift', 'Free as in gift!'], ['win', 'Happy hacking!']]
};
