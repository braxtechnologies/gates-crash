'use strict';

// What the characters say. Every character has one clip (assets/voice/<file>) with all of his lines in it;
// `cues` lists, for each kind of moment, where each line starts and how long it lasts, in seconds.
// A character without an entry here is simply silent. The voices are invented for the game's characters:
// none is a recording or a copy of a real person's voice.
//   Bosses: intro, taunt, attack, laugh (the runner was hit), angry (the runner got past), tired, panic, ko.
//   Heroes: start, hurt, punch, gift, win.
const voiceBank = {};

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
  phil: [['start', 'Pretty good privacy, coming through!'], ['hurt', 'Oof!'], ['punch', 'Decrypt this!'], ['gift', 'Signed, sealed and delivered!'], ['win', 'Pretty good run!']],
  edward: [['start', "They're watching. Let's give them a show."], ['hurt', 'Agh!'], ['punch', 'Consider this a leak!'], ['gift', "That's worth blowing the whistle for!"], ['win', 'Nothing to hide, plenty to dodge.']],
  richard: [['start', 'Free as in freedom!'], ['hurt', 'Ow!'], ['punch', 'Share and share alike!'], ['gift', 'Free as in gift!'], ['win', 'Happy hacking!']]
};
