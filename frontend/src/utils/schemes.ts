export type SchemeType = 'integers' | 'fibonacci' | 'powersOf2' | 'tshirt';

const tshirtSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL'];

export const generateChoices = (scheme: SchemeType, numChoices: number): string[] => {
  const choices: string[] = [];
  
  if (scheme === 'integers') {
    for (let i = 1; i <= numChoices; i++) {
      choices.push(i.toString());
    }
  } else if (scheme === 'fibonacci') {
    let a = 1, b = 2;
    choices.push(a.toString());
    if (numChoices > 1) {
      choices.push(b.toString());
      for (let i = 2; i < numChoices; i++) {
        let temp = a + b;
        a = b;
        b = temp;
        choices.push(b.toString());
      }
    }
  } else if (scheme === 'powersOf2') {
    for (let i = 0; i < numChoices; i++) {
      choices.push(Math.pow(2, i).toString());
    }
  } else if (scheme === 'tshirt') {
    for (let i = 0; i < Math.min(numChoices, tshirtSizes.length); i++) {
      choices.push(tshirtSizes[i]);
    }
  }

  return choices;
};
