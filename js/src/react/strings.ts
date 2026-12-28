export interface Strings {
  greeting: (name: string) => string;
  thanks: readonly string[];
  noAnswer: (name: string) => string;
  unavailable: (name: string) => string;
  unreadableImage: string;
  previousStep: string;
  nextStep: string;
  sleep: (name: string) => string;
  wake: (name: string) => string;
  placeholder: (name: string) => string;
  question: (name: string) => string;
  removeScreenshot: string;
  addScreenshot: string;
  addScreenshotHint: string;
  send: string;
  ticTacToe: {
    yourTurn: readonly string[];
    moved: readonly string[];
    irisWon: readonly string[];
    userWon: readonly string[];
    draw: readonly string[];
    cell: (number: number) => string;
    score: (user: number, iris: number, name: string) => string;
    again: string;
    enough: string;
  };
  catchMouse: {
    caught: readonly string[];
    hint: (name: string) => string;
    count: (catches: number) => string;
    stop: string;
  };
}

function plural(count: number, [one, few, many]: [string, string, string]) {
  const tens = count % 100;
  const units = count % 10;
  if (tens >= 11 && tens <= 14) return many;
  if (units === 1) return one;
  if (units >= 2 && units <= 4) return few;
  return many;
}

export const en: Strings = {
  greeting: (name) => `Hi! I'm ${name}. What can I help with?`,
  thanks: ['Thanks for the game!', 'That was fun, thank you!', "Let's play again sometime!"],
  noAnswer: (name) => `${name} couldn't answer. Try again.`,
  unavailable: (name) => `${name} is unavailable right now`,
  unreadableImage: "I can't read this image.",
  previousStep: 'Previous step',
  nextStep: 'Next step',
  sleep: (name) => `Put ${name} to sleep`,
  wake: (name) => `Wake ${name}`,
  placeholder: (name) => `Ask ${name}…`,
  question: (name) => `Question for ${name}`,
  removeScreenshot: 'Remove screenshot',
  addScreenshot: 'Add a screenshot',
  addScreenshotHint: 'Add a screenshot (or paste it with Ctrl+V)',
  send: 'Send',
  ticTacToe: {
    yourTurn: ['Your turn!', "You start, you're crosses."],
    moved: ['There.', 'How about this?', 'Hmm… here!', 'Your turn.'],
    irisWon: ['I won! Again?', 'Yay, three in a row!', 'Hee-hee, my win!'],
    userWon: ['You win! Well done.', 'I give up — fair and square!', 'Oh… not me this time.'],
    draw: ['A draw! Again?', "Nobody got it — it's a draw."],
    cell: (number) => `Cell ${number}`,
    score: (user, iris, name) => `You ${user} : ${iris} ${name}`,
    again: 'Again',
    enough: 'Enough',
  },
  catchMouse: {
    caught: ['Gotcha!', 'Caught you!', 'My mouse!', 'Snap!'],
    hint: (name) => `Run from ${name}!`,
    count: (catches) => `Caught ${catches} ${catches === 1 ? 'time' : 'times'}`,
    stop: 'click or Esc — enough',
  },
};

export const uk: Strings = {
  greeting: (name) => `Привіт! Я ${name}. Що підказати?`,
  thanks: ['Дякую за гру!', 'Було весело, дякую!', 'Пограємо ще якось!'],
  noAnswer: (name) => `${name} не змогла відповісти. Спробуй ще раз.`,
  unavailable: (name) => `${name} зараз недоступна`,
  unreadableImage: 'Не можу прочитати це зображення.',
  previousStep: 'Попередній крок',
  nextStep: 'Наступний крок',
  sleep: (name) => `Приспати ${name}`,
  wake: (name) => `Розбудити ${name}`,
  placeholder: (name) => `Запитай ${name}…`,
  question: (name) => `Питання до ${name}`,
  removeScreenshot: 'Прибрати скріншот',
  addScreenshot: 'Додати скріншот',
  addScreenshotHint: 'Додати скріншот (або встав його Ctrl+V)',
  send: 'Надіслати',
  ticTacToe: {
    yourTurn: ['Твій хід!', 'Починай, ти хрестики.'],
    moved: ['Ось так.', 'А як тобі таке?', 'Хм… сюди!', 'Твоя черга.'],
    irisWon: ['Я виграла! Ще раз?', 'Ура, три в ряд!', 'Хі-хі, моя перемога!'],
    userWon: ['Перемога твоя! Молодчина.', 'Здаюся — чесно заслужено!', 'Ех… Цього разу не я.'],
    draw: ['Нічия! Ще раз?', 'Нікому не дісталося — нічия.'],
    cell: (number) => `Клітинка ${number}`,
    score: (user, iris, name) => `Ти ${user} : ${iris} ${name}`,
    again: 'Ще раз',
    enough: 'Досить',
  },
  catchMouse: {
    caught: ['Спіймала!', 'Ага, попався!', 'Моя мишка!', 'Хап!'],
    hint: (name) => `Тікай від ${name}!`,
    count: (catches) => `Спіймала ${catches} ${plural(catches, ['раз', 'рази', 'разів'])}`,
    stop: 'клік або Esc — досить',
  },
};
