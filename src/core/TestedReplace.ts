/**
 * A replace of every match of a pattern that tests the input first: most
 * inputs have no match, and a test is cheaper than a replace.
 */
export class TestedReplace {
  private readonly any: RegExp;
  private readonly all: RegExp;
  private readonly replacer: (match: string) => string;

  /** The pattern is given by its source, without flags. */
  constructor(source: string, replacer: (match: string) => string) {
    this.any = new RegExp(source);
    this.all = new RegExp(source, 'g');
    this.replacer = replacer;
  }

  replace(input: string): string {
    return this.any.test(input) ? input.replace(this.all, this.replacer) : input;
  }
}
